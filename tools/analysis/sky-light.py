# How bright the sky is in the far lands' pictures (tools/analysis/far-shots.mjs), land by land, before and after:
#   python3 tools/analysis/sky-light.py <folder before> <folder after>
# The sky of a picture: the pixels of its upper 45 % that are sky in the BEFORE picture (bright and not redder than
# blue: the noon's blue sky and its white clouds, not a mountain or a tree), the same pixels in both. Their mean
# brightness (0..255, Rec. 709 of the picture's own sRGB numbers), and the land's (the lower half) beside it:
# the sky must fall from the coast to the crater, the land must stay readable.
import sys, os
from PIL import Image
import numpy as np

a, b = sys.argv[1], sys.argv[2]
lum = lambda p: p[..., 0] * 0.2126 + p[..., 1] * 0.7152 + p[..., 2] * 0.0722
print('land       sky before  sky after   land before  land after  (sky pixels)')
for n in sorted(os.listdir(a)):
    if not n.endswith('.jpg') or not os.path.exists(os.path.join(b, n)):
        continue
    A, B = (np.asarray(Image.open(os.path.join(d, n)).convert('RGB'), dtype=np.float32) for d in (a, b))
    top = int(A.shape[0] * 0.45)
    sky = (lum(A[:top]) > 150) & (A[:top, :, 2] >= A[:top, :, 0] - 4)
    low = slice(A.shape[0] // 2, None)
    print(f"{n[7:-4]:14s} {lum(A[:top])[sky].mean():7.1f} {lum(B[:top])[sky].mean():10.1f} {lum(A[low]).mean():12.1f} {lum(B[low]).mean():11.1f}   {int(sky.sum())}")
