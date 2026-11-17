# Before and after, side by side: folders of tools/headless/lands-shots.mjs pictures (a land a row: near the ground
# and from a height, before on the left of each pair, after on the right), one block of rows a look, into one sheet.
#   python3 tools/headless/lands-sheet.py <out.jpg> <look's name> <before folder> <after folder> [<look's name> <before> <after> ...] [--w 400]
import sys, os, re
from PIL import Image, ImageDraw, ImageFont

args = sys.argv[1:]
w = 400
if '--w' in args:
    i = args.index('--w')
    w = int(args[i + 1])
    del args[i:i + 2]
out, sets = args[0], [args[i:i + 3] for i in range(1, len(args), 3)]
font, small = ImageFont.load_default(size=20), ImageFont.load_default(size=15)
GAP, HEAD = 4, 30
blocks = []
for look, before, after in sets:
    lands = sorted({re.match(r'(land-\d+-[a-z]+)-(near|high)\.jpg$', n).group(1) for n in os.listdir(after) if re.match(r'land-\d+-[a-z]+-(near|high)\.jpg$', n)})
    lands = [l for l in lands if all(os.path.exists(os.path.join(f, f'{l}-{v}.jpg')) for f in (before, after) for v in ('near', 'high'))]
    blocks.append((look, before, after, lands))
first = Image.open(os.path.join(blocks[0][2], blocks[0][3][0] + '-near.jpg'))
h = round(w * first.size[1] / first.size[0])
rows = sum(len(b[3]) for b in blocks)
sheet = Image.new('RGB', (4 * w + 3 * GAP, rows * (h + GAP) + len(blocks) * HEAD), (24, 24, 28))
d = ImageDraw.Draw(sheet)
y = 0
for look, before, after, lands in blocks:
    for k, t in enumerate(['near: before', 'near: after', 'from a height: before', 'from a height: after']):
        d.text((k * (w + GAP) + 8, y + 4), (f'{look}   ' if k == 0 else '') + t, fill=(235, 235, 235), font=font)
    y += HEAD
    for land in lands:
        for k, (folder, view) in enumerate(((before, 'near'), (after, 'near'), (before, 'high'), (after, 'high'))):
            sheet.paste(Image.open(os.path.join(folder, f'{land}-{view}.jpg')).convert('RGB').resize((w, h), Image.LANCZOS), (k * (w + GAP), y))
        d.text((8, y + 6), land[5:], fill=(255, 255, 255), font=small, stroke_width=2, stroke_fill=(0, 0, 0))
        y += h + GAP
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
sheet.save(out, quality=86)
print(out, sheet.size, rows, 'rows')
