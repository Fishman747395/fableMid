"""Pack the pictures the island's ground wears (tools/hf/raw/tex/island/*.png, brought by hf-fetch.bat) into the one file
the game loads: assets/tex/island-ground.jpg and island-ground.json (client/island-ground.js).

Usage: python3 tools/textures/island-ground.py [the pictures' folder] [where to write]      (needs Pillow and numpy)
       --sheet            also writes tools/hf/sheets/island-ground.jpg: each ground laid 3 x 3, to look at its seams
       --size 512         px a side of a ground in the file (SIZE)
       --standin <file>   a picture that has not come is made of this one (to try the page; without it: an even grey,
                          which gives the ground no grain, and the json names it in `standin`)

  island-ground.jpg   the grounds one under another, SIZE px wide, in the order of GROUNDS (shared/island-ground.js: read
                      from that file, one list in one place). The page cuts it into the layers of one texture: a layer
                      is not its neighbour's, so no ground's far, shrunken copy takes on the colour of the one beside
                      it, as it would on a sheet. One file: one request.
  island-ground.json  size (px), metres (the world one picture covers), layers (the order), mean (each ground's mean
                      colour, as the screen's 0..255, of the light's own mean: the game divides a picture by it and so
                      takes only its grain), standin (the grounds whose picture has not come).

What is done to a picture:
  1. its light is evened (EVEN): a generated picture is a little brighter in the middle or to one side, and laid again
     and again that shows as a blotch every few metres. Its broad light and shade (a blur of BROAD of its side) is
     taken out, its mean kept.
  2. it is made to meet itself (LAP): a generated «tileable» picture is not. Its right edge is laid over its left,
     LAP of its side wide, and the two are cut along the line where they differ least (found line by line, as a
     quilt of pictures is sewn), softened over FEATHER px; then the same down. What is left is 1 - LAP of it, whole,
     and its last row meets its first.
  3. it is sized to SIZE.
The pictures were drawn of some two or three metres of ground and are laid METRES wide: a blade and a pebble are
about twice their size, as the game's painted look wants them (a true size is a sand of grey dots from the camera's
six metres), and a picture is not seen to come again so soon.
"""
import json
import os
import re
import sys

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
FLAGS = {'--size': None, '--standin': None}
ARGS, SHEET, argv = [], '--sheet' in sys.argv, [a for a in sys.argv[1:] if a != '--sheet']
while argv:
    a = argv.pop(0)
    if a in FLAGS:
        FLAGS[a] = argv.pop(0)
    else:
        ARGS.append(a)
RAW = ARGS[0] if ARGS else os.path.join(ROOT, 'tools', 'hf', 'raw', 'tex', 'island')
OUT = ARGS[1] if len(ARGS) > 1 else os.path.join(ROOT, 'assets', 'tex')

SIZE = int(FLAGS['--size'] or 1024)   # px: a ground's side in the file (a multiple of 16: a JPEG's squares end on a ground's edge)
METRES = 5.0     # m: the world one picture covers (one number for all: the shader lays them by one rule)
QUALITY = 86     # the JPEG's
EVEN, BROAD = 0.85, 0.2    # how much of the broad light and shade is taken out (0: none .. 1: all); its blur, a share of the side
LAP, FEATHER = 0.14, 5     # the share of the side the edges are laid over each other; px the cut is softened over
# A ground: the file it is made of (without .png)
PICS = {
    'turf': 'hope-turf', 'meadow': 'meadow', 'dune': 'dune', 'canyon': 'canyon', 'moss': 'moon-moss', 'steppe': 'steppe', 'swamp': 'swamp',
    'crust': 'crystal-crust', 'ash': 'ash', 'marble': 'sky-marble', 'obsidian': 'obsidian', 'granite': 'granite', 'snow': 'snow', 'sand': 'sand',
}


def grounds():
    """The game's list of grounds, in its order (shared/island-ground.js GROUNDS)."""
    text = open(os.path.join(ROOT, 'shared', 'island-ground.js'), encoding='utf8').read()
    m = re.search(r'export const GROUNDS = \[([^\]]*)\]', text)
    return re.findall(r"'([a-z]+)'", m.group(1))


def to_light(a):
    """The screen's 0..1 → the light's own."""
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def to_screen(a):
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * np.maximum(a, 0) ** (1 / 2.4) - 0.055)


def even(a):
    """Takes the broad light and shade out of a picture (floats 0..1, h x w x 3), keeping its mean."""
    h, w = a.shape[:2]
    # (blurred as if the picture were laid again round itself: its edges take their share of the other side)
    big = np.tile(a, (3, 3, 1))[h // 2: h // 2 + 2 * h, w // 2: w // 2 + 2 * w]
    im = Image.fromarray((big * 255).astype(np.uint8)).resize((256, 256), Image.BILINEAR).filter(ImageFilter.GaussianBlur(256 * BROAD / 2))
    low = np.asarray(im.resize((2 * w, 2 * h), Image.BILINEAR), dtype=np.float32)[h // 2: h // 2 + h, w // 2: w // 2 + w] / 255
    return np.clip(a - EVEN * (low - low.mean(axis=(0, 1), dtype=np.float64).astype(np.float32)), 0, 1)   # (a mean of millions of small floats, summed as they are, is some per cent off)


def cut(err):
    """The line down a strip (rows x lap) where it costs least to pass, a step aside a row at most, beginning and
    ending in the strip's middle (so that it meets itself when the strip is laid again): the column of each row."""
    rows, lap = err.shape
    mid, INF = lap // 2, 1e9
    cost = np.full((rows, lap), INF)
    cost[0, mid] = err[0, mid]
    for r in range(1, rows):
        p = cost[r - 1]
        best = np.minimum(p, np.minimum(np.concatenate(([INF], p[:-1])), np.concatenate((p[1:], [INF]))))
        cost[r] = err[r] + best
    path = np.zeros(rows, dtype=np.int32)
    path[-1] = mid
    for r in range(rows - 2, -1, -1):
        c = path[r + 1]
        lo, hi = max(0, c - 1), min(lap, c + 2)
        path[r] = lo + int(np.argmin(cost[r, lo:hi]))
    return path


def meet(a):
    """Makes a picture meet itself across (its last column is followed by its first): its right edge laid over its left."""
    h, w = a.shape[:2]
    lap = int(w * LAP)
    keep = w - lap
    left, right = a[:, :lap], a[:, keep:]   # (after `right`'s last column the picture went on with nothing: it is laid over `left`)
    path = cut(((left - right) ** 2).sum(axis=2))
    x = np.arange(lap)[None, :] - path[:, None]
    k = np.clip(x / FEATHER * 0.5 + 0.5, 0, 1)[:, :, None]   # (0: the right edge's picture .. 1: the left's own)
    out = a[:, :keep].copy()
    out[:, :lap] = right * (1 - k) + left * k
    return out


def seamless(a):
    a = meet(a)
    return np.transpose(meet(np.transpose(a, (1, 0, 2))), (1, 0, 2))


def seam(a):
    """How much more the picture changes across its edge than between two rows inside it (1: no seam), down and across."""
    def one(b):
        inner = np.abs(np.diff(b, axis=0)).mean(dtype=np.float64)
        return float(np.abs(b[0] - b[-1]).mean(dtype=np.float64) / max(inner, 1e-6))
    return one(a), one(np.transpose(a, (1, 0, 2)))


def ground(file):
    a = np.asarray(Image.open(file).convert('RGB'), dtype=np.float32) / 255
    side = min(a.shape[:2])
    im = Image.fromarray((seamless(even(a[:side, :side])) * 255 + 0.5).astype(np.uint8))
    # (sized as if laid round itself, so that the edge's px are the mean of both sides)
    w = im.size[0]
    big = Image.fromarray(np.tile(np.asarray(im), (3, 3, 1))[w - w // 8: 2 * w + w // 8, w - w // 8: 2 * w + w // 8])
    pad = SIZE // 8
    big = big.resize((SIZE + 2 * pad, SIZE + 2 * pad), Image.LANCZOS)
    return np.asarray(big, dtype=np.float32)[pad: pad + SIZE, pad: pad + SIZE] / 255


def main():
    names = grounds()
    assert SIZE % 16 == 0, 'SIZE must be a multiple of 16'
    strip = np.zeros((SIZE * len(names), SIZE, 3), dtype=np.uint8)
    mean, standin = {}, []
    for i, name in enumerate(names):
        file = os.path.join(RAW, PICS[name] + '.png')
        if not os.path.exists(file):
            standin.append(name)
            file = FLAGS['--standin']
        if file:
            a = ground(file)
            print('  %-9s %-28s its seam down %.2f, across %.2f (1: none)' % ((name, os.path.basename(file)) + seam(a)))
        else:
            a = np.full((SIZE, SIZE, 3), 0.5, dtype=np.float32)
            print('  %-9s has not come: an even grey' % name)
        strip[i * SIZE: (i + 1) * SIZE] = (a * 255 + 0.5).astype(np.uint8)
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray(strip).save(os.path.join(OUT, 'island-ground.jpg'), quality=QUALITY)
    # (a ground's mean colour: of the file as the JPEG keeps it, as light: what the game will read)
    back = np.asarray(Image.open(os.path.join(OUT, 'island-ground.jpg')).convert('RGB'), dtype=np.float64) / 255
    for i, name in enumerate(names):
        mean[name] = [round(float(v), 1) for v in to_screen(to_light(back[i * SIZE: (i + 1) * SIZE]).mean(axis=(0, 1))) * 255]
    info = {'size': SIZE, 'metres': METRES, 'layers': names, 'mean': mean, 'standin': standin}
    with open(os.path.join(OUT, 'island-ground.json'), 'w', encoding='utf8') as f:
        json.dump(info, f, indent=1)
        f.write('\n')
    print('island-ground.jpg: %d grounds of %d px, %d KB; %d MB on the video card with its smaller copies; not come: %s'
          % (len(names), SIZE, os.path.getsize(os.path.join(OUT, 'island-ground.jpg')) // 1024, len(names) * SIZE * SIZE * 4 * 4 // 3 // 2 ** 20, ', '.join(standin) or 'none'))
    if SHEET:
        cell = 384
        cols = 5
        rows = -(-len(names) // cols)
        sheet = Image.new('RGB', (cols * cell, rows * cell), (20, 20, 20))
        for i, name in enumerate(names):
            t = Image.fromarray(np.tile(strip[i * SIZE: (i + 1) * SIZE], (3, 3, 1))).resize((cell - 6, cell - 6), Image.LANCZOS)
            sheet.paste(t, ((i % cols) * cell + 3, (i // cols) * cell + 3))
        out = os.path.join(ROOT, 'tools', 'hf', 'sheets', 'island-ground.jpg')
        os.makedirs(os.path.dirname(out), exist_ok=True)
        sheet.save(out, quality=88)
        print('the sheet:', os.path.normpath(out))


if __name__ == '__main__':
    main()
