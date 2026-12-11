# The sheet of signs Город Надежды's wall and gate wear (client/hope-wall-view.js; the model that wears it:
# tools/blender/hope-wall.py):  python3 tools/textures/hope-wall-tex.py
#   assets/tex/hope/gate-signs.webp + gate-signs.json   the gate's name plate, the board over the arch, the banners,
#                                                       hazard stripes, lit windows, the checkpoint's board
# Its concrete and steel are the port's photographs (assets/tex/harbour: Poly Haven, CC0), so nothing is fetched.
# Every text is English (VISION.md). Drawn here: no file but the font (Anton, OFL) is read.
import json
import math
import os
import subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'assets', 'tex', 'hope')
os.makedirs(OUT, exist_ok=True)
FONT = '/usr/share/fonts/truetype/google-fonts/Anton-Regular.ttf'
for cand in subprocess.run(['fc-list', ':family=Anton', 'file'], capture_output=True, text=True).stdout.split('\n'):
    if cand.strip(): FONT = cand.split(':')[0].strip()
rnd = np.random.default_rng(231)
S = 1024
sheet = Image.new('RGBA', (S, S), (0, 0, 0, 0))
CELLS = {}


def put(name, im, x, y):
    sheet.paste(im, (x, y)); CELLS[name] = [round(x / S, 5), round(y / S, 5), round(im.width / S, 5), round(im.height / S, 5)]


def worn(im, k=0.16):
    """Dirt and scratches over a painted plate."""
    a = np.asarray(im, dtype=np.float32); n = rnd.random((im.height // 4 + 1, im.width // 4 + 1)).astype(np.float32)
    n = np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((im.width, im.height), Image.BICUBIC), dtype=np.float32) / 255
    a[..., :3] *= (1 - k + k * n)[..., None]
    for _ in range(int(im.width * im.height / 9000)):
        x, y, l = rnd.integers(0, im.width), rnd.integers(0, im.height), rnd.integers(6, 40)
        a[y:y + 1, x:x + l, :3] *= 0.8
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')


def plate(w, h, text, size, ink, ground, edge=None, chevrons=False):
    im = Image.new('RGBA', (w, h), ground + (255,)); d = ImageDraw.Draw(im); f = ImageFont.truetype(FONT, size)
    if edge: d.rectangle([3, 3, w - 4, h - 4], outline=edge + (255,), width=4)
    box = d.textbbox((0, 0), text, font=f); tw, th = box[2] - box[0], box[3] - box[1]
    d.text(((w - tw) / 2 - box[0], (h - th) / 2 - box[1]), text, font=f, fill=ink + (255,))
    if chevrons:
        for e in (-1, 1):
            for k in range(3):
                x = w / 2 + e * (tw / 2 + 34 + k * 26)
                d.polygon([(x - 9, h * 0.72), (x + 9, h * 0.72), (x + 9 + e * 16, h * 0.28), (x - 9 + e * 16, h * 0.28)], fill=(226, 168, 40, 255))
    return worn(im)


# the gate's name over the arch: lit letters on dark steel; the board under it
put('name', plate(1024, 150, 'HOPE CITY', 118, (255, 214, 140), (30, 32, 38), edge=(120, 96, 56)), 0, 0)
put('gate', plate(704, 96, 'MAIN GATE', 74, (232, 228, 214), (58, 60, 64), chevrons=True), 0, 158)
put('check', plate(448, 84, 'CHECKPOINT', 62, (24, 24, 24), (226, 178, 52), edge=(24, 24, 24)), 0, 262)

# a banner: red cloth, the town's sign (a sun rising over a wall), its lower edge torn
bw, bh = 160, 560
b = Image.new('RGBA', (bw, bh), (0, 0, 0, 0)); d = ImageDraw.Draw(b)
d.rectangle([0, 0, bw - 1, bh - 1], fill=(150, 34, 30, 255))
for x in range(0, bw, 6): d.line([(x, 0), (x, bh)], fill=(138, 30, 27, 255), width=2)
cx, cy, r = bw / 2, bh * 0.36, 34
for k in range(9):
    a = math.pi * (k / 8)
    d.line([(cx + math.cos(a) * (r + 8), cy - math.sin(a) * (r + 8)), (cx + math.cos(a) * (r + 30), cy - math.sin(a) * (r + 30))], fill=(236, 196, 110, 255), width=6)
d.pieslice([cx - r, cy - r, cx + r, cy + r], 180, 360, fill=(236, 196, 110, 255))
d.rectangle([cx - 56, cy + 6, cx + 56, cy + 20], fill=(236, 196, 110, 255))
for k in range(5): d.rectangle([cx - 56 + k * 25, cy - 6, cx - 44 + k * 25, cy + 8], fill=(236, 196, 110, 255))
d.rectangle([0, 0, bw - 1, 10], fill=(60, 46, 34, 255))
alpha = np.full((bh, bw), 255, dtype=np.uint8)
for x in range(bw):
    cut = int(bh - 14 - 22 * abs(math.sin(x * 0.11)) - rnd.integers(0, 10)); alpha[cut:, x] = 0
b.putalpha(Image.fromarray(alpha)); put('banner', worn(b, 0.22), 0, 356)

# hazard stripes (the barriers, the gate's piers); lit windows (the pylons' slits, the booths)
st = Image.new('RGBA', (256, 64), (226, 178, 52, 255)); d = ImageDraw.Draw(st)
for x in range(-64, 320, 48): d.polygon([(x, 64), (x + 24, 64), (x + 56, 0), (x + 32, 0)], fill=(26, 26, 28, 255))
put('stripes', worn(st, 0.3), 176, 356)
win = Image.new('RGBA', (256, 128), (34, 36, 42, 255)); d = ImageDraw.Draw(win)
for i in range(4):
    for j in range(2):
        lit = rnd.random() < 0.8; c = (255, 206, 128) if lit else (52, 58, 70)
        d.rectangle([10 + i * 62, 10 + j * 60, 58 + i * 62, 54 + j * 60], fill=c + (255,))
        d.line([(34 + i * 62, 10 + j * 60), (34 + i * 62, 54 + j * 60)], fill=(34, 36, 42, 255), width=3)
put('windows', win.filter(ImageFilter.GaussianBlur(0.6)), 176, 430)
slit = Image.new('RGBA', (64, 256), (34, 36, 42, 255)); d = ImageDraw.Draw(slit)
for j in range(4): d.rectangle([12, 10 + j * 62, 52, 58 + j * 62], fill=(255, 214, 140, 255))
put('slits', slit.filter(ImageFilter.GaussianBlur(0.8)), 444, 356)
# the arch's lit coffers: amber panels between dark ribs
cof = Image.new('RGBA', (256, 128), (60, 40, 16, 255)); d = ImageDraw.Draw(cof)
for i in range(4):
    for j in range(2): d.rectangle([8 + i * 63, 8 + j * 61, 58 + i * 63, 56 + j * 61], fill=(255, 190, 96, 255))
put('coffers', cof.filter(ImageFilter.GaussianBlur(1.2)), 520, 356)

sheet.save(os.path.join(OUT, 'gate-signs.webp'), quality=88, method=6)
json.dump(CELLS, open(os.path.join(OUT, 'gate-signs.json'), 'w'), indent=1)
print('gate-signs.webp', os.path.getsize(os.path.join(OUT, 'gate-signs.webp')) // 1024, 'KB', list(CELLS))
