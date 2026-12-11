# The picture of tools/headless/hope-wall-plan.mjs's numbers: Город Надежды from above, north up, 100 m ticks.
#   python3 tools/headless/hope-wall-plan.py plan.json plan.png
# dark: walls of the Sim; yellow: small ones (posts, benches); sand: roads; red: packs' homes; violet: portals; cyan: the defenders.
import json, sys
from PIL import Image, ImageDraw
d = json.load(open(sys.argv[1])); R = d['R']; S = 1400; k = S / (2 * R); h = d['h']
im = Image.new('RGB', (S, S), (60, 90, 60)); dr = ImageDraw.Draw(im)
P = lambda x, z: ((x - h['x'] + R) * k, (z - h['z'] + R) * k)
hs = d['hs']; lo = min(map(min, hs)); hi = max(map(max, hs))
for j, row in enumerate(hs):
    for i, v in enumerate(row):
        c = int(40 + 150 * (v - lo) / max(1e-6, hi - lo)); x0, y0 = i * 8 * k, j * 8 * k
        dr.rectangle([x0 - 4 * k, y0 - 4 * k, x0 + 4 * k, y0 + 4 * k], fill=(c // 2, c, c // 2))
t = d['town']
def fr(a, b): return P(t['x'] + t['U'][0] * a + t['V'][0] * b, t['z'] + t['U'][1] * a + t['V'][1] * b)
for s in t['streets'] + t['paved']:
    p, q = fr(s[0], s[1]), fr(s[2], s[3]); col = {'park': (40, 140, 40), 'square': (150, 150, 130), 'portals': (90, 60, 150)}.get(s[4], (95, 95, 100))
    dr.rectangle([min(p[0], q[0]), min(p[1], q[1]), max(p[0], q[0]), max(p[1], q[1])], fill=col)
for r in d['roads']:
    pts = [P(*p) for p in r['pts']]
    if len(pts) > 1: dr.line(pts, fill=(200, 170, 110) if r['kind'] == 'tract' else (170, 140, 100), width=max(1, int(r['w'] * k)))
for b in d['boxes']:
    p, q = P(b[0], b[1]), P(b[2], b[3]); dr.rectangle([p[0], p[1], q[0], q[1]], fill=(230, 200, 60) if b[4] else (30, 30, 40))
for x, z, kind, layer in d['packs']:
    p = P(x, z); dr.ellipse([p[0] - 4, p[1] - 4, p[0] + 4, p[1] + 4], fill=(255, 40, 40)); dr.text((p[0] + 5, p[1] - 5), kind[:6], fill=(255, 200, 200))
for x, z, i in d['portals']:
    p = P(x, z); dr.ellipse([p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5], fill=(180, 80, 255)); dr.text((p[0] + 6, p[1]), i[:12], fill=(230, 200, 255))
if d['stone']:
    p = P(d['stone']['x'], d['stone']['z']); dr.rectangle([p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5], fill=(255, 255, 255))
for x, z, r, key in d['sites']:
    p = P(x, z); dr.ellipse([p[0] - r * k, p[1] - r * k, p[0] + r * k, p[1] + r * k], outline=(255, 255, 0)); dr.text(p, key, fill=(255, 255, 0))
w = d.get('wall')
if w:
    for g in w.get('guards', []):
        p = P(g['x'], g['z']); dr.ellipse([p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3], fill=(0, 255, 255))
c = P(h['x'], h['z']); dr.ellipse([c[0] - t['r'] * k, c[1] - t['r'] * k, c[0] + t['r'] * k, c[1] + t['r'] * k], outline=(255, 255, 255))
for m in range(-R, R + 1, 100):
    dr.line([P(h['x'] + m, h['z'] - R), P(h['x'] + m, h['z'] - R + 12)], fill=(255, 255, 255)); dr.text(P(h['x'] + m, h['z'] - R + 14), str(m), fill=(255, 255, 255))
    dr.text(P(h['x'] - R + 2, h['z'] + m), str(m), fill=(255, 255, 255))
im.save(sys.argv[2]); print('heights', lo, hi)
