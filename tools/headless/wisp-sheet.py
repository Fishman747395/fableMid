# The spirits' strips laid side by side: for each scene of wisp-shots.mjs a row of the frames taken before a change
# and under it the row taken after it (the same camera, the same frames of the Sim).
#   python3 tools/headless/wisp-sheet.py <the folder before> <the folder after> <the sheets' folder> [a word for the sheets' names]
import sys, glob, os, re
from PIL import Image, ImageDraw

before, after, out = sys.argv[1:4]
tag = sys.argv[4] if len(sys.argv) > 4 else ''
os.makedirs(out, exist_ok=True)
scenes = sorted({re.match(r'(.+)-\d+-', os.path.basename(f)).group(1) for f in glob.glob(after + '/*-*-*.jpg')})
for scene in scenes:
    rows = [sorted(glob.glob(f'{d}/{scene}-[0-9]*-*.jpg'), key=lambda f: int(re.search(r'-(\d+)-', os.path.basename(f)[len(scene):]).group(1))) for d in (before, after)]
    n = max(len(r) for r in rows)
    if not n:
        continue
    w, h = 320, 240
    sheet = Image.new('RGB', (w * n, (h + 16) * 2), (20, 22, 28))
    draw = ImageDraw.Draw(sheet)
    for j, (row, word) in enumerate(zip(rows, ('before', 'after'))):
        for i, f in enumerate(row):
            sheet.paste(Image.open(f).resize((w, h), Image.LANCZOS), (i * w, j * (h + 16) + 16))
            draw.text((i * w + 4, j * (h + 16) + 2), f'{word}: {scene} / ' + re.sub(r'^-\d+-|\.jpg$', '', os.path.basename(f)[len(scene):]), fill=(230, 230, 230))
    sheet.save(f'{out}/{scene}{"-" + tag if tag else ""}.jpg', quality=88)
    print(scene, n, 'frames')
