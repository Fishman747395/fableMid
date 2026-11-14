# A picture of light that Higgsfield drew on black (tools/hf/raw/fx/<raw>.png) made into the game's picture
# (assets/fx/<name>.png): 512 px on its longer side, and its black made see-through: how much of a point is seen is
# how bright it is, its colour is what is left. Such a picture is drawn OVER the world, not added to it, so it shows
# on bright sand as it does on dark tarmac, and a red flame is as well seen as a white one.
# (A THING drawn on black, a leaf, is another matter: it is solid inside and is cut out by its edge: cutout.py.)
#   python3 tools/hf/light-pic.py <raw> <name> [strip]
# `strip`: only the middle band of a wide picture is kept, four times as long as it is tall (an arrow, a streak: the
# rest of such a picture is black). SIZE=384 before it: that many px on its longer side (a soft picture needs fewer).
import os
import sys
from PIL import Image

raw, name, strip = sys.argv[1], sys.argv[2], len(sys.argv) > 3
im = Image.open(f'tools/hf/raw/fx/{raw}.png').convert('RGB')
w, h = im.size
if strip:
    band = w // 4
    im = im.crop((0, (h - band) // 2, w, (h - band) // 2 + band))
    w, h = im.size
k = int(os.environ.get('SIZE', 512)) / max(w, h)
im = im.resize((round(w * k), round(h * k)), Image.LANCZOS)
out = Image.new('RGBA', im.size)
src, dst = im.load(), out.load()
for y in range(im.size[1]):
    for x in range(im.size[0]):
        r, g, b = src[x, y]
        a = max(r, g, b)
        # (what is nearly black is nothing: a picture's black is never quite 0, and a faint square would be seen)
        dst[x, y] = (0, 0, 0, 0) if a < 6 else (min(255, r * 255 // a), min(255, g * 255 // a), min(255, b * 255 // a), a)
out.save(f'assets/fx/{name}.png', optimize=True)
print(name, out.size)
