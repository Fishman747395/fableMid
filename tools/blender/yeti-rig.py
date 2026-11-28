# The yeti on bones, with clips:  python3 tools/blender/yeti-rig.py [--sheets] [low|fine]
# (the owner's word of 28 Nov: a boss must strike WITH ITS ARMS; a model in one piece can only lean)
# The skeleton, the skin's weights and the clips are Mixamo's (Adobe's free auto-rigger and library, free for games):
#   tools/blender/raw/yeti-for-mixamo.fbx was given to it (the fine model, as tools/hf/build.py fitted it), and it gave
#   tools/blender/raw/mixamo/<file>.fbx: one WITH the skin (SKIN below), the others the same skeleton's clips alone
#   (FBX Binary, 30 fps, no keyframe reduction). Which file is which clip, and how each is cut: CLIPS.
#   in:   those, and tools/blender/raw/yeti/low.glb: the low-poly model in one piece (copied there from assets/ the
#         first time, and into backups/): it is hung on the same skeleton, its weights taken from the fine one's skin
#         and tools/blender/raw/yeti/fine.glb likewise: the fine model's paint and picture are taken from it
#   out:  assets/models/mon/<look>/yeti.glb: the body skinned, standing on 0 and 2.4 m high as before, with the clips
#         under the game's names, and in its scene's extras `marks`: each clip's length and the moments the page plays
#         it by (client/monster-rig.js): hit: s, where its blow lands; off, land: s, where it leaves the floor and
#         comes down; stride: m it would go in one round of its walk
#   --sheets: pictures of every clip into tools/headless/out/night/yeti-rig/ (Workbench: a frame in a tenth of a second)
# Needs Blender's module (pip install bpy). Rerunnable: it always starts from the raw files. Never edit a .glb by hand.
# A clip is cut to the Sim's numbers, never the other way round: its blow's frame is put where the kind's blow lands
# (SIM: tools/looks-test.js holds the file to them), by playing what comes before it faster or slower.
import bpy, bmesh, json, math, os, shutil, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
RAW = os.path.join(HERE, 'raw')
OUT = os.path.join(ROOT, 'assets', 'models', 'mon')
SHEETS = os.path.join(ROOT, 'tools', 'headless', 'out', 'night', 'yeti-rig')
FPS = 30
HIGH = 2.4  # m: its kind's height (shared/config/bestiary.js SPECIES.yeti.h)
LOOKS = [a for a in sys.argv[1:] if a in ('low', 'fine')] or ['fine', 'low']
SKIN = 'idle'  # the file that carries the skin
# The Sim's numbers the clips are cut to: s. wind: SPECIES.yeti.wind; slam: RAID.slam.wind (a leader's ring);
# crash, air: config/daily.js MOVES.crash winds[0], time[0]; howl: FEATS.howl.wind
SIM = dict(wind=0.6, slam=1.3, crash=0.8, air=0.55, howl=0.8)
# The clips: the game's name → file: Mixamo's file (its clip's name there, for who makes it again);
#   from, to: the source's frames kept (none: all of it); loop: it goes round;
#   hit: the source's frame its blow lands at, put at `at` s (what comes before is played faster or slower);
#   off, land: the source's frames it leaves the floor and comes down at, put at `at` and `at` + `air` s;
#   still: its travel over the floor is taken out (the Sim moves a creature, never a clip); lift: its height in the
#   air too (the page lifts it by the Sim's arc); walk: its `stride` is measured from its feet
CLIPS = {
    'idle': dict(file='idle', loop=True),  # Mutant Breathing Idle
    'walk': dict(file='walk', loop=True, walk=True),  # Mutant Walking, in place
    'run': dict(file='run', loop=True, walk=True),  # Mutant Run, in place (not downloaded yet: until it is, the walk is played faster, client/monster-rig.js RIG.pace)
    'attack': dict(file='swipe', **{'from': 8}, hit=41, to=76, at=SIM['wind'], still=True),  # Mutant Swiping: one arm from over its head, down across her
    'attack2': dict(file='punch', hit=11, at=SIM['wind'], still=True),  # Mutant Punch: quick and straight
    'slam': dict(file='slam', **{'from': 6}, hit=52, to=68, at=SIM['slam'], still=True),  # Zombie Attack: both arms over its head, then down
    'crash': dict(file='crash', off=20, land=52, to=100, at=SIM['crash'], air=SIM['air'], still=True, lift=True),  # Mutant Jump Attack
    'roar': dict(file='roar', hit=46, to=120, at=SIM['howl'], still=True),  # Mutant Roaring
    'hit': dict(file='hit', **{'from': 9}, to=31, still=True),  # Zombie Reaction Hit: the flinch alone
    'death': dict(file='death', **{'from': 38}, to=104),  # Mutant Dying: onto its back (its clutching at its chest before is cut: a corpse lies 2.5 s)
}
NAME = lambda n: n.split(':')[-1]  # (Mixamo's bones are `mixamorig:Hips`)
HANDS, FEET = ('LeftHand', 'RightHand'), ('LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase')


def fcurves(act):
    """An action's curves (Blender 4.4 on keeps them in layers)."""
    if not getattr(act, 'layers', None):
        return list(act.fcurves)
    return [fc for layer in act.layers for strip in layer.strips for bag in strip.channelbags for fc in bag.fcurves]


def fbx(file):
    """One of Mixamo's files: its skeleton (and mesh, if it has one) in metres, standing as the game's models stand."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=os.path.join(RAW, 'mixamo', file + '.fbx'), automatic_bone_orientation=False)
    new = [o for o in bpy.data.objects if o not in before]
    rig = [o for o in new if o.type == 'ARMATURE'][0]
    mesh = [o for o in new if o.type == 'MESH']
    k = rig.scale[0]  # (it comes in centimetres, made small by its size: 0.01)
    bpy.ops.object.select_all(action='DESELECT')
    for o in new:
        o.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    act = rig.animation_data.action
    for fc in fcurves(act):  # (a bone's shift is in its own measure: centimetres still)
        if fc.data_path.endswith('location'):
            for p in fc.keyframe_points:
                p.co.y *= k
                p.handle_left.y *= k
                p.handle_right.y *= k
    for b in rig.data.bones:
        b.name = NAME(b.name)
    for fc in fcurves(act):
        fc.data_path = fc.data_path.replace('mixamorig:', '')
    return rig, (mesh[0] if mesh else None), act


def weld(ob, smooth):
    """The file's points are split wherever its picture is cut: one skin again (colours and the picture's place stay in the corners)."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bm.to_mesh(ob.data)
    bm.free()
    for p in ob.data.polygons:
        p.use_smooth = smooth


def plain(look):
    """The model in one piece, as it was before it had bones: kept in raw/yeti/ from the first run."""
    src, was = os.path.join(RAW, 'yeti', look + '.glb'), os.path.join(OUT, look, 'yeti.glb')
    if not os.path.exists(src):
        data = open(was, 'rb').read()
        assert b'"skins"' not in data[:20 + int.from_bytes(data[12:16], 'little')], f'{was} has bones already and {src} is missing: fit the plain model again (tools/hf/build.py)'
        os.makedirs(os.path.dirname(src), exist_ok=True)
        shutil.copy(was, src)
        os.makedirs(os.path.join(ROOT, 'backups', 'yeti-rig'), exist_ok=True)
        shutil.copy(was, os.path.join(ROOT, 'backups', 'yeti-rig', f'yeti-plain-{look}.glb'))
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=src)
    return [o for o in bpy.data.objects if o not in before and o.type == 'MESH'][0]


def fit(rig, fine):
    """Mixamo's body is put where the game's stood: its feet on 0, over its own middle, as high as its kind (at rest)."""
    V = [v.co for v in fine.data.vertices]
    lo, hi = min(v.z for v in V), max(v.z for v in V)
    cx, cy = (min(v.x for v in V) + max(v.x for v in V)) / 2, (min(v.y for v in V) + max(v.y for v in V)) / 2
    k = HIGH / (hi - lo)
    assert abs(k - 1) < 0.05 and abs(lo) < 0.05 and abs(cx) < 0.05 and abs(cy) < 0.05, f'Mixamo moved the body: ×{k:.3f}, feet at {lo:.3f}, middle {cx:.3f}, {cy:.3f}'
    return k, lo


def hang(low, fine, rig):
    """The low-poly body on the fine one's skeleton: each point takes the weights of the fine skin nearest it."""
    for g in fine.vertex_groups:
        low.vertex_groups.new(name=g.name)
    mod = low.modifiers.new('weights', 'DATA_TRANSFER')
    mod.object, mod.use_vert_data, mod.data_types_verts, mod.vert_mapping = fine, True, {'VGROUP_WEIGHTS'}, 'POLYINTERP_NEAREST'
    mod.layers_vgroup_select_src, mod.layers_vgroup_select_dst = 'ALL', 'NAME'
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.modifier_apply(modifier=mod.name)
    low.parent = rig
    low.modifiers.new('rig', 'ARMATURE').object = rig


def four(ob):
    """Four bones a point at most (the page's shader reads four), their weights summing to one."""
    for v in ob.data.vertices:
        ws = sorted(((g.group, g.weight) for g in v.groups), key=lambda gw: -gw[1])
        keep, s = ws[:4], sum(w for _, w in ws[:4]) or 1
        for g, _ in ws[4:]:
            ob.vertex_groups[g].remove([v.index])
        for g, w in keep:
            ob.vertex_groups[g].add([v.index], w / s, 'REPLACE')


def sample(rig, act, bones):
    """Where the heads of some bones are, frame by frame, in the rig's space: {frame: {bone: Vector}}."""
    rig.animation_data.action = act
    a, b = (int(round(v)) for v in act.frame_range)
    out = {}
    for f in range(a, b + 1):
        bpy.context.scene.frame_set(f)
        out[f] = {n: rig.pose.bones[n].head.copy() for n in bones}
    return out


def cut(rig, name, src):
    """A clip of the game from one of Mixamo's: cut, its travel taken out, its marks put where the Sim's numbers say. Returns its action and marks."""
    C = CLIPS[name]
    hips = rig.pose.bones['Hips']
    P = sample(rig, src, ('Hips',) + HANDS + FEET)
    f0, f1 = C.get('from', min(P)), C.get('to', max(P))
    frames = list(range(f0, f1 + 1))
    floor = min(rig.data.bones[n].head_local.z for n in FEET[2:])  # (its toes at rest)
    # the source's frames → the clip's seconds: what comes before a mark is played faster or slower
    marks, warp = {}, [(f0, 0.0)]
    if C.get('hit') is not None:
        warp.append((C['hit'], C['at']))
        marks['hit'] = C['at']
    if C.get('off') is not None:
        warp += [(C['off'], C['at']), (C['land'], C['at'] + C['air'])]
        marks['off'], marks['land'] = C['at'], round(round((C['at'] + C['air']) * FPS) / FPS, 4)
    warp.append((f1, warp[-1][1] + (f1 - warp[-1][0]) / FPS))
    length = round(warp[-1][1] * FPS)

    def src_frame(t):  # (the source's frame shown at a second of the clip)
        for (fa, ta), (fb, tb) in zip(warp, warp[1:]):
            if t <= tb + 1e-9:
                return fa + (fb - fa) * ((t - ta) / (tb - ta) if tb > ta else 1)
        return f1

    # every bone's turn, and the hips' place, read from the source frame by frame and written anew
    rig.animation_data.action = src
    keys = []
    for i in range(length + 1):
        sf = src_frame(i / FPS)
        bpy.context.scene.frame_set(int(math.floor(sf)), subframe=sf - math.floor(sf))
        keys.append(({pb.name: pb.rotation_quaternion.copy() if pb.rotation_mode == 'QUATERNION' else pb.rotation_euler.to_quaternion() for pb in rig.pose.bones},
                     hips.head.copy(), min(rig.pose.bones[n].head.z for n in FEET)))
    act = bpy.data.actions.new(name)
    rig.animation_data.action = act
    rest = rig.data.bones['Hips'].matrix_local
    drift = [k[1].copy() for k in keys]
    if C.get('still'):
        # its travel: the hips' way over the floor, smoothed over a third of a second (a lean or a sway is not travel)
        n = len(drift)
        for i in range(n):
            w = [drift[j] for j in range(max(0, i - 5), min(n, i + 6))]
            keys[i] = (keys[i][0], Vector((keys[i][1].x - sum(v.x for v in w) / len(w) + drift[0].x, keys[i][1].y - sum(v.y for v in w) / len(w) + drift[0].y, keys[i][1].z)), keys[i][2])
    last = {}
    for i, (rots, at, low) in enumerate(keys):
        if C.get('lift'):
            at = Vector((at.x, at.y, at.z - max(0, low - floor - 0.12)))  # (in the air its feet stay by the floor: the page lifts it)
        for pb in rig.pose.bones:
            q = rots[pb.name]
            if pb.name in last and last[pb.name].dot(q) < 0:
                q.negate()
            last[pb.name] = q
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = q
            pb.keyframe_insert('rotation_quaternion', frame=i)
        hips.location = rest.inverted() @ at  # (its parent is the rig itself: its shift from where it rests, in its own axes)
        hips.keyframe_insert('location', frame=i)
    for fc in fcurves(act):
        for k in fc.keyframe_points:
            k.interpolation = 'LINEAR'
    marks = {'len': round(length / FPS, 4), **marks}
    if C.get('loop'):
        marks['loop'] = 1
    if C.get('walk'):
        # a foot on the floor goes back under the body at the speed the body would go: the way of one round
        v = []
        for n in FEET[:2]:
            low = min(P[f][n].z for f in frames)
            for a, b in zip(frames, frames[1:]):
                if P[a][n].z < low + 0.05 and P[b][n].z < low + 0.05 and P[b][n].y > P[a][n].y:
                    v.append(P[b][n].y - P[a][n].y)
        v.sort()
        assert v, f'{name}: no foot of it is ever on the floor'
        marks['stride'] = round(v[len(v) // 2] * (f1 - f0), 3)
    # what a blow is found by: where the hands are lowest, furthest forward, fastest (said when the clip is made)
    tell = []
    for h in HANDS:
        sp = max(frames[1:], key=lambda f: (P[f][h] - P[f - 1][h]).length)
        tell.append(f'{h}: fastest f{sp}, furthest forward f{min(frames, key=lambda f: P[f][h].y - P[f]["Hips"].y)}, lowest f{min(frames, key=lambda f: P[f][h].z)}')
    air = [f for f in frames if min(P[f][n].z for n in FEET) > floor + 0.2]
    print(f'  {name}: {C["file"]}.fbx f{f0}..{f1} → {length} frames; ' + '; '.join(tell) + (f'; in the air f{air[0]}..f{air[-1]}' if air else '') + f'; hips travel {(P[f1]["Hips"] - P[f0]["Hips"]).length:.2f} m')
    rig.animation_data.action = None
    return act, marks


def write(look, marks):
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc['marks'] = json.dumps(marks)
    path = os.path.join(OUT, look, 'yeti.glb')
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_skins=True,
                              export_extras=True, export_force_sampling=True, export_frame_step=1, export_optimize_animation_size=True, export_anim_single_armature=True,
                              export_vertex_color='ACTIVE' if look == 'low' else 'NONE', export_all_vertex_colors=False, export_def_bones=False,
                              export_normals=look == 'fine', export_tangents=False, export_cameras=False, export_lights=False, export_all_influences=False)
    return path


def sheets(look, rig, acts, marks):
    from PIL import Image, ImageDraw
    os.makedirs(SHEETS, exist_ok=True)
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light, sc.display.shading.color_type = 'STUDIO', 'TEXTURE' if look == 'fine' else 'VERTEX'
    sc.render.resolution_x, sc.render.resolution_y = 300, 330
    sc.world = bpy.data.worlds.new('w')
    sc.world.color = (0.62, 0.66, 0.7)
    extra = []
    for pos in ((4.4, -7.8, 2.3), (-9, -0.6, 1.7)):
        co = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
        co.data.lens = 82
        sc.collection.objects.link(co)
        co.location = pos
        co.rotation_euler = (Vector((0, -0.4, 1.25)) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
        extra.append(co)
    bpy.ops.mesh.primitive_plane_add(size=11, location=(0, 0, -0.005))
    extra.append(bpy.context.view_layer.objects.active)
    for tr in rig.animation_data.nla_tracks:
        tr.mute = True
    for name, act in acts.items():
        n, M = int(os.environ.get("N", 8)), marks[name]
        last = round(M['len'] * FPS)
        frames = [round(i * last / (n - 1)) for i in range(n)]
        hot = {round(M[k] * FPS): k for k in ('hit', 'off', 'land') if k in M}
        for f in hot:  # (the frames the game hangs a blow on are always shown)
            frames[min((i for i in range(n) if frames[i] not in hot or frames[i] == f), key=lambda i: abs(frames[i] - f))] = f
        sheet = Image.new('RGB', (300 * n, 330 * 2), 'white')
        rig.animation_data.action = act
        for i, f in enumerate(frames):
            sc.frame_set(f)
            for j, co in enumerate(extra[:2]):
                sc.camera = co
                sc.render.filepath = os.path.join(SHEETS, '_f.png')
                bpy.ops.render.render(write_still=True)
                im = Image.open(sc.render.filepath).convert('RGB')
                ImageDraw.Draw(im).text((6, 4), f'{name} f{f} {f / FPS:.2f}s {hot.get(f, "").upper()}', fill=(230, 30, 30) if f in hot else (0, 0, 0))
                sheet.paste(im, (300 * i, 330 * j))
        sheet.save(os.path.join(SHEETS, f'clip-{look}-{name}.jpg'), quality=88)
    rig.animation_data.action = None
    os.remove(os.path.join(SHEETS, '_f.png'))
    for tr in rig.animation_data.nla_tracks:
        tr.mute = False
    for o in extra:
        bpy.data.objects.remove(o)


def main():
    have = {n: C for n, C in CLIPS.items() if os.path.exists(os.path.join(RAW, 'mixamo', C['file'] + '.fbx'))}
    assert SKIN in [C['file'] for C in have.values()], f'no tools/blender/raw/mixamo/{SKIN}.fbx: the file with the skin'
    for n in CLIPS:
        if n not in have:
            print(f'  (no {CLIPS[n]["file"]}.fbx: the clip {n} is not made)')
    for look in LOOKS:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        rig, fine, first = fbx(SKIN)
        rig.name = rig.data.name = 'rig'
        srcs = {SKIN: first}
        for C in have.values():
            if C['file'] not in srcs:
                other, _, srcs[C['file']] = fbx(C['file'])
                bpy.data.objects.remove(other)
        rig.animation_data.action = None
        for pb in rig.pose.bones:
            pb.location, pb.rotation_quaternion, pb.rotation_euler = (0, 0, 0), (1, 0, 0, 0), (0, 0, 0)
        bpy.context.view_layer.update()
        weld(fine, True)
        fit(rig, fine)
        body = fine
        if look == 'fine':
            # (its paint is the plain model's own, picture and all: the one that went through Mixamo came back unpacked, six times the size)
            was = plain('fine')
            fine.data.materials[0] = was.data.materials[0]
            bpy.data.objects.remove(was)
        if look == 'low':
            body = plain('low')
            weld(body, False)
            hang(body, fine, rig)
            bpy.data.objects.remove(fine)
        four(body)
        body.name = body.data.name = 'yeti'
        acts, marks = {}, {}
        for name in have:
            acts[name], marks[name] = cut(rig, name, srcs[have[name]['file']])
        for name, act in acts.items():
            tr = rig.animation_data.nla_tracks.new()
            tr.name = name
            tr.strips.new(name, 0, act).name = name
        for a in srcs.values():
            bpy.data.actions.remove(a)
        if '--sheets' in sys.argv:
            sheets(look, rig, acts, marks)
        path = write(look, marks)
        print(f'{look}: {len(body.data.vertices)} points on {len(rig.data.bones)} bones, {len(acts)} clips, {os.path.getsize(path) / 1024:.0f} KB → {os.path.relpath(path, ROOT)}')
        print('  marks', json.dumps(marks))


main()
