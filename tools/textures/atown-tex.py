# The pictures of the abandoned town by the Tract (client/atown-view.js):  python3 tools/textures/atown-tex.py [cache dir]
#   out: assets/tex/atown/plaster.jpg  a ruin's wall: broken plaster over brick, greyed (a house's own tint is laid over it)
#        assets/tex/atown/rubble.jpg   broken concrete: the heaps, the fallen bays
#        assets/tex/atown/tiles.jpg    clay roof tiles: what is left of the roofs
#        assets/tex/atown/planks.jpg   weathered wood: the rafters, the boards of the signs
#        assets/tex/atown/asphalt.jpg  the streets' cracked asphalt by day (the port's is a wet night's: too dark for a street in the sun)
#        assets/tex/atown/signs.webp   one sheet with a see-through ground: «BROD» on a board and as paint on a wall,
#        «KEEP OUT», a hanging mass of ivy, a tuft of weeds, a road's worn dash; signs.json: each cell [u0, v0, u1, v1]
# The photographs are Poly Haven's (CC0: assets/CREDITS-atown.md); the sheet is drawn here (letters in the font Anton,
# SIL Open Font Licence: only the drawn picture is in the game). The concrete and the rust are the ruined port's
# (assets/tex/harbour). Needs Pillow and NumPy; the raw downloads are kept only in the cache.
import json
import os
import subprocess
import sys
import urllib.request

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'assets', 'tex', 'atown')
CACHE = sys.argv[1] if len(sys.argv) > 1 else '/tmp/atown-tex-cache'
os.makedirs(OUT, exist_ok=True)
os.makedirs(CACHE, exist_ok=True)
FONT = '/usr/share/fonts/truetype/google-fonts/Anton-Regular.ttf'
for cand in subprocess.run(['fc-list', ':family=Anton', 'file'], capture_output=True, text=True).stdout.split('\n'):
    if cand.strip():
        FONT = cand.split(':')[0].strip()
R = np.random.default_rng(1036)


def fetch(aid):
    """A Poly Haven photograph (its Diffuse map, 1K), as PIL RGB."""
    path = os.path.join(CACHE, aid + '.jpg')
    if not os.path.exists(path):
        ask = lambda url: urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'texture-fetch/1.0'}), timeout=120).read()
        meta = json.loads(ask('https://api.polyhaven.com/files/' + aid))
        open(path, 'wb').write(ask(meta['Diffuse']['1k']['jpg']['url']))
    return Image.open(path).convert('RGB')


def grade(im, size, sat=1.0, gain=1.0, tint=(1, 1, 1), flat=0.0):
    """A picture regraded: its colour kept by `sat`, its light times `gain`, times a tint; flat: the share of its
    light and dark taken out (a wall's blotches, seen from afar, are a cow's hide)."""
    a = np.asarray(im.resize((size, size), Image.LANCZOS)).astype(np.float32) / 255
    a = a.mean(axis=(0, 1), keepdims=True) * flat + a * (1 - flat)
    g = a.mean(axis=2, keepdims=True)
    a = np.clip((g + (a - g) * sat) * gain * np.array(tint, np.float32), 0, 1)
    return Image.fromarray((a * 255).astype(np.uint8))


# ---- the photographs
grade(fetch('rough_plaster_broken'), 768, sat=0.08, gain=1.7, flat=0.55, tint=(0.99, 1.0, 1.03)).save(os.path.join(OUT, 'plaster.jpg'), quality=80)
grade(fetch('rubble'), 512, sat=0.7, gain=1.15).save(os.path.join(OUT, 'rubble.jpg'), quality=80)
grade(fetch('clay_roof_tiles_02'), 512, sat=0.8, gain=0.85).save(os.path.join(OUT, 'tiles.jpg'), quality=80)
grade(fetch('weathered_brown_planks'), 512, sat=0.9, gain=1.0).save(os.path.join(OUT, 'planks.jpg'), quality=80)
grade(fetch('asphalt_02'), 512, sat=0.8, gain=1.3, tint=(0.97, 0.98, 1.04)).save(os.path.join(OUT, 'asphalt.jpg'), quality=76)

# ---- the sheet
W, H = 1024, 1024
sheet = Image.new('RGBA', (W, H), (0, 0, 0, 0))
cells = {}


def cell(name, x, y, w, h, im):
    sheet.paste(im.resize((w, h), Image.LANCZOS), (x, y))
    cells[name] = [round(x / W, 5), round(y / H, 5), round((x + w) / W, 5), round((y + h) / H, 5)]


def letters(size, lines, fill, pad=0.1, gap=0.04):
    """Lines of letters filling a see-through picture."""
    im = Image.new('RGBA', size, (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    s = 400
    while s > 8:
        f = ImageFont.truetype(FONT, s)
        bb = [d.textbbox((0, 0), t, font=f) for t in lines]
        tw = max(b[2] - b[0] for b in bb)
        th = sum(b[3] - b[1] for b in bb) + s * gap * (len(lines) - 1)
        if tw <= size[0] * (1 - 2 * pad) and th <= size[1] * (1 - 2 * pad):
            break
        s -= 4
    y = (size[1] - th) / 2
    for t, b in zip(lines, bb):
        d.text(((size[0] - (b[2] - b[0])) / 2 - b[0], y - b[1]), t, font=f, fill=fill)
        y += b[3] - b[1] + s * gap
    return im


def worn(im, keep=0.72, seed=1):
    """Paint worn off in blotches: the picture's own see-through, eaten by soft noise."""
    r = np.random.default_rng(seed)
    n = Image.fromarray((r.random((im.size[1] // 12 + 1, im.size[0] // 12 + 1)) * 255).astype(np.uint8)).resize(im.size, Image.BICUBIC)
    n = np.asarray(n).astype(np.float32) / 255
    fine = r.random((im.size[1], im.size[0])).astype(np.float32)
    a = np.asarray(im).astype(np.float32)
    a[..., 3] *= np.clip((keep - n) * 6 + 0.75, 0, 1) * (0.7 + 0.3 * fine)
    return Image.fromarray(a.astype(np.uint8))


planks = fetch('weathered_brown_planks')
rust = fetch('rusty_metal_02')

# «BROD» on a board of planks
board = grade(planks, 512, sat=0.8, gain=0.8).crop((0, 0, 512, 200)).convert('RGBA')
board.alpha_composite(worn(letters((512, 200), ['BROD'], (232, 226, 208, 255), pad=0.08), 0.8, 2))
cell('name', 0, 0, 512, 200, board)
# «KEEP OUT»: a red board gone to rust
red = grade(rust, 512, sat=0.9, gain=0.55, tint=(1.5, 0.42, 0.34)).crop((0, 0, 512, 300)).convert('RGBA')
red.alpha_composite(worn(letters((512, 300), ['KEEP', 'OUT'], (238, 226, 200, 255), pad=0.07, gap=0.08), 0.78, 3))
d = ImageDraw.Draw(red)
d.rectangle([6, 6, 505, 293], outline=(238, 226, 200, 150), width=5)
cell('keepout', 512, 0, 512, 300, red)
# «BROD» as paint on a wall (letters only), and «KEEP OUT» the same in red
cell('paint', 0, 208, 512, 200, worn(letters((512, 200), ['BROD'], (236, 232, 220, 245), pad=0.04), 0.78, 4))
cell('warn', 512, 304, 512, 280, worn(letters((512, 280), ['KEEP', 'OUT'], (176, 30, 24, 245), pad=0.05, gap=0.06), 0.76, 5))


def ivy(size, seed, hang=True):
    """A mass of ivy: stems that wander down from the top, leaves along them, thick at the top."""
    r = np.random.default_rng(seed)
    w, h = size
    im = Image.new('RGBA', size, (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    greens = [(46, 92, 34), (62, 116, 40), (84, 138, 48), (38, 74, 30), (104, 150, 52), (70, 104, 36)]
    for _ in range(46 if hang else 30):
        x, y = r.uniform(0.04, 0.96) * w, (0 if hang else h)
        length = r.uniform(0.3, 1.0) ** 1.4 * h
        steps = int(length / 9)
        for i in range(steps):
            x += r.normal(0, 4.2)
            y += 9 if hang else -9
            if not (0 < x < w and 0 <= y <= h):
                break
            if r.random() < 0.5:
                d.line([(x, y), (x + r.normal(0, 3), y + (9 if hang else -9))], fill=(52, 44, 26, 255), width=2)
            for _ in range(2):
                s = r.uniform(7, 15) * (1.15 - 0.4 * i / max(1, steps))
                lx, ly, c = x + r.normal(0, 9), y + r.normal(0, 6), greens[int(r.integers(len(greens)))]
                a = r.uniform(0, np.pi)
                pts = [(lx + s * np.cos(a + t) * k, ly + s * np.sin(a + t) * k) for t, k in [(0, 1), (1.2, 0.72), (2.2, 0.9), (3.14, 0.5), (4.1, 0.9), (5.1, 0.72)]]
                d.polygon(pts, fill=c + (255,))
    return im.filter(ImageFilter.SMOOTH)


cell('ivy', 0, 416, 512, 600, ivy((512, 600), 11))
cell('weeds', 512, 592, 256, 256, ivy((256, 256), 12, hang=False))
# a road's worn dash, and the square's crack lines
dash = Image.new('RGBA', (256, 64), (0, 0, 0, 0))
ImageDraw.Draw(dash).rectangle([6, 14, 249, 49], fill=(214, 208, 190, 230))
cell('dash', 768, 592, 240, 60, worn(dash, 0.6, 6))

sheet.save(os.path.join(OUT, 'signs.webp'), quality=84, method=6)
json.dump(cells, open(os.path.join(OUT, 'signs.json'), 'w'))
for f in sorted(os.listdir(OUT)):
    print(f, os.path.getsize(os.path.join(OUT, f)))
