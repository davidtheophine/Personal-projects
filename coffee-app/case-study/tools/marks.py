from PIL import Image
A = "/Users/david.theophine/conductor/workspaces/personal-projects/hartford/.context/pdf/assets/cv/"
for k in ["radar", "wheel", "contour"]:
    im = Image.open(A + f"{k}.png").convert("RGB")
    w = im.width // 3
    for i in range(3):
        im.crop((i * w, 90, (i + 1) * w, 620)).save(A + f"{k}-{i}.png")
