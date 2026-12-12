# The infrastructure's signs, painted here (no picture of anybody's): one sheet, assets/tex/infra/signs.webp, and
# where each sign lies in it, signs.json {name: [u0, v0, u1, v1]} (v from the top, as glTF counts).
#   python3 tools/infra/signs.py
# A sign: a worn metal board of its colour, its letters, rust eaten in from the edges and in blotches, bolts.
# The words are the owner's paintings' (tools/gpt/raw/infra-*.png): English, as the abandoned town's signs are.
import os, json, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); OUT = os.path.join(ROOT, 'assets/tex/infra')
FONT = '/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf'
RED, CREAM, GREEN, BLUE, DARK, YEL = (150, 52, 36), (224, 210, 176), (52, 96, 70), (44, 78, 120), (46, 44, 42), (212, 160, 40)
# name: [px wide, px high, board, ink, lines, frame?]
SIGNS = {
    'hope': [1000, 480, RED, CREAM, ['HOPE CITY ↑']], 'gas': [640, 196, RED, CREAM, ['GAS']], 'truck-stop': [384, 200, CREAM, RED, ['TRUCK', 'STOP →']],
    'checkpoint': [512, 248, CREAM, DARK, ['CHECKPOINT'], 'hazard'], 'motel': [512, 228, BLUE, CREAM, ['MOTEL']], 'vacancy': [384, 128, DARK, YEL, ['VACANCY']],
    'bus': [200, 200, BLUE, CREAM, ['BUS']], 'gas-ahead': [1000, 480, CREAM, RED, ['GAS · FOOD', 'TRUCK STOP']], 'mid': [1000, 480, DARK, CREAM, ['ALL ROADS', 'LEAD TO MID']],
    'motel-ahead': [1000, 480, BLUE, CREAM, ['MOTEL', 'BEDS · HOT WATER']], 'garage': [640, 196, YEL, DARK, ['GARAGE']], 'for-sale': [384, 200, CREAM, RED, ['CARS', 'FOR SALE']],
    'scrap': [640, 196, DARK, YEL, ['SCRAP YARD']], 'market': [640, 196, GREEN, CREAM, ['MARKET']], 'water': [512, 196, CREAM, BLUE, ['PUMPING', 'STATION']], 'farm': [512, 196, GREEN, CREAM, ['HOPE FARMS']],
}
def board(name, w, h, col, ink, lines, frame=None):
    rnd = random.Random(sum(map(ord, name)))
    im = Image.new('RGB', (w, h), col); d = ImageDraw.Draw(im)
    if frame == 'hazard':
        for x in range(-h, w, 56): d.polygon([(x, h), (x + 28, h), (x + 28 + h * 0.22, h * 0.78), (x + h * 0.22, h * 0.78)], fill=(206, 160, 44))
        d.rectangle([0, h * 0.78, w, h * 0.8], fill=DARK); top = h * 0.78
    else: top = h
    d.rectangle([6, 6, w - 7, h - 7], outline=tuple(int(c * 0.6 + i * 0.4) for c, i in zip(col, ink)), width=5)
    size = int(min(top * 0.8 / len(lines), 400))
    while True:
        f = ImageFont.truetype(FONT, size)
        if max(d.textlength(t, font=f) for t in lines) < w * 0.84 or size < 12: break
        size -= 4
    y = (top - size * 1.12 * len(lines)) / 2
    arrows = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', size)  # (the lettering's font has no arrows)
    for t in lines:
        x = (w - d.textlength(t, font=f)) / 2
        for ch in t:
            g = arrows if ch in '↑→' else f; d.text((x, y - size * (0.02 if g is arrows else 0.12)), ch, font=g, fill=ink); x += d.textlength(ch, font=f if g is f else arrows) if g is arrows else d.textlength(ch, font=f)
        y += size * 1.12
    # rust: blotches, more by the edges; streaks down from them
    rust = Image.new('L', (w, h), 0); rd = ImageDraw.Draw(rust)
    for _ in range(int(w * h / 3800)):
        e = rnd.random() < 0.6; x = rnd.choice([rnd.uniform(0, w * 0.08), rnd.uniform(w * 0.92, w)]) if e and rnd.random() < 0.5 else rnd.uniform(0, w); y0 = rnd.choice([rnd.uniform(0, h * 0.12), rnd.uniform(h * 0.88, h)]) if e else rnd.uniform(0, h)
        r = rnd.uniform(4, 22 if e else 13); rd.ellipse([x - r, y0 - r * 0.7, x + r, y0 + r * 0.7], fill=rnd.randint(120, 255))
        if rnd.random() < 0.35: rd.rectangle([x - 1.5, y0, x + 1.5, y0 + rnd.uniform(10, 60)], fill=150)
    rust = rust.filter(ImageFilter.GaussianBlur(2.2)).point(lambda v: 255 if v > 110 else int(v * 1.6))
    im = Image.composite(Image.new('RGB', (w, h), (104, 58, 34)), im, rust.point(lambda v: int(v * 0.86)))
    noise = Image.effect_noise((w, h), 22).convert('RGB'); im = ImageChops.multiply(im, noise.point(lambda v: min(255, int(v * 0.5 + 150))))
    d = ImageDraw.Draw(im)
    for bx, by in ((14, 14), (w - 14, 14), (14, h - 14), (w - 14, h - 14)): d.ellipse([bx - 4, by - 4, bx + 4, by + 4], fill=(70, 62, 56))
    return im
if __name__ == '__main__':
    S = 2048; sheet = Image.new('RGB', (S, S), (60, 50, 44)); cells = {}; x = y = row = 0
    for name, sp in sorted(SIGNS.items(), key=lambda kv: -kv[1][1]):
        im = board(name, *sp)
        if x + im.width > S: x, y, row = 0, y + row + 8, 0
        sheet.paste(im, (x, y)); cells[name] = [round((x + 1) / S, 5), round((y + 1) / S, 5), round((x + im.width - 1) / S, 5), round((y + im.height - 1) / S, 5)]
        x += im.width + 8; row = max(row, im.height)
    H = 1 << (y + row - 1).bit_length(); sheet = sheet.crop((0, 0, S, H))
    for k in cells: cells[k][1] = round(cells[k][1] * S / H, 5); cells[k][3] = round(cells[k][3] * S / H, 5)
    os.makedirs(OUT, exist_ok=True); sheet = sheet.resize((S // 2, H // 2), Image.LANCZOS)
    sheet.save(os.path.join(OUT, 'signs.webp'), quality=82); json.dump(cells, open(os.path.join(OUT, 'signs.json'), 'w'))
    print(sheet.size, os.path.getsize(os.path.join(OUT, 'signs.webp')), 'bytes', len(cells), 'signs')
