# The summer forest's crown picture, made by code from the forest's golden one (no Higgsfield at hand): the same
# leaves, each taken to a green of its own lightness (a light leaf fresh and yellow-green, a dark one deep and cool),
# so a crown of them has light and depth of its own.  python3 tools/textures/summer-crown.py
#   assets/tex/forest-crown.png  ->  assets/tex/tree-crown-lime.png
import colorsys
import os
import numpy as np
from PIL import Image

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'tex')
# a leaf by its lightness 0..1: its hue (0..1 round the wheel), how full its colour is, and how light it is drawn
HUE, FULL, LIGHT = (0.37, 0.24), (0.6, 0.66), (0.14, 0.62)
BLOT = (0.62, 1.12)  # patches of shade and light across the picture (clumps of leaves): the darkest and the lightest

src = np.asarray(Image.open(os.path.join(HERE, 'forest-crown.png')).convert('RGBA')).astype(np.float32) / 255
rgb, a = src[..., :3], src[..., 3]
v = rgb.max(axis=2)
seen = a > 0.3
lo, hi = np.percentile(v[seen], 3), np.percentile(v[seen], 97)
k = np.clip((v - lo) / (hi - lo), 0, 1) ** 1.25
# (the patches: a few soft waves, the same at every run)
yy, xx = np.mgrid[0:v.shape[0], 0:v.shape[1]] / v.shape[0] * 6.2832
wave = (np.sin(xx * 3.1 + 1.3) * np.cos(yy * 2.7 + 0.4) + np.sin(xx * 5.3 + yy * 4.1 + 2.2) * 0.6 + np.cos(xx * 1.9 - yy * 6.3) * 0.5) / 2.1
blot = BLOT[0] + (BLOT[1] - BLOT[0]) * (wave * 0.5 + 0.5)
k = np.clip(k * blot, 0, 1)
h = HUE[0] + (HUE[1] - HUE[0]) * k
s = FULL[0] + (FULL[1] - FULL[0]) * k
l = LIGHT[0] + (LIGHT[1] - LIGHT[0]) * k
out = np.zeros_like(src)
to_rgb = np.vectorize(colorsys.hsv_to_rgb)
r, g, b = to_rgb(h, s, l)
out[..., 0], out[..., 1], out[..., 2], out[..., 3] = r, g, b, a
Image.fromarray((out * 255 + 0.5).astype(np.uint8)).save(os.path.join(HERE, 'tree-crown-lime.png'), optimize=True)
print('tree-crown-lime.png', out.shape)
