"""One-time conversion of the Grok Page sources (src-pages/*.txt) into app-src/lessons/*.tsx.
Run once; after that the .tsx files are the maintained source (improvements are hand edits)."""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = root / "src-pages"; dst = root / "app-src" / "lessons"; dst.mkdir(parents=True, exist_ok=True)
FOLD_RE = re.compile(r"^function Fold\(.*?^}\n", re.S | re.M)
names = {"hub.txt": "hub.tsx", "mindmap.txt": "mindmap.tsx"}
names.update({f"pki{n:02d}.txt": f"lesson{n:02d}.tsx" for n in range(1, 18)})
for s, d in names.items():
    txt = (src / s).read_text(encoding="utf-8")
    start = txt.index("import ")
    txt = txt[start:]
    txt = re.sub(r"</cursor_untrusted_data[^>]*>\s*$", "", txt).rstrip() + "\n"
    had_fold = bool(FOLD_RE.search(txt))
    txt = FOLD_RE.sub("", txt, count=1)
    def fix_import(m):
        body = m.group(1)
        if had_fold and not m.group(0).startswith("import type"):
            body = body.rstrip() + ", Fold "
        return m.group(0).replace(m.group(1), body).replace('"grok/canvas"', '"../kit"')
    txt = re.sub(r'import (?:type )?\{([^}]*)\} from "grok/canvas";', fix_import, txt)
    txt = re.sub(r'const (PG?) = "https://cursor\.com/canvas/store-[0-9a-f-]+/";', r'const \1 = "#/page/";', txt)
    assert "cursor.com/canvas" not in txt, s
    header = f"// Ported from the Grok Page source ({s[:-4]}) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.\n"
    (dst / d).write_text(header + txt, encoding="utf-8")
    print(s, "->", d, "fold removed" if had_fold else "")
