#!/usr/bin/env python3
# The view from Город Надежды before and after, beside the owner's concept:
#   python3 tools/headless/vista-sheet.py <folder with before/ and after/> [concept picture] [out.jpg]
# before/ and after/ each hold low/, high/, medium/ of tools/headless/vista-shots.mjs (vista-<place>-<hour>.png).
# The sheet: the concept, then for each look and each place two rows (before over after), a column an hour; the
# look `low` (its day stands at noon) one row of its four places, before over after.
# With no concept picture given: the top of tools/headless/out/hope-19nov/sheet.jpg (the concept 2-village-hope).
import sys, os
from PIL import Image, ImageDraw, ImageFont

DIR = sys.argv[1]
CONCEPT = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] else None
OUT = sys.argv[3] if len(sys.argv) > 3 else os.path.join(DIR, 'sheet.jpg')
PLACES = [('spire', 'to the spire'), ('village', 'the village and the spire'), ('bay', "to the bay's side"), ('sun', 'to the sun (the moon by night)')]
LOOKS = [('high', 'the look «Высокая», graphics «Высокие»'), ('medium', 'the look «Средняя», graphics «Средние»')]
HOURS = ['7', '12', '19', '23']
W, H, PAD = 480, 270, 22
try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 14)
except OSError:
    font = ImageFont.load_default()


def concept():
    if CONCEPT:
        return Image.open(CONCEPT).convert('RGB')
    sheet = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out/hope-19nov/sheet.jpg')).convert('RGB')
    y = 40  # (the first row that is the sheet's own dark ground all across: the concept ends there)
    while y < sheet.height and max(sheet.getpixel((x, y))[0] for x in range(0, sheet.width, 16)) > 40:
        y += 1
    return sheet.crop((0, 0, sheet.width, y))


def cell(when, look, place, hour):
    f = os.path.join(DIR, when, look, f'vista-{place}-{hour}.png')
    return Image.open(f).convert('RGB').resize((W, H), Image.LANCZOS) if os.path.exists(f) else None


top = concept()
top = top.resize((4 * W, int(top.height * 4 * W / top.width)), Image.LANCZOS)
rows = len(LOOKS) * len(PLACES) * 2 + 2
im = Image.new('RGB', (4 * W, top.height + rows * (H + PAD) + PAD), (18, 18, 22))
im.paste(top, (0, 0))
d = ImageDraw.Draw(im)
d.text((8, 8), 'the concept: 2-village-hope', font=font, fill=(255, 230, 120), stroke_width=2, stroke_fill=(0, 0, 0))
y = top.height + PAD
for when in ('before', 'after'):
    for i, (place, words) in enumerate(PLACES):
        p = cell(when, 'low', place, '12')
        if p:
            im.paste(p, (i * W, y))
        d.text((i * W + 6, y - PAD + 3), f'{when} · the look «Как было» (low) · {words}', font=font, fill=(255, 230, 120))
    y += H + PAD
for look, name in LOOKS:
    for place, words in PLACES:
        for when in ('before', 'after'):
            for i, hour in enumerate(HOURS):
                p = cell(when, look, place, hour)
                if p:
                    im.paste(p, (i * W, y))
                d.text((i * W + 6, y - PAD + 3), f'{when.upper()} · {hour}:00 · {words}' + (f' · {name}' if i == 0 else ''), font=font, fill=(255, 230, 120) if when == 'after' else (200, 200, 200))
            y += H + PAD
im.save(OUT, quality=84)
print('written', OUT, im.size)
