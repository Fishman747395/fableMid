# A sheet of a heroine's cuts, to look at:  python3 cut-sheet.py <file.glb> <sheet.jpg> [clip ...]
# A clip takes two rows: seen from her front-left, and from her right side; five moments each: its begin, its `top`
# (the scene's extras `cuts`; the old attack's is client/cut-curve.js CUT.top), its hit, 0.7 and its end.
# The cameras stand still (a clip that travels or sinks is seen to); a red arrow on the floor points where she looks.
import bpy, json, math, os, sys
from mathutils import Vector
from PIL import Image, ImageDraw

FILE, SHEET = sys.argv[1], sys.argv[2]
CLIPS = sys.argv[3:] or ['cut1', 'cut2', 'cut3', 'attack']
TILE = int(os.environ.get('TILE', 340))
AT, OLD_TOP = 0.55, 0.22

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=FILE)
sc = bpy.context.scene
sc.render.fps = 30
for o in list(bpy.data.objects):
    if o.name.startswith('Icosphere'):
        bpy.data.objects.remove(o)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
cuts = json.loads(sc.get('cuts', '{}'))
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light, sc.display.shading.color_type = 'STUDIO', 'TEXTURE'
sc.render.resolution_x = sc.render.resolution_y = TILE
sc.world = bpy.data.worlds.new('w')
sc.world.color = (0.62, 0.66, 0.7)
bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, -0.003))
bpy.ops.mesh.primitive_cone_add(radius1=0.06, depth=0.5, location=(0, -1.0, 0.02), rotation=(math.pi / 2, 0, 0))
red = bpy.data.materials.new('red')
red.diffuse_color = (1, 0, 0, 1)
bpy.context.object.data.materials.append(red)
sc.display.shading.color_type = 'TEXTURE'
cams = []
for name, pos in (('front-left', (3.4, -4.6, 1.5)), ('right side', (-5.8, -0.2, 1.3))):
    c = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    c.data.lens = 88
    sc.collection.objects.link(c)
    c.location = Vector(pos)
    c.rotation_euler = (Vector((0, -0.25, 1.0)) - c.location).to_track_quat('-Z', 'Y').to_euler()
    cams.append(c)
for tr in arm.animation_data.nla_tracks:
    tr.mute = True
sheet = Image.new('RGB', (5 * TILE, 2 * TILE * len(CLIPS)), 'white')
for r, clip in enumerate(CLIPS):
    act = bpy.data.actions[clip]
    arm.animation_data.action = act
    arm.animation_data.action_slot = act.slots[0]
    lo, hi = act.frame_range
    top = cuts.get(clip, {}).get('top', OLD_TOP)
    for i, (what, share) in enumerate((('begin', 0), ('top', top), ('HIT', AT), ('', 0.7), ('end', 1))):
        t = lo + (hi - lo) * share
        sc.frame_set(int(t), subframe=t - int(t))
        for j, cam in enumerate(cams):
            sc.camera = cam
            sc.render.filepath = f'/tmp/cut-sheet-{os.getpid()}.png'
            bpy.ops.render.render(write_still=True)
            im = Image.open(sc.render.filepath).convert('RGB')
            ImageDraw.Draw(im).text((6, 4), f'{clip} {share:.2f} {what}  ({cam.name})', fill=(220, 20, 20) if what == 'HIT' else (0, 0, 0))
            sheet.paste(im, (i * TILE, (2 * r + j) * TILE))
os.remove(sc.render.filepath)
sheet.save(SHEET, quality=88)
print('sheet', SHEET, sheet.size)
