# Two folders of pictures of the same places (tools/headless/look-shots.mjs), compared pixel by pixel:
#   python3 tools/headless/pixel-diff.py <folder A> <folder B> [a folder for the pictures of what differs]
# For each picture of both: how many pixels differ at all, the biggest difference of a channel (0..255), the mean.
# «identical» is 0 pixels. The last line sums up; the exit code is 1 if any pixel of any picture differs.
import sys, os
from PIL import Image, ImageChops

a, b = sys.argv[1], sys.argv[2]
out = sys.argv[3] if len(sys.argv) > 3 else None
names = sorted(n for n in os.listdir(a) if n.endswith('.png') and os.path.exists(os.path.join(b, n)))
if not names:
    sys.exit('no pictures of the same name in both folders')
total = 0
for n in names:
    A, B = Image.open(os.path.join(a, n)).convert('RGB'), Image.open(os.path.join(b, n)).convert('RGB')
    if A.size != B.size:
        print(f'{n}: sizes differ {A.size} {B.size}')
        total += 1
        continue
    d = ImageChops.difference(A, B)
    # (a pixel differs if any of its three channels does: the lighter of the three masks)
    r, g, bl = (c.point(lambda v: 255 if v else 0) for c in d.split())
    grey = ImageChops.lighter(ImageChops.lighter(r, g), bl)
    differ, pixels = grey.histogram()[255], A.size[0] * A.size[1]
    worst = max(hi for _, hi in d.getextrema())
    mean = sum(i * c for band in d.split() for i, c in enumerate(band.histogram())) / (pixels * 3)
    total += differ
    print(f'{n}: {differ} of {pixels} pixels differ ({100 * differ / pixels:.4f}%), the biggest difference {worst}/255, the mean {mean:.5f}')
    if out and differ:
        os.makedirs(out, exist_ok=True)
        grey.save(os.path.join(out, n))
print(f'{len(names)} pictures: ' + ('identical, pixel for pixel' if not total else f'{total} pixels differ'))
sys.exit(1 if total else 0)
