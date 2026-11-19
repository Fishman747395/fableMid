# The beasts of the farms' pens and pastures as the page draws them (client/island-animals.js): one .glb a kind,
# from Quaternius' «Farm Animals Animated» pack (CC0: free to use, change and sell, nothing to credit), fitted:
#   python3 tools/blender/animals.py <the pack's folder> [out folder: assets/models/animal] [a kind]
# For each kind of shared/config/kits.js KITS.animals.kinds (cow, horse, sheep, pig, llama, pug) the pack's file whose
# name has the kind's name in it (its folders searched too; by EXT's order: the pack's .blend has every clip of a kind,
# its FBX of the small ones only Idle and Jump) is taken: its rigged body and its clips, the ones the page plays named
# as it plays them (CLIPS: `idle`, `graze`, `walk`; the others dropped), as long as KITS says (its length along the way
# it looks), its feet at 0, its middle over 0, 0, looking along +z (three.js; Blender's -Y), its pictures shrunk.
# The pack has no grazing clip: `graze` is made of its Idle with the head bent to the grass (GRAZE). Its flat colours
# (a material each) become one material with the colours on the corners: one draw call a beast, not two or three.
# Then: the kind into client/island-animals.js LOOK.have, and look at it: python3 tools/blender/animals-sheet.py (its
# front must face the camera, its feet on the floor, its muzzle at the grass when it grazes; askew: its angle in TURN).
# Units: metres, degrees. Never edit a .glb by hand: change this and run it again.
import json, math, os, re, subprocess, sys
import bpy
from mathutils import Euler, Quaternion, Vector

ARGS = [a for a in sys.argv[1:] if not a.startswith('-')]
PACK = ARGS[0] if ARGS else 'tools/free-assets/farm-animals'
OUT = ARGS[1] if len(ARGS) > 1 else 'assets/models/animal'
ONLY = ARGS[2] if len(ARGS) > 2 else ''
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
# our clip's name → the pack's clip names it may have (the first that matches, case aside)
CLIPS = {'idle': [r'^idle$', r'idle(?!.*(head|eat|graz))', r'idle'], 'graze': [r'(?<![a-z])eat', r'graz', r'head.?low'], 'walk': [r'^walk$', r'walk']}
TURN = {}  # degrees round the up axis a kind's model is turned more (if the pack's does not look along -Y)
SIDE = 512  # px: a picture's side at most
EXT = ('.blend', '.glb', '.gltf', '.fbx')  # a kind's file: the first kind of these found
# The grazing clip made of Idle (when the pack has none): the bones that bend, each to the pitch it is turned to at
# most (degrees over the level, looking forward: the neck down and forward, the head with its nose to the grass),
# from the shoulders out; the bend (a share of the way from the rest pitch to that) is grown until the muzzle (the head
# bone's tip) is `low` of its rest height over the feet, or all the way; nibble: degrees the head nods `nods` times
# over the clip, as if chewing; step: frames between two keys
GRAZE = {'bones': {'Shoulders': -10, 'Neck': -50, 'Head': -85}, 'low': 0.06, 'nibble': 7, 'nods': 8, 'step': 2}
ROUGH = 0.85  # the one material's roughness (the pack's 0.5 shines like plastic in the sun)
STEP = 2  # frames: a clip is sampled every STEP frames of the pack's 24 a second (half the keys, the file smaller)


def kinds():
    """KITS.animals.kinds as the game has them (its numbers are read, not copied here)."""
    js = "import('./shared/config/kits.js').then(m => console.log(JSON.stringify(m.KITS.animals.kinds)))"
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js], cwd=ROOT))


def find(kind):
    found = [os.path.join(top, f) for top, _, files in sorted(os.walk(PACK)) for f in sorted(files) if f.lower().endswith(EXT) and kind in f.lower()]
    found.sort(key=lambda f: EXT.index(os.path.splitext(f)[1].lower()))
    return found[0] if found else None


def curves(act):
    """An action's curves (Blender 4.4+ keeps them in a layer's strip's channel bag, one per slot)."""
    if hasattr(act, 'layers') and act.layers:
        return [fc for layer in act.layers for st in layer.strips for bag in st.channelbags for fc in bag.fcurves]
    return list(act.fcurves)


def rest(arm):
    for pb in arm.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()


def pitch(arm, name):
    """Degrees a bone points over the level, looking forward (Blender's -Y)."""
    pb = arm.pose.bones[name]
    d = arm.matrix_world @ pb.tail - arm.matrix_world @ pb.head
    return math.degrees(math.atan2(d.z, -d.y))


def bend(arm, t):
    """The rest pose with the grazing bones bent `t` of the way to their pitch; the angle each is turned round its own
    x (the pack's bones lie in the middle plane, so a turn round x changes its pitch by as much, one way or the
    other), and the muzzle's height."""
    rest(arm)
    turn = {}
    for name, want in GRAZE['bones'].items():
        if name not in arm.pose.bones:
            continue
        pb = arm.pose.bones[name]
        p0 = pitch(arm, name)
        pb.rotation_quaternion = Quaternion((1, 0, 0), math.radians(10))
        bpy.context.view_layer.update()
        way = 1 if pitch(arm, name) > p0 else -1
        turn[name] = way * math.radians(t * (want - p0))
        pb.rotation_quaternion = Quaternion((1, 0, 0), turn[name])
        bpy.context.view_layer.update()
    return turn, (arm.matrix_world @ arm.pose.bones['Head'].tail).z


def graze(arm, idle):
    """The grazing clip: Idle (its legs, its breath, its tail) with the neck and head bent down and nodding."""
    feet = min((arm.matrix_world @ b.head_local).z for b in arm.data.bones)
    top = bend(arm, 0)[1] - feet
    lo, hi = 0.0, 1.0  # (the share of the bend that puts the muzzle `low` of its height: halved to it)
    if bend(arm, 1)[1] - feet < GRAZE['low'] * top:
        for _ in range(16):
            t = (lo + hi) / 2
            if bend(arm, t)[1] - feet > GRAZE['low'] * top:
                lo = t
            else:
                hi = t
    turn, muzzle = bend(arm, hi)
    rest(arm)
    act = idle.copy()
    act.name = 'graze'
    f0, f1 = int(idle.frame_range[0]), int(idle.frame_range[1])
    have = {(fc.data_path, fc.array_index): fc for fc in curves(act)}
    for name, a in turn.items():
        path = f'pose.bones["{name}"].rotation_quaternion'
        fcs = [have.get((path, i)) for i in range(4)]
        if not all(fcs):
            raise SystemExit(f'{name}: Idle does not turn it (no {path})')
        frames = list(range(f0, f1 + 1, GRAZE['step']))
        if frames[-1] != f1:
            frames.append(f1)
        keys = []
        for f in frames:
            q = Quaternion([fc.evaluate(f) for fc in fcs])
            nod = math.copysign(math.radians(GRAZE['nibble']), a) * 0.5 * (1 - math.cos(2 * math.pi * GRAZE['nods'] * (f - f0) / (f1 - f0))) if name == 'Head' else 0
            keys.append(q @ Quaternion((1, 0, 0), a + nod))
        for i, fc in enumerate(fcs):
            fc.keyframe_points.clear()
            fc.keyframe_points.add(len(frames))
            for k, (f, q) in enumerate(zip(frames, keys)):
                fc.keyframe_points[k].co = (f, q[i])
                fc.keyframe_points[k].interpolation = 'LINEAR'
            fc.update()
    print(f'  graze: bent {hi:.2f} of the way, the muzzle {(muzzle - feet) / top:.2f} of its height;', {n: round(math.degrees(a)) for n, a in turn.items()})
    return act


def flat(meshes):
    """The pack's flat colours (one material each) onto the corners, and one material that reads them."""
    mat = bpy.data.materials.new('animal')
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    attr = nt.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Color'
    nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = ROUGH
    mat.use_backface_culling = True  # (closed bodies: their insides are never seen)
    for o in meshes:
        me = o.data
        cols = []
        for slot in o.material_slots:
            m = slot.material
            p = m and m.node_tree and next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            cols.append(tuple(p.inputs['Base Color'].default_value) if p else tuple(m.diffuse_color) if m else (0.8, 0.8, 0.8, 1))
        for old in list(me.color_attributes):
            me.color_attributes.remove(old)
        ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
        for poly in me.polygons:
            c = cols[poly.material_index] if cols else (0.8, 0.8, 0.8, 1)
            for li in poly.loop_indices:
                ca.data[li].color = c
            poly.material_index = 0
        me.color_attributes.active_color = ca
        me.materials.clear()
        me.materials.append(mat)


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
    if file.lower().endswith('.blend'):
        bpy.ops.wm.open_mainfile(filepath=file)
    elif file.lower().endswith('.fbx'):
        bpy.ops.import_scene.fbx(filepath=file, automatic_bone_orientation=True)
    else:
        bpy.ops.import_scene.gltf(filepath=file)
    arm = next((o for o in bpy.data.objects if o.type == 'ARMATURE'), None)
    if arm is None:
        raise SystemExit(f'{kind}: no rig in {file}')
    # (anything not bound to the bones goes: an importer's bone shapes, a pack's ground plane, its camera and lamps)
    for o in [o for o in bpy.data.objects if o.type != 'ARMATURE' and not (o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers))]:
        bpy.data.objects.remove(o, do_unlink=True)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    flat(meshes)
    arm.animation_data_create()
    arm.animation_data.action = None
    rest(arm)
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
    if 'graze' not in names:
        names['graze'] = graze(arm, names['idle'])
    pack = {ours: a.name for ours, a in names.items()}  # (the pack's own names, to tell)
    for a in [a for a in bpy.data.actions if a not in names.values()]:
        bpy.data.actions.remove(a)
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
    rest(arm)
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
                              export_image_format='JPEG', export_jpeg_quality=85, export_apply=False,
                              export_frame_step=STEP, export_vertex_color='MATERIAL')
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
print(done, 'kinds fitted; now: client/island-animals.js LOOK.have, python3 tools/blender/animals-sheet.py, node tools/looks-test.js')
