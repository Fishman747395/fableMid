# The pictures the ruined port of Тихая Гавань wears (client/harbour-view.js; the models that wear them:
# tools/blender/harbour.py):  python3 tools/textures/harbour-tex.py [cache folder]
#   assets/tex/harbour/asphalt.jpg, asphalt-n.jpg   the quay's cracked asphalt and its relief (2K, 1K)
#   assets/tex/harbour/concrete.jpg, concrete-n.jpg the hall's walls, blocks, barriers, the overpass (1K)
#   assets/tex/harbour/rock.jpg, rock-n.jpg         the waystone, its platform, the shore's rocks (1K, greyed)
#   assets/tex/harbour/rust.jpg, hull.jpg           rusty steel (frames, posts, drums: 512), rusty white paint (the ferry: 1K)
#   assets/tex/harbour/skyline.webp                 Город Надежды far off: its silhouette (alpha) and its lights (colour)
#   assets/tex/harbour/signs.webp + signs.json      one sheet of everything painted or cut out: the mural, the boards,
#                                                   the ferry's name, stripes, windows, the shutter, ivy, grass, litter
# The photographs are Poly Haven's (CC0: assets/CREDITS-harbour.md), fetched by this script into the cache folder
# (default /tmp/harbour-tex-cache; never kept in the game); the signs are drawn here. Every text is English (VISION.md).
import json
import math
import os
import subprocess
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'assets', 'tex', 'harbour')
CACHE = sys.argv[1] if len(sys.argv) > 1 else '/tmp/harbour-tex-cache'
os.makedirs(OUT, exist_ok=True)
os.makedirs(CACHE, exist_ok=True)
FONT = '/usr/share/fonts/truetype/google-fonts/Anton-Regular.ttf'
for cand in subprocess.run(['fc-list', ':family=Anton', 'file'], capture_output=True, text=True).stdout.split('\n'):
    if cand.strip(): FONT = cand.split(':')[0].strip()
rnd = np.random.default_rng(220)

def fetch(aid, kind, res):
    """A Poly Haven picture: kind 'Diffuse', 'nor_gl', 'Rough'; as PIL RGB."""
    meta = os.path.join(CACHE, aid + '.json')
    if not os.path.exists(meta): subprocess.run(['curl', '-sS', '-m', '90', '-o', meta, f'https://api.polyhaven.com/files/{aid}'], check=True)
    url = json.load(open(meta))[kind][res]['jpg']['url']; f = os.path.join(CACHE, os.path.basename(url))
    if not os.path.exists(f) or os.path.getsize(f) < 1000: subprocess.run(['curl', '-sS', '-m', '300', '-o', f, url], check=True)
    return Image.open(f).convert('RGB')

def grade(im, tint=(1, 1, 1), gain=1.0, sat=1.0, size=None):
    a = np.asarray(im, dtype=np.float32) / 255
    lum = a @ np.array([0.3, 0.59, 0.11], dtype=np.float32)
    a = (lum[..., None] + (a - lum[..., None]) * sat) * np.array(tint, dtype=np.float32) * gain
    out = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    return out.resize((size, size), Image.LANCZOS) if size else out

def save(im, name, q=86):
    im.save(os.path.join(OUT, name), quality=q, optimize=True)
    print(name, im.size, os.path.getsize(os.path.join(OUT, name)) // 1024, 'KB')

# ---- the photographs
asph = fetch('asphalt_02', 'Diffuse', '2k'); save(grade(asph, (0.9, 0.95, 1.06), 0.78, 0.7), 'asphalt.jpg', 76)
save(fetch('asphalt_02', 'nor_gl', '1k'), 'asphalt-n.jpg', 86)
conc = fetch('dirty_concrete', 'Diffuse', '1k'); save(grade(conc, (0.95, 0.98, 1.06), 0.95, 0.3), 'concrete.jpg')
save(fetch('dirty_concrete', 'nor_gl', '1k'), 'concrete-n.jpg')
rock = fetch('rock_face_03', 'Diffuse', '1k'); save(grade(rock, (0.84, 0.93, 1.1), 1.05, 0.06), 'rock.jpg')
save(fetch('rock_face_03', 'nor_gl', '1k'), 'rock-n.jpg')
rust = fetch('rust_coarse_01', 'Diffuse', '1k'); paint = fetch('rusty_metal_02', 'Diffuse', '1k')
save(grade(rust, (0.92, 0.9, 0.9), 0.8, 0.85, 512), 'rust.jpg'); save(Image.blend(grade(paint, (0.95, 0.97, 1.0), 1.0, 0.45), Image.new('RGB', paint.size, (214, 218, 224)), 0.38), 'hull.jpg')
shutter = fetch('rusted_shutter', 'Diffuse', '1k')

# ---- the sheet of signs
S = 2048
sheet = Image.new('RGBA', (S, S), (0, 0, 0, 0)); cells = {}
grunge = np.asarray(conc.convert('L').resize((1024, 1024)), dtype=np.float32) / 255
rustg = np.asarray(rust.resize((1024, 1024)), dtype=np.float32) / 255

def noise(w, h, scale, seed):
    """A soft noise 0..1 of blobs about `scale` px across."""
    r = np.random.default_rng(seed); out = np.zeros((h, w), dtype=np.float32); amp = 1.0; tot = 0
    while scale >= 2:
        small = Image.fromarray((r.random((max(2, h // int(scale) + 2), max(2, w // int(scale) + 2))) * 255).astype(np.uint8))
        out += amp * np.asarray(small.resize((w, h), Image.BICUBIC), dtype=np.float32) / 255; tot += amp; amp *= 0.5; scale /= 2
    return out / tot

def weather(im, seed, chip=0.42, dirt=0.35, rusty=True):
    """Paint grown old: dirt over it, the paint chipped off to rust in patches, streaks running down."""
    w, h = im.size; a = np.asarray(im.convert('RGBA'), dtype=np.float32) / 255
    g = np.asarray(Image.fromarray((grunge * 255).astype(np.uint8)).resize((w, h)), dtype=np.float32) / 255
    a[..., :3] *= (1 - dirt) + dirt * (0.55 + 0.9 * g[..., None] * noise(w, h, 90, seed)[..., None])
    n = noise(w, h, 46, seed + 1) * 0.65 + noise(w, h, 7, seed + 2) * 0.35
    ey, ex = np.mgrid[0:h, 0:w]; edge = np.minimum(np.minimum(ex, w - 1 - ex) / w, np.minimum(ey, h - 1 - ey) / h) * 9
    mask = np.clip((n - chip - 0.16 * np.clip(edge, 0, 1)) * 14 + 0.5, 0, 1)[..., None]  # (more off towards the edges)
    if rusty:
        rr = np.asarray(Image.fromarray((rustg * 255).astype(np.uint8)).resize((w, h)), dtype=np.float32) / 255 * 0.72
        a[..., :3] = a[..., :3] * (1 - mask) + rr * mask
    st = noise(w, max(2, h // 24), 5, seed + 3); st = np.asarray(Image.fromarray((st * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), dtype=np.float32) / 255
    a[..., :3] *= 1 - 0.3 * np.clip((st - 0.55) * 4, 0, 1)[..., None]
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'RGBA')

def text(d, box, lines, fill, font=FONT, pad=0.1, gap=0.06):
    """Lines of text fitted into a box (x0, y0, x1, y1), centred."""
    x0, y0, x1, y1 = box; W_, H_ = x1 - x0, y1 - y0; n = len(lines); size = int(H_ * (1 - 2 * pad) / n)
    while size > 8:
        f = ImageFont.truetype(font, size); bb = [d.textbbox((0, 0), t, font=f) for t in lines]
        if max(b[2] - b[0] for b in bb) <= W_ * (1 - 2 * pad) and sum(b[3] - b[1] for b in bb) + (n - 1) * size * gap <= H_ * (1 - 2 * pad): break
        size -= 2
    tot = sum(b[3] - b[1] for b in bb) + (n - 1) * size * gap; y = y0 + (H_ - tot) / 2
    for t, b in zip(lines, bb):
        d.text((x0 + (W_ - (b[2] - b[0])) / 2 - b[0], y - b[1]), t, font=f, fill=fill); y += b[3] - b[1] + size * gap

def chevrons(im, box, a=(205, 166, 38), b=(26, 26, 28), step=None):
    d = ImageDraw.Draw(im); x0, y0, x1, y1 = box; h = y1 - y0; step = step or h
    strip = Image.new('RGBA', (x1 - x0, h), a + (255,)); ds = ImageDraw.Draw(strip)
    for i in range(-2, (x1 - x0) // step + 3): ds.polygon([(i * step, h), (i * step + step // 2, h), (i * step + step // 2 + h, 0), (i * step + h, 0)], fill=b + (255,))
    im.paste(strip, (x0, y0))

def put(name, im, x, y):
    sheet.paste(im, (x, y)); cells[name] = [x / S, y / S, im.width / S, im.height / S]

# the mural: a dark panel painted on the wall, white brush letters, a stroke under them
m = Image.new('RGBA', (640, 760), (44, 49, 66, 255)); d = ImageDraw.Draw(m)
text(d, (30, 60, 610, 560), ['QUIET', 'HARBOR'], (226, 224, 216, 255), pad=0.04, gap=0.16)
d.polygon([(120, 660), (430, 590), (400, 628), (540, 600), (250, 690), (290, 646)], fill=(226, 224, 216, 255))
m = m.filter(ImageFilter.GaussianBlur(0.8)); m = weather(m, 5, chip=0.5, dirt=0.45, rusty=False)
ragged = noise(640, 760, 30, 9); al = np.asarray(m).copy(); yy, xx = np.mgrid[0:760, 0:640]; border = np.minimum.reduce([xx, 639 - xx, yy, 759 - yy])
al[..., 3] = np.where(border < 6 + ragged * 30, 0, 255); put('mural', Image.fromarray(al, 'RGBA'), 0, 0)
# the QUARANTINE ZONE board: yellow, black letters, a striped foot
q = Image.new('RGBA', (1024, 420), (204, 168, 40, 255)); d = ImageDraw.Draw(q)
d.rectangle((10, 10, 1013, 409), outline=(26, 26, 28, 255), width=8); text(d, (30, 16, 994, 340), ['QUARANTINE', 'ZONE'], (24, 24, 26, 255), pad=0.03, gap=0.1); chevrons(q, (10, 348, 1014, 410), step=62)
put('quarantine', weather(q, 11, chip=0.46), 640, 0)
# DANGER: red, white letters, a striped foot
dg = Image.new('RGBA', (900, 490), (158, 52, 44, 255)); d = ImageDraw.Draw(dg)
d.rectangle((10, 10, 889, 479), outline=(226, 222, 214, 255), width=8); text(d, (40, 24, 860, 350), ['DANGER'], (232, 228, 220, 255), pad=0.04); chevrons(dg, (10, 368, 890, 480), step=110)
put('danger', weather(dg, 17, chip=0.44), 640, 430)
# NO ENTRY
ne = Image.new('RGBA', (352, 240), (160, 46, 44, 255)); d = ImageDraw.Draw(ne)
d.rectangle((6, 6, 345, 233), outline=(232, 228, 220, 255), width=6); text(d, (14, 10, 338, 230), ['NO', 'ENTRY'], (236, 232, 224, 255), pad=0.07, gap=0.12)
put('noentry', weather(ne, 23, chip=0.5), 1672, 0)
# the ferry's name: worn dark letters, the rest see-through
sf = Image.new('RGBA', (630, 110), (0, 0, 0, 0)); d = ImageDraw.Draw(sf); text(d, (0, 0, 630, 110), ['SEA FERRY'], (52, 62, 84, 255), font=FONT, pad=0.02)
a = np.asarray(sf).copy(); a[..., 3] = (a[..., 3] * np.clip((noise(630, 110, 26, 31) * 0.7 + noise(630, 110, 5, 32) * 0.3 - 0.3) * 7, 0, 1)).astype(np.uint8); put('seaferry', Image.fromarray(a, 'RGBA'), 0, 800)
# a barrier's side: concrete with yellow-black stripes worn away
bs = Image.new('RGBA', (512, 144), (0, 0, 0, 255)); bs.paste(conc.resize((512, 512)).crop((0, 100, 512, 244))); st = Image.new('RGBA', (512, 144)); chevrons(st, (0, 14, 512, 130), step=116)
stw = np.asarray(st).copy(); stw[..., 3] = (255 * np.clip((0.62 - noise(512, 144, 30, 41) * 0.6 - noise(512, 144, 5, 42) * 0.4) * 9 + 0.5, 0, 1)).astype(np.uint8); stw[:14, :, 3] = 0; stw[130:, :, 3] = 0
bs.alpha_composite(Image.fromarray(stw, 'RGBA')); put('stripes', weather(bs, 43, chip=0.9, dirt=0.4, rusty=False), 0, 950)
# a band of broken windows (it repeats along a wall): dark panes, glazing bars, shards left in the frames
wn = Image.new('RGBA', (512, 256), (58, 60, 68, 255)); d = ImageDraw.Draw(wn)
for i in range(4):
    x = 8 + i * 126; d.rectangle((x, 14, x + 112, 242), fill=(12, 14, 22, 255))
    for k in range(1, 3): d.line((x + k * 37, 14, x + k * 37, 242), fill=(70, 66, 62, 255), width=4)
    d.line((x, 128, x + 112, 128), fill=(70, 66, 62, 255), width=4)
    for k in range(5):
        px, py = x + rnd.integers(4, 100), 14 + rnd.integers(0, 2) * 114 + rnd.integers(0, 60); c = int(rnd.integers(70, 120))
        d.polygon([(px, py), (px + rnd.integers(8, 30), py + rnd.integers(2, 20)), (px + rnd.integers(0, 14), py + rnd.integers(18, 50))], fill=(c, c + 8, c + 18, 255))
put('windows', weather(wn, 47, chip=0.8, dirt=0.3, rusty=False), 0, 1100)
# the roller shutter with three claw marks
sh = shutter.resize((512, 512)).convert('RGBA'); sh = Image.fromarray((np.asarray(grade(sh.convert('RGB'), (1, 0.97, 0.95), 0.95, 0.55))).astype(np.uint8)).convert('RGBA'); d = ImageDraw.Draw(sh)
for i in range(3):
    x = 150 + i * 78; pts = [(x + 120, 110), (x + 60, 230), (x, 400), (x - 22, 430), (x + 34, 250), (x + 104, 118)]
    d.polygon(pts, fill=(110, 26, 24, 255)); d.line([pts[0], pts[1], pts[2]], fill=(40, 10, 10, 255), width=4)
put('shutter', sh, 0, 1360)
# a drum's side: rust with a pale band; a tin can's label; a newspaper; graffiti; holes; a flag; streaks
dr = Image.fromarray((rustg[:256, :256] * 255 * 0.95).astype(np.uint8)).convert('RGBA'); d = ImageDraw.Draw(dr); d.rectangle((0, 96, 256, 150), fill=(168, 160, 140, 255)); d.rectangle((0, 20, 256, 28), fill=(60, 34, 24, 255)); d.rectangle((0, 226, 256, 234), fill=(60, 34, 24, 255))
put('drum', weather(dr, 53, chip=0.56, dirt=0.3), 520, 1100)
cn = Image.new('RGBA', (128, 128), (170, 50, 42, 255)); d = ImageDraw.Draw(cn); d.rectangle((0, 44, 128, 86), fill=(226, 220, 206, 255)); d.rectangle((0, 0, 128, 10), fill=(150, 150, 150, 255)); d.rectangle((0, 118, 128, 128), fill=(150, 150, 150, 255)); text(d, (4, 46, 124, 84), ['FIZZ'], (150, 40, 36, 255), pad=0.05)
put('can', weather(cn, 59, chip=0.62, dirt=0.3), 520, 1360)
nw = Image.new('RGBA', (192, 192), (0, 0, 0, 0)); d = ImageDraw.Draw(nw); d.polygon([(8, 20), (176, 6), (186, 150), (120, 184), (16, 170)], fill=(206, 198, 176, 255))
for y in range(34, 160, 9): d.line((24, y, 168 - (y * 7) % 40, y - 4), fill=(92, 88, 80, 255), width=2)
d.rectangle((28, 22, 150, 34), fill=(60, 58, 54, 255)); put('paper', nw, 660, 1360)
gf = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); d = ImageDraw.Draw(gf); d.ellipse((40, 40, 216, 216), outline=(222, 222, 214, 230), width=12)
for a0 in (90, 210, 330): d.line((128, 128, 128 + 86 * math.cos(math.radians(a0)), 128 + 86 * math.sin(math.radians(a0))), fill=(222, 222, 214, 230), width=12)
a = np.asarray(gf).copy(); a[..., 3] = (a[..., 3] * np.clip((noise(256, 256, 12, 61) - 0.22) * 5, 0, 1)).astype(np.uint8); put('graffiti', Image.fromarray(a, 'RGBA'), 790, 1100)
for k in range(2):
    n = noise(256, 256, 60, 70 + k) * 0.6 + noise(256, 256, 14, 80 + k) * 0.4; yy, xx = np.mgrid[0:256, 0:256]; rr = np.hypot(xx - 128, yy - 128) / 128
    inside = rr + (n - 0.5) * 0.7; hole = np.zeros((256, 256, 4), dtype=np.uint8); hole[..., :3] = np.where((inside < 0.5)[..., None], (8, 9, 14), (88, 50, 34)); hole[..., 3] = np.where(inside < 0.5, 255, np.clip((0.78 - inside) * 900, 0, 235)).astype(np.uint8)
    put('hole' + str(k), Image.fromarray(hole, 'RGBA'), 1060 + k * 260, 1100)
fl = Image.new('RGBA', (128, 256), (0, 0, 0, 0)); d = ImageDraw.Draw(fl); d.polygon([(6, 0), (122, 0), (116, 150), (92, 236), (70, 170), (46, 250), (24, 160)], fill=(132, 38, 36, 255)); put('flag', weather(fl, 91, chip=0.7, dirt=0.4, rusty=False), 870, 1360)
stk = np.zeros((512, 256, 4), dtype=np.uint8); cols = noise(256, 2, 6, 95)[0]; fall = np.linspace(1, 0, 512)[:, None] ** 1.4
stk[..., :3] = (74, 44, 30); stk[..., 3] = (np.clip((cols[None, :] - 0.52) * 6, 0, 1) * fall * (0.6 + 0.4 * noise(256, 512, 20, 96)) * 200).astype(np.uint8); put('streaks', Image.fromarray(stk, 'RGBA'), 1580, 1100)
# ivy: hanging strands of leaves; grass: a tuft of blades; moss
def leaf(d, x, y, s, ang, col):
    pts = [(0, -1), (0.55, -0.45), (0.95, -0.5), (0.7, 0.1), (0.85, 0.55), (0.35, 0.5), (0, 1), (-0.35, 0.5), (-0.85, 0.55), (-0.7, 0.1), (-0.95, -0.5), (-0.55, -0.45)]
    c, s_ = math.cos(ang), math.sin(ang); d.polygon([(x + (px * c - py * s_) * s, y + (px * s_ + py * c) * s) for px, py in pts], fill=col)
iv = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0)); d = ImageDraw.Draw(iv)
for sidx in range(15):
    x = 40 + sidx * 66 + rnd.integers(-20, 20); y = 0; length = rnd.integers(420, 1010); sway = rnd.uniform(-0.6, 0.6)
    while y < length:
        x += math.sin(y * 0.02 + sidx) * 3 + sway; y += rnd.integers(10, 20); t = y / length
        d.line((x, y - 18, x, y), fill=(52, 60, 30, 255), width=3)
        for _ in range(3):
            g = int(rnd.integers(70, 128)); col = (int(g * rnd.uniform(0.7, 1.0)), g, int(g * rnd.uniform(0.22, 0.42)), 255)
            leaf(d, x + rnd.integers(-30, 30) * (1 - 0.5 * t), y + rnd.integers(-14, 14), rnd.integers(11, 21) * (1 - 0.35 * t), rnd.uniform(0, 6.3), col)
put('ivy', iv.resize((512, 512), Image.LANCZOS), 1140, 1360)
gr = Image.new('RGBA', (512, 512), (0, 0, 0, 0)); d = ImageDraw.Draw(gr)
for i in range(110):
    x0 = 256 + rnd.normal(0, 60); lean = rnd.normal(0, 0.42); h = rnd.uniform(170, 500); w = rnd.uniform(9, 20); g = rnd.integers(62, 128)
    col = (int(g * rnd.uniform(0.6, 0.95)), int(g), int(g * rnd.uniform(0.25, 0.45)), 255); pts = []
    for k in range(9): t = k / 8; pts.append((x0 + lean * h * t * t - w * (1 - t) / 2, 512 - h * t))
    for k in range(8, -1, -1): t = k / 8; pts.append((x0 + lean * h * t * t + w * (1 - t) / 2, 512 - h * t))
    d.polygon(pts, fill=col)
put('grass', gr.resize((256, 256), Image.LANCZOS), 1660, 1360)
ms = np.zeros((256, 256, 4), dtype=np.uint8); n = noise(256, 256, 50, 101) * 0.55 + noise(256, 256, 9, 102) * 0.45; yy, xx = np.mgrid[0:256, 0:256]
ms[..., 0] = 74 + 40 * n; ms[..., 1] = 96 + 44 * n; ms[..., 2] = 36; ms[..., 3] = (np.clip((n - 0.38 - 0.5 * np.clip(np.hypot(xx - 128, yy - 128) / 128 - 0.5, 0, 1)) * 9, 0, 1) * 235).astype(np.uint8); put('moss', Image.fromarray(ms, 'RGBA'), 1660, 1620)

# a chain-link fence's panel (it repeats along a fence), barbed wire over it
fc = Image.new('RGBA', (1024, 512), (0, 0, 0, 0)); d = ImageDraw.Draw(fc)
for i in range(-20, 44):
    d.line((i * 32, 96, i * 32 + 416, 512), fill=(66, 70, 78, 255), width=4); d.line((i * 32, 512, i * 32 + 416, 96), fill=(58, 62, 70, 255), width=4)
d.rectangle((0, 90, 1024, 100), fill=(74, 62, 54, 255)); d.rectangle((0, 500, 1024, 512), fill=(74, 62, 54, 255))
for yb in (30, 62):
    d.line((0, yb, 1024, yb + 6), fill=(60, 56, 54, 255), width=3)
    for x in range(20, 1024, 56): d.line((x - 8, yb - 9, x + 8, yb + 12), fill=(60, 56, 54, 255), width=3); d.line((x + 8, yb - 9, x - 8, yb + 12), fill=(60, 56, 54, 255), width=3)
put('fence', fc.resize((512, 160), Image.LANCZOS), 0, 1884)
# ---- Город Надежды far off (the page draws it at the town's place, with no haze): its wall with towers and a lit
# gate, the towers behind it with their windows. Alpha: the silhouette; the colours: only the LIGHT (windows, the
# gate, the glow over the town), which the page adds by night
SW, SH = 2048, 1024
sil = Image.new('L', (SW, SH), 0); lit = Image.new('RGB', (SW, SH), (0, 0, 0)); ds, dl = ImageDraw.Draw(sil), ImageDraw.Draw(lit)
base = SH - 150; wall_h = 96; rs = np.random.default_rng(1610)  # (the wall's foot: under it the hill the town stands on)
ds.polygon([(0, SH), (0, SH - 20), (180, base + 40), (420, base), (SW - 420, base), (SW - 180, base + 40), (SW, SH - 20), (SW, SH)], fill=255)
towers = []
for i in range(40):  # modern towers: plain slabs with level roofs, the taller the nearer the middle; some step back near the top
    x = int(rs.uniform(470, SW - 470)); c = 1 - abs(x - SW * 0.5) / (SW * 0.5 - 430); w = int(rs.uniform(46, 104)); h = int((120 + 330 * max(c, 0) ** 0.7) * rs.uniform(0.6, 1.15)); towers.append((h, x, w))
towers.append((610, int(SW * 0.46), 92))  # the tallest
warm = [(255, 190, 96), (255, 214, 140), (255, 168, 80), (226, 232, 220), (150, 214, 255)]
def slab(x0, y0, x1, y1, share, col0):
    ds.rectangle((x0, y0, x1, y1), fill=255); dl.rectangle((x0, y0, x1, y1), fill=(0, 0, 0))
    for yy in range(y0 + 7, y1 - 4, 10):  # floors: a lit strip of windows each, some floors dark
        if rs.random() < 0.3: continue
        xx = x0 + 4
        while xx < x1 - 6:
            run = int(rs.integers(4, 22))
            if rs.random() < share: k = rs.uniform(0.45, 1.0); dl.rectangle((xx, yy, min(x1 - 4, xx + run), yy + 4), fill=tuple(int(c_ * k) for c_ in col0))
            xx += run + 3
for h, x, w in sorted(towers):
    top = base - wall_h - h; share = 0.3 + 0.4 * rs.random(); col0 = warm[int(rs.integers(0, 5 if rs.random() < 0.3 else 3))]
    slab(x - w // 2, top, x + w // 2, base, share, col0)
    if rs.random() < 0.45: slab(x - w // 4, top - int(h * rs.uniform(0.06, 0.16)), x + w // 4, top, share, col0)
    if h > 600: ds.rectangle((x - 2, top - 150, x + 2, top), fill=255); dl.ellipse((x - 4, top - 156, x + 4, top - 148), fill=(255, 70, 50))
# the wall round the town: tall and plain, square towers along it, lamps on its top, the lit arch of the main gate
ds.rectangle((430, base - wall_h, SW - 430, base), fill=255); dl.rectangle((430, base - wall_h, SW - 430, base), fill=(0, 0, 0))
for x in range(450, SW - 430, 150):
    ds.rectangle((x - 22, base - wall_h - 22, x + 22, base), fill=255); dl.rectangle((x - 22, base - wall_h - 22, x + 22, base), fill=(0, 0, 0)); dl.rectangle((x - 5, base - wall_h - 10, x + 5, base - wall_h - 3), fill=(255, 190, 110))
for x in range(440, SW - 436, 26): dl.rectangle((x, base - wall_h + 4, x + 5, base - wall_h + 7), fill=(255, 176, 90))
gx = SW // 2; ds.rectangle((gx - 80, base - wall_h - 40, gx + 80, base), fill=255); dl.rectangle((gx - 80, base - wall_h - 40, gx + 80, base), fill=(0, 0, 0))
dl.rectangle((gx - 28, base - 64, gx + 28, base), fill=(255, 200, 110)); dl.ellipse((gx - 28, base - 92, gx + 28, base - 36), fill=(255, 200, 110))
glow = np.asarray(lit.filter(ImageFilter.GaussianBlur(26)), dtype=np.float32) * 2.6 + np.asarray(lit.filter(ImageFilter.GaussianBlur(6)), dtype=np.float32) * 1.2
yy, xx = np.mgrid[0:SH, 0:SW]; dome = np.exp(-(((xx - SW / 2) / (SW * 0.4)) ** 2)) * np.clip(1 - (base - yy) / 860.0, 0, 1) ** 1.6
rgb = np.clip(np.asarray(lit, dtype=np.float32) + glow * 0.5 + dome[..., None] * np.array([120, 70, 30], dtype=np.float32), 0, 255)
sky = np.dstack([rgb, np.asarray(sil.filter(ImageFilter.GaussianBlur(0.7)), dtype=np.float32)]).astype(np.uint8)
Image.fromarray(sky, 'RGBA').save(os.path.join(OUT, 'skyline.webp'), 'WEBP', quality=84, method=6, exact=True)
print('skyline.webp', os.path.getsize(os.path.join(OUT, 'skyline.webp')) // 1024, 'KB')
# (the master of every picture is this script: no PNG is kept)
sheet.save(os.path.join(OUT, 'signs.webp'), 'WEBP', quality=86, method=6, exact=True)
json.dump({k: [round(v, 5) for v in c] for k, c in cells.items()}, open(os.path.join(OUT, 'signs.json'), 'w'), indent=1)
print('signs.webp', os.path.getsize(os.path.join(OUT, 'signs.webp')) // 1024, 'KB', list(cells))
