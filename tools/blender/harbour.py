# The models of the ruined port of Тихая Гавань, built from numbers:  python3 tools/blender/harbour.py [out.glb]
#   out: assets/models/harbour/harbour.glb, one file of named parts (client/harbour-view.js puts each where
#   shared/island-harbour.js says): stone, platform, hall, ferry, gate, lamp, barrier, yard, danger, noentry, drum,
#   pier, deckMid, deckStub, rail, block0..2, rock0..2, can, paper, tuft.
# Needs Blender's module and SciPy (pip install bpy scipy). Sizes are read from shared/config/harbour.js, the cells of
# the sheet of signs from assets/tex/harbour/signs.json (tools/textures/harbour-tex.py: run it first).
# A part carries no picture: each face names its material (concrete, rock, rust, hull, signs, rune, lamp, dark) and
# has its place in that material's picture (uv) and a tint (the vertex colour: dirt towards the ground, a face a
# shade its own); the page gives the materials their pictures. Blender's -Y is a part's «ahead» (the game's yaw),
# +X its left, Z up; every part stands on 0 with its middle over 0.
# Never edit the .glb by hand: change this script and run it again.
import json
import math
import os
import re
import sys

import bpy
import numpy as np
from scipy.spatial import ConvexHull

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
args = [a for a in sys.argv[1:] if not a.startswith('-')]
OUT = args[0] if args else os.path.join(ROOT, 'assets', 'models', 'harbour', 'harbour.glb')
CFG = open(os.path.join(ROOT, 'shared', 'config', 'harbour.js')).read()
CELLS = json.load(open(os.path.join(ROOT, 'assets', 'tex', 'harbour', 'signs.json')))
R = np.random.default_rng(220)
MATS = ['concrete', 'rock', 'rust', 'hull', 'signs', 'rune', 'lamp', 'dark']
STONE_H = 9.6  # m: the height the waystone is modelled at (client/harbour-view.js scales it to config/harbour.js stone.h)
TILE = {'concrete': 3.2, 'rock': 3.6, 'rust': 1.6, 'hull': 7.0}  # m a picture is laid over


def num(part, key):
    """A number (or a list of numbers) of a part of the config: `part: { ... key: value ...}`."""
    m = re.search(r'\b' + part + r':\s*\{(.*?)\}', CFG, re.S)
    v = re.search(r'\b' + key + r':\s*(\[[^\]]*\]|-?[\d.]+)', m.group(1)).group(1)
    return json.loads(v)


class Part:
    """A heap of faces: each a polygon with its material, its uvs and its colours."""

    def __init__(self, name):
        self.name, self.v, self.f, self.m, self.uv, self.col = name, [], [], [], [], []

    def face(self, pts, mat, uvs=None, col=(1, 1, 1), tile=None, off=(0, 0)):
        pts = [np.asarray(p, dtype=float) for p in pts]
        if uvs is None:  # (laid by the side the face looks to: a box's own way of wearing a picture)
            n = np.cross(pts[1] - pts[0], pts[2] - pts[0]); ax = int(np.argmax(np.abs(n))); t = tile or TILE.get(mat, 1)
            i, j = [(1, 2), (0, 2), (0, 1)][ax]; uvs = [((p[i] + off[0]) / t, (p[j] + off[1]) / t) for p in pts]
        cols = col if isinstance(col, list) else [col] * len(pts)
        b = len(self.v); self.v += [tuple(p) for p in pts]; self.f.append(list(range(b, b + len(pts)))); self.m.append(MATS.index(mat)); self.uv.append(list(uvs)); self.col.append([tuple(c) for c in cols])

    def box(self, c, s, mat, rot=None, col=(1, 1, 1), shade=0.0, uv=None):
        """A box of size s about c, turned by the 3x3 `rot`; shade: how much darker its foot is."""
        c, h = np.asarray(c, dtype=float), np.asarray(s, dtype=float) / 2; rot = np.eye(3) if rot is None else rot
        P = [c + rot @ (h * np.array(k)) for k in [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]]
        lo = np.asarray(col) * (1 - shade)
        for idx in [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]:
            self.face([P[i] for i in idx], mat, uvs=uv, col=[tuple(lo) if i < 4 else tuple(col) for i in idx])

    def bar(self, a, b, w, mat, col=(1, 1, 1)):
        """A square bar w thick from a to b."""
        a, b = np.asarray(a, dtype=float), np.asarray(b, dtype=float); d = b - a; L = np.linalg.norm(d); z = d / L
        x = np.cross(z, (0, 0, 1) if abs(z[2]) < 0.9 else (1, 0, 0)); x /= np.linalg.norm(x); y = np.cross(z, x)
        self.box((a + b) / 2, (w, w, L), mat, rot=np.column_stack([x, y, z]), col=col)

    def hull(self, pts, mat, col=(1, 1, 1), shade=0.25, vary=0.1, top=None, tile=None):
        """The convex shape round some points, in flat faces; darker to its foot, a face a shade its own."""
        pts = np.asarray(pts, dtype=float); H = ConvexHull(pts); z0, z1 = pts[:, 2].min(), pts[:, 2].max(); off = R.random(2) * 9
        for tri, eq in zip(H.simplices, H.equations):
            p = pts[tri]
            if np.dot(np.cross(p[1] - p[0], p[2] - p[0]), eq[:3]) < 0: p = p[::-1]
            k = 1 + (R.random() - 0.5) * vary
            cs = [tuple(np.clip(np.asarray(top if top is not None and eq[2] > 0.6 else col) * k * (1 - shade * (1 - (q[2] - z0) / max(1e-6, z1 - z0)) ** 2), 0, 1)) for q in p]
            self.face(p, mat, col=cs, tile=tile, off=off)

    def decal(self, pts, cell, mat='signs', col=(1, 1, 1), flip=False, part=(0, 0, 1, 1)):
        """A four-cornered patch wearing a cell of the sheet of signs: pts from its lower left, anticlockwise."""
        x, y, w, h = CELLS[cell]; x += part[0] * w; y += part[1] * h; w *= part[2]; h *= part[3]; uv = [(x, 1 - y - h), (x + w, 1 - y - h), (x + w, 1 - y), (x, 1 - y)]
        if flip: uv = [uv[1], uv[0], uv[3], uv[2]]
        self.face(pts, mat, uvs=uv, col=col)

    def take(self, other, move=(0, 0, 0), rot=None, scale=1):
        rot = np.eye(3) if rot is None else rot; b = len(self.v)
        self.v += [tuple(rot @ (np.asarray(p) * scale) + np.asarray(move)) for p in other.v]; self.f += [[i + b for i in f] for f in other.f]; self.m += other.m; self.uv += other.uv; self.col += other.col

    def build(self):
        me = bpy.data.meshes.new(self.name); me.from_pydata(self.v, [], self.f); me.update()
        uv = me.uv_layers.new(name='UVMap'); col = me.color_attributes.new(name='Col', type='BYTE_COLOR', domain='CORNER')
        k = 0
        for fi, poly in enumerate(me.polygons):
            poly.material_index = self.m[fi]
            for j in range(len(self.f[fi])):
                uv.data[k].uv = self.uv[fi][j]; c = self.col[fi][j]; col.data[k].color = (c[0], c[1], c[2], 1); k += 1
        used = sorted(set(self.m)); remap = {m: i for i, m in enumerate(used)}
        for m in used: me.materials.append(MATERIAL[MATS[m]])
        for poly in me.polygons: poly.material_index = remap[poly.material_index]
        me.color_attributes.active_color = col; me.color_attributes.render_color_index = 0
        ob = bpy.data.objects.new(self.name, me); bpy.context.collection.objects.link(ob)
        return ob


def rotz(a):
    c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def rotx(a):
    c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def roty(a):
    c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def boulder(part, size, mat='rock', n=22, col=(0.78, 0.8, 0.84), squash=0.62, top=None, move=(0, 0, 0)):
    """A faceted rock about `size` m across, lying on 0."""
    pts = R.normal(size=(n, 3)); pts /= np.linalg.norm(pts, axis=1)[:, None]; pts *= (0.72 + 0.28 * R.random((n, 1))) * size / 2
    pts[:, 2] *= squash; pts[:, 2] -= pts[:, 2].min() + size * 0.07; pts = pts[pts[:, 2] > -size * 0.2]; pts[:, 2] = np.maximum(pts[:, 2], 0)
    part.hull(pts + np.asarray(move), mat, col=col, top=top, shade=0.3)


def chunk(part, s, mat='concrete', col=(0.8, 0.8, 0.8), move=(0, 0, 0), rot=None, chips=3):
    """A broken block of size s: a box with every corner knocked off (the more `chips`, the deeper) and no face quite true."""
    h = np.asarray(s, dtype=float) / 2; pts = []
    for k in [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]:
        p = h * np.array(k); deep = R.random() < 0.18 + 0.12 * chips
        cut = (R.uniform(0.16, 0.42, 3) if deep else R.uniform(0.03, 0.09, 3)) * 2 * h * (0.5 if k[2] < 0 else 1)
        for ax in range(3):
            q = p.copy(); q[ax] -= np.sign(p[ax]) * cut[ax]; pts.append(q * (1 + R.normal(0, 0.015, 3)))
    pts = np.asarray(pts); pts[:, 2] += h[2]; rot = np.eye(3) if rot is None else rot
    part.hull(pts @ rot.T + np.asarray(move), mat, col=col, shade=0.25, vary=0.1, top=tuple(np.asarray(col) * 1.08))


# ------------------------------------------------------------------ the parts
def stone():
    """The waystone: a leaning monolith of split rock in shards, its rune facing ahead (-Y), light in its clefts."""
    p = Part('stone'); h = STONE_H; grey = (0.74, 0.77, 0.82)  # (made STONE_H m tall: the page makes it the plan's height)
    def shard(base, top, hh, lean, pos, turn=0.0, flat=None):
        # a prism: its foot a ring of points `base` m out, its head `top`, cut aslant; flat: half the width of a level front (-Y)
        n = 7; pts = []
        ang = np.sort(R.uniform(0, 2 * math.pi, n)) if flat is None else np.linspace(-math.pi / 2 + 0.8, 1.5 * math.pi - 0.8, n - 2)
        ring = [(math.cos(a) * (0.75 + 0.35 * R.random()), math.sin(a) * (0.75 + 0.35 * R.random())) for a in ang]
        slope = R.uniform(-0.5, 0.5, 2) * 0.6
        for x, y in ring:
            pts.append((x * base, y * base, 0)); pts.append((x * base * 0.82 + lean[0] * 0.45, y * base * 0.82 + lean[1] * 0.45, hh * 0.45))
            pts.append((x * top + lean[0], y * top + lean[1], hh * (0.93 + (slope[0] * x + slope[1] * y * 0.6) * (0.25 if flat else 1))))
        if flat is not None:  # (the level front: its four corners in one plane, a point up each side on their lines)
            for sx in (-1, 1):
                a, b = np.array([sx * flat * base, -base, 0]), np.array([sx * flat * top + lean[0], -top + lean[1], hh]); pts += [a, a + (b - a) * 0.5, b]
        pts = np.asarray(pts) @ rotz(turn).T + np.asarray(pos)
        p.hull(pts, 'rock', col=grey, shade=0.42, vary=0.16, top=(0.86, 0.9, 0.96))
    B0, T0, LEAN, FL = 2.1, 1.3, (0.35, 0.6), 0.72
    shard(B0, T0, h, LEAN, (0, 0, 0), flat=FL)
    shard(1.4, 0.75, h * 0.74, (-0.6, 0.25), (-2.2, 0.5, 0), turn=0.5)
    shard(1.3, 0.6, h * 0.56, (0.65, -0.1), (2.35, 0.1, 0), turn=-0.4)
    shard(1.1, 0.5, h * 0.37, (0.3, -0.45), (1.8, -1.9, 0), turn=1.1)
    shard(1.0, 0.42, h * 0.27, (-0.4, -0.4), (-1.9, -1.9, 0), turn=2.0)
    shard(1.25, 0.6, h * 0.62, (-0.2, 0.6), (0.3, 2.1, 0), turn=2.7)
    for _ in range(8): boulder(p, R.uniform(0.5, 1.2), move=(R.uniform(-3.3, 3.3), R.uniform(-3.1, 2.6), 0), col=grey)
    # the light in its clefts: bars inside the shards, seen through the gaps between them
    for a, b, w in [((-1.25, -0.9, 0.1), (-0.95, -0.4, h * 0.6), 0.24), ((1.3, -0.95, 0.1), (1.15, -0.4, h * 0.46), 0.22), ((0.1, 1.2, 0.1), (0.25, 1.3, h * 0.5), 0.2), ((-1.4, 0.65, 0.1), (-1.05, 0.7, h * 0.52), 0.2)]:
        p.bar(a, b, w, 'rune')
    # the rune on its level front: a ring, a stroke through it and on down, thin channels to the ground
    M0, M1 = np.array([0, -B0, 0]), np.array([LEAN[0], -T0 + LEAN[1], h]); ux = np.array([1.0, 0, 0]); up = M1 - M0
    nrm = np.cross(ux, up); nrm /= np.linalg.norm(nrm); nrm = nrm if nrm[1] < 0 else -nrm
    def on(u, t): return M0 + up * (t / h) + ux * u + nrm * 0.06  # a point of the front: u m to the side of its middle line, at the height t
    def stroke(pts, w):
        for (u0, t0), (u1, t1) in zip(pts[:-1], pts[1:]):
            d = np.array([u1 - u0, t1 - t0]); d /= np.linalg.norm(d); sd = np.array([-d[1], d[0]]) * w / 2
            p.face([on(u0 - sd[0], t0 - sd[1]), on(u0 + sd[0], t0 + sd[1]), on(u1 + sd[0], t1 + sd[1]), on(u1 - sd[0], t1 - sd[1])][::-1], 'rune')
    cy, r = h * 0.48, 0.78
    stroke([(math.sin(a) * r, cy + math.cos(a) * r) for a in np.linspace(0, 2 * math.pi, 29)], 0.11)
    stroke([(0, cy + r * 2.3), (0, cy - r * 2.6)], 0.09)
    stroke([(0, cy - r * 2.6), (-0.1, cy - r * 3.6), (-0.04, 0.9), (-0.2, 0.05)], 0.055)
    stroke([(-0.62, cy - r * 1.6), (-0.74, 1.6), (-0.62, 0.05)], 0.045); stroke([(0.66, cy + 0.9), (0.74, cy - 1.2), (0.62, 1.0), (0.74, 0.05)], 0.045); stroke([(0.2, h * 0.9), (0.1, cy + r * 2.3)], 0.04)
    # ivy on its shoulder (to its left) and moss low down
    for k, (x, y, z, w, hh, ya) in enumerate([(-2.3, -1.0, h * 0.72, 2.2, 3.8, 0.5), (-1.7, -2.0, h * 0.25, 1.6, 2.2, 0.15), (2.5, -0.8, h * 0.52, 1.6, 2.8, -0.5), (0.45, -1.35, h * 0.99, 2.0, 2.4, 0.0)]):
        c, s = math.cos(ya), math.sin(ya); dx, dy = c * w / 2, s * w / 2
        p.decal([(x - dx, y - dy - 0.12, z - hh), (x + dx, y + dy - 0.12, z - hh), (x + dx, y + dy, z), (x - dx, y - dy, z)], 'ivy', part=(0.25 * (k % 3), 0, 0.5, 1), col=(0.7, 0.74, 0.6))
    return p


def platform():
    """The stone's platform: two rings of worn blocks, a channel of light between them, a paved middle."""
    p = Part('platform'); base = num('stone', 'base') / 2
    def ring(r0, r1, n, hh, gone=0.0):
        for i in range(n):
            if R.random() < gone: continue
            a0, a1 = 2 * math.pi * (i + 0.04) / n, 2 * math.pi * (i + 0.96) / n; h1 = hh * R.uniform(0.7, 1.15); t = R.uniform(-0.03, 0.03, 2)
            pts = []
            for a in (a0, (a0 + a1) / 2, a1):
                for rr in (r0 + R.uniform(0, 0.06), r1 - R.uniform(0, 0.08)):
                    pts.append((math.cos(a) * rr, math.sin(a) * rr, -0.1)); pts.append((math.cos(a) * rr, math.sin(a) * rr, h1 + t[0] * math.cos(a) * rr + t[1] * math.sin(a) * rr))
            p.hull(pts, 'rock', col=(0.7, 0.74, 0.8), shade=0.2, vary=0.14, top=(0.82, 0.86, 0.92))
    ring(base * 0.46, base * 0.66, 12, 0.6); ring(base * 0.8, base * 1.02, 17, 0.2, gone=0.06)
    # the channel between the rings: light (the page lays its glow on the ground round it)
    n = 40; r0, r1 = base * 0.67, base * 0.795
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        p.face([(math.cos(a0) * r0, math.sin(a0) * r0, 0.34), (math.cos(a1) * r0, math.sin(a1) * r0, 0.34), (math.cos(a1) * r1, math.sin(a1) * r1, 0.16), (math.cos(a0) * r1, math.sin(a0) * r1, 0.16)], 'rune')
        p.face([(math.cos(a0) * base * 0.47, math.sin(a0) * base * 0.47, 0.2), (math.cos(a1) * base * 0.47, math.sin(a1) * base * 0.47, 0.2), (0, 0, 0.24)], 'rock', col=(0.5, 0.53, 0.58))
    return p


def hall():
    """The port's hall: a concrete shed of panels; its front (+X, to the road) with a band of broken windows, a
    roller shutter, the mural QUIET HARBOR, ivy from the roof; it runs along Y (ahead: -Y)."""
    p = Part('hall'); L, D, Hh = num('hall', 'len'), num('hall', 'deep'), num('hall', 'h'); x1 = D / 2; wall = (0.66, 0.66, 0.72)
    # the body in panels (each a shade its own), a plinth, a parapet
    n = 6
    for i in range(n):
        y0, y1 = -L / 2 + L * i / n, -L / 2 + L * (i + 1) / n
        for z0, z1 in ((0, 4.9), (4.9, 9.8), (9.8, Hh)):
            k = R.uniform(0.86, 1.04); c = tuple(np.asarray(wall) * k)
            p.box((0, (y0 + y1) / 2, (z0 + z1) / 2), (D - 0.02 * ((i + int(z0)) % 2), y1 - y0 - 0.05, z1 - z0 - 0.05), 'concrete', col=c, shade=0.2 if z0 == 0 else 0.04)
    p.box((0, 0, Hh + 0.2), (D + 0.5, L + 0.5, 0.4), 'concrete', col=(0.5, 0.5, 0.56)); p.box((0, 0, 0.3), (D + 0.3, L + 0.3, 0.6), 'concrete', col=(0.45, 0.45, 0.5))
    f = x1 + 0.03
    def front(y0, y1, z0, z1, cell, out=0.0, **kw):  # a patch on the front, from y0 (nearer her) to y1
        p.decal([(f + out, y1, z0), (f + out, y0, z0), (f + out, y0, z1), (f + out, y1, z1)], cell, **kw)
    # the band of broken windows under the roof, and a lower row of small ones; rust running down from them
    for y in np.arange(L / 2 - 1.2, -L / 2 + 5.2, -5.0): front(y, y - 5.0, Hh - 4.0, Hh - 1.4, 'windows')
    for y in np.arange(L / 2 - 2.0, -L / 2 + 3, -3.0):
        if R.random() < 0.7: front(y, y - 1.4, Hh - 4.0 - R.uniform(2.5, 4.5), Hh - 4.02, 'streaks', out=0.01, col=(0.8, 0.7, 0.6))
    # the mural by its near end (she sees it past the stone), the shutter further on (a frame round it), claw marks across
    front(L / 2 - 0.7, L / 2 - 5.9, 1.6, 7.8, 'mural', out=0.01)
    s0, s1 = L / 2 - 6.5, L / 2 - 10.5
    front(s0, s1, 0.25, 5.2, 'shutter', out=-0.14)
    for y in (s0 + 0.15, s1 - 0.15): p.box((f - 0.02, y, 2.7), (0.3, 0.3, 5.4), 'concrete', col=(0.42, 0.42, 0.47))
    p.box((f - 0.02, (s0 + s1) / 2, 5.35), (0.3, s0 - s1 + 0.6, 0.34), 'concrete', col=(0.42, 0.42, 0.47))
    # a pipe down the wall, a cable; ivy hanging from the roof's edge in three places, moss at its foot
    p.bar((f + 0.12, L / 2 - 6.2, 0), (f + 0.12, L / 2 - 6.2, Hh), 0.2, 'rust', col=(0.7, 0.6, 0.55))
    for y, w, hh in ((L / 2 + 0.3, 2.2, 6.5), (L / 2 - 5.6, 2.6, 5.0), (-L / 2 + 3.4, 3.2, 7.0)):
        p.decal([(f + 0.22, y - w, Hh + 0.35 - hh), (f + 0.1, y, Hh + 0.35 - hh), (f + 0.1, y, Hh + 0.35), (f + 0.1, y - w, Hh + 0.35)], 'ivy', col=(0.72, 0.76, 0.62))
    for y in np.arange(L / 2 - 0.5, -L / 2 + 2, -2.6): p.decal([(f + 0.02, y - 2.4, 0), (f + 0.02, y, 0), (f + 0.02, y, 1.1), (f + 0.02, y - 2.4, 1.1)], 'moss', col=(0.8, 0.9, 0.7))
    # its near end (+Y: she sees it as she begins): a door, small windows, ivy on its corner
    e = L / 2 + 0.03
    p.decal([(x1 - 0.4, e, 8.6), (x1 - D + 0.4, e, 8.6), (x1 - D + 0.4, e, 11.2), (x1 - 0.4, e, 11.2)], 'windows')
    p.box((x1 - D / 2, e, 1.25), (1.5, 0.12, 2.5), 'rust', col=(0.5, 0.45, 0.45))
    p.decal([(x1 + 0.1, e + 0.1, Hh - 6.5), (x1 - 3.8, e + 0.1, Hh - 6.5), (x1 - 3.8, e + 0.02, Hh + 0.3), (x1 + 0.1, e + 0.02, Hh + 0.3)], 'ivy', col=(0.72, 0.76, 0.62))
    return p


def ferry():
    """The ferry's wreck: its bow ahead (-Y), keel on 0 (the page lists it and sinks it into the shallows)."""
    p = Part('ferry'); L, Wd, Hh = num('ferry', 'len'), num('ferry', 'wide'), num('ferry', 'h'); D = 8.4
    NS, NV = 30, 7
    def beam(s): return (Wd / 2) * (0.8 + 0.2 * min(1, s / 0.14)) * (1 if s < 0.6 else max(0.0, 1 - ((s - 0.6) / 0.4) ** 2.1))
    def deck(s): return D + 1.9 * max(0, (s - 0.72) / 0.28) ** 2 + 0.5 * max(0, (0.12 - s) / 0.12)
    prof = [(0.0, 0.0), (0.5, 0.06), (0.88, 0.22), (0.95, 0.45), (0.97, 0.7), (1.0, 1.0), (1.02, 1.08)][:NV]  # (share of the beam, share of the deck's height)
    def pt(s, v, side, out=0.0):
        b, d = beam(s), deck(s); fx, fz = prof[v] if isinstance(v, int) else v
        rake = 5.5 * fz * max(0, (s - 0.7) / 0.3) ** 1.5; flare = 1 + 0.12 * fz * max(0, (s - 0.55) / 0.45)
        return np.array([side * (b * fx * flare + out), L / 2 - s * L - rake, d * fz])
    def hue(z):  # the hull's paint by height: anti-fouling red-brown, a dark boot line, rusty white
        return (0.36, 0.2, 0.2) if z < 3.3 else (0.16, 0.18, 0.24) if z < 3.75 else (0.9, 0.9, 0.92)
    for side in (-1, 1):
        for i in range(NS):
            s0, s1 = i / NS, (i + 1) / NS
            for v in range(NV - 1):
                q = [pt(s0, v, side), pt(s1, v, side), pt(s1, v + 1, side), pt(s0, v + 1, side)]
                if side < 0: q = q[::-1]
                zc = sum(a[2] for a in q) / 4; k = R.uniform(0.9, 1.05)
                p.face(q, 'hull', uvs=[(a[1] / TILE['hull'], a[2] / TILE['hull']) for a in q], col=tuple(np.asarray(hue(zc)) * k))
    for i in range(NS):  # the deck, the stern's flat end
        s0, s1 = i / NS, (i + 1) / NS; q = [pt(s0, NV - 2, -1), pt(s1, NV - 2, -1), pt(s1, NV - 2, 1), pt(s0, NV - 2, 1)]
        p.face(q, 'rust', col=(0.5, 0.48, 0.46), tile=3)
    for v in range(NV - 1): p.face([pt(0, v, 1), pt(0, v, -1), pt(0, v + 1, -1), pt(0, v + 1, 1)], 'hull', col=hue(deck(0) * (prof[v][1] + prof[v + 1][1]) / 2), tile=7)
    # patches on its sides: the name by the bow, holes, rust running down
    def side_patch(s0, s1, z0, z1, cell, side, out=0.07, col=(1, 1, 1), flip=None):
        f0, f1 = z0 / deck((s0 + s1) / 2), z1 / deck((s0 + s1) / 2); n = max(1, int(abs(s1 - s0) * 40))
        for k in range(n):
            a, b = s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n
            q = [pt(a, (0.96 + 0.04 * f0, f0), side, out), pt(b, (0.96 + 0.04 * f0, f0), side, out), pt(b, (0.96 + 0.04 * f1, f1), side, out), pt(a, (0.96 + 0.04 * f1, f1), side, out)]
            p.decal(q, cell, col=col, part=(k / n, 0, 1 / n, 1))  # (s0 is the patch's left as one looks at that side)
    for side in (-1, 1):
        side_patch(0.56, 0.86, 5.0, 7.6, 'seaferry', side) if side < 0 else side_patch(0.86, 0.56, 5.0, 7.6, 'seaferry', side)
        for s, z, w, c in ((0.45, 4.6, 0.06, 'hole0'), (0.69, 3.6, 0.05, 'hole1'), (0.26, 5.6, 0.045, 'hole1'), (0.9, 6.9, 0.03, 'hole0')):
            side_patch(*((s, s + w) if side < 0 else (s + w, s)), z - w * L * 0.5, z + w * L * 0.5, c, side, out=0.09)
        for s in np.arange(0.06, 0.9, 0.07): side_patch(*((s, s + 0.035) if side < 0 else (s + 0.035, s)), R.uniform(3.4, 5.0), D * 0.98, 'streaks', side, out=0.06, col=(0.85, 0.75, 0.7))
    white = (0.86, 0.87, 0.9)
    def house(s0, s1, wshare, z0, z1, windows=True, col=white):
        y0, y1 = L / 2 - s0 * L, L / 2 - s1 * L; w = Wd * wshare
        p.box((0, (y0 + y1) / 2, (z0 + z1) / 2), (w, abs(y1 - y0), z1 - z0), 'hull', col=tuple(np.asarray(col) * R.uniform(0.9, 1.0)), shade=0.12)
        if not windows: return
        for side in (-1, 1):
            x = side * (w / 2 + 0.04); yy = y0
            while yy - 5.2 > y1:
                q = [(x, yy - 0.3, z0 + 0.9), (x, yy - 5.0, z0 + 0.9), (x, yy - 5.0, z1 - 0.5), (x, yy - 0.3, z1 - 0.5)]
                p.decal(q if side < 0 else [q[1], q[0], q[3], q[2]], 'windows'); yy -= 5.0
        q = [(-w / 2 + 0.3, y1 - 0.04, z0 + 0.9), (w / 2 - 0.3, y1 - 0.04, z0 + 0.9), (w / 2 - 0.3, y1 - 0.04, z1 - 0.5), (-w / 2 + 0.3, y1 - 0.04, z1 - 0.5)]
        p.decal(q, 'windows', part=(0, 0, min(1, w / 9), 1))
    house(0.1, 0.66, 0.84, D, D + 2.9); house(0.16, 0.6, 0.7, D + 2.9, D + 5.6); house(0.46, 0.6, 0.6, D + 5.6, D + 8.0)
    p.box((0, L / 2 - 0.53 * L, D + 8.1), (Wd * 0.76, 0.16 * L, 0.2), 'hull', col=(0.7, 0.7, 0.74))  # the bridge's wings
    # the funnel, the mast with its yard and stays, the rails round the decks
    fy = L / 2 - 0.3 * L
    for k in range(8):
        a0, a1 = 2 * math.pi * k / 8, 2 * math.pi * (k + 1) / 8; r0, r1 = 1.9, 1.5
        q = [(math.cos(a0) * r0, fy + math.sin(a0) * r0 * 1.4, D + 5.6), (math.cos(a1) * r0, fy + math.sin(a1) * r0 * 1.4, D + 5.6), (math.cos(a1) * r1, fy + 0.8 + math.sin(a1) * r1 * 1.4, D + 10.2), (math.cos(a0) * r1, fy + 0.8 + math.sin(a0) * r1 * 1.4, D + 10.2)]
        p.face(q, 'hull', col=[(0.5, 0.16, 0.14)] * 2 + [(0.12, 0.12, 0.14)] * 2, tile=5)
    my = L / 2 - 0.52 * L; top = Hh + 1.5
    p.bar((0, my, D + 8.0), (0.5, my - 0.6, top), 0.26, 'rust', col=(0.5, 0.5, 0.55)); p.bar((-2.4, my - 0.4, top - 2.4), (3.0, my - 0.4, top - 2.2), 0.14, 'rust', col=(0.5, 0.5, 0.55))
    for x, y in ((-Wd * 0.3, my + 9), (Wd * 0.3, my + 9), (0, my - 17)): p.bar((0.4, my - 0.5, top - 0.6), (x, y, D + 5.8 if y > my else deck(0.75)), 0.05, 'dark')
    def rails(pts, hh=1.05):
        for a, b in zip(pts[:-1], pts[1:]):
            a, b = np.asarray(a, dtype=float), np.asarray(b, dtype=float)
            for z in (hh, hh * 0.5): p.bar(a + (0, 0, z), b + (0, 0, z), 0.06, 'rust', col=(0.75, 0.75, 0.78))
            p.bar(a, a + (0, 0, hh), 0.07, 'rust', col=(0.75, 0.75, 0.78))
    for side in (-1, 1):
        rails([pt(s, (1.0, 1.0), side) for s in np.linspace(0.62, 0.985, 12)]); rails([pt(s, (1.0, 1.0), side) for s in np.linspace(0.0, 0.1, 4)])
        rails([(side * Wd * 0.35, L / 2 - s * L, D + 5.6) for s in np.linspace(0.16, 0.46, 7)])
    return p


def gate():
    """The QUARANTINE gate: two lattice legs, a lattice beam over the road, the board hung from it (facing +Y: her)."""
    p = Part('gate'); legs = num('gate', 'legs'); W = legs[1] - legs[0]; Hh = num('gate', 'h'); c = (0.66, 0.56, 0.52)
    def tower(x):
        s = 0.45
        for dx in (-s, s):
            for dy in (-s, s): p.bar((x + dx * 1.25, dy * 1.25, 0), (x + dx, dy, Hh), 0.13, 'rust', col=c)
        zs = np.arange(0.2, Hh, 1.3)
        for i, z in enumerate(zs[:-1]):
            z1 = zs[i + 1]; k0, k1 = 1.25 - 0.25 * z / Hh, 1.25 - 0.25 * z1 / Hh
            for a, b in (((-s, -s), (s, -s)), ((s, -s), (s, s)), ((s, s), (-s, s)), ((-s, s), (-s, -s))):
                if i % 2: a, b = b, a
                p.bar((x + a[0] * k0, a[1] * k0, z), (x + b[0] * k1, b[1] * k1, z1), 0.07, 'rust', col=c)
    tower(-W / 2); tower(W / 2)
    # the beam: four chords and diagonals; it sags and one end has dropped a little
    def sag(x): return Hh - 0.5 - 0.35 * (1 - (2 * x / W) ** 2) + 0.25 * x / W
    xs = np.linspace(-W / 2 - 0.6, W / 2 + 0.6, 13)
    for x0, x1 in zip(xs[:-1], xs[1:]):
        for dy in (-0.45, 0.45):
            p.bar((x0, dy, sag(x0)), (x1, dy, sag(x1)), 0.12, 'rust', col=c); p.bar((x0, dy, sag(x0) + 1.0), (x1, dy, sag(x1) + 1.0), 0.12, 'rust', col=c)
            p.bar((x0, dy, sag(x0)), (x1, dy, sag(x1) + 1.0), 0.06, 'rust', col=c)
        p.bar((x0, -0.45, sag(x0) + 1.0), (x1, 0.45, sag(x1) + 1.0), 0.06, 'rust', col=c); p.bar((x0, -0.45, sag(x0)), (x0, 0.45, sag(x0)), 0.06, 'rust', col=c)
    # the board, hung a little askew on two chains; torn flags under the beam
    bw, bh, tilt = 7.4, 3.0, -0.05; cx, cz = -1.2, sag(-1.2) - 0.55 - bh / 2
    def bp(u, v): return (cx + u * math.cos(tilt) - v * math.sin(tilt), 0.52, cz + u * math.sin(tilt) + v * math.cos(tilt))
    p.decal([bp(bw / 2, -bh / 2), bp(-bw / 2, -bh / 2), bp(-bw / 2, bh / 2), bp(bw / 2, bh / 2)], 'quarantine')
    q = [bp(-bw / 2, -bh / 2), bp(bw / 2, -bh / 2), bp(bw / 2, bh / 2), bp(-bw / 2, bh / 2)]; p.face([(a[0], 0.5, a[2]) for a in q], 'rust', col=(0.4, 0.34, 0.3))
    for u in (-bw * 0.4, bw * 0.4): a = bp(u, bh / 2); p.bar(a, (a[0], 0.45, sag(a[0])), 0.05, 'dark')
    for x in (3.4, 4.5, 5.6, 6.5, -6.4, -5.5):
        z = sag(x) - 0.05; hh = R.uniform(1.2, 2.0)
        p.decal([(x + 0.4, 0.5, z - hh), (x - 0.4, 0.5, z - hh), (x - 0.4, 0.5, z), (x + 0.4, 0.5, z)], 'flag')
    p.bar((W / 2 - 2.5, 0.4, sag(W / 2 - 2.5)), (W / 2 - 3.6, 0.5, sag(0) - 2.6), 0.07, 'rust', col=c)  # a bar hanging loose
    return p


def lamp():
    """A street lamp: a rusty post, its arm bent ahead (-Y), a dish head with the light under it."""
    p = Part('lamp'); Hh = num('lamps', 'h'); c = (0.7, 0.58, 0.5); n = 6
    def tube(pts, r):
        for (a, b) in zip(pts[:-1], pts[1:]): p.bar(a, b, r * 2, 'rust', col=c)
    tube([(0, 0, 0), (0, 0.02, Hh * 0.5), (0.03, 0.0, Hh - 1.0)], 0.1)
    arc = [(0.03, -1.1 * math.sin(t), Hh - 1.0 + 1.0 * (1 - math.cos(t)) * 0.9) for t in np.linspace(0, math.pi / 2, n)]
    tube(arc + [(0.03, -1.9, Hh - 0.1)], 0.07)
    hx, hy, hz = 0.03, -2.2, Hh - 0.16
    pts = [(hx + math.cos(a) * 0.55, hy + math.sin(a) * 0.55, hz - 0.18) for a in np.linspace(0, 2 * math.pi, 9)[:-1]] + [(hx + math.cos(a) * 0.2, hy + math.sin(a) * 0.2, hz + 0.1) for a in np.linspace(0, 2 * math.pi, 9)[:-1]]
    p.hull(pts, 'rust', col=(0.42, 0.4, 0.42), shade=0, vary=0.05)
    ring = [(hx + math.cos(a) * 0.4, hy + math.sin(a) * 0.4, hz - 0.2) for a in np.linspace(0, 2 * math.pi, 9)[:-1]]
    p.face(ring[::-1], 'lamp')
    p.box((0, 0, 0.25), (0.4, 0.4, 0.5), 'concrete', col=(0.5, 0.5, 0.54))
    return p


def barrier():
    """A striped concrete barrier: `len` m along Y, worn stripes on both sides."""
    p = Part('barrier'); L, Wd, Hh = num('barriers', 'len'), num('barriers', 'wide'), num('barriers', 'h'); c = (0.74, 0.74, 0.76)
    prof = [(-Wd / 2, 0), (-Wd / 2, 0.2), (-Wd * 0.24, 0.5), (-Wd * 0.16, Hh), (Wd * 0.16, Hh), (Wd * 0.24, 0.5), (Wd / 2, 0.2), (Wd / 2, 0)]
    for (a, b) in zip(prof[:-1], prof[1:]):
        q = [(a[0], L / 2, a[1]), (a[0], -L / 2, a[1]), (b[0], -L / 2, b[1]), (b[0], L / 2, b[1])]
        steep = abs(b[1] - a[1]) > 0.25
        if steep and abs(a[0]) > 0.1: p.decal(q if a[0] > 0 else [q[0], q[1], q[2], q[3]], 'stripes', flip=a[0] > 0)
        else: p.face(q, 'concrete', col=c if b[1] >= a[1] or True else c)
    for y in (L / 2, -L / 2):
        q = [(x, y, z) for x, z in prof]; p.face(q if y < 0 else q[::-1], 'concrete', col=(0.6, 0.6, 0.63))
    return p


def yard():
    """The low wall before the hall with its chain-link fence and barbed wire: along Y, its face to +X (the road)."""
    p = Part('yard'); Y = dict(re.findall(r'(\w+):\s*(-?[\d.]+)', re.search(r'yard:\s*\{(.*?)\}', CFG, re.S).group(1))); fr, to = num('yard', 'from'), num('yard', 'to')
    L = math.hypot(to[0] - fr[0], to[1] - fr[1]); w, hh, fh = float(Y['w']), float(Y['h']), float(Y['fence']); n = max(1, round(L / 3.4))
    for i in range(n):
        y0, y1 = L / 2 - L * i / n, L / 2 - L * (i + 1) / n; k = R.uniform(0.86, 1.02); top = hh * R.uniform(0.9, 1.0)
        if i == n - 2: top = hh * 0.55  # (one panel broken low)
        p.box((0, (y0 + y1) / 2, top / 2), (w, abs(y1 - y0) - 0.06, top), 'concrete', col=(0.7 * k, 0.7 * k, 0.74 * k), shade=0.25)
        p.bar((0, y0, 0), (0, y0, fh), 0.08, 'rust', col=(0.6, 0.55, 0.52))
        if i != n - 2:
            for x in (0.03,):
                p.decal([(x, y0, hh * 0.9), (x, y1, hh * 0.9), (x, y1, fh + 0.1), (x, y0, fh + 0.1)], 'fence'); p.decal([(x - 0.06, y1, hh * 0.9), (x - 0.06, y0, hh * 0.9), (x - 0.06, y0, fh + 0.1), (x - 0.06, y1, fh + 0.1)], 'fence')
    p.decal([(w / 2 + 0.02, L / 2 - 8.0, 0.15), (w / 2 + 0.02, L / 2 - 6.6, 0.15), (w / 2 + 0.02, L / 2 - 6.6, 1.4), (w / 2 + 0.02, L / 2 - 8.0, 1.4)], 'graffiti')
    for y in np.arange(L / 2 - 0.3, -L / 2 + 2, -3.1): p.decal([(w / 2 + 0.03, y - 2.2, 0), (w / 2 + 0.03, y, 0), (w / 2 + 0.03, y, 0.8), (w / 2 + 0.03, y - 2.2, 0.8)], 'moss', col=(0.8, 0.9, 0.7))
    return p


def board(name):
    """A sign on two posts, its face ahead (-Y), standing on 0 (the page leans it)."""
    p = Part(name); w, hh, foot = num('boards', name); c = (0.6, 0.52, 0.48)
    for x in (-w * 0.42, w * 0.42): p.bar((x, 0.08, -0.3), (x, 0.08, foot + hh + 0.15), 0.14 if w > 3 else 0.09, 'rust', col=c)
    p.decal([(-w / 2, 0, foot), (w / 2, 0, foot), (w / 2, 0, foot + hh), (-w / 2, 0, foot + hh)], name)
    q = [(w / 2, 0.03, foot), (-w / 2, 0.03, foot), (-w / 2, 0.03, foot + hh), (w / 2, 0.03, foot + hh)]; p.face(q, 'rust', col=(0.45, 0.4, 0.38))
    if w > 3: p.bar((-w * 0.42, 0.12, foot + hh * 0.5), (-w * 0.2, 1.5, -0.2), 0.1, 'rust', col=c)  # (a prop behind the big one)
    return p


def drum():
    p = Part('drum'); n = 12; r, hh = 0.3, 0.92
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; x, y, w, h_ = CELLS['drum']
        uv = [(x + w * i / n, 1 - y - h_), (x + w * (i + 1) / n, 1 - y - h_), (x + w * (i + 1) / n, 1 - y), (x + w * i / n, 1 - y)]
        p.face([(math.cos(a0) * r, math.sin(a0) * r, 0), (math.cos(a1) * r, math.sin(a1) * r, 0), (math.cos(a1) * r, math.sin(a1) * r, hh), (math.cos(a0) * r, math.sin(a0) * r, hh)], 'signs', uvs=uv, col=[(0.7, 0.7, 0.7)] * 2 + [(1, 1, 1)] * 2)
    p.face([(math.cos(a) * r, math.sin(a) * r, hh - 0.03) for a in np.linspace(0, 2 * math.pi, n + 1)[:-1]], 'rust', col=(0.55, 0.5, 0.48))
    return p


def pier():
    """A pier of the broken overpass with its cap beam (the deck lies on it at `top`)."""
    p = Part('pier'); top, s, wide = num('ruins', 'top'), num('ruins', 'pier'), num('ruins', 'wide'); c = (0.62, 0.63, 0.68)
    p.box((0, 0, (top - 2.2) / 2), (s, s * 0.8, top - 2.2), 'concrete', col=c, shade=0.3); chunk(p, (wide * 0.92, s * 1.05, 1.5), col=c, move=(0, 0, top - 2.2), chips=2)
    return p


def deck(name, L, broken):
    """A piece of the overpass's deck `L` m long along Y, its top at 0; broken: its far end (-Y) torn off, rebar out."""
    p = Part(name); wide = num('ruins', 'wide'); t = 1.3; c = (0.6, 0.61, 0.66)
    if not broken:
        p.box((0, 0, -t / 2), (wide, L, t), 'concrete', col=c)
    else:
        n = 6
        for i in range(n):  # (strips of unequal length: a torn edge)
            x0, x1 = -wide / 2 + wide * i / n, -wide / 2 + wide * (i + 1) / n; l = L * R.uniform(0.55, 1.0)
            p.box(((x0 + x1) / 2, L / 2 - l / 2, -t / 2), (x1 - x0, l, t), 'concrete', col=tuple(np.asarray(c) * R.uniform(0.85, 1.0)))
            for _ in range(2):
                x = R.uniform(x0 + 0.1, x1 - 0.1); p.bar((x, L / 2 - l, -t * R.uniform(0.2, 0.8)), (x + R.uniform(-0.3, 0.3), L / 2 - l - R.uniform(0.6, 1.8), -t * 0.5 - R.uniform(0.2, 1.2)), 0.05, 'rust', col=(0.5, 0.4, 0.36))
    for x in (-wide / 2 + 0.2, wide / 2 - 0.2):  # the parapets
        l = L if not broken else L * 0.6; p.box((x, L / 2 - l / 2, 0.45), (0.3, l, 0.9), 'concrete', col=(0.55, 0.56, 0.6))
    return p


def rail():
    """A piece of the iron fence along the sea side, 4 m along Y, some bars bent or gone."""
    p = Part('rail'); hh = num('rail', 'h'); c = (0.36, 0.34, 0.36)
    for y in (-2, 2): p.bar((0, y, 0), (0, y, hh + 0.15), 0.1, 'rust', col=c)
    p.bar((0, -2, hh), (0, 2, hh), 0.06, 'rust', col=c); p.bar((0, -2, 0.25), (0, 2, 0.25), 0.06, 'rust', col=c)
    for y in np.arange(-1.7, 1.8, 0.34):
        if R.random() < 0.2: continue
        b = R.normal(0, 0.06); p.bar((0, y, 0.25), (b, y + b, hh + 0.12), 0.035, 'rust', col=c)
    return p


def small():
    out = []
    for k in range(3):
        p = Part(f'rock{k}'); boulder(p, 1.0, n=20 + 4 * k, squash=(0.6, 0.75, 0.5)[k], col=(0.7, 0.72, 0.76), top=(0.8, 0.83, 0.88)); out.append(p)
        p = Part(f'block{k}'); chunk(p, ((1.0, 0.62, 0.6), (1.0, 0.7, 0.45), (1.0, 0.55, 0.75))[k], col=(0.72, 0.72, 0.75), rot=roty((0.08, -0.12, 0.2)[k]) @ rotx((0.05, 0.1, -0.06)[k]), chips=3 + k)
        if k == 1: p.bar((0.3, 0.1, 0.4), (0.75, 0.2, 0.75), 0.03, 'rust', col=(0.5, 0.4, 0.36)); p.bar((0.35, -0.1, 0.4), (0.8, -0.2, 0.55), 0.03, 'rust', col=(0.5, 0.4, 0.36))
        out.append(p)
    p = Part('can'); n = 8; r, hh = 0.035, 0.12; x, y, w, h_ = CELLS['can']
    for i in range(n):  # (lying on its side, along Y)
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        uv = [(x + w * i / n, 1 - y - h_), (x + w * (i + 1) / n, 1 - y - h_), (x + w * (i + 1) / n, 1 - y), (x + w * i / n, 1 - y)]
        p.face([(math.cos(a0) * r, -hh / 2, r + math.sin(a0) * r), (math.cos(a1) * r, -hh / 2, r + math.sin(a1) * r), (math.cos(a1) * r, hh / 2, r + math.sin(a1) * r), (math.cos(a0) * r, hh / 2, r + math.sin(a0) * r)][::-1], 'signs', uvs=uv[::-1])
    out.append(p)
    p = Part('paper'); p.decal([(-0.22, -0.2, 0.012), (0.22, -0.2, 0.03), (0.22, 0.2, 0.012), (-0.22, 0.2, 0.02)], 'paper'); out.append(p)
    p = Part('tuft')
    for a in (0, math.pi / 3, 2 * math.pi / 3):
        c, s = math.cos(a) * 0.5, math.sin(a) * 0.5; p.decal([(-c, -s, 0), (c, s, 0), (c, s, 1), (-c, -s, 1)], 'grass', col=[(0.55, 0.6, 0.5)] * 2 + [(1, 1, 1)] * 2)
    out.append(p)
    return out


bpy.ops.wm.read_factory_settings(use_empty=True)
MATERIAL = {}
for m in MATS:
    mat = bpy.data.materials.new(m); mat.use_nodes = True; MATERIAL[m] = mat
parts = [stone(), platform(), hall(), ferry(), gate(), lamp(), barrier(), yard(), board('danger'), board('noentry'), drum(), pier(), deck('deckMid', num('ruins', 'every'), False), deck('deckStub', 9, True), rail()] + small()
tris = 0
for p in parts:
    ob = p.build(); n = sum(len(f) - 2 for f in p.f); tris += n
    print(f'{p.name:10s} {n:6d} triangles')
print('all', tris, 'triangles')
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True, export_texcoords=True, export_normals=True, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False, export_cameras=False, export_lights=False)
print(OUT, os.path.getsize(OUT) // 1024, 'KB')

# ---- pictures of the parts (--shots): each alone, by Cycles on the processor, into tools/headless/out/harbour/models/
if '--shots' in sys.argv:
    TEX = os.path.join(ROOT, 'assets', 'tex', 'harbour'); SHOTS = os.path.join(ROOT, 'tools', 'headless', 'out', 'harbour', 'models'); os.makedirs(SHOTS, exist_ok=True)
    for name, mat in MATERIAL.items():
        nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = 0.85
        col = nt.nodes.new('ShaderNodeVertexColor'); col.layer_name = 'Col'
        file = os.path.join(TEX, 'signs.webp' if name == 'signs' else name + '.jpg')
        if name in ('rune', 'lamp'):
            bsdf.inputs['Emission Color'].default_value = (0.1, 1, 0.8, 1) if name == 'rune' else (1, 0.8, 0.4, 1); bsdf.inputs['Emission Strength'].default_value = 6
        elif name == 'dark': bsdf.inputs['Base Color'].default_value = (0.02, 0.02, 0.03, 1)
        elif os.path.exists(file):
            img = nt.nodes.new('ShaderNodeTexImage'); img.image = bpy.data.images.load(file); mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1
            nt.links.new(img.outputs['Color'], mix.inputs[6]); nt.links.new(col.outputs['Color'], mix.inputs[7]); nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
            if name == 'signs': nt.links.new(img.outputs['Alpha'], bsdf.inputs['Alpha'])
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'; sc.render.resolution_x, sc.render.resolution_y = 720, 540; sc.render.image_settings.file_format = 'JPEG'
    world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True; world.node_tree.nodes['Background'].inputs[0].default_value = (0.35, 0.42, 0.6, 1); world.node_tree.nodes['Background'].inputs[1].default_value = 0.7
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (0.9, 0, 0.6); sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    only = [a.split('=')[1].split(',') for a in sys.argv if a.startswith('--only=')]
    obs = [o for o in sc.objects if o.type == 'MESH']
    for ob in obs:
        if only and ob.name not in only[0]: continue
        for o in obs: o.hide_render = o is not ob
        P = np.array([ob.matrix_world @ v.co for v in ob.data.vertices]); lo, hi = P.min(0), P.max(0); c = (lo + hi) / 2; size = float(np.linalg.norm(hi - lo))
        # (seen from ahead and to the side, a little from above: as she comes to it)
        d = np.array({'ferry': [0.85, -0.45, 0.22], 'stone': [0.25, -0.95, 0.12], 'danger': [0.2, -0.95, 0.15], 'noentry': [0.2, -0.95, 0.15], 'gate': [0.2, 0.95, 0.05], 'hall': [0.9, 0.42, 0.12]}.get(ob.name, [0.55, -0.8, 0.3])); d /= np.linalg.norm(d)
        pos = c + d * size * 1.15; cam.location = pos; look = c - pos
        cam.rotation_euler = (math.atan2(math.hypot(look[0], look[1]), -look[2]), 0, math.atan2(look[0], -look[1]) * -1 + math.pi) if False else (math.acos(-look[2] / np.linalg.norm(look)), 0, math.atan2(look[1], look[0]) - math.pi / 2)
        sc.render.filepath = os.path.join(SHOTS, ob.name + '.jpg'); bpy.ops.render.render(write_still=True)
    print('pictures:', SHOTS)
