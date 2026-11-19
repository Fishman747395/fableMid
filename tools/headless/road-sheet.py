# The roads before and after, side by side: the pictures of tools/headless/road-shots.mjs and zone-shots.mjs found
# in both folders (a picture a row: before on the left, after on the right), under the owner's concept pictures.
#   python3 tools/headless/road-sheet.py <out.jpg> <before folder> <after folder> [concept pictures...] [--w 640]
import sys, os
from PIL import Image, ImageDraw, ImageFont

args = sys.argv[1:]
w = 640
if '--w' in args:
    i = args.index('--w')
    w = int(args[i + 1])
    del args[i:i + 2]
out, before, after, concepts = args[0], args[1], args[2], args[3:]
names = sorted(n for n in os.listdir(after) if n.endswith('.jpg') and os.path.exists(os.path.join(before, n)))
names = [n for n in names if n.startswith('road-')] + [n for n in names if not n.startswith('road-')]
font, small = ImageFont.load_default(size=22), ImageFont.load_default(size=17)
GAP, HEAD = 4, 34
h = round(w * 9 / 16)
ch = h if concepts else 0
sheet = Image.new('RGB', (2 * w + GAP, HEAD + (ch + GAP if concepts else 0) + len(names) * (h + GAP)), (24, 24, 28))
d = ImageDraw.Draw(sheet)
d.text((8, 6), 'before', fill=(235, 235, 235), font=font)
d.text((w + GAP + 8, 6), 'after', fill=(235, 235, 235), font=font)
y = HEAD
if concepts:
    cw = (2 * w + GAP - GAP * (len(concepts) - 1)) // len(concepts)
    for k, c in enumerate(concepts):
        im = Image.open(c).convert('RGB')
        im = im.resize((cw, round(cw * im.size[1] / im.size[0])), Image.LANCZOS).crop((0, 0, cw, ch))
        sheet.paste(im, (k * (cw + GAP), y))
        d.text((k * (cw + GAP) + 8, y + 6), 'concept: ' + os.path.splitext(os.path.basename(c))[0], fill=(255, 255, 255), font=small, stroke_width=2, stroke_fill=(0, 0, 0))
    y += ch + GAP
for n in names:
    for k, folder in enumerate((before, after)):
        sheet.paste(Image.open(os.path.join(folder, n)).convert('RGB').resize((w, h), Image.LANCZOS), (k * (w + GAP), y))
    d.text((8, y + 6), n[:-4], fill=(255, 255, 255), font=small, stroke_width=2, stroke_fill=(0, 0, 0))
    y += h + GAP
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
sheet.save(out, quality=84)
print(out, sheet.size, len(names), 'rows')
