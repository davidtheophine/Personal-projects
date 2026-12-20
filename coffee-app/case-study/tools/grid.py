import sys, glob
from PIL import Image
# grid.py out.png cols width files...
out, cols, w, *files = sys.argv[1:]
cols, w = int(cols), int(w)
h = round(w * 1080 / 1920)
rows = (len(files) + cols - 1) // cols
sheet = Image.new("RGB", (cols * (w + 16) + 16, rows * (h + 16) + 16), (70, 70, 70))
for i, f in enumerate(files):
    im = Image.open(f).convert("RGB").resize((w, h))
    sheet.paste(im, (16 + (i % cols) * (w + 16), 16 + (i // cols) * (h + 16)))
sheet.save(out)
