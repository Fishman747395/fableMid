# The villa (shared/config/villa.js): a modern mansion of stacked white volumes, glass walls, timber, terraces, a pool.
#   python3 tools/blender/villa.py [--shots]          (needs `pip install bpy` and Pillow; node for the layout)
#   PREVIEW=<folder> python3 tools/blender/villa.py   writes there instead of into the game (to look before replacing)
# in:   the layout and its parts, from the game's own code: `node tools/blender/villa-parts.mjs` (shared/villa-parts.js:
#       the very boxes the Sim walks between; nothing of the villa's shape is typed in here)
#       tools/free-assets/megakit/Textures (Quaternius' Medieval Village MegaKit, CC0): plaster, timber, stone
# out:  assets/models/villa/villa.glb   three meshes: `villa` (near the camera), `villa-far` (a few boxes, the same
#                                       materials), `villa-glow` (a quad over every pane: the page lights them by night)
#       assets/models/villa/villa.json  its size, triangles, bytes
#       --shots: tools/headless/out/mansion/{day,night,cutaway-0,cutaway-1,cutaway-2}.jpg (Cycles; to look at)
# The model stands with its lot's level at 0, its middle over 0, 0, its front towards +z of the game (Blender's -Y).
# Never edit a .glb by hand: change the layout or this script and run it again.
import json
import math
import os
import subprocess
import sys

import bpy
import bmesh
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
KIT = os.path.join(ROOT, 'tools/free-assets/megakit/glTF')
OUT = os.environ.get('PREVIEW', '')
MODELS = os.path.join(OUT or os.path.join(ROOT, 'assets/models'), 'villa')
SHOTS = os.path.join(OUT or os.path.join(ROOT, 'tools/headless/out'), 'mansion')
TMP = '/tmp/villa-tex'
FOOT = 1.5  # m: the plinth goes on down under 0 (a lot is level, its rim meets the land)
PX = 512

# what a part is made of → (its picture or None, its tint (linear), m of wall a picture's side covers)
MATS = {
    'concrete': ('T_Plaster_BaseColor', (0.92, 0.92, 0.9), 4.0), 'wood': ('T_WoodTrim_BaseColor', (0.95, 0.8, 0.62), 3.0),
    'floor': ('T_WoodTrim_BaseColor', (0.62, 0.52, 0.44), 3.0), 'stone': ('T_UnevenBrick_BaseColor', (0.72, 0.72, 0.74), 3.0),
    'glass': (None, (0.035, 0.06, 0.085), 1), 'frame': (None, (0.03, 0.03, 0.035), 1), 'cloth': (None, (0.55, 0.5, 0.46), 1),
    'water': (None, (0.05, 0.42, 0.55), 1), 'lamp': (None, (0.08, 0.08, 0.09), 1), 'drive': ('T_Plaster_BaseColor', (0.36, 0.36, 0.38), 5.0),
    'glow': (None, (1.0, 0.82, 0.5), 1),
}
# the trim sheet's bands of planks (megakit.py LIGHT, DARK): v from, to
BAND = {'wood': (0.003, 0.124), 'floor': (0.312, 0.432)}


def layout():
    out = subprocess.run(['node', os.path.join(HERE, 'villa-parts.mjs')], capture_output=True, text=True, check=True).stdout
    d = json.loads(out)
    return d['villa'], d['parts']


def materials():
    from PIL import Image
    os.makedirs(TMP, exist_ok=True)
    M = {}
    for name, (pic, tint, _) in MATS.items():
        m = bpy.data.materials.new(name)
        m.use_backface_culling = False
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Roughness'].default_value = 0.25 if name in ('glass', 'water') else 0.9
        b.inputs['Metallic'].default_value = 0.0
        b.inputs['Base Color'].default_value = (*tint, 1)
        if name == 'glow':
            b.inputs['Emission Color'].default_value = (*tint, 1)
            b.inputs['Emission Strength'].default_value = 0.0
        if pic:
            path = os.path.join(TMP, f'{name}.jpg')
            im = Image.open(os.path.join(KIT, pic + '.png')).convert('RGB').resize((PX, PX), Image.LANCZOS)
            if name in ('concrete', 'drive'):  # (the kit's plaster is cream: a villa's is white, its grain kept, made light)
                g = im.convert('L')
                lo, hi = g.getextrema()
                im = Image.merge('RGB', [g.point(lambda v: int(190 + 65 * (v - lo) / max(1, hi - lo)))] * 3)
            k = [c ** (1 / 2.2) for c in tint]  # (the tint goes into the picture: the page's material is the picture alone)
            im = Image.merge('RGB', [ch.point(lambda v, k=k[i]: min(255, int(v * k))) for i, ch in enumerate(im.split())])
            im.save(path, quality=84)
            tex = m.node_tree.nodes.new('ShaderNodeTexImage')
            tex.image = bpy.data.images.load(path)
            m.node_tree.links.new(tex.outputs['Color'], b.inputs['Base Color'])
        M[name] = m
    return M


class Faces:
    """Faces by material: (material, [points (x, y up, z: the game's)], [uvs])."""

    def __init__(self):
        self.faces = []

    def quad(self, mat, pts, size=None):
        a, b, d = Vector(pts[0]), Vector(pts[1]), Vector(pts[3])
        w, h = (b - a).length, (d - a).length
        k = 1.0 / MATS[mat][2]
        if mat in BAND:  # (planks: along the face's longer side, a band of the sheet a plank row)
            v0, v1 = BAND[mat]
            rows = max(1, round(h / 0.25)) if w >= h else max(1, round(w / 0.25))
            for i in range(rows):
                t0, t1 = i / rows, (i + 1) / rows
                if w >= h:
                    q = [a + (d - a) * t0, b + (d - a) * t0, b + (d - a) * t1, a + (d - a) * t1]
                    uv = [(0.13 * i, v0), (0.13 * i + w * k, v0), (0.13 * i + w * k, v1), (0.13 * i, v1)]
                else:
                    q = [a + (b - a) * t0, a + (b - a) * t1, d + (b - a) * t1, d + (b - a) * t0]
                    uv = [(0.13 * i, v0), (0.13 * i, v1), (0.13 * i + h * k, v1), (0.13 * i + h * k, v0)]
                self.faces.append((mat, q, uv))
            return
        s = size or (w * k, h * k)
        self.faces.append((mat, [Vector(p) for p in pts], [(0, 0), (s[0], 0), (s[0], s[1]), (0, s[1])]))

    def box(self, mat, x0, y0, z0, x1, y1, z1, top=True, bottom=False, sides=True, top_mat=None):
        if sides:
            self.quad(mat, [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)])  # front (+z)
            self.quad(mat, [(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)])  # back
            self.quad(mat, [(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)])  # left
            self.quad(mat, [(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)])  # right
        if top:
            self.quad(top_mat or mat, [(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)])
        if bottom:
            self.quad(mat, [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)])

    def mesh(self, name, mats):
        me = bpy.data.meshes.new(name)
        bm = bmesh.new()
        uvl = bm.loops.layers.uv.new('UVMap')
        order = []
        for mat, pts, uvs in self.faces:
            try:
                f = bm.faces.new([bm.verts.new((p.x, -p.z, p.y)) for p in pts])  # (the game's x, y, z → Blender's x, -z, y)
            except ValueError:
                continue
            if mat not in order:
                order.append(mat)
            f.material_index = order.index(mat)
            for loop, (u, v) in zip(f.loops, uvs):
                loop[uvl].uv = (u, 1 - v)
        bm.normal_update()
        bm.to_mesh(me)
        bm.free()
        for m in order:
            me.materials.append(mats[m])
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


def build(V, parts, only=None):
    """The near mesh, the far one and the panes' glow. only(part) → False: left out (a cutaway's picture)."""
    N, F, G = Faces(), Faces(), Faces()
    keep = [p for p in parts if only is None or only(p)]
    for p in keep:
        x0, z0, x1, z1, y0, y1 = p['x0'], p['z0'], p['x1'], p['z1'], p['y0'], p['y1']
        k, of = p['kind'], p['of']
        if k == 'wall' and of == 'glass':
            long_x = (x1 - x0) > (z1 - z0)
            # the pane: a thin sheet in the wall's middle, in a dark frame: a sill, a head, a post every 2 m
            if long_x:
                zm = (z0 + z1) / 2
                N.box('glass', x0, y0 + 0.12, zm - 0.03, x1, y1 - 0.12, zm + 0.03, top=False)
                for (a, b) in ((y0, y0 + 0.12), (y1 - 0.12, y1)):
                    N.box('frame', x0, a, z0 + 0.06, x1, b, z1 - 0.06, bottom=True)
                n = max(1, round((x1 - x0) / 2.0))
                for i in range(n + 1):
                    x = x0 + (x1 - x0) * i / n
                    N.box('frame', max(x0, x - 0.05), y0, z0 + 0.04, min(x1, x + 0.05), y1, z1 - 0.04, top=False)
                for zs in (z0 + 0.02, z1 - 0.02):  # (a glow each side: seen from the garden and from the room)
                    G.quad('glow', [(x0, y0 + 0.15, zs), (x1, y0 + 0.15, zs), (x1, y1 - 0.15, zs), (x0, y1 - 0.15, zs)])
            else:
                xm = (x0 + x1) / 2
                N.box('glass', xm - 0.03, y0 + 0.12, z0, xm + 0.03, y1 - 0.12, z1, top=False)
                for (a, b) in ((y0, y0 + 0.12), (y1 - 0.12, y1)):
                    N.box('frame', x0 + 0.06, a, z0, x1 - 0.06, b, z1, bottom=True)
                n = max(1, round((z1 - z0) / 2.0))
                for i in range(n + 1):
                    z = z0 + (z1 - z0) * i / n
                    N.box('frame', x0 + 0.04, y0, max(z0, z - 0.05), x1 - 0.04, y1, min(z1, z + 0.05), top=False)
                for xs in (x0 + 0.02, x1 - 0.02):
                    G.quad('glow', [(xs, y0 + 0.15, z0), (xs, y0 + 0.15, z1), (xs, y1 - 0.15, z1), (xs, y1 - 0.15, z0)])
            F.box('glass', x0, y0, z0, x1, y1, z1, top=False)
        elif k == 'wall':
            N.box(of, x0, y0 - (FOOT if p['storey'] == 0 else 0), z0, x1, y1, z1, top=False)
            F.box(of, x0, y0 - (FOOT if p['storey'] == 0 else 0), z0, x1, y1, z1, top=False)
        elif k == 'slab':
            # (a floor: planks above, white below and round its edge; the roof: all white)
            N.box('concrete', x0, y0, z0, x1, y1, z1, top=True, bottom=True, top_mat='floor' if of == 'floor' else None)
            F.box('concrete', x0, y0, z0, x1, y1, z1, top=True, bottom=False)
        elif k == 'step':
            N.box('wood', x0, y1 - 0.08, z0, x1, y1, z1, bottom=True)  # (a tread)
            N.box('concrete', x0 + 0.02, y0, z0 + 0.02, x1 - 0.02, y1 - 0.08, z1 - 0.02, top=False)
        elif k == 'rail':
            N.box('glass', x0, y0 + 0.04, z0, x1, y1 - 0.04, z1, top=False)
            N.box('frame', x0, y1 - 0.04, z0, x1, y1, z1, bottom=True)
        elif k == 'thing':
            N.box(of, x0, y0, z0, x1, y1, z1)
        elif k == 'kerb':
            N.box('stone', x0, y0 - 0.3, z0, x1, y1, z1)
        elif k == 'post' and of == 'lamp':
            N.box('lamp', x0, y0, z0, x1, y1, z1)
            cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
            N.box('lamp', cx - 0.22, y1, cz - 0.22, cx + 0.22, y1 + 0.06, cz + 0.22, bottom=True)
            G.quad('glow', [(cx - 0.2, y1 - 0.01, cz + 0.2), (cx + 0.2, y1 - 0.01, cz + 0.2), (cx + 0.2, y1 - 0.01, cz - 0.2), (cx - 0.2, y1 - 0.01, cz - 0.2)])
        elif k == 'post':
            N.box(of, x0, y0 - 0.3, z0, x1, y1, z1)
            F.box(of, x0, y0, z0, x1, y1, z1)
    S0 = V['storeys'][0]['rect']
    # the ground floor's own floor (the lot is its ground: a finished floor 4 cm over it)
    N.quad('floor', [(S0[0], 0.04, S0[3]), (S0[2], 0.04, S0[3]), (S0[2], 0.04, S0[1]), (S0[0], 0.04, S0[1])])
    if only is None:
        n = len(V['storeys'])
        # the glass box on the roof, its own roof; the top roof's rim
        P, top = V['pent'], n * V['h']
        r = P['rect']
        N.box('glass', r[0], top, r[1], r[2], top + P['h'], r[3], top=False)
        F.box('glass', r[0], top, r[1], r[2], top + P['h'], r[3], top=False)
        for i in range(int((r[2] - r[0]) / 2) + 1):
            x = r[0] + 2 * i
            for z in (r[1], r[3]):
                N.box('frame', x - 0.05, top, z - 0.05, x + 0.05, top + P['h'], z + 0.05, top=False)
        for zs, s in ((r[3] + 0.03, 1), (r[1] - 0.03, -1)):
            G.quad('glow', [(r[0], top + 0.2, zs), (r[2], top + 0.2, zs), (r[2], top + P['h'] - 0.2, zs), (r[0], top + P['h'] - 0.2, zs)])
        for b in (N, F):
            b.box('concrete', r[0] - 0.9, top + P['h'], r[1] - 0.9, r[2] + 0.9, top + P['h'] + 0.3, r[3] + 0.9, bottom=True)
        T = V['storeys'][n - 1]['rect']
        for (a, b, c, d) in ((T[0] - 0.4, T[1] - 0.4, T[2] + 0.4, T[1] - 0.1), (T[0] - 0.4, T[3] + 0.1, T[2] + 0.4, T[3] + 0.4), (T[0] - 0.4, T[1] - 0.1, T[0] - 0.1, T[3] + 0.1), (T[2] + 0.1, T[1] - 0.1, T[2] + 0.4, T[3] + 0.1)):
            N.box('concrete', a, top, b, c, top + V['rim'], d)
        # the columns under the hung terrace's two outer corners
        for m in V['storeys'][1].get('more', []):
            for x in (m[0] + 0.5, m[2] - 0.5):
                N.box('frame', x - 0.14, 0, m[3] - 0.64, x + 0.14, V['h'] - V['slab'], m[3] - 0.36, top=False)
        # the pool: its water under the kerb's top, its floor; the drive; a deck round the pool
        Q = V['pool']
        q = Q['rect']
        N.quad('water', [(q[0], Q['kerb'] - 0.1, q[3]), (q[2], Q['kerb'] - 0.1, q[3]), (q[2], Q['kerb'] - 0.1, q[1]), (q[0], Q['kerb'] - 0.1, q[1])])
        F.quad('water', [(q[0], Q['kerb'] - 0.1, q[3]), (q[2], Q['kerb'] - 0.1, q[3]), (q[2], Q['kerb'] - 0.1, q[1]), (q[0], Q['kerb'] - 0.1, q[1])])
        D = V['drive']
        N.quad('drive', [(-D['w'] / 2, 0.07, D['to']), (D['w'] / 2, 0.07, D['to']), (D['w'] / 2, 0.07, S0[3]), (-D['w'] / 2, 0.07, S0[3])])
        N.quad('floor', [(q[0] - 3, 0.06, q[3] + 2.5), (q[2] + 2.5, 0.06, q[3] + 2.5), (q[2] + 2.5, 0.06, S0[3]), (q[0] - 3, 0.06, S0[3])])
    return N, F, G


def write(V, parts, mats):
    N, F, G = build(V, parts)
    obs = [N.mesh('villa', mats), F.mesh('villa-far', mats), G.mesh('villa-glow', mats)]
    os.makedirs(MODELS, exist_ok=True)
    path = os.path.join(MODELS, 'villa.glb')
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(path), export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
        export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False,
        export_image_format='JPEG', export_jpeg_quality=84, export_image_quality=84, export_normals=True, export_tangents=False, export_texcoords=True,
        export_materials='EXPORT', export_extras=False, export_draco_mesh_compression_enable=False)
    tris = []
    for o in obs:
        o.data.calc_loop_triangles()
        tris.append(len(o.data.loop_triangles))
    xs = [p['x0'] for p in parts] + [p['x1'] for p in parts]
    zs = [p['z0'] for p in parts] + [p['z1'] for p in parts]
    info = {'note': 'tools/blender/villa.py from shared/config/villa.js: m; three meshes: villa, villa-far, villa-glow',
            'size': [round(max(xs) - min(xs), 2), round(max(zs) - min(zs), 2), round(len(V['storeys']) * V['h'] + V['pent']['h'] + 0.3, 2)],
            'tris': tris, 'materials': [len(o.data.materials) for o in obs], 'bytes': os.path.getsize(path)}
    with open(os.path.join(MODELS, 'villa.json'), 'w') as f:
        json.dump(info, f, indent=1)
    print(f"  villa.glb: {info['size']} m, {tris[0]} / {tris[1]} / {tris[2]} triangles (near / far / glow), {info['materials'][0]} materials, {info['bytes'] // 1024} KB")
    for o in obs:
        bpy.data.objects.remove(o)


# ---------- pictures to look at (Cycles on the processor: a headless machine has nothing else)
def shots(V, parts, mats):
    from PIL import Image
    os.makedirs(SHOTS, exist_ok=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = int(os.environ.get('SAMPLES', 48))
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 1280, 720
    sc.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('w')
    sc.world = world
    bg = world.node_tree.nodes['Background']
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sc.collection.objects.link(sun)
    sun.rotation_euler = (math.radians(52), 0, math.radians(-38))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.lens = 28
    # the lawn
    lawn = bpy.data.materials.new('lawn')
    lawn.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.13, 0.26, 0.07, 1)
    lawn.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1
    bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, 0))
    bpy.context.object.data.materials.append(lawn)
    glow = mats['glow'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength']

    def look(eye, at):  # (the game's x, y, z)
        e, a = Vector((eye[0], -eye[2], eye[1])), Vector((at[0], -at[2], at[1]))
        cam.location = e
        cam.rotation_euler = (a - e).to_track_quat('-Z', 'Y').to_euler()

    def shot(name, only, eye, at, night=False):
        N, F, G = build(V, parts, only)
        obs = [N.mesh('n', mats)] + ([G.mesh('g', mats)] if night else [])
        bg.inputs['Color'].default_value = (0.004, 0.006, 0.014, 1) if night else (0.45, 0.62, 0.9, 1)
        bg.inputs['Strength'].default_value = 0.6 if night else 1.0
        sun.data.energy = 0.03 if night else 4.0
        glow.default_value = 6.0 if night else 0.0
        look(eye, at)
        png = f'/tmp/villa-{name}.png'
        sc.render.filepath = png
        bpy.ops.render.render(write_still=True)
        Image.open(png).convert('RGB').save(os.path.join(SHOTS, name + '.jpg'), quality=88)
        print('  shot', os.path.join(SHOTS, name + '.jpg'))
        for o in obs:
            bpy.data.objects.remove(o)

    H = V['h']
    shot('day', None, (26, 5.5, 62), (0, 5.5, 4))
    shot('day-side', None, (-44, 9, 40), (0, 5, 0))
    shot('night', None, (26, 5.5, 62), (0, 5.5, 4), night=True)
    for k in range(len(V['storeys'])):  # (a storey as she sees it inside: everything from its ceiling up is cut away)
        shot(f'cutaway-{k}', lambda p, k=k: p['y0'] < (k + 1) * H - 0.5 and not (p['kind'] == 'slab' and p['y1'] > k * H + 0.01), (10, k * H + 26, 30), (0, k * H, -1))


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    V, parts = layout()
    mats = materials()
    write(V, parts, mats)
    if '--shots' in sys.argv:
        shots(V, parts, mats)


main()
