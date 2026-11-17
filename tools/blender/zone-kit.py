# The models of the first zone's kits (ROADMAP B5, tools/worldgen/ZONE1-TASK.md), fitted to the game:
#   python3 tools/blender/zone-kit.py [only] [--sheet]        (needs `pip install bpy`, numpy and Pillow)
# in:   assets/models/house/*.glb, assets/models/prop/{fence,fence-ext,wagon,crate}.glb   (tools/blender/houses.py)
#       tools/free-assets/props-kit, tools/free-assets/nature   (Quaternius' Fantasy Props and Stylized Nature MegaKits, CC0)
#       tools/hf/raw/model/prop/{windmill-sam,orc-tent-sam,pier,stone-arch,stone-arch-sam}.glb   (Higgsfield's)
#       assets/tex/island-ground.jpg   (its straw: the haystacks')
# out:  assets/models/zone/kit.glb     every model that wears the shared pictures, one mesh each: `<name>` and, for
#                                      what is seen from afar, `<name>-far`. No picture inside: a point says which
#                                      picture it wears (below)
#       assets/models/zone/<name>.glb  a model with a picture of its own (Higgsfield's): `<name>`, `<name>-far`, 1024 px
#       assets/tex/zone-kit.jpg, zone-kit-a.png, zone-kit.json   the shared pictures: LAYER px squares, COLS in a row
#                                      (the page cuts them into the layers of one texture: client/zone-kit.js), what
#                                      is see-through of each, and their names, mean colours and the models' sizes
#       tools/hf/sheets/zone-kit.jpg   (--sheet) every model, near and far, to look at
# A model stands on 0 with its middle over 0, 0, looking along the game's +z (Blender's -Y), in metres.
# A point of kit.glb: POSITION, NORMAL, TEXCOORD_0 (glTF's: v down from the picture's top), COLOR_0 (its tint, times
# the picture) and _KIT, four bytes: the picture's layer (LAYERS), how much it sways in the wind (0..255: a leaf's tip),
# how much it shines by night (a window's pane), nothing.
# Why one file and one texture of layers? A house of the kit wears nine pictures: nine things of the scene a house,
# for each of the squares the page draws. With the layer in the point a house is ONE thing, and every model of the
# kits, the plants too, is drawn by one shader (client/zone-kit.js).
# Never edit a .glb by hand: change this script and run it again.
import io
import json
import math
import os
import struct
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'hf'))
import build as HF  # noqa: E402  (tools/hf/build.py: one_mesh, bounds, thin, picture_of)

ARGS = [a for a in sys.argv[1:] if not a.startswith('-')]
ONLY = ARGS[0] if ARGS else ''
SHEET = '--sheet' in sys.argv
OUT = os.environ.get('PREVIEW', '')  # (PREVIEW=<folder>: everything is written there, to look before replacing)
MODELS = os.path.join(OUT or 'assets/models', 'zone')
TEX = os.path.join(OUT or 'assets', 'tex') if not OUT else OUT
HOUSES, MEGA = 'assets/models/house', 'assets/models/prop'
PROPS, NATURE = 'tools/free-assets/props-kit', 'tools/free-assets/nature'
RAW = 'tools/hf/raw/model/prop'
TMP = '/tmp/zone-kit'

LAYER, COLS, QUALITY = 512, 8, 86  # px: a picture's side; pictures in a row of the file; the JPEG's quality
PICTURE = 1024  # px: a Higgsfield model's own picture
LIFT = {'rocks': (1.28, 0.05), 'pathrocks': (1.25, 0.05), 'bush': (1.22, 0.02)}  # a picture's colours times this, plus this
TILE = 0.8  # the roof tiles' picture is made this light on average (0..1): its colour is the house's
# The shared pictures, in the order of their numbers. (source, what it is cut by: 'a' its own alpha)
LAYERS = [
    ('flat', None), ('plaster', 'house'), ('wood', 'house'), ('stone', 'house'), ('rock', 'house'), ('brick', 'house'),
    ('tiles', 'house'), ('metal', 'house'), ('vine', 'house'),
    ('furniture', PROPS + '/Textures/T_Trim_Furniture_BaseColor.png'), ('iron', PROPS + '/Textures/T_Trim_Metal_BaseColor.png'),
    ('trim', PROPS + '/Textures/T_Trim_Props_BaseColor.png'), ('cloth', PROPS + '/Textures/T_Trim_Cloth_BaseColor.png'),
    ('leaves', NATURE + '/Textures/Leaves.png'), ('flowers', NATURE + '/Textures/Flowers.png'), ('grass', NATURE + '/Textures/Grass.png'),
    ('bush', NATURE + '/Textures/Leaves_NormalTree_C.png'), ('bush-red', NATURE + '/Textures/Leaves_TwistedTree_C.png'),
    ('mushrooms', NATURE + '/Textures/Mushrooms.png'), ('pathrocks', NATURE + '/Textures/PathRocks_Diffuse.png'),
    ('rocks', NATURE + '/Textures/Rocks_Diffuse.png'), ('straw', 'ground:steppe'), ('planks', 'planks'),
]
L = {name: i for i, (name, _) in enumerate(LAYERS)}
# a kit's material → its layer
MAT = {
    'plaster': 'plaster', 'wood': 'wood', 'stone': 'stone', 'rock': 'rock', 'brick': 'brick', 'tiles': 'tiles', 'metal': 'metal', 'vine': 'vine', 'glass': 'flat',
    'MI_Trim_Furniture': 'furniture', 'MI_Trim_Metal': 'iron', 'MI_Trim_Metal_Vertex': 'iron', 'MI_Trim_Props': 'trim', 'MI_Trim_Props_Vertex': 'trim',
    'MI_Trim_Cloth': 'cloth', 'MI_Banner': 'cloth',
    'Leaves': 'leaves', 'Flowers': 'flowers', 'Grass': 'grass', 'Leaves_NormalTree': 'bush', 'Leaves_TwistedTree': 'bush-red',
    'Mushrooms': 'mushrooms', 'PathRocks': 'pathrocks', 'Rocks': 'rocks',
}
GLASS = (0.10, 0.13, 0.17)  # a pane's colour by day (linear), as tools/blender/megakit.py
LEAFY = {'leaves', 'flowers', 'grass', 'bush', 'bush-red'}  # these sway
FLAT_LIT = {'leaves', 'flowers', 'grass'}  # and these are lit from above whichever way a leaf faces (a bush keeps its round shading: lit flat it is a green blot)
# the wood trim sheet's bands (v, glTF's): light planks, dark planks (megakit.py LIGHT, DARK)
LIGHT, DARK = (0.003, 0.124), (0.312, 0.432)


# ---------------------------------------------------------------- a model as numbers (the game's axes: y up, +z its front)
class Mesh:
    def __init__(self, pos, nor, uv, col, kit, idx):
        self.pos, self.nor, self.uv, self.col, self.kit, self.idx = pos, nor, uv, col, kit, idx

    @staticmethod
    def empty():
        return Mesh(np.zeros((0, 3), np.float32), np.zeros((0, 3), np.float32), np.zeros((0, 2), np.float32), np.zeros((0, 4), np.uint8), np.zeros((0, 4), np.uint8), np.zeros((0, 3), np.uint32))

    def tris(self):
        return len(self.idx)

    def bounds(self):
        return self.pos.min(0), self.pos.max(0)

    def moved(self, M):
        """A copy moved by a 4x4 matrix (numpy, the game's axes)."""
        M = np.asarray(M, np.float64)
        pos = (self.pos @ M[:3, :3].T + M[:3, 3]).astype(np.float32)
        N = np.linalg.inv(M[:3, :3]).T
        nor = self.nor @ N.T
        nor = (nor / np.maximum(1e-9, np.linalg.norm(nor, axis=1, keepdims=True))).astype(np.float32)
        idx = self.idx[:, ::-1] if np.linalg.det(M[:3, :3]) < 0 else self.idx
        return Mesh(pos, nor, self.uv, self.col, self.kit, idx.copy())

    def plus(self, other):
        n = len(self.pos)
        return Mesh(np.vstack([self.pos, other.pos]), np.vstack([self.nor, other.nor]), np.vstack([self.uv, other.uv]), np.vstack([self.col, other.col]),
                    np.vstack([self.kit, other.kit]), np.vstack([self.idx, other.idx + n]))

    def tinted(self, rgb):
        col = self.col.copy()
        col[:, :3] = np.clip(col[:, :3] * np.asarray(rgb, np.float32), 0, 255).astype(np.uint8)
        return Mesh(self.pos, self.nor, self.uv, col, self.kit, self.idx)

    def settled(self):
        """Standing on 0, the middle of its footprint over 0, 0."""
        lo, hi = self.bounds()
        pos = self.pos - np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2], np.float32)
        return Mesh(pos, self.nor, self.uv, self.col, self.kit, self.idx)


def T(x=0, y=0, z=0):
    M = np.eye(4)
    M[:3, 3] = (x, y, z)
    return M


def RY(a):
    c, s = math.cos(a), math.sin(a)
    M = np.eye(4)
    M[0, 0], M[0, 2], M[2, 0], M[2, 2] = c, s, -s, c
    return M


def RX(a):
    c, s = math.cos(a), math.sin(a)
    M = np.eye(4)
    M[1, 1], M[1, 2], M[2, 1], M[2, 2] = c, -s, s, c
    return M


def RZ(a):
    c, s = math.cos(a), math.sin(a)
    M = np.eye(4)
    M[0, 0], M[0, 1], M[1, 0], M[1, 1] = c, -s, s, c
    return M


def S(x, y=None, z=None):
    return np.diag([x, x if y is None else y, x if z is None else z, 1.0])


# ---------------------------------------------------------------- Blender → numbers
def load(path):
    """What a file holds: its mesh objects (the file's own places and sizes made theirs)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o.type == 'MESH']


def one(objs):
    """Objects joined into one, their places made its own."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return ob


def count(ob):
    ob.data.calc_loop_triangles()
    return len(ob.data.loop_triangles)


def thinned(ob, most):
    """A copy of an object with `most` triangles at most (None: as it is)."""
    c = ob.copy()
    c.data = ob.data.copy()
    bpy.context.scene.collection.objects.link(c)
    n = count(c)
    if most and n > most:
        mod = c.modifiers.new('thin', 'DECIMATE')
        mod.ratio = most / n
        ev = c.evaluated_get(bpy.context.evaluated_depsgraph_get())
        old, c.data = c.data, bpy.data.meshes.new_from_object(ev)
        c.modifiers.clear()
        bpy.data.meshes.remove(old)
    return c


def arrays(ob, tint=True):
    """An object as numbers. tint: its points' colours are its tint (the props' kit); else they say how much a leaf sways (the nature kit)."""
    me = ob.data
    me.calc_loop_triangles()
    nl, nt = len(me.loops), len(me.loop_triangles)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    lv = np.empty(nl, np.int32)
    me.loops.foreach_get('vertex_index', lv)
    nor = np.empty(nl * 3, np.float32)
    me.corner_normals.foreach_get('vector', nor)
    nor = nor.reshape(-1, 3)
    uv = np.zeros(nl * 2, np.float32)
    if me.uv_layers:
        me.uv_layers[0].data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    col = np.ones((nl, 4), np.float32)
    if me.color_attributes:
        a = me.color_attributes[0]
        raw = np.empty(len(a.data) * 4, np.float32)
        a.data.foreach_get('color', raw)
        raw = raw.reshape(-1, 4)
        col = raw[lv] if a.domain == 'POINT' else raw
    tl = np.empty(nt * 3, np.int32)
    me.loop_triangles.foreach_get('loops', tl)
    tm = np.empty(nt, np.int32)
    me.loop_triangles.foreach_get('material_index', tm)
    names = [m.name.split('.')[0] if m else '' for m in me.materials] or ['']
    layer_of = np.array([L[MAT[n]] if n in MAT else 0 for n in names], np.int32)
    leafy = np.array([MAT.get(n) in LEAFY for n in names])
    flat_lit = np.array([MAT.get(n) in FLAT_LIT for n in names])
    glass = np.array([n == 'glass' for n in names])
    tri_layer = np.repeat(layer_of[tm], 3)
    tri_leafy = np.repeat(leafy[tm], 3)
    tri_flat = np.repeat(flat_lit[tm], 3)
    tri_glass = np.repeat(glass[tm], 3)
    p = co[lv[tl]]
    n = nor[tl]
    c = col[tl][:, :3].copy()
    sway = np.zeros(len(tl), np.float32)
    if tint:
        c = np.clip(c, 0, 1)
    else:
        sway = np.where(tri_leafy, np.clip(c[:, 0], 0, 1), 0)  # (the nature kit: black at a plant's foot, white at its tips)
        c = np.where(tri_leafy[:, None], (0.62 + 0.38 * np.clip(c, 0, 1)), 1.0)  # (and a little darker at its foot)
    c[tri_glass] = GLASS
    # Blender (x, y, z up) → the game (x, y up, z): (x, z, -y); a leaf is lit from above whichever way it faces
    pos = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)
    nrm = np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1)
    nrm[tri_flat] = nrm[tri_flat] * 0.25 + np.array([0, 0.75, 0], np.float32)
    nrm[tri_leafy & ~tri_flat] = nrm[tri_leafy & ~tri_flat] * 0.7 + np.array([0, 0.3, 0], np.float32)
    nrm /= np.maximum(1e-9, np.linalg.norm(nrm, axis=1, keepdims=True))
    uvs = np.stack([uv[tl][:, 0], 1 - uv[tl][:, 1]], 1)
    cb = np.concatenate([np.round(c * 255), np.full((len(tl), 1), 255.0)], 1)
    kit = np.stack([tri_layer, np.round(sway * 255), tri_glass * 255.0, np.zeros(len(tl))], 1)
    return welded(pos, nrm, uvs, cb, kit)


def welded(pos, nor, uv, col, kit):
    """Corners with the same numbers are one point."""
    rec = np.concatenate([np.round(pos, 4), np.round(nor, 2), np.round(uv, 4), col, kit], 1)
    _, first, inv = np.unique(rec, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    return Mesh(pos[first].astype(np.float32), nor[first].astype(np.float32), uv[first].astype(np.float32), col[first].astype(np.uint8), kit[first].astype(np.uint8), inv.reshape(-1, 3).astype(np.uint32))


# ---------------------------------------------------------------- shapes of our own
class Shape:
    """Flat pieces gathered into a model: each its points (the game's axes), its picture's place, its layer and tint."""

    def __init__(self):
        self.p, self.n, self.uv, self.c, self.k = [], [], [], [], []

    def poly(self, pts, uvs, layer, col=(1, 1, 1), normals=None, sway=None):
        pts = [np.asarray(q, np.float64) for q in pts]
        if normals is None:
            nn = np.cross(pts[1] - pts[0], pts[2] - pts[0])
            nn = nn / max(1e-9, np.linalg.norm(nn))
            normals = [nn] * len(pts)
        for i in range(1, len(pts) - 1):
            for j in (0, i, i + 1):
                self.p.append(pts[j])
                self.n.append(normals[j])
                self.uv.append(uvs[j])
                self.c.append([round(col[0] * 255), round(col[1] * 255), round(col[2] * 255), 255])
                self.k.append([L[layer], 0 if sway is None else round(sway[j] * 255), 0, 0])

    def box(self, lo, hi, layer, band=(0, 1), col=(1, 1, 1), ku=0.5, top=True, bottom=False):
        """A box along the axes; its picture's band (v) round its sides, `ku` of the picture a metre."""
        (x0, y0, z0), (x1, y1, z1) = lo, hi
        ring = [(x0, z1), (x1, z1), (x1, z0), (x0, z0)]  # (anticlockwise seen from above: +z is the front)
        u = 0.0
        for i in range(4):
            a, b = ring[i], ring[(i + 1) % 4]
            d = math.hypot(b[0] - a[0], b[1] - a[1])
            self.poly([(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])], [(u, band[1]), (u + d * ku, band[1]), (u + d * ku, band[0]), (u, band[0])], layer, col)
            u += d * ku
        if top:
            self.poly([(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)], [(0, band[1]), ((x1 - x0) * ku, band[1]), ((x1 - x0) * ku, band[0]), (0, band[0])], layer, col)
        if bottom:
            self.poly([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], [(0, band[1]), ((x1 - x0) * ku, band[1]), ((x1 - x0) * ku, band[0]), (0, band[0])], layer, col)

    def tube(self, a, b, r0, r1, sides, layer, band=(0, 1), col=(1, 1, 1), ku=0.5, cap=True):
        """A round bar from a to b, r0 thick at a and r1 at b, smooth round it."""
        a, b = np.asarray(a, np.float64), np.asarray(b, np.float64)
        w = (b - a) / max(1e-9, np.linalg.norm(b - a))
        u = np.cross(w, [0, 1, 0] if abs(w[1]) < 0.9 else [1, 0, 0])
        u /= np.linalg.norm(u)
        v = np.cross(w, u)
        length = np.linalg.norm(b - a)
        for i in range(sides):
            t0, t1 = 2 * math.pi * i / sides, 2 * math.pi * (i + 1) / sides
            d0, d1 = u * math.cos(t0) + v * math.sin(t0), u * math.cos(t1) + v * math.sin(t1)
            # (anticlockwise seen from outside)
            self.poly([a + d1 * r0, a + d0 * r0, b + d0 * r1, b + d1 * r1],
                      [((i + 1) / sides * ku * 2, band[1]), (i / sides * ku * 2, band[1]), (i / sides * ku * 2, band[1] - (band[1] - band[0]) * min(1, length * ku)), ((i + 1) / sides * ku * 2, band[1] - (band[1] - band[0]) * min(1, length * ku))],
                      layer, col, normals=[d1, d0, d0, d1])
            if cap:
                mid = (band[0] + band[1]) / 2
                self.poly([b, b + d1 * r1, b + d0 * r1], [(0.5, mid)] * 3, layer, col, normals=[w, w, w])
                self.poly([a, a + d0 * r0, a + d1 * r0], [(0.5, mid)] * 3, layer, col, normals=[-w, -w, -w])

    def lathe(self, profile, sides, layer, col=(1, 1, 1), ku=0.25, kv=0.25, tints=None):
        """A turned shape: profile [(r, y)] from the bottom up, round the upright; its picture laid `ku` a metre round and `kv` up."""
        rows = len(profile)
        nrm = []
        for j, (r, y) in enumerate(profile):
            (ra, ya), (rb, yb) = profile[max(0, j - 1)], profile[min(rows - 1, j + 1)]
            dy, dr = yb - ya, rb - ra
            ln = math.hypot(dy, dr) or 1
            nrm.append((dy / ln, -dr / ln))  # (outward, up)
        girth = 2 * math.pi * max(r for r, _ in profile)
        for j in range(rows - 1):
            (r0, y0), (r1, y1) = profile[j], profile[j + 1]
            for i in range(sides):
                t0, t1 = 2 * math.pi * i / sides, 2 * math.pi * (i + 1) / sides
                pts, nn, uvs = [], [], []
                for (r, y, t, jj) in ((r0, y0, t0, j), (r0, y0, t1, j), (r1, y1, t1, j + 1), (r1, y1, t0, j + 1)):
                    pts.append((r * math.sin(t), y, r * math.cos(t)))
                    no, nu = nrm[jj]
                    nn.append(np.array([no * math.sin(t), nu, no * math.cos(t)]))
                    uvs.append((t / (2 * math.pi) * girth * ku, 1 - y * kv))
                c = col if tints is None else tints[(i * 7 + j * 3) % len(tints)]
                if r0 < 1e-6:
                    self.poly([pts[0], pts[2], pts[3]], [uvs[0], uvs[2], uvs[3]], layer, c, normals=[nn[0], nn[2], nn[3]])
                elif r1 < 1e-6:
                    self.poly(pts[:3], uvs[:3], layer, c, normals=nn[:3])
                else:
                    self.poly(pts, uvs, layer, c, normals=nn)

    def add(self, mesh, M=None):
        m = mesh.moved(M) if M is not None else mesh
        for t in m.idx:
            for j in t:
                self.p.append(m.pos[j])
                self.n.append(m.nor[j])
                self.uv.append(m.uv[j])
                self.c.append(m.col[j])
                self.k.append(m.kit[j])

    def mesh(self):
        return welded(np.array(self.p, np.float64), np.array(self.n, np.float64), np.array(self.uv, np.float64), np.array(self.c, np.float64), np.array(self.k, np.float64))


# ---------------------------------------------------------------- the pictures
def glb_images(path):
    d = open(path, 'rb').read()
    n = struct.unpack('<I', d[12:16])[0]
    j = json.loads(d[20:20 + n])
    base = 20 + n + 8
    out = {}
    for im in j.get('images', []):
        bv = j['bufferViews'][im['bufferView']]
        o = base + bv.get('byteOffset', 0)
        out[im.get('name')] = Image.open(io.BytesIO(d[o:o + bv['byteLength']]))
    return out


def bled(im):
    """A see-through picture's colour carried out past its edge (a smaller copy of it has no dark rim)."""
    a = np.asarray(im.split()[3], np.float32) / 255
    out = np.asarray(im.convert('RGB'), np.float32).copy()
    known = a > 0.5
    if not known.any():
        return im
    mean = out[known].mean(0)
    out[~known] = 0
    for _ in range(40):  # (each pass: a dot with no colour takes the mean of its coloured neighbours)
        if known.all():
            break
        acc, w = np.zeros_like(out), np.zeros(known.shape, np.float32)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx or dy:
                    acc += np.roll(out * known[..., None], (dy, dx), (0, 1))
                    w += np.roll(known, (dy, dx), (0, 1))
        grow = ~known & (w > 0)
        out[grow] = acc[grow] / w[grow][:, None]
        known = known | grow
    out[~known] = mean
    return Image.merge('RGBA', [Image.fromarray(np.clip(out[..., k], 0, 255).astype(np.uint8)) for k in range(3)] + [im.split()[3]])


def pictures():
    """The shared pictures' file, its see-through part, and what the json says of them."""
    house = {}
    for f in ('farmhouse', 'cottage'):
        house.update(glb_images(os.path.join(HOUSES, f + '.glb')))
    ground, info = None, None
    cells, alpha, mean, cut = [], [], [], []
    for name, src in LAYERS:
        if src is None:
            im = Image.new('RGBA', (LAYER, LAYER), (255, 255, 255, 255))
        elif src == 'house':
            im = house[name].convert('RGBA')
            if name == 'tiles':  # (pale and nearly colourless, its shades kept: a house's roof takes its colour from the house: KIT.roofs)
                a = np.asarray(im.convert('RGB'), np.float32) / 255
                grey = (a * np.array([0.5, 0.35, 0.15])).sum(2, keepdims=True)
                a = grey * 0.82 + a * 0.18
                a = np.clip(a * (TILE / a.mean()), 0, 1)
                im = Image.fromarray((a * 255).astype(np.uint8)).convert('RGBA')
        elif src == 'planks':  # (the trim sheet's light planks, row under row, each row a little lighter or darker: a picture that meets itself both ways)
            wood = house['wood'].convert('RGB').resize((LAYER, LAYER), Image.LANCZOS)
            band = wood.crop((0, round(LIGHT[0] * LAYER) + 1, LAYER, round(LIGHT[1] * LAYER) - 1))
            im, rows = Image.new('RGB', (LAYER, LAYER)), 8
            for r in range(rows):
                k = (0.86, 1.04, 0.94, 1.1, 0.9, 1.0, 0.82, 1.06)[r]
                row = band.resize((LAYER, LAYER // rows), Image.LANCZOS).point(lambda v, k=k: min(255, round(v * k)))
                im.paste(row.transform(row.size, Image.AFFINE, (1, 0, (r * 197) % LAYER, 0, 1, 0)) if False else Image.fromarray(np.roll(np.asarray(row), (r * 197) % LAYER, 1)), (0, r * (LAYER // rows)))
            im = im.convert('RGBA')
        elif src.startswith('ground:'):
            if ground is None:
                ground = Image.open('assets/tex/island-ground.jpg')
                info = json.load(open('assets/tex/island-ground.json'))
            k, s = info['layers'].index(src[7:]), info['size']
            im = ground.crop((0, k * s, s, (k + 1) * s)).convert('RGB')
            if src == 'ground:steppe':  # (hay: paler and yellower than the steppe's dry earth, its shades kept)
                a = np.asarray(im, np.float32) / 255
                grey = a.mean(2, keepdims=True)
                a = np.clip((grey * 0.35 + a * 0.65) * np.array([1.18, 1.12, 0.78]) + 0.06, 0, 1)
                im = Image.fromarray((a * 255).astype(np.uint8))
            im = im.convert('RGBA')
        else:
            im = Image.open(src).convert('RGBA')
            if name in LIFT:  # (painted dark: under the game's sun a rock is a black lump, a bush a dark blot)
                k, add = LIFT[name]
                rgb = np.clip(np.asarray(im.convert('RGB'), np.float32) / 255 * k + add, 0, 1)
                im = Image.merge('RGBA', [Image.fromarray((rgb[..., i] * 255).astype(np.uint8)) for i in range(3)] + [im.split()[3]])
        im = im.convert('RGBa').resize((LAYER, LAYER), Image.LANCZOS).convert('RGBA')  # (sized with its colour times its alpha: a clear dot's colour does not leak into its neighbours)
        a = np.asarray(im.split()[3])
        seen = a > 127
        if (~seen).any():
            im = bled(im)
            cut.append(name)
        rgb = np.asarray(im.convert('RGB'), np.float32)
        lin = np.where(rgb / 255 <= 0.04045, rgb / 255 / 12.92, ((rgb / 255 + 0.055) / 1.055) ** 2.4)
        m = lin[seen].mean(0) if seen.any() else lin.reshape(-1, 3).mean(0)
        mean.append([round(float(v), 4) for v in m])  # (as light is counted: what a model wears before the pictures have come)
        cells.append(im.convert('RGB'))
        alpha.append(im.split()[3])
    rows = (len(LAYERS) + COLS - 1) // COLS
    sheet, mask = Image.new('RGB', (COLS * LAYER, rows * LAYER)), Image.new('L', (COLS * LAYER, rows * LAYER), 255)
    for i, (c, a) in enumerate(zip(cells, alpha)):
        sheet.paste(c, ((i % COLS) * LAYER, (i // COLS) * LAYER))
        mask.paste(a, ((i % COLS) * LAYER, (i // COLS) * LAYER))
    os.makedirs(TEX, exist_ok=True)
    sheet.save(os.path.join(TEX, 'zone-kit.jpg'), quality=QUALITY, optimize=True)
    mask.save(os.path.join(TEX, 'zone-kit-a.png'), optimize=True)
    os.makedirs(TMP, exist_ok=True)
    for i, (name, _) in enumerate(LAYERS):  # (each layer as a file of its own, for the sheet's materials)
        Image.merge('RGBA', list(cells[i].split()) + [alpha[i]]).save(os.path.join(TMP, name + '.png'))
    return {'size': LAYER, 'cols': COLS, 'layers': [n for n, _ in LAYERS], 'cut': cut, 'mean': mean}


# ---------------------------------------------------------------- the file
def write_glb(path, meshes):
    """meshes: [(name, Mesh)] → one .glb, a mesh a node, no material."""
    blob, views, accessors, nodes, gl_meshes = bytearray(), [], [], [], []

    def view(data, target):
        while len(blob) % 4:
            blob.append(0)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), 'target': target})
        blob.extend(data)
        return len(views) - 1

    def acc(arr, ctype, kind, normalized=False, minmax=False):
        a = {'bufferView': view(arr.tobytes(), 34963 if kind == 'SCALAR' else 34962), 'componentType': ctype, 'count': arr.size if kind == 'SCALAR' else len(arr), 'type': kind}
        if normalized:
            a['normalized'] = True
        if minmax:
            a['min'], a['max'] = [float(v) for v in arr.min(0)], [float(v) for v in arr.max(0)]
        accessors.append(a)
        return len(accessors) - 1

    for name, m in meshes:
        big = len(m.pos) > 65535
        prim = {'attributes': {
            'POSITION': acc(m.pos.astype('<f4'), 5126, 'VEC3', minmax=True), 'NORMAL': acc(m.nor.astype('<f4'), 5126, 'VEC3'),
            'TEXCOORD_0': acc(m.uv.astype('<f4'), 5126, 'VEC2'), 'COLOR_0': acc(m.col.astype(np.uint8), 5121, 'VEC4', normalized=True),
            '_KIT': acc(m.kit.astype(np.uint8), 5121, 'VEC4'),
        }, 'indices': acc(m.idx.reshape(-1).astype('<u4' if big else '<u2'), 5125 if big else 5123, 'SCALAR'), 'mode': 4}
        gl_meshes.append({'name': name, 'primitives': [prim]})
        nodes.append({'name': name, 'mesh': len(gl_meshes) - 1})
    while len(blob) % 4:
        blob.append(0)
    doc = {'asset': {'version': '2.0', 'generator': 'tools/blender/zone-kit.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes,
           'meshes': gl_meshes, 'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(text) + 8 + len(blob)))
        f.write(struct.pack('<I4s', len(text), b'JSON') + text)
        f.write(struct.pack('<I4s', len(blob), b'BIN\x00') + bytes(blob))
    return os.path.getsize(path)


# ---------------------------------------------------------------- the models
FRONT = Matrix.Rotation(math.pi, 4, 'Z')  # (a house of houses.py looks along Blender's +Y: turned to -Y, the game's +z)


def from_file(path, near=None, far=None, pick=None, turn=0.0, scale=1.0, tint=True, box=False):
    """A kit's model → (near, far or None). near, far: triangles at most (far None: not seen from afar; `box`: its far
    look is a box of its mean colours... not used yet); pick: only the objects whose name has this; turn: rad about the upright."""
    objs = load(path)
    if pick:
        objs = [o for o in objs if pick(o.name)]
    ob = one(objs)
    M = Matrix.Rotation(turn, 4, 'Z') @ Matrix.Scale(scale, 4)
    ob.data.transform(M)
    ob.data.update()
    lo, hi = HF.bounds(ob)
    off = np.array([(lo.x + hi.x) / 2, lo.z, -(lo.y + hi.y) / 2], np.float32)  # (Blender's z up → the game's y; both stand where the whole model does)
    out = []
    for most in (near, far):
        if most is None and out:
            out.append(None)
            continue
        m = arrays(thinned(ob, most), tint)
        m.pos = m.pos - off
        out.append(m)
    return out[0], out[1]


def house(name):
    objs = {o.name: o for o in load(os.path.join(HOUSES, name + '.glb'))}
    out = []
    for key in (name, name + '-far'):
        ob = one([objs[key]])
        ob.data.transform(FRONT)
        ob.data.update()
        out.append(arrays(ob))
    return out[0], out[1]  # (as houses.py left it: its walls' footprint over 0, 0, its base at 0, its foot under it)


def mega(name, far=True):
    objs = {o.name: o for o in load(os.path.join(MEGA, name + '.glb'))}
    out = []
    for key in (name, name + '-far'):
        ob = one([objs[key]])
        out.append(arrays(ob))
    lo, hi = out[0].bounds()
    off = np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2], np.float32)
    for m in out:
        m.pos = m.pos - off
    return out[0], (out[1] if far else None)


def prop(name, near, far=None, **kw):
    return from_file(os.path.join(PROPS, 'Exports/glTF', name + '.gltf'), near, far, **kw)


def plant(name, near, far=None, **kw):
    return from_file(os.path.join(NATURE, 'glTF', name + '.gltf'), near, far, tint=False, **kw)


# ---- what no kit has, drawn by code (the game's axes; metres)
def haystack():
    S_ = Shape()
    gold = [(1.0, 0.98, 0.78), (0.94, 0.9, 0.7), (1.0, 1.0, 0.84), (0.88, 0.85, 0.66)]
    S_.lathe([(1.55, 0.0), (1.7, 0.45), (1.6, 1.1), (1.25, 1.75), (0.7, 2.3), (0.0, 2.6)], 12, 'straw', ku=0.3, kv=0.3, tints=gold)
    return S_.mesh(), S_.mesh()


def hay_bale():
    S_ = Shape()
    S_.tube((-0.6, 0.55, 0), (0.6, 0.55, 0), 0.55, 0.55, 10, 'straw', col=(1.0, 0.97, 0.76), ku=0.6)
    return S_.mesh(), None


def well():
    S_ = Shape()
    S_.lathe([(1.05, 0.0), (1.05, 0.85), (0.8, 0.85), (0.8, 0.25)], 12, 'stone', ku=0.5, kv=0.47)
    for x in (-0.95, 0.95):
        S_.box((x - 0.09, 0.0, -0.09), (x + 0.09, 2.5, 0.09), 'wood', DARK, ku=0.5)
    S_.box((-1.15, 2.42, -0.07), (1.15, 2.56, 0.07), 'wood', DARK, ku=0.5)
    S_.tube((-0.95, 1.55, 0), (0.95, 1.55, 0), 0.07, 0.07, 6, 'wood', LIGHT)
    for sgn in (-1, 1):  # (a little roof of planks)
        S_.poly([(-1.3, 2.5, sgn * 0.95), (1.3, 2.5, sgn * 0.95), (1.3, 3.05, 0), (-1.3, 3.05, 0)][::sgn], [(0, LIGHT[1]), (1.3, LIGHT[1]), (1.3, LIGHT[0]), (0, LIGHT[0])][::sgn], 'wood')
        S_.poly([(-1.3, 2.47, sgn * 0.95), (1.3, 2.47, sgn * 0.95), (1.3, 3.02, 0), (-1.3, 3.02, 0)][::-sgn], [(0, DARK[1]), (1.3, DARK[1]), (1.3, DARK[0]), (0, DARK[0])][::-sgn], 'wood')
    S_.tube((0, 1.55, 0), (0, 0.95, 0), 0.015, 0.015, 4, 'wood', DARK, cap=False)
    bucket, _ = prop('Bucket_Wooden_1', 220)
    S_.add(bucket, T(0, 0.9, 0))
    m = S_.mesh()
    F = Shape()
    F.lathe([(1.05, 0.0), (1.05, 0.85)], 8, 'stone', ku=0.5, kv=0.47)
    for x in (-0.95, 0.95):
        F.box((x - 0.09, 0.0, -0.09), (x + 0.09, 2.5, 0.09), 'wood', DARK, top=False)
    for sgn in (-1, 1):
        F.poly([(-1.3, 2.5, sgn * 0.95), (1.3, 2.5, sgn * 0.95), (1.3, 3.05, 0), (-1.3, 3.05, 0)][::sgn], [(0, LIGHT[1]), (1.3, LIGHT[1]), (1.3, LIGHT[0]), (0, LIGHT[0])][::sgn], 'wood')
    return m, F.mesh()


def signpost():
    S_ = Shape()
    S_.box((-0.07, 0, -0.07), (0.07, 2.6, 0.07), 'wood', DARK, ku=0.5)
    for y, a, w in ((2.15, 0.25, 1.0), (1.75, -2.6, 0.85), (1.38, 1.4, 0.7)):
        B = Shape()
        B.box((0.05, -0.13, -0.025), (w, 0.13, 0.025), 'wood', LIGHT, ku=0.5, bottom=True)
        B.poly([(w, -0.13, 0.025), (w + 0.16, 0, 0.025), (w, 0.13, 0.025)], [(0, LIGHT[1]), (0.1, LIGHT[0]), (0, LIGHT[0])], 'wood')
        B.poly([(w, 0.13, -0.025), (w + 0.16, 0, -0.025), (w, -0.13, -0.025)], [(0, LIGHT[1]), (0.1, LIGHT[0]), (0, LIGHT[0])], 'wood')
        S_.add(B.mesh(), T(0, y, 0) @ RY(a))
    return S_.mesh(), None


def lamp_post():
    S_ = Shape()
    S_.box((-0.08, 0, -0.08), (0.08, 3.1, 0.08), 'wood', DARK, ku=0.5)
    S_.box((-0.05, 2.85, 0.0), (0.05, 2.95, 0.6), 'wood', DARK, ku=0.5, bottom=True)
    lantern, _ = prop('Lantern_Wall', 420)
    lo, hi = lantern.bounds()
    S_.add(lantern, T(0, 2.9 - (hi[1] - lo[1]), 0.5) @ S(0.8))
    return S_.mesh(), None


def campfire():
    S_ = Shape()
    stone, _ = plant('Pebble_Square_4', 30)
    for i in range(9):
        a = i / 9 * 2 * math.pi + 0.2 * math.sin(i * 2.3)
        k = 1.25 + 0.5 * ((i * 0.37) % 1)
        S_.add(stone, T(math.sin(a) * 0.8, -0.02, math.cos(a) * 0.8) @ RY(i * 1.7) @ S(k, k * 1.6, k))
    for i in range(5):
        a = i / 5 * 2 * math.pi + 0.3
        S_.tube((math.sin(a) * 0.55, 0.06, math.cos(a) * 0.55), (-math.sin(a) * 0.12, 0.42, -math.cos(a) * 0.12), 0.075, 0.06, 6, 'wood', DARK, col=(0.5, 0.42, 0.36))
    S_.lathe([(0.0, 0.03), (0.62, 0.02)], 9, 'flat', col=(0.05, 0.045, 0.04))
    return S_.mesh(), None


def stakes():
    """A piece of an orc camp's fence: three sharpened stakes leaning a little, lashed by a bar."""
    S_ = Shape()
    for i, (x, h, lean) in enumerate(((-0.42, 2.3, 0.06), (0.0, 2.6, -0.03), (0.42, 2.2, 0.08))):
        top = (x + lean, h, lean * 0.6)
        S_.tube((x, -0.3, 0), top, 0.13, 0.1, 6, 'wood', DARK, col=(0.62, 0.52, 0.44), cap=False)
        S_.tube(top, (top[0] + lean * 0.3, h + 0.42, top[2]), 0.1, 0.0, 6, 'wood', LIGHT, col=(0.9, 0.84, 0.7), cap=False)
    S_.tube((-0.6, 1.35, 0.12), (0.6, 1.45, 0.12), 0.05, 0.05, 5, 'wood', DARK)
    return S_.mesh(), S_.mesh()


def bones():
    S_ = Shape()
    ivory = (0.86, 0.82, 0.7)
    for i in range(5):  # (ribs: arcs of short bars)
        z = -0.5 + i * 0.25
        prev = None
        for k in range(6):
            t = -0.2 + k / 5 * (math.pi + 0.4)
            p = (math.cos(t) * (0.42 - 0.03 * abs(i - 2)), abs(math.sin(t)) * (0.55 - 0.05 * abs(i - 2)) + 0.03, z + 0.03 * k)
            if prev:
                S_.tube(prev, p, 0.035, 0.03, 4, 'flat', col=ivory, cap=False)
            prev = p
    S_.tube((0, 0.1, -0.7), (0, 0.12, 0.8), 0.06, 0.05, 5, 'flat', col=ivory)
    knob = Shape()
    knob.lathe([(0.0, -0.09), (0.09, 0.0), (0.0, 0.09)], 5, 'flat', col=ivory)
    knob = knob.mesh()
    for (a, b) in (((0.8, 0.06, 0.3), (1.5, 0.08, -0.1)), ((-0.9, 0.06, -0.4), (-1.4, 0.07, 0.4))):
        S_.tube(a, b, 0.05, 0.05, 5, 'flat', col=ivory)
        for e in (a, b):
            S_.add(knob, T(*e))
    dome = Shape()
    dome.lathe([(0.0, 0.0), (0.2, 0.06), (0.24, 0.2), (0.16, 0.34), (0.0, 0.38)], 7, 'flat', col=ivory)  # (a skull's dome)
    S_.add(dome.mesh(), T(0.15, 0.0, 1.1))
    return S_.mesh(), None


def banner():
    """A banner on a post (the props kit's hangs from a wall)."""
    out = []
    for most in (None, 60):
        S_ = Shape()
        S_.box((-0.07, 0, -0.07), (0.07, 3.6, 0.07), 'wood', DARK, ku=0.5)
        b, _ = prop('Banner_1', most)
        lo, hi = b.bounds()
        S_.add(b, T(0.05 - lo[0], 3.5 - hi[1], 0))
        out.append(S_.mesh())
    return out[0], out[1]


PIER = {'long': 15.0, 'near': 3600, 'far': 480, 'tint': (0.74, 0.69, 0.62)}  # m: its length; triangles; its planks' tint (weathered)


def pier():
    """The pier with its boat (Higgsfield's, Tripo's: its own picture came blank, so it wears the kit's planks, laid by
    where a point is: across the deck on what looks up, along a post on what looks aside). Its length along the
    game's z, its seaward end at +z, its DECK at height 0 (the page and the Sim stand it by its deck: over the water)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(RAW, 'pier.glb'), merge_vertices=True)
    ob = HF.one_mesh()
    lo, hi = HF.bounds(ob)
    ob.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Scale(PIER['long'] / max(hi - lo), 4))
    ob.data.update()
    me = ob.data
    me.calc_loop_triangles()
    lo, hi = HF.bounds(ob)
    # the deck: the height at which the most of what looks up lies
    area = {}
    for t in me.loop_triangles:
        if t.normal.z > 0.9:
            z = round(t.center.z, 1)
            area[z] = area.get(z, 0) + t.area
    deck = max(area, key=area.get)
    xs = [v.co.x for t in me.loop_triangles if t.normal.z > 0.9 and abs(t.center.z - deck) < 0.15 for v in [me.vertices[i] for i in t.vertices]]
    ys = [v.co.y for t in me.loop_triangles if t.normal.z > 0.9 and abs(t.center.z - deck) < 0.15 for v in [me.vertices[i] for i in t.vertices]]
    print(f'    pier: its deck {deck - lo.z:.2f} m over its posts\' feet, x {min(xs):.2f} .. {max(xs):.2f}, z {-max(ys):.2f} .. {-min(ys):.2f} (the game\'s axes, before it is centred on its deck)')
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    ob.data.transform(Matrix.Translation((-cx, -cy, -deck - 0.06)))
    ob.data.update()
    out = []
    for most in (PIER['near'], PIER['far']):
        c = thinned(ob, most)
        me = c.data
        me.calc_loop_triangles()
        S_ = Shape()
        for t in me.loop_triangles:
            pts = [me.vertices[i].co for i in t.vertices]
            n = t.normal
            g = [(p.x, p.z, -p.y) for p in pts]
            if abs(n.z) > 0.7:
                uv = [(x * 0.5, z * 0.5) for x, y, z in g]  # (a plank across the deck)
            elif abs(n.x) > abs(n.y):
                uv = [(y * 0.5, z * 0.5) for x, y, z in g]
            else:
                uv = [(y * 0.5, x * 0.5) for x, y, z in g]
            nn = [me.vertices[i].normal for i in t.vertices]
            S_.poly(g, uv, 'planks', PIER['tint'], normals=[np.array([q.x, q.z, -q.y]) for q in nn])
        out.append(S_.mesh())
    return out[0], out[1]


def menhir(src, tall, far):
    """A standing stone: a rock of the nature kit stood on end."""
    a, b = plant(src, None, far)
    M = S(0.55, tall, 0.5)
    lo, hi = a.moved(M).bounds()
    off = T(-(lo[0] + hi[0]) / 2, -lo[1] - 0.25, -(lo[2] + hi[2]) / 2)
    return a.moved(off @ M), b.moved(off @ M)


def cairn():
    S_ = Shape()
    rock, _ = plant('Rock_Medium_2', 70)
    for i, (k, y) in enumerate(((0.36, 0.0), (0.28, 0.42), (0.21, 0.76), (0.15, 1.02), (0.1, 1.2))):
        S_.add(rock, T(0.04 * math.sin(i * 2.1), y, 0.04 * math.cos(i * 1.3)) @ RY(i * 1.9) @ S(k, k * 0.62, k))
    m = S_.mesh()
    return m, m


def wheat():
    """A tuft of wheat: blades with heavy heads, its colours its own (no picture)."""
    S_ = Shape()
    for b in range(5):
        a = b * 2.39996 + 0.4
        ca, sa = math.cos(a), math.sin(a)
        h = 0.78 + 0.22 * ((b * 0.618) % 1)
        o, lean = 0.05 + 0.07 * ((b * 0.382) % 1), 0.1 + 0.12 * ((b * 0.71) % 1)
        pts = [(-0.022, 0, 0), (0.022, 0, 0), (0.016, h * 0.72, lean * 0.5), (-0.016, h * 0.72, lean * 0.5), (0.036, h * 0.8, lean * 0.62), (-0.036, h * 0.8, lean * 0.62), (0, h, lean)]
        w = [(x * ca + (z + o) * sa, y, -x * sa + (z + o) * ca) for x, y, z in pts]
        up = [np.array([0.0, 1.0, 0.0])] * 4
        stem, head = (0.62, 0.58, 0.2), (1.0, 0.82, 0.3)
        S_.poly([w[0], w[1], w[2], w[3]], [(0.5, 0.5)] * 4, 'flat', stem, normals=up, sway=[0, 0, 0.7, 0.7])
        S_.poly([w[3], w[2], w[4], w[5]], [(0.5, 0.5)] * 4, 'flat', head, normals=up, sway=[0.7, 0.7, 0.85, 0.85])
        S_.poly([w[5], w[4], w[6]], [(0.5, 0.5)] * 3, 'flat', head, normals=up[:3], sway=[0.85, 0.85, 1])
    return S_.mesh(), None


def flower(petal, n, tall, head, tilt=0.6, spread=0.0):
    """A few flowers on thin stems, a leaf at each foot: the nature kit's flower heads (Petal_n; several: in turn),
    made `head` m wide. spread: m: a clump of a flower bed stands this wide (none: a few stems together)."""
    heads = []
    for name in (petal if isinstance(petal, (list, tuple)) else [petal]):
        hd, _ = plant(name, None)
        lo, hi = hd.bounds()
        heads.append((hd, lo, hi, head / max(hi[0] - lo[0], hi[2] - lo[2])))
    S_ = Shape()
    up = [np.array([0.0, 1.0, 0.0])] * 4
    green = (0.34, 0.55, 0.2)
    for i in range(n):
        hd, lo, hi, k = heads[i % len(heads)]
        a = i * 2.39996 + 0.7
        r = 0.0 if n == 1 else (spread * math.sqrt((i + 0.5) / n) if spread else 0.07 + 0.05 * ((i * 0.618) % 1))
        h = tall * (0.75 + 0.25 * ((i * 0.382 + 0.2) % 1))
        x, z = math.sin(a) * r, math.cos(a) * r
        tx, tz = x + math.sin(a) * 0.05, z + math.cos(a) * 0.05
        ca, sa = math.cos(a + 1.2), math.sin(a + 1.2)
        S_.poly([(x - ca * 0.012, 0, z - sa * 0.012), (x + ca * 0.012, 0, z + sa * 0.012), (tx + ca * 0.008, h, tz + sa * 0.008), (tx - ca * 0.008, h, tz - sa * 0.008)], [(0.5, 0.5)] * 4, 'flat', green, normals=up, sway=[0, 0, 0.9, 0.9])
        S_.poly([(x, 0.02, z), (x + ca * 0.1 + sa * 0.03, 0.1, z + sa * 0.1 - ca * 0.03), (x + ca * 0.17, 0.07, z + sa * 0.17), (x + ca * 0.1 - sa * 0.03, 0.1, z + sa * 0.1 + ca * 0.03)], [(0.5, 0.5)] * 4, 'flat', (0.3, 0.5, 0.18), normals=up, sway=[0, 0.2, 0.3, 0.2])
        H = hd.moved(T(tx, h, tz) @ RY(a) @ RX(tilt * (0.6 + 0.4 * ((i * 0.53) % 1))) @ S(k) @ T(-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2))
        H.kit[:, 1] = 235
        S_.add(H)
    return S_.mesh(), None


def crop():
    """A crop's plant: a tuft of leaves from one root (beet, carrot: what a row of a field is made of), its colours its own."""
    S_ = Shape()
    up = [np.array([0.0, 1.0, 0.0])] * 4
    for b in range(7):
        a = b * 2.39996 + 0.3
        ca, sa = math.cos(a), math.sin(a)
        ln, h = 0.2 + 0.1 * ((b * 0.618) % 1), 0.2 + 0.14 * ((b * 0.382) % 1)
        w = 0.05 + 0.02 * ((b * 0.71) % 1)
        g = (0.2 + 0.07 * (b % 3), 0.5 + 0.08 * ((b * 5) % 3), 0.13 + 0.03 * (b % 2))
        mid, tip = (ca * ln * 0.5, h, sa * ln * 0.5), (ca * ln, h * 0.72, sa * ln)
        px, pz = -sa, ca
        S_.poly([(-px * 0.012, 0, -pz * 0.012), (px * 0.012, 0, pz * 0.012), (mid[0] + px * w, mid[1], mid[2] + pz * w), (mid[0] - px * w, mid[1], mid[2] - pz * w)], [(0.5, 0.5)] * 4, 'flat', g, normals=up, sway=[0, 0, 0.5, 0.5])
        S_.poly([(mid[0] - px * w, mid[1], mid[2] - pz * w), (mid[0] + px * w, mid[1], mid[2] + pz * w), tip], [(0.5, 0.5)] * 3, 'flat', (g[0] * 1.15, g[1] * 1.12, g[2] * 1.1), normals=up[:3], sway=[0.5, 0.5, 0.9])
    return S_.mesh(), None


def cabbage():
    """A head of cabbage: a pale round head in a few dark outer leaves."""
    S_ = Shape()
    S_.lathe([(0.0, 0.0), (0.1, 0.02), (0.15, 0.1), (0.13, 0.2), (0.07, 0.26), (0.0, 0.27)], 7, 'flat', tints=[(0.5, 0.68, 0.36), (0.58, 0.74, 0.42), (0.45, 0.63, 0.33)])
    up = [np.array([0.0, 1.0, 0.0])] * 4
    for b in range(5):
        a = b * 1.2566 + 0.4
        ca, sa = math.cos(a), math.sin(a)
        px, pz = -sa, ca
        g = (0.2 + 0.04 * (b % 2), 0.46 + 0.06 * (b % 3), 0.2)
        S_.poly([(ca * 0.08 - px * 0.1, 0.03, sa * 0.08 - pz * 0.1), (ca * 0.08 + px * 0.1, 0.03, sa * 0.08 + pz * 0.1), (ca * 0.3 + px * 0.13, 0.13, sa * 0.3 + pz * 0.13), (ca * 0.3 - px * 0.13, 0.13, sa * 0.3 - pz * 0.13)], [(0.5, 0.5)] * 4, 'flat', g, normals=up, sway=[0, 0, 0.3, 0.3])
    return S_.mesh(), None


def own_picture(name, src, size, near, far, turn=0.0):
    """A Higgsfield model with its own picture → assets/models/zone/<name>.glb (as tools/hf/props.py fits a prop): `size` m its largest side."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(RAW, src + '.glb'), merge_vertices=True)
    ob = HF.one_mesh()
    lo, hi = HF.bounds(ob)
    k = size / max(hi - lo)
    ob.data.transform(Matrix.Rotation(turn, 4, 'Z') @ Matrix.Scale(k, 4))
    ob.data.update()
    lo, hi = HF.bounds(ob)
    ob.data.transform(Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z)))
    ob.data.update()
    lo, hi = HF.bounds(ob)
    img = HF.picture_of(ob)
    mat = ob.data.materials[0]
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Metallic'].default_value = 0
    bsdf.inputs['Roughness'].default_value = 1
    img.scale(PICTURE, PICTURE)
    img.pack()
    out = []
    for key, most in ((name, near), (name + '-far', far)):
        c = ob.copy()
        c.data = ob.data.copy()
        c.name = c.data.name = key
        bpy.context.scene.collection.objects.link(c)
        bpy.ops.object.select_all(action='DESELECT')
        c.select_set(True)
        bpy.context.view_layer.objects.active = c
        HF.thin(c, most)
        for p in c.data.polygons:
            p.use_smooth = True
        out.append(count(c))
    bpy.data.objects.remove(ob)
    dst = os.path.join(MODELS, name + '.glb')
    os.makedirs(MODELS, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', use_selection=False, export_apply=True, export_yup=True, export_animations=False, export_skins=False,
                              export_morph=False, export_cameras=False, export_lights=False, export_image_format='JPEG', export_jpeg_quality=82, export_image_quality=82,
                              export_normals=True, export_tangents=False, export_draco_mesh_compression_enable=False)
    return {'size': [round(hi.x - lo.x, 2), round(hi.y - lo.y, 2), round(hi.z - lo.z, 2)], 'tris': out, 'bytes': os.path.getsize(dst), 'own': True}


# name → how it is made: a function that gives (near, far or None). (far: what is seen past some 90 m; None: a small thing, not drawn there)
KIT = {
    # the buildings (tools/blender/houses.py made them; here their nine pictures become layers)
    'cottage': lambda: house('cottage'), 'farmhouse': lambda: house('farmhouse'), 'townhouse': lambda: house('townhouse'),
    'barn': lambda: house('barn'), 'corner': lambda: house('corner'), 'tower': lambda: house('tower'),
    'fence': lambda: mega('fence'), 'fence-ext': lambda: mega('fence-ext'), 'wagon': lambda: mega('wagon'), 'crate': lambda: mega('crate', far=False),
    # the props' kit
    'barrel': lambda: prop('Barrel', None), 'barrel-apples': lambda: prop('Barrel_Apples', 1500), 'bench': lambda: prop('Bench', 220),
    'stall': lambda: prop('Stall_Empty', 1000, 320), 'stall-cart': lambda: prop('Stall_Cart_Empty', 1500, 420), 'table': lambda: prop('Table_Large', 420),
    'bag': lambda: prop('Bag', 300), 'bucket': lambda: prop('Bucket_Wooden_1', 240), 'crate-farm': lambda: prop('FarmCrate_Empty', 320),
    'crate-apples': lambda: prop('FarmCrate_Apple', 620), 'crate-carrots': lambda: prop('FarmCrate_Carrot', 620), 'cauldron': lambda: prop('Cauldron', 1000),
    'chest': lambda: prop('Chest_Wood', 520), 'weapons': lambda: prop('WeaponStand', 700), 'shield': lambda: prop('Shield_Wooden', 320),
    'dummy': lambda: prop('Dummy', 700), 'anvil': lambda: prop('Anvil_Log', 600), 'workbench': lambda: prop('Workbench', 520),
    'vase': lambda: prop('Vase_2', 260), 'pot': lambda: prop('Vase_4', 260), 'rope': lambda: prop('Rope_2', 300), 'torch': lambda: prop('Torch_Metal', 300),
    'banner': banner,
    # drawn by code
    'haystack': haystack, 'hay-bale': hay_bale, 'well': well, 'signpost': signpost, 'lamp-post': lamp_post, 'campfire': campfire,
    'stakes': stakes, 'bones': bones, 'cairn': cairn, 'pier': pier,
    'menhir': lambda: menhir('Rock_Medium_1', 2.1, 90), 'menhir-b': lambda: menhir('Rock_Medium_3', 1.6, 170),
    'rock': lambda: plant('Rock_Medium_2', None, 80),
    # the near layer (the nature kit): what grows and lies round her feet, drawn only near
    'grass-tall': lambda: plant('Grass_Common_Tall', 90, scale=0.5), 'grass-wispy': lambda: plant('Grass_Wispy_Tall', 110, scale=0.45),
    'flower-a': lambda: plant('Flower_3_Single', 120, scale=0.34), 'flower-b': lambda: plant('Flower_4_Single', 170, scale=0.32),
    'daisy': lambda: flower('Petal_2', 3, 0.42, 0.17), 'buttercup': lambda: flower('Petal_4', 3, 0.36, 0.13), 'poppy': lambda: flower('Petal_3', 2, 0.5, 0.18),
    'pink': lambda: flower('Petal_5', 3, 0.34, 0.15), 'violet': lambda: flower('Petal_1', 3, 0.28, 0.14),
    'clover': lambda: plant('Clover_1', 110, scale=0.36), 'fern': lambda: plant('Fern_1', None, scale=0.17), 'plant': lambda: plant('Plant_1', 70, scale=0.5), 'rosette': lambda: plant('Plant_7_Big', 60, scale=0.4),
    'bush': lambda: plant('Bush_Common_Flowers', 420, scale=0.62), 'bush-red': lambda: plant('Bush_Common', 300, scale=0.62),
    'pebble': lambda: plant('Pebble_Round_2', 40), 'pebble-b': lambda: plant('Pebble_Square_3', 30), 'stone': lambda: plant('Rock_Medium_2', 110, scale=0.3),
    'mushroom': lambda: plant('Mushroom_Common', 160, scale=0.55), 'path-stones': lambda: plant('RockPath_Round_Small_1', 220), 'wheat': wheat,
    # a flower bed's clumps (a few colours together), a field's crops
    'bed-red': lambda: flower(['Petal_3', 'Petal_5', 'Petal_3', 'Petal_2'], 8, 0.42, 0.17, spread=0.42),
    'bed-gold': lambda: flower(['Petal_4', 'Petal_2', 'Petal_4'], 8, 0.36, 0.15, spread=0.42),
    'bed-blue': lambda: flower(['Petal_1', 'Petal_5', 'Petal_1', 'Petal_2'], 8, 0.32, 0.15, spread=0.42),
    'crop': crop, 'cabbage': cabbage,
}
# the models with a picture of their own: name → (the raw file, m: its largest side, triangles near and far, rad: its turn to look along +z)
OWN = {
    'windmill': ('windmill-sam', 15.0, 5000, 600, 0.0), 'tent': ('orc-tent-sam', 6.2, 2600, 320, 0.0),
    'arch': ('stone-arch', 6.5, 2200, 320, math.pi / 2), 'slab': ('stone-arch-sam', 3.6, 700, 120, 0.0),
}


def main():
    info = pictures()
    print(f"  pictures: {len(info['layers'])} layers of {LAYER} px, see-through: {', '.join(info['cut'])}; {os.path.getsize(os.path.join(TEX, 'zone-kit.jpg')) // 1024} KB + {os.path.getsize(os.path.join(TEX, 'zone-kit-a.png')) // 1024} KB")
    js = os.path.join(TEX, 'zone-kit.json')
    models = json.load(open(js)).get('models', {}) if os.path.exists(js) and ONLY else {}
    packed, cache = [], os.path.join(TMP, 'meshes')
    os.makedirs(cache, exist_ok=True)
    for name, make in KIT.items():
        path = os.path.join(cache, name + '.npz')
        if ONLY and ONLY not in name and os.path.exists(path):  # (a model not asked for: as it was made last)
            z = np.load(path)
            near = Mesh(z['pos'], z['nor'], z['uv'], z['col'], z['kit'], z['idx'])
            far = Mesh(z['fpos'], z['fnor'], z['fuv'], z['fcol'], z['fkit'], z['fidx']) if 'fpos' in z else None
        else:
            near, far = make()
            keep = dict(pos=near.pos, nor=near.nor, uv=near.uv, col=near.col, kit=near.kit, idx=near.idx)
            if far is not None:
                keep.update(fpos=far.pos, fnor=far.nor, fuv=far.uv, fcol=far.col, fkit=far.kit, fidx=far.idx)
            np.savez(path, **keep)
            lo, hi = near.bounds()
            print(f'  {name}: {hi[0] - lo[0]:.2f} x {hi[2] - lo[2]:.2f} m, {hi[1]:.2f} m high (from {lo[1]:.2f}), {near.tris()} / {far.tris() if far is not None else "-"} triangles, {len(near.pos)} points')
        lo, hi = near.bounds()
        models[name] = {'size': [round(float(hi[0] - lo[0]), 2), round(float(hi[2] - lo[2]), 2), round(float(hi[1]), 2)], 'tris': [near.tris(), far.tris() if far is not None else 0]}
        packed.append((name, near))
        if far is not None:
            packed.append((name + '-far', far))
    size = write_glb(os.path.join(MODELS, 'kit.glb'), packed)
    print(f'  kit.glb: {len(KIT)} models, {sum(m.tris() for n, m in packed if not n.endswith("-far"))} triangles near, {size // 1024} KB')
    for name, (src, big, near, far, turn) in OWN.items():
        if ONLY and ONLY not in name and name in models:
            continue
        if not os.path.exists(os.path.join(RAW, src + '.glb')):
            print(f'  {name}: tools/hf/raw/model/prop/{src}.glb has not come: left out')
            continue
        models[name] = own_picture(name, src, big, near, far, turn)
        print(f"  {name}: {models[name]['size']} m, {models[name]['tris']} triangles, {models[name]['bytes'] // 1024} KB")
    info['models'] = models
    with open(js, 'w') as f:
        json.dump(info, f, indent=1)
    if SHEET:
        sheet(packed)


# ---------------------------------------------------------------- the sheet: every model, near and far, as the file holds it
def sheet(packed):
    from PIL import ImageDraw
    TILE = int(os.environ.get('TILE', 240))
    names = [n for n, _ in packed if not n.endswith('-far') and ONLY in n]
    by = dict(packed)
    shots = []
    for name in names:
        row = []
        for key in (name, name + '-far'):
            if key not in by:
                row.append(None)
                continue
            m = by[key]
            bpy.ops.wm.read_factory_settings(use_empty=True)
            me = bpy.data.meshes.new(key)
            me.from_pydata([(float(p[0]), float(-p[2]), float(p[1])) for p in m.pos], [], [tuple(int(i) for i in t) for t in m.idx])
            uvl = me.uv_layers.new(name='UVMap')
            flat = m.idx.reshape(-1)
            uvl.data.foreach_set('uv', np.stack([m.uv[flat][:, 0], 1 - m.uv[flat][:, 1]], 1).reshape(-1).astype(np.float32))
            ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
            ca.data.foreach_set('color', (m.col[flat].astype(np.float32) / 255).reshape(-1))
            layers = sorted(set(int(v) for v in m.kit[:, 0]))
            for li in layers:
                mat = bpy.data.materials.new(LAYERS[li][0])
                nt = mat.node_tree
                tex = nt.nodes.new('ShaderNodeTexImage')
                tex.image = bpy.data.images.load(os.path.join(TMP, LAYERS[li][0] + '.png'))
                nt.links.new(tex.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
                nt.nodes.active = tex
                me.materials.append(mat)
            tri_layer = m.kit[m.idx[:, 0], 0]
            me.polygons.foreach_set('material_index', np.array([layers.index(int(v)) for v in tri_layer], np.int32))
            me.update()
            ob = bpy.data.objects.new(key, me)
            sc = bpy.context.scene
            sc.collection.objects.link(ob)
            lo, hi = m.bounds()
            size = float(max(hi - lo))
            c = Vector((float(lo[0] + hi[0]) / 2, -float(lo[2] + hi[2]) / 2, float(max(lo[1], -0.3) + hi[1]) / 2))
            cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
            sc.collection.objects.link(cam)
            sc.camera = cam
            sc.render.engine = 'BLENDER_WORKBENCH'
            sc.display.shading.light = 'STUDIO'
            sc.display.shading.color_type = 'TEXTURE'
            sc.render.resolution_x = sc.render.resolution_y = TILE
            bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, -0.01))
            yaw, d = -0.6, size * 2.1
            cam.location = c + Vector((math.sin(yaw) * d, -math.cos(yaw) * d, size * 0.6))
            cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
            shot = os.path.join(TMP, f'shot-{key}.png')
            sc.render.filepath = shot
            bpy.ops.render.render(write_still=True)
            row.append(shot)
        shots.append((name, row, by[name].tris(), by[name + '-far'].tris() if name + '-far' in by else 0))
    cols = 5
    rows = (len(shots) + cols - 1) // cols
    img = Image.new('RGB', (cols * 2 * TILE, rows * TILE), (24, 24, 28))
    dr = ImageDraw.Draw(img)
    for i, (name, row, a, b) in enumerate(shots):
        x, y = (i % cols) * 2 * TILE, (i // cols) * TILE
        for k, s in enumerate(row):
            if s:
                img.paste(Image.open(s).convert('RGB'), (x + k * TILE, y))
        dr.text((x + 5, y + 3), f'{name}  {a} / {b}', fill=(255, 255, 120))
    for path in ([os.path.join(OUT, 'zone-kit-sheet.jpg')] if OUT else ['tools/hf/sheets/zone-kit.jpg']):
        os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
        img.save(path, quality=85)
        print('  sheet', path, img.size)


main()
