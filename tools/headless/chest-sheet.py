# The pictures of tools/headless/chest-shots.mjs laid on one sheet:  python3 tools/headless/chest-sheet.py [folder]
# (sheet.jpg in that folder: three in a row, each with its name.) Needs Pillow.
import os
import sys

from PIL import Image, ImageDraw

D = sys.argv[1] if len(sys.argv) > 1 else '.'
NAMES = ['near', 'afar', 'hint', 'lid', 'burst', 'fly', 'feed', 'row', 'row-open', 'row-feed']
pics = [(n, Image.open(os.path.join(D, f'chest-{n}.jpg'))) for n in NAMES if os.path.exists(os.path.join(D, f'chest-{n}.jpg'))]
W, H, COLS = 640, 360, 3
sheet = Image.new('RGB', (COLS * W, -(-len(pics) // COLS) * H), (16, 16, 20))
for i, (name, im) in enumerate(pics):
    sheet.paste(im.resize((W, H), Image.LANCZOS), ((i % COLS) * W, (i // COLS) * H))
    ImageDraw.Draw(sheet).text(((i % COLS) * W + 8, (i // COLS) * H + 6), name, fill=(255, 255, 120))
sheet.save(os.path.join(D, 'sheet.jpg'), quality=88)
print(os.path.join(D, 'sheet.jpg'), len(pics), 'pictures')
