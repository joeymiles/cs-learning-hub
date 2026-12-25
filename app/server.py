"""CS Learning Hub (Cryptographic Services Learning Hub) — local study app server.

Standard library only. Binds 127.0.0.1, serves the offline UI from app/static, keeps quiz
history in a SQLite file under <app root>/data, and (on Windows) opens an Edge --app window
that it owns: when that window closes, or the in-app Quit runs, the server stops and the
port is released.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import logging
import logging.handlers
import os
import secrets
import shutil
import socket
import sqlite3
import re
import subprocess
import sys
import tempfile
import threading
import time
import traceback
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs

APP_NAME = "CS Learning Hub"
APP_FULL_NAME = "Cryptographic Services Learning Hub"
APP_DIR = Path(__file__).resolve().parent          # <root>/app
ROOT_DIR = APP_DIR.parent                           # <root>  (install target: Documents\PKI Study)
STATIC_DIR = APP_DIR / "static"
CONTENT_DIR = APP_DIR / "content"
VERSION = (APP_DIR / "VERSION").read_text(encoding="utf-8").strip()
DATA_DIR = Path(os.environ.get("CSLH_DATA_DIR", ROOT_DIR / "data")).resolve()
LOG_DIR = DATA_DIR / "logs"
DB_PATH = DATA_DIR / "history.sqlite3"
RUN_FILE = DATA_DIR / "run.json"
LAST_ERROR = DATA_DIR / "last-launch-error.txt"
DEFAULT_PORT = 47811
IS_WINDOWS = os.name == "nt"

# Spaced repetition (Leitner): a wrong answer puts the question in box 1, due the next calendar
# day. A correct answer given ON or AFTER the due date moves it up one box; box gaps are 1, 3, 7
# days. A correct answer in box 3 (when due) graduates it out of the deck = 3 correct in a row,
# spaced over days. A wrong answer at any time resets it to box 1 (due tomorrow). Practising a
# deck question before it is due is allowed but does not move it up.
LEITNER_GAPS = {1: 1, 2: 3, 3: 7}
GRADUATE_AFTER_BOX = 3

log = logging.getLogger("cslh")


def today() -> dt.date:
    """Local calendar date. CSLH_TODAY=YYYY-MM-DD overrides it (test hook for date simulation)."""
    fake = os.environ.get("CSLH_TODAY")
    if fake:
        return dt.date.fromisoformat(fake)
    return dt.date.today()


def now_iso() -> str:
    fake = os.environ.get("CSLH_TODAY")
    if fake:
        return f"{fake}T12:00:00"
    return dt.datetime.now().replace(microsecond=0).isoformat()


# ----------------------------------------------------------------- logging
def setup_logging(verbose: bool) -> None:
    LOG_DIR.mkdir(parents=True, exist_ok=True)
    h = logging.handlers.RotatingFileHandler(LOG_DIR / "app.log", maxBytes=512 * 1024, backupCount=3, encoding="utf-8")
    h.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
    log.addHandler(h)
    log.setLevel(logging.DEBUG if verbose else logging.INFO)
    if verbose or not IS_WINDOWS:
        s = logging.StreamHandler()
        s.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
        log.addHandler(s)


def write_last_error(msg: str) -> None:
    try:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        LAST_ERROR.write_text(f"{now_iso()}\n{msg}\n", encoding="utf-8")
    except OSError:
        pass


# ----------------------------------------------------------------- database
SCHEMA = """
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at TEXT NOT NULL, finished_at TEXT NOT NULL,
  mode TEXT NOT NULL, label TEXT NOT NULL, filters TEXT NOT NULL,
  total INTEGER NOT NULL, correct INTEGER NOT NULL, retake_of INTEGER
);
CREATE TABLE IF NOT EXISTS attempt_items (
  attempt_id INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  pos INTEGER NOT NULL, qid TEXT NOT NULL, correct INTEGER NOT NULL, given TEXT,
  PRIMARY KEY (attempt_id, pos)
);
CREATE TABLE IF NOT EXISTS deck (
  qid TEXT PRIMARY KEY, box INTEGER NOT NULL, due TEXT NOT NULL,
  added_at TEXT NOT NULL, last_seen TEXT NOT NULL, misses INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS graduated (qid TEXT NOT NULL, at TEXT NOT NULL);
"""

_db_lock = threading.Lock()


def db() -> sqlite3.Connection:
    con = sqlite3.connect(DB_PATH, timeout=10)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    return con


# Each step renames ids from the previous scheme. Steps run in order, once, inside one transaction.
QID_STEPS = [(2, CONTENT_DIR / "qid-map-v2.json"),   # 2 = 18 lessons, HSM is lesson 9 (2026-12-05 phase 2)
             (3, CONTENT_DIR / "qid-map-v3.json"),   # 3 = 20 lessons: Java is lesson 10, EJBCA lesson 14 (2026-12-05 v1.2.0)
             (4, CONTENT_DIR / "qid-map-v4.json")]   # 4 = 21 lessons from 2026-12-09 v1.6.0 (lesson 18 split; part of it is lesson 21)
QID_SCHEME = QID_STEPS[-1][0]                    # the scheme of the newest step, so a rename adds one line above and nothing here


def init_db() -> dict:
    """Create tables, then bring an older history file up to the current question-id scheme.
    Returns the migration result (also logged and kept in settings as qid_migration)."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with _db_lock, db() as con:
        existed = con.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='attempts'").fetchone() is not None
        con.executescript(SCHEMA)
    with _db_lock, db() as con:
        return migrate_qids(con, fresh=not existed)


def _apply_qid_step(con: sqlite3.Connection, spec: dict) -> dict:
    qmap: dict = spec["map"]
    tmap = {int(k): int(v) for k, v in spec["topics"].items()}
    rows = {}
    for table in ("attempt_items", "deck", "graduated"):
        n = 0
        # two passes through a temporary prefix: old and new ids overlap (p10-01 exists in both
        # schemes) and deck.qid is a primary key, so a direct rename could collide.
        for old, new in qmap.items():
            n += con.execute(f"UPDATE {table} SET qid=? WHERE qid=?", ("~" + new, old)).rowcount
        con.execute(f"UPDATE {table} SET qid=substr(qid, 2) WHERE qid LIKE '~%'")
        rows[table] = n
    n_att = 0
    for a in con.execute("SELECT id, label, filters FROM attempts").fetchall():
        label, filters = a["label"], a["filters"]
        try:
            f = json.loads(filters)
        except ValueError:
            f = None
        changed = False
        if isinstance(f, dict) and isinstance(f.get("topic"), int) and f["topic"] in tmap:
            f["topic"] = tmap[f["topic"]]; filters = json.dumps(f); changed = True
        m = re.search(r"(^|· )Lesson (\d+) · ", label)
        if m and int(m.group(2)) in tmap:
            label = label[:m.start(2)] + str(tmap[int(m.group(2))]) + label[m.end(2):]; changed = True
        if changed:
            con.execute("UPDATE attempts SET label=?, filters=? WHERE id=?", (label, filters, a["id"]))
            n_att += 1
    rows["attempts"] = n_att
    return rows


def migrate_qids(con: sqlite3.Connection, fresh: bool = False) -> dict:
    """Rename question ids in history, the missed deck and the mastered list from older lesson
    orders to the current one, one scheme step at a time (v2, v3, then v4). Runs once per step
    (settings.qid_scheme records the scheme reached), in one transaction, so history is either
    fully renamed or left untouched. Ids not in a map are left as they are."""
    row = con.execute("SELECT value FROM settings WHERE key='qid_scheme'").fetchone()
    cur = int(json.loads(row["value"])) if row is not None else 1
    if cur >= QID_SCHEME:
        return {"status": "already-current", "scheme": cur}
    if fresh:
        con.execute("INSERT OR REPLACE INTO settings(key, value) VALUES('qid_scheme', ?)", (json.dumps(QID_SCHEME),))
        return {"status": "fresh", "scheme": QID_SCHEME}
    steps = [(s, json.loads(f.read_text(encoding="utf-8"))) for s, f in QID_STEPS if s > cur]
    done = []
    try:
        con.execute("SAVEPOINT qid_migration")
        for scheme, spec in steps:
            done.append({"scheme": scheme, "rows": _apply_qid_step(con, spec)})
        rows: dict = {}                              # row updates summed over the steps
        for d in done:
            for k, v in d["rows"].items():
                rows[k] = rows.get(k, 0) + v
        result = {"status": "migrated", "from": cur, "scheme": QID_SCHEME, "at": now_iso(), "rows": rows, "steps": done}
        con.execute("INSERT OR REPLACE INTO settings(key, value) VALUES('qid_migration', ?)", (json.dumps(result),))
        con.execute("INSERT OR REPLACE INTO settings(key, value) VALUES('qid_scheme', ?)", (json.dumps(QID_SCHEME),))
        con.execute("RELEASE qid_migration")
    except Exception:
        con.execute("ROLLBACK TO qid_migration"); con.execute("RELEASE qid_migration")
        raise
    log.info("question ids migrated from scheme %s to %s: %s", cur, QID_SCHEME, done)
    return result


def get_settings() -> dict:
    with db() as con:
        return {r["key"]: json.loads(r["value"]) for r in con.execute("SELECT key, value FROM settings")}


def _clean_cases(value) -> dict:
    """Solved marks for the incident cases: {case id: {solved, checks, tries, proven}}. Anything else is dropped."""
    def num(x) -> int:
        return max(0, min(99, x)) if isinstance(x, int) and not isinstance(x, bool) else 0
    out = {}
    if isinstance(value, dict):
        for k, m in list(value.items())[:200]:
            if isinstance(k, str) and re.fullmatch(r"[a-z0-9-]{1,60}", k) and isinstance(m, dict):
                out[k] = {"solved": bool(m.get("solved")), "checks": num(m.get("checks")), "tries": num(m.get("tries")),
                          "proven": m.get("proven") is not False}
    return out


def set_settings(values: dict) -> dict:
    # mapMode: what the colors of the maps mean. cases: which incident cases the reader has solved.
    allowed = {"theme", "shortcutOffered", "shortcutPath", "shortcutNotice", "quizLength", "mapMode", "cases"}
    with _db_lock, db() as con:
        for k, v in values.items():
            if k == "mapMode" and v not in ("level", "know"):
                continue
            if k == "cases":
                v = _clean_cases(v)
            if k in allowed:
                con.execute("INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", (k, json.dumps(v)))
    return get_settings()


def apply_answer_to_deck(con: sqlite3.Connection, qid: str, correct: bool, day: dt.date) -> str:
    """Update the missed-question deck for one answer. Returns what happened (for the UI)."""
    row = con.execute("SELECT box, due, misses FROM deck WHERE qid=?", (qid,)).fetchone()
    stamp = day.isoformat()
    if not correct:
        due = (day + dt.timedelta(days=LEITNER_GAPS[1])).isoformat()
        if row:
            con.execute("UPDATE deck SET box=1, due=?, last_seen=?, misses=misses+1 WHERE qid=?", (due, stamp, qid))
            return "reset"
        con.execute("INSERT INTO deck(qid, box, due, added_at, last_seen, misses) VALUES(?,?,?,?,?,1)", (qid, 1, due, stamp, stamp))
        return "added"
    if not row:
        return "none"
    if dt.date.fromisoformat(row["due"]) > day:
        con.execute("UPDATE deck SET last_seen=? WHERE qid=?", (stamp, qid))
        return "early"  # practice before due: no movement
    box = int(row["box"])
    if box >= GRADUATE_AFTER_BOX:
        con.execute("DELETE FROM deck WHERE qid=?", (qid,))
        con.execute("INSERT INTO graduated(qid, at) VALUES(?, ?)", (qid, stamp))
        return "graduated"
    nb = box + 1
    due = (day + dt.timedelta(days=LEITNER_GAPS[nb])).isoformat()
    con.execute("UPDATE deck SET box=?, due=?, last_seen=? WHERE qid=?", (nb, due, stamp, qid))
    return f"box{nb}"


def deck_state() -> dict:
    d = today()
    with db() as con:
        items = [dict(r) for r in con.execute("SELECT qid, box, due, added_at, last_seen, misses FROM deck ORDER BY due, qid")]
        grads = con.execute("SELECT COUNT(*) FROM graduated").fetchone()[0]
    for it in items:
        it["isDue"] = dt.date.fromisoformat(it["due"]) <= d
    return {"today": d.isoformat(), "items": items, "dueCount": sum(1 for i in items if i["isDue"]), "graduated": grads,
            "schedule": {"gaps": LEITNER_GAPS, "graduateAfterBox": GRADUATE_AFTER_BOX}}


def save_attempt(payload: dict) -> dict:
    items = payload.get("items")
    if not isinstance(items, list) or not items or len(items) > 500:
        raise ValueError("items must be a non-empty list")
    mode = str(payload.get("mode", "mixed"))[:40]
    label = str(payload.get("label", ""))[:200]
    filters = json.dumps(payload.get("filters", {}))[:2000]
    started = str(payload.get("startedAt") or now_iso())[:40]
    retake_of = payload.get("retakeOf")
    retake_of = int(retake_of) if isinstance(retake_of, int) else None
    day = today()
    outcomes = {}
    with _db_lock, db() as con:
        clean = []
        for pos, it in enumerate(items):
            qid = str(it.get("qid", ""))[:40]
            if not qid:
                raise ValueError("missing qid")
            clean.append((pos, qid, 1 if it.get("correct") else 0, json.dumps(it.get("given"))[:1000]))
        correct = sum(c[2] for c in clean)
        cur = con.execute("INSERT INTO attempts(started_at, finished_at, mode, label, filters, total, correct, retake_of) VALUES(?,?,?,?,?,?,?,?)",
                          (started, now_iso(), mode, label, filters, len(clean), correct, retake_of))
        aid = cur.lastrowid
        con.executemany("INSERT INTO attempt_items(attempt_id, pos, qid, correct, given) VALUES(?,?,?,?,?)", [(aid, *c) for c in clean])
        for _, qid, ok, _g in clean:
            outcomes[qid] = apply_answer_to_deck(con, qid, bool(ok), day)
    log.info("attempt %s saved: %s/%s mode=%s", aid, correct, len(clean), mode)
    return {"id": aid, "correct": correct, "total": len(clean), "deck": outcomes}


def list_attempts() -> list:
    with db() as con:
        return [dict(r) for r in con.execute("SELECT id, started_at, finished_at, mode, label, filters, total, correct, retake_of FROM attempts ORDER BY id DESC LIMIT 1000")]


def get_attempt(aid: int) -> dict | None:
    with db() as con:
        a = con.execute("SELECT * FROM attempts WHERE id=?", (aid,)).fetchone()
        if not a:
            return None
        out = dict(a)
        out["items"] = [dict(r) for r in con.execute("SELECT pos, qid, correct, given FROM attempt_items WHERE attempt_id=? ORDER BY pos", (aid,))]
    return out


def question_stats() -> dict:
    with db() as con:
        rows = con.execute("SELECT qid, SUM(correct) AS c, COUNT(*) AS n FROM attempt_items GROUP BY qid").fetchall()
    return {r["qid"]: {"correct": r["c"], "seen": r["n"]} for r in rows}


def clear_history() -> None:
    with _db_lock, db() as con:
        con.executescript("DELETE FROM attempt_items; DELETE FROM attempts; DELETE FROM deck; DELETE FROM graduated; DELETE FROM settings WHERE key='cases';")
    log.info("history cleared by user")


# ----------------------------------------------------------------- Windows helpers
def desktop_dir() -> Path:
    if IS_WINDOWS:
        try:
            out = subprocess.run(["powershell", "-NoProfile", "-Command", "[Environment]::GetFolderPath('Desktop')"],
                                 capture_output=True, text=True, timeout=20, creationflags=0x08000000)
            p = out.stdout.strip()
            if p:
                return Path(p)
        except Exception:  # noqa: BLE001
            pass
    return Path.home() / "Desktop"


def shortcut_file() -> Path:
    return desktop_dir() / f"{APP_NAME}.lnk"


def read_shortcut_arguments(lnk: Path) -> str:
    """Arguments stored in an existing .lnk (empty string if unreadable). Windows only."""
    ps = "$s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:CSLH_LNK); [Console]::Out.Write($s.TargetPath+' '+$s.Arguments)"
    r = subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ps], env=dict(os.environ, CSLH_LNK=str(lnk)),
                       capture_output=True, text=True, timeout=30, creationflags=0x08000000)
    return r.stdout.strip() if r.returncode == 0 else ""


def create_shortcut(notice: str = "") -> dict:
    """Desktop shortcut named like the app, hidden console, real .ico."""
    ico = STATIC_DIR / "icon.ico"
    launcher = ROOT_DIR / "start.ps1"
    if not ico.is_file() or not launcher.is_file():
        raise RuntimeError("icon.ico or start.ps1 is missing; cannot create the shortcut")
    if not IS_WINDOWS:
        raise RuntimeError("Desktop shortcuts are created on Windows only (this is a preview run)")
    lnk = shortcut_file()
    ps = (
        "$s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:CSLH_LNK);"
        "$s.TargetPath=(Join-Path $env:SystemRoot 'System32\\WindowsPowerShell\\v1.0\\powershell.exe');"
        "$s.Arguments='-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"'+$env:CSLH_START+'\"';"
        "$s.WorkingDirectory=$env:CSLH_ROOT;$s.IconLocation=$env:CSLH_ICO+',0';"
        "$s.Description='" + APP_FULL_NAME + "';$s.WindowStyle=7;$s.Save()"
    )
    env = dict(os.environ, CSLH_LNK=str(lnk), CSLH_START=str(launcher), CSLH_ROOT=str(ROOT_DIR), CSLH_ICO=str(ico))
    r = subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ps], env=env,
                       capture_output=True, text=True, timeout=30, creationflags=0x08000000)
    if r.returncode != 0 or not lnk.exists():
        raise RuntimeError(f"shortcut creation failed: {r.stderr.strip()[:300]}")
    vals = {"shortcutOffered": True, "shortcutPath": str(lnk)}
    if notice:
        vals["shortcutNotice"] = notice
    set_settings(vals)
    log.info("desktop shortcut written at %s", lnk)
    return {"path": str(lnk)}


def ensure_shortcut() -> None:
    """Install-time shortcut: the first run on Windows creates it (no question asked, like the other
    desktop apps). A user who later deletes it is not nagged; About has a Recreate button. A shortcut
    that already points at this folder is adopted; one created by an earlier copy of this app that
    moved is refreshed; an unrelated shortcut with the same name is left alone."""
    if not IS_WINDOWS:
        return
    try:
        st = get_settings()
        lnk = shortcut_file()
        launcher = str(ROOT_DIR / "start.ps1").lower()
        if lnk.exists():
            ours = launcher in read_shortcut_arguments(lnk).lower()
            if ours:
                if st.get("shortcutPath") != str(lnk) or not st.get("shortcutOffered"):
                    set_settings({"shortcutOffered": True, "shortcutPath": str(lnk)})
            elif st.get("shortcutPath") == str(lnk):
                create_shortcut("refreshed")       # we made it earlier; the folder moved
            elif not st.get("shortcutOffered"):
                set_settings({"shortcutOffered": True, "shortcutNotice": "other"})
        elif not st.get("shortcutOffered"):
            create_shortcut("created")
    except Exception as e:  # noqa: BLE001
        log.exception("could not add the desktop shortcut")
        if not get_settings().get("shortcutOffered"):
            set_settings({"shortcutOffered": True, "shortcutNotice": f"{str(e)[:120]}"})


def find_edge() -> str | None:
    cands = []
    for var in ("ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"):
        base = os.environ.get(var)
        if base:
            cands.append(Path(base) / "Microsoft" / "Edge" / "Application" / "msedge.exe")
    for c in cands:
        if c.is_file():
            return str(c)
    return shutil.which("msedge") or shutil.which("msedge.exe")


# ----------------------------------------------------------------- app state
class AppState:
    def __init__(self) -> None:
        self.token = secrets.token_urlsafe(32)
        self.port = 0
        self.no_window = False          # --no-window: a serve-only preview or test run
        self.server: ThreadingHTTPServer | None = None
        self.edge: subprocess.Popen | None = None
        self.stopping = threading.Event()

    def kill_edge(self) -> None:
        p = self.edge
        if not p or p.poll() is not None:
            return
        try:
            if IS_WINDOWS:
                subprocess.run(["taskkill", "/PID", str(p.pid), "/T", "/F"], capture_output=True, timeout=15, creationflags=0x08000000)
            else:
                p.terminate()
        except Exception:  # noqa: BLE001
            log.exception("could not stop the app window")

    def stop(self, reason: str) -> None:
        if self.stopping.is_set():
            return
        self.stopping.set()
        log.info("stopping (%s)", reason)

        def _later() -> None:
            time.sleep(0.5)  # let the HTTP response reach the window first
            self.kill_edge()
            if self.server:
                self.server.shutdown()
        threading.Thread(target=_later, daemon=True).start()


STATE = AppState()

MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
        ".json": "application/json; charset=utf-8", ".ico": "image/x-icon", ".png": "image/png", ".svg": "image/svg+xml",
        ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8"}
CSP = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
       "connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")


_STATIC_PART = re.compile(r"[A-Za-z0-9_](?:[A-Za-z0-9._-]*[A-Za-z0-9_-])?")
# The names Windows keeps for devices, with or without an extension: opening one reaches the device, not a file.
_DEVICE_NAME = re.compile(r"(?i)(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?")


def static_target(name: str) -> Path | None:
    """The file under app/static that the request /static/<name> means, or None when the name is
    refused. The name is checked as text BEFORE any file-system call: on Windows a part that
    starts with two slashes is a network path, and resolve() on it would make Windows try to
    reach that computer. So every part between slashes must be a plain name: no empty part, no
    backslash, no colon, no '..', no dot at the end (Windows drops it, which would give a file a
    second name) and no device name such as nul or com1 (opening one reaches the device). A
    name longer than 255 characters is refused before any of that: resolve() walks a path of
    thousands of parts that do not exist one part at a time, which kept a thread busy for
    seconds. The resolve() test stays as a second line of defence."""
    if len(name) > 255:
        return None
    parts = name.split("/")
    if any(not _STATIC_PART.fullmatch(x) or _DEVICE_NAME.fullmatch(x) for x in parts):
        return None
    target = STATIC_DIR.joinpath(*parts).resolve()
    if STATIC_DIR.resolve() not in target.parents:
        return None
    return target


class Handler(BaseHTTPRequestHandler):
    server_version = "CSLH"
    sys_version = ""

    def log_message(self, fmt: str, *args) -> None:  # quiet access log by default
        log.debug("http %s - " + fmt, self.address_string(), *args)

    # -- helpers
    def _send(self, code: int, body: bytes, ctype: str, extra: dict | None = None) -> None:
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", CSP)
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _json(self, obj, code: int = 200) -> None:
        self._send(code, json.dumps(obj).encode("utf-8"), MIME[".json"])

    def _host_ok(self) -> bool:
        host = (self.headers.get("Host") or "").lower()
        return host in (f"127.0.0.1:{STATE.port}", f"localhost:{STATE.port}")

    def _mutation_ok(self) -> bool:
        if not self._host_ok():
            return False
        origin = self.headers.get("Origin")
        if origin and origin not in (f"http://127.0.0.1:{STATE.port}", f"http://localhost:{STATE.port}"):
            return False
        return secrets.compare_digest(self.headers.get("X-CSLH-Token", ""), STATE.token)

    def _body(self) -> dict:
        n = int(self.headers.get("Content-Length") or 0)
        if n > 256 * 1024:
            raise ValueError("body too large")
        raw = self.rfile.read(n) if n else b"{}"
        data = json.loads(raw or b"{}")
        if not isinstance(data, dict):
            raise ValueError("JSON object expected")
        return data

    # -- GET
    def do_HEAD(self) -> None:
        self.do_GET()

    def do_GET(self) -> None:
        if not self._host_ok():
            return self._send(421, b"Misdirected request", MIME[".txt"])
        url = urlparse(self.path)
        p = url.path
        try:
            if p == "/api/health":
                return self._json({"ok": True, "app": APP_NAME, "version": VERSION, "pid": os.getpid()})
            if p == "/api/bootstrap":
                s = get_settings()
                return self._json({"app": APP_NAME, "fullName": APP_FULL_NAME, "version": VERSION, "dataDir": str(DATA_DIR),
                                   "dbPath": str(DB_PATH), "rootDir": str(ROOT_DIR), "settings": s, "windows": IS_WINDOWS,
                                   "today": today().isoformat(), "deck": deck_state(), "stats": question_stats()})
            if p == "/api/deck":
                return self._json(deck_state())
            if p == "/api/attempts":
                return self._json({"attempts": list_attempts()})
            if p.startswith("/api/attempts/"):
                a = get_attempt(int(p.rsplit("/", 1)[1]))
                return self._json(a) if a else self._json({"error": "not found"}, 404)
            if p == "/questions.json":
                return self._file(CONTENT_DIR / "questions.json")
            if p in ("/", "/index.html"):
                html = (STATIC_DIR / "index.html").read_text(encoding="utf-8").replace("__CSLH_TOKEN__", STATE.token)
                return self._send(200, html.encode("utf-8"), MIME[".html"])
            if p.startswith("/static/"):
                target = static_target(p[len("/static/"):])
                if target is None:
                    return self._send(404, b"not found", MIME[".txt"])
                return self._file(target)
            if p == "/favicon.ico":
                return self._file(STATIC_DIR / "icon.ico")
            return self._send(404, b"not found", MIME[".txt"])
        except Exception as e:  # noqa: BLE001
            log.exception("GET %s failed", p)
            return self._json({"error": str(e)}, 500)

    def _file(self, path: Path) -> None:
        if not path.is_file():
            return self._send(404, b"not found", MIME[".txt"])
        return self._send(200, path.read_bytes(), MIME.get(path.suffix.lower(), "application/octet-stream"))

    # -- POST
    def do_POST(self) -> None:
        if not self._mutation_ok():
            log.warning("rejected POST %s (token/origin/host check failed)", self.path)
            return self._json({"error": "forbidden"}, 403)
        p = urlparse(self.path).path
        try:
            body = self._body()
            if p == "/api/attempts":
                return self._json(save_attempt(body))
            if p == "/api/settings":
                return self._json(set_settings(body))
            if p == "/api/history/clear":
                if body.get("confirm") != "CLEAR":
                    return self._json({"error": "confirmation missing"}, 400)
                clear_history()
                return self._json({"ok": True})
            if p == "/api/shortcut":
                if body.get("action") == "decline":
                    set_settings({"shortcutOffered": True})
                    return self._json({"ok": True})
                return self._json(create_shortcut())
            if p == "/api/client-log":
                log.warning("client: %s", str(body.get("message", ""))[:2000])
                return self._json({"ok": True})
            if p == "/api/quit":
                self._json({"ok": True})
                STATE.stop("in-app Quit")
                return None
            if p == "/api/uninstall":
                if body.get("confirm") != "UNINSTALL":
                    return self._json({"error": "confirmation missing"}, 400)
                info = start_uninstall()
                self._json(info)
                if not info.get("preview"):
                    STATE.stop("uninstall")  # the uninstaller waits for this process to exit
                return None
            return self._json({"error": "not found"}, 404)
        except (ValueError, json.JSONDecodeError) as e:
            return self._json({"error": str(e)}, 400)
        except Exception as e:  # noqa: BLE001
            log.exception("POST %s failed", p)
            return self._json({"error": str(e)}, 500)


def uninstall_blocker(no_window: bool, root: Path, data: Path) -> str:
    """Why this run must not hand its folder to the uninstaller; "" when it may.
    A serve-only run (--no-window) is a preview or a test, never an installed copy in use. And
    when the data folder is not <root>/data (CSLH_DATA_DIR is set) the dialog's promise to delete
    the history would be false: the uninstaller removes the app folder only."""
    if no_window:
        return "This copy was started without its own window (a preview or a test run), so nothing was deleted."
    if data != (root / "data").resolve():
        return ("The data folder is not the app's own data folder (CSLH_DATA_DIR is set), so nothing was deleted. "
                "Close the app and remove the folders yourself.")
    return ""


def start_uninstall() -> dict:
    """Hand off to Uninstall-CSLearningHub.ps1 (copied to %TEMP%) which waits for this process to
    exit, then removes the Desktop shortcut we created and the whole app folder, data included."""
    script = ROOT_DIR / "Uninstall-CSLearningHub.ps1"
    if not IS_WINDOWS:
        log.warning("uninstall requested on a non-Windows preview: nothing deleted")
        return {"ok": True, "preview": True, "message": "Preview run: uninstall is Windows-only, nothing was deleted."}
    why = uninstall_blocker(STATE.no_window, ROOT_DIR, DATA_DIR)
    if why:
        log.warning("uninstall refused: %s", why)
        return {"ok": True, "preview": True, "message": why}
    if not script.is_file():
        raise RuntimeError("Uninstall-CSLearningHub.ps1 is missing")
    tmp = Path(tempfile.gettempdir()) / f"CSLH-uninstall-{secrets.token_hex(4)}.ps1"
    shutil.copy2(script, tmp)
    shortcut = get_settings().get("shortcutPath", "")
    args = ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", str(tmp),
            "-AppRoot", str(ROOT_DIR), "-WaitPid", str(os.getpid()), "-Quiet"]
    if shortcut:
        args += ["-ShortcutPath", shortcut]
    subprocess.Popen(args, creationflags=0x08000000 | 0x00000008, close_fds=True)  # no window, detached
    log.info("uninstall handed off to %s", tmp)
    return {"ok": True, "preview": False}


# ----------------------------------------------------------------- startup
class LocalServer(ThreadingHTTPServer):
    """Loopback HTTP server. On Windows SO_REUSEADDR would let another process bind the same port,
    so use SO_EXCLUSIVEADDRUSE there; elsewhere keep the usual reuse (TIME_WAIT) behaviour."""
    allow_reuse_address = not IS_WINDOWS
    daemon_threads = True

    def server_bind(self) -> None:
        if IS_WINDOWS and hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def _probe_socket() -> socket.socket:
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    if IS_WINDOWS and hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
        s.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
    elif not IS_WINDOWS:
        # match ThreadingHTTPServer (allow_reuse_address): a just-closed port in TIME_WAIT is free
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    return s


def pick_port(preferred: int) -> int:
    for port in [preferred] + list(range(preferred + 1, preferred + 20)):
        with _probe_socket() as s:
            try:
                s.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def edge_window_args(edge: str, url: str, profile: Path) -> list[str]:
    """Flags for the Microsoft Edge app window. Opens maximized (no fixed pixel size)."""
    return [edge, f"--app={url}", f"--user-data-dir={profile}", "--no-first-run", "--no-default-browser-check",
            "--disable-sync", "--disable-features=msEdgeSidebarV2,msHubApps,Translate", "--start-maximized"]


def spawn_edge(url: str) -> subprocess.Popen:
    edge = find_edge()
    if not edge:
        raise RuntimeError("Microsoft Edge (msedge.exe) was not found; it is needed for the app window.")
    profile = DATA_DIR / "edge-profile"
    profile.mkdir(parents=True, exist_ok=True)
    return subprocess.Popen(edge_window_args(edge, url, profile), close_fds=True)


def launch_window(url: str) -> None:
    STATE.edge = spawn_edge(url)
    log.info("app window started (pid %s)", STATE.edge.pid)

    def watch() -> None:
        STATE.edge.wait()
        if not STATE.stopping.is_set():
            STATE.stop("app window closed")
    threading.Thread(target=watch, daemon=True).start()


_instance_mutex = None  # kept referenced so Windows holds the mutex for the life of the process


def running_instance() -> dict | None:
    """Another healthy copy of this app using the same data folder, from its run.json, or None."""
    try:
        info = json.loads(RUN_FILE.read_text(encoding="utf-8"))
        if int(info.get("pid", 0)) == os.getpid():
            return None
        import urllib.request
        with urllib.request.urlopen(f"http://127.0.0.1:{int(info['port'])}/api/health", timeout=1.5) as r:
            h = json.loads(r.read().decode("utf-8"))
        return info if h.get("ok") and h.get("app") == APP_NAME else None
    except Exception:  # noqa: BLE001  (no file, stale file, nothing listening)
        return None


def hold_instance_mutex() -> bool:
    """Windows named mutex so two launches in the same instant can't both start a server.
    Returns False when another copy already holds it. Never blocks start-up if the API is unavailable."""
    global _instance_mutex
    if not IS_WINDOWS:
        return True
    try:
        import ctypes
        import hashlib
        k32 = ctypes.windll.kernel32
        k32.CreateMutexW.restype = ctypes.c_void_p
        name = "Local\\CSLearningHub-" + hashlib.sha1(str(DATA_DIR).lower().encode("utf-8")).hexdigest()[:16]
        _instance_mutex = k32.CreateMutexW(None, True, name)
        return k32.GetLastError() != 183  # 183 = ERROR_ALREADY_EXISTS (another copy holds it)
    except Exception:  # noqa: BLE001
        return True


def main() -> int:
    ap = argparse.ArgumentParser(description=APP_FULL_NAME)
    ap.add_argument("--port", type=int, default=DEFAULT_PORT)
    ap.add_argument("--no-window", action="store_true", help="serve only; do not open the Edge app window (box preview)")
    ap.add_argument("--verbose", action="store_true")
    a = ap.parse_args()
    STATE.no_window = a.no_window
    try:
        setup_logging(a.verbose)
    except Exception:  # noqa: BLE001
        write_last_error(traceback.format_exc())
        return 1
    # Single instance: a second launch opens a window on the running app and exits.
    peer = running_instance()
    if peer is None and not hold_instance_mutex():
        for _ in range(20):          # the first copy is still starting; wait for its run.json
            time.sleep(0.25)
            peer = running_instance()
            if peer:
                break
        if peer is None:
            return 0
    if peer:
        log.info("already running (pid %s, %s); not starting a second server", peer.get("pid"), peer.get("url"))
        if not a.no_window:
            try:
                spawn_edge(peer["url"])
            except Exception:  # noqa: BLE001
                log.exception("could not open a window on the running app")
        return 0
    try:
        init_db()
        STATE.port = pick_port(a.port)
        STATE.server = LocalServer(("127.0.0.1", STATE.port), Handler)
        STATE.server.daemon_threads = True
        url = f"http://127.0.0.1:{STATE.port}/"
        RUN_FILE.write_text(json.dumps({"port": STATE.port, "pid": os.getpid(), "url": url, "started": now_iso()}), encoding="utf-8")
        log.info("%s %s listening on %s (data: %s)", APP_NAME, VERSION, url, DATA_DIR)
        if not a.no_window:
            launch_window(url)
            threading.Thread(target=ensure_shortcut, daemon=True).start()   # install-time Desktop shortcut
        if LAST_ERROR.exists():
            LAST_ERROR.unlink(missing_ok=True)
        STATE.server.serve_forever(poll_interval=0.25)
    except Exception:  # noqa: BLE001
        msg = traceback.format_exc()
        log.error("startup/run failure:\n%s", msg)
        write_last_error(msg)
        STATE.kill_edge()
        return 1
    finally:
        try:
            if STATE.server:
                STATE.server.server_close()
            if RUN_FILE.exists():
                RUN_FILE.unlink(missing_ok=True)
        except OSError:
            pass
    log.info("stopped; port %s released", STATE.port)
    return 0


if __name__ == "__main__":
    sys.exit(main())
