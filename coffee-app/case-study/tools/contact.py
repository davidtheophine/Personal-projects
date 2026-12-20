import sys
from PIL import Image
# contact.py out.png height img1 img2 ...
out, h, *imgs = sys.argv[1:]
h = int(h)
ims = []
for p in imgs:
    im = Image.open(p).convert("RGB")
    w = round(im.width * h / im.height)
    ims.append(im.resize((w, h)))
W = sum(i.width for i in ims) + 20 * (len(ims) + 1)
sheet = Image.new("RGB", (W, h + 40), (40, 40, 40))
x = 20
for i in ims:
    sheet.paste(i, (x, 20)); x += i.width + 20
sheet.save(out)
