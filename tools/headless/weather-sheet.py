# The weather's sheet: the owner's reference frames (tools/headless/out/ref/storm-*.jpg) over our game at the same kind
# of places near Город Надежды, a row a place, a column a state of the weather (tools/headless/weather-shots.mjs).
#   python3 tools/headless/weather-sheet.py <folder of wx-*.png> <folder of storm-*.jpg> <sheet.jpg> [places] [states]
import sys, os, glob
from PIL import Image, ImageDraw

src, ref, out = sys.argv[1], sys.argv[2], sys.argv[3]
places = (sys.argv[4] if len(sys.argv) > 4 else 'track,prairie,tree').split(',')
states = (sys.argv[5] if len(sys.argv) > 5 else 'clear,front,storm,clearing,night').split(',')
W, H, PAD = 480, 270, 6
refs = sorted(glob.glob(os.path.join(ref, 'storm-*.jpg')), key=lambda p: int(os.path.basename(p)[6:-4]))[:len(states)]
sheet = Image.new('RGB', (PAD + len(states) * (W + PAD), PAD + (len(places) + 1) * (H + PAD)), (18, 20, 22))
draw = ImageDraw.Draw(sheet)

def put(path, col, row, label):
    if not os.path.exists(path):
        return
    im = Image.open(path).convert('RGB')
    w, h = im.size
    if 'storm-' in os.path.basename(path):  # (the clip's frame: its black bar and its edge cut off)
        im = im.crop((6, 30, w, h))
        w, h = im.size
    k = max(W / w, H / h)
    im = im.resize((round(w * k), round(h * k)), Image.LANCZOS)
    x, y = (im.width - W) // 2, (im.height - H) // 2
    sheet.paste(im.crop((x, y, x + W, y + H)), (PAD + col * (W + PAD), PAD + row * (H + PAD)))
    draw.rectangle((PAD + col * (W + PAD), PAD + row * (H + PAD), PAD + col * (W + PAD) + 8 + 7 * len(label), PAD + row * (H + PAD) + 16), fill=(0, 0, 0))
    draw.text((PAD + col * (W + PAD) + 4, PAD + row * (H + PAD) + 2), label, fill=(255, 255, 255))

for i, p in enumerate(refs):
    put(p, i, 0, 'reference ' + os.path.basename(p))
for r, place in enumerate(places):
    for c, state in enumerate(states):
        for ext in ('png', 'jpg'):
            put(os.path.join(src, f'wx-{place}-{state}.{ext}'), c, r + 1, f'{place}: {state}')
os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
sheet.save(out, quality=88)
print(out, sheet.size)
