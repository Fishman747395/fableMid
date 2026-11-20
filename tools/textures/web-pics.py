# The pictures the game waits for before its first frame, as the game reads them: WebP beside each PNG it is made of.
# The PNG stays the master (cutout.py, summer-crown.py, birch-crown.py write it, a script of ours reads it); the
# game reads the .webp: a crown of 512 px is 400-600 KB as a PNG (leaves are noise to a PNG's packing) and 40-100 KB
# as a WebP, and the start waits for all of them (client/trees.js treePics). The colours are packed with loss
# (QUALITY), the see-through not at all (a crown is cut out by it: client/tree-looks.js WOOD.crown.cut), and the
# colour under the see-through parts is kept as it is (`exact`): a far crown is drawn from the picture made smaller,
# where that colour is mixed into the leaves' edge.  python3 tools/textures/web-pics.py
#   assets/tex/<name>.png  ->  assets/tex/<name>.webp
import os
import sys
import numpy as np
from PIL import Image, features

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'tex')
QUALITY = 85  # libwebp's 0..100: a leaf's colour is off by about 4 of 255 on average, the same on the whole
METHOD = 6    # libwebp's effort, 0..6 (the slowest packs smallest; it is done once)
# (the trees' crowns: tree-looks.js LOOK pic; the fallen leaves: forest.js PIC)
PICS = ['forest-crown', 'forest-floor', 'tree-crown-oak', 'tree-crown-pine', 'tree-crown-birch-deep', 'tree-crown-lime', 'tree-crown-palm']

if not features.check('webp'):
    sys.exit("this Pillow cannot write WebP")
was = now = 0
for name in PICS:
    src, out = os.path.join(HERE, name + '.png'), os.path.join(HERE, name + '.webp')
    im = Image.open(src).convert('RGBA')
    im.save(out, 'WEBP', quality=QUALITY, method=METHOD, exact=True)
    back = np.asarray(Image.open(out).convert('RGBA')).astype(int)
    a = np.asarray(im).astype(int)
    if not (back[..., 3] == a[..., 3]).all():
        sys.exit(f'{name}: the see-through parts changed')
    was, now = was + os.path.getsize(src), now + os.path.getsize(out)
    print(f'{name}.webp  {os.path.getsize(src) // 1024} KB -> {os.path.getsize(out) // 1024} KB')
print(f'all: {was // 1024} KB -> {now // 1024} KB')
