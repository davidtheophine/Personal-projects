from PIL import Image
A = "/Users/david.theophine/conductor/workspaces/personal-projects/hartford/.context/pdf/assets/"
# the wide Figma frame: keep the phone (402 wide), the carousel runs off its edge
im = Image.open(A + "lofi/lofi-4-frame3.png"); im.crop((0, 0, 402, 874)).save(A + "lofi/lofi-4-phone.png")
# the coffee systems: the three marks only, without their captions
for k in ["radar", "wheel", "contour"]:
    im = Image.open(A + f"cv/{k}.png").convert("RGB")
    w, h = im.size
    # find the last row that holds colour (the marks) above the captions: scan rows for saturated pixels
    px = im.load()
    def sat(y):
        n = 0
        for x in range(0, w, 6):
            r, g, b = px[x, y]
            if max(r, g, b) - min(r, g, b) > 60: n += 1
        return n
    rows = [y for y in range(h) if sat(y) > 3]
    top, bot = rows[0], rows[-1]
    print(k, w, h, top, bot)
    im.save(A + f"cv/{k}-full.png")
