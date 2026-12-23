#!/usr/bin/env python3
"""Check that every glossary entry points only at lessons that use its term.

The glossary (app-src/lessons/lesson20.tsx) promises a link to "the lesson that explains it".
This check catches the plain failure: an entry that lists a lesson in which neither the term nor
its spelled-out form appears at all. It cannot judge whether a lesson explains a term well; that
still needs a reader. Link cards (lines with href:) do not count as the lesson using a term.

Exit 0 when every pointer holds, 1 when one does not, 2 when the glossary could not be read.
"""
import io
import os
import re
import sys
sys.dont_write_bytecode = True   # the import below must not leave a __pycache__ folder in tooling/
from build_search_index import LESSONS as LAST  # noqa: E402  (the count of lessons, shared with the build)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LESSONS = os.path.join(ROOT, "app-src", "lessons")

# Terms a lesson writes in another form than the glossary heading.
ALIASES = {
    "ESC1–16": ["ESC1"],
    "DV / OV / EV": ["DV"],
    "Keystore / truststore": ["keystore", "truststore"],
    "PKCS#12": ["PKCS12"],
}

ENTRY = re.compile(r'\{\s*a:\s*"((?:[^"\\]|\\.)*)",\s*x:\s*"((?:[^"\\]|\\.)*)",.*?\bp:\s*\[([0-9,\s]*)\]')


def out(text):
    sys.stdout.buffer.write((text + "\n").encode("utf-8"))


def lesson_text(n):
    path = os.path.join(LESSONS, "lesson%02d.tsx" % n)
    with io.open(path, "r", encoding="utf-8") as fh:
        return "\n".join(line for line in fh.read().splitlines() if "href:" not in line)


def variants(a, x):
    terms = list(ALIASES.get(a, []))
    terms += [t.strip() for t in a.split(" / ")]
    # A split expansion keeps only its multi-word parts: "Domain" alone would match almost any lesson.
    parts = [t.strip() for t in x.split(" / ")]
    terms += [t for t in parts if len(parts) == 1 or " " in t]
    return [t for t in terms if t]


def found(term, text):
    if term.upper() == term and re.search(r"[A-Z]", term):
        # an acronym: the exact letters, not part of a longer word
        # the hyphen in the look-behind keeps KEM from being found inside ML-KEM
        return re.search(r"(?<![A-Za-z0-9-])" + re.escape(term) + r"(?![A-Za-z0-9])", text) is not None
    return term.lower() in text.lower()


def main():
    try:
        with io.open(os.path.join(LESSONS, "lesson20.tsx"), "r", encoding="utf-8") as fh:
            src = fh.read()
    except OSError as err:
        out("validate_glossary: cannot read the glossary: %s" % err)
        return 2
    start = src.find("export const GLOSSARY")
    end = src.find("\n];", start)
    if start < 0 or end < 0:
        out("validate_glossary: GLOSSARY list not found in lesson20.tsx")
        return 2
    rows = [ln for ln in src[start:end].splitlines() if ln.strip().startswith("{ a:")]
    entries = []
    for ln in rows:
        m = ENTRY.search(ln)
        if not m:
            out("validate_glossary: cannot parse entry: %s" % ln.strip()[:90])
            return 2
        a = m.group(1).replace('\\"', '"')
        x = m.group(2).replace('\\"', '"')
        p = [int(v) for v in m.group(3).replace(" ", "").split(",") if v]
        entries.append((a, x, p))
    if len(entries) < 100:
        out("validate_glossary: only %d entries parsed; the format may have changed" % len(entries))
        return 2
    cache = {}
    bad = []
    for a, x, p in entries:
        if not p:
            bad.append("%s: no lesson listed" % a)
        for n in p:
            if n == 20 or not 1 <= n <= LAST:   # 20 is the glossary itself
                bad.append("%s: lesson %d does not exist" % (a, n))
                continue
            if n not in cache:
                cache[n] = lesson_text(n)
            if not any(found(t, cache[n]) for t in variants(a, x)):
                bad.append("%s: CS %d never uses the term" % (a, n))
    if bad:
        out("validate_glossary: %d pointer(s) do not hold" % len(bad))
        for b in bad:
            out("  " + b)
        return 1
    out("validate_glossary: %d entries, every listed lesson uses the term" % len(entries))
    return 0


if __name__ == "__main__":
    sys.exit(main())
