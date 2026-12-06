"""Draw the CS Learning Hub icon (same art as shell/icon.tsx) and write icon.png + multi-size icon.ico."""
from PIL import Image, ImageDraw
import pathlib
S = 1024; k = S / 64
img = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
P = lambda *v: [x * k for x in v]
d.rounded_rectangle(P(2, 2, 62, 62), radius=14 * k, fill="#123A7A")
for y, x2 in ((18, 42), (26, 36), (34, 28)):
    d.line(P(14, y, x2, y), fill="#9CC2FF", width=int(4 * k)); 
    for cx in (14, x2): d.ellipse(P(cx - 2, y - 2, cx + 2, y + 2), fill="#9CC2FF")
d.polygon([(x * k, y * k) for x, y in [(37, 51), (34, 60), (39, 58), (42, 62), (44, 53)]], fill="#13A8BF")
d.polygon([(x * k, y * k) for x, y in [(51, 51), (54, 60), (49, 58), (46, 62), (44, 53)]], fill="#13A8BF")
d.ellipse(P(31, 27, 57, 53), fill="#E8A803")
d.ellipse(P(35.5, 31.5, 52.5, 48.5), outline="#123A7A", width=int(2.5 * k))
d.ellipse(P(41.4, 34.9, 46.6, 40.1), fill="#123A7A")
d.line(P(44, 39.5, 44, 44.5), fill="#123A7A", width=int(2.6 * k))
out = pathlib.Path(__file__).resolve().parent.parent / "app" / "static"
big = img.resize((256, 256), Image.LANCZOS)
big.save(out / "icon.png")
img.resize((256, 256), Image.LANCZOS).save(out / "icon.ico", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print("icon written")
