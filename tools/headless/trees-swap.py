# How a far tree differs from its near one where the one turns into the other (client/trees.js: the band), from
# the pictures trees-shots.mjs takes with SWAP=<name>: trees-<name>-near.jpg, -far.jpg, -none.jpg and -band.json.
#   python3 tools/headless/trees-swap.py <folder> [name: band]
# In the boxes of the crowns standing in the band, a dot is a tree's if it is not as in the picture with no trees
# there (-none): how many dots the far trees cover of what the near ones cover (their size), how light they are and
# of what colour (the mean of their dots), and the share of the dots where the two pictures differ at all. And
# trees-<name>-swap.jpg: near | far | the game, cut to those crowns, twice as big.
import json
import os
import sys
import numpy as np
from PIL import Image

root, name = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'band'
SEEN = 14  # 0..255: a dot this much unlike the treeless picture (in one of its colours at least) is a tree's
pic = lambda k: np.asarray(Image.open(os.path.join(root, f'trees-{name}{k}.jpg')).convert('RGB')).astype(np.float32)
near, far, none, game = pic('-near'), pic('-far'), pic('-none'), pic('')
H, W = none.shape[:2]
boxes = json.load(open(os.path.join(root, f'trees-{name}-band.json')))
box = np.zeros((H, W), bool)
for x0, y0, x1, y1, _ in boxes:
    box[max(0, y0):min(H, y1), max(0, x0):min(W, x1)] = True
tree = lambda p: (np.abs(p - none).max(axis=2) > SEEN) & box
tn, tf = tree(near), tree(far)
lum = lambda p, m: float((p[m] @ np.array([0.2126, 0.7152, 0.0722])).mean()) if m.any() else 0.0
rgb = lambda p, m: [round(float(v), 1) for v in p[m].mean(axis=0)] if m.any() else [0, 0, 0]
both = tn | tf
odd = (np.abs(near - far).max(axis=2) > SEEN) & both
print(f'{name}: {len(boxes)} crowns in the band ({box.sum()} dots of boxes)')
print(f'  dots of trees: near {tn.sum()}, far {tf.sum()}  (far / near {tf.sum() / max(1, tn.sum()):.2f})')
print(f'  light: near {lum(near, tn):.1f}, far {lum(far, tf):.1f}  (far / near {lum(far, tf) / max(1e-6, lum(near, tn)):.2f}); colour near {rgb(near, tn)}, far {rgb(far, tf)}')
print(f'  dots that differ: {odd.sum() / max(1, both.sum()):.2f} of the trees\' dots; mean difference there {np.abs(near - far).max(axis=2)[both].mean() if both.any() else 0:.1f}')
if box.any():
    ys, xs = np.where(box)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    cut = lambda p: Image.fromarray(p[y0:y1, x0:x1].astype(np.uint8)).resize(((x1 - x0) * 2, (y1 - y0) * 2), Image.NEAREST)
    parts = [cut(near), cut(far), cut(game)]
    sheet = Image.new('RGB', (sum(p.width for p in parts) + 16, parts[0].height), (24, 24, 28))
    x = 0
    for p in parts:
        sheet.paste(p, (x, 0))
        x += p.width + 8
    sheet.save(os.path.join(root, f'trees-{name}-swap.jpg'), quality=90)
    print(f'  trees-{name}-swap.jpg: near | far | the game')
