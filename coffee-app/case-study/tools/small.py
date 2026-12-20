# JPEG copies of every opaque PNG under assets/, for the smaller PDF. Keeps PNGs with real transparency.
import sys, pathlib
from PIL import Image
src = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2]); q = int(sys.argv[3]) if len(sys.argv) > 3 else 86
n = kept = 0
for p in src.rglob("*.png"):
    im = Image.open(p)
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        if im.getchannel("A").getextrema()[0] < 255:
            kept += 1
            continue
    t = out / p.relative_to(src).with_suffix(".jpg")
    t.parent.mkdir(parents=True, exist_ok=True)
    im.convert("RGB").save(t, "JPEG", quality=q, optimize=True, progressive=True, subsampling=0)
    n += 1
print(f"{n} jpegs, {kept} kept as png")
