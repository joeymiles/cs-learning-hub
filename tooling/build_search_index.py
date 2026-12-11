"""Write the three generated data files the app shell reads. Run from the repository root (tooling/build.cjs does).

1. app-src/shell/searchdata.ts: the section headings of every lesson, for the sidebar search.
2. app-src/shell/lessonmapdata.ts: for the "Lesson map" panel, each lesson's sections with the opening
   text of the section and the titles of its top-level folds, and the closing sections every lesson has
   (recap, key terms, related pages), which the panel lists in one line under the cards.
3. app-src/shell/qidmap.ts: the newest question-id rename map (app/content/qid-map-v<N>.json), so the
   web version can rename saved progress the same way app/server.py does for the desktop app.

Lesson text lives in JSX, so headings and text are read from the source at build time. The slug rule
matches slug() in app-src/kit/index.tsx, which gives each section and fold its id on the page.

Because every build starts here, two guards live here too. The script stops when the lesson files are
not exactly lesson01.tsx to lesson<LESSONS>.tsx, and when the question bank uses a retired id again.
"""
import html
import io
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LESSONS = 21
GLOSSARY = 20
# The web version has kept progress in the browser since question-id scheme 3, so every rename map after it runs there.
WEB_SINCE = 3
# A heading that most lessons share ("Key terms") is not a topic, so it is left out.
SHARED_FROM = 8
# Sections that close every lesson; the lesson map shows the teaching sections only.
MAP_SKIP = {"Say it in plain words", "Key terms", "Related pages and sources", "More in this series", "All pages"}
LEAD_MAX = 170      # a card's opening text: whole sentences up to this length
FIRST_MAX = 220     # the first sentence alone may run to this length before it is replaced or cut

SECTION = re.compile(r"<Section\b((?:[^>{]|\{[^}]*\})*)>")
HEADING = re.compile(r'\bheading="([^"]*)"')
ANCHOR = re.compile(r'\bid="([^"]*)"')
FOLD = re.compile(r"<Fold\b((?:[^>{]|\{[^}]*\})*)>")
TITLE = re.compile(r'\btitle="([^"]*)"')
HINT = re.compile(r'\bhint="([^"]*)"')
TEXT = re.compile(r"<Text>(.*?)</Text>", re.S)
CONTROL = re.compile(r"(?:Press|Pick|Toggle|Choose|Click|Switch|Watch|Step|Try|Change|Enter|Follow|Compare|Now)\b")


def slug(text):
    s = unicodedata.normalize("NFKD", text.lower())
    s = "".join(c for c in s if not 0x300 <= ord(c) <= 0x36F)
    s = re.sub(r"&[a-z]+;", "", s)
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s[:80]


def write(path, lines):
    with io.open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines))


def is_instruction(sentence):
    """A sentence that tells the reader to work an animation ("Press play", "Pick a client"). It means nothing on a card."""
    return bool(CONTROL.match(sentence)) or "animation" in sentence.lower()


def lead_of(body):
    """The section's opening text for its card: whole sentences from the first plain <Text> before any fold.
    A <Text> that opens with an instruction for an animation is that animation's caption, so it is skipped."""
    top = body.split("<Fold", 1)[0]
    for m in TEXT.finditer(top):
        raw = re.sub(r"</?(?:b|i|em|strong)>", "", m.group(1))
        if "{" in raw or "<" in raw:
            continue
        text = re.sub(r"\s+", " ", html.unescape(raw)).strip()
        parts = re.split(r"(?<=[.?!]) ", text)
        if is_instruction(parts[0]):
            continue
        lead, used = parts[0], 1
        # a very short opening ("Two files, two jobs.") needs the sentence after it
        while len(lead) < 40 and used < len(parts) and not is_instruction(parts[used]):
            lead, used = lead + " " + parts[used], used + 1
        if len(lead) > FIRST_MAX:
            fits = [p for p in parts[used:] if len(p) <= LEAD_MAX and not is_instruction(p)]
            if fits:
                return fits[0]
            cut = lead[:FIRST_MAX]
            return cut[:cut.rfind(" ")].rstrip(",;:") + "…"
        if used < len(parts) and not is_instruction(parts[used]) and len(lead) + 1 + len(parts[used]) <= LEAD_MAX:
            lead += " " + parts[used]
        return lead
    return ""


def lesson_numbers():
    """The numbers of the lesson files in app-src/lessons (lesson01.tsx gives 1), in order."""
    names = (re.fullmatch(r"lesson(\d+)\.tsx", p.name) for p in (ROOT / "app-src" / "lessons").iterdir())
    return sorted(int(m.group(1)) for m in names if m)


def retired_ids():
    """Question ids that must never name a question again: {old id: (the map file that retired it, its new id)}.

    They are the old ids in every rename map the web version applies, which is every map after scheme WEB_SINCE.
    The web version renames saved progress on every start, so a retired id that came back would be renamed away
    each time the page opens. The older maps are left out on purpose: they renumbered whole lessons, so their
    old ids name other questions today, and they only ever ran once, in the desktop app."""
    retired = {}
    for p in sorted((ROOT / "app" / "content").glob("qid-map-v*.json")):
        if int(re.search(r"v(\d+)", p.name).group(1)) > WEB_SINCE:
            for old, new in json.loads(p.read_text(encoding="utf-8"))["map"].items():
                retired[old] = (p.name, new)
    return retired


def main():
    found = lesson_numbers()
    if found != list(range(1, LESSONS + 1)):
        raise SystemExit(f"app-src/lessons holds the lesson files {found}, but LESSONS is {LESSONS} in tooling/build_search_index.py: "
                         f"lesson01.tsx to lesson{LESSONS:02d}.tsx are expected, with no gap and none extra. After adding or removing a lesson, "
                         "change the number here and in tooling/anchors.cjs, validate_mindmap.py, validate_glossary.py and validate_data.py")
    rows = []
    lesson_map = {}
    lesson_tail = {}
    for n in range(1, LESSONS + 1):
        src = (ROOT / "app-src" / "lessons" / f"lesson{n:02d}.tsx").read_text(encoding="utf-8")
        seen = set()
        cards = []
        tail = []
        for m in SECTION.finditer(src):
            h = HEADING.search(m.group(1))
            if not h:
                continue
            heading = html.unescape(h.group(1)).strip()
            a = ANCHOR.search(m.group(1))
            sid = a.group(1) if a else slug(heading)
            if not heading or not sid or sid in seen:
                continue
            seen.add(sid)
            rows.append({"n": n, "h": heading, "s": sid})
            if n == GLOSSARY:
                continue
            if heading in MAP_SKIP:
                tail.append({"h": heading, "s": sid})
                continue
            end = src.find("</Section>", m.end())
            body = src[m.end():end if end >= 0 else len(src)]
            folds = []
            for fm in FOLD.finditer(body):
                attrs = fm.group(1)
                t = TITLE.search(attrs)
                if "level=" in attrs or not t:
                    continue
                fold = {"t": html.unescape(t.group(1)), "f": slug(html.unescape(t.group(1)))}
                hint = HINT.search(attrs)
                if hint:
                    fold["hint"] = html.unescape(hint.group(1))
                folds.append(fold)
            cards.append({"h": heading, "s": sid, "lead": lead_of(body), "folds": folds})
        if cards:
            lesson_map[n] = cards
            lesson_tail[n] = tail
    shared = {h for h, c in Counter(r["h"] for r in rows).items() if c >= SHARED_FROM}
    rows = [r for r in rows if r["h"] not in shared]
    lines = ["/* Generated by tooling/build_search_index.py from the lesson sources. Do not edit by hand. */",
             "export const SECTION_INDEX: { n: number; h: string; s: string }[] = ["]
    lines += ["  " + json.dumps(r, ensure_ascii=False) + "," for r in rows]
    lines += ["];", ""]
    write(ROOT / "app-src" / "shell" / "searchdata.ts", lines)
    print(f"search index: {len(rows)} section headings ({len(shared)} shared headings left out)")

    lines = ["/* Generated by tooling/build_search_index.py from the lesson sources. Do not edit by hand.",
             "   For each lesson: its teaching sections in page order. h = heading, s = section id, lead = the section's opening text,",
             "   folds = its top-level folds (t = title, f = fold id, hint = the grey note beside the title). */",
             "export type MapFold = { t: string; f: string; hint?: string };",
             "export type MapSection = { h: string; s: string; lead: string; folds: MapFold[] };",
             "export const LESSON_MAP: Record<number, MapSection[]> = {"]
    for n in sorted(lesson_map):
        lines.append(f"  {n}: [")
        lines += ["    " + json.dumps(c, ensure_ascii=False) + "," for c in lesson_map[n]]
        lines.append("  ],")
    lines += ["};",
              "/* The closing sections each lesson has after its teaching sections (recap, key terms, related pages). */",
              "export const LESSON_TAIL: Record<number, { h: string; s: string }[]> = {"]
    lines += [f"  {n}: " + json.dumps(lesson_tail[n], ensure_ascii=False) + "," for n in sorted(lesson_tail)]
    lines += ["};", ""]
    write(ROOT / "app-src" / "shell" / "lessonmapdata.ts", lines)
    no_lead = [f"CS {n} '{c['h']}'" for n in sorted(lesson_map) for c in lesson_map[n] if not c["lead"]]
    print(f"lesson map: {sum(len(v) for v in lesson_map.values())} sections in {len(lesson_map)} lessons"
          + (f"; no opening text found for {len(no_lead)}: {', '.join(no_lead)}" if no_lead else ""))

    maps = sorted((ROOT / "app" / "content").glob("qid-map-v*.json"), key=lambda p: int(re.search(r"v(\d+)", p.name).group(1)))
    spec = json.loads(maps[-1].read_text(encoding="utf-8"))
    # The web version has saved progress since scheme WEB_SINCE and applies only the newest map, on every start.
    if len([p for p in maps if int(re.search(r"v(\d+)", p.name).group(1)) > WEB_SINCE]) > 1:
        raise SystemExit(f"qidmap.ts carries only the newest question-id map, but web browsers have saved progress since scheme {WEB_SINCE}: "
                         f"write every step after v{WEB_SINCE} to qidmap.ts and apply them in order in shell/webstore.ts")
    if set(spec["map"]) & set(spec["map"].values()):
        raise SystemExit(f"{maps[-1].name}: an old id is also a new id; the web rename runs on every start and would rename it twice")
    # A retired id must stay retired, for the same reason: the web rename would take the new question's progress on every start.
    bank = json.loads((ROOT / "app" / "content" / "questions.json").read_text(encoding="utf-8"))
    retired = retired_ids()
    back = sorted(q.get("id") for q in bank["questions"] if q.get("id") in retired)
    if back:
        raise SystemExit("app/content/questions.json uses retired question ids again: "
                         + ", ".join(f"{i} ({retired[i][0]} renamed it to {retired[i][1]})" for i in back)
                         + ". Give each of these questions a number that was never used")
    lines = [f"/* Generated by tooling/build_search_index.py from app/content/{maps[-1].name}. Do not edit by hand.",
             "   The web version uses it to rename saved question ids (shell/webstore.ts, on every start; it does nothing when no old id is left);",
             "   the desktop app does the same once in app/server.py. */",
             f"export const QID_SCHEME = {int(spec['scheme'])};",
             "export const QID_RENAMES: Record<string, string> = {"]
    lines += [f"  {json.dumps(k)}: {json.dumps(v)}," for k, v in spec["map"].items()]
    lines += ["};", ""]
    write(ROOT / "app-src" / "shell" / "qidmap.ts", lines)
    print(f"question-id map: scheme {spec['scheme']}, {len(spec['map'])} renames")


if __name__ == "__main__":
    main()
