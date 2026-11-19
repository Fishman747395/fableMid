# A sheet of the beasts' models (tools/blender/animals.py), to look at before they go into the game:
#   python3 tools/blender/animals-sheet.py [assets/models/animal] [tools/hf/sheets/animals.jpg]
# Each kind in a row: from its very front at rest (it must face the camera: the red arrow lies where it looks, the
# game's +z), from the side standing (Idle) and grazing (the clip `graze` halfway: its muzzle at the grass), and from
# the front-left grazing; a plain green floor at 0 (its feet must stand on it). Blender's Workbench: seconds, not minutes.
import bpy, math, os, sys
from mathutils import Vector
ARGS = [a for a in sys.argv[1:] if not a.startswith('-')]
D = ARGS[0] if ARGS else 'assets/models/animal'
SHEET = ARGS[1] if len(ARGS) > 1 else 'tools/hf/sheets/animals.jpg'
TILE = 300
shots = []
for f in sorted(os.listdir(D)):
    if not f.endswith('.glb'): continue
    for view, clip in (('front', 'idle'), ('side', 'idle'), ('side', 'graze'), ('quarter', 'graze')):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=os.path.join(D, f))
        sc = bpy.context.scene
        arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
        act = next(a for a in bpy.data.actions if a.name.startswith(clip))
        arm.animation_data_create(); arm.animation_data.action = act
        if hasattr(arm.animation_data, 'action_slot') and act.slots: arm.animation_data.action_slot = act.slots[0]
        for tr in arm.animation_data.nla_tracks: tr.mute = True
        sc.frame_set(int(act.frame_range[0] + 0.45 * (act.frame_range[1] - act.frame_range[0])))
        dg = bpy.context.evaluated_depsgraph_get()
        pts = []
        for o in bpy.data.objects:
            if o.type != 'MESH': continue
            ev = o.evaluated_get(dg); me = ev.to_mesh(); pts += [o.matrix_world @ v.co for v in me.vertices]; ev.to_mesh_clear()
        lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
        size = max(hi - lo); c = Vector((0, 0, (hi.z + lo.z) / 2))  # (each kind as big in its picture: a pug as a horse)
        bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0))
        g = bpy.data.materials.new('g'); g.diffuse_color = (0.3, 0.5, 0.25, 1); bpy.context.object.data.materials.append(g)
        bpy.ops.mesh.primitive_cone_add(radius1=size * 0.04, depth=size * 0.14, location=(0, lo.y - size * 0.25, 0.03), rotation=(math.pi / 2, 0, 0))
        m = bpy.data.materials.new('red'); m.diffuse_color = (1, 0, 0, 1); bpy.context.object.data.materials.append(m)
        sc.render.engine = 'BLENDER_WORKBENCH'
        sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'VERTEX'  # (the colours are the corners')
        sh.show_shadows = False; sc.display.render_aa = '8'
        sc.render.resolution_x = sc.render.resolution_y = TILE
        w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
        w.node_tree.nodes['Background'].inputs[0].default_value = (0.8, 0.84, 0.9, 1)
        sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (0.9, 0, -0.5); sc.collection.objects.link(sun)
        cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
        yaw = {'front': 0, 'side': math.pi / 2, 'quarter': -0.7}[view]
        d = size * 2.0
        cam.location = c + Vector((math.sin(yaw) * d, -math.cos(yaw) * d, size * 0.25))
        cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
        shot = f'/tmp/animal-sheet-{f}-{view}-{clip}.png'; sc.render.filepath = shot
        bpy.ops.render.render(write_still=True)
        shots.append((f'{f[:-4]} {view} {clip}', shot))
from PIL import Image, ImageDraw
cols = 4; rows = (len(shots) + cols - 1) // cols
sheet = Image.new('RGB', (cols * TILE, rows * TILE), 'white'); dr = ImageDraw.Draw(sheet)
for i, (name, shot) in enumerate(shots):
    x, y = i % cols * TILE, i // cols * TILE
    sheet.paste(Image.open(shot).convert('RGB'), (x, y)); dr.text((x + 4, y + 4), name, fill='black')
os.makedirs(os.path.dirname(SHEET) or '.', exist_ok=True)
sheet.save(SHEET, quality=88)
