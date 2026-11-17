# Whole buildings (and a few props) for the island's first lands, assembled from the modular pieces of Quaternius'
# Medieval Village MegaKit (the free version, CC0; it has no whole houses; its pieces and grid: tools/blender/megakit.py):
#   python3 tools/blender/houses.py [only]          (needs `pip install bpy` and Pillow)
#   PREVIEW=<folder> python3 tools/blender/houses.py   writes there instead of into the game (to look before replacing)
# out: assets/models/house/<name>.glb and houses.json (each building's footprint, walls and door, for the Sim's walls),
#      assets/models/prop/<fence|fence-ext|wagon|crate>.glb, a sheet to look at: tools/hf/sheets/houses.jpg (and
#      tools/headless/out/houses.jpg). `only`: a part of a name: only those are built (the json keeps the others).
# Every file holds TWO meshes, `<name>` (near the camera) and `<name>-far` (a few boxes and prisms in the same
# materials: walls, roof, chimney, dark panes where the windows are), and its pictures, one per material (their names
# are the same in every file, so the page may share one material of a name between them).
# A building stands with its base at 0 (a stone foot goes on down FOOT m, for a slope), the middle of its walls'
# footprint over 0, 0, its door's side towards -Z (in three.js; the door is in houses.json).
# Never edit a .glb by hand: change this script and run it again.
import json
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from megakit import (CELL, DARK, FOOT, LIGHT, ROOF_END, STOREY, Build, Faces, Kit, export, joined, link,  # noqa: E402
                     make_materials, pictures, rot, settle, tris)

args = [a for a in sys.argv[1:] if not a.startswith('-')]
ONLY = args[0] if args else ''
OUT = os.environ.get('PREVIEW', '')
HOUSES = os.path.join(OUT or 'assets/models', 'house')
PROPS = os.path.join(OUT or 'assets/models', 'prop')
SHEETS = [os.path.join(OUT, 'houses.jpg')] if OUT else ['tools/hf/sheets/houses.jpg', 'tools/headless/out/houses.jpg']


# ---------- the six buildings (build space: front at -Y, x to the viewer's right; metres)
def cottage(B):
    """A small plaster cottage of one storey, its door in the long side, its gables at the ends, a chimney."""
    B.block(-3, -2, 3, 2, ['plaster'], {'front': ['wDw'], 'back': ['t.w'], 'left': ['.t'], 'right': ['w.']}, shutters=0.8)
    B.roof(0, 0, 4, 6, STOREY, along='x')
    B.chimney(1.7, 0.75, 4.55, stone=True)
    B.vine(1, -2.3, -2, 2.95)
    B.vine(4, 2.6, -2, 2.95)
    B.vine(2, 3.0, 1.2, 2.95, 90)


def farmhouse(B):
    """A farmhouse: a rubble ground floor, a timbered upper floor, a dormer, a chimney, a little roof over the door."""
    B.block(-4, -3, 4, 3, ['stone', 'timber'], {
        'front': ['wDww', 'w.ww'], 'back': ['t..w', '.w.w'], 'left': ['w.t', '.w.'], 'right': ['.w.', 'w.w']}, shutters=0.6)
    B.roof(0, 0, 6, 8, 2 * STOREY, along='x')
    B.chimney(-2.4, 1.0, 8.7)
    B.dormer(1.0, 0, 6, 2 * STOREY, 0, 1.0)
    B.put('Roof_RoundTile_2x1', -1.0, -3.0, 2.55, 0, scale=(0.8, 0.6, 0.6))  # (a little roof over the door)
    B.vine(5, -3.4, -3, 2.95)
    B.vine(1, 3.5, -3, 5.95)
    B.vine(2, -4, 1.5, 2.95, -90)


def townhouse(B):
    """A narrow town house, its gable to the street: a shop window and a door below, a balcony above, a dormer."""
    B.block(-2, -3, 2, 3, ['plaster', 'timber'], {
        'front': ['gD', 'dw'], 'back': ['w.', '.w'], 'left': ['.t.', 'w.w'], 'right': ['.w.', 't.w']}, shutters=0.7)
    B.balcony(-2, -3, STOREY, 2)
    B.roof(0, 0, 4, 6, 2 * STOREY, along='y')
    B.dormer(0, 0.6, 4, 2 * STOREY, 90, 0.35)
    B.chimney(-1.1, 1.9, 8.0)
    B.vine(2, 1.6, -3, 2.95)
    B.vine(4, -1.9, -3, 5.95)


def barn(B):
    """A long wooden barn: weatherboard walls on a stone foot, posts every 2 m, a plank roof, a big double door and
    a loft door in its gable."""
    W, D, H = 3, 5, 4.0  # cells, cells, m: the walls' height
    PLINTH = 0.5  # m: the rubble course under the boards
    x0, y0, x1, y1 = -W, -D, W, D
    B.walls.append([x0, y0, x1, y1, H])
    # the roof: the kit's plank modules (2 m along the ridge, 1.5 m down the slope, 1.1 m fall), stretched by K down
    # the slope so that two rows reach past the walls
    K = 1.1
    run, drop = 1.5 * K, 1.10 * K  # m: a row's reach and fall (its top surface)
    slope = drop / run
    ridge = H + 0.13 + slope * W  # (the slope's underside, 0.13 m below its top, on the walls' top)
    B.top = ridge + 0.15
    for i in range(D):
        y = y0 + CELL * (i + 0.5)
        for row in range(2):
            for side in (-1, 1):  # (a piece falls along its own -y: turned to fall along -x or +x)
                end = ('R' if side < 0 else 'L') if i == 0 else ('L' if side < 0 else 'R') if i == D - 1 else 'Center'
                B.put('Roof_Wooden_2x1_' + end, side * run * row, y, ridge - 1.06 * K - drop * row, 90 * side, scale=(1, K, K))
    B.beam((0, y0 - 0.13), (0, y1 + 0.13), ridge + 0.04, size=0.9)
    B.roofs.append([x0, y0, x1, y1, lambda x, y: ridge - 0.13 - slope * abs(x) - 0.12])

    def gable(h):  # (along a gable from its left end: the row's span at height h, under the roof's underside)
        half = min(W, max(0.0, (ridge - 0.13 - h) / slope))
        return W - half, W + half
    for (a, b, gab) in (((x0, y0), (x1, y0), True), ((x1, y0), (x1, y1), False), ((x1, y1), (x0, y1), True), ((x0, y1), (x0, y0), False)):
        B.own.wall('stone', a, b, 0.0, PLINTH, out=0.04)
        B.planks(a, b, PLINTH, H)
        if gab:
            B.planks(a, b, H, ridge - 0.13, clip=gable)
        for F in (B.own, B.far):
            F.wall('stone', a, b, -FOOT, 0.02)
        B.far.wall('stone', a, b, 0, PLINTH, out=0.04)
        B.far.wall('wood', a, b, PLINTH, H, band=LIGHT[0], ku=1.0)
        if gab:
            m = (Vector(a) + Vector(b)) / 2
            B.far.add('wood', [Vector((*a, H)), Vector((*b, H)), Vector((m.x, m.y, ridge - 0.1))], [(0, 0.02), (3, 0.02), (1.5, 0.22)])
        # posts: at the corners and every cell
        d = (Vector(b) - Vector(a))
        n = round(d.length / CELL)
        for k in range(n):
            p = Vector(a) + d * (k / n)
            B.post(p.x, p.y, 0, H)
        B.beam(a, b, H - 0.12)
        B.beam(a, b, 0.14)
    # the far roof
    for sgn in (-1, 1):
        r0, r1 = Vector((0, y0 - 0.15, ridge)), Vector((0, y1 + 0.15, ridge))
        e0, e1 = r0 + Vector((sgn * 2 * run, 0, -2 * drop)), r1 + Vector((sgn * 2 * run, 0, -2 * drop))
        B.far.add('wood', [r0, r1, e1, e0] if sgn < 0 else [r1, r0, e0, e1], [(0, 0.33), (10, 0.33), (10, 0.42), (0, 0.42)])
    # the double door in the front's middle cell, and the loft door over it
    B.planks((-1.0, y0), (1.0, y0), 0.0, 3.0, dark=True, upright=True, out=0.04)
    for z in (0.5, 2.5):  # (battens and a brace: a Z on the doors)
        B.beam((-0.95, y0 - 0.1), (0.95, y0 - 0.1), z, size=0.55)
    B.beam((-0.9, y0 - 0.1, 0.55), (0.9, y0 - 0.1, 2.45), size=0.5)
    B.beam((-1.05, y0 - 0.12), (1.05, y0 - 0.12), 3.05, size=0.9)
    B.planks((-0.6, y0), (0.6, y0), 4.3, 5.3, dark=True, upright=True, out=0.04)
    B.far.wall('wood', (-1.0, y0), (1.0, y0), 0, 3.0, out=0.06, band=DARK[0])
    for j in (1, 3):  # closed hatches along the sides, a cell from each end
        y = y0 + CELL * (j + 0.5)
        for x, turn in ((x0, -90), (x1, 90)):
            B.put('WindowShutters_Wide_Flat_Closed', x, y, 0.6, turn, local=(0, 0.2, 0))
            B.far.wall('wood', *((x, y + 0.7), (x, y - 0.7)) if x < 0 else ((x, y - 0.7), (x, y + 0.7)), 1.7, 3.1, out=0.08, band=DARK[1])
    B.door = (0.0, y0, 2.0, 3.0)


def corner(B):
    """A house for a street's corner: an L of two timbered blocks, a shop and a door on each street, the wing's roof
    running into the main roof's ridge."""
    # main block: 6 × 4 m, ridge along x; the wing: 4 × 4 m behind its right part, ridge along y
    B.block(-3, -2, 3, 2, ['plaster', 'timber'], {
        'front': ['wDg', 'www'], 'left': ['w.', '.w'], 'right': ['gw', 'ww'], 'back': ['--w', '--.']},
        corners=(True, True, False, True), shutters=0.6)
    B.block(-1, 2, 2, 2, ['plaster', 'timber'], {
        'left': ['.t', 'w.'], 'right': ['Dw', 'w.'], 'back': ['.w', 'w.']},
        corners=(True, False, True, True), shutters=0.6)
    B.roof(0, 0, 4, 6, 2 * STOREY, along='x')
    B.roof(1, 3, 4, 6, 2 * STOREY, along='y', ends=(False, False), fit=(0.0, 6.0 + ROOF_END), rect=(-1, 0, 3, 6))  # (from the main ridge on)
    B.gable(1, 6, 4, 2 * STOREY, 180)
    B.chimney(-2.0, -0.7, 8.0)
    B.vine(1, -2.4, -2, 2.95)
    B.vine(5, 3.0, 4.5, 2.95, 90)


def tower(B):
    """A rubble watchtower of four storeys under a tiled spire: it is seen from afar; a balcony at the top."""
    B.block(-2, -2, 2, 2, ['stone'] * 4, {
        'front': ['D.', '.t', 't.', 'dw'], 'back': ['.t', 't.', '.t', 'ww'], 'left': ['t.', '.t', 't.', 'ww'], 'right': ['.t', 't.', '.t', 'ww']}, shutters=0.4)
    B.balcony(-2, -2, 3 * STOREY, 2)
    B.tower_roof(0, 0, 4 * STOREY)
    B.vine(1, -1.2, -2, 2.95)
    B.vine(2, 2, 1.2, 5.95, 90)


HOUSES_LIST = [('cottage', cottage, 3), ('farmhouse', farmhouse, 5), ('townhouse', townhouse, 7), ('barn', barn, 11),
               ('corner', corner, 13), ('tower', tower, 17)]
# props: kit piece, the share of its triangles its far mesh keeps
# (1: the far mesh is the near one, it has too few to take any off; 0: a box)
PROPS_LIST = [('fence', 'Prop_WoodenFence_Single', 1), ('fence-ext', 'Prop_WoodenFence_Extension1', 1),
              ('wagon', 'Prop_Wagon', 0.25), ('crate', 'Prop_Crate', 0)]


def build_house(name, fn, seed, kit, mats):
    B = Build(name, kit, seed)
    fn(B)
    if os.environ.get('STATS'):  # (which pieces cost the most triangles)
        tally = {}
        for me, _ in B.parts:
            me.calc_loop_triangles()
            n, t = tally.get(me.name, (0, 0))
            tally[me.name] = (n + 1, t + len(me.loop_triangles))
        print('   ', ', '.join(f'{k[4:]} {n}x={t}' for k, (n, t) in sorted(tally.items(), key=lambda kv: -kv[1][1])[:14]))
    near = joined(name, B.parts, B.own, mats, hidden=B.hidden)
    far = link(bpy.data.objects.new(name + '-far', B.far.mesh(name + '-far', mats)))
    # turned so that the front looks along +Y (glTF -Z), its walls' footprint centred over 0, 0
    xs = [w[0] for w in B.walls] + [w[2] for w in B.walls]
    ys = [w[1] for w in B.walls] + [w[3] for w in B.walls]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    M = rot(180) @ Matrix.Translation((-cx, -cy, 0))
    for o in (near, far):
        settle(o, M)

    def gl(x, y):  # build space → the file's (three.js) x, z
        p = M @ Vector((x, y, 0))
        return round(p.x, 3) + 0.0, round(-p.y, 3) + 0.0  # (+ 0.0: no -0.0 in the json)
    walls = []
    for x0, y0, x1, y1, top in B.walls:
        (ax, az), (bx, bz) = gl(x0, y0), gl(x1, y1)
        walls.append([min(ax, bx), min(az, bz), max(ax, bx), max(az, bz), top])
    dx, dz = gl(B.door[0], B.door[1])
    path = os.path.join(HOUSES, name + '.glb')
    size = export(path, [near, far])
    info = {'file': name + '.glb', 'size': [round(max(xs) - min(xs), 2), round(max(ys) - min(ys), 2), round(B.top, 2)],
            'walls': walls, 'door': {'x': dx, 'z': dz, 'w': B.door[2], 'h': B.door[3]},
            'tris': [tris(near), tris(far)], 'bytes': size}
    print(f'  {name}: {info["size"][0]} x {info["size"][1]} m, {info["size"][2]} m high, {info["tris"][0]} / {info["tris"][1]} triangles, '
          f'{len(near.data.materials)} materials, {size / 1024:.0f} KB')
    for o in (near, far):
        bpy.data.objects.remove(o)
    return info


def build_prop(name, piece, share, kit, mats):
    near = joined(name, [(kit(piece), Matrix())])
    lo = Vector([min(v.co[i] for v in near.data.vertices) for i in range(3)])
    hi = Vector([max(v.co[i] for v in near.data.vertices) for i in range(3)])
    settle(near, Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z)))
    far = link(near.copy())
    far.data = near.data.copy()
    far.name = name + '-far'
    if share == 0:  # (a box as big, in light planks)
        F = Faces()
        a, b = (lo.x - (lo.x + hi.x) / 2, lo.y - (lo.y + hi.y) / 2), (hi.x - (lo.x + hi.x) / 2, hi.y - (lo.y + hi.y) / 2)
        h = hi.z - lo.z
        ring = [(a[0], a[1]), (b[0], a[1]), (b[0], b[1]), (a[0], b[1])]
        for i in range(4):
            F.wall('wood', ring[i], ring[(i + 1) % 4], 0, h, band=LIGHT[0])
        F.add('wood', [Vector((*p, h)) for p in ring], [(0, LIGHT[0][0]), (1, LIGHT[0][0]), (1, LIGHT[0][1]), (0, LIGHT[0][1])])
        old, far.data = far.data, F.mesh(name + '-far', mats)
        bpy.data.meshes.remove(old)
    elif share < 1:
        mod = far.modifiers.new('thin', 'DECIMATE')
        mod.ratio = share
        ev = far.evaluated_get(bpy.context.evaluated_depsgraph_get())
        old, far.data = far.data, bpy.data.meshes.new_from_object(ev)
        far.modifiers.clear()
        bpy.data.meshes.remove(old)
    far.data.name = name + '-far'
    path = os.path.join(PROPS, name + '.glb')
    size = export(path, [near, far])  # (a far mesh that is the near one's copy costs its bytes again: still under 2 KB)
    info = {'file': '../prop/' + name + '.glb', 'size': [round(hi.x - lo.x, 2), round(hi.y - lo.y, 2), round(hi.z - lo.z, 2)],
            'tris': [tris(near), tris(far)], 'bytes': size}
    print(f'  {name}: {info["size"]} m, {info["tris"][0]} / {info["tris"][1]} triangles, {size / 1024:.0f} KB')
    for o in (near, far):
        bpy.data.objects.remove(o)
    return info


# ---------- the sheet: each building from two sides, its near mesh and its far one (as big as the near one)
def sheet(names):
    from PIL import Image, ImageDraw
    TILE = int(os.environ.get('TILE', 300))
    rows = []
    for name, folder in names:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=os.path.join(folder, name + '.glb'))
        meshes = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
        near, far = meshes[name], meshes[name + '-far']
        pts = [near.matrix_world @ v.co for v in near.data.vertices]
        lo = Vector([min(p[i] for p in pts) for i in range(3)])
        hi = Vector([max(p[i] for p in pts) for i in range(3)])
        lo.z = max(lo.z, -0.3)
        size, c = max(hi - lo), (lo + hi) / 2
        sc = bpy.context.scene
        for m in bpy.data.materials:  # (Workbench draws a material's active picture)
            for lk in (m.node_tree.links if m.node_tree else []):
                if lk.to_socket.name == 'Base Color' and lk.from_node.type == 'TEX_IMAGE':
                    m.node_tree.nodes.active = lk.from_node
            if m.name.startswith('vine'):
                m.blend_method = 'CLIP'
        cam = link(bpy.data.objects.new('cam', bpy.data.cameras.new('cam')))
        sc.camera = cam
        cam.data.lens = 50
        sc.render.engine = 'BLENDER_WORKBENCH'
        sc.display.shading.light = 'STUDIO'
        sc.display.shading.color_type = 'TEXTURE'
        sc.display.shading.show_cavity = False
        sc.render.resolution_x = sc.render.resolution_y = TILE
        sc.render.film_transparent = False
        world = bpy.data.worlds.new('w')
        sc.world = world
        bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0.005))  # (the ground: it hides the foot, as the island will)
        shots = []
        for ob, other in ((near, far), (far, near)):
            ob.hide_render, other.hide_render = False, True
            for yaw in (math.radians(-35), math.radians(145)):  # (the door's side: +Y once loaded in Blender; then the back)
                d = size * (2.0 if size > 3 else 3.4)  # (a small prop: its diagonal fills the picture sooner)
                cam.location = c + Vector((math.sin(yaw) * d, math.cos(yaw) * d, size * 0.55))
                cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
                shot = f'/tmp/house-{name}-{len(shots)}.png'
                sc.render.filepath = shot
                bpy.ops.render.render(write_still=True)
                shots.append(shot)
        near.data.calc_loop_triangles()
        far.data.calc_loop_triangles()
        kb = os.path.getsize(os.path.join(folder, name + '.glb')) // 1024
        rows.append((f'{name}: {hi.x - lo.x:.1f} x {hi.y - lo.y:.1f} x {hi.z - lo.z:.1f} m, {len(near.data.loop_triangles)} / {len(far.data.loop_triangles)} tris, {kb} KB', shots))
    sheet = Image.new('RGB', (4 * TILE, len(rows) * TILE), (24, 24, 28))
    dr = ImageDraw.Draw(sheet)
    for j, (label, shots) in enumerate(rows):
        for i, shot in enumerate(shots):
            sheet.paste(Image.open(shot).convert('RGB').resize((TILE, TILE)), (i * TILE, j * TILE))
        dr.text((6, j * TILE + 4), label, fill=(255, 255, 120))
        dr.text((2 * TILE + 6, j * TILE + 18), 'far', fill=(255, 255, 255))
    for path in SHEETS:
        os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
        sheet.save(path, quality=85)
        print('  sheet', path, sheet.size)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    pics = pictures()
    js = os.path.join(HOUSES, 'houses.json')
    data = json.load(open(js)) if os.path.exists(js) else {}
    data.update({'note': 'tools/blender/houses.py: m; x, z as the model is loaded (three.js), its door towards -z; '
                         'walls: [x0, z0, x1, z1, top] boxes; the base at 0, a stone foot goes on down to -foot',
                 'cell': CELL, 'storey': STOREY, 'foot': FOOT})
    houses, props = data.setdefault('houses', {}), data.setdefault('props', {})
    mats = make_materials(pics)
    kit = Kit(mats)
    built = []
    for name, fn, seed in HOUSES_LIST:
        if ONLY in name:
            houses[name] = build_house(name, fn, seed, kit, mats)
            built.append((name, HOUSES))
    tex = next(n for n in mats['wood'].node_tree.nodes if n.type == 'TEX_IMAGE')
    tex.image = bpy.data.images.load(os.path.abspath(pics['wood-prop']))  # (the props' smaller trim sheet)
    for name, piece, share in PROPS_LIST:
        if ONLY in name:
            props[name] = build_prop(name, piece, share, kit, mats)
            built.append((name, PROPS))
    os.makedirs(HOUSES, exist_ok=True)
    with open(js, 'w') as f:
        json.dump(data, f, indent=1)
    print(f'  {js}: {len(houses)} houses, {len(props)} props')
    if '--no-sheet' not in sys.argv and built:
        sheet(built)


main()
