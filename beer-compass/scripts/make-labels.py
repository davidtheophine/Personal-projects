#!/usr/bin/env python3
"""Bake the label designs.

Each design is the *chrome* only — border, crest, field, supporting type. The bar's name is
drawn separately at runtime as text geometry (see src/scene/labelText.js), because it
changes every time you pick a different bar. So every template leaves a blank name zone.

Four styles, because real beer labels aren't one thing:

  cerveza  painted straight onto clear glass, Corona-style: no field at all, just ink
  lager    opaque green paper with a red star, Heineken-style
  abbey    opaque cream paper with a crest and a gold border, Stella/Leffe-style
  stout    opaque near-black paper with gold rules, Guinness-style

The two opaque ones matter: Corona is the odd one out in being painted on glass, and a
paper label with beer visible above and below it reads *more* like a real bottle, not less.

    python3 scripts/make-labels.py
"""
import pathlib
from PIL import Image, ImageDraw, ImageFont

ASSETS = pathlib.Path(__file__).resolve().parents[2] / "beer-compass-native" / "assets"

W, H = 1024, 512
# The artwork occupies only the middle of u (u wraps the bottle), so all of it stays visible
# head-on. Wider and it wraps out of sight and distorts.
FRONT = 0.34
X0, X1 = W * (0.5 - FRONT / 2), W * (0.5 + FRONT / 2)
CX = W / 2

CLEAR = (0, 0, 0, 0)
GOLD = (198, 156, 54, 255)
GOLD_LT = (235, 203, 118, 255)
GOLD_DK = (148, 112, 32, 255)
BLUE = (14, 42, 95, 255)
CREAM = (243, 236, 216, 255)
GREEN = (10, 78, 48, 255)
GREEN_LT = (18, 104, 64, 255)
RED = (186, 32, 38, 255)
NEARBLACK = (14, 13, 12, 255)
WHITE = (252, 250, 246, 255)


def font(name, size):
    for path in (
        f"/System/Library/Fonts/Supplemental/{name}",
        f"/System/Library/Fonts/{name}",
    ):
        if pathlib.Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                pass
    return ImageFont.load_default()


SMALL = lambda s: font("Copperplate.ttc", s)
SERIF = lambda s: font("Bodoni 72 Smallcaps Book.ttf", s)


def centred(d, y, text, f, fill, spacing=0, cx=CX):
    if spacing:
        widths = [d.textlength(ch, font=f) for ch in text]
        total = sum(widths) + spacing * (len(text) - 1)
        x = cx - total / 2
        for ch, w in zip(text, widths):
            d.text((x, y), ch, font=f, fill=fill)
            x += w + spacing
    else:
        d.text((cx - d.textlength(text, font=f) / 2, y), text, font=f, fill=fill)


def crown(d, cy, w, h, fill, outline=None, cx=CX):
    half = w / 2
    d.polygon([
        (cx - half, cy + h * 0.42), (cx - half, cy - h * 0.08),
        (cx - half * 0.56, cy + h * 0.14), (cx - half * 0.29, cy - h * 0.52),
        (cx, cy + h * 0.06), (cx + half * 0.29, cy - h * 0.52),
        (cx + half * 0.56, cy + h * 0.14), (cx + half, cy - h * 0.08),
        (cx + half, cy + h * 0.42),
    ], fill=fill, outline=outline)
    d.rectangle([cx - half, cy + h * 0.42, cx + half, cy + h * 0.66], fill=fill, outline=outline)
    for i in (-1, 0, 1):
        r = max(1.0, h * 0.05)
        x = cx + i * half * 0.52
        d.ellipse([x - r, cy + h * 0.46, x + r, cy + h * 0.46 + 2 * r], fill=GOLD_LT)


def star(d, cy, r, fill, cx=CX, points=5):
    import math
    pts = []
    for i in range(points * 2):
        a = -math.pi / 2 + i * math.pi / points
        rad = r if i % 2 == 0 else r * 0.42
        pts.append((cx + rad * math.cos(a), cy + rad * math.sin(a)))
    d.polygon(pts, fill=fill)


def laurel(d, cy, span, fill, cx=CX):
    """Two sprigs curving in toward the centre."""
    import math
    for side in (-1, 1):
        for i in range(7):
            t = i / 6
            x = cx + side * (span * 0.22 + t * span * 0.30)
            y = cy - math.sin(t * 2.2) * span * 0.12
            rw, rh = span * 0.055, span * 0.028
            d.ellipse([x - rw, y - rh, x + rw, y + rh], fill=fill)


def hairline_frame(d, box, colour, width=2, inset=10):
    x0, y0, x1, y1 = box
    d.rounded_rectangle([x0, y0, x1, y1], radius=14, outline=colour, width=width)
    d.rounded_rectangle([x0 + inset, y0 + inset, x1 - inset, y1 - inset], radius=10,
                        outline=colour, width=max(1, width // 2))


# ----------------------------------------------------------------- cerveza
def design_cerveza():
    im = Image.new("RGBA", (W, H), CLEAR)
    d = ImageDraw.Draw(im)
    crown(d, H * 0.125, W * 0.055, H * 0.16, GOLD, BLUE)
    d.line([X0 + 30, H * 0.215, CX - W * 0.050, H * 0.215], fill=GOLD, width=1)
    d.line([CX + W * 0.050, H * 0.215, X1 - 30, H * 0.215], fill=GOLD, width=1)
    centred(d, H * 0.235, "CERVEZA", SMALL(22), BLUE, spacing=7)
    # name zone: 0.33 - 0.62
    d.line([X0 + 26, H * 0.655, X1 - 26, H * 0.655], fill=GOLD, width=2)
    centred(d, H * 0.675, "LA CERVEZA MAS FINA", SMALL(17), BLUE, spacing=3)
    laurel(d, H * 0.775, W * 0.11, GOLD, cx=CX)
    centred(d, H * 0.845, "355 ML", SMALL(13), BLUE, spacing=2)
    return im, dict(ink="#0e2a5f", opaque=False)


# ----------------------------------------------------------------- lager
def design_lager():
    im = Image.new("RGBA", (W, H), CLEAR)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([X0, H * 0.055, X1, H * 0.945], radius=26, fill=GREEN)
    d.rounded_rectangle([X0 + 9, H * 0.075, X1 - 9, H * 0.925], radius=20,
                        outline=WHITE, width=3)
    star(d, H * 0.175, H * 0.072, RED)
    centred(d, H * 0.255, "BREWED & BOTTLED BY", SMALL(13), (210, 226, 216, 255), spacing=3)
    # name zone: 0.33 - 0.63
    d.line([X0 + 34, H * 0.675, X1 - 34, H * 0.675], fill=WHITE, width=2)
    centred(d, H * 0.700, "PREMIUM QUALITY LAGER", SMALL(16), WHITE, spacing=3)
    centred(d, H * 0.790, "IMPORTED", SMALL(13), (205, 224, 212, 255), spacing=5)
    star(d, H * 0.880, H * 0.030, RED, cx=CX - W * 0.040)
    star(d, H * 0.880, H * 0.030, RED, cx=CX + W * 0.040)
    return im, dict(ink="#fcfaf6", opaque=True)


# ----------------------------------------------------------------- abbey
def design_abbey():
    im = Image.new("RGBA", (W, H), CLEAR)
    d = ImageDraw.Draw(im)
    d.rectangle([X0, H * 0.04, X1, H * 0.96], fill=CREAM)
    d.rectangle([X0, H * 0.04, X1, H * 0.085], fill=RED)
    d.rectangle([X0, H * 0.915, X1, H * 0.96], fill=RED)
    hairline_frame(d, (X0 + 14, H * 0.105, X1 - 14, H * 0.895), GOLD_DK, width=3, inset=9)
    # crest
    d.polygon([(CX - W * 0.030, H * 0.150), (CX + W * 0.030, H * 0.150),
               (CX + W * 0.030, H * 0.225), (CX, H * 0.270), (CX - W * 0.030, H * 0.225)],
              fill=RED, outline=GOLD_DK)
    crown(d, H * 0.145, W * 0.036, H * 0.085, GOLD, GOLD_DK)
    centred(d, H * 0.300, "ANNO 1366", SMALL(14), GOLD_DK, spacing=3)
    # name zone: 0.37 - 0.66
    d.line([X0 + 44, H * 0.705, X1 - 44, H * 0.705], fill=GOLD_DK, width=1)
    centred(d, H * 0.725, "BRASSERIE", SMALL(16), RED, spacing=5)
    centred(d, H * 0.805, "BIERE BLONDE SUPERIEURE", SMALL(12), (90, 76, 52, 255), spacing=1)
    return im, dict(ink="#1a2340", opaque=True)


# ----------------------------------------------------------------- stout
def design_stout():
    im = Image.new("RGBA", (W, H), CLEAR)
    d = ImageDraw.Draw(im)
    d.ellipse([X0 - 6, H * 0.03, X1 + 6, H * 0.97], fill=NEARBLACK)
    d.ellipse([X0 + 6, H * 0.055, X1 - 6, H * 0.945], outline=GOLD, width=3)
    # a harp, abstracted to a frame and strings
    hx, hy, hw, hh = CX, H * 0.185, W * 0.030, H * 0.115
    d.arc([hx - hw, hy - hh / 2, hx + hw, hy + hh / 2], 200, 340, fill=GOLD, width=3)
    for i in range(5):
        t = i / 4
        d.line([hx - hw * 0.7 + t * hw * 1.4, hy + hh * 0.42,
                hx - hw * 0.5 + t * hw * 1.0, hy - hh * 0.30], fill=GOLD_DK, width=1)
    centred(d, H * 0.265, "EST.", SMALL(13), GOLD, spacing=4)
    # name zone: 0.34 - 0.63
    d.line([X0 + 40, H * 0.680, X1 - 40, H * 0.680], fill=GOLD, width=2)
    centred(d, H * 0.705, "EXTRA STOUT", SMALL(17), GOLD_LT, spacing=4)
    centred(d, H * 0.795, "BOTTLE CONDITIONED", SMALL(12), (168, 142, 90, 255), spacing=2)
    return im, dict(ink="#ecd79a", opaque=True)


DESIGNS = {
    "cerveza": design_cerveza,
    "lager": design_lager,
    "abbey": design_abbey,
    "stout": design_stout,
}

for name, build in DESIGNS.items():
    im, meta = build()
    out = ASSETS / f"label-{name}.png"
    im.save(out)
    print(f"wrote {out.name}  ink={meta['ink']}  opaque={meta['opaque']}")

# ----------------------------------------------------------------- neck band
NW, NH = 1024, 128
nb = Image.new("RGBA", (NW, NH), CLEAR)
nd = ImageDraw.Draw(nb)
nx0, nx1 = NW * 0.33, NW * 0.67
nd.line([nx0, NH * 0.14, nx1, NH * 0.14], fill=GOLD, width=3)
nd.line([nx0, NH * 0.88, nx1, NH * 0.88], fill=GOLD, width=3)
crown(nd, NH * 0.42, NW * 0.028, NH * 0.44, GOLD, None, cx=NW / 2)
nb.save(ASSETS / "neckband.png")
print(f"wrote neckband.png")

# remove the old single-design label so nothing silently keeps using it
old = ASSETS / "label.png"
if old.exists():
    old.unlink()
    print("removed the old label.png")
