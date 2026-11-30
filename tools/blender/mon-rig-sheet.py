# Pictures of a creature's clips, to look at before it goes into the game (tools/blender/mon-rig.py made the file):
#   python3 tools/blender/mon-rig-sheet.py <kind> [out folder: tools/headless/out/mon-rig] [look: fine]
# Writes <out>/<kind>-<look>-<clip>.jpg for each clip (its moments from the left side and from the front-left, on a
# floor at 0 with a mark every 0.5 m) and <out>/<kind>-<look>-sheet.jpg, all of them one under another. The moments
# of a clip are TIMES (parts of its length); a blow's are its rest, the deepest of its wind-up, just before its mark,
# the frame the blow lands (its mark in the file), the hold, the way back; a leap's: its marks `off` and `land` too.
# ONLY=<clip>,<clip> draws those clips; TILE=<px> a picture's side.
# What to look for: feet on the floor (not in it, not over it), no torn or stretched fur at a joint, the jaw.
import json, math, os, sys
import bpy
from mathutils import Vector
from PIL import Image, ImageDraw

ARGS = [a for a in sys.argv[1:] if not a.startswith('-')]
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
KIND = ARGS[0] if ARGS else 'wolf'
OUT = ARGS[1] if len(ARGS) > 1 else os.path.join(ROOT, 'tools/headless/out/mon-rig')
LOOK = ARGS[2] if len(ARGS) > 2 else 'fine'
SRC = os.path.join(ROOT, 'assets/models/mon', LOOK, KIND + '.glb')
TILE = int(os.environ.get('TILE', 420))
ONLY = [c for c in os.environ.get('ONLY', '').split(',') if c]
LOOPS = (0, 0.17, 0.33, 0.5, 0.67, 0.83)
TIMES = {'hit': (0, 0.1, 0.2, 0.35, 0.6, 1), 'death': (0, 0.16, 0.3, 0.44, 0.6, 1)}
# the views: where the camera stands from the creature's middle (m: x its left, -y its front)
VIEWS = (('side', (6, 0, 0)), ('front-left', (3.2, -4.6, 1.6)))


def times_of(name, M):
    """The parts of a clip that are drawn."""
    L = M['len']
    if 'off' in M:
        return (0, 0.6 * M['off'] / L, M['off'] / L, (M['off'] + M['land']) / 2 / L, M['land'] / L, (M['land'] + L) / 2 / L)
    if 'hit' in M:
        hit = M['hit']
        return (0, 0.63 * hit / L, (hit - 0.04) / L, hit / L, (hit + 0.07) / L, (hit + L) / 2 / L)
    return TIMES.get(name, LOOPS)


def scene(wide):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading
    sh.light, sh.color_type = 'STUDIO', 'TEXTURE'
    sc.render.resolution_x = sc.render.resolution_y = TILE
    sc.render.film_transparent = False
    sc.world = bpy.data.worlds.new('w')
    sc.world.color = (0.55, 0.6, 0.66)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type, cam.data.ortho_scale = 'ORTHO', wide
    # the floor, and marks on it every 0.5 m along the way it looks: a foot that stands stays by its mark
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -0.5), scale=(40, 40, 1))  # (from the side: a dark band under the feet)
    floor = bpy.context.object
    for i in range(-12, 13):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, i * 0.5, -0.004), scale=(12, 0.006, 0.01))
        m = bpy.data.materials.new('mark')
        m.diffuse_color = (0.25, 0.25, 0.25, 1)
        bpy.context.object.data.materials.append(m)
    m = bpy.data.materials.new('floor')
    m.diffuse_color = (0.62, 0.6, 0.55, 1)
    floor.data.materials.append(m)
    return sc, cam


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30  # (before the file is read: its clips' seconds become frames by it)
    bpy.ops.import_scene.gltf(filepath=SRC)
    marks = json.loads(bpy.context.scene['marks'])
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    arm.hide_render = True
    body = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))  # (the reader also makes a small ball to draw bones with)
    hi = max((body.matrix_world @ v.co).z for v in body.data.vertices)
    long = max(abs((body.matrix_world @ v.co).y) for v in body.data.vertices) * 2
    wide = max(hi * 1.2, long) * 1.3  # m: what a picture shows across
    sc, cam = scene(wide)
    if LOOK == 'low':
        sc.display.shading.color_type = 'VERTEX'
    os.makedirs(OUT, exist_ok=True)
    acts = {a.name: a for a in bpy.data.actions}
    for tr in arm.animation_data.nla_tracks:
        tr.mute = True
    sheets = []
    for name in marks:
        if name not in acts or (ONLY and name not in ONLY):
            continue
        act = acts[name]
        arm.animation_data.action = act
        if hasattr(arm.animation_data, 'action_slot') and act.slots:
            arm.animation_data.action_slot = act.slots[0]
        f0, f1 = act.frame_range
        times = times_of(name, marks[name])
        sheet = Image.new('RGB', (TILE * len(times), TILE * len(VIEWS)), 'white')
        draw = ImageDraw.Draw(sheet)
        for i, part in enumerate(times):
            f = f0 + (f1 - f0) * part
            sc.frame_set(int(f), subframe=f - int(f))
            for j, (view, off) in enumerate(VIEWS):
                c = Vector((0, -0.05 * wide / 2, hi * 0.42))
                cam.location = c + Vector(off) * (wide / 2)
                cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
                sc.render.filepath = f'/tmp/mon-rig-{name}-{i}-{j}.png'
                bpy.ops.render.render(write_still=True)
                sheet.paste(Image.open(sc.render.filepath).convert('RGB'), (i * TILE, j * TILE))
            draw.text((i * TILE + 6, 4), f'{name}  {(f - f0) / sc.render.fps:.2f} s', fill=(0, 0, 0))
        sheet.save(os.path.join(OUT, f'{KIND}-{LOOK}-{name}.jpg'), quality=88)
        sheets.append(sheet)
    if sheets and not ONLY:
        full = Image.new('RGB', (sheets[0].width, sum(s.height for s in sheets)), 'white')
        y = 0
        for s in sheets:
            full.paste(s, (0, y))
            y += s.height
        full.save(os.path.join(OUT, f'{KIND}-{LOOK}-sheet.jpg'), quality=85)
    print('sheets in', OUT, len(sheets))


if __name__ == '__main__':
    main()
