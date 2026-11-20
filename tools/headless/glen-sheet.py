#!/usr/bin/env python3
# The glens' and the nooks' pictures on one sheet (tools/headless/glen-shots.mjs took them): a row a glen (from its
# end, along its stream twice, from over its rim), then the nooks.
#   python3 tools/headless/glen-sheet.py <the shots' folder> <out.jpg>
import sys, os, glob
from PIL import Image, ImageDraw, ImageFont

SHOTS, OUT = sys.argv[1], sys.argv[2]
W, H, COLS = 640, 360, 4
try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 17)
except OSError:
    font = ImageFont.load_default()
files = sorted(glob.glob(os.path.join(SHOTS, 'glen-g*.jpg'))) + sorted(glob.glob(os.path.join(SHOTS, 'glen-n*.jpg')))
rows = (len(files) + COLS - 1) // COLS
im = Image.new('RGB', (COLS * W, rows * H), (18, 18, 22))
d = ImageDraw.Draw(im)
for i, f in enumerate(files):
    p = Image.open(f).convert('RGB').resize((W - 4, H - 4))
    x, y = (i % COLS) * W, (i // COLS) * H
    im.paste(p, (x + 2, y + 2))
    d.text((x + 10, y + 8), os.path.basename(f)[5:-4], font=font, fill=(255, 230, 120), stroke_width=2, stroke_fill=(0, 0, 0))
im.save(OUT, quality=84)
print('written', OUT, len(files), 'pictures')
