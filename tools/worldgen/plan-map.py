#!/usr/bin/env python3
# The plan of the new world as a picture, for the owner to agree on BEFORE any of it is coded: 20 x 20 km, an island,
# the fallen MID on the peak in the middle of a crater, the start (the City of Hope) in the south-west corner, the
# player's way round the crater anticlockwise and in through one pass. Zones by level, the six dungeons, the roads
# (the game has cars), the rivers, the settlements, packs of creatures by tier. Nothing here is read by the game.
# What fills it: thick forests, side towns off the Tract, side quests, world bosses, races, ruins and landmarks; the
# script counts how far a driver on the Tract is from the nearest thing worth stopping for.
#   python3 tools/worldgen/plan-map.py <out folder>   ->  world-plan-v6.jpg
# Units: km, x east, y south (the picture's), angles in degrees, 0 = east, anticlockwise, north up.
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = sys.argv[1] if len(sys.argv) > 1 else '.'
S, PANEL = 2000, 800; KM = S / 20.0
CX = CY = 10.0

def noise(cells, seed):
    a = (np.random.RandomState(seed).rand(cells + 1, cells + 1) * 255).astype(np.uint8)
    return np.asarray(Image.fromarray(a).resize((S, S), Image.BICUBIC), dtype=np.float32) / 255 - 0.5
def fbm(seed, base=4, octaves=4):
    out = np.zeros((S, S), np.float32); amp, tot = 1.0, 0.0
    for o in range(octaves): out += amp * noise(base * 2 ** o, seed + o); tot += amp; amp *= 0.5
    return out / tot
def blur(a, r): return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), dtype=np.float32) / 255

yy, xx = np.mgrid[0:S, 0:S].astype(np.float32); X, Y = xx / KM, yy / KM
dx, dy = X - CX, Y - CY
n1, n2, n3, nf = fbm(1), fbm(11), fbm(21, 6, 4), fbm(31, 24, 3)
r0 = np.hypot(dx, dy); rr = r0 + n1 * 0.7
th0 = np.degrees(np.arctan2(-dy, dx)) % 360; th = (th0 + n2 * 24) % 360
arc = lambda a, b, t=th: ((t >= a) & (t < b)) if a < b else ((t >= a) | (t < b))

# the island: the sea all round (no unseen wall at the world's edge), wider in the west; Warsaw's corner is kept
WARSAW = (14.0, 14.0, 19.0, 19.0)
# the big river's last stretch to the east sea
BANK = [(17.05, 14.0), (17.5, 14.8), (17.85, 15.3), (18.2, 15.9), (18.75, 16.5), (19.0, 16.8)]
inW = lambda x, y: False
edge = np.minimum.reduce([X - 1.6, 19.5 - X, Y - 0.6, 19.4 - Y])
corner = (18.9 - (np.abs(dx) + np.abs(dy))) * 0.7; corner[(dx > 0) & (dy > 0)] = 99
edge = np.minimum(edge, corner) + n3 * 0.9
land = (edge > 0) | ((X > 13.8) & (X < 19.25) & (Y > 13.8) & (Y < 19.25))
isles = np.zeros((S, S), bool)  # islets off the west coast
for a, b, r in ((0.8, 16.2, 0.36), (0.9, 12.0, 0.22), (0.7, 6.0, 0.28), (0.9, 8.9, 0.18)): isles |= np.hypot(X - a, Y - b) + n3 * 0.25 < r
isles &= ~land; land |= isles

# the zones: id -> (number on the map, name, levels, tier, creatures, colour)
ZONES = {
    1: (1, 'Берег Надежды', '1–10', 'D', 'Волк, Синий и Красный огоньки, Спрут (у моря)', (150, 205, 112)),
    2: (2, 'Южные луга', '10–21', 'D', 'Орк, Скелет, Йети (в предгорьях)', (182, 210, 104)),
    3: (3, 'Рассветная бухта', '18–24', 'D', 'портовый город-хаб ранга C; вокруг старшие D', (196, 204, 132)),
    4: (4, 'Красные каньоны', '22–33', 'C', 'Саламандра, Хищник', (214, 150, 96)),
    5: (5, 'Лунный лес', '33–44', 'C', 'Единорог, Тёмный кошмар', (58, 122, 106)),
    6: (6, 'Янтарная степь', '45–52', 'B', 'Кентавр', (224, 190, 98)),
    7: (7, 'Топи наг', '52–59', 'B', 'Нага', (86, 132, 112)),
    9: (9, 'Хрустальная пустошь', '60–70', 'A', 'Джинн', (150, 190, 214)),
    10: (10, 'Пепельные поля', '70–80', 'A', 'Цербер', (128, 108, 132)),
    11: (11, 'Небесные руины', '80–89', 'A', 'Ангел', (196, 160, 214)),
    13: (12, 'Сердце разлома', '90–100', 'S', 'Дракон, Тиран смерти', (92, 54, 128)),
}
MOUNT, PASS, PEAK = 8, 12, 14
Z = np.zeros((S, S), np.uint8)
for a, b, i in [(200, 250, 1), (250, 303, 2), (303, 333, 3), (333, 20, 4), (20, 54, 5), (54, 112, 6), (112, 163, 7), (163, 200, MOUNT)]: Z[arc(a, b)] = i
ring = (rr >= 4.9) & (rr < 5.75); Z[ring] = MOUNT
# two spurs run out from the rim and part the lands (the Tract rounds their tips): its angle, how far out it ends
for a0, rend in ((26, 8.4), (112, 7.5)):
    da = np.abs((th0 - a0 + 180) % 360 - 180) * np.pi / 180 * r0
    Z[(r0 > 5.4) & (r0 < rend) & (da + n3 * 0.5 < 0.55 * (1 - (r0 - 5.6) / (rend - 5.6)) + 0.14)] = MOUNT
Z[ring & arc(136.5, 143.5, th0)] = PASS  # the one way in, in the north-west
inner = rr < 4.9
Z[inner & arc(140, 250)] = 9; Z[inner & arc(250, 350)] = 10; Z[inner & arc(350, 140)] = 11
rc = r0 + n1 * 0.3; Z[rc < 2.3] = 13; Z[rc < 0.9] = PEAK
Z[~land] = 0

LUT = np.zeros((16, 3), np.float32)
for i, z in ZONES.items(): LUT[i] = z[5]
LUT[MOUNT], LUT[PASS], LUT[PEAK], LUT[0] = (150, 146, 152), (190, 176, 150), (50, 30, 72), (66, 126, 178)
col = np.asarray(Image.fromarray(LUT[Z].astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), dtype=np.float32)
# the thick forests: the share of each land under trees, and the colour of its canopy
FOREST = {1: (0.30, (46, 124, 66)), 2: (0.24, (62, 132, 54)), 3: (0.12, (74, 134, 62)), 4: (0.07, (104, 104, 52)), 5: (0.74, (20, 80, 74)), 6: (0.10, (124, 128, 46)),
          7: (0.46, (34, 92, 80)), 10: (0.22, (70, 56, 82)), 11: (0.14, (122, 92, 164))}
fo = fbm(41, 10, 4); canopy = 0.8 + 0.4 * np.asarray(Image.fromarray((np.random.RandomState(9).rand(S // 7, S // 7) * 255).astype(np.uint8)).resize((S, S), Image.BICUBIC), dtype=np.float32) / 255
for i, (share, c) in FOREST.items():
    amt = (np.clip((fo - np.quantile(fo, 1 - share)) / 0.012, 0, 1) * (Z == i) * 0.9)[..., None]
    col = col * (1 - amt) + np.array(c, np.float32) * canopy[..., None] * amt
Hm = blur((Z == MOUNT).astype(np.float32), 14) * (1 + nf * 1.5)
# hills: how hilly each land is
HILLY = {1: 0.6, 2: 1.0, 3: 0.5, 4: 1.4, 5: 0.8, 6: 0.8, 7: 0.15, 9: 0.5, 10: 0.7, 11: 0.6}
HL = np.zeros((S, S), np.float32)
for i, v in HILLY.items(): HL[Z == i] = v / 1.4
hills = np.clip(fbm(51, 14, 3) + 0.02, 0, 1) * 3 * blur(HL, 10) * 1.4
H = Hm + hills + 1.6 * np.exp(-(r0 / 1.1) ** 2) + 0.15 * n3 - 0.25 * inner
gz, gx = np.gradient(H); shade = 1 + np.clip((gx + gz) * 14, -0.3, 0.3)
col *= (shade * (1 + nf * 0.14))[..., None]
snow = np.clip((Hm - 0.72) * 4, 0, 0.6)[..., None]; col = col * (1 - snow) + 245 * snow
col[land & (edge < 0.1) & ~isles] = (228, 216, 172)  # the beach
sea = ~land; depth = np.clip(-edge / 1.2, 0, 1)[..., None]
col = np.where(sea[..., None], np.array((104, 170, 206), np.float32) * (1 - depth) + np.array((52, 104, 160), np.float32) * depth, col)

img = Image.new('RGB', (S + PANEL, S), (26, 30, 36)); img.paste(Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)), (0, 0))
g = ImageDraw.Draw(img, 'RGBA')
P = lambda p: (p[0] * KM, p[1] * KM)
polar = lambda r, a: (CX + r * math.cos(math.radians(a)), CY - r * math.sin(math.radians(a)))
def chaikin(pts, n=3):
    for _ in range(n):
        q = [pts[0]]
        for a, b in zip(pts, pts[1:]): q += [(0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]), (0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1])]
        pts = q + [pts[-1]]
    return pts
def line(pts, w, fill, smooth=3): g.line([P(p) for p in chaikin(pts, smooth)], fill=fill, width=w, joint='curve')
def dashed(pts, w, fill, on=16, off=12):
    pts = [P(p) for p in chaikin(pts, 3)]; draw, rem, seg = True, on, [pts[0]]
    for a, b in zip(pts, pts[1:]):
        L, pos = math.dist(a, b), 0.0
        while L - pos > rem:
            t = (pos + rem) / L; q = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
            if draw: g.line(seg + [q], fill=fill, width=w)
            seg, pos, draw = [q], pos + rem, not draw; rem = on if draw else off
        rem -= L - pos; seg = seg + [b] if draw else [b]
    if draw and len(seg) > 1: g.line(seg, fill=fill, width=w)
def road(pts, kind):
    w, c = {'main': (10, (255, 214, 120)), 'old': (9, (255, 176, 120)), 'side': (5, (246, 240, 226))}[kind]
    line(pts, w + 5, (40, 34, 30, 220)); line(pts, w, c)
F = lambda sz, b=True: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), sz)
def text(x, y, lines, anchor='mm', px=False):
    # lines: [(words, size, bold, colour)], stacked from (x, y) down
    X0, Y0 = (x, y) if px else P((x, y))
    for t, sz, b, c in lines:
        for part in t.split('\n'):
            g.text((X0, Y0), part, font=F(sz, b), fill=c, anchor=anchor, stroke_width=max(2, sz // 8), stroke_fill=(20, 18, 24))
            Y0 += sz * 1.22

# Warsaw: the one real city (5 x 5 km from OpenStreetMap), a hub half-way
# (Warsaw is not on the island: it is a place behind a portal, as it is in the game now)

# the rivers: down from the crater's rim to the sea; inside the crater, down into the rift
WATER = (74, 140, 196)
RIVERS = [
    ([(6.6, 13.7), (5.6, 14.8), (4.6, 15.6), (3.7, 16.4), (2.7, 17.3), (1.4, 17.6)], 9),  # the Hope
    ([(8.0, 15.5), (8.2, 16.6), (7.8, 17.8), (8.1, 19.6)], 8),
    ([(15.9, 8.4), (16.3, 9.3), (16.1, 11.0), (16.5, 12.8)] + BANK + [(19.4, 17.0), (19.9, 17.15)], 15),  # the big river: the Vistula inside Warsaw
    ([(11.4, 4.5), (11.8, 3.2), (11.3, 2.0), (11.6, 0.4)], 8),
    ([(15.3, 5.4), (15.2, 4.2), (14.6, 3.0), (14.3, 1.9), (14.5, 0.4)], 8), ([(13.2, 15.4), (13.4, 16.4), (13.1, 17.6), (13.0, 18.5), (13.2, 19.7)], 7), ([(4.4, 12.3), (3.7, 13.0), (2.9, 13.5), (1.4, 13.7)], 6),
    ([(7.0, 5.0), (6.0, 4.3), (4.6, 3.9), (3.2, 3.3), (1.4, 3.1)], 9), ([(4.6, 3.9), (3.4, 4.7), (1.4, 5.1)], 7),
    ([(8.4, 14.7), (8.8, 13.2), (9.2, 12.1)], 6), ([(9.0, 5.2), (9.2, 6.6), (9.4, 7.8)], 6), ([(14.9, 11.6), (13.6, 11.2), (12.2, 10.7)], 6),
]
GORGE = [(16.3, 9.7), (16.1, 11.0), (16.5, 12.6)]  # the river's gorge through the canyons
line(GORGE, 36, (150, 80, 48)); line(GORGE, 24, (108, 52, 34))
for pts, w in RIVERS: line(pts, w + 3, (40, 80, 130, 200)); line(pts, w, WATER)
LAKES = [(15.9, 8.4, 0.42, 0.34, 'озеро Копей'), (15.3, 5.4, 0.48, 0.36, 'Лунное озеро'), (13.0, 18.5, 0.5, 0.32, 'Тихое озеро'),
         (2.3, 5.3, 0.3, 0.22, ''), (4.3, 5.0, 0.24, 0.18, ''), (5.0, 3.3, 0.2, 0.16, ''), (2.2, 7.3, 0.26, 0.2, '')]
for x, y, a, b, _ in LAKES: g.ellipse([*P((x - a, y - b)), *P((x + a, y + b))], fill=WATER, outline=(40, 80, 130), width=3)
SALT = (7.6, 1.5, 0.85, 0.36)  # a dry salt lake in the steppe: flat, for races
g.ellipse([*P((SALT[0] - SALT[2], SALT[1] - SALT[3])), *P((SALT[0] + SALT[2], SALT[1] + SALT[3]))], fill=(244, 240, 228), outline=(170, 160, 130), width=3)

# the roads: the Tract (her way round), the old ring road and radials of fallen MID, the tunnels through the rim
# (fallen in: short cuts to open later), side roads to the dungeons, villages and round each land
RING = [polar(4.2 + 0.12 * math.sin(math.radians(a * 3)), a) for a in range(0, 361, 4)]
TRACT = [(3.0, 17.0), (4.5, 17.6), (7.0, 17.9), (7.9, 17.9), (10.4, 17.9), (12.0, 17.6), (14.0, 16.6), (16.0, 16.4), (17.5, 16.15), (18.2, 15.9), (18.8, 15.3), (18.75, 14.2), (18.6, 12.5), (18.7, 10.4),
         (18.4, 7.5), (17.4, 5.2), (15.6, 3.2), (13.0, 2.0), (10.7, 1.9), (8.2, 2.2), (6.2, 3.0), (5.3, 4.3), (5.3, 5.6), polar(5.3, 140), polar(4.2, 140)]
TUNNELS = [([(10.4, 17.9), (10.2, 16.8), (10.05, 15.95)], 'Южный тоннель'), ([(18.7, 10.4), (17.3, 10.3), (15.95, 10.05)], 'Восточный тоннель'), ([(10.7, 1.9), (10.2, 3.1), (10.05, 4.05)], 'Северный тоннель')]
SIDE = [
    [(3.0, 17.0), (2.6, 15.4), (2.9, 13.6), (3.8, 12.5)],  # the coast road to the cliffs
    [(4.5, 17.6), (5.4, 16.6), (6.4, 16.5), (7.2, 17.0), (7.9, 17.9)],  # by the first dungeon
    [(7.0, 17.9), (8.2, 18.9), (11.0, 18.9), (12.0, 17.6)],
    [(18.4, 7.5), (16.9, 8.4)], [(17.4, 5.2), (18.4, 3.6), (17.3, 1.9), (15.0, 1.5), (13.0, 2.0)],
    [(8.2, 2.2), (8.6, 3.5)], [(16.0, 16.4), (16.6, 17.2), (17.2, 17.7)], [(16.0, 16.4), (15.4, 17.6), (15.6, 18.8)], [(6.2, 3.0), (4.2, 2.5), (2.7, 4.1), (3.0, 5.9), (5.3, 5.6)],
    [polar(4.2, 150), (7.0, 8.8)], [polar(4.2, 318), (12.6, 11.9)],
]
# the abandoned railway Hope - Warsaw - MID (a bridge of it has fallen), and dirt tracks: short cuts for cars
RAILS = [[(3.4, 16.5), (4.6, 15.9), (6.0, 15.75), (7.7, 16.0)], [(8.5, 16.15), (10.1, 16.25), (11.8, 16.05), (13.0, 15.9), (14.6, 15.9), (15.8, 16.25)],
         [(13.0, 15.9), (12.8, 15.2), polar(5.3, 300), polar(4.2, 300), polar(3.0, 300)]]
DIRT = [[(2.6, 15.4), (4.0, 15.1), (5.0, 15.9), (5.4, 16.6)], [(16.7, 4.4), (16.1, 5.0), (15.75, 5.3)], [(8.2, 2.2), (7.8, 1.8)], [(3.0, 5.9), (2.5, 6.9), (2.9, 7.9)],
        [polar(4.2, 205), polar(3.2, 212)], [polar(4.2, 75), polar(3.1, 68)], [(12.0, 17.6), (12.5, 18.2), (12.6, 18.5)]]
for pts in DIRT: dashed(pts, 7, (60, 44, 30), 9, 7); dashed(pts, 3, (206, 160, 104), 9, 7)
for pts in RAILS: line(pts, 8, (40, 36, 34)); dashed(pts, 4, (236, 232, 220), 9, 9)
for pts in SIDE: road(pts, 'side')
for pts, _ in TUNNELS: dashed(pts, 9, (40, 34, 30, 220)); dashed(pts, 5, (214, 214, 214))
for a in (270, 0, 90): road([polar(5.0, a), polar(4.2, a)], 'old')
road(RING, 'old'); road([polar(4.2, 35), polar(2.3, 35), (11.0, 9.5), (10.35, 9.95)], 'old'); road(TRACT, 'main')
for pts, name in TUNNELS:
    X0, Y0 = P(pts[-1]); g.pieslice([X0 - 16, Y0 - 16, X0 + 16, Y0 + 16], 180, 360, fill=(24, 20, 24), outline=(230, 230, 230), width=3)
    g.line([X0 - 9, Y0 - 12, X0 + 9, Y0 - 2], fill=(255, 90, 90), width=3); g.line([X0 + 9, Y0 - 12, X0 - 9, Y0 - 2], fill=(255, 90, 90), width=3)

# the rift round the peak, one bridge over it
RIFT = [polar(2.3 + 0.13 * math.sin(math.radians(a * 7)) + 0.08 * math.sin(math.radians(a * 13)), a) for a in range(0, 361, 5)]
g.line([P(p) for p in RIFT], fill=(26, 8, 44), width=16, joint='curve'); g.line([P(p) for p in RIFT], fill=(214, 96, 255), width=5, joint='curve')
road([polar(2.55, 35), polar(2.05, 35)], 'old')

# packs of creatures by tier (how thick the wild is; the real places are the generator's)
TIER = {'D': (236, 236, 236), 'C': (96, 214, 96), 'B': (74, 163, 255), 'A': (196, 108, 255), 'S': (255, 154, 46)}
PLACES = [  # (x, y, name, kind, where its name stands: dx, dy in km, anchor)
    (3.0, 17.0, 'ГОРОД НАДЕЖДЫ', 'start', 0, 0.42, 'ma'), (16.0, 16.4, 'ПОРТ РАССВЕТ', 'hub', 0, -0.3, 'md'), (7.9, 17.9, 'Тихий Брод', 'v', 0, 0.2, 'ma'), (18.7, 10.4, 'Красный Яр', 'v', 0, 0.2, 'ma'),
    (16.7, 4.4, 'Лунный хутор', 'v', 0, 0.2, 'ma'), (10.7, 1.9, 'Янтарная застава', 'v', 0, -0.2, 'md'), (5.3, 5.6, 'Последний приют', 'v', -0.2, 0.05, 'rm'),
    (2.9, 13.6, 'Рыбачий', 't', 0.2, 0, 'lm'), (9.6, 18.9, 'Дубрава', 't', 0, 0.2, 'ma'), (10.2, 16.85, 'Южные Врата', 't', -0.2, 0, 'rm'), (17.7, 7.9, 'Шахтёрский', 't', 0.2, 0, 'lm'),
    (18.4, 3.6, 'Лунная Пристань', 't', 0, 0.2, 'ma'), (15.0, 1.5, 'Кедровка', 't', 0, -0.2, 'md'), (2.7, 4.1, 'Камышино', 't', 0, 0.2, 'ma'), (*polar(4.2, 90), 'Осколок', 't', 0.2, -0.15, 'lm'),
    (*polar(4.2, 180), 'Лагерь «Запад»', 'c', 0.2, 0, 'lm'), (*polar(4.2, 270), 'Лагерь «Юг»', 'c', 0, 0.2, 'ma'), (*polar(4.2, 35), 'Последний костёр', 'c', 0.2, 0, 'lm'),
]
DUNGEONS = [(6.4, 16.5, 'Казематы крепости', '1–22'), (16.9, 8.4, 'Затопленные копи', '22–45'), (8.6, 3.5, 'Янтарный лабиринт', '45–60'),
            (7.0, 8.8, 'Хрустальные пещеры', '60–75'), (12.6, 11.9, 'Пепельные курганы', '75–90'), (10.0, 10.8, 'Трон тирана', '90–100')]
# what is worth stopping for, besides the towns and the dungeons: by each land, by rule (a side quest by a road, a
# world boss far from one, a race on one, ruins and landmarks anywhere)
def dense(pts):
    q, out = chaikin(pts, 3), []
    for a, b in zip(q, q[1:]):
        n = max(1, int(math.dist(a, b) / 0.08)); out += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
    return out + [q[-1]]
PAVED = [TRACT, RING] + SIDE + [t[0] for t in TUNNELS] + [[polar(5.0, a), polar(4.2, a)] for a in (270, 0, 90)] + [[polar(4.2, 35), polar(2.3, 35), (11.0, 9.5), (10.35, 9.95)]]
ALL_ROADS = PAVED + DIRT
ROADS = np.array(sum([dense(p) for p in ALL_ROADS], []))
toroad = lambda x, y: float(np.min(np.hypot(ROADS[:, 0] - x, ROADS[:, 1] - y)))
zone = lambda x, y: int(Z[min(S - 1, int(y * KM)), min(S - 1, int(x * KM))])
rp = np.random.RandomState(12)
POI = [(a, b, 'fall') for a, b in ((6.6, 13.7), (8.0, 15.5), (11.4, 4.5), (7.0, 5.0), (13.2, 15.4), (4.4, 12.3), (8.4, 14.7), (9.0, 5.2), (14.9, 11.6))]  # a waterfall where a river leaves the rim
near_rim = lambda x, y: Hm[min(S - 1, int(y * KM)), min(S - 1, int(x * KM))] > 0.06
def put(kind, z, n, ok, d=0.85, where=None):
    done = 0
    for _ in range(6000):
        if done == n: break
        x, y = ROADS[rp.randint(len(ROADS))] if kind == 'race' else (rp.rand() * 20, rp.rand() * 20)
        if zone(x, y) != z or inW(x, y) or not ok(toroad(x, y)) or (where and not where(x, y)): continue
        if any(math.hypot(x - p[0], y - p[1]) < d for p in POI) or any(math.hypot(x - p[0], y - p[1]) < 0.7 for p in PLACES + DUNGEONS): continue
        POI.append((float(x), float(y), kind)); done += 1
for z in ZONES:
    put('boss', z, 1, lambda r: r > (0.5 if z == 13 else 0.9))
    put('race', z, 0 if z in (3, 13) else 1 if z >= 9 else 2, lambda r: True)
    put('quest', z, 2 if z in (3, 13) else 3, lambda r: 0.12 < r < 0.8)
    put('mark', z, 2 if z in (3, 13) else 3, lambda r: r > 0.25)
# half an apocalypse: the nearer to MID, the fewer people and the more left behind. The rift's oddities are only inside
# the crater: nothing of it is seen outside the rim before the pass (level 60) but the glow over the mountains
EXTRA = {'farm': {1: 4, 2: 4, 3: 2, 4: 1, 5: 1}, 'ghost': {2: 1, 4: 2, 5: 2, 6: 3, 7: 3, 9: 2, 10: 2, 11: 3}, 'odd': {9: 3, 10: 3, 11: 4, 13: 3}, 'spring': {2: 1, 5: 1, 7: 1}}
for kind, per in EXTRA.items():
    for z, n in per.items(): put(kind, z, n, (lambda r: 0.15 < r < 1.0) if kind == 'farm' else (lambda r: r > 0.1), 0.7, near_rim if kind == 'spring' else None)
# wrecked cars left on the paved roads: km between two of them, by the land
WRECK = {1: 4.0, 2: 3.5, 3: 2.5, 4: 2.0, 5: 1.8, 6: 1.3, 7: 1.1, MOUNT: 1.0, PASS: 0.6, 9: 0.55, 10: 0.5, 11: 0.45, 13: 0.3, PEAK: 0.3}
rw = np.random.RandomState(3); wrecks = []
for pts in PAVED:
    q = dense(pts); run, want = 0.0, 1.0
    for a, b in zip(q, q[1:]):
        run += math.dist(a, b); z = zone(*b)
        if z in WRECK and not inW(*b) and run > want: wrecks.append(b); run, want = 0.0, WRECK[z] * (0.6 + 0.8 * rw.rand())
rs = np.random.RandomState(5); dots = []
for _ in range(9000):
    x, y = rs.rand() * 20, rs.rand() * 20; z = int(Z[int(y * KM), int(x * KM)])
    if z not in ZONES or inW(x, y): continue
    if any(math.hypot(x - p[0], y - p[1]) < (1.3 if p[3] == 'start' else 0.6) for p in PLACES) or any(math.hypot(x - d[0], y - d[1]) < 0.5 for d in DUNGEONS): continue
    if any(math.hypot(x - a, y - b) < 0.78 for a, b, _ in dots) or any(math.hypot(x - p[0], y - p[1]) < 0.45 for p in POI): continue
    dots.append((x, y, ZONES[z][3]))
for x, y, t in dots:
    X0, Y0 = P((x, y)); g.ellipse([X0 - 6, Y0 - 6, X0 + 6, Y0 + 6], fill=TIER[t], outline=(20, 20, 20), width=2)

ICON = {'quest': ((255, 214, 64), '!', (30, 24, 10)), 'boss': ((214, 48, 48), '☠', (255, 255, 255)), 'race': ((60, 120, 230), '⚑', (255, 255, 255)), 'mark': ((250, 250, 250), '★', (150, 100, 30)),
        'farm': ((176, 224, 120), '✿', (40, 90, 30)), 'ghost': ((128, 128, 132), '⌂', (255, 255, 255)), 'odd': ((170, 90, 255), '✦', (255, 255, 255)),
        'fall': ((130, 205, 255), '≋', (20, 60, 120)), 'spring': ((130, 205, 255), '♨', (20, 60, 120))}
def icon(X0, Y0, kind, r=14):
    c, ch, tc = ICON[kind]; g.ellipse([X0 - r, Y0 - r, X0 + r, Y0 + r], fill=c, outline=(16, 16, 16), width=3); g.text((X0, Y0), ch, font=F(int(r * 1.35)), fill=tc, anchor='mm')
def wreck(X0, Y0): g.rectangle([X0 - 6, Y0 - 4, X0 + 6, Y0 + 4], fill=(156, 76, 40), outline=(20, 14, 10), width=2)
for q in wrecks: wreck(*P(q))
for x, y, k in POI: icon(*P((x, y)), k)
X0, Y0 = P(polar(3.0, 300)); g.rectangle([X0 - 11, Y0 - 11, X0 + 11, Y0 + 11], fill=(40, 36, 34), outline=(236, 232, 220), width=4)  # the railway's end: MID's station

# МИД on the peak: seen from everywhere
for r, a in ((1.5, 26), (1.1, 34), (0.7, 46)): g.ellipse([*P((CX - r, CY - r)), *P((CX + r, CY + r))], fill=(255, 220, 255, a))
g.polygon([P((10.0, 9.6)), P((10.45, 10.35)), P((9.55, 10.35))], fill=(44, 26, 66), outline=(255, 240, 255), width=4)
text(10.0, 9.22, [('МИД', 54, True, (255, 236, 255))])
text(10.0, 8.12, [('12 Сердце разлома', 26, True, (255, 255, 255)), ('ур. 90–100 · ранг S', 21, True, TIER['S']), ('Дракон, Тиран смерти', 19, False, (255, 255, 255))])

for x, y, name, kind, ox, oy, an in PLACES:
    X0, Y0 = P((x, y)); r = 20 if kind == 'start' else 16 if kind == 'hub' else 11
    if kind == 'c': g.polygon([(X0, Y0 - 14), (X0 + 13, Y0 + 10), (X0 - 13, Y0 + 10)], fill=(90, 170, 255), outline=(10, 10, 10), width=3)
    elif kind == 't': g.rectangle([X0 - 12, Y0 - 12, X0 + 12, Y0 + 12], fill=(255, 150, 70), outline=(10, 10, 10), width=4)
    else: g.ellipse([X0 - r, Y0 - r, X0 + r, Y0 + r], fill=(255, 226, 96) if kind == 'v' else (255, 255, 255), outline=(10, 10, 10), width=4)
    text(x + ox, y + oy, [(name, 30 if kind == 'start' else 26 if kind == 'hub' else 21, True, (255, 214, 170) if kind == 't' else (255, 255, 255))] + ([('старт · штаб Defenders', 21, True, (255, 236, 150))] if kind == 'start' else []), an)
for i, (x, y, name, lv) in enumerate(DUNGEONS):
    X0, Y0 = P((x, y)); g.polygon([(X0, Y0 - 24), (X0 + 24, Y0), (X0, Y0 + 24), (X0 - 24, Y0)], fill=(150, 60, 220), outline=(255, 255, 255), width=4)
    g.text((X0, Y0), str(i + 1), font=F(26), fill=(255, 255, 255), anchor='mm')
    text(x, y + 0.3, [(name, 21, True, (240, 214, 255)), ('ур. ' + lv, 20, True, (240, 214, 255))], 'ma')
for pts, name in TUNNELS:
    left = name.startswith('Южный')  # (the south one's words stand left of it: the meadows' name is on its right)
    text(pts[-1][0] + (-0.25 if left else 0.25), pts[-1][1] - 0.12, [(name, 18, False, (235, 235, 235)), ('(завален)', 18, False, (235, 235, 235))], 'ra' if left else 'la')

for x, y, a, b, name in LAKES:
    if name: text(x, y - b - 0.06 if 'Копей' in name else y + b + 0.06, [(name, 18, False, (214, 238, 255))], 'md' if 'Копей' in name else 'ma')
text(16.3, 11.0, [('ущелье', 18, False, (255, 226, 200))])

# the zones' names
LABELS = {1: (3.6, 14.1), 2: (11.8, 16.6), 4: (17.45, 11.6), 5: (17.5, 2.5), 6: (12.9, 3.3), 7: (3.4, 6.0), 9: (7.0, 11.2), 10: (9.6, 13.2), 11: (10.9, 6.6)}
for i, (x, y) in LABELS.items():
    n, name, lv, tier, mons, _ = ZONES[i]; narrow = i in (4, 9)
    text(x, y, [(('%d %s' % (n, name)).replace(' ', '\n', 2).replace('\n', ' ', 1) if narrow else '%d %s' % (n, name), 30, True, (255, 255, 255)),
                ('ур. %s · ранг %s' % (lv, tier), 23, True, TIER[tier]), (mons.replace(', ', ',\n') if narrow else mons.split(' (')[0], 21, False, (255, 255, 255))])
X0, Y0 = P((17.2, 17.7)); g.polygon([(X0, Y0 - 26), (X0 + 26, Y0), (X0, Y0 + 26), (X0 - 26, Y0)], fill=(220, 70, 110), outline=(255, 255, 255), width=4); g.text((X0, Y0), 'В', font=F(26), fill=(255, 255, 255), anchor='mm')
text(17.2, 18.02, [('Портал в Варшаву', 21, True, (255, 214, 226)), ('ур. 22–45 · фарм, можно на машине', 19, False, (255, 214, 226))], 'ma')
text(14.3, 17.5, [('3 Рассветная бухта', 28, True, (255, 255, 255)), ('ур. 18–24 · хаб ранга C', 22, True, TIER['D'])])
text(18.2, 15.62, [('мост', 20, True, (255, 236, 150))])
text(SALT[0], SALT[1], [('Солончак', 18, False, (90, 80, 60))])
text(polar(3.0, 300)[0] - 0.2, polar(3.0, 300)[1], [('Вокзал МИДа', 18, False, (236, 232, 220))], 'rm')
text(8.1, 16.32, [('ж/д мост рухнул', 16, False, (236, 232, 220))], 'ma')
text(3.2, 9.9, [('Западные утёсы', 24, True, (240, 240, 240)), ('горы обрываются в море,', 19, False, (240, 240, 240)), ('прохода нет', 19, False, (240, 240, 240))])
text(4.4, 7.75, [('8 Перевал', 24, True, (255, 236, 150)), ('единственный вход', 19, False, (255, 255, 255))])
text(*polar(1.75, 35), [('мост', 18, False, (255, 255, 255))], 'lm')

# a 5 km grid
for v in (5, 10, 15):
    g.line([P((v, 0)), P((v, 20))], fill=(255, 255, 255, 40), width=1); g.line([P((0, v)), P((20, v))], fill=(255, 255, 255, 40), width=1)
    g.text((v * KM + 6, 6), '%d км' % v, font=F(18, False), fill=(255, 255, 255, 190)); g.text((6, v * KM + 4), '%d км' % v, font=F(18, False), fill=(255, 255, 255, 190))
g.text((S - 20, 30), 'С ↑', font=F(34), fill=(255, 255, 255), anchor='ra', stroke_width=4, stroke_fill=(20, 18, 24))

# the legend
x, y = S + 34, 30; W = (238, 238, 238); M = (176, 182, 190)
def row(t, sz=22, b=False, c=W, gap=1.34):
    global y
    g.text((x, y), t, font=F(sz, b), fill=c); y += sz * gap
row('Мир GtaMidFable: план v6', 38, True); row('Черновик для согласования. 20 × 20 км, остров, север сверху.', 20, False, M)
row('Путь: от Города Надежды против часовой стрелки вокруг', 20, False, M); row('кратера, через перевал внутрь и по кольцу к МИДу.', 20, False, M)
row('Полуапокалипсис: чем ближе к МИДу, тем меньше людей', 20, False, (255, 200, 150)); row('и больше руин, брошенных машин и странностей разлома.', 20, False, (255, 200, 150), 1.7)
row('Земли по порядку пути', 27, True, W, 1.5)
for i in (1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 13):
    n, name, lv, tier, mons, c = ZONES[i]
    g.rectangle([x, y + 3, x + 30, y + 33], fill=c, outline=W, width=2)
    g.text((x + 44, y), '%d  %s' % (n, name), font=F(23), fill=W); g.text((x + PANEL - 70, y), 'ур. ' + lv, font=F(22), fill=TIER[tier], anchor='ra')
    y += 30; g.text((x + 44, y), mons, font=F(19, False), fill=M); y += 34
    if i == 7: g.text((x + 44, y), '8  Перевал: единственный вход в кратер', font=F(23), fill=(255, 236, 150)); y += 44
y += 6; row('Шесть подземелий: вход в самой земле', 27, True, W, 1.5)
for i, (_, _, name, lv) in enumerate(DUNGEONS):
    g.polygon([(x + 15, y), (x + 30, y + 15), (x + 15, y + 30), (x, y + 15)], fill=(150, 60, 220), outline=W, width=2); g.text((x + 15, y + 15), str(i + 1), font=F(18), fill=W, anchor='mm')
    g.text((x + 44, y), name, font=F(22, False), fill=W); g.text((x + PANEL - 70, y), 'ур. ' + lv, font=F(22), fill=(240, 214, 255), anchor='ra'); y += 35
g.polygon([(x + 15, y), (x + 30, y + 15), (x + 15, y + 30), (x, y + 15)], fill=(220, 70, 110), outline=W, width=2); g.text((x + 15, y + 15), 'В', font=F(18), fill=W, anchor='mm')
g.text((x + 44, y), 'Портал в Варшаву (город за разломом)', font=F(22, False), fill=W); g.text((x + PANEL - 70, y), 'ур. 22–45', font=F(22), fill=(255, 214, 226), anchor='ra'); y += 35
y += 8; row('Знаки', 27, True, W, 1.5)
def sign(draw, words):
    global y
    draw(x, y + 14); g.text((x + 78, y), words, font=F(20, False), fill=W); y += 32
def roadsign(c, w, dash=False):
    def d(x0, y0):
        for k in range(0, 60, 22 if dash else 60): g.line([x0 + k, y0, x0 + min(60, k + (13 if dash else 60)), y0], fill=(40, 34, 30), width=w + 5); g.line([x0 + k, y0, x0 + min(60, k + (13 if dash else 60)), y0], fill=c, width=w)
    return d
def tiers(a, b):
    for k, t in enumerate('DCBAS'): g.ellipse([a + k * 12, b - 6, a + k * 12 + 12, b + 6], fill=TIER[t], outline=(20, 20, 20), width=2)
def railsign(a, b): g.line([a, b, a + 60, b], fill=(40, 36, 34), width=8); [g.line([a + k, b, a + k + 9, b], fill=(236, 232, 220), width=4) for k in range(3, 60, 18)]
n_of = lambda *k: sum(q[2] in k for q in POI)
SIGNS = [
    (roadsign((255, 214, 120), 10), 'Тракт: путь игрока'), (roadsign((255, 176, 120), 9), 'Старые дороги МИДа'),
    (roadsign((246, 240, 226), 5), 'Боковые дороги'), (roadsign((206, 160, 104), 4, True), 'Грунтовка, брод'),
    (roadsign((214, 214, 214), 5, True), 'Тоннель (завален)'), (railsign, 'Заброшенная ж/д'),
    (lambda a, b: g.line([a, b, a + 60, b], fill=WATER, width=9), 'Река, озеро'), (lambda a, b: g.rectangle([a, b - 11, a + 60, b + 11], fill=(20, 80, 74), outline=W, width=2), 'Густой лес'),
    (lambda a, b: g.rectangle([a, b - 11, a + 60, b + 11], fill=(150, 146, 152), outline=W, width=2), 'Горы, отроги, холмы'),
    (lambda a, b: g.ellipse([a + 19, b - 11, a + 41, b + 11], fill=(255, 226, 96), outline=(10, 10, 10), width=3), 'Деревня: безопасно'),
    (lambda a, b: g.rectangle([a + 19, b - 11, a + 41, b + 11], fill=(255, 150, 70), outline=(10, 10, 10), width=3), 'Городок: квесты, торговля'),
    (lambda a, b: g.polygon([(a + 30, b - 13), (a + 43, b + 11), (a + 17, b + 11)], fill=(90, 170, 255), outline=(10, 10, 10), width=3), 'Лагерь Defenders'),
    (lambda a, b: icon(a + 30, b, 'ghost', 13), 'Покинутый посёлок: %d' % n_of('ghost')), (lambda a, b: icon(a + 30, b, 'farm', 13), 'Поля и ветряки: %d' % n_of('farm')),
    (lambda a, b: icon(a + 30, b, 'quest', 13), 'Сайд-квест: %d' % n_of('quest')), (lambda a, b: icon(a + 30, b, 'boss', 13), 'Мировой босс: %d' % n_of('boss')),
    (lambda a, b: icon(a + 30, b, 'race', 13), 'Гонка, трюк, трамплин: %d' % n_of('race')), (lambda a, b: icon(a + 30, b, 'mark', 13), 'Руины, ориентир: %d' % n_of('mark')),
    (lambda a, b: icon(a + 30, b, 'fall', 13), 'Водопад, источник: %d' % n_of('fall', 'spring')), (lambda a, b: icon(a + 30, b, 'odd', 13), 'Странность разлома: %d' % n_of('odd')),
    (lambda a, b: wreck(a + 30, b), 'Брошенные машины: %d' % len(wrecks)), (tiers, 'Стаи по рангам D, C, B, A, S'),
]
for k, (draw, words) in enumerate(SIGNS):
    a, b = x + (k % 2) * 385, y + (k // 2) * 33
    draw(a, b + 13); g.text((a + 72, b), words, font=F(19, False), fill=W)
y += (len(SIGNS) + 1) // 2 * 33
y += 8; g.rectangle([x, y, x + 5 * KM, y + 12], fill=W); g.text((x + 5 * KM + 14, y - 8), '5 км', font=F(22), fill=W)
y += 34; row('Суперкар (266 км/ч) проезжает 5 км примерно за 70 секунд.', 19, False, M)

img.save(OUT + '/world-plan-v6.jpg', quality=90)

# the count: how far a driver is from the nearest thing worth stopping for
length = lambda pts: sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))
things = np.array([(p[0], p[1]) for p in PLACES] + [(d[0], d[1]) for d in DUNGEONS] + [(p[0], p[1]) for p in POI])
near = lambda pts: np.array([np.min(np.hypot(things[:, 0] - a, things[:, 1] - b)) for a, b in pts])
T = dense(TRACT); dT = near(T); dA = near(ROADS)
gap = run = 0.0
for (a, b), d in zip(zip(T, T[1:]), dT):
    run = run + math.dist(a, b) if d > 1.0 else 0.0; gap = max(gap, run)
print('wrecks', len(wrecks), 'rail km %.1f' % sum(math.dist(a, b) for r in RAILS for a, b in zip(r, r[1:])))
print('packs', len(dots), '| places', len(PLACES), 'dungeons', len(DUNGEONS), 'poi', len(POI), {k: sum(p[2] == k for p in POI) for k in ICON})
print('roads km: tract %.1f, all %.1f' % (length(T), sum(length(dense(p)) for p in ALL_ROADS)))
print('tract: median %.2f km to the nearest thing, %.0f%% of it within 1 km, the longest stretch with nothing within 1 km: %.1f km' % (np.median(dT), 100 * np.mean(dT < 1.0), gap))
print('all roads: median %.2f km, %.0f%% within 1 km' % (np.median(dA), 100 * np.mean(dA < 1.0)))
print('forest share of the land: %.0f%%' % (100 * sum(sh * np.sum(Z == i) for i, (sh, _) in FOREST.items()) / np.sum(Z > 0)))
