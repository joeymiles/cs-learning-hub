"""Validate the mind map keywords: every keyword of a lesson (all but the glossary, 20) names the lesson section (and fold chain) that explains it,
and that section and fold chain really exist in the lesson source. Without this check a renamed heading would quietly send the
reader to the top of the lesson again. It also fails when a lesson has no branch, so a line it does not
understand can never be skipped in silence."""
import json, re, subprocess, sys, pathlib
sys.dont_write_bytecode = True   # the import below must not leave a __pycache__ folder in tooling/
from build_search_index import LESSONS  # noqa: E402  (the count of lessons, shared with the build)
if hasattr(sys.stdout, "reconfigure"): sys.stdout.reconfigure(encoding="utf-8", errors="replace")
root = pathlib.Path(__file__).resolve().parent.parent
anchors = {int(k): (set(v["sections"]), set(v["folds"])) for k, v in json.loads(subprocess.check_output(["node", str(root / "tooling/anchors.cjs"), "--json"], cwd=root)).items()}
src = (root / "app-src/lessons/mindmap.tsx").read_text(encoding="utf-8")
STR = r'"(?:[^"\\]|\\.)*"'
a = src.index("export const BRANCHES")
body = src[a:src.index("\n];", a)]
heads = list(re.finditer(r'\{\s*name:\s*' + STR + r'\s*,\s*page:\s*"CS (\d+)"', body))
LEAF = re.compile(r'^\s*\{\s*k:\s*(' + STR + r')\s*,\s*d:\s*' + STR + r'(?:\s*,\s*s:\s*"([^"]*)")?(?:\s*,\s*f:\s*\[([^\]]*)\])?\s*\}\s*,?\s*(?://.*)?$')
errs = []; total = 0; folded = 0; seen = {}
for i, h in enumerate(heads):
    n = int(h.group(1))
    block = body[h.end():heads[i + 1].start() if i + 1 < len(heads) else len(body)]
    count = 0
    for line in block.split("\n"):
        if "k:" not in line: continue
        m = LEAF.match(line)
        if not m:
            errs.append(f"CS {n}: cannot read keyword line: {line.strip()[:80]}"); continue
        count += 1
        k, s, f = json.loads(m.group(1)), m.group(2), m.group(3)
        if n == 20: continue
        total += 1
        if not s:
            errs.append(f"CS {n} '{k}': no section (s)"); continue
        secs, folds = anchors.get(n, (set(), set()))
        if s not in secs: errs.append(f"CS {n} '{k}': section '{s}' is not in lesson {n}")
        if f:
            folded += 1
            path = s + "/" + "/".join(re.findall(r'"([^"]+)"', f))
            if path not in folds: errs.append(f"CS {n} '{k}': fold path '{path}' is not in lesson {n}")
    if n in seen: errs.append(f"CS {n}: branch appears twice")
    seen[n] = count
missing = [n for n in range(1, LESSONS + 1) if not seen.get(n)]
if missing: errs.append(f"branches not found or without keywords: CS {missing} (the BRANCHES layout in mindmap.tsx changed)")
print(f"{total} mind map keywords in {len(seen)} branches, {folded} open a fold")
if errs:
    print("ERRORS:"); [print("  " + e) for e in errs]; sys.exit(1)
print("mindmap.tsx OK")
