# Contact sheets of first30.mjs's pictures: a grid, each frame with her clock and why it was taken (shots.jsonl).
#   python3 tools/headless/first30-sheet.py <folder> <name> <from> <to> [cols=4] [step=1] [tile width=480]
# -> <folder>/sheet-<name>.jpg (the pictures numbered from..to, every step-th; strips' frames s1..s5 are left out
#    unless the name ends with «strip»)
import sys, json
from PIL import Image, ImageDraw, ImageFont
folder, name, a, b = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
cols = int(sys.argv[5]) if len(sys.argv) > 5 else 4
step = int(sys.argv[6]) if len(sys.argv) > 6 else 1
tw = int(sys.argv[7]) if len(sys.argv) > 7 else 480
th = tw * 9 // 16
shots = [json.loads(l) for l in open(folder + '/shots.jsonl') if l.strip()]
strip = name.endswith('strip')
pick = [s for s in shots if a <= int(s['file'][:3]) <= b and ((strip and '-s' in s['file'][-7:]) or not strip and not any(s['file'].endswith('-s%d.jpg' % i) for i in range(1, 6)))][::step]
rows = (len(pick) + cols - 1) // cols
sheet = Image.new('RGB', (cols * tw, rows * (th + 18)), (16, 18, 22))
d = ImageDraw.Draw(sheet)
try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 12)
except OSError:
    font = ImageFont.load_default()
for i, s in enumerate(pick):
    x, y = (i % cols) * tw, (i // cols) * (th + 18)
    sheet.paste(Image.open(folder + '/' + s['file']).resize((tw, th), Image.LANCZOS), (x, y + 18))
    d.text((x + 4, y + 2), ('%s  %s  %s' % (s['t'], s['file'][:3], s.get('why', '')))[: tw // 7], fill=(240, 220, 150), font=font)
sheet.save('%s/sheet-%s.jpg' % (folder, name), quality=80)
print('sheet-%s.jpg: %d pictures, %d×%d' % (name, len(pick), sheet.width, sheet.height))
