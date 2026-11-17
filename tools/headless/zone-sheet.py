#!/usr/bin/env python3
# The first zone beside the owner's concept art: each concept picture next to the game's frame from a like place.
#   python3 tools/headless/zone-sheet.py <the shots' folder> <the concept folder: tools/hf/raw/concept/world> <out.jpg>
import sys, os
from PIL import Image, ImageDraw, ImageFont

SHOTS, CONCEPT, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
PAIRS = [  # concept picture, the game's shots (the first found is taken)
    ('6-southern-meadows.png', ['zone-camp-path.jpg', 'zone-camp.jpg']),
    ('6-southern-meadows.png', ['zone-camp-in.jpg', 'zone-camp.jpg']),
    ('6-southern-meadows.png', ['zone-patchwork.jpg', 'zone-farm.jpg']),
    ('2-village-hope.png', ['zone-hope-square.jpg']),
    ('7-southern-gates.png', ['zone-town.jpg', 'zone-town-square.jpg']),
    ('5-shore-of-hope.png', ['zone-pier.jpg', 'zone-shore.jpg']),
]
W, H = 760, 428
try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
except OSError:
    font = ImageFont.load_default()
rows = []
for concept, shots in PAIRS:
    shot = next((os.path.join(SHOTS, s) for s in shots if os.path.exists(os.path.join(SHOTS, s))), None)
    if shot and os.path.exists(os.path.join(CONCEPT, concept)):
        rows.append((os.path.join(CONCEPT, concept), shot))
im = Image.new('RGB', (2 * W, len(rows) * H), (18, 18, 22))
d = ImageDraw.Draw(im)
for i, (c, s) in enumerate(rows):
    for j, f in enumerate((c, s)):
        p = Image.open(f).convert('RGB')
        p = p.resize((W - 4, int((W - 4) * p.height / p.width)))
        im.paste(p.crop((0, 0, W - 4, min(H - 4, p.height))), (j * W + 2, i * H + 2))
        d.text((j * W + 10, i * H + 8), ('замысел: ' if j == 0 else 'игра: ') + os.path.basename(f), font=font, fill=(255, 230, 120), stroke_width=2, stroke_fill=(0, 0, 0))
im.save(OUT, quality=84)
print('written', OUT, len(rows), 'rows')
