# The strip of tools/headless/boss-fx-shots.mjs as one sheet: its frames in rows, each with its number.
#   python3 tools/headless/boss-fx-sheet.py <folder> <name, as <boss>-<scene>> [columns=6] [the sheet's file]
import sys, glob, os
from PIL import Image, ImageDraw
folder, name = sys.argv[1], sys.argv[2]
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 6
files = sorted(glob.glob(os.path.join(folder, name + '-[0-9][0-9].jpg')))
out = sys.argv[4] if len(sys.argv) > 4 else os.path.join(folder, name + '-sheet.jpg')
W, H = 320, 180
rows = (len(files) + cols - 1) // cols
sheet = Image.new('RGB', (cols * W, rows * H), (16, 16, 16))
for i, f in enumerate(files):
    im = Image.open(f).resize((W, H), Image.LANCZOS)
    ImageDraw.Draw(im).text((6, 4), str(i), fill=(255, 255, 0))
    sheet.paste(im, ((i % cols) * W, (i // cols) * H))
sheet.save(out, quality=88)
print(out, len(files), 'frames')
