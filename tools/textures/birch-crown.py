# The birch's crown picture, made by code from Higgsfield's (no Higgsfield at hand): that one is a round disc of pale
# leaves of one light, and a clump of it reads as a flat bubble. Here the same leaves are cut into a ragged cluster
# with bays and a few holes, and shaded in patches (deep green under and inside, fresh yellow-green where the light
# falls), so a clump of them has an outline and a depth of its own.  python3 tools/textures/birch-crown.py
#   assets/tex/tree-crown-birch.png  ->  assets/tex/tree-crown-birch-deep.png
import colorsys
import os
import numpy as np
from PIL import Image

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'tex')
BAYS = 0.5    # how much of the disc the bays and holes take (0: none)
REACH = 0.9   # the cluster's reach, in the picture's half side (the disc's own is about 0.84)
# a leaf by its lightness 0..1: its hue (0..1 round the wheel), how full its colour is, and how light it is drawn
HUE, FULL, LIGHT = (0.31, 0.2), (0.6, 0.72), (0.26, 0.88)
BLOT = (0.5, 1.12)  # patches of shade and light across the picture: the darkest and the lightest

src = np.asarray(Image.open(os.path.join(HERE, 'tree-crown-birch.png')).convert('RGBA')).astype(np.float32) / 255
rgb, a = src[..., :3], src[..., 3]
n = a.shape[0]
yy, xx = np.mgrid[0:n, 0:n] / n
u, v = xx * 6.2832, yy * 6.2832
# (soft waves, the same at every run: the big ones cut the bays, the small ones rag their edges)
big = np.sin(u * 2.3 + 0.7) * np.cos(v * 2.9 + 1.9) + 0.7 * np.sin(u * 4.1 - v * 3.3 + 0.4) + 0.5 * np.cos(u * 5.7 + v * 4.9 + 2.6)
small = 0.35 * np.sin(u * 17 + v * 11) + 0.3 * np.cos(u * 23 - v * 19 + 1.1)
wave = (big + small) / 2.85 * 0.5 + 0.5
r = np.hypot(xx - 0.5, yy - 0.5) / 0.5
# (a bay opens the easier the nearer the rim; the middle stays whole)
keep = wave > BAYS * np.clip((r - 0.18) / 0.6, 0, 1.25)
keep &= r < REACH + 0.12 * (wave - 0.5)
alpha = a * keep
val = rgb.max(axis=2)
seen = a > 0.3
lo, hi = np.percentile(val[seen], 3), np.percentile(val[seen], 97)
k = np.clip((val - lo) / (hi - lo), 0, 1) ** 1.2
shade = (np.sin(u * 3.1 + 1.3) * np.cos(v * 2.7 + 0.4) + np.sin(u * 5.3 + v * 4.1 + 2.2) * 0.6 + np.cos(u * 1.9 - v * 6.3) * 0.5) / 2.1
# (lighter towards the top left, where the light falls; darker at the rim's lower right: a ball of leaves)
ball = 0.5 + 0.5 * np.clip(((0.5 - xx) * 0.6 + (yy - 0.5) * -0.9) / 0.5, -1, 1)
k = np.clip(k * (BLOT[0] + (BLOT[1] - BLOT[0]) * (0.6 * (shade * 0.5 + 0.5) + 0.4 * ball)), 0, 1)
h = HUE[0] + (HUE[1] - HUE[0]) * k
s = FULL[0] + (FULL[1] - FULL[0]) * k
l = LIGHT[0] + (LIGHT[1] - LIGHT[0]) * k
out = np.zeros_like(src)
r_, g_, b_ = np.vectorize(colorsys.hsv_to_rgb)(h, s, l)
out[..., 0], out[..., 1], out[..., 2], out[..., 3] = r_, g_, b_, alpha
Image.fromarray((out * 255 + 0.5).astype(np.uint8)).save(os.path.join(HERE, 'tree-crown-birch-deep.png'), optimize=True)
print('tree-crown-birch-deep.png', out.shape, 'covers %.2f of the picture (the disc: %.2f)' % ((alpha > 0.35).mean(), (a > 0.35).mean()))
