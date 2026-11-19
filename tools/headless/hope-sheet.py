# The sheet of Город Надежды before and after beside the owner's concept: python3 tools/headless/hope-sheet.py
# [folder] [concept]. Reads <folder>/before/hope-<view>.jpg and <folder>/after/hope-<view>.jpg (tools/headless/hope-shots.mjs),
# writes <folder>/sheet.jpg: the concept on top, then a row a view, before on the left, after on the right.
import sys, os
from PIL import Image, ImageDraw

OUT = sys.argv[1] if len(sys.argv) > 1 else 'tools/headless/out/hope-19nov'
CONCEPT = sys.argv[2] if len(sys.argv) > 2 else '/home/claude/zone1/view/2-village-hope.jpg'
VIEWS = ['road-in', 'square', 'market', 'back', 'above']
W, H = 640, 360
rows = [v for v in VIEWS if os.path.exists(f'{OUT}/before/hope-{v}.jpg') and os.path.exists(f'{OUT}/after/hope-{v}.jpg')]
concept = Image.open(CONCEPT).convert('RGB')
ch = int(concept.height * (2 * W) / concept.width)
sheet = Image.new('RGB', (2 * W, ch + len(rows) * (H + 24) + 24), (24, 24, 24))
sheet.paste(concept.resize((2 * W, ch)), (0, 0))
g = ImageDraw.Draw(sheet)
g.text((8, 8), 'concept: 2-village-hope', fill=(255, 255, 255))
y = ch + 24
for v in rows:
    for i, when in enumerate(['before', 'after']):
        sheet.paste(Image.open(f'{OUT}/{when}/hope-{v}.jpg').convert('RGB').resize((W, H)), (i * W, y))
        g.text((i * W + 8, y - 18), f'{v}: {when}', fill=(255, 255, 255))
    y += H + 24
sheet.save(f'{OUT}/sheet.jpg', quality=85)
print('sheet:', f'{OUT}/sheet.jpg', len(rows), 'views')
