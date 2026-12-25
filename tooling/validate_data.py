"""Validate the data files behind the pages added in 1.7.0 and 1.8.0: app-src/content/dates.json (Key dates),
cases.json (Incident cases), certlinks.json (Decode a certificate) and toolbox.json (Toolbox). Run from the repository
root (tooling/build.cjs does).

The four files point into the lessons by section id and fold chain. A renamed heading would quietly send the reader to
the top of a lesson, so every link is checked against the lesson sources (tooling/anchors.cjs). The rest of the checks
are the rules each page relies on: ids are unique, a case has exactly one right cause and its proof checks exist, a
date is a real date. Exit code 1 on any error."""
import datetime
import json
import pathlib
import re
import subprocess
import sys

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "app-src" / "content"
STUDY = set(range(1, 20)) | {21}
LEVELS = {"entry", "beginner", "intermediate", "advanced"}
ID = re.compile(r"^(?=.{1,60}$)[a-z0-9]+(?:-[a-z0-9]+)*$")     # 60: the longest key the saved marks accept
URL = re.compile(r"https?://")
# Characters the project keeps out of its text: emoji and other pictographs.
PICTO = re.compile("[\U0001F000-\U0001FAFF\u2300-\u23ff\u2600-\u27bf\u2b00-\u2bff\ufe0f]")

anchors = {int(k): (set(v["sections"]), set(v["folds"]))
           for k, v in json.loads(subprocess.check_output(["node", str(ROOT / "tooling" / "anchors.cjs"), "--json"], cwd=ROOT)).items()}
errs = []
notes = []      # things to look at that do not fail the build


def link_ok(where, link):
    n, s, f = link.get("n"), link.get("s"), link.get("f", [])
    if "f" not in link and where.startswith("dates.json"):
        errs.append(f"{where}: f is missing (use [] when the text is directly in the section)")
    if n not in STUDY:
        errs.append(f"{where}: lesson {n!r} is not a study lesson")
        return
    secs, folds = anchors.get(n, (set(), set()))
    if s not in secs:
        errs.append(f"{where}: section '{s}' is not in lesson {n}")
        return
    if not isinstance(f, list):
        errs.append(f"{where}: f must be a list")
    elif f and s + "/" + "/".join(f) not in folds:
        errs.append(f"{where}: fold path '{s}/{'/'.join(f)}' is not in lesson {n}")


def text_ok(where, value, limit=None, prose=False):
    """prose: the page turns a web address in this text into a live link, so it must not hold one outside backticks."""
    if not isinstance(value, str) or not value.strip():
        errs.append(f"{where}: empty text")
        return
    if prose and URL.search(re.sub(r"`[^`]+`", "", value)):
        errs.append(f"{where}: holds a web address outside backticks; it would become a live link to a made-up host")
    if PICTO.search(value):
        errs.append(f"{where}: holds an emoji or pictograph")
    if limit and len(value.split()) > limit:
        errs.append(f"{where}: {len(value.split())} words, the limit is {limit}")


DOUBLE_QUOTES = '"' + chr(0x201C) + chr(0x201D)     # the straight mark and the two curly ones


def no_double_quote(where, value):
    """For a dry line: a general saying or the closing line of a case. The pages set such a line in double quote
    marks themselves, so a double quote inside it would show two marks in a row. Quote inside it with single quotes."""
    if isinstance(value, str) and any(mark in value for mark in DOUBLE_QUOTES):
        errs.append(f"{where}: holds a double quote mark; the page adds its own around the line, so use single quotes inside it")


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


# ---- dates.json
dates = load("dates.json")
tracks = {t["key"] for t in dates["tracks"]}
seen = set()
for it in dates["items"]:
    w = f"dates.json '{it.get('id')}'"
    if not ID.match(str(it.get("id", ""))) or it["id"] in seen:
        errs.append(f"{w}: id missing, badly formed or used twice")
    seen.add(it.get("id"))
    try:
        datetime.date.fromisoformat(it["date"])
    except (KeyError, ValueError):
        errs.append(f"{w}: date is not a real YYYY-MM-DD date")
    if it.get("track") not in tracks:
        errs.append(f"{w}: unknown track {it.get('track')!r}")
    if it.get("firm") not in {"done", "rule", "plan"}:
        errs.append(f"{w}: firm must be done, rule or plan")
    for key in ("shown", "title", "what", "who"):
        text_ok(f"{w} {key}", it.get(key))
    m = re.fullmatch(r"(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})", it.get("shown", ""))
    if m:
        want = datetime.date.fromisoformat(it["date"])
        months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        if (int(m.group(1)), m.group(2), int(m.group(3))) != (want.day, months[want.month - 1], want.year):
            errs.append(f"{w}: shown '{it['shown']}' is not the day in date {it['date']}")
    for key in ("from", "until"):
        if key in it:
            try:
                datetime.date.fromisoformat(it[key])
            except ValueError:
                errs.append(f"{w}: {key} is not a real YYYY-MM-DD date")
    if it.get("from", it.get("date", "")) > it.get("date", "") or it.get("until", it.get("date", "")) < it.get("date", ""):
        errs.append(f"{w}: date must lie between from and until")
    if m and ("from" in it or "until" in it):
        errs.append(f"{w}: an entry with an exact day has no from or until")
    if it.get("firm") in {"rule", "plan"} and it.get("until", it.get("date", "9999")) < datetime.date.today().isoformat():
        notes.append(f"{w}: its date has passed and it is still marked '{it['firm']}'; check the lesson and mark it done if it happened")
    link_ok(w, it)
print(f"dates.json: {len(dates['items'])} dates in {len(tracks)} tracks")

# ---- cases.json
case_file = load("cases.json")
cases = case_file["cases"]
case_areas = [a.get("id") for a in case_file.get("areas", [])]
if len(case_areas) != len(set(case_areas)) or len(case_areas) < 2:
    errs.append("cases.json: areas must hold at least two different ids")
for a in case_file.get("areas", []):
    text_ok(f"cases.json area '{a.get('id')}' name", a.get("name"), 4)
    text_ok(f"cases.json area '{a.get('id')}' ask", a.get("ask"), 8)
    if not any(c.get("area") == a.get("id") for c in cases):
        errs.append(f"cases.json area '{a.get('id')}': no case is in it")
if not case_file.get("sayings"):
    errs.append("cases.json: sayings is empty")
for i, line in enumerate(case_file.get("sayings", [])):
    text_ok(f"cases.json saying {i + 1}", line, 22)
    no_double_quote(f"cases.json saying {i + 1}", line)
seen = set()
for c in cases:
    w = f"cases.json '{c.get('id')}'"
    text_ok(f"{w} short", c.get("short"), 6)
    if len(c.get("short") or "") > 32:
        errs.append(f"{w}: short is over 32 characters and would not fit its pill on the map")
    if c.get("area") not in case_areas:
        errs.append(f"{w}: area '{c.get('area')}' is not in areas")
    text_ok(f"{w} said", c.get("said"), 26)
    no_double_quote(f"{w} said", c.get("said"))
    if not ID.match(str(c.get("id", ""))) or c["id"] in seen:
        errs.append(f"{w}: id missing, badly formed or used twice")
    seen.add(c.get("id"))
    if c.get("level") not in LEVELS:
        errs.append(f"{w}: unknown level {c.get('level')!r}")
    if not c.get("lessons") or any(n not in STUDY for n in c["lessons"]):
        errs.append(f"{w}: lessons must list study lessons")
    for key in ("title", "time"):
        text_ok(f"{w} {key}", c.get(key))
    text_ok(f"{w} scene", c.get("scene"), 70, prose=True)
    text_ok(f"{w} symptom.source", c.get("symptom", {}).get("source"))
    text_ok(f"{w} symptom.text", c.get("symptom", {}).get("text"))
    for i, fact in enumerate(c.get("facts", [])):
        text_ok(f"{w} fact {i + 1}", fact, prose=True)
    checks = c.get("checks", [])
    ids = [k.get("id") for k in checks]
    if not 5 <= len(checks) <= 8 or len(set(ids)) != len(ids):
        errs.append(f"{w}: needs 5 to 8 checks with different ids")
    if len({" ".join(str(k.get("short")).lower().split()) for k in checks}) != len(checks):
        errs.append(f"{w}: two checks have the same short name")
    for k in checks:
        kw = f"{w} check '{k.get('id')}'"
        if k.get("weight") not in {"proof", "clue", "normal"}:
            errs.append(f"{kw}: weight must be proof, clue or normal")
        for key in ("short", "label", "finding"):
            text_ok(f"{kw} {key}", k.get(key))
        if len(k.get("short") or "") > 26:
            errs.append(f"{kw}: short is over 26 characters; it is a keyword on the Practice map")
        text_ok(f"{kw} reading", k.get("reading"), 55)
        if not isinstance(k.get("how"), str):
            errs.append(f"{kw}: how must be text (it may be empty)")
        elif PICTO.search(k["how"]):
            errs.append(f"{kw}: how holds an emoji or pictograph")
    proof = c.get("proof", [])
    marked = sorted(k["id"] for k in checks if k.get("weight") == "proof")
    if not proof or sorted(proof) != marked:
        errs.append(f"{w}: proof {proof} must list exactly the checks whose weight is proof {marked}")
    causes = c.get("causes", [])
    cids = [x.get("id") for x in causes]
    if not 3 <= len(causes) <= 6 or len(set(cids)) != len(cids):
        errs.append(f"{w}: needs 3 to 6 causes with different ids")
    if sum(1 for x in causes if x.get("right") is True) != 1:
        errs.append(f"{w}: exactly one cause must be right")
    for x in causes:
        text_ok(f"{w} cause '{x.get('id')}' label", x.get("label"))
        text_ok(f"{w} cause '{x.get('id')}' why", x.get("why"), 55, prose=True)
    for key in ("fix", "prevent"):
        if not c.get(key):
            errs.append(f"{w}: {key} is empty")
        for i, line in enumerate(c.get(key, [])):
            text_ok(f"{w} {key} {i + 1}", line, prose=True)
    if not c.get("learn"):
        errs.append(f"{w}: learn is empty")
    for i, link in enumerate(c.get("learn", [])):
        text_ok(f"{w} learn {i + 1} label", link.get("label"))
        link_ok(f"{w} learn {i + 1}", link)
        if link.get("n") not in c.get("lessons", []):
            errs.append(f"{w} learn {i + 1}: lesson {link.get('n')} is not in the case's lessons list")
# The case page and the Practice map show the names of the checks before any is opened. When the proofs always came
# last, their place would give them away.
last = sum(1 for c in cases if c.get("checks") and c["checks"][-1].get("weight") == "proof")
if last * 2 > len(cases):
    errs.append(f"cases.json: in {last} of {len(cases)} cases the last check is a proof, so a reader learns to open the last one; mix the order")
print(f"cases.json: {len(cases)} cases, {sum(len(c.get('checks', [])) for c in cases)} checks")

# ---- certlinks.json
links = load("certlinks.json")["links"]
for key, link in links.items():
    text_ok(f"certlinks.json '{key}' label", link.get("label"))
    link_ok(f"certlinks.json '{key}'", link)
used = set(re.findall(r'\blink:\s*"([a-zA-Z0-9-]+)"', (ROOT / "app-src" / "shell" / "certpage.tsx").read_text(encoding="utf-8")))
for key in sorted(used - set(links)):
    errs.append(f"certpage.tsx uses link '{key}', which certlinks.json does not have")
for key in sorted(set(links) - used):
    errs.append(f"certlinks.json '{key}' is not used by certpage.tsx")
print(f"certlinks.json: {len(links)} links")

# ---- toolbox.json (1.8.0): commands, simulated runs and the rules that explain each output line
box = load("toolbox.json")
OSES = {"linux", "windows", "any"}
KINDS = {"healthy", "broken", "compare"}
# Hosts in a simulated output are made up (.example and the documentation address ranges). The names below belong to
# the tools and sites themselves and are the only real ones allowed in an output or a command.
REAL_HOSTS = {"curl.se", "crt.sh", "openssh.com", "rdap.org", "cloudflare-dns.com", "dns.google", "icann.org", "lookup.icann.org",
              "www.icann.org", "www.iana.org", "iana.org", "rdap.iana.org", "www.example.com", "example.com"}
HOSTLIKE = re.compile(r"\b[a-z0-9][a-z0-9.-]*\.(?:com|org|net|io|sh|se|gov|dev|app|info|uk|de|google)\b")
IPV4 = re.compile(r"(?<![\w.-])\d{1,3}(?:\.\d{1,3}){3}(?![\w.-])")
try:
    datetime.datetime.strptime(box.get("clock", ""), "%Y-%m-%dT%H:%M:%SZ")
except ValueError:
    errs.append("toolbox.json: clock is not a time like 2026-12-10T05:00:00Z")
text_ok("toolbox.json captured", box.get("captured"), prose=True)
tool_ids = [t.get("id") for t in box.get("tools", [])]
if len(tool_ids) != len(set(tool_ids)) or not tool_ids:
    errs.append("toolbox.json: tools is empty or has a repeated id")
for t in box.get("tools", []):
    text_ok(f"toolbox.json tool '{t.get('id')}' name", t.get("name"))
group_ids = [g.get("id") for g in box.get("groups", [])]
for g in box.get("groups", []):
    if not ID.match(g.get("id") or ""):
        errs.append(f"toolbox.json: group id '{g.get('id')}' is not lower-case words with hyphens")
    text_ok(f"toolbox.json group '{g.get('id')}' name", g.get("name"))
    text_ok(f"toolbox.json group '{g.get('id')}' blurb", g.get("blurb"), 30)
    text_ok(f"toolbox.json group '{g.get('id')}' ask", g.get("ask"), 8)
    if len(g.get("name") or "") > 26 or len(g.get("ask") or "") > 36:
        errs.append(f"toolbox.json group '{g.get('id')}': name or ask is too long for its place on the map")
if len(group_ids) != len(set(group_ids)):
    errs.append("toolbox.json: a group id is repeated")
tasks = box.get("tasks", [])
task_ids = [t.get("id") for t in tasks]
for dup in sorted({i for i in task_ids if task_ids.count(i) > 1}):
    errs.append(f"toolbox.json: task id '{dup}' is used more than once")
if "read" in task_ids:
    errs.append("toolbox.json: 'read' cannot be a task id (it is the address of the paste-back page)")


def real_hosts(where, value):
    for h in HOSTLIKE.findall(value.lower()):
        if h not in REAL_HOSTS and not h.endswith(".example.com"):
            errs.append(f"{where}: names the host '{h}'; outputs use made-up .example names only")
    for ip in IPV4.findall(value):
        if not ip.startswith(("192.0.2.", "198.51.100.", "203.0.113.")) and not ip.startswith("2.5."):      # 2.5.29.17 and the like are object ids
            errs.append(f"{where}: holds the address {ip}; outputs use the documentation ranges 192.0.2.x, 198.51.100.x and 203.0.113.x only")


for t in tasks:
    w = f"toolbox.json task '{t.get('id')}'"
    if not ID.match(t.get("id") or ""):
        errs.append(f"{w}: id is not lower-case words with hyphens")
    if t.get("group") not in group_ids:
        errs.append(f"{w}: group '{t.get('group')}' is not in groups")
    text_ok(f"{w} question", t.get("question"), 16)
    text_ok(f"{w} short", t.get("short"), 7)
    if len(t.get("short") or "") > 32:
        errs.append(f"{w}: short is over 32 characters and would not fit its pill on the map")
    if not (t.get("question") or "").rstrip().endswith("?"):
        errs.append(f"{w}: the question does not end with a question mark")
    text_ok(f"{w} why", t.get("why"), 45, prose=True)
    if not re.fullmatch(r"[A-Za-z0-9._-]{1,60}", t.get("file") or ""):
        errs.append(f"{w}: file must be a plain example file name")
    if "host" in t and t["host"] not in REAL_HOSTS:
        errs.append(f"{w}: host must be an example name")
    cmds = t.get("commands", [])
    oses = {c.get("os") for c in cmds}
    if not cmds or not oses <= OSES:
        errs.append(f"{w}: commands is empty or has an os outside {sorted(OSES)}")
    if len(oses) > 1 and "any" not in oses and not {"linux", "windows"} <= oses:
        errs.append(f"{w}: commands mix systems but leave one out")
    for i, c in enumerate(cmds):
        text_ok(f"{w} command {i + 1} label", c.get("label"))
        text_ok(f"{w} command {i + 1} cmd", c.get("cmd"))
        if c.get("note"):
            text_ok(f"{w} command {i + 1} note", c.get("note"), 45)
        for ph in re.findall(r"\{[^}]*\}", c.get("cmd", "")):
            if ph not in ("{host}", "{file}"):
                errs.append(f"{w} command {i + 1}: unknown placeholder {ph}")
        real_hosts(f"{w} command {i + 1}", c.get("cmd", ""))
    runs = t.get("runs", [])
    run_ids = [r.get("id") for r in runs]
    if not runs or len(run_ids) != len(set(run_ids)):
        errs.append(f"{w}: runs is empty or has a repeated id")
    if sum(1 for r in runs if r.get("kind") == "healthy") > 1:
        errs.append(f"{w}: more than one healthy run (the compare view needs exactly one to compare with)")
    for r in runs:
        rw = f"{w} run '{r.get('id')}'"
        if not ID.match(r.get("id") or ""):
            errs.append(f"{rw}: id is not lower-case words with hyphens")
        if r.get("kind") not in KINDS:
            errs.append(f"{rw}: kind '{r.get('kind')}' is not one of {sorted(KINDS)}")
        if r.get("source") not in ("captured", "written"):
            errs.append(f"{rw}: source must be 'captured' or 'written'")
        if r.get("tool") not in tool_ids:
            errs.append(f"{rw}: tool '{r.get('tool')}' is not in tools")
        text_ok(f"{rw} label", r.get("label"), 8)
        text_ok(f"{rw} verdict", r.get("verdict"), 70, prose=True)
        real_hosts(rw + " verdict", r.get("verdict") or "")
        text_ok(f"{rw} output", r.get("output"))
        if not re.match(r"^(\$ |PS> |[A-Z]:\\[^>]*> ?|Browser: https://)", r.get("prompt") or ""):
            errs.append(f"{rw}: the prompt must start with '$ ', 'PS> ', a drive prompt or 'Browser: https://'")
        out_lines = (r.get("output") or "").split("\n")
        if len(out_lines) > 80:
            errs.append(f"{rw}: {len(out_lines)} output lines, the limit is 80")
        if not r.get("look"):
            errs.append(f"{rw}: look is empty; name the line that carries the answer")
        real_hosts(rw + " output", r.get("output") or "")
        real_hosts(rw + " prompt", r.get("prompt") or "")
    if not t.get("learn"):
        errs.append(f"{w}: learn is empty")
    for i, link in enumerate(t.get("learn", [])):
        text_ok(f"{w} learn {i + 1} label", link.get("label"))
        link_ok(f"{w} learn {i + 1}", link)
for r in box.get("rules", []):
    rw = f"toolbox.json rule '{r.get('re')}'"
    if r.get("tool") != "any" and r.get("tool") not in tool_ids:
        errs.append(f"{rw}: tool '{r.get('tool')}' is not in tools")
    if r.get("tone") not in ("ok", "bad", "info"):
        errs.append(f"{rw}: tone must be ok, bad or info")
    text_ok(f"{rw} mean", r.get("mean"), 45)
    if "date" in r and r["date"].get("kind") not in ("expiry", "soon", "start", "crl", "sshto"):
        errs.append(f"{rw}: unknown date kind")
sites = box.get("sites", [])
if len({s.get("url") for s in sites}) != len(sites):
    errs.append("toolbox.json: a site address is repeated")
for s in sites:
    sw = f"toolbox.json site '{s.get('name')}'"
    text_ok(f"{sw} name", s.get("name"))
    text_ok(f"{sw} what", s.get("what"), 45)
    text_ok(f"{sw} tells", s.get("tells"), 45)
    if not re.fullmatch(r"https://[a-z0-9.-]+(/[A-Za-z0-9._~/-]*)?", s.get("url") or ""):
        errs.append(f"{sw}: the address must be a plain https address with no query")
js = json.loads(subprocess.check_output(["node", str(ROOT / "tooling" / "toolbox_check.cjs")], cwd=ROOT))
errs.extend("toolbox.json " + e for e in js["errors"])
for key, lines in sorted(js["unread"].items()):
    notes.append(f"toolbox.json {key}: {len(lines)} output line(s) have no explanation, first: {lines[0][:60]}")
if js["idle"]:
    notes.append(f"toolbox.json: {len(js['idle'])} rules are used by no simulated run (they serve pasted output only)")
print(f"toolbox.json: {len(tasks)} tasks, {sum(len(t.get('runs', [])) for t in tasks)} runs, {js['rules']} rules, {len(sites)} sites")

for note in notes:
    print("NOTE: " + note)
if errs:
    print("ERRORS:")
    for e in errs:
        print("  " + e)
    sys.exit(1)
print("data files OK")
