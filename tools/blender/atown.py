# The models of the abandoned town by the Tract, built from numbers:  python3 tools/blender/atown.py [out.glb] [--shots]
#   out: assets/models/atown/atown.glb, one file of named parts (client/atown-view.js puts each where shared/atown.js
#   says): fountain, tower, car, rubble0..2, truss, keepout, name, barrier, lamp.
# Needs Blender's module and SciPy (pip install bpy scipy). Sizes are read from shared/config/atown.js, the cells of the
# sheet of signs from assets/tex/atown/signs.json (tools/textures/atown-tex.py: run it first).
# A part carries no picture: each face names its material (concrete, rust, rubble, planks, tiles, signs, dark) and has
# its place in that material's picture (uv) and a tint (the vertex colour: dirt towards the ground, a face a shade its
# own); the page gives the materials their pictures. Blender's -Y is a part's «ahead» (the game's yaw), +X its left,
# Z up; every part stands on 0 with its middle over 0. The heap of faces (Part) is the ruined port's (harbour.py).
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
OUT = args[0] if args else os.path.join(ROOT, 'assets', 'models', 'atown', 'atown.glb')
CFG = open(os.path.join(ROOT, 'shared', 'config', 'atown.js')).read()
CELLS = json.load(open(os.path.join(ROOT, 'assets', 'tex', 'atown', 'signs.json')))
R = np.random.default_rng(996)
MATS = ['concrete', 'rust', 'rubble', 'planks', 'tiles', 'signs', 'dark']
TILE = {'concrete': 3.2, 'rust': 1.8, 'rubble': 2.4, 'planks': 2.0, 'tiles': 2.6}  # m a picture is laid over


def num(part, key):
    """A number (or a list of numbers) of a part of the config: `part: { ... key: value ...}`."""
    m = re.search(r'\b' + part + r':\s*\{(.*?)\}', CFG, re.S)
    return json.loads(re.search(r'\b' + key + r':\s*(\[[^\]]*\]|-?[\d.]+)', m.group(1)).group(1))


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

    def box(self, c, s, mat, rot=None, col=(1, 1, 1), shade=0.0):
        """A box of size s about c, turned by the 3x3 `rot`; shade: how much darker its foot is."""
        c, h = np.asarray(c, dtype=float), np.asarray(s, dtype=float) / 2; rot = np.eye(3) if rot is None else rot
        P = [c + rot @ (h * np.array(k)) for k in [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]]
        lo = np.asarray(col) * (1 - shade)
        for idx in [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]:
            self.face([P[i] for i in idx], mat, col=[tuple(lo) if i < 4 else tuple(col) for i in idx])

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

    def decal(self, pts, cell, col=(1, 1, 1)):
        """A four-cornered patch wearing a cell of the sheet of signs: pts from its lower left, anticlockwise."""
        x0, y0, x1, y1 = CELLS[cell]
        self.face(pts, 'signs', uvs=[(x0, 1 - y1), (x1, 1 - y1), (x1, 1 - y0), (x0, 1 - y0)], col=col)

    def ring(self, r0, r1, z0, z1, mat, n=16, col=(1, 1, 1), shade=0.2, gap=()):
        """A ring of n sides between two radii and two heights; the sides named in `gap` are left out (broken away)."""
        lo = tuple(np.asarray(col) * (1 - shade))
        for i in range(n):
            if i in gap: continue
            a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            P = lambda r, a, z: (r * math.cos(a), r * math.sin(a), z)
            k = tuple(np.asarray(col) * (1 + (R.random() - 0.5) * 0.12)); kl = tuple(np.asarray(k) * (1 - shade))
            self.face([P(r1, a0, z0), P(r1, a1, z0), P(r1, a1, z1), P(r1, a0, z1)], mat, col=[kl, kl, k, k])
            if r0 > 0:
                self.face([P(r0, a1, z0), P(r0, a0, z0), P(r0, a0, z1), P(r0, a1, z1)], mat, col=[lo, lo, k, k])
                self.face([P(r0, a0, z1), P(r1, a0, z1), P(r1, a1, z1), P(r0, a1, z1)], mat, col=k)
            else:
                self.face([(0, 0, z1), P(r1, a0, z1), P(r1, a1, z1)], mat, col=k)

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


def chunk(part, s, mat='rubble', col=(0.8, 0.8, 0.8), move=(0, 0, 0), rot=None, chips=3):
    """A broken block of size s: a box with every corner knocked off and no face quite true, lying on 0."""
    h = np.asarray(s, dtype=float) / 2; pts = []
    for k in [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]:
        p = h * np.array(k); deep = R.random() < 0.18 + 0.12 * chips
        cut = (R.uniform(0.16, 0.42, 3) if deep else R.uniform(0.03, 0.09, 3)) * 2 * h * (0.5 if k[2] < 0 else 1)
        for ax in range(3):
            q = p.copy(); q[ax] -= np.sign(p[ax]) * cut[ax]; pts.append(q * (1 + R.normal(0, 0.015, 3)))
    pts = np.asarray(pts); pts[:, 2] += h[2]; rot = np.eye(3) if rot is None else rot
    part.hull(pts @ rot.T + np.asarray(move), mat, col=col, shade=0.25, vary=0.1, top=tuple(np.asarray(col) * 1.08))


# ------------------------------------------------------------------ the parts
STONE = (0.86, 0.84, 0.78)
MOSS = (0.56, 0.64, 0.42)
RUST = (0.74, 0.5, 0.36)
BURNT = (0.3, 0.25, 0.22)


def fountain():
    """The dead fountain: an eight-sided basin with a broken rim, a column, a bowl with a third gone, dry earth in it."""
    F = {k: num('fountain', k) for k in ['r', 'rim', 'col', 'h']}; p = Part('fountain'); r, rim = F['r'], F['rim']
    p.ring(r - 0.55, r, 0, rim, 'concrete', n=16, col=STONE, shade=0.35, gap=(11,))
    p.ring(r - 0.75, r + 0.18, 0, 0.16, 'concrete', n=16, col=MOSS, shade=0.1)  # (the foot's step, green with moss)
    p.ring(0, r - 0.55, 0, 0.22, 'rubble', n=16, col=(0.42, 0.38, 0.3), shade=0)  # (dry earth and leaves where the water was)
    p.ring(0, 0.62, 0.2, 1.55, 'concrete', n=8, col=STONE, shade=0.3)
    p.ring(0, 0.85, 0.2, 0.5, 'concrete', n=8, col=STONE, shade=0.2)
    p.ring(0.3, 1.75, 1.55, 1.85, 'concrete', n=12, col=STONE, shade=0.25, gap=(3, 4, 5, 6))
    p.ring(0, 0.4, 1.55, F['h'], 'concrete', n=8, col=STONE, shade=0.15)
    p.ring(0.1, 0.8, F['h'] - 0.3, F['h'] - 0.1, 'concrete', n=10, col=STONE, shade=0.2, gap=(0, 1, 7))
    for _ in range(7):  # (what broke off lies in the basin and by it)
        a, d = R.uniform(0, 6.28), R.uniform(1.2, r + 0.9)
        chunk(p, R.uniform(0.3, 0.8, 3) * (1, 1, 0.6), 'concrete', col=STONE, move=(d * math.cos(a), d * math.sin(a), 0.1 if d < r - 0.6 else 0), rot=rotz(R.uniform(0, 3)))
    return p


def tower():
    """The fallen water tower: its tank on its side, staved in, its lattice legs broken behind it (ahead, -Y)."""
    side, h, leg = num('tower', 'tank'), num('tower', 'h'), num('tower', 'leg'); p = Part('tower'); r = h / 2 * 0.98; half = side / 2 * 0.96; n = 14
    rot = roty(0.16) @ rotx(0.1)  # (it rolled a little as it fell)
    P = lambda a, y, k=1.0: tuple(rot @ np.array([r * k * math.cos(a), y, r * k * math.sin(a)]) + np.array([0, 0, r * 0.96]))
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        dent = 0.86 if i in (2, 3) else 1.0; c = tuple(np.asarray(RUST) * R.uniform(0.8, 1.1)); lo = tuple(np.asarray(c) * (0.55 if math.sin((a0 + a1) / 2) < -0.3 else 1))
        p.face([P(a0, half, dent), P(a1, half, dent), P(a1, -half, dent), P(a0, -half, dent)], 'rust', col=lo)
        if i not in (4, 5):  # (its far end: staved in, a hole in it)
            p.face([P(0, half, 0), P(a1, half, dent), P(a0, half, dent)], 'rust', col=tuple(np.asarray(c) * 0.8))
        p.face([P(0, -half, 0), P(a0, -half, dent), P(a1, -half, dent)], 'rust', col=tuple(np.asarray(c) * 0.9))
    for y in (-half * 0.6, 0, half * 0.6):  # (its hoops)
        for i in range(n):
            a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            p.face([P(a0, y + 0.12, 1.03), P(a1, y + 0.12, 1.03), P(a1, y - 0.12, 1.03), P(a0, y - 0.12, 1.03)], 'rust', col=BURNT)
    # (the legs: two lattice beams along -Y from the tank, bent, one snapped)
    for e in (-1.8, 1.8):
        y0, y1 = -half - 0.2, -half - leg[0]; z = leg[2] * 0.5; kink = y0 + (y1 - y0) * R.uniform(0.4, 0.7)
        for dx in (-0.45, 0.45):
            p.bar((e + dx, y0, z + 0.9), (e + dx, kink, z + 0.25), 0.16, 'rust', col=RUST)
            p.bar((e + dx, kink, z + 0.25), (e + dx * 1.6, y1, z - 0.15), 0.16, 'rust', col=tuple(np.asarray(RUST) * 0.8))
        for k in range(6):
            y = y0 + (y1 - y0) * (k + 0.5) / 6; zz = z + 0.9 - 0.9 * (k + 0.5) / 6
            p.bar((e - 0.45, y, zz), (e + 0.45, y + (0.5 if k % 2 else -0.5), zz), 0.1, 'rust', col=BURNT)
    for _ in range(5):
        chunk(p, R.uniform(0.4, 1.0, 3) * (1, 1, 0.6), 'rubble', col=(0.7, 0.68, 0.64), move=(R.uniform(-3, 3), R.uniform(-half - 2, half + 1), 0), rot=rotz(R.uniform(0, 3)))
    return p


def car():
    """A burnt-out car: its shell with no glass, no wheels to speak of, sunk on its axles; its nose ahead (-Y)."""
    C = {k: num('car', k) for k in ['l', 'w', 'h']}; p = Part('car'); L, W, H = C['l'], C['w'] * 0.94, C['h']
    sh = lambda k: tuple(np.asarray(RUST) * k)
    body = [(-W / 2, -L / 2, 0.22), (W / 2, -L / 2, 0.22), (W / 2, L / 2, 0.25), (-W / 2, L / 2, 0.25)]; top = H * 0.56
    hood = [(-W / 2 * 0.94, -L / 2 * 0.96, top * 0.86), (W / 2 * 0.94, -L / 2 * 0.96, top * 0.9), (W / 2 * 0.96, L / 2 * 0.97, top * 0.98), (-W / 2 * 0.96, L / 2 * 0.97, top)]
    for i in range(4):
        j = (i + 1) % 4
        p.face([body[i], body[j], hood[j], hood[i]], 'rust', col=[sh(0.45), sh(0.45), sh(0.95), sh(0.95)])
    p.face(hood, 'rust', col=sh(0.82))
    # (the cabin: four posts, a roof caved in at one corner)
    y0, y1, cw = -L * 0.1, L * 0.3, W / 2 * 0.86; roof = [(-cw, y0 + 0.3, H), (cw, y0 + 0.3, H * 0.97), (cw, y1 - 0.25, H * 0.99), (-cw, y1 - 0.25, H * 0.84)]
    foot = [(-cw - 0.03, y0 - 0.25, top * 0.95), (cw + 0.03, y0 - 0.25, top * 0.95), (cw + 0.03, y1 + 0.2, top * 0.97), (-cw - 0.03, y1 + 0.2, top * 0.97)]
    for a, b in zip(foot, roof): p.bar(a, b, 0.09, 'rust', col=BURNT)
    p.face(roof, 'rust', col=sh(0.7)); p.face(roof[::-1], 'dark', col=(0.1, 0.09, 0.08))
    p.face([(-cw, y0 - 0.2, top * 0.96), (cw, y0 - 0.2, top * 0.96), (cw, y1 + 0.15, top * 0.98), (-cw, y1 + 0.15, top * 0.98)][::-1], 'dark', col=(0.07, 0.06, 0.06), uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
    for sx in (-1, 1):  # (the wheels' arches, dark; a bare rim in one)
        for sy in (-0.32, 0.32):
            c = (sx * W / 2 * 1.0, sy * L, 0.3)
            p.box(c, (0.06, 0.74, 0.5), 'dark', col=(0.05, 0.05, 0.05))
            if (sx, sy) != (1, 0.32): p.box((c[0], c[1], 0.2), (0.2, 0.52, 0.4), 'rust', col=BURNT)
    p.box((0, -L / 2 - 0.04, top * 0.55), (W * 0.8, 0.1, 0.16), 'rust', rot=rotz(0.05), col=BURNT)  # (its bumper, askew)
    return p


def rubble(i):
    """A heap of broken wall: blocks over a mound, about 2.4 m across and 1 m high (the page fits it to its box)."""
    p = Part('rubble%d' % i)
    n = 26; pts = R.normal(size=(n, 3)); pts /= np.linalg.norm(pts, axis=1)[:, None]; pts *= (0.75 + 0.25 * R.random((n, 1))) * 1.15
    pts[:, 2] = np.abs(pts[:, 2]) * 0.5; pts = np.vstack([pts, [[1.1, 1.1, 0], [-1.1, 1.1, 0], [1.1, -1.1, 0], [-1.1, -1.1, 0]] * np.array([0.9, 0.9, 1])])
    p.hull(pts, 'rubble', col=(0.62, 0.6, 0.56), shade=0.3, top=(0.74, 0.72, 0.68))
    for _ in range(7 + 2 * i):
        a, d = R.uniform(0, 6.28), R.uniform(0, 0.95) ** 0.7 * 1.0; s = R.uniform(0.3, 0.75, 3) * (1.2, 0.8, 0.6)
        tint = (0.78, 0.76, 0.72) if R.random() < 0.7 else (0.72, 0.5, 0.42)  # (now and then a lump of brick)
        chunk(p, s, 'rubble' if R.random() < 0.6 else 'concrete', col=tint, move=(d * math.cos(a), d * math.sin(a), max(0, 0.5 - 0.42 * d)), rot=rotz(R.uniform(0, 3)) @ rotx(R.uniform(-0.4, 0.4)))
    for _ in range(2):  # (a bent bar of the wall's iron)
        a = R.uniform(0, 6.28); p.bar((0.4 * math.cos(a), 0.4 * math.sin(a), 0.3), (0.9 * math.cos(a + 0.4), 0.9 * math.sin(a + 0.4), 1.0 + 0.3 * R.random()), 0.04, 'rust', col=BURNT)
    return p


def truss():
    """What is left of a roof, over a span of 10 m (X) and 4 m of the house's length (Y): pairs of rafters, some
    snapped, a ridge beam, a few laths with tiles still on them on one side. Its foot at 0 (the wall's top)."""
    p = Part('truss'); span, rise = 10.0, 3.1; W = (0.78, 0.7, 0.62)
    for k, y in enumerate((-1.6, -0.3, 1.2)):
        for sx in (-1, 1):
            cut = 1.0 if (k + sx) % 3 else R.uniform(0.45, 0.7)  # (a snapped one ends early)
            a, b = (sx * span / 2, y, 0.0), (sx * span / 2 * (1 - cut), y + R.normal(0, 0.05), rise * cut)
            p.bar(a, b, 0.17, 'planks', col=tuple(np.asarray(W) * R.uniform(0.6, 1)))
        if k != 1: p.bar((-span / 2 * 0.52, y, rise * 0.48), (span / 2 * 0.52, y, rise * 0.48), 0.13, 'planks', col=tuple(np.asarray(W) * 0.7))  # (a collar tie)
    p.bar((0, -2.0, rise), (0, 1.4, rise * 0.98), 0.15, 'planks', col=W)
    for z in (0.2, 0.45, 0.7):  # (laths along the house on the left side, and tiles on the lower ones)
        x = -span / 2 * (1 - z); p.bar((x, -2.0, rise * z + 0.1), (x, 1.9 - 1.5 * z, rise * z + 0.1), 0.08, 'planks', col=tuple(np.asarray(W) * 0.8))
    sl = math.atan2(rise, span / 2); n = np.array([-math.sin(sl), 0, math.cos(sl)]) * 0.13
    for y0, y1, z0, z1 in ((-2.0, 0.2, 0.06, 0.5), (0.2, 1.7, 0.06, 0.3)):
        q = [np.array([-span / 2 * (1 - z), y, rise * z]) + n for z, y in ((z0, y0), (z0, y1), (z1, y1), (z1, y0))]
        p.face(q, 'tiles', col=[(0.7, 0.66, 0.62)] * 2 + [(0.95, 0.9, 0.86)] * 2, uvs=[(y0 / 2.6, z0 * 2), (y1 / 2.6, z0 * 2), (y1 / 2.6, z1 * 2), (y0 / 2.6, z1 * 2)])
        p.face(q[::-1], 'planks', col=(0.3, 0.27, 0.24))
    return p


def keepout():
    """«KEEP OUT»: a board on two splayed legs, leaning; it faces ahead (-Y)."""
    p = Part('keepout'); lean = rotx(-0.1) @ rotz(0.04)
    for sx in (-1, 1):
        p.bar(lean @ np.array([sx * 0.62, 0.02, 0]), lean @ np.array([sx * 0.52, 0.02, 1.75]), 0.09, 'planks', col=(0.62, 0.56, 0.5))
        p.bar((sx * 0.6, 0.55, 0), lean @ np.array([sx * 0.55, 0.05, 1.2]), 0.07, 'planks', col=(0.5, 0.45, 0.4))
    q = [lean @ np.array(v) for v in [(0.8, -0.06, 0.72), (-0.8, -0.06, 0.72), (-0.8, -0.06, 1.66), (0.8, -0.06, 1.66)]]
    p.decal(q, 'keepout'); p.face(q[::-1], 'planks', col=(0.45, 0.4, 0.36))
    return p


def name():
    """The town's name on a board between two posts, one post leaning; it faces ahead (-Y)."""
    p = Part('name')
    p.bar((1.25, 0, 0), (1.3, 0.04, 2.5), 0.14, 'planks', col=(0.6, 0.55, 0.5)); p.bar((-1.25, 0, 0), (-1.12, -0.03, 2.4), 0.14, 'planks', col=(0.55, 0.5, 0.46))
    rot = roty(0.05); q = [rot @ np.array(v) + np.array([0, -0.09, 1.85]) for v in [(1.3, 0, -0.5), (-1.3, 0, -0.5), (-1.3, 0, 0.5), (1.3, 0, 0.5)]]
    p.decal(q, 'name'); p.face(q[::-1], 'planks', col=(0.4, 0.36, 0.32))
    return p


def barrier():
    """A concrete road block, its stripes faded, a corner broken off; it lies along X."""
    B = {k: num('barrier', k) for k in ['l', 'w', 'h']}; p = Part('barrier'); L, W, H = B['l'], B['w'], B['h']; n = 5
    for i in range(n):
        x0, x1 = -L / 2 + L * i / n, -L / 2 + L * (i + 1) / n; c = (0.82, 0.36, 0.26) if i % 2 == 0 else (0.86, 0.85, 0.8); top = H * (0.72 if i == n - 1 else 1)
        prof = [(-W / 2, 0), (-W / 2, 0.22), (-W * 0.2, 0.42), (-W * 0.16, top), (W * 0.16, top), (W * 0.2, 0.42), (W / 2, 0.22), (W / 2, 0)]
        for a, b in zip(prof, prof[1:]):
            lo, hi = tuple(np.asarray(c) * (0.55 + 0.45 * a[1] / H)), tuple(np.asarray(c) * (0.55 + 0.45 * b[1] / H))
            p.face([(x0, a[0], a[1]), (x0, b[0], b[1]), (x1, b[0], b[1]), (x1, a[0], a[1])], 'concrete', col=[lo, hi, hi, lo])
    for x, s in ((-L / 2, 1), (L / 2, -1)):
        top = H * (0.72 if x > 0 else 1); q = [(x, -W / 2, 0), (x, -W * 0.16, top), (x, W * 0.16, top), (x, W / 2, 0)]
        p.face(q if s < 0 else q[::-1], 'concrete', col=(0.6, 0.6, 0.57))
    return p


def lamp():
    """A street lamp long dead: its post leaning, its arm bent down, its head dark."""
    p = Part('lamp'); c = (0.36, 0.38, 0.36)
    p.ring(0, 0.2, 0, 0.5, 'concrete', n=8, col=(0.6, 0.6, 0.57), shade=0.3)
    top = (0.22, 0.1, 4.7); p.bar((0, 0, 0.4), top, 0.13, 'rust', col=c)
    arm = (0.3, -1.05, 4.75); p.bar(top, arm, 0.09, 'rust', col=c); p.bar(arm, (0.32, -1.25, 4.35), 0.08, 'rust', col=c)
    p.box((0.32, -1.27, 4.25), (0.34, 0.5, 0.2), 'dark', rot=rotx(0.5), col=(0.12, 0.12, 0.12))
    return p


bpy.ops.wm.read_factory_settings(use_empty=True)
MATERIAL = {}
for m in MATS:
    mat = bpy.data.materials.new(m); mat.use_nodes = True; MATERIAL[m] = mat
parts = [fountain(), tower(), car(), rubble(0), rubble(1), rubble(2), truss(), keepout(), name(), barrier(), lamp()]
tris = 0
for p in parts:
    p.build(); n = sum(len(f) - 2 for f in p.f); tris += n
    print(f'{p.name:10s} {n:6d} triangles')
print('all', tris, 'triangles')
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True, export_texcoords=True, export_normals=True, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False)
print(OUT, os.path.getsize(OUT) // 1024, 'KB')

# ---- pictures of the parts (--shots): all in a row, by Cycles on the processor, into tools/headless/out/atown/models.jpg
if '--shots' in sys.argv:
    TEX = os.path.join(ROOT, 'assets', 'tex'); FILES = {'concrete': 'harbour/concrete.jpg', 'rust': 'harbour/rust.jpg', 'rubble': 'atown/rubble.jpg', 'planks': 'atown/planks.jpg', 'tiles': 'atown/tiles.jpg', 'signs': 'atown/signs.webp'}
    for nm, mat in MATERIAL.items():
        nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = 0.9
        col = nt.nodes.new('ShaderNodeVertexColor'); col.layer_name = 'Col'
        if nm == 'dark': bsdf.inputs['Base Color'].default_value = (0.02, 0.02, 0.02, 1); continue
        img = nt.nodes.new('ShaderNodeTexImage'); img.image = bpy.data.images.load(os.path.join(TEX, FILES[nm])); mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1
        nt.links.new(img.outputs['Color'], mix.inputs[6]); nt.links.new(col.outputs['Color'], mix.inputs[7]); nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.cycles.device = 'CPU'; sc.render.resolution_x, sc.render.resolution_y = 1400, 520; sc.render.image_settings.file_format = 'JPEG'
    world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True; world.node_tree.nodes['Background'].inputs[0].default_value = (0.45, 0.55, 0.75, 1); world.node_tree.nodes['Background'].inputs[1].default_value = 1.1
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.5; sun.rotation_euler = (0.9, 0, 0.6); sc.collection.objects.link(sun)
    x = 0
    for ob in [o for o in sc.objects if o.type == 'MESH']:
        P = np.array([v.co for v in ob.data.vertices]); w = P[:, 0].max() - P[:, 0].min(); ob.location.x = x + w / 2; x += w + 1.2
    gp = bpy.data.meshes.new('g'); gp.from_pydata([(-5, -30, 0), (x + 5, -30, 0), (x + 5, 30, 0), (-5, 30, 0)], [], [[0, 1, 2, 3]]); sc.collection.objects.link(bpy.data.objects.new('g', gp))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = x + 2
    cam.location = (x / 2, -40, 22); cam.rotation_euler = (math.radians(62), 0, 0)
    SH = os.path.join(ROOT, 'tools', 'headless', 'out', 'atown'); os.makedirs(SH, exist_ok=True); sc.render.filepath = os.path.join(SH, 'models.jpg'); bpy.ops.render.render(write_still=True)
    print('picture:', sc.render.filepath)
