#!/usr/bin/env python3
# The half-ring's mountains beside the owner's concept: each row a concept picture, the game's frame before and after,
# and under them the horizon of the frames enlarged (where the mountains and МИД's spire stand).
#   python3 tools/headless/peaks-sheet.py <folder with before-12/, after-12/, before-19/, after-19/> <concept folder> [out.jpg]
# (the frames: zone-shots.mjs start-view,gates-view,crest,meadows,gate, the same cameras before and after: SPOTS / SPOTS_IN)
import sys, os
from PIL import Image, ImageDraw, ImageFont

DIR, CONCEPT = sys.argv[1], sys.argv[2]
OUT = sys.argv[3] if len(sys.argv) > 3 else os.path.join(DIR, 'sheet.jpg')
ROWS = [  # the concept picture, the hour's folders, the frame
    ('owner-concept-17nov', '12', 'zone-start-view.jpg'),
    ('7-southern-gates', '12', 'zone-gates-view.jpg'),
    ('6-southern-meadows', '12', 'zone-crest.jpg'),
    ('2-village-hope', '19', 'zone-start-view.jpg'),
    ('2-village-hope', '19', 'zone-gates-view.jpg'),
    ('6-southern-meadows', '12', 'zone-meadows.jpg'),
    ('7-southern-gates', '12', 'zone-gate.jpg'),
]
W, H, BAND = 640, 360, (130, 310)  # a cell; the horizon's band of a 960 x 540 frame, px (y from, to)
try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 16)
except OSError:
    font = ImageFont.load_default()


def concept(name):
    return next((os.path.join(CONCEPT, name + e) for e in ('.png', '.jpg') if os.path.exists(os.path.join(CONCEPT, name + e))), None)


rows = []
for name, hour, shot in ROWS:
    pic, before, after = concept(name), os.path.join(DIR, 'before-' + hour, shot), os.path.join(DIR, 'after-' + hour, shot)
    if pic and os.path.exists(before) and os.path.exists(after):
        rows.append((pic, before, after, hour))
band = int((BAND[1] - BAND[0]) * (W * 1.5) / 960)  # the horizon, two frames side by side at 1.5 times their size
im = Image.new('RGB', (3 * W, len(rows) * (H + band)), (18, 18, 22))
d = ImageDraw.Draw(im)
for i, (pic, before, after, hour) in enumerate(rows):
    y = i * (H + band)
    for j, (f, label) in enumerate(((pic, 'замысел'), (before, 'было, ' + hour + ':00'), (after, 'стало, ' + hour + ':00'))):
        p = Image.open(f).convert('RGB')
        p = p.resize((W - 4, int((W - 4) * p.height / p.width)))
        im.paste(p.crop((0, 0, W - 4, min(H - 4, p.height))), (j * W + 2, y + 2))
        d.text((j * W + 10, y + 8), label + ': ' + os.path.basename(f), font=font, fill=(255, 230, 120), stroke_width=2, stroke_fill=(0, 0, 0))
    for j, f in enumerate((before, after)):
        p = Image.open(f).convert('RGB').resize((960, 540)).crop((0, BAND[0], 960, BAND[1]))
        p = p.resize((int(W * 1.5) - 4, band - 4))
        im.paste(p, (j * int(W * 1.5) + 2, y + H + 2))
        d.text((j * int(W * 1.5) + 10, y + H + 6), ('было' if j == 0 else 'стало') + ': горизонт крупнее', font=font, fill=(255, 230, 120), stroke_width=2, stroke_fill=(0, 0, 0))
im.save(OUT, quality=86)
print('written', OUT, len(rows), 'rows')
