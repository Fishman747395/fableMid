# The strip of an approach to a forest (tree-approach.mjs), and the measure of it: does the picture change at some
# step more than it does by the driving alone?
#   python3 tools/headless/tree-approach-sheet.py <the sheet.jpg> <folder> [name] [<folder> [name] ...]
# A folder's pictures (approach-<m>.jpg, the furthest first) are cut to the band the trees are in and laid in a
# column, the folders side by side (before | after). The measure of a step is the mean change of the band between
# two pictures 5 m apart, 0..255, each first made coarse (the mean of every COARSE x COARSE dots: trunks sliding past
# one another by the driving average out, a patch of trees that has changed its colour or its shape does not); a swap
# of the trees' look is a step that stands out of its neighbours: `jump` is the step over the mean of the two steps
# beside it (1: no more than the driving itself).
import sys, glob, os
from PIL import Image, ImageDraw
import numpy as np

BAND = (0.05, 0.48)  # the band of a picture the trees are in, shares of its height (the sky over them, the road under)
W, H = 640, 143      # a picture of the strip
COARSE = 16

def run(folder):
    files = sorted(glob.glob(os.path.join(folder, 'approach-*.jpg')), reverse=True)
    ims = [Image.open(f).convert('RGB') for f in files]
    crops = [im.crop((0, int(im.height * BAND[0]), im.width, int(im.height * BAND[1]))) for im in ims]
    def coarse(c):
        a = np.asarray(c).astype(np.float32)
        h, w = a.shape[0] // COARSE * COARSE, a.shape[1] // COARSE * COARSE
        return a[:h, :w].reshape(h // COARSE, COARSE, w // COARSE, COARSE, 3).mean((1, 3))
    arr = [coarse(c) for c in crops]
    steps = [float(np.abs(arr[i + 1] - arr[i]).mean()) for i in range(len(arr) - 1)]
    return [os.path.basename(f)[9:12] for f in files], crops, steps

def jumps(steps):
    return [steps[i] / max(1e-6, (steps[i - 1] + steps[i + 1]) / 2) for i in range(1, len(steps) - 1)]

args = sys.argv[2:]
runs = []
while args:
    folder = args.pop(0)
    name = args.pop(0) if args and not os.path.isdir(args[0]) else folder
    runs.append((name, *run(folder)))
n = max(len(r[2]) for r in runs)
top = 24
sheet = Image.new('RGB', (len(runs) * (W + 8), top + n * (H + 2) + 150), (20, 20, 24))
d = ImageDraw.Draw(sheet)
for k, (name, ms, crops, steps) in enumerate(runs):
    x = k * (W + 8)
    j = jumps(steps)
    worst = max(range(len(j)), key=lambda i: j[i]) if j else 0
    d.text((x + 4, 6), f'{name}: the largest jump {max(j):.2f} at {ms[worst + 1]}-{ms[worst + 2]} m', fill=(255, 255, 255))
    for i, c in enumerate(crops):
        y = top + i * (H + 2)
        sheet.paste(c.resize((W, H), Image.LANCZOS), (x, y))
        d.text((x + 4, y + 2), f'{ms[i]} m', fill=(255, 255, 0))
        if i and i - 1 < len(steps):
            d.text((x + 60, y + 2), f'step {steps[i - 1]:.1f}', fill=(255, 255, 255))
    # the steps as bars under the column
    y0 = top + n * (H + 2) + 140
    hi = max(max(r[3]) for r in runs)
    for i, s in enumerate(steps):
        bx = x + 10 + i * (W - 20) / len(steps)
        d.rectangle((bx, y0 - s / hi * 120, bx + (W - 20) / len(steps) - 2, y0), fill=(255, 200, 60) if 0 < i < len(steps) - 1 and j[i - 1] > 1.5 else (120, 170, 255))
    print(name)
    print('  steps (m to m: change):', ' '.join(f'{ms[i]}-{ms[i + 1]}:{s:.1f}' for i, s in enumerate(steps)))
    print(f'  the largest jump {max(j):.2f} at {ms[worst + 1]}-{ms[worst + 2]} m; jumps over 1.5:', [f'{ms[i + 1]}-{ms[i + 2]}: {v:.2f}' for i, v in enumerate(j) if v > 1.5])
sheet.save(sys.argv[1], quality=88)
print('sheet', sys.argv[1], sheet.size)
