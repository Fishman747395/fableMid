# Росток's plan as a picture, from noob-plan.mjs's numbers: the land, the lessons' places in their order, the metres
# of each run between them (the car's lesson dashed), and their sum on foot.
#   python3 tools/headless/noob-plan.py plan.json plan.png
import json, math, sys
from PIL import Image, ImageDraw, ImageFont
D = json.load(open(sys.argv[1])); n = len(D['land']); S = 3  # px a cell
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
COL = {'0': (38, 84, 124), '1': (222, 204, 150), '2': (92, 142, 70), '3': (120, 122, 96)}
im = Image.new('RGB', (n, n))
im.putdata([COL[c] for row in D['land'] for c in row])
im = im.resize((n * S, n * S), Image.NEAREST)
d = ImageDraw.Draw(im); f = ImageFont.truetype(F, 22); fs = ImageFont.truetype(F, 18)
px = lambda p: ((p[0] + D['half']) / D['step'] * S, (p[1] + D['half']) / D['step'] * S)
stops = D['stops']; foot = 0
for i in range(1, len(stops)):
    a, b = stops[i - 1], stops[i]; m = round(math.hypot(a['at'][0] - b['at'][0], a['at'][1] - b['at'][1]))
    drive = b['name'] == 'орки'  # (from the glade to the camp: at the wheel)
    A, B = px(a['at']), px(b['at'])
    if drive:
        for k in range(0, 20, 2):
            p = [(A[j] + (B[j] - A[j]) * k / 20) for j in (0, 1)]; q = [(A[j] + (B[j] - A[j]) * (k + 1) / 20) for j in (0, 1)]
            d.line((*p, *q), fill=(255, 255, 255), width=3)
    else:
        foot += m; d.line((*A, *B), fill=(255, 214, 90), width=5)
    L = math.hypot(B[0] - A[0], B[1] - A[1]) or 1; mid = ((A[0] + B[0]) / 2 - (B[1] - A[1]) / L * 30, (A[1] + B[1]) / 2 + (B[0] - A[0]) / L * 30)
    d.text(mid, ('за рулём' if drive else f'{m} м'), anchor='mm', font=fs, fill=(255, 255, 255), stroke_width=3, stroke_fill=(0, 0, 0))
for i, s in enumerate(stops):
    x, y = px(s['at']); d.ellipse((x - 13, y - 13, x + 13, y + 13), fill=(255, 214, 90), outline=(0, 0, 0), width=2)
    d.text((x, y), str(i + 1), font=fs, fill=(0, 0, 0), anchor='mm')
d.text((190, 14), f'Росток: бегом {foot} м', font=ImageFont.truetype(F, 34), fill=(255, 255, 255), stroke_width=4, stroke_fill=(0, 0, 0))
d.text((16, im.height - 40), '  '.join(f"{i + 1} {s['name']}" for i, s in enumerate(stops)), font=ImageFont.truetype(F, 15), fill=(255, 255, 255), stroke_width=3, stroke_fill=(0, 0, 0))
im.save(sys.argv[2]); print(foot)
