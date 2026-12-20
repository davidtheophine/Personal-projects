from PIL import Image
import sys
A = "/Users/david.theophine/conductor/workspaces/personal-projects/hartford/.context/pdf/assets/final/"
im = Image.open(A + "sys-components.png").convert("RGB")
crops = {
 "c-brew": (44,198,1177,360), "c-keys": (44,845,1000,1003), "c-seg": (44,1168,700,1328), "c-cards": (44,1494,760,1872),
 "c-circles": (1281,508,2250,723), "c-keys-sheet": (1281,872,2046,1031), "c-seg-sheet": (1281,1208,2162,1366),
}
for k, b in crops.items():
    im.crop(b).save(A + k + ".png")
    print(k, b[2]-b[0], b[3]-b[1])
