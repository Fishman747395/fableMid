# A creature's model as it stands, on a ruled grid, to read its joints' places off it (the kind's line of
# mon_rig_kinds.py KINDS):  python3 tools/blender/mon-rig-look.py <kind> [out folder] [look: fine]
# Writes <out>/<kind>-<look>-grid.jpg (VIEW=side,top,front: which views, one under another): from its left side (y across: its front, -y, to the left; z up), from above
# (y across, x down: its left side at the foot), `under`: from below (y across, x up: the feet, which the body hides
# from above) and from its front (x across: its left to the right; z up). A line every
# 0.1 m, a thicker numbered one every 0.5 m. JOINTS=1 draws the kind's joints and bones over it (…-grid-joints.jpg).
import os, sys
import bpy
from mathutils import Vector
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ARGS = [a for a in sys.argv[1:] if not a.startswith('-')]
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
KIND = ARGS[0]
OUT = ARGS[1] if len(ARGS) > 1 else os.path.join(ROOT, 'tools/headless/out/mon-rig')
LOOK = ARGS[2] if len(ARGS) > 2 else 'fine'
PX = int(os.environ.get('PX', 1100))

bpy.ops.wm.read_factory_settings(use_empty=True)
RAW = os.path.join(HERE, 'raw', KIND)
at = lambda look: os.path.join(RAW, look + '.glb') if os.path.exists(os.path.join(RAW, look + '.glb')) else os.path.join(ROOT, 'assets/models/mon', look, KIND + '.glb')
bpy.ops.import_scene.gltf(filepath=at(LOOK))
for o in bpy.data.objects:
    if o.type == 'ARMATURE':
        o.hide_render = True
pts = [o.matrix_world @ v.co for o in bpy.data.objects if o.type == 'MESH' for v in o.data.vertices]
lo = Vector([min(p[i] for p in pts) for i in range(3)])
hi = Vector([max(p[i] for p in pts) for i in range(3)])
c = (lo + hi) / 2
wide = max(hi - lo) * 1.12
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light, sc.display.shading.color_type = 'STUDIO', ('TEXTURE' if LOOK == 'fine' else 'VERTEX')
sc.render.resolution_x = sc.render.resolution_y = PX
sc.world = bpy.data.worlds.new('w')
sc.world.color = (0.75, 0.78, 0.82)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
sc.collection.objects.link(cam)
sc.camera = cam
cam.data.type, cam.data.ortho_scale = 'ORTHO', wide
# view: (camera's place from the middle, the world's axis across the picture (+ to the right), the axis up)
VIEWS = [('side', Vector((20, 0, 0)), (1.5707963, 0, 1.5707963), (1, 1), (2, 1)), ('top', Vector((0, 0, 20)), (0, 0, 1.5707963), (1, 1), (0, -1)),
         ('front', Vector((0, -20, 0)), (1.5707963, 0, 0), (0, 1), (2, 1)), ('under', Vector((0, 0, -20)), (3.14159265, 0, 1.5707963), (1, 1), (0, 1))]
joints = None
if os.environ.get('JOINTS'):
    from mon_rig_kinds import BONES, load, use
    K = load(KIND, LOOK, at('fine'), at('low'))
    use(K)
    joints, bones = K['joints'], BONES
shots = []
for name, off, turn, (ax, sx), (ay, sy) in VIEWS:
    cam.location, cam.rotation_euler = c + off, turn
    sc.render.filepath = f'/tmp/mon-look-{name}.png'
    bpy.ops.render.render(write_still=True)
    im = Image.open(sc.render.filepath).convert('RGB')
    d = ImageDraw.Draw(im)
    s = PX / wide
    px = lambda v: (PX / 2 + sx * (v[ax] - c[ax]) * s, PX / 2 - sy * (v[ay] - c[ay]) * s)
    for i in range(-80, 81):
        v = i / 10
        big = i % 5 == 0
        col = (40, 40, 200) if big else (150, 150, 190)
        p = px({ax: v, ay: c[ay]})[0]
        if 0 <= p < PX:
            d.line([(p, 0), (p, PX)], fill=col, width=2 if big else 1)
            if big:
                for j in range(-16, 17):  # (its number at every thick line it crosses: the picture is cut to the model)
                    d.text((p + 3, px({ax: v, ay: j / 2})[1] + 2), f'{"xyz"[ax]}{v:g}', fill=(200, 0, 0))
        q = px({ax: c[ax], ay: v})[1]
        if 0 <= q < PX:
            d.line([(0, q), (PX, q)], fill=col, width=2 if big else 1)
            if big:
                for j in range(-16, 17):
                    d.text((px({ax: j / 2 + 0.25, ay: v})[0] + 3, q + 2), f'{"xyz"[ay]}{v:g}', fill=(200, 0, 0))
    if joints:
        for b in bones:
            d.line([px(joints[b[0]]), px(joints[b[2]])], fill=(255, 230, 0), width=3)
        for n, j in joints.items():
            x, y = px(j)
            d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=(255, 0, 0))
    d.text((PX - 80, PX - 16), name, fill=(0, 0, 0))
    box = [px({ax: lo[ax], ay: lo[ay]}), px({ax: hi[ax], ay: hi[ay]})]
    m = 0.06 * PX
    shots.append(im.crop((0, max(0, min(box[0][1], box[1][1]) - m), PX, min(PX, max(box[0][1], box[1][1]) + m))))
os.makedirs(OUT, exist_ok=True)
VIEW = os.environ.get('VIEW', 'side,top').split(',')
shots = [s for s, v in zip(shots, VIEWS) if v[0] in VIEW]
sheet = Image.new('RGB', (PX, sum(s.height for s in shots)))
y = 0
for s in shots:
    sheet.paste(s, (0, y))
    y += s.height
sheet.save(os.path.join(OUT, f'{KIND}-{LOOK}-grid{"-joints" if joints else ""}.jpg'), quality=88)
print('the grid in', OUT, [round(v, 3) for v in lo], [round(v, 3) for v in hi])
