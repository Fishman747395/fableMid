#!/usr/bin/env python3
# The island's plan v7, for the owner to agree on BEFORE the generator is changed: МИД at the top in the middle,
# a half-ring of mountains round it with the sea behind and one pass in its south; the lands in bands by level from
# the start (Город Надежды, south-west, as before) up to МИД; one big lake and one sea bay instead of the rivers.
# Nothing here is read by the game.   python3 tools/worldgen/plan-v7.py <out folder>  ->  world-plan-v7.jpg
# Units: km, x east, y south (the picture's), north up.
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = sys.argv[1] if len(sys.argv) > 1 else '.'
S, PANEL = 1600, 640
KM = S / 20.0
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
f = lambda s, b=False: ImageFont.truetype(BOLD if b else FONT, s)

MID = (10.0, 3.0)  # km: МИД's spire
RING = (4.6, 5.6)  # km from МИД: the half-ring of mountains (inside: the crater)
PASS = (10.0, 8.1, 0.45)  # its pass: x, y, half its width
HEART = 1.9  # km: the land round МИД's peak
LAKE = (7.6, 11.0, 1.5, 1.05)  # the big lake: x, y, half-axes
BAY = (16.4, 14.2, 3.4, 0.95, -18)  # the sea bay (Рассветная бухта): x, y, half-axes, turn (degrees)

def noise(cells, seed):
    a = (np.random.RandomState(seed).rand(cells + 1, cells + 1) * 255).astype(np.uint8)
    return np.asarray(Image.fromarray(a).resize((S, S), Image.BICUBIC), dtype=np.float32) / 255 - 0.5
def fbm(seed, base=4, octaves=4):
    out, amp, tot = np.zeros((S, S), np.float32), 1.0, 0.0
    for o in range(octaves):
        out += amp * noise(base * 2 ** o, seed + o); tot += amp; amp *= 0.5
    return out / tot

yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
X, Y = xx / KM, yy / KM
n1, n2, n3 = fbm(1), fbm(11), fbm(21, 6, 4)
Xw, Yw = X + n2 * 0.9, Y + n1 * 0.9  # (borders wander)
r = np.hypot(X - MID[0], Y - MID[1]) + n1 * 0.5

# the island: sea all round, the north shore just behind МИД, the bay biting in from the east
land = np.minimum.reduce([X - 1.2, 19.4 - X, Y - 0.7, 19.4 - Y]) + n3 * 0.8 > 0
c, s_ = math.cos(math.radians(BAY[4])), math.sin(math.radians(BAY[4]))
bx, by = (X - BAY[0]) * c + (Y - BAY[1]) * s_, -(X - BAY[0]) * s_ + (Y - BAY[1]) * c
bay = (bx / BAY[2]) ** 2 + (by / BAY[3]) ** 2 + n3 * 0.5 < 1
lake = ((X - LAKE[0]) / LAKE[2]) ** 2 + ((Y - LAKE[1]) / LAKE[3]) ** 2 + n3 * 0.4 < 1
land &= ~bay
inside = r < RING[0]
ring = (r >= RING[0]) & (r < RING[1]) & ~((np.abs(X - PASS[0]) < PASS[2]) & (Y > MID[1] + 3))

ZONES = [  # key, name, levels, colour
    ('hope', 'Берег Надежды', '1–10', (138, 196, 96)), ('meadows', 'Южные луга', '10–21', (186, 210, 104)),
    ('bay', 'Рассветная бухта', '18–24', (214, 205, 150)), ('canyons', 'Красные каньоны', '22–33', (200, 112, 72)),
    ('moon', 'Лунный лес', '33–44', (64, 112, 120)), ('steppe', 'Янтарная степь', '45–52', (222, 182, 92)),
    ('swamps', 'Топи наг', '52–59', (92, 120, 78)), ('crystal', 'Хрустальная пустошь', '60–70', (196, 178, 222)),
    ('ash', 'Пепельные поля', '70–80', (128, 124, 120)), ('sky', 'Небесные руины', '80–89', (232, 222, 196)),
    ('heart', 'Сердце разлома', '90–100', (70, 40, 46)),
]
K = {z[0]: i for i, z in enumerate(ZONES)}
zone = np.full((S, S), -1, np.int32)
outside = ~inside
zone[outside & (Yw > 13.2) & (Xw < 7.3)] = K['hope']
zone[outside & (Yw > 13.2) & (Xw >= 7.3) & (Xw < 12.8)] = K['meadows']
zone[outside & (Yw > 12.6) & (Xw >= 12.8)] = K['bay']
zone[outside & (Yw <= 13.2) & (Xw < 5.6)] = K['moon']
zone[outside & (Yw <= 13.2) & (Xw >= 5.6) & (Xw < 12.8)] = K['steppe']
zone[outside & (Yw <= 12.6) & (Xw >= 12.8)] = K['canyons']
zone[outside & (np.hypot(Xw - PASS[0], Yw - PASS[1]) < 2.7) & (Yw <= 13.2)] = K['swamps']
zone[inside & (Xw < MID[0])] = K['crystal']
zone[inside & (Xw >= MID[0])] = K['ash']
zone[inside & (Yw < 1.9)] = K['sky']
zone[r < HEART] = K['heart']

img = np.zeros((S, S, 3), np.uint8)
img[:] = (52, 104, 150)  # the sea
for i, z in enumerate(ZONES):
    img[(zone == i) & land] = z[3]
img[ring & land] = (120, 112, 104)
img[lake & land] = (70, 132, 182)
shade = (1 + n3 * 0.25)[..., None]
img = np.clip(img * shade, 0, 255).astype(np.uint8)
im = Image.new('RGB', (S + PANEL, S), (24, 28, 34))
im.paste(Image.fromarray(img), (0, 0))
d = ImageDraw.Draw(im)
P = lambda x, y: (x * KM, y * KM)

# the main road (the Tract): from the start through the lands in the order of their levels to the pass and МИД
TRACT = [(3.0, 17.0), (5.5, 17.6), (7.9, 17.9), (10.2, 16.9), (13.0, 17.2), (15.8, 16.6), (16.8, 15.6), (15.0, 13.2),
         (15.2, 11.6), (14.2, 10.2), (12.2, 11.0), (10.6, 12.6), (8.6, 13.2), (6.0, 12.6), (4.6, 11.0), (5.4, 9.6),
         (7.2, 9.6), (9.6, 9.6), (10.0, 8.1), (9.0, 6.6), (7.0, 5.4), (8.2, 3.9), (10.0, 3.0), (11.8, 3.9), (13.0, 5.4)]
d.line([P(*p) for p in TRACT], fill=(255, 226, 140), width=7, joint='curve')
d.line([P(*p) for p in TRACT], fill=(90, 70, 40), width=2, joint='curve')

def mark(x, y, text, col=(255, 255, 255), r=7, size=20, bold=False, dy=-30):
    d.ellipse([x * KM - r, y * KM - r, x * KM + r, y * KM + r], fill=col, outline=(0, 0, 0), width=2)
    w = d.textlength(text, font=f(size, bold))
    tx, ty = x * KM - w / 2, y * KM + dy
    d.text((tx, ty), text, font=f(size, bold), fill=(255, 255, 255), stroke_width=3, stroke_fill=(0, 0, 0))

mark(*MID, 'МИД · Бейн', (255, 70, 60), 13, 30, True, -48)
mark(PASS[0], PASS[1], 'Перевал', (240, 240, 240), 8, 20, True, 14)
for x, y, name in [(3.0, 17.0, 'Город Надежды (старт)'), (7.9, 17.9, 'Тихий Брод'), (10.2, 16.9, 'Южные Врата'),
                   (9.6, 18.9, 'Дубрава'), (2.6, 14.2, 'Рыбачий'), (16.0, 16.4, 'Порт Рассвет'), (16.6, 11.0, 'Красный Яр'),
                   (3.4, 10.4, 'Лунный хутор'), (11.4, 11.6, 'Янтарная застава'), (9.0, 9.0, 'Последний приют'),
                   (7.0, 4.8, 'Лагерь «Запад»'), (13.0, 4.8, 'Лагерь «Восток»')]:
    mark(x, y, name, (255, 236, 160))
for x, y, name in [(6.2, 16.0, 'Бобруйск'), (17.4, 12.2, 'Минск'), (2.6, 9.2, 'Варшава'), (12.8, 9.4, 'Москва'),
                   (5.6, 6.0, 'Киев'), (14.2, 6.0, 'Трон')]:
    mark(x, y, '⌂ ' + name, (190, 120, 255), 6, 16, False, 10)
mark(17.4, 17.6, 'Портал в Варшаву', (120, 220, 255), 6, 16, False, 10)
d.text(P(6.4, 10.75), 'Озеро', font=f(24, True), fill=(225, 240, 255), stroke_width=3, stroke_fill=(20, 50, 80))
d.text(P(16.2, 13.9), 'Залив', font=f(24, True), fill=(225, 240, 255), stroke_width=3, stroke_fill=(20, 50, 80))
d.text(P(4.0, 6.6), 'горы', font=f(22, True), fill=(235, 230, 220), stroke_width=3, stroke_fill=(0, 0, 0))
d.text(P(15.0, 6.6), 'горы', font=f(22, True), fill=(235, 230, 220), stroke_width=3, stroke_fill=(0, 0, 0))
d.text(P(9.3, 0.15), 'море', font=f(22, True), fill=(225, 240, 255), stroke_width=3, stroke_fill=(20, 50, 80))
for k in range(0, 21, 5):  # km marks
    d.line([P(k, 19.7), P(k, 19.95)], fill=(255, 255, 255), width=2)

x0, y = S + 30, 30
d.text((x0, y), 'План острова v7', font=f(34, True), fill=(255, 255, 255)); y += 56
for line in ['МИД вверху посередине, за полукольцом гор', 'с одним перевалом; позади МИДа — море.',
             'Земли полосами по уровням: снизу вверх', 'от Города Надежды к МИДу.', 'Вместо сети рек — одно большое озеро',
             'и морской залив (Рассветная бухта).', 'Жёлтая линия — Тракт, главная дорога:', 'по землям в порядке уровней.']:
    d.text((x0, y), line, font=f(20), fill=(220, 225, 232)); y += 28
y += 20
for key, name, lv, col in ZONES:
    d.rectangle([x0, y + 3, x0 + 30, y + 27], fill=col, outline=(0, 0, 0))
    d.text((x0 + 44, y), f'{name}', font=f(22, True), fill=(255, 255, 255))
    d.text((x0 + 420, y), f'ур. {lv}', font=f(22), fill=(255, 226, 140))
    y += 36
y += 16
for col, text in [((255, 236, 160), 'посёлки, города, лагеря'), ((190, 120, 255), 'двери шести подземелий'), ((120, 220, 255), 'портал в Варшаву'), ((120, 112, 104), 'горы')]:
    d.rectangle([x0, y + 4, x0 + 30, y + 26], fill=col, outline=(0, 0, 0))
    d.text((x0 + 44, y), text, font=f(20), fill=(220, 225, 232)); y += 34
d.text((x0, S - 40), 'Остров 20 × 20 км; деления внизу — 5 км.', font=f(18), fill=(160, 170, 180))
im.save(f'{OUT}/world-plan-v7.jpg', quality=88)
print('written', f'{OUT}/world-plan-v7.jpg')
