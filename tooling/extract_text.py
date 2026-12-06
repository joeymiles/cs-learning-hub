"""Print the readable text of a lesson (headings, folds, strings) in order, for review."""
import re, sys, pathlib
src = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")
out = []
tok = re.compile(r'<Section[^>]*?heading="([^"]+)"|<Fold[^>]*?title="([^"]+)"(?:[^>]*?level=\{(\d)\})?|>([^<>{}]{25,})<|"((?:[^"\\]|\\.){30,})"|`([^`]{30,})`')
for m in tok.finditer(src):
    if m.group(1): out.append(f"\n## {m.group(1)}")
    elif m.group(2): out.append(f"  [fold L{m.group(3) or 1}] {m.group(2)}")
    else:
        s = (m.group(4) or m.group(5) or m.group(6) or "").strip()
        if s and not s.startswith("http") and "=>" not in s and not re.match(r"^[\w\s.,()-]*\$\{", s): out.append("    " + s)
print("\n".join(out))
