# The Palace of Culture and Science (Warsaw), built from numbers:  python3 tools/blender/palace.py [out.glb]
#   out: assets/models/landmark/palace.glb (shown by client/landmarks.js where shared/config/landmarks.js `palace` has it)
# Needs Blender's module (pip install bpy). The model is as the other landmarks' (tools/hf/landmarks.py, whose paint and
# export these are): ONE mesh, no picture, each face its own colour, standing on 0 with its middle over 0, its front
# looking along -Y (the game's +z), made the very size of its line in the config (w × d × h).
# Why by hand and not from a picture: an image-to-3D model of it came as a hollow frame. What makes the palace read from
# far away is plain geometry, and so it is made of it: a square shaft stepping back in tiers, pilaster ribs up every
# wall (real strips standing out, so that the sun draws them), an attic of merlons and corner pinnacles at every
# set-back, four corner towers, a clock on each side under the lantern, a needle spire.
# It stands on the MAP's plinth (the wide low base with the Congress Hall stays the map's): z = 0 here is the plinth's top.
# Never edit the .glb by hand: change this script and run it again; look at it with tools/hf/preview.py (YAW=0).
import math
import os
import re
import sys

import bpy

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'hf'))
import build as B  # noqa: E402  (srgb_to_linear, one_paint, bounds: the landmarks' own tools)

args = [a for a in sys.argv[1:] if not a.startswith('-')]
OUT = args[0] if args else 'assets/models/landmark/palace.glb'
CONFIG = 'shared/config/landmarks.js'
TRIS = 8000  # triangles at most, as tools/looks-test.js lets a landmark have (the script fails over it: take detail off by the numbers below)

# ---------- colours (sRGB, as seen)
STONE = (0xd8, 0xcd, 0xb4)  # the sandstone cladding: ribs, cornices, attics
SHADE = (0xa8, 0x9c, 0x84)  # the wall between the ribs, the recesses
GLASS = (0x5a, 0x58, 0x52)  # a window
METAL = (0x8c, 0x8f, 0x8a)  # the roofs' and the spire's sheet
DIAL = (0xee, 0xea, 0xdc)   # a clock's face
HAND = (0x3a, 0x30, 0x2c)   # a clock's rim and hands

# ---------- the plan, m (z over the map's plinth; half: half a square's side). The heights are the real building's
# shares of its whole height laid on the map's 296 m (22.5 m of them the plinth): corner towers 0.27, the shaft's
# terrace 0.48, the second tier 0.60, the clock tier 0.70, the lantern 0.79, the spire the last fifth.
SIZE = 180      # across and deep, as the config has it (checked against it below)
TOP = 273.7     # the needle's tip
ARM = dict(half=31, z=15, bays=7)        # the low wings: a cross of four arms out to the model's edge
ARM2 = dict(half=23, reach=72, z=25, bays=5)  # their upper storey, set back
BODY = dict(half=39, z=44, bays=4)       # the block the corner towers stand at the corners of
CORNER = dict(at=34, half=13, z=58, bays=3, cap=9, cap_z=68)  # a corner tower and its set-back cap
SHAFT = dict(half=25, z=120, bays=8)     # the main shaft, up to the terrace
TIER2 = dict(half=19, z=155, bays=6)
CLOCK = dict(half=14, z=185, bays=4, r=6.2)  # the clock tier; r: a dial's radius
LANTERN = dict(half=9.5, z=197, half2=6.5, z2=207, z3=211)  # two steps and a metal cap
# the spire: (z, radius) of an eight-sided needle, a collar where the radius jumps
SPIRE = [(211, 3.3), (226, 2.5), (226, 3.1), (228, 3.1), (228, 2.2), (246, 1.5), (246, 2.0), (247.5, 2.0), (247.5, 1.2),
         (264, 0.55), (TOP, 0.12)]

RIB = dict(w=1.9, out=1.2)   # a pilaster: across, and standing out of the wall
PIER = 3.4                   # a corner pier's width (a rib, wider, wrapped round the corner)
FLOOR = 4.5                  # a storey (the real one's 3.6 m, stretched as the whole building is on the map)
WINDOW = dict(sill=1.1, head=3.2, side=0.55, out=0.3)  # in a storey: from, to; clear of the ribs; before the wall
CORNICE = dict(over=0.9, h=1.6)  # the slab closing a tier: past the ribs, thick
ATTIC = dict(h=2.2, merlon=3.2, w=2.4)  # the crenellated crown: its wall, a merlon over it, a merlon's width (and gap)

# the four sides of a square: (outward x, y), (along x, y) — the first is the front (-Y)
SIDES = [((0, -1), (1, 0)), ((1, 0), (0, 1)), ((0, 1), (-1, 0)), ((-1, 0), (0, -1))]

verts, faces, paints = [], [], []


def lin(c):
    return tuple(B.srgb_to_linear(v / 255) for v in c)


def face(pts, col, out):
    """A flat face of its own corners, wound so that it looks along `out`."""
    a, b, c = pts[0], pts[1], pts[2]
    n = ((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
         (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
         (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
    if n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0:
        pts = pts[::-1]
    i = len(verts)
    verts.extend(pts)
    faces.append(tuple(range(i, i + len(pts))))
    paints.append(col)


def box(x0, y0, z0, x1, y1, z1, col, skip=''):
    """An upright box; skip: the faces left out (b bottom, t top, and -x +x -y +y as w e s n)."""
    if 's' not in skip:
        face([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], col, (0, -1, 0))
    if 'n' not in skip:
        face([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], col, (0, 1, 0))
    if 'w' not in skip:
        face([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], col, (-1, 0, 0))
    if 'e' not in skip:
        face([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], col, (1, 0, 0))
    if 't' not in skip:
        face([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], col, (0, 0, 1))
    if 'b' not in skip:
        face([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], col, (0, 0, -1))


def sq(cx, cy, half, z0, z1, col, skip='b'):
    box(cx - half, cy - half, z0, cx + half, cy + half, z1, col, skip)


def on(side, cx, cy, half, u, out, z):
    """A point of a square's side: u along it from its middle, `out` before the wall."""
    (nx, ny), (tx, ty) = side
    return (cx + tx * u + nx * (half + out), cy + ty * u + ny * (half + out), z)


def strip(side, cx, cy, half, u0, u1, out, z0, z1, col, top=False):
    """A strip standing `out` out of a side's wall: its front, its two cheeks (and its top, where nothing closes it)."""
    n = (*side[0], 0)
    t = (*side[1], 0)
    p = lambda u, o, z: on(side, cx, cy, half, u, o, z)  # noqa: E731
    face([p(u0, out, z0), p(u1, out, z0), p(u1, out, z1), p(u0, out, z1)], col, n)
    face([p(u0, 0, z0), p(u0, out, z0), p(u0, out, z1), p(u0, 0, z1)], col, (-t[0], -t[1], 0))
    face([p(u1, 0, z0), p(u1, out, z0), p(u1, out, z1), p(u1, 0, z1)], col, t)
    if top:
        face([p(u0, 0, z1), p(u1, 0, z1), p(u1, out, z1), p(u0, out, z1)], col, (0, 0, 1))


def pane(side, cx, cy, half, u0, u1, out, z0, z1, col):
    p = lambda u, z: on(side, cx, cy, half, u, out, z)  # noqa: E731
    face([p(u0, z0), p(u1, z0), p(u1, z1), p(u0, z1)], col, (*side[0], 0))


def spike(cx, cy, z0, z1, r0, r1, n, col, turn=0.0, lid=False):
    """A tapering prism of n sides (r: to its corners); r1 = 0 is a point."""
    ring = lambda r, z: [(cx + r * math.cos(turn + k * 2 * math.pi / n), cy + r * math.sin(turn + k * 2 * math.pi / n), z) for k in range(n)]  # noqa: E731
    a, b = ring(r0, z0), ring(r1, z1)
    for k in range(n):
        j = (k + 1) % n
        mid = turn + (k + 0.5) * 2 * math.pi / n
        out = (math.cos(mid), math.sin(mid), 0.2)
        face([a[k], a[j], b[j]] if r1 == 0 else [a[k], a[j], b[j], b[k]], col, out)
    if lid and r1 > 0:
        face(b, col, (0, 0, 1))


def walls(cx, cy, half, z0, z1, bays, windows=True, span=0.0, lit=SIDES):
    """A square block's dress: corner piers, a rib between every two bays, a window in every bay of every storey.
    z0: where the dress begins (what is below is hidden by a lower block). span: only this far to each hand of a
    side's middle is dressed (the rest is behind other blocks), a plain rib at its ends. lit: the sides that have
    windows (a side that looks into another block has none: nobody sees them)."""
    reach = span or half
    step = 2 * reach / bays
    end = RIB['w'] / 2 if span else PIER  # (what a bay's window keeps clear of at the dress's end)
    for side in SIDES:
        for i in range(0 if span else 1, bays + 1 if span else bays):
            u = -reach + i * step
            strip(side, cx, cy, half, u - RIB['w'] / 2, u + RIB['w'] / 2, RIB['out'], z0, z1, STONE, top=bool(span))
        if not span:  # (a pier ends at the wall's corner: two sides' piers leave a notch there, never two faces in one plane)
            strip(side, cx, cy, half, -half, -half + PIER, RIB['out'], z0, z1, STONE)
            strip(side, cx, cy, half, half - PIER, half, RIB['out'], z0, z1, STONE)
        if not windows or side not in lit:
            continue
        n = int((z1 - z0 - CORNICE['h']) / FLOOR)
        for i in range(bays):
            u0 = -reach + i * step + WINDOW['side'] + (end if i == 0 else RIB['w'] / 2)
            u1 = -reach + (i + 1) * step - WINDOW['side'] - (end if i == bays - 1 else RIB['w'] / 2)
            for k in range(n):
                z = z0 + k * FLOOR
                pane(side, cx, cy, half, u0, u1, WINDOW['out'], z + WINDOW['sill'], z + WINDOW['head'], GLASS)


def cornice(cx, cy, half, z):
    """The slab that closes a tier at z (its top a little over it: the attic stands on it)."""
    sq(cx, cy, half + RIB['out'] + CORNICE['over'], z - CORNICE['h'], z, STONE, skip='')


def attic(cx, cy, half, z):
    """The crenellated crown round a tier's top at z: a low wall, merlons on it; returns its top."""
    h = half + RIB['out']
    for side in SIDES:
        strip(side, cx, cy, h - 1.0, -h, h, 1.0, z, z + ATTIC['h'], STONE, top=True)
        n = max(3, int((2 * h) / (2 * ATTIC['w'])) | 1)  # (odd: a merlon in the middle)
        pitch = 2 * h / n
        for i in range(n):
            u = -h + (i + 0.5) * pitch
            tall = ATTIC['merlon'] * (1.5 if i % 2 == 0 else 1)  # (every other one taller: the attic's ragged line)
            a, b = u - ATTIC['w'] / 2, u + ATTIC['w'] / 2
            strip(side, cx, cy, h - 1.0, a, b, 1.0, z + ATTIC['h'], z + ATTIC['h'] + tall, STONE, top=True)
    return z + ATTIC['h'] + ATTIC['merlon']


def pinnacle(cx, cy, half, z0, h, plain=False):
    """A corner turret: a pier, a little cornice, a pyramid, a needle on it. h: all of it. plain: a small one, far
    from every eye: only a pier and a pyramid."""
    body = h * 0.45
    sq(cx, cy, half, z0, z0 + body, STONE, skip='bt')
    if plain:
        spike(cx, cy, z0 + body, z0 + h, half * 1.3, 0, 4, STONE, math.pi / 4)
        return
    for side in SIDES:  # (a dark slot in each face: the turret's opening)
        pane(side, cx, cy, half, -half * 0.45, half * 0.45, 0.15, z0 + body * 0.2, z0 + body * 0.8, SHADE)
    sq(cx, cy, half * 1.25, z0 + body, z0 + body + h * 0.05, STONE, skip='t')
    spike(cx, cy, z0 + body + h * 0.05, z0 + h * 0.85, half * 1.25, 0, 4, STONE, math.pi / 4)
    spike(cx, cy, z0 + h * 0.7, z0 + h, half * 0.22, 0, 4, METAL, math.pi / 4)


def tier(cx, cy, half, z0, z1, bays, turret, seen=None, crown=True, **kw):
    """A whole tier: its box, its dress, its cornice, its attic and four corner turrets. turret: (half, height[, 'plain']);
    seen: the height its dress begins at (below it other blocks hide it), its foot if not said; crown: it has an
    attic and whole turrets (a small tier has plain turrets and no attic)."""
    sq(cx, cy, half, z0, z1, SHADE, skip='bt')
    walls(cx, cy, half, z0 if seen is None else seen, z1 - CORNICE['h'], bays, **kw)
    cornice(cx, cy, half, z1)
    if crown:
        attic(cx, cy, half, z1)
    if turret:
        c = half + RIB['out'] - turret[0] + 0.4  # (a little proud of the attic: never two faces in one plane)
        for sx in (-1, 1):
            for sy in (-1, 1):
                pinnacle(cx + sx * c, cy + sy * c, turret[0], z1, turret[1], plain=not crown or len(turret) > 2)


def wings():
    """The low wings: four arms of a cross out to the model's edge, an upper storey set back on each."""
    e = SIZE / 2 - RIB['out']  # (the ribs of an arm's end stand out to the edge itself)
    for k, side in enumerate(SIDES):
        (nx, ny), (tx, ty) = side
        for A, reach in ((ARM, e), (ARM2, ARM2['reach'])):
            w = A['half']
            # the arm's box: from the body's wall out to its end (in the side's frame, then laid on x, y)
            p0 = on(side, 0, 0, 0, -w, BODY['half'] - 2, 0)
            p1 = on(side, 0, 0, 0, w, reach, 0)
            z0 = 0 if A is ARM else ARM['z']
            box(min(p0[0], p1[0]), min(p0[1], p1[1]), z0, max(p0[0], p1[0]), max(p0[1], p1[1]), A['z'], SHADE, skip='b')
            # its end: a dressed front, as a little block's one side
            step = 2 * w / A['bays']
            for i in range(A['bays'] + 1):
                u = -w + i * step
                a, b = (u - RIB['w'] / 2, u + RIB['w'] / 2) if 0 < i < A['bays'] else ((u, u + PIER) if i == 0 else (u - PIER, u))
                strip(side, 0, 0, reach, a, b, RIB['out'], z0, A['z'], STONE)
            for i in range(A['bays']):  # (tall dark openings between the piers: the portico's shade)
                a = -w + i * step + (PIER if i == 0 else RIB['w'] / 2) + WINDOW['side']
                b = -w + (i + 1) * step - (PIER if i == A['bays'] - 1 else RIB['w'] / 2) - WINDOW['side']
                pane(side, 0, 0, reach, a, b, WINDOW['out'], z0 + 1.5, A['z'] - 2.5, GLASS)
            # its two long flanks: ribs and windows from the body's corner towers out to its end
            lo, hi = CORNER['at'] + CORNER['half'] + 1, reach
            if hi - lo < 2 * FLOOR:
                continue
            bays = max(1, round((hi - lo) / 7))
            fs = (hi - lo) / bays
            for flank in (SIDES[(k + 1) % 4], SIDES[(k + 3) % 4]):
                # (the flank is a side of the square of half w; along it, `u` runs out along the arm or back)
                sign = 1 if flank[1] == (nx, ny) else -1
                for i in range(bays + 1):
                    u = lo + i * fs
                    strip(flank, 0, 0, w, sign * u - RIB['w'] / 2, sign * u + RIB['w'] / 2, RIB['out'] * 0.7, z0, A['z'], STONE)
                for i in range(bays):
                    a, b = sorted((sign * (lo + i * fs + RIB['w'] / 2 + WINDOW['side']), sign * (lo + (i + 1) * fs - RIB['w'] / 2 - WINDOW['side'])))
                    pane(flank, 0, 0, w, a, b, WINDOW['out'], z0 + 1.5, A['z'] - 2.5, GLASS)  # (one tall opening, as the end's)


def clock(side, half, z, r):
    """A clock on a side of the clock tier: a dark rim, a pale dial before it, two hands (ten past ten)."""
    n = 16
    disc = lambda rr, out: [on(side, 0, 0, half, rr * math.cos(k * 2 * math.pi / n), out, z + rr * math.sin(k * 2 * math.pi / n)) for k in range(n)]  # noqa: E731
    o = RIB['out']
    face(disc(r * 1.14, o + 0.3), HAND, (*side[0], 0))
    face(disc(r, o + 0.6), DIAL, (*side[0], 0))
    for ang, ln in ((math.radians(120), r * 0.55), (math.radians(30), r * 0.8)):
        dx, dz = math.cos(ang), math.sin(ang)
        px, pz = -dz * 0.35, dx * 0.35
        face([on(side, 0, 0, half, -px, o + 0.9, z - pz), on(side, 0, 0, half, px, o + 0.9, z + pz),
              on(side, 0, 0, half, px + dx * ln, o + 0.9, z + pz + dz * ln), on(side, 0, 0, half, -px + dx * ln, o + 0.9, z - pz + dz * ln)],
             HAND, (*side[0], 0))


def palace():
    wings()
    # the body and the four corner towers, each with its set-back cap
    sq(0, 0, BODY['half'], 0, BODY['z'], SHADE)
    walls(0, 0, BODY['half'], ARM2['z'], BODY['z'], BODY['bays'], span=CORNER['at'] - CORNER['half'])
    C = CORNER
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * C['at'], sy * C['at']
            tier(cx, cy, C['half'], 0, C['z'], C['bays'], None, lit=[s for s in SIDES if s[0][0] * sx + s[0][1] * sy > 0])
            tier(cx, cy, C['cap'], C['z'], C['cap_z'], 3, (1.6, 11), windows=False, crown=False)
            spike(cx, cy, C['cap_z'], C['cap_z'] + 9, C['cap'] * 0.9, 0, 4, METAL, math.pi / 4)
    # the shaft and its tiers (each dressed from where the one below lets it be seen)
    tier(0, 0, SHAFT['half'], 0, SHAFT['z'], SHAFT['bays'], (3.8, 24), seen=BODY['z'])
    tier(0, 0, TIER2['half'], SHAFT['z'], TIER2['z'], TIER2['bays'], (2.8, 17))
    K = CLOCK
    tier(0, 0, K['half'], TIER2['z'], K['z'], K['bays'], (2.2, 13), windows=False)
    for side in SIDES:
        clock(side, K['half'], (TIER2['z'] + K['z']) / 2 + 1, K['r'])
    # the lantern: two steps, the upper one an open ring of piers, a metal cap, the needle
    L = LANTERN
    tier(0, 0, L['half'], K['z'], L['z'], 3, (1.4, 8, 'plain'), windows=False)
    sq(0, 0, L['half2'], L['z'], L['z2'], GLASS, skip='bt')
    walls(0, 0, L['half2'], L['z'], L['z2'], 4, windows=False)
    cornice(0, 0, L['half2'], L['z2'])
    spike(0, 0, L['z2'], L['z3'], L['half2'] * 1.3, SPIRE[0][1], 8, METAL, math.pi / 8)
    for (z0, r0), (z1, r1) in zip(SPIRE, SPIRE[1:]):
        if z1 > z0:
            spike(0, 0, z0, z1, r0, r1, 8, METAL, math.pi / 8, lid=True)


def size_in_config():
    text = open(CONFIG, encoding='utf8').read()
    m = re.search(r'^\s*palace: \{[^\n]*?\bw: ([\d.]+), d: ([\d.]+), h: ([\d.]+)', text, re.M)
    return tuple(float(m.group(i)) for i in (1, 2, 3))


def main():
    assert size_in_config() == (SIZE, SIZE, TOP), 'the config\'s palace is another size: change the plan above to it'
    palace()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me = bpy.data.meshes.new('palace')
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new('palace', me)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    col = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    for poly, c in zip(me.polygons, paints):
        r, g, b = lin(c)
        for i in poly.loop_indices:
            col.data[i].color = (r, g, b, 1)
    me.color_attributes.active_color = col
    me.color_attributes.render_color_index = me.color_attributes.find('Color')
    B.one_paint(ob, None)
    me.calc_loop_triangles()
    tris = len(me.loop_triangles)
    lo, hi = B.bounds(ob)
    got = (hi.x - lo.x, hi.y - lo.y, hi.z - lo.z)
    assert tris <= TRIS, f'{tris} triangles: over {TRIS}'
    assert all(abs(g - want) < 0.01 for g, want in zip(got, (SIZE, SIZE, TOP))) and abs(lo.z) < 1e-6 and abs(lo.x + hi.x) < 0.01 and abs(lo.y + hi.y) < 0.01, f'not the config\'s size or place: {got}'
    os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT, export_format='GLB', use_selection=False, export_apply=True, export_yup=True,
        export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False,
        export_vertex_color='MATERIAL', export_normals=False, export_tangents=False, export_draco_mesh_compression_enable=False,
    )
    print(f'  built  palace: {tris} triangles, {got[0]:.1f} × {got[1]:.1f} × {got[2]:.1f} m, {os.path.getsize(OUT) / 1024:.0f} KB')


if __name__ == '__main__':
    main()
