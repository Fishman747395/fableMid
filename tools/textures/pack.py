"""Pack the pictures a real city wears (tools/hf/raw/tex/*.png, brought by hf-fetch.bat) into what the game loads from assets/tex/.

Usage: python3 tools/textures/pack.py [the pictures' folder] [where to write]      (needs Pillow and numpy)
       python3 tools/textures/pack.py --sheet          also writes tools/hf/sheets/city-fronts.jpg: the cells with their boxes drawn

  facades.jpg   the fronts of houses, one sheet: a cell a front, CELL px, COLS a row, in the order of CELLS below.
                Each cell has a border GUTTER px wide filled with what the game shows past the picture's edge (a front: the
                picture mirrored to the sides, repeated above and below; a picture of one cell — a shop, an entrance — its own
                edge drawn on), so that a far, shrunken front does not take on the colour of the front beside it on the sheet.
  <name>.jpg    the pictures laid flat and repeated as they are (FLAT below): the ground's, the roofs', the trees'
  tex.json      what the game needs to read them (client/real-city-facade.js, client/real-city-tex.js): the sheet's cells; for
                each front what is in CELLS, its mean colour and the colour of its plain wall; for each flat picture the metres
                it covers and its mean colour. The game divides a picture by its mean colour to give a thing its own tone, and
                paints an entrance's wall in the colour of the house's wall, so both are measured here.

One sheet, not a file a front: a wall's shader may read one texture only for all the fronts there are (a house's front is
chosen in the shader, per pixel). 29 cells of 640 px are a sheet of 3200 x 3840 px (every card takes 4096): 66 MB of the
card's memory with its smaller copies; the flat pictures 1.4 MB each.

The pictures are low-poly pastel ones in the look of the game's Warsaw (how they were asked for: backups/online/NOTES-fronts.md).
The set before them, drawn like photographs, is kept in backups/tex-photo/: copy it over assets/tex/ to have it back (the game
reads either: a tex.json with no entrances gives a city with none).
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
RAW = ARGS[0] if ARGS else os.path.join(HERE, '..', 'hf', 'raw', 'tex')
OUT = ARGS[1] if len(ARGS) > 1 else os.path.join(HERE, '..', '..', 'assets', 'tex')
CELL, GUTTER, COLS, QUALITY, FLAT_SIDE = 640, 16, 5, 86, 512   # px, px, cells a row, the JPEGs' quality, px
EVERY = (0.03, 0.97, 0.03, 0.97)   # (a window's box that is the whole bay: glass from edge to edge)
STOREY = 4.0   # m: a storey of the city these were drawn for (Warsaw's; a picture of one cell is as wide as that)

# A front: its name; the file it is made of (the take chosen by eye: `-b` is the second one) and, if it is not the whole
# picture, the piece of it that is a whole grid (left, top, right, bottom, shares); its kind (what houses wear it:
# client/real-city-scene.js frontOf); the windows across and the storeys high in the picture AS IT CAME (the generator was
# asked for 4 x 3 and drew what it liked: what counts is that the grid is whole and even); the window's box — from, to across
# its bay and from, to up its storey, shares (None: measured here from where the glass is, see box_of; the game lights the
# box at night); m: the width of a bay on a wall (chosen so that a storey of 4 m keeps the picture's own proportions, or
# nearly); m: the plinth under the picture; 0…1: how far the picture goes towards the house's own colour.
FRONTS = [
    ('facade-plaster-cream', 'facade-plaster-cream-b', None, 'plaster', 4, 3, None, 3.1, 0.8, 0.6),
    ('facade-plaster-ochre', 'facade-plaster-ochre-b', None, 'plaster', 4, 3, None, 3.1, 0.8, 0.5),
    ('facade-plaster-grey', 'facade-plaster-grey-b', None, 'plaster', 4, 3, None, 3.1, 0.8, 0.6),
    ('facade-plaster-white', 'facade-plaster-white', None, 'plaster', 4, 4, None, 3.6, 0.8, 0.6),
    ('facade-stone-sandstone', 'facade-stone-sandstone', None, 'plaster', 4, 3, None, 3.1, 0.8, 0.5),
    ('facade-panel-grey', 'facade-panel-grey', None, 'panel', 4, 4, None, 3.6, 0.8, 0.6),
    ('facade-panel-pastel', 'facade-panel-pastel', None, 'panel', 4, 4, None, 3.6, 0.8, 0.5),
    ('facade-panel-loggia', 'facade-panel-loggia-b', None, 'panel', 4, 4, (0.09, 0.91, 0.08, 0.72), 3.6, 0.8, 0.5),
    ('facade-brick-red', 'facade-brick-red-b', None, 'brick', 4, 3, None, 3.1, 0.8, 0.3),
    ('facade-brick-yellow', 'facade-brick-yellow', None, 'brick', 4, 3, None, 3.4, 0.8, 0.3),
    ('facade-glass-blue', 'facade-glass-blue-b', (0.114, 0.0, 0.889, 1.0), 'glass', 6, 5, EVERY, 1.45, 0.0, 0.35),
    ('facade-glass-green', 'facade-glass-green-b', (0.135, 0.0, 0.865, 1.0), 'glass', 6, 6, EVERY, 1.6, 0.0, 0.35),
    ('facade-glass-silver', 'facade-glass-silver', None, 'glass', 6, 4, EVERY, 1.5, 0.0, 0.35),
    ('facade-office-ribbon', 'facade-office-ribbon', None, 'office', 4, 3, (0.02, 0.98, 0.26, 0.76), 3.4, 0.8, 0.5),
    ('facade-office-stone', 'facade-office-stone', None, 'office', 4, 3, None, 3.1, 0.8, 0.5),
    ('facade-house-render', 'facade-house-render', None, 'house', 3, 2, None, 3.1, 0.5, 0.6),
    ('facade-hall-metal', 'facade-hall-metal-b', None, 'hall', 4, 2, (0.08, 0.92, 0.40, 0.75), 5.0, 0.3, 0.5),
]
# A picture of one cell, as wide as the storey is high, standing on the ground (no plinth): a shop — along the ground floor of
# a house with shops, in its own colours — or an entrance: `of` the kind of front it belongs to; every house wears one of its
# kind's each stretch of a wall (client/real-city-facade.js ENTRY), its wall painted the colour of the house's.
# Its name, its file, the piece of it, 'shop' or 'entry', the kind it is of, its box (None: measured: its panes).
ONES = [
    ('shop-bakery', 'shop-bakery', None, 'shop', None, None),
    ('shop-grocery', 'shop-grocery-b', None, 'shop', None, None),
    ('shop-boutique', 'shop-boutique', None, 'shop', None, None),
    ('shop-cafe', 'shop-cafe', None, 'shop', None, None),
    ('entry-plaster', 'entry-plaster', None, 'entry', 'plaster', None),
    ('entry-gateway', 'entry-gateway', None, 'entry', 'plaster', (0.82, 0.9, 0.62, 0.74)),   # (its lantern)
    ('entry-panel', 'entry-panel', None, 'entry', 'panel', None),
    ('entry-brick', 'entry-brick', None, 'entry', 'brick', (0.38, 0.62, 0.62, 0.8)),   # (its fanlight)
    ('entry-glass', 'entry-glass', None, 'entry', 'glass', (0.25, 0.75, 0.05, 0.62)),
    ('entry-office', 'entry-office', None, 'entry', 'office', None),
    ('entry-house', 'entry-house', (0.095, 0.095, 0.905, 0.935), 'entry', 'house', (0.43, 0.57, 0.4, 0.56)),   # (it came with a margin round its wall)
    ('entry-hall', 'entry-hall', None, 'entry', 'hall', (0.44, 0.56, 0.6, 0.74)),   # (its lamp)
]
# A flat picture: its name; the metres of the world one picture covers; how it is made to meet itself, an axis each
# ('x' or 'y': from which share of the picture, how much of it is kept, the share that is faded into what comes after the
# kept piece). A grid is kept in whole stones (so the fade is between two stones of the same place), the rest as it lies.
FLAT = [
    ('ground-paving', 4.0, {}),                                   # (8 slabs of 0.5 m)
    ('ground-asphalt', 6.0, {'x': (0, 0.9, 0.1), 'y': (0, 0.9, 0.1)}),
    ('ground-setts', 2.25, {'x': (0.5 / 16, 15 / 16, 0.5 / 16), 'y': (0.5 / 16, 15 / 16, 0.5 / 16)}),   # (16 x 16 stones drawn, 15 x 15 of 0.15 m kept)
    ('ground-lawn', 2.5, {'x': (0, 0.9, 0.1), 'y': (0, 0.9, 0.1)}),
    ('ground-yard', 4.0, {'x': (0, 0.9, 0.1), 'y': (0, 0.9, 0.1)}),
    ('roof-felt', 4.0, {'x': (0, 0.9, 0.1)}),                     # (4 strips of 1 m, a seam of theirs on the picture's edge)
    ('roof-tiles', 5.6, {'x': (0.5 / 18, 17 / 18, 0.5 / 18), 'y': (0.25 / 12, 11 / 12, 0.6 / 12)}),   # (18 x 12 tiles drawn, 17 x 11 kept)
    ('bark-linden', 1.6, {'y': (0, 0.85, 0.15)}),
    ('bark-birch', 1.6, {'y': (0, 0.9, 0.1)}),
    ('crown-autumn', 2.5, {'x': (0, 0.9, 0.1), 'y': (0, 0.9, 0.1)}),
]


def mean(im):
    return list(im.resize((1, 1), Image.BOX).getpixel((0, 0)))


def glass_of(a):
    """Where a picture is glass: every pane of this set is a teal blue."""
    r, g, b = (a[..., i].astype(int) for i in range(3))
    return (b > r + 18) & (g > r + 8)


def box_of(im, bays, storeys):
    """A window's box in a bay and a storey, shares (from, to across; from, to UP), from where the glass is in the picture:
    every bay and storey laid on one, the box round what is glass in a quarter of them; even to both sides (the game shows
    the picture mirrored every other time) and a little wide (the frame is lit with the pane)."""
    a = np.asarray(im.resize((bays * 100, storeys * 100), Image.BOX))
    one = glass_of(a).reshape(storeys, 100, bays, 100).mean(axis=(0, 2))   # (a bay and a storey: up it, across it)
    xs, ys = np.where(one.mean(axis=0) > 0.1)[0], np.where(one.mean(axis=1) > 0.1)[0]
    if not len(xs) or not len(ys):
        return None
    x0 = min(xs.min(), 99 - xs.max()) / 100 - 0.03
    return [round(float(v), 2) for v in (max(0.02, x0), min(0.98, 1 - x0), max(0.02, (99 - ys.max()) / 100 - 0.03), min(0.98, (100 - ys.min()) / 100 + 0.03))]


def wall_of(im, bays=0, glass=False):
    """The colour of a picture's plain wall. A front: what is not glass down the lines between its bays (the piers).
    A picture of one cell: its two side edges. A wall of glass: all of it."""
    if glass:
        return mean(im)
    a = np.asarray(im)
    w = a.shape[1]
    if bays:
        cols = [min(w - 1, max(0, round(w * (k / bays + d)))) for k in range(bays + 1) for d in (-0.012, -0.006, 0.006, 0.012)]
        px = a[:, sorted(set(cols))].reshape(-1, 3)
    else:
        e = max(1, round(w * 0.04))
        px = np.concatenate([a[:, :e].reshape(-1, 3), a[:, -e:].reshape(-1, 3)])
    solid = px[~glass_of(px)]
    return [int(v) for v in np.median(solid if len(solid) > len(px) * 0.2 else px, axis=0)]


def meet(im, axis, start, keep, fade):
    """A picture cut along an axis to `keep` of it from `start` (shares) so that its end meets its beginning: the first `fade`
    of the kept piece goes over from what lies past the piece's end (which follows its last line as it was drawn) into itself."""
    a = np.asarray(im).astype(float)
    if axis == 'x':
        a = a.transpose(1, 0, 2)
    n = a.shape[0]
    s, k = round(start * n), round(keep * n)
    f = min(round(fade * n), n - s - k)
    out = a[s:s + k].copy()
    if f > 0:
        w = (np.arange(f) / f)[:, None, None]
        out[:f] = a[s:s + f] * w + a[s + k:s + k + f] * (1 - w)
    if axis == 'x':
        out = out.transpose(1, 0, 2)
    return Image.fromarray(out.round().astype(np.uint8))


def seam(im):
    """How badly a picture meets itself: the step over its edge by the step between two lines inside it, down and across."""
    a = np.asarray(im).astype(float)
    return (np.abs(a[0] - a[-1]).mean() / max(np.abs(np.diff(a, axis=0)).mean(), 0.5),
            np.abs(a[:, 0] - a[:, -1]).mean() / max(np.abs(np.diff(a, axis=1)).mean(), 0.5))


def load(file, piece):
    im = Image.open(os.path.join(RAW, file + '.png')).convert('RGB')
    if piece:
        im = im.crop((round(piece[0] * im.width), round(piece[1] * im.height), round(piece[2] * im.width), round(piece[3] * im.height)))
    return im


os.makedirs(OUT, exist_ok=True)
cells = [f for f in FRONTS + ONES if os.path.exists(os.path.join(RAW, f[1] + '.png'))]
if not cells:
    sys.exit('no pictures in ' + RAW + ': run hf-fetch.bat first')
rows = -(-len(cells) // COLS)
sheet = Image.new('RGB', (COLS * CELL, rows * CELL))
inner = CELL - 2 * GUTTER
fronts = []
for i, f in enumerate(cells):
    one = len(f) == 6
    src = load(f[1], f[2])
    im = src.resize((inner, inner), Image.LANCZOS)
    cell = Image.new('RGB', (CELL, CELL))
    if one:
        # (a picture of one cell never stands beside itself: past its edge, its edge drawn on)
        cell = Image.fromarray(np.pad(np.asarray(im), ((GUTTER, GUTTER), (GUTTER, GUTTER), (0, 0)), mode='edge'))
    else:
        # (the border: what the game shows past the edge — the picture mirrored to its sides, itself again above and below)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                cell.paste(ImageOps.mirror(im) if dx else im, (GUTTER + dx * inner, GUTTER + dy * inner))
    sheet.paste(cell, ((i % COLS) * CELL, (i // COLS) * CELL))
    if one:
        name, _, _, kind, of, box = f
        box = list(box) if box else box_of(im, 1, 1) or [0.1, 0.9, 0.1, 0.65]
        if kind == 'shop':
            box = [min(box[0], 0.12), max(box[1], 0.88), box[2], box[3]]   # (a shop's light: its pane and its door, from pier to pier)
        front = {'name': name, 'kind': kind, 'bays': 1, 'storeys': 1, 'box': box, 'bay': 0, 'foot': 0.0, 'tint': 0.0, 'mean': mean(im), 'wall': wall_of(im, 0, of == 'glass')}
        if of:
            front['of'] = of
    else:
        name, _, _, kind, bays, storeys, box, bay, foot, tint = f
        box = list(box) if box else box_of(im, bays, storeys)
        if not box:
            sys.exit(name + ': no glass found: give its box by hand')
        front = {'name': name, 'kind': kind, 'bays': bays, 'storeys': storeys, 'box': box, 'bay': bay, 'foot': foot, 'tint': tint, 'mean': mean(im), 'wall': wall_of(im, bays, kind == 'glass')}
        # (how far the picture is squeezed on a wall of this city: 1 is its own proportions)
        squeeze = (src.width / src.height) / ((bays * bay) / (storeys * STOREY))
        if not 0.85 < squeeze < 1.18:
            print('  ! %s is drawn %.2f times wider than it lies on a wall' % (name, squeeze))
    fronts.append(front)
    print('  %-24s %-8s %d x %d  box %s  mean #%02x%02x%02x  wall #%02x%02x%02x' % ((name, kind + ('/' + front['of'] if 'of' in front else ''), front['bays'], front['storeys'], front['box']) + tuple(front['mean']) + tuple(front['wall'])))
sheet.save(os.path.join(OUT, 'facades.jpg'), quality=QUALITY, optimize=True)
flat = {}
for name, metres, how in FLAT:
    if os.path.exists(os.path.join(RAW, name + '.png')):
        im = load(name, None)
        for axis, (start, keep, fade) in how.items():
            im = meet(im, axis, start, keep, fade)
        im = im.resize((FLAT_SIDE, FLAT_SIDE), Image.LANCZOS)
        im.save(os.path.join(OUT, name + '.jpg'), quality=QUALITY, optimize=True)
        flat[name] = {'metres': metres, 'mean': mean(im)}
        print('  %-24s %.1f m, its seam down %.1f, across %.1f (1: none)' % ((name, metres) + seam(im)))
json.dump({'cell': CELL, 'gutter': GUTTER, 'cols': COLS, 'rows': rows, 'fronts': fronts, 'flat': flat}, open(os.path.join(OUT, 'tex.json'), 'w'))
size = sum(os.path.getsize(os.path.join(OUT, f)) for f in ['facades.jpg', 'tex.json'] + [n + '.jpg' for n in flat])
print('assets/tex: %d fronts on a sheet %d x %d px, %d flat pictures, %.1f MB in all' % (len(fronts), COLS * CELL, rows * CELL, len(flat), size / 1e6))

if '--sheet' in sys.argv:
    # the cells with their boxes drawn, to check by eye that a box lies on its windows
    look = sheet.copy()
    d = ImageDraw.Draw(look)
    for i, f in enumerate(fronts):
        x0, y0 = (i % COLS) * CELL + GUTTER, (i // COLS) * CELL + GUTTER
        for bx in range(f['bays']):
            for by in range(f['storeys']):
                w, h = inner / f['bays'], inner / f['storeys']
                d.rectangle((x0 + (bx + f['box'][0]) * w, y0 + (by + 1 - f['box'][3]) * h, x0 + (bx + f['box'][1]) * w, y0 + (by + 1 - f['box'][2]) * h), outline=(255, 0, 255), width=2)
        d.rectangle((x0 + 4, y0 + 4, x0 + 40, y0 + 40), fill=tuple(f['wall']), outline=(0, 0, 0))
    to = os.path.join(HERE, '..', 'hf', 'sheets', 'city-fronts.jpg')
    look.resize((look.width // 2, look.height // 2), Image.LANCZOS).save(to, quality=88)
    print('the cells with their boxes: ' + os.path.relpath(to))
