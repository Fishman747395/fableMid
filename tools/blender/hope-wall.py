# The models of Город Надежды's wall and gate, built from numbers:  python3 tools/blender/hope-wall.py [out.glb] [--shots]
#   out: assets/models/hope/wall.glb, one file of named parts (client/hope-wall-view.js puts each where
#   shared/hope-wall.js says): wall (a stretch of 10 m), pylon, tower, gate, booth, barrier, lamp.
# Needs Blender's module (pip install bpy). Sizes are read from shared/config/hope-town.js HOPE_WALL, the cells of the
# sheet of signs from assets/tex/hope/gate-signs.json (tools/textures/hope-wall-tex.py: run it first).
# A part carries no picture: each face names its material (concrete, rust, signs: the sheet, lit by the day; glow: the
# sheet, lit from inside: windows, the arch's coffers; lamp: a lamp's glass) and has its place in that material's
# picture (uv) and a tint (the vertex colour: dirt towards the ground). Blender's -Y is a part's «ahead» (out of the
# town: the game's yaw), +X its left, Z up; every part stands on 0 with its middle over 0, and goes `SINK` m under it.
# To the owner's references 225 (the main gate: stepped pylons, a lit arch, banners) and 231 (the wall from above).
# Never edit the .glb by hand: change this script and run it again.
import json
import math
import os
import re
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
args = [a for a in sys.argv[1:] if not a.startswith('-')]
OUT = args[0] if args else os.path.join(ROOT, 'assets', 'models', 'hope', 'wall.glb')
CFG = open(os.path.join(ROOT, 'shared', 'config', 'hope-town.js')).read()
CFG = CFG[CFG.index('export const HOPE_WALL'):]
CELLS = json.load(open(os.path.join(ROOT, 'assets', 'tex', 'hope', 'gate-signs.json')))
MATS = ['concrete', 'rust', 'signs', 'glow', 'lamp']
TILE = {'concrete': 6.0, 'rust': 1.6}  # m a picture is laid over
SINK = 1.5  # m a part goes under the ground (the land under a long wall is never quite level)
MODULE = 10.0  # m: the stretch of wall modelled (the page fits a whole number of them to a stretch)


def num(key, part=None):
    """A number of HOPE_WALL: `key: value`, or of a part of it: `part: { ... key: value ...}`."""
    src = re.search(r'\b' + part + r':\s*\{(.*?)\}', CFG, re.S).group(1) if part else CFG
    return float(re.search(r'\b' + key + r':\s*(-?[\d.]+)', src).group(1))


T, H = num('t'), num('h')
TR, TH = num('r', 'tower'), num('h', 'tower')
GW, GH, GT, GTOP = num('w', 'gate'), num('h', 'gate'), num('tower', 'gate'), num('top', 'gate')
POUT = num('out')
GREY, DIRT = np.array([0.86, 0.86, 0.9]), np.array([0.52, 0.5, 0.48])


class Part:
    """A heap of faces: each a polygon with its material, its uvs and its colours."""

    def __init__(self, name):
        self.name, self.v, self.f, self.m, self.uv, self.col = name, [], [], [], [], []

    def face(self, pts, mat, uvs=None, col=None):
        pts = [np.asarray(p, dtype=float) for p in pts]
        if uvs is None:  # (laid by the side the face looks to: a box's own way of wearing a picture)
            n = np.cross(pts[1] - pts[0], pts[2] - pts[0]); ax = int(np.argmax(np.abs(n))); t = TILE.get(mat, 1)
            i, j = [(1, 2), (0, 2), (0, 1)][ax]; uvs = [(p[i] / t, p[j] / t) for p in pts]
        if col is None:  # (dirt towards the ground, the wall's own grey above)
            col = [tuple(DIRT + (GREY - DIRT) * min(1, max(0, (p[2] + 0.5) / 5)) ** 0.6) if mat == 'concrete' else (1, 1, 1) for p in pts]
        cols = col if isinstance(col, list) else [col] * len(pts)
        b = len(self.v); self.v += [tuple(p) for p in pts]; self.f.append(list(range(b, b + len(pts)))); self.m.append(MATS.index(mat)); self.uv.append(list(uvs)); self.col.append([tuple(c) for c in cols])

    def prism(self, base, z0, z1, mat='concrete', top=None, cap=True, col=None):
        """A prism over the polygon `base` ([x, y], anticlockwise from above) from z0 to z1; top: its polygon at z1 (a batter)."""
        top = top or base; n = len(base)
        for i in range(n):
            a, b, c, d = base[i], base[(i + 1) % n], top[(i + 1) % n], top[i]
            self.face([(a[0], a[1], z0), (b[0], b[1], z0), (c[0], c[1], z1), (d[0], d[1], z1)], mat, col=col)
        if cap: self.face([(p[0], p[1], z1) for p in top], mat, col=col)

    def box(self, x0, y0, z0, x1, y1, z1, mat='concrete', col=None):
        self.prism([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z0, z1, mat, col=col)

    def decal(self, pts, cell, mat='signs', col=(1, 1, 1), part=(0, 0, 1, 1)):
        """A four-cornered patch wearing a cell of the sheet of signs: pts from its lower left, anticlockwise."""
        x, y, w, h = CELLS[cell]; x += part[0] * w; y += part[1] * h; w *= part[2]; h *= part[3]
        self.face(pts, mat, uvs=[(x, 1 - y - h), (x + w, 1 - y - h), (x + w, 1 - y), (x, 1 - y)], col=col)

    def front(self, x0, x1, z0, z1, y, cell, mat='signs', back=False, **more):
        """A patch on a face that looks out (-Y; back: in, +Y), `y` where it lies."""
        if back: self.decal([(x1, y, z0), (x0, y, z0), (x0, y, z1), (x1, y, z1)], cell, mat, **more)
        else: self.decal([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], cell, mat, **more)

    def take(self, other, move=(0, 0, 0), rot=None):
        rot = np.eye(3) if rot is None else rot; b = len(self.v)
        self.v += [tuple(rot @ np.asarray(p) + np.asarray(move)) for p in other.v]; self.f += [[i + b for i in f] for f in other.f]; self.m += other.m; self.uv += other.uv; self.col += other.col

    def build(self):
        me = bpy.data.meshes.new(self.name); me.from_pydata(self.v, [], self.f); me.update()
        uv = me.uv_layers.new(name='UVMap'); col = me.color_attributes.new(name='Col', type='BYTE_COLOR', domain='CORNER')
        k = 0
        for fi, poly in enumerate(me.polygons):
            for j in range(len(self.f[fi])):
                uv.data[k].uv = self.uv[fi][j]; c = self.col[fi][j]; col.data[k].color = (c[0], c[1], c[2], 1); k += 1
        used = sorted(set(self.m)); remap = {m: i for i, m in enumerate(used)}
        for m in used: me.materials.append(MATERIAL[MATS[m]])
        for fi, poly in enumerate(me.polygons): poly.material_index = remap[self.m[fi]]
        me.color_attributes.active_color = col; me.color_attributes.render_color_index = 0
        ob = bpy.data.objects.new(self.name, me); bpy.context.collection.objects.link(ob)
        return ob


def rotz(a):
    c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def crenels(p, x0, x1, y0, y1, z, h=1.3, every=2.5, gap=0.9):
    """Merlons along x on a parapet from y0 to y1, standing on z."""
    n = max(1, round((x1 - x0) / every)); w = (x1 - x0) / n
    for i in range(n): p.box(x0 + i * w + gap / 2, y0, z, x0 + (i + 1) * w - gap / 2, y1, z + h)


def wall():
    """A stretch of MODULE m along x: battered to its foot on the outer side, a walk on top behind a crenellated parapet."""
    p = Part('wall'); a, o, i = MODULE / 2, -T / 2, T / 2
    p.prism([(-a, o - 0.9), (a, o - 0.9), (a, i), (-a, i)], -SINK, H, top=[(-a, o), (a, o), (a, i), (-a, i)])
    p.box(-a, o, H, a, o + 0.7, H + 1.0)  # (the parapet, and its merlons)
    crenels(p, -a, a, o, o + 0.7, H + 1.0)
    p.box(-a, i - 0.3, H, a, i, H + 0.9)  # (the inner kerb of the walk)
    # (a dark seam down the face, a band under the parapet: the wall is cast in lifts)
    p.box(-0.12, o - 0.93, 0, 0.12, o + 0.01, H - 1.2, col=(0.4, 0.4, 0.42))
    p.box(-a, o - 0.12, H - 1.5, a, o + 0.01, H - 1.2, col=(0.62, 0.62, 0.66))
    return p


def pylon():
    """A buttress that stands out of the wall's face and over its top: stepped, a lit slit near its head, a banner on its face."""
    p = Part('pylon'); w, o = 2.6, -T / 2
    p.prism([(-w, o - POUT - 1.3), (w, o - POUT - 1.3), (w, o + 0.5), (-w, o + 0.5)], -SINK, H + 1.5, top=[(-w + 0.3, o - POUT), (w - 0.3, o - POUT), (w - 0.3, o + 0.5), (-w + 0.3, o + 0.5)])
    p.box(-w + 0.8, o - POUT + 0.5, H + 1.5, w - 0.8, o + 0.5, H + 3.4)
    p.box(-w + 1.5, o - POUT + 1.0, H + 3.4, w - 1.5, o + 0.2, H + 4.6)
    p.front(-0.45, 0.45, H - 2.6, H + 1.0, o - POUT - 0.02, 'slits', 'glow')
    p.front(-0.9, 0.9, 3.6, H - 3.4, o - POUT - 0.27, 'banner')  # (it hangs a hand off the battered face)
    return p


def tower():
    """A corner's tower: eight sides, battered to its foot, a crown of merlons, lit slits on the sides that look out."""
    p = Part('tower'); ring = lambda r, a0=0.0: [(math.cos(a0 + k * math.pi / 4 + math.pi / 8) * r, math.sin(a0 + k * math.pi / 4 + math.pi / 8) * r) for k in range(8)]
    p.prism(ring(TR + 1.0), -SINK, TH, top=ring(TR))
    p.prism(ring(TR + 0.6), TH, TH + 0.8)
    for k in range(8):  # (a merlon on each side of the crown)
        m = Part('m'); m.box(-1.5, -TR * math.cos(math.pi / 8) - 0.5, TH + 0.8, 1.5, -TR * math.cos(math.pi / 8) + 0.3, TH + 2.2); p.take(m, rot=rotz(k * math.pi / 4))
    p.prism(ring(TR - 2.2), TH + 0.8, TH + 3.2)
    for k in (-1, 0, 1):
        s = Part('s'); s.front(-0.5, 0.5, TH - 5.5, TH - 1.6, -(TR + 0.12) * math.cos(math.pi / 8) - 0.05, 'slits', 'glow'); p.take(s, rot=rotz(k * math.pi / 4))
    return p


def gate():
    """The main gate: two stepped pylons, the arch between them lit from inside, the town's name over it, banners, the ledges of the watch."""
    p = Part('gate'); half = GW / 2; cx = half + GT / 2; g = GT / 2
    for e in (-1, 1):
        x = e * cx
        p.prism([(x - g - 0.8, -g - 0.8), (x + g + 0.8, -g - 0.8), (x + g + 0.8, g + 0.8), (x - g - 0.8, g + 0.8)], -SINK, 17.5, top=[(x - g, -g), (x + g, -g), (x + g, g), (x - g, g)])
        p.box(x - g + 1.3, -g + 1.3, 17.5, x + g - 1.3, g - 1.3, 22.5)
        p.box(x - g + 2.8, -g + 2.8, 22.5, x + g - 2.8, g - 2.8, GTOP)
        crenels(p, x - g + 2.8, x + g - 2.8, -g + 2.8, -g + 3.5, GTOP, 1.2, 2.4)
        # (fins down its face, the reference's ribs; lit slits between them; a banner either side of the watch's ledge)
        for dx in (-4.2, 4.2): p.box(x + dx - 0.5, -g - 0.75, 0, x + dx + 0.5, -g + 0.05, 20.5)
        for dx in (-1.5, 1.5): p.front(x + dx - 0.55, x + dx + 0.55, 12.5, 17.0, -g - 0.04, 'slits', 'glow')
        p.front(x - 0.6, x + 0.6, 18.3, 21.9, -g + 1.26, 'slits', 'glow')
        for dx in (-4.2, 4.2): p.front(x + dx - 1.1, x + dx + 1.1, 9.8, 19.6, -g - 0.8, 'banner')
        # (the ledge of the watch: a slab on brackets, a low parapet)
        p.box(x - 2.8, -g - 2.6, 8.55, x + 2.8, -g, 9.0)
        p.prism([(x - 2.2, -g - 0.8), (x + 2.2, -g - 0.8), (x + 2.2, -g), (x - 2.2, -g)], 7.0, 8.55, top=[(x - 2.6, -g - 2.4), (x + 2.6, -g - 2.4), (x + 2.6, -g), (x - 2.6, -g)])
        for a, b in ((x - 2.8, x + 2.8),): p.box(a, -g - 2.6, 9.0, b, -g - 2.3, 9.9)
        for sx in (x - 2.8, x + 2.5): p.box(sx, -g - 2.6, 9.0, sx + 0.3, -g, 9.9)
        # (hazard stripes at the foot of the pier, by the carriageway)
        xs = sorted([e * (half + 0.1), e * (half + 3.3)]); p.front(xs[0], xs[1], 0.05, 1.25, -g - 0.86, 'stripes')
    # ---- the arch: the block over the way, its soffit a low arch lit from inside
    d, spring, n = 4.6, 6.4, 14; top = 20.0
    arc = [(-half + (2 * half) * k / n, spring + (GH - spring) * math.sin(math.pi * k / n) ** 0.72) for k in range(n + 1)]
    for y, flip in ((-d, False), (d, True)):  # (the two faces: from the soffit's line up to the block's top)
        for k in range(n):
            (xa, za), (xb, zb) = arc[k], arc[k + 1]; q = [(xa, y, za), (xb, y, zb), (xb, y, top), (xa, y, top)]
            p.face(q[::-1] if flip else q, 'concrete')
    for k in range(n):  # (the soffit: its coffers glow)
        (xa, za), (xb, zb) = arc[k], arc[k + 1]
        p.decal([(xb, -d, zb), (xa, -d, za), (xa, d, za), (xb, d, zb)], 'coffers', 'glow', part=(0.25 * (k % 4), 0, 0.25, 1))
    p.face([(-half, -d, top), (half, -d, top), (half, d, top), (-half, d, top)], 'concrete')
    for e in (-1, 1):  # (the jambs under the springing: the pylons' own sides, lit strips up them)
        p.decal([(e * (half - 0.02), -d * e, 0.4), (e * (half - 0.02), d * e, 0.4), (e * (half - 0.02), d * e, spring), (e * (half - 0.02), -d * e, spring)], 'coffers', 'glow', part=(0, 0, 0.25, 1))
    p.box(-half - 0.5, -d - 0.5, top, half + 0.5, d + 0.5, top + 1.2)  # (a cornice, a crown over the middle)
    p.box(-4.5, -d + 0.4, top + 1.2, 4.5, d - 0.4, top + 4.0)
    p.front(-1.0, 1.0, top + 1.6, top + 3.6, -d + 0.36, 'slits', 'glow')
    p.front(-half + 0.5, half - 0.5, 14.4, 16.45, -d - 0.05, 'name', 'glow')
    p.front(-4.8, 4.8, 12.3, 13.6, -d - 0.05, 'gate')
    p.front(-half + 0.5, half - 0.5, 14.4, 16.45, d + 0.05, 'name', 'glow', back=True)
    for e in (-1, 1): p.box(e * half - 0.6, -d - 0.6, 11.6, e * half + 0.6, -d + 0.1, 17.4)
    return p


def booth():
    """The checkpoint's booth: a low concrete box, a band of lit windows round it, a roof that hangs over, its board on the roof."""
    p = Part('booth'); w, d, h = num('w', 'booths') / 2, num('d', 'booths') / 2, num('h', 'booths')
    p.box(-w, -d, -0.3, w, d, h - 0.25)
    p.box(-w - 0.45, -d - 0.45, h - 0.25, w + 0.45, d + 0.45, h)
    for y, back in ((-d - 0.02, False), (d + 0.02, True)): p.front(-w + 0.3, w - 0.3, 1.15, 2.55, y, 'windows', 'glow', back=back, part=(0, 0, 0.5, 0.5))
    for x, s in ((-w - 0.02, 1), (w + 0.02, -1)): p.decal([(x, s * d - s * 0.3, 1.15), (x, -s * d + s * 0.3, 1.15), (x, -s * d + s * 0.3, 2.55), (x, s * d - s * 0.3, 2.55)], 'windows', 'glow', part=(0, 0.5, 0.75, 0.5))
    p.front(-1.9, 1.9, h + 0.05, h + 0.75, -d - 0.3, 'check')
    return p


def barrier():
    """A concrete barrier of the checkpoint: wide at the foot, hazard stripes on its sides. Its length along -Y."""
    p = Part('barrier'); l, w, h = num('len', 'barriers') / 2, num('w', 'barriers') / 2, num('h', 'barriers')
    p.prism([(-w, -l), (w, -l), (w, l), (-w, l)], -0.2, h, top=[(-0.14, -l), (0.14, -l), (0.14, l), (-0.14, l)])
    for s in (-1, 1): p.decal([(s * (w - 0.08), -s * l, 0.12), (s * (w - 0.08), s * l, 0.12), (s * 0.2, s * l, h - 0.1), (s * 0.2, -s * l, h - 0.1)], 'stripes')
    return p


def lamp():
    """A lamp of the road before the gate: a steel post, an arm out over the road (-Y), its glass under the arm's end."""
    p = Part('lamp'); h = num('h', 'lamps')
    p.box(-0.11, -0.11, -0.3, 0.11, 0.11, h, 'rust'); p.box(-0.2, -0.2, -0.3, 0.2, 0.2, 0.5, 'rust')
    p.box(-0.07, -2.4, h - 0.16, 0.07, 0.1, h, 'rust'); p.box(-0.26, -2.75, h - 0.3, 0.26, -1.75, h - 0.12, 'rust')
    p.face([(0.2, -2.7, h - 0.31), (-0.2, -2.7, h - 0.31), (-0.2, -1.8, h - 0.31), (0.2, -1.8, h - 0.31)], 'lamp')
    return p


bpy.ops.wm.read_factory_settings(use_empty=True)
MATERIAL = {}
for m in MATS:
    mat = bpy.data.materials.new(m); mat.use_nodes = True; MATERIAL[m] = mat
parts = [wall(), pylon(), tower(), gate(), booth(), barrier(), lamp()]
tris = 0
for p in parts:
    p.build(); n = sum(len(f) - 2 for f in p.f); tris += n
    print(f'{p.name:10s} {n:6d} triangles')
print('all', tris, 'triangles')
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True, export_texcoords=True, export_normals=True, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False, export_cameras=False, export_lights=False)
print(OUT, os.path.getsize(OUT) // 1024, 'KB')
