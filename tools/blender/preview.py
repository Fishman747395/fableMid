# Renders a model's clips at chosen moments onto one sheet, to look at a model without the game:
#   python3 tools/blender/preview.py assets/models/skel-brute.glb "idle:1,attack:25,death:32" [--yaw 35 100] [--out /tmp/prev]
#   python3 tools/blender/preview.py assets/models/hypercar.glb "still:1" --yaw 35 150 270   (a model with no clips: any name)
# (needs `pip install bpy`; Pillow for the sheet). Cycles on the CPU: it runs where there is no graphics card. A clip:frame is at
# 30 fps, as the models are made (tools/blender/kit.py); the glTF importer opens a scene at 24, which shifted every frame.
import math
import os
import sys

import bpy
from mathutils import Vector

FPS = 30
SIZE = (360, 460)  # px: one picture
SAMPLES = 24  # Cycles: enough to judge a pose, quick


def args():
    a = sys.argv[1:]
    glb, shots = a[0], a[1].split(',')
    yaws = []
    for x in a[a.index('--yaw') + 1:] if '--yaw' in a else ['35']:
        if not x.replace('.', '').replace('-', '').isdigit():
            break
        yaws.append(float(x))
    out = a[a.index('--out') + 1] if '--out' in a else os.path.join('/tmp', 'preview')
    return glb, shots, yaws, out


def zoom():
    """--zoom k h: the camera k times nearer, looking at the height h (m) — a face, a hand (default: the whole model)."""
    a = sys.argv
    return (float(a[a.index('--zoom') + 1]), float(a[a.index('--zoom') + 2])) if '--zoom' in a else (1.0, None)


def stage(glb):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = FPS
    bpy.ops.import_scene.gltf(filepath=glb)
    rig = next((o for o in sc.objects if o.type == 'ARMATURE'), None)  # (none for rigid parts: a car)
    model = [o for o in sc.objects if o.type == 'MESH']
    bpy.ops.mesh.primitive_plane_add(size=14)
    for name, energy, rot in (('sun', 3.5, (50, 0, 30)), ('fill', 1.0, (60, 0, 200))):
        lt = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN'))
        lt.data.energy = energy
        lt.rotation_euler = tuple(math.radians(r) for r in rot)
        sc.collection.objects.link(lt)
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.05, 0.06, 0.08, 1)
    sc.world = world
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = SIZE
    return sc, rig, model, cam


def extent(model):
    """How big the model is (m, the longest side) and how high its middle: the camera stands back by it."""
    pts = [o.matrix_world @ Vector(c) for o in model for c in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    return max(1.0, max(hi - lo)), (lo.z + hi.z) / 2


def main():
    glb, shots, yaws, out = args()
    sc, rig, model, cam = stage(glb)
    size, mid = extent(model)
    near, at = zoom()
    size, mid = size / near, mid if at is None else at
    files = []
    for shot in shots:
        name, fr = shot.split(':')
        act = bpy.data.actions.get(name)
        if rig and act:
            rig.animation_data.action = act
            rig.animation_data.action_slot = act.slots[0]  # (Blender 5: an action plays through a slot)
        sc.frame_set(int(fr))
        for yaw in yaws:
            a, d = math.radians(yaw), size * 1.5
            cam.location = Vector((math.sin(a) * d, -math.cos(a) * d, mid + size * 0.45))  # (before it: a model looks along -Y)
            cam.rotation_euler = (Vector((0, 0, mid)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
            sc.render.filepath = f'{out}.{name}{fr}.{int(yaw)}.png'
            bpy.ops.render.render(write_still=True)
            files.append(sc.render.filepath)
    try:
        from PIL import Image
    except ImportError:
        print('pictures:', ' '.join(files))
        return
    ims = [Image.open(f) for f in files]
    sheet = Image.new('RGB', (SIZE[0] * len(ims), SIZE[1]))
    for i, im in enumerate(ims):
        sheet.paste(im, (i * SIZE[0], 0))
    sheet.save(out + '.sheet.png')
    print('sheet:', out + '.sheet.png')


main()
