# Pictures of the fitted models, to look at before they go into the game:  python3 tools/hf/preview.py <out> <sheet.jpg> [only]
# Each model from the front-left (YAW=0: from its very front), lit plainly; an arrow lies on the ground where it looks (-Y).
import bpy, math, os, sys
from mathutils import Vector
args = sys.argv[1:]
OUT, SHEET, ONLY = args[0], args[1], (args[2] if len(args) > 2 else '')
TILE = int(os.environ.get('TILE', 320))
YAW = float(os.environ.get('YAW', -0.7))  # rad: 0 is the model's own front (it looks along -Y)
files = sorted(os.path.join(l, f) for l in ('low', 'fine') if os.path.isdir(os.path.join(OUT, l)) for f in os.listdir(os.path.join(OUT, l)) if f.endswith('.glb') and ONLY in l + '/' + f)
shots = []
for rel in files:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, rel))
    sc = bpy.context.scene
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    size = max(hi - lo); c = (lo + hi) / 2
    if rel.startswith('low'):
        for o in meshes:
            for p in o.data.polygons: p.use_smooth = False
    # the arrow: where it looks
    bpy.ops.mesh.primitive_cone_add(radius1=size * 0.06, depth=size * 0.25, location=(0, lo.y - size * 0.2, size * 0.03), rotation=(math.pi / 2, 0, 0))
    m = bpy.data.materials.new('red'); m.diffuse_color = (1, 0, 0, 1); bpy.context.object.data.materials.append(m)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 12; sc.cycles.device = 'CPU'
    sc.render.resolution_x = sc.render.resolution_y = TILE
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.8, 0.84, 0.9, 1)
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (0.9, 0, -0.5); sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    yaw, d = YAW, size * 2.6
    cam.location = c + Vector((math.sin(yaw) * d, -math.cos(yaw) * d, size * 0.5))
    cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
    shot = f'/tmp/pv-{rel.replace("/", "-")}.png'
    sc.render.filepath = shot
    bpy.ops.render.render(write_still=True)
    shots.append((rel, shot))
from PIL import Image, ImageDraw
cols = 8; rows = (len(shots) + cols - 1) // cols
sheet = Image.new('RGB', (cols * TILE, rows * TILE), 'white'); d = ImageDraw.Draw(sheet)
for i, (rel, shot) in enumerate(shots):
    x, y = (i % cols) * TILE, (i // cols) * TILE
    sheet.paste(Image.open(shot).convert('RGB'), (x, y)); d.text((x + 6, y + 4), rel[:-4], fill=(0, 0, 0))
sheet.save(SHEET, quality=85)
print('sheet', sheet.size, len(shots))
