"""Validate the data files behind the pages added in 1.7.0: app-src/content/dates.json (Key dates), cases.json (Incident
cases) and certlinks.json (Your certificate). Run from the repository root (tooling/build.sh does).

The three files point into the lessons by section id and fold chain. A renamed heading would quietly send the reader to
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
cases = load("cases.json")["cases"]
seen = set()
for c in cases:
    w = f"cases.json '{c.get('id')}'"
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
    for k in checks:
        kw = f"{w} check '{k.get('id')}'"
        if k.get("weight") not in {"proof", "clue", "normal"}:
            errs.append(f"{kw}: weight must be proof, clue or normal")
        for key in ("label", "finding"):
            text_ok(f"{kw} {key}", k.get(key))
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

for note in notes:
    print("NOTE: " + note)
if errs:
    print("ERRORS:")
    for e in errs:
        print("  " + e)
    sys.exit(1)
print("data files OK")
