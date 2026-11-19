# The trees' pictures side by side, before | after (tools/headless/trees-shots.mjs, zone-shots.mjs):
#   python3 tools/headless/trees-sheet.py <folder with before/ and after/> [after's folder name]
# sheet.jpg in the folder: a row a picture both folders have.
import os
import sys
from PIL import Image, ImageDraw

root = sys.argv[1]
a, b = os.path.join(root, 'before'), os.path.join(root, sys.argv[2] if len(sys.argv) > 2 else 'after')
names = sorted(n for n in os.listdir(a) if n.endswith('.jpg') and os.path.exists(os.path.join(b, n)))
W, H, PAD, TOP = 960, 540, 8, 22
sheet = Image.new('RGB', (W * 2 + PAD * 3, (H + TOP + PAD) * len(names) + PAD), (24, 24, 28))
draw = ImageDraw.Draw(sheet)
for i, n in enumerate(names):
    y = PAD + i * (H + TOP + PAD)
    draw.text((PAD, y + 4), n[:-4] + ':  before  |  after', fill=(240, 220, 160))
    for k, folder in enumerate((a, b)):
        sheet.paste(Image.open(os.path.join(folder, n)).convert('RGB').resize((W, H)), (PAD + k * (W + PAD), y + TOP))
sheet.save(os.path.join(root, 'sheet.jpg'), quality=86)
print('sheet.jpg:', len(names), 'rows')
