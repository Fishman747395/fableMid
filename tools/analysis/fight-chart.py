# ANALYSIS ONLY: a run of tools/analysis/soak2.mjs as one picture: the share of her clock she fights in each land she
# spent `least` minutes in (bars, the aim's line at 35 %), with the kills a minute there; for a before/after pair
# (tools/headless/ba-sheet.py).   python3 tools/analysis/fight-chart.py <run.jsonl> <out.jpg> [least = 30]
import json, sys
from PIL import Image, ImageDraw, ImageFont
rows = [json.loads(l) for l in open(sys.argv[1]) if l.startswith('{"min"')]
least = int(sys.argv[3]) if len(sys.argv) > 3 else 30
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
NAME = {'hope': 'Берег Надежды', 'meadows': 'Южные луга', 'desert': 'Пустыня', 'woods': 'Лес', 'tundra': 'Тундра', 'ice': 'Льды', 'swamps': 'Топи', 'crags': 'Скалы', 'heart': 'Кратер'}
by = {}
for r in rows:
    b = by.setdefault(r['land'], {'n': 0, 'k': 0, 'f': 0.0, 't': 0.0})
    b['n'] += 1; b['k'] += r['dk']; b['f'] += r['m'].get('fight', 0); b['t'] += sum(r['m'].values())
lands = [k for k in NAME if k in by and by[k]['n'] >= least]
W, H, top, left = 900, 520, 70, 60
im = Image.new('RGB', (W, H), (24, 26, 30)); d = ImageDraw.Draw(im)
f, fs = ImageFont.truetype(F, 22), ImageFont.truetype(F, 17)
d.text((left, 18), f"Доля времени в бою по землям ({len(rows) // 60} ч автобоя, лучница)", font=f, fill=(235, 235, 235))
y0, y1 = H - 80, top + 20; yy = lambda p: y0 - (y0 - y1) * p / 70
for p in (0, 10, 20, 30, 40, 50, 60, 70):
    d.line((left, yy(p), W - 20, yy(p)), fill=(52, 56, 62)); d.text((14, yy(p) - 9), f"{p}%", font=fs, fill=(150, 150, 150))
d.line((left, yy(35), W - 20, yy(35)), fill=(140, 240, 150), width=2); d.text((W - 150, yy(35) - 22), "цель 35 %", font=fs, fill=(140, 240, 150))
bw = (W - left - 40) / max(1, len(lands))
for i, k in enumerate(lands):
    b = by[k]; p = 100 * b['f'] / b['t']; x = left + i * bw + bw * 0.18
    d.rectangle((x, yy(min(p, 70)), x + bw * 0.64, y0), fill=(140, 240, 150) if p >= 35 else (255, 170, 90))
    d.text((x, yy(min(p, 70)) - 24), f"{p:.0f}%", font=f, fill=(240, 240, 240))
    d.text((x - 6, y0 + 8), NAME[k], font=fs, fill=(220, 220, 220))
    d.text((x - 6, y0 + 30), f"{b['k'] / b['n']:.1f} уб/мин", font=fs, fill=(160, 200, 255))
im.save(sys.argv[2], quality=90)
