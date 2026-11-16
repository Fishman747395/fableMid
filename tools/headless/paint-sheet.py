# Before and after, side by side: two folders of tools/headless/paint-shots.mjs pictures of the same places and hours
# laid into one sheet an hour (a row a place: before on the left, after on the right), for the owner to look at.
#   python3 tools/headless/paint-sheet.py <before folder> <after folder> <out folder> [width of a picture, px]
import sys, os, re
from PIL import Image, ImageDraw, ImageFont

before, after, out = sys.argv[1], sys.argv[2], sys.argv[3]
w = int(sys.argv[4]) if len(sys.argv) > 4 else 640
os.makedirs(out, exist_ok=True)
names = sorted(n for n in os.listdir(after) if n.endswith('.png') and os.path.exists(os.path.join(before, n)))
font = ImageFont.load_default(size=22)
hours = {}
for n in names:
    m = re.match(r'(.+)-([\d_]+)\.png$', n)
    if m:
        hours.setdefault(m.group(2), []).append(m.group(1))
ORDER = ['mid', 'avenue', 'square', 'street', 'park', 'country', 'show', 'lake']
for hour, places in hours.items():
    places.sort(key=lambda p: ORDER.index(p) if p in ORDER else 99)
    first = Image.open(os.path.join(after, f'{places[0]}-{hour}.png'))
    h = round(w * first.size[1] / first.size[0])
    sheet = Image.new('RGB', (2 * w + 6, len(places) * (h + 6) + 34), (24, 24, 28))
    d = ImageDraw.Draw(sheet)
    d.text((8, 6), f'{hour.replace("_", ".")} h   before', fill=(230, 230, 230), font=font)
    d.text((w + 14, 6), 'after (the painted look)', fill=(230, 230, 230), font=font)
    for i, p in enumerate(places):
        y = 34 + i * (h + 6)
        for k, folder in enumerate((before, after)):
            sheet.paste(Image.open(os.path.join(folder, f'{p}-{hour}.png')).convert('RGB').resize((w, h), Image.LANCZOS), (k * (w + 6), y))
        d.text((10, y + 6), p, fill=(255, 255, 255), font=font, stroke_width=2, stroke_fill=(0, 0, 0))
    sheet.save(os.path.join(out, f'sheet-{hour}.jpg'), quality=88)
    print(os.path.join(out, f'sheet-{hour}.jpg'), len(places), 'places')
