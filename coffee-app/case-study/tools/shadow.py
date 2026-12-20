# The phone mockup's drop shadow as a transparent PNG (assets/phone-shadow.png), used by `.phone::after` in
# style.css. A blurred CSS box-shadow prints to PDF as a luminosity soft mask, which macOS Preview
# draws as a flat grey rectangle; an image with an alpha channel prints cleanly everywhere.
#   python3 tools/shadow.py            (needs Pillow)
# The two layers match what the box-shadow was, in units of the phone's width w:
#   0 0.012w 0.024w rgba(0,0,0,.10)   and   0 0.07w 0.14w -0.03w rgba(0,0,0,.26)
# The PNG covers the phone's box plus PAD (in w) on every side; style.css insets `.phone::after` by the same PAD.
import pathlib
from PIL import Image, ImageChops, ImageDraw, ImageFilter

U = 800  # pixels per w
PAD = 0.25
W, H, R = 1.0, 2242 / 1072, 216 / 1072
LAYERS = [(0.012, 0.024, 0.0, 0.10), (0.07, 0.14, -0.03, 0.26)]  # y, blur, spread, alpha

size = (round((W + 2 * PAD) * U), round((H + 2 * PAD) * U))
out = Image.new("L", size, 0)
for y, blur, spread, alpha in LAYERS:
    m = Image.new("L", size, 0)
    x0, y0 = (PAD - spread) * U, (PAD - spread + y) * U
    x1, y1 = (PAD + W + spread) * U, (PAD + H + spread + y) * U
    ImageDraw.Draw(m).rounded_rectangle([x0, y0, x1, y1], radius=(R + spread) * U, fill=round(255 * alpha))
    m = m.filter(ImageFilter.GaussianBlur(blur * U / 2))  # CSS blur radius = 2 × sigma
    out = ImageChops.screen(out, m)  # one shadow over the other: a + b - ab, as CSS stacks them

img = Image.new("RGBA", size, (0, 0, 0, 0))
img.putalpha(out)
dest = pathlib.Path(__file__).resolve().parent.parent / "assets" / "phone-shadow.png"
img.save(dest, optimize=True)
print(dest, size)
