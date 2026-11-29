# A creature on Mixamo's bones, with clips:  python3 tools/blender/mixamo-rig.py <kind> [--sheets] [low|fine]
# The skeleton, the skin's weights and the clips are Mixamo's (Adobe's free auto-rigger and library, free for games;
# it rigs humanoids only: a body on four legs or a tail needs bones of its own, TODO.md):
#   tools/blender/raw/<kind>-for-mixamo.fbx was given to it (the fine model, as tools/hf/build.py fitted it), and it gave
#   tools/blender/raw/mixamo/<kind>/<file>.fbx: one WITH the skin (KINDS[kind].skin), the others the same skeleton's
#   clips alone (FBX Binary, 30 fps, no keyframe reduction). Which file is which clip, and how each is cut: KINDS.
#   in:   those, and tools/blender/raw/<kind>/low.glb: the low-poly model in one piece (copied there from assets/ the
#         first time, and into backups/): it is hung on the same skeleton, its weights taken from the fine one's skin
#         and tools/blender/raw/<kind>/fine.glb likewise: the fine model's paint and picture are taken from it
#   out:  assets/models/mon/<look>/<kind>.glb: the body skinned, standing on 0 and as high as its kind as before, with
#         the clips under the game's names, and in its scene's extras `marks`: each clip's length and the moments the
#         page plays it by (client/monster-rig.js): hit: s, where its blow lands; off, land: s, where it leaves the
#         floor and comes down; stride: m it would go in one round of its walk
#   --sheets: pictures of every clip into tools/headless/out/night/rig/<kind>/ (Workbench: a frame in a tenth of a second)
#   --for-mixamo: writes tools/blender/raw/<kind>-for-mixamo.fbx from its plain fine model, the file to give Mixamo:
#         welded into one skin, its weapon cut off (Mixamo's auto-rigger fails on a blade hung by the leg)
# Needs Blender's module (pip install bpy). Rerunnable: it always starts from the raw files. Never edit a .glb by hand.
# A clip is cut to the Sim's numbers, never the other way round: its blow's frame is put where the kind's blow lands
# (tools/looks-test.js holds the file to them), by playing what comes before it faster or slower.
import bpy, bmesh, json, math, os, shutil, sys
from mathutils import Vector, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
RAW = os.path.join(HERE, 'raw')
OUT = os.path.join(ROOT, 'assets', 'models', 'mon')
FPS = 30
ARGS = [a for a in sys.argv[1:] if not a.startswith('-')]
LOOKS = [a for a in ARGS if a in ('low', 'fine')] or ['fine', 'low']
# The kinds, each: high: m, its kind's height (shared/config/bestiary.js SPECIES[kind].h); skin: the file that carries
#   the skin; weapon: a weapon grown into the body (the skeleton's sword): the faces whose points are all within `box`
#   ([lo, hi] by axis) or within `parts` (capsules: [a, b, r], the points within r of the line a..b; a blade aslant)
#   (the plain model's metres: +x its left, -y its front, +z up) are cut off before Mixamo and put
#   back after it, given wholly to `bone` with every point of the skin within `near` m of them (the hilt, the fingers
#   round it), so it never bends; clips: the game's
#   name → file: Mixamo's file (its clip's name there, for who makes it again);
#   from, to: the source's frames kept (none: all of it); loop: it goes round;
#   hit: the source's frame its blow lands at, put at `at` s (what comes before is played faster or slower);
#   off, land: the source's frames it leaves the floor and comes down at, put at `at` and `at` + `air` s;
#   still: its travel over the floor is taken out (the Sim moves a creature, never a clip); home: what is left of it
#   (a lunge of metres) is taken out evenly over the clip, so it ends where it began; lift: its height in the
#   air too (the page lifts it by the Sim's arc); walk: its `stride` is measured from its feet
# The Sim's numbers the clips are cut to, s: a kind's wind (SPECIES[kind].wind); slam: RAID.slam.wind (a leader's
# ring); crash, air: config/daily.js MOVES.crash winds[0], time[0]; howl: FEATS.howl.wind
YETI = dict(wind=0.6, slam=1.3, crash=0.8, air=0.55, howl=0.8)
KINDS = {
    'yeti': dict(high=2.4, skin='idle', clips={
        'idle': dict(file='idle', loop=True),  # Mutant Breathing Idle
        'walk': dict(file='walk', loop=True, walk=True),  # Mutant Walking, in place
        'run': dict(file='run', loop=True, walk=True),  # Mutant Run, in place
        'attack': dict(file='swipe', **{'from': 8}, hit=41, to=76, at=YETI['wind'], still=True),  # Mutant Swiping: one arm from over its head, down across her
        'attack2': dict(file='punch', hit=11, at=YETI['wind'], still=True),  # Mutant Punch: quick and straight
        'slam': dict(file='slam', **{'from': 6}, hit=52, to=68, at=YETI['slam'], still=True),  # Zombie Attack: both arms over its head, then down
        'crash': dict(file='crash', off=20, land=52, to=100, at=YETI['crash'], air=YETI['air'], still=True, lift=True),  # Mutant Jump Attack
        'roar': dict(file='roar', hit=46, to=120, at=YETI['howl'], still=True),  # Mutant Roaring
        'hit': dict(file='hit', **{'from': 9}, to=31, still=True),  # Zombie Reaction Hit: the flinch alone
        'death': dict(file='death', **{'from': 38}, to=104),  # Mutant Dying: onto its back (its clutching at its chest before is cut: a corpse lies 2.5 s)
    }),
    # the orc: its body and clips were taken to Mixamo by the other tab (tools/hf/raw/mixamo/orc/, copied here under
    # these names); 25 bones (Mixamo's skeleton with no fingers); wind: SPECIES.orc.wind
    'orc': dict(high=2.0, skin='idle', clips={
        'idle': dict(file='idle', loop=True),  # Orc Idle
        'walk': dict(file='walk', loop=True, walk=True),  # Mutant Walking, in place
        'run': dict(file='run', loop=True, walk=True),  # Mutant Run, in place
        'attack': dict(file='chop', hit=27, to=58, at=0.5, still=True),  # Standing Melee Attack Downward: both hands from over its head down on her
        'hit': dict(file='hit', to=30, still=True),  # Standing React Large From Front: the flinch, its stagger back taken out
        'death': dict(file='death', **{'from': 38}, to=104),  # Mutant Dying: onto its back
    }),
    # the skeleton: its body went to Mixamo without its sword (--for-mixamo), 33 bones; wind: SPECIES.skeleton.wind
    'skeleton': dict(high=1.9, skin='idle', weapon=dict(bone='RightHand', box=((-9, -0.36), (-9, 9), (-9, 0.93)), near=0.05), clips={
        'idle': dict(file='idle', loop=True),  # Sword And Shield Idle
        'walk': dict(file='walk', loop=True, walk=True),  # Sword And Shield Walk, in place
        'run': dict(file='run', loop=True, walk=True),  # Sword And Shield Run, in place
        'attack': dict(file='slash', hit=20, to=40, at=0.4, still=True),  # Sword And Shield Downward Slash
        'attack2': dict(file='high', hit=18, to=36, at=0.4, still=True, home=True),  # Sword And Shield High Attack: a step in and a cut from above
        'crash': dict(file='jump', off=18, land=39, to=60, at=0.55, air=0.5, still=True, lift=True),  # Sword And Shield Jump Attack: its leap (FEATS.leap wind, time)
        'roar': dict(file='crouch', hit=16, at=0.7, still=True),  # Sword And Shield Stand To Crouch: the pirate gathers itself before its rush (FEATS.charge)
        'hit': dict(file='hit', to=25, still=True),  # Sword And Shield Unblocked Impact
        'death': dict(file='death'),  # Sword And Shield Falling Back Death
    }),
    # the tyrant of death: a knight in a cloak to the floor, a great sword in its right hand, its point forward on the
    # floor (two capsules: the blade, and its lower half that leans out); 3.8 m; wind: SPECIES.deathTyrant.wind
    # the angel: a robe to the floor, a sword in its right hand, wings: both cut off before Mixamo (it would take a wing
    # for an arm); the wings put back on bones of their own (`wings`: which points are theirs, in metres as `weapon`'s)
    'angel': dict(high=2.6, skin='idle', weapon=dict(bone='RightHand', parts=[((-0.608, -0.112, 1.25), (-0.97, -0.53, 0.1), 0.1)], near=0.05),
                  wings=dict(low=0.6, out=0.72, back=0.12, **{'in': 0.25}, high=1.25, top=2.12, side=0.32, parent='Spine2'), clips={
        'idle': dict(file='idle', loop=True),
        'attack': dict(file='power', hit=46, to=66, at=0.55, still=True, home=True),  # Sword And Shield Power Slash: a bound and a cut down as it lands
        'attack2': dict(file='cross', hit=26, to=45, at=0.55, still=True),  # Sword And Shield Cross Slash
        'slam': dict(file='slam', hit=27, to=58, at=1.3, still=True),  # Standing Melee Attack Downward: both hands from over its head (its trick, FEATS.slam, and a leader's ring)
        'hit': dict(file='hit', still=True),  # Sword And Shield Head Impact
        'death': dict(file='death'),  # Flying Back Death: thrown back through the air
    }),
    'deathTyrant': dict(high=3.8, skin='idle', weapon=dict(bone='RightHand', parts=[((-1.40, -1.33, -0.05), (-1.145, -0.37, 1.58), 0.2), ((-1.58, -1.36, -0.05), (-1.35, -0.85, 0.95), 0.2)], near=0.08), clips={
        'idle': dict(file='idle', loop=True),  # Great Sword Idle: the sword held before it
        'walk': dict(file='walk', loop=True, walk=True),  # Great Sword Walk, in place
        'run': dict(file='run', loop=True, walk=True),  # Great Sword Run, in place
        'attack': dict(file='slash', hit=19, to=36, at=0.7, still=True),  # Great Sword Downward Slash
        'attack2': dict(file='power', **{'from': 31}, hit=44, at=0.7, still=True, home=True),  # Great Sword Power Slash: its sword raised high, then down on her (its turn about before is cut: a sword whirled fastest before the blow lands reads as a blow)
        'roar': dict(file='power-up', **{'from': 12}, hit=58, to=90, at=0.8, still=True),  # Great Sword Powering Up: the sword raised to the sky as it howls (FEATS.howl)
        'hit': dict(file='hit', to=30, still=True),  # Great Sword Unblocked Impact
        'death': dict(file='death'),  # Two Handed Sword Death: falling forward
    }),
}
assert ARGS and ARGS[0] in KINDS, f'which kind? one of {", ".join(KINDS)}'
KIND = ARGS[0]
K = KINDS[KIND]
HIGH, SKIN, CLIPS = K['high'], K['skin'], K['clips']
SHEETS = os.path.join(ROOT, 'tools', 'headless', 'out', 'night', 'rig', KIND)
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
    bpy.ops.import_scene.fbx(filepath=os.path.join(RAW, 'mixamo', KIND, file + '.fbx'), automatic_bone_orientation=False)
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
    """The model in one piece, as it was before it had bones: kept in raw/<kind>/ from the first run."""
    src, was = os.path.join(RAW, KIND, look + '.glb'), os.path.join(OUT, look, KIND + '.glb')
    if not os.path.exists(src):
        data = open(was, 'rb').read()
        assert b'"skins"' not in data[:20 + int.from_bytes(data[12:16], 'little')], f'{was} has bones already and {src} is missing: fit the plain model again (tools/hf/build.py)'
        os.makedirs(os.path.dirname(src), exist_ok=True)
        shutil.copy(was, src)
        os.makedirs(os.path.join(ROOT, 'backups', 'rig'), exist_ok=True)
        shutil.copy(was, os.path.join(ROOT, 'backups', 'rig', f'{KIND}-plain-{look}.glb'))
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


def boxed(co, box):
    return all(lo <= co[i] <= hi for i, (lo, hi) in enumerate(box))


def capsuled(co, parts):
    for a, b, r in parts:
        a, b = Vector(a), Vector(b)
        ab = b - a
        t = max(0.0, min(1.0, (co - a).dot(ab) / ab.length_squared))
        if (co - (a + ab * t)).length <= r:
            return True
    return False


def weapon_faces(bm, W_):
    """The faces of a weapon grown into the body: all their points within its box, or its capsules."""
    inside = (lambda co: boxed(co, W_['box'])) if 'box' in W_ else (lambda co: capsuled(co, W_['parts']))
    return [f for f in bm.faces if all(inside(v.co) for v in f.verts)]


def winged(co, G):
    """A point of its wings (cut off before Mixamo, bones of their own after it): far out to the side, behind the back over
    the hands, or over the shoulders out of the head's way."""
    return co.z > G['low'] and (abs(co.x) > G['out'] or (co.y > G['back'] and abs(co.x) > G['in'] and co.z > G['high']) or (co.z > G['top'] and abs(co.x) > G['side']))


def wing_faces(bm, G):
    return [f for f in bm.faces if all(winged(v.co, G) for v in f.verts)]


def for_mixamo():
    """The file to give Mixamo: the plain fine model welded into one skin, its weapon cut off."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ob = plain('fine')
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    if K.get('weapon'):
        cut = weapon_faces(bm, K['weapon'])
        assert cut, f'{KIND}: no face of its weapon in its box'
        bmesh.ops.delete(bm, geom=cut, context='FACES')
        print(f'  its weapon cut off: {len(cut)} faces')
    if K.get('wings'):
        cut = wing_faces(bm, K['wings'])
        assert cut, f'{KIND}: no face of its wings'
        bmesh.ops.delete(bm, geom=cut, context='FACES')
        print(f'  its wings cut off: {len(cut)} faces')
    bm.to_mesh(ob.data)
    bm.free()
    img = bpy.data.images[0]
    img.filepath_raw = os.path.join(RAW, KIND + '-for-mixamo.png')
    img.file_format = 'PNG'
    img.save()
    img.filepath = img.filepath_raw
    out = os.path.join(RAW, KIND + '-for-mixamo.fbx')
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.fbx(filepath=out, use_selection=True, path_mode='COPY', embed_textures=True, apply_unit_scale=True, axis_forward='-Z', axis_up='Y', object_types={'MESH'})
    os.remove(img.filepath_raw)
    print(f'{os.path.relpath(out, ROOT)}: {len(ob.data.vertices)} points, {len(ob.data.polygons)} faces')


def arm(skin):
    """Its weapon put back into the skin Mixamo gave (from the plain fine model), given wholly to one bone."""
    W_ = K.get('weapon')
    if not W_:
        return
    was = plain('fine')
    bm = bmesh.new()
    bm.from_mesh(was.data)
    keep = set(weapon_faces(bm, W_))
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in keep], context='FACES')
    bm.to_mesh(was.data)
    bm.free()
    was.data.uv_layers[0].name = skin.data.uv_layers[0].name  # (joined, its picture's place stays its own)
    skin.data.materials[0] = was.data.materials[0]  # (one paint: joined, one draw call)
    before = len(skin.data.vertices)
    bpy.ops.object.select_all(action='DESELECT')
    was.select_set(True)
    skin.select_set(True)
    bpy.context.view_layer.objects.active = skin
    bpy.ops.object.join()
    blade = range(before, len(skin.data.vertices))
    from mathutils.kdtree import KDTree
    tree = KDTree(len(blade))
    for i in blade:
        tree.insert(skin.data.vertices[i].co, i)
    tree.balance()
    g = skin.vertex_groups[W_['bone']]
    took = [v.index for v in skin.data.vertices if v.index in blade or tree.find(v.co)[2] <= W_['near']]
    for i in took:
        for x in skin.data.vertices[i].groups:
            x.weight = 0.0
        g.add([i], 1.0, 'REPLACE')
    print(f'  its weapon put back: {len(blade)} points, {len(took)} given wholly to {W_["bone"]}')


WING = dict(split=(0.3, 0.6), mid=0.45, lag=0.08, tip=0.5)  # (where the tip's bone takes over a point, as a share of the
# wing's length: from-to; where the joint is; s the tip follows the root by; × the root's beat the tip beats more)


def wings(skin, rig):
    """Its wings put back into the skin, on two bones a wing of their own (Mixamo gives a humanoid none), from its spine."""
    G = K.get('wings')
    if not G:
        return
    was = plain('fine')
    bm = bmesh.new()
    bm.from_mesh(was.data)
    keep = set(wing_faces(bm, G))
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in keep], context='FACES')
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)  # (one skin, as the body's: weld)
    bm.to_mesh(was.data)
    bm.free()
    was.data.uv_layers[0].name = skin.data.uv_layers[0].name
    was.data.materials[0] = skin.data.materials[0]
    before = len(skin.data.vertices)
    bpy.ops.object.select_all(action='DESELECT')
    was.select_set(True)
    skin.select_set(True)
    bpy.context.view_layer.objects.active = skin
    bpy.ops.object.join()
    pts = range(before, len(skin.data.vertices))
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    eb, made = rig.data.edit_bones, {}
    for side, sx in (('L', 1), ('R', -1)):
        P = [skin.data.vertices[i].co.copy() for i in pts if skin.data.vertices[i].co.x * sx > 0]
        inner = [v for v in P if abs(v.x) < G['in'] + 0.25] or P
        root = Vector((sx * G['in'] * 0.6, sum(v.y for v in inner) / len(inner), sum(v.z for v in inner) / len(inner)))
        tip = max(P, key=lambda v: (v - root).length)
        mid = root.lerp(tip, WING['mid'])
        b1, b2 = eb.new(f'Wing{side}1'), eb.new(f'Wing{side}2')
        b1.head, b1.tail, b1.parent = root, mid, eb[G['parent']]
        b2.head, b2.tail, b2.parent, b2.use_connect = mid, tip, b1, True
        made[side] = (root, tip)
    bpy.ops.object.mode_set(mode='OBJECT')
    for side in made:
        for n in (1, 2):
            skin.vertex_groups.new(name=f'Wing{side}{n}')
    a0, a1 = WING['split']
    for i in pts:
        v = skin.data.vertices[i]
        side = 'L' if v.co.x > 0 else 'R'
        root, tip = made[side]
        t = max(0.0, min(1.0, (v.co - root).dot(tip - root) / (tip - root).length_squared))
        u = max(0.0, min(1.0, (t - a0) / (a1 - a0)))
        w2 = u * u * (3 - 2 * u)
        for x in v.groups:
            x.weight = 0.0
        skin.vertex_groups[f'Wing{side}1'].add([i], 1 - w2, 'REPLACE')
        skin.vertex_groups[f'Wing{side}2'].add([i], w2, 'REPLACE')
    print(f'  its wings put back: {len(pts)} points on 4 bones of their own')


def beat(name, t, length):
    """How far its wings are raised and swept back, degrees, at a second of a clip: a slow beat standing, up over a
    blow's wind-up and down hard as it lands, a cringe as it is struck, folding as it dies."""
    C = CLIPS[name]
    hit = C.get('at') if C.get('hit') is not None else None
    ease = lambda x: (lambda u: u * u * (3 - 2 * u))(max(0.0, min(1.0, x)))
    if hit is not None:
        big = 1.6 if name == 'slam' else 1.0
        if t <= hit:
            return 25 * big * ease(t / hit), 0
        down = -22 * big
        if t <= hit + 0.1:
            return 25 * big + (down - 25 * big) * ease((t - hit) / 0.1), 0
        return down * (1 - ease((t - hit - 0.1) / 0.5)), 0
    if name == 'hit':
        k = math.sin(math.pi * min(1.0, t / max(length, 1e-3)))
        return -12 * k, 18 * k
    if name == 'death':
        k = ease(t / max(length, 1e-3))
        return -40 * k, 35 * k
    n = max(1, round(length * 0.5))  # (a loop goes round a whole number of beats)
    return 9 * math.sin(2 * math.pi * n * t / max(length, 1e-3)), 0


def rigid(ob):
    """A part that never bends (a sword grown into the hand) given wholly to one bone: the points within r of a..b."""
    for R in K.get('rigid', ()):
        a, b, g = Vector(R['a']), Vector(R['b']), ob.vertex_groups[R['bone']]
        ab = b - a
        took = []
        for v in ob.data.vertices:
            t = max(0.0, min(1.0, (v.co - a).dot(ab) / ab.length_squared))
            if (v.co - (a + ab * t)).length <= R['r']:
                for x in v.groups:
                    x.weight = 0.0
                g.add([v.index], 1.0, 'REPLACE')
                took.append(v.index)
        assert took, f'{KIND}: no point of the rigid part by {R["bone"]}'
        print(f'  rigid: {len(took)} points to {R["bone"]}')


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
    if C.get('home'):
        n, a, b = len(keys), keys[0][1], keys[-1][1]
        keys = [(r, Vector((at.x - (b.x - a.x) * i / (n - 1), at.y - (b.y - a.y) * i / (n - 1), at.z)), lo) for i, (r, at, lo) in enumerate(keys)]
    last = {}
    for i, (rots, at, low) in enumerate(keys):
        if C.get('lift'):
            at = Vector((at.x, at.y, at.z - max(0, low - floor - 0.12)))  # (in the air its feet stay by the floor: the page lifts it)
        for pb in rig.pose.bones:
            q = rots[pb.name]
            if pb.name.startswith('Wing'):
                # (its wings: Mixamo's clips have none; a beat of their own, the tip following the root a little late)
                sx, n, t = (1 if pb.name[4] == 'L' else -1), int(pb.name[5]), i / FPS
                up, back = beat(name, t - (WING['lag'] if n == 2 else 0), length / FPS)
                if n == 2:
                    up, back = up * WING['tip'], back * WING['tip']
                R = Quaternion((0, 0, 1), math.radians(sx * back)) @ Quaternion((0, 1, 0), math.radians(-sx * up))
                M = rig.data.bones[pb.name].matrix_local.to_quaternion()
                q = M.inverted() @ R @ M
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
    path = os.path.join(OUT, look, KIND + '.glb')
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
    k = HIGH / 2.4  # (the cameras were set for the yeti: as far again for a kind as tall again)
    for pos in ((4.4, -7.8, 2.3), (-9, -0.6, 1.7)):
        co = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
        co.data.lens = 82
        sc.collection.objects.link(co)
        co.location = Vector(pos) * k
        co.rotation_euler = (Vector((0, -0.4, 1.25)) * k - co.location).to_track_quat('-Z', 'Y').to_euler()
        extra.append(co)
    bpy.ops.mesh.primitive_plane_add(size=11 * k, location=(0, 0, -0.005))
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
    have = {n: C for n, C in CLIPS.items() if os.path.exists(os.path.join(RAW, 'mixamo', KIND, C['file'] + '.fbx'))}
    assert SKIN in [C['file'] for C in have.values()], f'no tools/blender/raw/mixamo/{KIND}/{SKIN}.fbx: the file with the skin'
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
        arm(fine)
        wings(fine, rig)
        fit(rig, fine)
        rigid(fine)  # (before the low body takes its weights from it)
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
        body.name = body.data.name = KIND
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


for_mixamo() if '--for-mixamo' in sys.argv else main()
