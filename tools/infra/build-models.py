# The infrastructure's game-ready models (assets/models/infra/infra.glb), made again from the free packs the owner
# approved (tools/free-assets/: poly.pizza CC0 and CC-BY models, Atomic Realm's post-apocalyptic packs) and a few
# pieces built here from boxes where no model fits (the station's canopy and pumps, sandbags, the barrier).
#   python3 tools/infra/build-models.py [folder for a .glb of each part, for tools/infra/models-sheet.mjs]
# ONE look for all of them, whatever their makers' styles:
#   - every face gets ONE flat colour: its material's colour, or its picture's at the face's middle (the packs'
#     pictures are palettes); no picture goes to the game, the page shades the faces flat with one material
#   - the colours are worn by one rule (WEAR): duller, warmer, dusty; a share of the faces rusted; dirt up from the ground
#   - metres, feet at 0, the middle at 0, the front looking along +z (glTF's), a sane number of triangles
# The file: one mesh a part (its name the part's), POSITION and COLOR_0 (linear, bytes) only, indexed.
# Needs Blender as a module (pip install bpy). The raw packs are not in git and not in the game: only this file's output is.
import sys, os, json, struct, math
import numpy as np
import bpy, bmesh, mathutils

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PP = os.path.join(ROOT, 'tools/free-assets/polypizza/')
AR = os.path.join(ROOT, 'tools/free-assets/atomic-realm/starter-free/3. Models/gltf/')
AG = os.path.join(ROOT, 'tools/free-assets/atomic-realm/gas-station-free/FREE/gltf/')
OUT = os.path.join(ROOT, 'assets/models/infra/infra.glb')

# The one look (screen colours 0..1): dull: towards grey; dust: the tint of everything; noise: a face's own light;
# rust: its colour; dirt: its colour, m up from the ground it fades over, its share at the ground
WEAR = dict(dull=0.22, dust=(1.0, 0.95, 0.86), noise=0.07, rust=(0.46, 0.25, 0.14), dirt=(0.36, 0.30, 0.22), dirt_h=0.9, dirt_k=0.38)

def srgb2lin(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def lin2srgb(c): return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - 0.055)
def hash01(a):  # a face's own number, from its middle: the same on every run
    v = np.sin(a[:, 0] * 127.1 + a[:, 1] * 311.7 + a[:, 2] * 74.7) * 43758.5453
    return v - np.floor(v)

def load(path, dec=1.0, only=None, skip=None):
    """A model's triangles in glTF's axes: (n, 3, 3) corners and (n, 3) screen colours, a flat colour a face."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    tris, cols = [], []
    for o in list(bpy.data.objects):
        if o.type != 'MESH' or (only and not any(k in o.name for k in only)) or (skip and any(k in o.name for k in skip)): continue
        if dec < 1 and len(o.data.polygons) > 40:
            m = o.modifiers.new('d', 'DECIMATE'); m.ratio = dec
            bpy.context.view_layer.objects.active = o; o.select_set(True)
            bpy.ops.object.modifier_apply(modifier='d'); o.select_set(False)
        me = o.data; me.calc_loop_triangles()
        # a material's colour, and its picture if it has one
        mats = []
        for mt in me.materials:
            base, img = np.array([0.8, 0.8, 0.8]), None
            b = mt and mt.node_tree and next((n for n in mt.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if b:
                inp = b.inputs['Base Color']; base = np.array(inp.default_value[:3])
                if inp.is_linked:
                    n = inp.links[0].from_node
                    while n and n.type != 'TEX_IMAGE':  # (a mix with the vertex colour before the picture)
                        nxt = [l.from_node for i in n.inputs for l in i.links]
                        n = next((q for q in nxt if q.type == 'TEX_IMAGE'), nxt[0] if nxt else None)
                    if n and n.image:
                        w, h = n.image.size; img = np.array(n.image.pixels[:], dtype=np.float32).reshape(h, w, -1)[:, :, :3]; base = np.array([1.0, 1, 1])
            mats.append((lin2srgb(base), img))
        if not mats: mats = [(np.array([0.7, 0.7, 0.7]), None)]
        uv = me.uv_layers.active.data if me.uv_layers.active else None
        vc = me.color_attributes.active_color if me.color_attributes else None
        M = o.matrix_world
        V = np.array([M @ v.co for v in me.vertices])
        for t in me.loop_triangles:
            base, img = mats[min(t.material_index, len(mats) - 1)]
            c = base
            if img is not None and uv:
                u = sum((np.array(uv[l].uv) for l in t.loops)) / 3
                c = img[int((u[1] % 1) * (img.shape[0] - 1)), int((u[0] % 1) * (img.shape[1] - 1))]
            elif vc and vc.domain == 'CORNER':
                c = lin2srgb(np.mean([np.array(vc.data[l].color[:3]) for l in t.loops], axis=0)) * (base if img is None and not np.allclose(base, 0.8, atol=0.01) else 1)
            p = V[list(t.vertices)]
            tris.append(np.stack([p[:, 0], p[:, 2], -p[:, 1]], axis=1)); cols.append(c)
    return np.array(tris, dtype=np.float64), np.array(cols, dtype=np.float64)

def fit(T, turn=0, h=None, w=None, l=None, squash=None, keep_y=False):
    """Turned `turn` degrees about the up axis, scaled so that its height (or width x, or length z) is that many m, its feet at 0, its middle at 0."""
    a = math.radians(turn); c, s = math.cos(a), math.sin(a)
    T = np.stack([T[..., 0] * c + T[..., 2] * s, T[..., 1], -T[..., 0] * s + T[..., 2] * c], axis=-1)
    lo, hi = T.reshape(-1, 3).min(0), T.reshape(-1, 3).max(0); size = hi - lo
    k = h / size[1] if h else w / size[0] if w else l / size[2] if l else 1
    T = (T - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) * k
    if squash: T = T * squash
    return T

def wear(T, C, rust=0.12, dirt=1.0, dull=None, seed=0.0):
    mid = T.mean(1); k = hash01(mid * 3.1 + seed); k2 = hash01(mid * 7.3 + 1.7 + seed)
    g = C.mean(1, keepdims=True); d = WEAR['dull'] if dull is None else dull
    C = (C + (g - C) * d) * np.array(WEAR['dust'])
    C = C * (1 + (k[:, None] - 0.5) * 2 * WEAR['noise'])
    r = (k2 < rust)[:, None] * (0.35 + 0.45 * hash01(mid * 1.9 + 4.2 + seed))[:, None]
    C = C + (np.array(WEAR['rust']) * (0.7 + 0.5 * k[:, None]) - C) * r
    low = np.clip(1 - T[:, :, 1].min(1) / WEAR['dirt_h'], 0, 1)[:, None] * WEAR['dirt_k'] * dirt
    C = C + (np.array(WEAR['dirt']) - C) * low
    return np.clip(C, 0, 1)

# ---- pieces built here: boxes in glTF's axes (x right, y up, z to the front), a colour each
def boxes(list_):
    T, C = [], []
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    for b in list_:
        x0, y0, z0, x1, y1, z1, col = b[:7]; top = b[7] if len(b) > 7 else None
        P = np.array([[x, y, z] for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], dtype=float)
        if top:  # (the top narrowed: a sack, a block's slope)  [share of x, share of z]
            mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
            for i in (2, 3, 6, 7): P[i, 0] = mx + (P[i, 0] - mx) * top[0]; P[i, 2] = mz + (P[i, 2] - mz) * top[1]
        c = P.mean(0)
        for f in F:
            q = P[list(f)]; n = np.cross(q[1] - q[0], q[2] - q[0])
            if np.dot(n, q.mean(0) - c) < 0: q = q[::-1]
            T.append(q[[0, 1, 2]]); T.append(q[[0, 2, 3]]); C += [col, col]
    return np.array(T), np.array(C, dtype=float)

def join(*parts):
    return np.concatenate([p[0] for p in parts]), np.concatenate([p[1] for p in parts])
def move(part, dx=0, dy=0, dz=0, turn=0):
    T, C = part; a = math.radians(turn); c, s = math.cos(a), math.sin(a)
    T = np.stack([T[..., 0] * c + T[..., 2] * s, T[..., 1], -T[..., 0] * s + T[..., 2] * c], axis=-1)
    return T + [dx, dy, dz], C

def recolor(C, fn): return np.clip(np.array([fn(c) for c in C]), 0, 1)
def hsv(c):
    import colorsys; return colorsys.rgb_to_hsv(*c)
def rgb(h, s, v):
    import colorsys; return np.array(colorsys.hsv_to_rgb(h % 1, min(1, max(0, s)), min(1, max(0, v))))

CREAM, RUSTRED, STEEL, CONC, TAR, WOOD, SACK, YEL, BLK, GLASS = (0.80, 0.76, 0.66), (0.62, 0.27, 0.18), (0.50, 0.52, 0.52), (0.62, 0.61, 0.57), (0.2, 0.2, 0.21), (0.45, 0.33, 0.22), (0.66, 0.60, 0.44), (0.85, 0.66, 0.16), (0.12, 0.12, 0.12), (0.45, 0.60, 0.62)

def canopy():
    """The station's canopy: 12 m along the road (x), 7 m deep, its flat roof 4.6 m up on two rows of columns, a rust-red band round it."""
    b = [(-6, 4.6, -3.5, 6, 5.0, 3.5, CREAM), (-6.08, 4.45, -3.58, 6.08, 4.82, 3.58, RUSTRED), (-5.6, 4.38, -3.1, 5.6, 4.46, 3.1, (0.86, 0.84, 0.78))]
    for x in (-3.6, 3.6):
        b += [(x - 0.22, 0, -0.22, x + 0.22, 4.4, 0.22, CREAM), (x - 0.3, 0, -0.3, x + 0.3, 0.9, 0.3, RUSTRED), (x - 1.6, 0, -0.55, x + 1.6, 0.16, 0.55, CONC)]
    return boxes(b)
def pump():
    """A fuel pump: 0.9 m wide, 1.9 m high."""
    return boxes([(-0.45, 0, -0.28, 0.45, 1.45, 0.28, (0.78, 0.22, 0.16)), (-0.48, 1.45, -0.3, 0.48, 1.9, 0.3, CREAM), (-0.3, 0.85, 0.28, 0.3, 1.3, 0.3, (0.2, 0.22, 0.24)), (-0.5, 0, -0.32, 0.5, 0.1, 0.32, BLK), (0.45, 0.5, -0.06, 0.52, 1.2, 0.06, BLK)])
def sandbags():
    """A wall of sandbags: 3 m long, 1.1 m high, three courses."""
    b = []
    for row, n, off in ((0, 5, 0), (1, 4, 0.3), (2, 5, 0)):
        for i in range(n):
            x = -1.5 + off + i * 0.6; s = 0.9 + 0.1 * ((i * 7 + row * 3) % 3)
            b.append((x, row * 0.36, -0.3, x + 0.58, row * 0.36 + 0.36, 0.3, tuple(v * s for v in SACK), (0.86, 0.8)))
    return boxes(b)
def jersey():
    """A concrete road block: 2.4 m long, 0.9 m high, striped yellow and black."""
    b = [(-1.2, 0, -0.35, 1.2, 0.3, 0.35, CONC)]
    for i in range(6):
        x = -1.2 + i * 0.4; b.append((x, 0.3, -0.3, x + 0.4, 0.9, 0.3, YEL if i % 2 == 0 else BLK, (1, 0.5)))
    return boxes(b)
def boom():
    """A barrier across a lane: its post and box at 0, its red-and-white pole 5.5 m along +x, 1.05 m up."""
    b = [(-0.3, 0, -0.3, 0.3, 1.25, 0.3, YEL), (-0.12, 1.25, -0.12, 0.12, 1.45, 0.12, (0.8, 0.12, 0.1)), (5.4, 0, -0.07, 5.52, 0.95, 0.07, STEEL)]
    for i in range(8):
        x = 0.3 + i * 0.65; b.append((x, 0.98, -0.06, x + 0.65, 1.12, 0.06, (0.8, 0.14, 0.12) if i % 2 == 0 else (0.9, 0.9, 0.86)))
    return boxes(b)
def booth():
    """The checkpoint's booth: 2.6 x 2.6 m, 2.7 m high, a window to the road (+z) and to both sides, a flat rusty roof."""
    w = (0.60, 0.62, 0.56); b = [(-1.3, 0, -1.3, 1.3, 1.0, 1.3, w), (-1.3, 2.0, -1.3, 1.3, 2.5, 1.3, w), (-1.45, 2.5, -1.45, 1.45, 2.7, 1.6, RUSTRED), (-1.3, 1.0, -1.3, 1.3, 2.0, -1.2, w)]
    for x, z in ((-1.3, -1.3), (1.2, -1.3), (-1.3, 1.2), (1.2, 1.2)): b.append((x, 1.0, z, x + 0.1, 2.0, z + 0.1, w))
    b += [(-1.2, 1.0, 1.22, 1.2, 2.0, 1.26, GLASS), (-1.26, 1.0, -1.2, -1.22, 2.0, 1.2, GLASS), (1.22, 1.0, -1.2, 1.26, 2.0, 1.2, GLASS)]
    return boxes(b)
def lamp():
    """A station's lamp post: 6 m, its arm 1.4 m out to +z."""
    return boxes([(-0.09, 0, -0.09, 0.09, 6, 0.09, STEEL), (-0.06, 5.9, 0, 0.06, 6.0, 1.4, STEEL), (-0.18, 5.78, 1.0, 0.18, 5.9, 1.5, (0.3, 0.3, 0.3)), (-0.2, 0, -0.2, 0.2, 0.5, 0.2, CONC)])
def crop(col, h, n=5):
    """A row of a crop, 4 m long: one card along the row and crossed cards over it (two triangles a card: a field is hundreds of rows)."""
    T, C = [], []
    def card(p0, p1, y1, c):
        a, b2, c2, d = [p0[0], 0, p0[1]], [p1[0], 0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]]
        T.extend([[a, b2, c2], [a, c2, d]]); C.extend([c, c])
    card((-2, 0), (2, 0), h, col)
    for i in range(n):
        x = -2 + (i + 0.5) * (4 / n); s = 0.8 + 0.2 * ((i * 5) % 4) / 3
        card((x, -0.32), (x, 0.32), h * s, tuple(v * 0.86 for v in col))
    return np.array(T, dtype=float), np.array(C, dtype=float)
def billboard():
    """A roadside billboard: its board 8 x 4 m, 4.6 m up on two posts, a catwalk and three lamps before it; its face (the page's sign) at z = 0.14, its middle 6.7 m up."""
    b = [(-4.1, 4.5, -0.14, 4.1, 8.9, 0.12, (0.36, 0.33, 0.30)), (-4, 4.6, 0.12, 4, 8.8, 0.13, (0.52, 0.47, 0.42)), (-4.1, 4.3, 0.12, 4.1, 4.42, 1.0, STEEL), (-4.1, 4.42, 0.94, 4.1, 5.2, 1.0, STEEL, (1, 1))]
    for x in (-2.6, 2.6): b += [(x - 0.2, 0, -0.34, x + 0.2, 4.5, 0.06, RUSTRED), (x - 0.5, 0, -0.6, x + 0.5, 0.3, 0.4, CONC), (x - 0.08, 4.6, -0.5, x + 0.08, 8.6, -0.14, RUSTRED)]
    for x in (-2.7, 0, 2.7): b += [(x - 0.04, 8.9, 0, x + 0.04, 9.5, 0.06, STEEL), (x - 0.04, 9.44, 0, x + 0.04, 9.5, 1.3, STEEL), (x - 0.2, 9.3, 1.1, x + 0.2, 9.44, 1.5, (0.25, 0.25, 0.25))]
    return boxes(b)
def hoop():
    """A polytunnel greenhouse: 5 m wide, 10 m long (z), 2.8 m high: pale sheeting over hoops."""
    b, n, sheet = [], 8, (0.78, 0.86, 0.84)
    for i in range(n):
        a0, a1 = math.pi * i / n, math.pi * (i + 1) / n; x0, x1 = -2.5 * math.cos(a0), -2.5 * math.cos(a1); y0, y1 = 2.8 * math.sin(a0), 2.8 * math.sin(a1)
        b.append((min(x0, x1), min(y0, y1), -5, max(x0, x1), max(y0, y1) + 0.06, 5, tuple(v * (0.9 + 0.1 * math.sin((a0 + a1) / 2)) for v in sheet)))
    for z in (-5, -2.5, 0, 2.5, 5): b.append((-2.56, 0, z - 0.05, 2.56, 0.12, z + 0.05, STEEL))
    b.append((-0.6, 0, 4.98, 0.6, 2.0, 5.04, (0.5, 0.56, 0.5)))
    return boxes(b)
def tent(col):
    """A trader's tent: 4 x 4 m, its cloth roof on four poles, a counter under it."""
    dk = tuple(v * 0.8 for v in col); b = [(-2.1, 2.2, -2.1, 2.1, 3.3, 2.1, col, (0.08, 0.08)), (-2.1, 1.95, -2.1, 2.1, 2.2, 2.1, dk)]
    for x in (-1.9, 1.9):
        for z in (-1.9, 1.9): b.append((x - 0.06, 0, z - 0.06, x + 0.06, 2.0, z + 0.06, WOOD))
    b += [(-1.7, 0, 1.0, 1.7, 0.9, 1.7, WOOD), (-1.6, 0.9, 1.05, -0.6, 1.2, 1.6, (0.7, 0.5, 0.2)), (0.2, 0.9, 1.1, 1.4, 1.15, 1.6, (0.4, 0.55, 0.3)), (-2.0, 0, -2.0, 2.0, 1.9, -1.94, dk)]
    return boxes(b)
def stall():
    """A trader's table with crates: 3 m."""
    return boxes([(-1.5, 0.8, -0.5, 1.5, 0.9, 0.5, WOOD), (-1.4, 0, -0.4, -1.3, 0.8, 0.4, WOOD), (1.3, 0, -0.4, 1.4, 0.8, 0.4, WOOD), (-1.2, 0.9, -0.3, -0.5, 1.3, 0.3, (0.6, 0.45, 0.25)), (0.1, 0.9, -0.35, 1.1, 1.15, 0.35, (0.75, 0.4, 0.2)), (-0.4, 0.9, -0.2, 0, 1.2, 0.2, (0.5, 0.6, 0.3))])
def grave(k):
    S = (0.58, 0.58, 0.55)
    if k == 0: return boxes([(-0.35, 0, -0.08, 0.35, 0.9, 0.08, S, (0.8, 1)), (-0.45, 0, -0.14, 0.45, 0.12, 0.14, S)])
    if k == 1: return boxes([(-0.08, 0, -0.07, 0.08, 1.4, 0.07, S), (-0.42, 0.85, -0.07, 0.42, 1.02, 0.07, S), (-0.3, 0, -0.2, 0.3, 0.14, 0.2, S)])
    return boxes([(-0.5, 0, -1.0, 0.5, 0.28, 1.0, S), (-0.4, 0.28, -0.9, 0.4, 0.36, 0.9, tuple(v * 0.85 for v in S)), (-0.3, 0.28, -1.0, 0.3, 0.95, -0.86, S, (0.8, 1))])
def crypt():
    """A small chapel-crypt: 6 x 8 m, a gabled roof, a dark door to +z, a cross over it."""
    S, D = (0.60, 0.59, 0.55), (0.40, 0.40, 0.42)
    b = [(-3, 0, -4, 3, 3.6, 4, S), (-3.3, 3.6, -4.3, 3.3, 5.8, 4.3, D, (0.05, 1)), (-0.8, 0, 4.0, 0.8, 2.4, 4.06, (0.12, 0.10, 0.10)), (-1.1, 0, 3.9, -0.8, 2.7, 4.2, S), (0.8, 0, 3.9, 1.1, 2.7, 4.2, S), (-1.1, 2.4, 3.9, 1.1, 2.7, 4.2, S),
         (-0.09, 5.7, 3.8, 0.09, 7.3, 3.98, S), (-0.5, 6.5, 3.8, 0.5, 6.68, 3.98, S), (-3.4, 0, -4.4, 3.4, 0.3, 4.4, D)]
    for z in (-2.4, 0, 2.4): b += [(-3.05, 1.2, z - 0.35, -3.0, 2.6, z + 0.35, (0.14, 0.14, 0.2)), (3.0, 1.2, z - 0.35, 3.05, 2.6, z + 0.35, (0.14, 0.14, 0.2))]
    return boxes(b)
def pylon():
    """A power line's lattice pylon: 22 m, two cross-arms (x) for the wires."""
    STEEL = (0.66, 0.68, 0.68); b, n = [], 6
    for i in range(n):
        y0, y1 = i * 3.4, (i + 1) * 3.4; r0, r1 = 2.4 - i * 0.34, 2.4 - (i + 1) * 0.34
        for ex in (-1, 1):
            for ez in (-1, 1): b.append((ex * r0 - 0.13, y0, ez * r0 - 0.13, ex * r0 + 0.13, y1, ez * r0 + 0.13, STEEL, (1, 1)))
        for e in (-1, 1): b += [(-r1, y1 - 0.08, e * r1 - 0.06, r1, y1 + 0.08, e * r1 + 0.06, STEEL), (e * r1 - 0.06, y1 - 0.08, -r1, e * r1 + 0.06, y1 + 0.08, r1, STEEL)]
    b += [(-0.4, 20.4, -0.4, 0.4, 22, 0.4, STEEL, (0.3, 0.3)), (-5, 17.0, -0.12, 5, 17.25, 0.12, STEEL), (-3.6, 20.2, -0.12, 3.6, 20.4, 0.12, STEEL)]
    for x in (-4.8, 4.8, -3.4, 3.4): b.append((x - 0.07, 16.4 if abs(x) > 4 else 19.6, -0.07, x + 0.07, 17.0 if abs(x) > 4 else 20.2, 0.07, (0.3, 0.4, 0.42)))
    return boxes(b)
def pump_house():
    """The pumping station: a concrete block 7 x 5 m, 3.4 m high, a tank on its roof, a door to +z."""
    C2 = (0.66, 0.64, 0.58)
    return boxes([(-3.5, 0, -2.5, 3.5, 3.4, 2.5, C2), (-3.7, 3.4, -2.7, 3.7, 3.65, 2.7, CONC), (-0.6, 0, 2.5, 0.6, 2.2, 2.56, (0.25, 0.32, 0.4)), (1.4, 1.4, 2.5, 2.8, 2.4, 2.55, GLASS), (-2.6, 3.65, -1.6, -0.8, 5.2, 0.2, (0.72, 0.62, 0.22)), (0.6, 3.65, -1.4, 2.0, 4.9, 0, (0.72, 0.62, 0.22)), (-3.5, 0, -2.5, 3.5, 0.5, 2.56, CONC)])
def person(shirt, legs, hat=None, tool=None, helmet=False):
    """A standing figure, 1.8 m: boots, legs, a shirt, arms, a head; a brimmed hat or a helmet; a tool in the hand (a hoe, a rifle slung)."""
    skin = (0.80, 0.62, 0.48); b = [(-0.2, 0, -0.12, -0.03, 0.85, 0.12, legs), (0.03, 0, -0.12, 0.2, 0.85, 0.12, legs), (-0.21, 0, -0.14, -0.02, 0.14, 0.2, (0.2, 0.16, 0.12)), (0.02, 0, -0.14, 0.21, 0.14, 0.2, (0.2, 0.16, 0.12)),
        (-0.26, 0.85, -0.15, 0.26, 1.45, 0.15, shirt), (-0.38, 0.8, -0.1, -0.26, 1.42, 0.1, shirt), (0.26, 0.8, -0.1, 0.38, 1.42, 0.1, shirt), (-0.13, 1.47, -0.13, 0.13, 1.74, 0.13, skin)]
    if helmet: b.append((-0.16, 1.66, -0.16, 0.16, 1.84, 0.16, hat, (0.8, 0.8)))
    elif hat: b += [(-0.3, 1.72, -0.3, 0.3, 1.76, 0.3, hat), (-0.15, 1.76, -0.15, 0.15, 1.9, 0.15, hat, (0.8, 0.8))]
    if tool == 'hoe': b += [(0.36, 0, 0.1, 0.41, 1.75, 0.15, WOOD), (0.3, 1.68, 0.1, 0.47, 1.76, 0.3, STEEL)]
    if tool == 'rifle': b += [(-0.1, 0.95, 0.15, 0.3, 1.02, 0.21, (0.15, 0.15, 0.15)), (0.3, 0.97, 0.16, 0.55, 1.0, 0.2, (0.3, 0.2, 0.12))]
    if tool == 'apron': b.append((-0.24, 0.5, 0.15, 0.24, 1.3, 0.17, (0.3, 0.3, 0.34)))
    return boxes(b)
def reservoir():
    """The pumping station's pond: a walled basin 14 x 10 m, its rim 0.55 m high, the water 0.4 m up in it."""
    b = [(-7, 0, -5, 7, 0.4, 5, (0.20, 0.36, 0.44)), (-6.2, 0.4, -4.2, 6.2, 0.41, 4.2, (0.26, 0.44, 0.52))]
    for x0, z0, x1, z1 in ((-7, -5, 7, -4.4), (-7, 4.4, 7, 5), (-7, -5, -6.4, 5), (6.4, -5, 7, 5)): b.append((x0, 0, z0, x1, 0.55, z1, CONC))
    b += [(-2.5, 0.4, 4.4, -1.9, 1.0, 6.2, (0.30, 0.42, 0.58)), (1.9, 0.4, 4.4, 2.5, 1.0, 6.2, (0.30, 0.42, 0.58))]
    return boxes(b)
def stack(car, n, seed):
    """Crushed cars one on another."""
    T, C = car; out = []
    for i in range(n):
        k = hash01(np.array([[i * 3.3 + seed, seed * 1.7, i]]))[0]
        t = T * [1, 0.62, 1]; h = t[..., 1].max()
        hue = [(0.55, 0.3, 0.25), (0.3, 0.42, 0.5), (0.72, 0.62, 0.3), (0.5, 0.5, 0.48), (0.35, 0.45, 0.3)][int(k * 5) % 5]
        c = C * 0.35 + np.array(hue) * 0.65 * (0.6 + C.mean(1, keepdims=True))
        out.append(move((t, c), dx=(k - 0.5) * 0.3, dy=i * h * 0.93, turn=(k - 0.5) * 16 + (180 if i % 2 else 0)))
    return join(*out)

def build():
    P = {}
    def add(name, part, **kw): P[name] = (part[0], wear(part[0], part[1], seed=len(P) * 1.37, **kw))
    def src(path, dec=1.0, fn=None, only=None, skip=None, **f):
        T, C = load(path, dec, only, skip); T = fit(T, **f)
        return (T, recolor(C, fn) if fn else C)
    # ---- the roadside
    add('pole', src(AR + 'electric_pole_1.glb', h=8.6), rust=0.05)
    add('barrel', src(AR + 'barrel.glb', dec=0.4, h=0.95), rust=0.3)
    add('barrel-red', src(AR + 'barrel.glb', dec=0.4, h=0.95, fn=lambda c: rgb(0.02, 0.7, hsv(c)[2] * 1.5 + 0.12)), rust=0.3)
    add('tyre', src(AR + 'tire.glb', dec=0.4, w=0.95), rust=0, dirt=0.4)
    add('crate', src(AR + 'box_1.glb', dec=0.3, h=1.0), rust=0)
    add('pallets', src(AG + 'pallet_cluster_1.glb', dec=0.3, h=1.5), rust=0)
    add('trestle', src(AG + 'road_barrier.glb', dec=0.5, h=1.15), rust=0.15)
    add('can', src(AG + 'jerry_can_with_nozzle.glb', dec=0.5, h=0.6), rust=0.2)
    add('wreck', src(AR + 'car.glb', dec=0.45, l=4.7), rust=0.35)
    add('wreck-b', src(PP + 'pp-broken-car-Y67erogmR9.glb', dec=0.4, l=4.6), rust=0.45)
    add('truck', src(PP + 'pp-cargo-truck-Fy3WI3uXNQ.glb', dec=0.7, l=9.5), rust=0.22)
    add('tanker', src(PP + 'pp-truck-tank-64ayx6pW3O.glb', turn=90, l=8.6), rust=0.3)
    add('cab', src(PP + 'pp-basic-semi-truck-with-spikes-kGA4N3G7Jv.glb', l=6.4, fn=lambda c: rgb(0.03, 0.55, hsv(c)[2] * 0.8) if hsv(c)[1] > 0.5 and 0.1 < hsv(c)[0] < 0.2 else c), rust=0.3)
    add('tower', src(PP + 'pp-guard-tower-sbaM8I229r.glb', h=9.5, fn=lambda c: rgb(0.06, 0.35, hsv(c)[2] * 0.9) if hsv(c)[0] > 0.04 and hsv(c)[0] < 0.2 else rgb(0.02, 0.6, 0.5)), rust=0.4)
    add('billboard', billboard(), rust=0.35)
    add('bus-stop', src(PP + 'pp-bus-stop-OWczicNWhO.glb', h=2.9, fn=lambda c: rgb(0.47, 0.3, 0.5) if hsv(c)[2] < 0.7 else rgb(0.12, 0.12, 0.8)), rust=0.3)
    add('motel', src(PP + 'pp-hostel-e0NvYcgQABj.glb', turn=-90, w=20), rust=0.08)
    add('canopy', canopy(), rust=0.3, dirt=0.5)
    add('pump', pump(), rust=0.3)
    add('sandbags', sandbags(), rust=0, dirt=0.6)
    add('jersey', jersey(), rust=0.1)
    add('boom', boom(), rust=0.15, dirt=0.3)
    add('booth', booth(), rust=0.3)
    add('lamp', lamp(), rust=0.25)
    # (the station's shop: Atomic Realm's wall modules, 2 m each, scaled to 3 m: six along its front, three deep, a flat roof of ours)
    W = {k: load(AR + f'{k}.glb', 0.25 if k in ('wall_1_brick', 'wall_1_hole') else 1.0) for k in ('wall_1', 'wall_1_window_1', 'wall_1_window_2', 'wall_1_door_boarded', 'wall_1_brick', 'wall_metal_1', 'wall_metal_2', 'wall_concrete_metal', 'wooden_wall', 'wall_column')}
    def mod(k, x, z, turn, s=1.5): return move((fit(W[k][0], w=2) * s, W[k][1]), dx=x, dz=z, turn=0) if turn == 0 else move(move((fit(W[k][0], w=2) * s, W[k][1]), turn=turn), dx=x, dz=z)
    shop = [mod(k, -4.5 + i * 3, 3, 0) for i, k in enumerate(['wall_1_window_1', 'wall_1_door_boarded', 'wall_1_window_2', 'wall_1_brick'])]
    shop += [mod('wall_1', -4.5 + i * 3, -3, 180) for i in range(4)] + [mod('wall_1', e * 6, -1.5 + j * 3, 90 * e) for e in (-1, 1) for j in (0, 1)]
    shop.append(boxes([(-6.4, 3.0, -3.4, 6.4, 3.3, 4.6, RUSTRED), (-6.2, 3.3, -3.2, 6.2, 3.45, 3.2, (0.42, 0.40, 0.38)), (-5.6, 3.45, -2.4, -4.2, 4.3, -1.2, STEEL), (2.0, 3.45, -2.6, 3.4, 4.0, -1.6, CREAM)]))
    add('shop', join(*shop), rust=0.18)
    # ---- the farms
    add('barn', src(PP + 'pp-barn-vSqQNA7ez6.glb', l=12.5), rust=0.04)
    add('barn-big', src(PP + 'pp-big-barn-q1N3xn2SpC.glb', l=13), rust=0.04)
    add('farmhouse', src(PP + 'pp-farm-5GDbUJV2vQb.glb', w=15), rust=0.05)
    add('greenhouse', src(PP + 'pp-greenhouse-exys3emjr1.glb', h=4.2, squash=[1.3, 1, 2.0]), rust=0.02, dirt=0.4)
    add('hoop', hoop(), rust=0.03, dirt=0.5)
    add('windmill', src(PP + 'pp-windmill-ctIRaIM3zXu.glb', h=11), rust=0.05)
    add('tractor', src(PP + 'pp-tractor-5TGoA5N14c5.glb', dec=0.6, l=3.9), rust=0.25)
    add('scarecrow', src(PP + 'pp-scarecrow-7qFs_DjjuVp.glb', dec=0.5, h=2.5), rust=0, dirt=0.3)
    add('fence', src(PP + 'pp-fence-e02PFKKhbr.glb', w=4.0), rust=0, dirt=0.3)
    add('water-tower', src(PP + 'pp-water-tower-tMK8bhapAK.glb', h=13), rust=0.3)
    add('turbine', src(PP + 'pp-wind-turbine-8Tke6WIyZtg.glb', h=34), rust=0.04, dirt=0.2)
    add('crop-wheat', crop((0.84, 0.70, 0.30), 1.0, 7), rust=0, dirt=0, dull=0.05)
    add('crop-green', crop((0.34, 0.56, 0.22), 0.55, 5), rust=0, dirt=0, dull=0.05)
    add('crop-corn', crop((0.42, 0.60, 0.20), 1.7, 5), rust=0, dirt=0, dull=0.05)
    # ---- the scrapyard
    add('crane', src(PP + 'pp-crane-aZFdGwasy60.glb', dec=0.45, h=17, fn=lambda c: rgb(0.12, 0.75, min(1, hsv(c)[2] * 1.05)) if hsv(c)[1] < 0.35 and hsv(c)[2] > 0.45 else c), rust=0.3)
    add('garage', src(PP + 'pp-garage-workshop-4IWDBFbcO9E.glb', w=14), rust=0.12)
    add('sheet-a', src(AR + 'wall_metal_1.glb', w=3.0), rust=0.5)
    add('sheet-b', src(AR + 'wall_metal_2.glb', w=3.0), rust=0.5)
    add('sheet-c', src(AR + 'wall_concrete_metal.glb', dec=0.4, w=3.0), rust=0.4)
    add('dumpster', src(PP + 'pp-dumpster-PKsbolkZSr.glb', w=2.4), rust=0.35)
    add('debris', src(PP + 'pp-debris-pile-WrIiMMxyEP.glb', w=3.2), rust=0.3)
    car = src(AR + 'car.glb', dec=0.22, l=4.7); carb = src(PP + 'pp-broken-car-Y67erogmR9.glb', dec=0.2, l=4.6)
    add('stack-3', stack(carb, 3, 1.0), rust=0.5)
    add('stack-4', stack(carb, 4, 2.0), rust=0.5)
    add('stack-2', stack(carb, 2, 3.0), rust=0.5)
    # ---- the market, the cemetery, the pumping station, the power line: built here
    add('tent-red', tent((0.72, 0.22, 0.18)), rust=0, dirt=0.5)
    add('tent-blue', tent((0.22, 0.36, 0.62)), rust=0, dirt=0.5)
    add('tent-sand', tent((0.82, 0.70, 0.42)), rust=0, dirt=0.5)
    add('stall', stall(), rust=0, dirt=0.5)
    add('grave', (grave(0)[0] * 1.35, grave(0)[1]), rust=0, dirt=0.5)
    add('grave-cross', (grave(1)[0] * 1.3, grave(1)[1]), rust=0, dirt=0.5)
    add('grave-slab', (grave(2)[0] * 1.2, grave(2)[1]), rust=0, dirt=0.5)
    add('crypt', crypt(), rust=0, dirt=0.9)
    add('pylon', pylon(), rust=0.1, dirt=0.3)
    add('pump-house', pump_house(), rust=0.25)
    add('pipe', boxes([(-3, 0.25, -0.3, 3, 0.85, 0.3, (0.30, 0.42, 0.58)), (-0.2, 0, -0.36, 0.2, 0.3, 0.36, CONC), (-3.05, 0.18, -0.38, -2.85, 0.92, 0.38, STEEL), (2.85, 0.18, -0.38, 3.05, 0.92, 0.38, STEEL)]), rust=0.3)
    add('reservoir', reservoir(), rust=0.05, dirt=0.3)
    add('farmer', person((0.50, 0.42, 0.30), (0.30, 0.36, 0.46), hat=(0.80, 0.68, 0.36), tool='hoe'), rust=0, dirt=0.3)
    add('farmer-b', person((0.56, 0.30, 0.24), (0.36, 0.33, 0.28), hat=(0.76, 0.64, 0.34)), rust=0, dirt=0.3)
    add('trader', person((0.30, 0.44, 0.40), (0.34, 0.30, 0.26), hat=(0.36, 0.26, 0.18), tool='apron'), rust=0, dirt=0.3)
    add('guard', person((0.34, 0.38, 0.26), (0.30, 0.33, 0.24), hat=(0.30, 0.34, 0.24), tool='rifle', helmet=True), rust=0, dirt=0.3)
    add('mechanic', person((0.26, 0.34, 0.50), (0.24, 0.30, 0.44), hat=(0.62, 0.20, 0.16), tool='apron'), rust=0, dirt=0.5)
    add('searchlight', boxes([(-0.3, 0, -0.3, 0.3, 0.5, 0.3, STEEL), (-0.4, 0.5, -0.3, 0.4, 1.3, 0.5, (0.25, 0.25, 0.27)), (-0.34, 0.56, 0.5, 0.34, 1.24, 0.54, (0.95, 0.93, 0.8))]), rust=0.2, dirt=0)
    return P

def write(path, P):
    """A .glb: a mesh a part, POSITION (floats) and COLOR_0 (linear bytes), indexed."""
    bin_, views, acc, meshes, nodes = bytearray(), [], [], [], []
    def view(data, target):
        while len(bin_) % 4: bin_.append(0)
        views.append(dict(buffer=0, byteOffset=len(bin_), byteLength=len(data), target=target)); bin_.extend(data); return len(views) - 1
    for name, (T, C) in P.items():
        pos = T.reshape(-1, 3).astype(np.float32); col = np.repeat(np.round(srgb2lin(C) * 255).astype(np.uint8), 3, axis=0)
        key = np.concatenate([np.round(pos * 2000).astype(np.int64), col.astype(np.int64)], axis=1)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        pos, col, idx = pos[first], np.concatenate([col[first], np.full((len(first), 1), 255, np.uint8)], axis=1), inv.reshape(-1)
        it = np.uint16 if len(pos) < 65536 else np.uint32
        a = len(acc)
        acc.append(dict(bufferView=view(pos.tobytes(), 34962), componentType=5126, count=len(pos), type='VEC3', min=pos.min(0).tolist(), max=pos.max(0).tolist()))
        acc.append(dict(bufferView=view(col.tobytes(), 34962), componentType=5121, normalized=True, count=len(col), type='VEC4'))
        acc.append(dict(bufferView=view(idx.astype(it).tobytes(), 34963), componentType=5123 if it is np.uint16 else 5125, count=len(idx), type='SCALAR'))
        meshes.append(dict(name=name, primitives=[dict(attributes=dict(POSITION=a, COLOR_0=a + 1), indices=a + 2, material=0)]))
        nodes.append(dict(name=name, mesh=len(meshes) - 1))
    while len(bin_) % 4: bin_.append(0)
    doc = dict(asset=dict(version='2.0', generator='tools/infra/build-models.py', copyright='See assets/CREDITS-infra.md'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes,
               materials=[dict(name='infra', pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=1))], accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(bin_))])
    js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(bin_))); f.write(struct.pack('<I4s', len(js), b'JSON')); f.write(js); f.write(struct.pack('<I4s', len(bin_), b'BIN\0')); f.write(bin_)

if __name__ == '__main__':
    P = build()
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    write(OUT, P)
    total = 0
    for name, (T, C) in P.items():
        s = T.reshape(-1, 3); total += len(T)
        print(f'{name:12s} {len(T):6d} tris  {np.round(s.max(0) - s.min(0), 2)}')
        if len(sys.argv) > 1: os.makedirs(sys.argv[1], exist_ok=True); write(os.path.join(sys.argv[1], name + '.glb'), {name: (T, C)})
    print('parts', len(P), 'triangles', total, 'bytes', os.path.getsize(OUT))
