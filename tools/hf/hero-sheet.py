# Pictures of the heroes' models, to look at before they go into the game:  python3 tools/hf/hero-sheet.py [out] [sheet.jpg] [only]
#   out:   assets/models/hero: the models tools/hf/heroes.py made
#   sheet: where the sheet is written (tools/hf/sheets/heroes.jpg)
#   only:  a class: only it is drawn
# A class's detailed model (out/fine/<class>.glb: heroes.py LOOKS) is drawn in the row under its low-poly one.
# A row a class: at rest from the front, the side and the back (an arrow lies where she looks: -Y, the game's +z),
# then a moment of each clip the page plays, seen from her front-left. Needs Blender's module (pip install bpy) and PIL.
import bpy, math, os, sys
from mathutils import Vector

args = sys.argv[1:]
OUT = args[0] if len(args) > 0 else 'assets/models/hero'
SHEET = args[1] if len(args) > 1 else 'tools/hf/sheets/heroes.jpg'
ONLY = args[2] if len(args) > 2 else ''
TILE = int(os.environ.get('TILE', 300))  # px: the side of one picture
# the moments drawn: a clip and how far into it, as a share
MOMENTS = [('idle', 0), ('idle', 0.5), ('idle2', 0.25), ('idle2', 0.5), ('idle3', 0.25), ('idle3', 0.6), ('walk', 0.08), ('walk', 0.17), ('run', 0.25), ('jump', 0.5), ('attack', 0), ('attack', 0.3), ('attack', 0.55), ('attack', 0.8), ('attack', 1)]
REST = [0, math.pi / 2, math.pi]  # rad round her: the front, her left side, the back
YAW = 0.7  # rad: a moment is seen from here


def row(file):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=file)
    sc = bpy.context.scene
    sc.render.fps = 30
    for o in list(bpy.data.objects):
        if o.name.startswith('Icosphere'):  # (the importer's shape for a bone)
            bpy.data.objects.remove(o)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')

    def bounds():
        dg = bpy.context.evaluated_depsgraph_get()
        pts = []
        for o in meshes:
            e = o.evaluated_get(dg)
            me = e.to_mesh()
            pts += [e.matrix_world @ v.co for v in me.vertices]
            e.to_mesh_clear()
        return Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)])

    def still():
        arm.animation_data.action = None
        for pb in arm.pose.bones:
            pb.matrix_basis.identity()
        bpy.context.view_layer.update()

    still()
    lo, hi = bounds()
    high = hi.z - lo.z
    bpy.ops.mesh.primitive_cone_add(radius1=0.07, depth=0.3, location=(0, -0.75, 0.03), rotation=(math.pi / 2, 0, 0))
    red = bpy.data.materials.new('red')
    red.diffuse_color = (1, 0, 0, 1)
    bpy.context.object.data.materials.append(red)
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 8
    sc.cycles.device = 'CPU'
    sc.render.resolution_x = sc.render.resolution_y = TILE
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.75, 0.8, 0.88, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 1.2
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 2.5
    sun.rotation_euler = (0.9, 0, -0.5)
    sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    shots = []

    def shoot(name, yaw):
        lo, hi = bounds()
        c = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, high * 0.5))
        d = max(high, hi.x - lo.x, hi.y - lo.y) * 1.55
        cam.location = c + Vector((math.sin(yaw) * d, -math.cos(yaw) * d, high * 0.12))
        cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
        shot = f'/tmp/hero-{os.getpid()}-{os.path.relpath(file, OUT).replace(os.sep, "-")}-{len(shots)}.png'
        sc.render.filepath = shot
        bpy.ops.render.render(write_still=True)
        shots.append((name, shot))

    for yaw in REST:
        shoot('', yaw)
    for clip, share in MOMENTS:
        act = bpy.data.actions.get(clip)
        if not act:
            continue
        arm.animation_data.action = act
        arm.animation_data.action_slot = act.slots[0]
        lo_f, hi_f = act.frame_range
        t = lo_f + (hi_f - lo_f) * share
        sc.frame_set(int(t), subframe=t - int(t))
        shoot(f'{clip} {round(share * 100)}%', YAW)
    return shots, high, [a.name for a in bpy.data.actions]


files = sorted(f for f in os.listdir(OUT) if f.endswith('.glb') and ONLY in f)
rows = []
for f in files:
    for look in ['', 'fine']:
        if not os.path.exists(os.path.join(OUT, look, f)):
            continue
        shots, high, clips = row(os.path.join(OUT, look, f))
        rows.append(((look + ' ' + f[:-4]).strip(), shots))
        print(f'  drawn  {rows[-1][0]}: {high:.2f} m at rest, clips {", ".join(sorted(clips))}')
from PIL import Image, ImageDraw
cols = max(len(shots) for _, shots in rows)
sheet = Image.new('RGB', (cols * TILE, len(rows) * TILE), 'white')
d = ImageDraw.Draw(sheet)
for r, (cls, shots) in enumerate(rows):
    for i, (name, shot) in enumerate(shots):
        sheet.paste(Image.open(shot).convert('RGB'), (i * TILE, r * TILE))
        d.text((i * TILE + 6, r * TILE + 4), name or cls, fill=(0, 0, 0))
os.makedirs(os.path.dirname(SHEET) or '.', exist_ok=True)
sheet.save(SHEET, quality=85)
print('sheet', sheet.size, len(rows), 'classes')
