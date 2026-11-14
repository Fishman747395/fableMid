# A picture drawn on black, made into one that is cut out by its own light: what is black becomes clear.
#   python3 tools/hf/cutout.py <from.png> <to.png> [size 512] [dark 28] [lit 72]
# A pixel darker than `dark` (the brightest of its red, green, blue, 0..255) is clear, one brighter than `lit` is
# solid. The clear part is then filled with the colour of what is next to it: a video card blends a pixel with its
# neighbours, and black ones would draw a dark rim round every leaf.
import sys
import numpy as np
from PIL import Image, ImageFilter

src, dst = sys.argv[1], sys.argv[2]
size, dark, lit = (int(a) for a in (sys.argv[3:6] + ['512', '28', '72'][len(sys.argv) - 3:]))
im = Image.open(src).convert('RGB')
im.thumbnail((size, size), Image.LANCZOS)
rgb = np.asarray(im).astype(np.float32)
a = np.clip((rgb.max(axis=2) - dark) / (lit - dark), 0, 1)
fill, cover = rgb * a[..., None], a.copy()
for radius in (2, 4, 8, 16, 32, 64):  # the colours spread out step by step, the nearest winning
    blur = lambda m: np.asarray(Image.fromarray(m).filter(ImageFilter.GaussianBlur(radius)), dtype=np.float32)
    far_c = np.stack([blur(np.clip(fill[..., c], 0, 255).astype(np.uint8)) for c in range(3)], axis=2)
    far_a = blur((np.clip(cover, 0, 1) * 255).astype(np.uint8)) / 255
    need = cover < 0.02
    ok = need & (far_a > 0.02)
    fill[ok] = far_c[ok] / far_a[ok][..., None]
    cover[ok] = 1
# solid: the picture's own colour; half clear (a leaf's rim, mixed with the black): the leaf's colour, the black taken
# out of it; clear: the colour spread from what is near
rim = (a > 0.02) & (a <= 0.5)
out = np.where((a > 0.5)[..., None], rgb, np.where(rim[..., None], rgb / np.maximum(a, 0.05)[..., None], fill))
Image.fromarray(np.dstack([np.clip(out, 0, 255), a * 255]).astype(np.uint8), 'RGBA').save(dst, optimize=True)
print('cut out', dst, im.size, 'solid share', round(float((a > 0.5).mean()), 2))
