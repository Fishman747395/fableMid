# ANALYSIS ONLY: a square of the island from above with its packs' homes (tools/analysis/packs-dump.mjs), for a
# before/after pair (tools/headless/ba-sheet.py): a dot a pack, as big as it is many, coloured by its tier; the ring
# round one is a creature's leash (MON.leash, 48 m): where rings meet, a fight may wake the next pack.
#   python3 tools/analysis/packs-map.py <packs.json> <land> <side m> <out.jpg>
import json, sys
from PIL import Image, ImageDraw, ImageFont
D = json.load(open(sys.argv[1])); land, side, out = sys.argv[2], float(sys.argv[3]), sys.argv[4]
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
mine = [p for p in D['packs'] if p['land'] == land]
cx = float(sys.argv[5]) if len(sys.argv) > 6 else sorted(p['x'] for p in mine)[len(mine) // 2]
cz = float(sys.argv[6]) if len(sys.argv) > 6 else sorted(p['z'] for p in mine)[len(mine) // 2]
S = 900; k = S / side
im = Image.new('RGB', (S, S), (58, 72, 52)); d = ImageDraw.Draw(im, 'RGBA')
at = lambda x, z: ((x - cx) * k + S / 2, (z - cz) * k + S / 2)
for r in D['roads']:
    d.line([at(x, z) for x, z in r['pts']], fill=(120, 118, 110), width=max(2, round(r['w'] * k)))
for s in D['sites']:
    x, y = at(s['x'], s['z']); R = s['r'] * k
    d.ellipse((x - R, y - R, x + R, y + R), fill=(150, 140, 120, 160))
TIER = {'D': (120, 220, 120), 'C': (110, 170, 255), 'B': (255, 210, 90), 'A': (255, 120, 90), 'S': (230, 90, 230)}
inside = [p for p in D['packs'] if abs(p['x'] - cx) < side / 2 and abs(p['z'] - cz) < side / 2]
for p in inside:
    x, y = at(p['x'], p['z']); R = 48 * k
    d.ellipse((x - R, y - R, x + R, y + R), outline=(255, 255, 255, 46))
for p in inside:
    x, y = at(p['x'], p['z']); R = 3 + 1.6 * p['n']
    d.ellipse((x - R, y - R, x + R, y + R), fill=TIER[p['tier']] + (255,), outline=(255, 255, 255, 255) if p['lead'] else (0, 0, 0, 255), width=2)
f = ImageFont.truetype(F, 22)
n = sum(p['n'] for p in inside); km2 = (side / 1000) ** 2
d.rectangle((0, S - 40, S, S), fill=(0, 0, 0, 170))
d.text((12, S - 34), f"{land}: {side / 1000:g} x {side / 1000:g} км, стай {len(inside)}, существ ~{round(n)} ({round(n / km2)} на км²)", font=f, fill=(240, 240, 240))
im.save(out, quality=88)
print(out, len(inside), round(n), cx, cz)
