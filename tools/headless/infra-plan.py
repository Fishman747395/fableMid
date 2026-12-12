# The picture of tools/headless/infra-plan.mjs's numbers: north up, 100 m ticks.
#   python3 tools/headless/infra-plan.py plan.json plan.png
# green dots: trees; dark: the Sim's walls (orange: the infrastructure's); sand: roads; red: packs' homes; violet:
# portals; yellow rings: the plan's sites; white rings: the infrastructure's sites with their names; blue: water.
import json, sys, math
from PIL import Image, ImageDraw
d = json.load(open(sys.argv[1])); R = d['R']; S = 1800; k = S / (2 * R); cx, cz, st = d['cx'], d['cz'], d['step']
im = Image.new('RGB', (S, S), (60, 90, 60)); dr = ImageDraw.Draw(im)
P = lambda x, z: ((x - cx + R) * k, (z - cz + R) * k)
hs = d['hs']; lo = min(map(min, hs)); hi = max(map(max, hs))
for j, row in enumerate(hs):
    for i, v in enumerate(row):
        c = (v - lo) / max(1e-6, hi - lo); zn = d['zone'][j][i]; x0, y0 = i * st * k, j * st * k
        col = (50, 90, 150) if zn == 2 else (int(70 + 60 * c), int(105 + 60 * c), int(60 + 30 * c)) if zn == 1 else (int(130 + 60 * c), int(140 + 60 * c), int(80 + 40 * c))
        dr.rectangle([x0 - st * k / 2, y0 - st * k / 2, x0 + st * k / 2, y0 + st * k / 2], fill=col)
for g in (d['infra'] or {}).get('ground', []):
    c, s = math.cos(g['yaw']), math.sin(g['yaw']); hw, hl = g['w'] / 2, g['l'] / 2
    pts = [P(g['x'] + s * a * hl - c * b * hw, g['z'] + c * a * hl + s * b * hw) for a, b in ((1, 1), (1, -1), (-1, -1), (-1, 1))]
    dr.polygon(pts, fill={'wheat': (200, 175, 80), 'soil': (120, 95, 65), 'yard': (125, 110, 95), 'tarmac': (95, 95, 100), 'dirt': (150, 125, 90), 'gravel': (160, 150, 135), 'plot': (95, 110, 70)}.get(g['kind'], (150, 150, 150)))
for r in d['roads']:
    pts = [P(*p) for p in r['pts']]
    if len(pts) > 1: dr.line(pts, fill=(215, 185, 120) if r['kind'] == 'tract' else (180, 150, 105), width=max(1, int(r['w'] * k)))
for x, z in d['trees']:
    p = P(x, z); dr.ellipse([p[0] - 2, p[1] - 2, p[0] + 2, p[1] + 2], fill=(20, 60, 25))
for b in d['boxes']:
    p, q = P(b[0], b[1]), P(b[2], b[3]); dr.rectangle([p[0], p[1], q[0], q[1]], fill=(255, 130, 30) if b[5] else (230, 200, 60) if b[4] else (30, 30, 40))
for w in (d['infra'] or {}).get('wires', []):
    dr.line([P(w[0], w[2]), P(w[3], w[5])], fill=(20, 20, 20), width=1)
for x, z, kind, layer in d['packs']:
    p = P(x, z); dr.ellipse([p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3], fill=(255, 40, 40))
for x, z, i in d['portals']:
    p = P(x, z); dr.ellipse([p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5], fill=(180, 80, 255)); dr.text((p[0] + 6, p[1]), i[:12], fill=(230, 200, 255))
for x, z, kind in d['kits']:
    p = P(x, z); dr.rectangle([p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3], outline=(0, 255, 255)); dr.text((p[0] + 4, p[1] - 4), kind[:5], fill=(160, 255, 255))
for x, z in d['stops']:
    p = P(x, z); dr.rectangle([p[0] - 6, p[1] - 6, p[0] + 6, p[1] + 6], outline=(255, 0, 255))
for x, z, key in d['quests']:
    p = P(x, z); dr.polygon([(p[0], p[1] - 7), (p[0] + 6, p[1] + 5), (p[0] - 6, p[1] + 5)], outline=(255, 255, 255)); dr.text((p[0] + 7, p[1]), str(key)[:10], fill=(255, 255, 255))
for x, z, r, key in d['sites']:
    p = P(x, z); dr.ellipse([p[0] - r * k, p[1] - r * k, p[0] + r * k, p[1] + r * k], outline=(255, 255, 0)); dr.text(p, key, fill=(255, 255, 0))
if d['atown']:
    x, z, r = d['atown']; p = P(x, z); dr.ellipse([p[0] - r * k, p[1] - r * k, p[0] + r * k, p[1] + r * k], outline=(255, 120, 0)); dr.text(p, 'atown', fill=(255, 120, 0))
for s in (d['infra'] or {}).get('sites', []):
    p = P(s['x'], s['z']); r = s['r']; dr.ellipse([p[0] - r * k, p[1] - r * k, p[0] + r * k, p[1] + r * k], outline=(255, 255, 255), width=2); dr.text((p[0] - 20, p[1] - r * k - 12), s['kind'], fill=(255, 255, 255))
H = d['hope']; c = P(H['x'], H['z'])
for rr in (H['r'], H['keep']): dr.ellipse([c[0] - rr * k, c[1] - rr * k, c[0] + rr * k, c[1] + rr * k], outline=(255, 255, 255))
for m in range(-R, R + 1, 100):
    dr.line([P(cx + m, cz - R), P(cx + m, cz - R + 12)], fill=(255, 255, 255)); dr.text(P(cx + m, cz - R + 14), str(int(cx + m)), fill=(255, 255, 255))
    dr.text(P(cx - R + 2, cz + m), str(int(cz + m)), fill=(255, 255, 255))
im.save(sys.argv[2]); print('heights', lo, hi)
