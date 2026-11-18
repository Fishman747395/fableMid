# The beasts of the farms' pens and pastures as the page draws them (client/island-animals.js): one .glb a kind,
# from Quaternius' «Farm Animals Animated» pack (CC0: free to use, change and sell, nothing to credit), fitted:
#   python3 tools/blender/animals.py <the pack's folder> [out folder: assets/models/animal] [a kind]
# For each kind of shared/config/kits.js KITS.animals.kinds (cow, horse, sheep, pig, llama, pug) the pack's file whose
# name has the kind's name in it (FBX, glTF or GLB; the first found, its folders searched too) is taken: its rigged
# body and its clips, the ones the page plays named as it plays them (CLIPS: `idle`, `graze`, `walk`; the others
# dropped), as long as KITS says (its length along the way it looks), its feet at 0, its middle over 0, 0, looking
# along +z (three.js; Blender's -Y), its pictures shrunk. Then: the kind into client/island-animals.js LOOK.have, and
# look at it (python3 tools/hf/preview.py with YAW=0: its front must face the camera; askew: its angle in TURN).
# Units: metres, degrees. Never edit a .glb by hand: change this and run it again.
import json, os, re, subprocess, sys
import bpy
from mathutils import Euler, Vector

ARGS = [a for a in sys.argv[1:] if not a.startswith('-')]
PACK = ARGS[0] if ARGS else 'tools/free-assets/farm-animals'
OUT = ARGS[1] if len(ARGS) > 1 else 'assets/models/animal'
ONLY = ARGS[2] if len(ARGS) > 2 else ''
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
# our clip's name → the pack's clip names it may have (the first that matches, case aside)
CLIPS = {'idle': [r'^idle$', r'idle(?!.*(head|eat|graz))', r'idle'], 'graze': [r'eat', r'graz', r'head.?low'], 'walk': [r'^walk$', r'walk']}
TURN = {}  # degrees round the up axis a kind's model is turned more (if the pack's does not look along -Y)
SIDE = 512  # px: a picture's side at most
EXT = ('.glb', '.gltf', '.fbx')


def kinds():
    """KITS.animals.kinds as the game has them (its numbers are read, not copied here)."""
    js = "import('./shared/config/kits.js').then(m => console.log(JSON.stringify(m.KITS.animals.kinds)))"
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js], cwd=ROOT))


def find(kind):
    for top, _, files in sorted(os.walk(PACK)):
        for f in sorted(files):
            if f.lower().endswith(EXT) and kind in f.lower():
                return os.path.join(top, f)
    return None


def bounds(meshes):
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        pts += [o.matrix_world @ v.co for v in me.vertices]
        ev.to_mesh_clear()
    return Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)])


def fit(kind, K, file):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if file.lower().endswith('.fbx'):
        bpy.ops.import_scene.fbx(filepath=file, automatic_bone_orientation=True)
    else:
        bpy.ops.import_scene.gltf(filepath=file)
    arm = next((o for o in bpy.data.objects if o.type == 'ARMATURE'), None)
    if arm is None:
        raise SystemExit(f'{kind}: no rig in {file}')
    # (anything not bound to the bones goes: an importer's bone shapes, a pack's ground plane)
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and not any(m.type == 'ARMATURE' for m in o.modifiers)]:
        bpy.data.objects.remove(o, do_unlink=True)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    # the clips: ours named, the others gone
    names = {}
    for ours, tries in CLIPS.items():
        for rx in tries:
            act = next((a for a in bpy.data.actions if a not in names.values() and re.search(rx, a.name.split('|')[-1], re.I)), None)
            if act:
                names[ours] = act
                break
    if 'idle' not in names:
        raise SystemExit(f'{kind}: no idle clip among {[a.name for a in bpy.data.actions]}')
    pack = {ours: a.name for ours, a in names.items()}  # (the pack's own names, to tell)
    for a in [a for a in bpy.data.actions if a not in names.values()]:
        bpy.data.actions.remove(a)
    arm.animation_data_create()
    arm.animation_data.action = None
    for tr in list(arm.animation_data.nla_tracks):
        arm.animation_data.nla_tracks.remove(tr)
    for ours, act in names.items():
        act.name = ours
        act.use_fake_user = True
        tr = arm.animation_data.nla_tracks.new()
        tr.name = ours
        tr.strips.new(ours, int(act.frame_range[0]), act)
    # in its rest pose: turned to look along -Y (the game's +z), as long as KITS says, its feet at 0, its middle over 0, 0
    for tr in arm.animation_data.nla_tracks:
        tr.mute = True
    if TURN.get(kind):
        arm.rotation_euler.rotate(Euler((0, 0, TURN[kind] * 3.141592653589793 / 180)))
    bpy.context.view_layer.update()
    lo, hi = bounds(meshes)
    k = K['size'] / max(hi.y - lo.y, 1e-6)
    arm.scale = arm.scale * k
    bpy.context.view_layer.update()
    lo, hi = bounds(meshes)
    arm.location -= Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    bpy.context.view_layer.update()
    lo, hi = bounds(meshes)
    for tr in arm.animation_data.nla_tracks:
        tr.mute = False
    for img in bpy.data.images:
        if img.size[0] > SIDE:
            img.scale(SIDE, max(1, round(img.size[1] * SIDE / img.size[0])))
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, kind + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_animations=True, export_nla_strips=True,
                              export_image_format='JPEG', export_jpeg_quality=85, export_apply=False)
    size = hi - lo
    print(f'{kind}: {os.path.basename(file)} → {path}: {size.y:.2f} m long, {size.x:.2f} wide, {size.z:.2f} high; clips', pack, os.path.getsize(path), 'bytes')


done = 0
for kind, K in kinds().items():
    if ONLY and kind != ONLY:
        continue
    file = find(kind)
    if not file:
        print(f'{kind}: no file of it in {PACK}')
        continue
    fit(kind, K, file)
    done += 1
print(done, 'kinds fitted; now add them to client/island-animals.js LOOK.have')
