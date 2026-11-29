# NOT the game's yeti: a fallback kept for the day Mixamo's clips (tools/blender/mixamo-rig.py yeti: the game's) cannot be
# had. A first pass only: its skin has stray points between a hand and a foot, its poses are rough. It writes into
# backups/yeti-rig/keyed/ (OUT=<folder> for another place), never over the game's model.
# The yeti on bones, with clips keyframed here:  python3 tools/blender/yeti-keyed.py [--sheets] [low|fine]
# (the owner's choice of 28 Nov: a boss must strike WITH ITS ARMS; a model in one piece can only lean)
#   in:   tools/blender/raw/yeti/<look>.glb: the model in one piece, as tools/hf/build.py fitted it. Missing, it is
#         copied there from assets/models/mon/<look>/yeti.glb if that one has no bones yet (and into backups/)
#   out:  backups/yeti-rig/keyed/<look>/yeti.glb: the same body skinned to a skeleton, with the clips of CLIPS, and in its
#         scene's extras `marks`: for each clip its length and the moments the page plays it by (client/monster-rig.js):
#         hit: s, where its blow lands; off, land: s, where it leaves the floor and comes down; stride: m a cycle
#   --sheets: pictures of every clip into tools/headless/out/night/yeti-rig/ (Workbench: a frame in a tenth of a second)
# Needs Blender's module (pip install bpy). Rerunnable: it always starts from the plain model.
# The clips are made of numbers, not of curves drawn by hand: a pose is a set of angles (TRACKS of a clip, degrees, in
# the body's own words: lean, turn, an arm forward or out, an elbow bent), every frame is worked out from them, and the
# feet are put where they are said to stand (two-bone IK worked out here), so that a planted foot does not slide.
# Axes here are Blender's: z up, the yeti looks along -y, its left hand at +x. Never edit the .glb by hand.
import bpy, bmesh, json, math, os, shutil, sys
from mathutils import Vector, Quaternion, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
RAW = os.path.join(HERE, 'raw', 'yeti')
OUT_AS = os.environ.get('OUT', '') or os.path.join(ROOT, 'backups', 'yeti-rig', 'keyed')  # (another folder than assets/models/mon: it is the fallback, Mixamo's is the game's)
OUT = os.path.join(ROOT, 'assets', 'models', 'mon')
SHEETS = os.path.join(ROOT, 'tools', 'headless', 'out', 'night', 'yeti-rig', 'keyed')
FPS = 30
args = [a for a in sys.argv[1:] if not a.startswith('-')]
LOOKS = [a for a in args if a in ('low', 'fine')] or ['fine', 'low']

# Where the joints are, as heights of a body 2.4 m high (m); across and along, each is put in the middle of the flesh
# found there (mid): the two models are the same yeti, not the same mesh.
Z = dict(hip=0.98, knee=0.55, ankle=0.15, spine=1.2, chest=1.46, neck=1.86, head=1.98, top=2.36, shoulder=1.6, elbow=1.14, wrist=0.74, tip=0.34)
# The Sim's numbers the clips are cut to (shared/config/bestiary.js SPECIES.yeti.wind, RAID.slam.wind, config/daily.js
# MOVES.crash winds and time; tools/looks-test.js holds the clips to them)
SIM = dict(wind=0.6, slam=1.3, crash=0.8, air=0.55, speed=5.2)


# ---------------------------------------------------------------- the model and its skeleton
def load(look):
    src = os.path.join(RAW, look + '.glb'), os.path.join(OUT, look, 'yeti.glb')
    if not os.path.exists(src[0]):
        head = open(src[1], 'rb').read(20 + 4)
        n = int.from_bytes(open(src[1], 'rb').read(20)[12:16], 'little')
        assert b'"skins"' not in open(src[1], 'rb').read(20 + n), 'the model in assets/ has bones already and tools/blender/raw/yeti/ has no plain one: fit it again (tools/hf/build.py)'
        os.makedirs(RAW, exist_ok=True)
        shutil.copy(src[1], src[0])
        os.makedirs(os.path.join(ROOT, 'backups', 'yeti-rig'), exist_ok=True)
        shutil.copy(src[1], os.path.join(ROOT, 'backups', 'yeti-rig', f'yeti-plain-{look}.glb'))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src[0])
    ob = [o for o in bpy.data.objects if o.type == 'MESH'][0]
    me = ob.data
    # the file's points are split wherever its picture is cut (and at every face of a flat model): the skin must be
    # one piece, or each shred of fur would be weighed for itself and torn from the next. Colours stay in the corners.
    col = me.color_attributes.get('Color')
    if col and col.domain != 'CORNER':
        bpy.context.view_layer.objects.active = ob
        bpy.ops.geometry.attribute_convert(mode='GENERIC', domain='CORNER', data_type=col.data_type)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = look == 'fine'
    return ob


def mid(ob, z, x0, x1, dz=0.06):
    """The middle (x, y) of the flesh at a height, between two distances from the middle plane (its left side)."""
    P = [v.co for v in ob.data.vertices if abs(v.co.z - z) < dz and x0 <= v.co.x <= x1]
    if not P:
        return (x0 + x1) / 2, 0
    return (min(p.x for p in P) + max(p.x for p in P)) / 2, (min(p.y for p in P) + max(p.y for p in P)) / 2


def gap(ob, z, lo=0.3, hi=0.9, dz=0.05):
    """Between the body and the arm at a height: the middle of the widest stretch with no flesh (None: they have grown together)."""
    xs = sorted(abs(v.co.x) for v in ob.data.vertices if abs(v.co.z - z) < dz and lo - 0.1 < abs(v.co.x) < hi + 0.1)
    best = (0, None)
    for a, b in zip(xs, xs[1:]):
        if b - a > best[0] and lo < (a + b) / 2 < hi:
            best = (b - a, (a + b) / 2)
    return best[1] if best[0] > 0.04 else None


def joints(ob):
    """The joints' places: name → Vector (the left side's; the right is its mirror)."""
    J = {}
    cut = gap(ob, Z['elbow']) or 0.55
    y0 = mid(ob, Z['spine'], 0, 0.3)[1]
    for k in ('hip', 'spine', 'chest', 'neck', 'head', 'top'):
        J[k] = Vector((0, y0 * (0.6 if k in ('neck', 'head', 'top') else 1), Z[k]))
    J['hip'].z = Z['hip'] + 0.04
    lx, ly = mid(ob, 0.62, 0.02, cut)
    J['thigh'] = Vector((lx * 0.92, ly, Z['hip']))
    kx, ky = mid(ob, Z['knee'], 0.02, cut)
    J['knee'] = Vector((kx, ky - 0.03, Z['knee']))
    ax, ay = mid(ob, Z['ankle'] + 0.1, 0.02, cut)
    J['ankle'] = Vector((ax, ay + 0.08, Z['ankle']))
    J['toe'] = Vector((ax, ay - 0.32, 0.04))
    ex, ey = mid(ob, Z['elbow'], cut, 2)
    wx, wy = mid(ob, Z['wrist'], cut, 2)
    tx, ty = mid(ob, Z['tip'] + 0.06, cut, 2)
    sx = max(0.5, ex - 0.24)
    J['clav'] = Vector((0.16, y0, Z['shoulder'] + 0.1))
    J['shoulder'] = Vector((sx, ey, Z['shoulder']))
    J['elbow'] = Vector((ex, ey + 0.02, Z['elbow']))
    J['wrist'] = Vector((wx, wy, Z['wrist']))
    J['tip'] = Vector((tx, ty, Z['tip']))
    J['cut'] = cut
    return J


# the bones: name → (parent, head joint, tail joint); a side's bones are made twice (.L, .R)
SPINE = [('hips', 'root', 'hip', 'spine'), ('spine', 'hips', 'spine', 'chest'), ('chest', 'spine', 'chest', 'neck'), ('neck', 'chest', 'neck', 'head'), ('head', 'neck', 'head', 'top')]
SIDE = [('shoulder', 'chest', 'clav', 'shoulder'), ('upperarm', 'shoulder', 'shoulder', 'elbow'), ('lowerarm', 'upperarm', 'elbow', 'wrist'), ('hand', 'lowerarm', 'wrist', 'tip'),
        ('thigh', 'hips', 'thigh', 'knee'), ('shin', 'thigh', 'knee', 'ankle'), ('foot', 'shin', 'ankle', 'toe')]


def skeleton(ob, J):
    arm = bpy.data.armatures.new('rig')
    rig = bpy.data.objects.new('rig', arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    E = arm.edit_bones
    root = E.new('root')
    root.head, root.tail, root.use_deform = (0, 0, 0), (0, 0.3, 0), False
    for name, parent, a, b in SPINE:
        e = E.new(name)
        e.head, e.tail, e.parent = J[a], J[b], E[parent]
    for s, sign in (('.L', 1), ('.R', -1)):
        flip = lambda v: Vector((v.x * sign, v.y, v.z))
        for name, parent, a, b in SIDE:
            e = E.new(name + s)
            e.head, e.tail = flip(J[a]), flip(J[b])
            e.parent = E[parent + s] if parent + s in E else E[parent]
    for e in E:
        e.roll = 0
    bpy.ops.object.mode_set(mode='OBJECT')
    return rig


def skin(ob, rig, J):
    """Automatic weights (bone heat), then what it gets wrong on a furry body with thick arms put right."""
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    G = {g.index: g.name for g in ob.vertex_groups}
    assert any(len(v.groups) for v in ob.data.vertices), 'bone heat found no weights: the mesh is not one skin'
    ARM, BODY = ('upperarm', 'lowerarm', 'hand'), ('hips', 'spine', 'thigh', 'shin', 'foot')
    armpit = Z['shoulder'] - 0.2
    W = []
    for v in ob.data.vertices:
        w = {G[g.group]: g.weight for g in v.groups if g.weight > 0.002}
        x, z, side = abs(v.co.x), v.co.z, '.L' if v.co.x > 0 else '.R'
        other = '.R' if side == '.L' else '.L'
        # a point of one side hangs on no bone of the other (the thighs touch, heat leaks through)
        if x > 0.03:
            w = {k: q for k, q in w.items() if not k.endswith(other)}
        # under the armpit an arm's point hangs on the arm alone (or the hand drags the belly), a body's on no arm
        if Z['tip'] - 0.1 < z < armpit:  # (under the hands there are only the feet)
            cut = gap(ob, z) or J['cut']
            drop = BODY if x > cut else ARM
            w = {k: q for k, q in w.items() if k.split('.')[0] not in drop}
            if x > cut and not w:
                w = {('hand' if z < Z['wrist'] else 'lowerarm' if z < Z['elbow'] else 'upperarm') + side: 1}
        if z < Z['knee'] - 0.1:  # (a foot and a shin hang on the leg alone)
            w = {k: q for k, q in w.items() if k.split('.')[0] in ('shin', 'foot', 'thigh')} or w
        if not w:
            w = {'chest' if z > Z['chest'] else 'hips': 1}
        top = sorted(w.items(), key=lambda kq: -kq[1])[:4]  # (the page's shader reads four bones a point)
        s = sum(q for _, q in top)
        W.append({k: q / s for k, q in top})
    for g in ob.vertex_groups:
        g.remove(range(len(ob.data.vertices)))
    for i, w in enumerate(W):
        for k, q in w.items():
            ob.vertex_groups[k].add([i], q, 'REPLACE')
    return W


# ---------------------------------------------------------------- poses of numbers
def ease(kind, u):
    if kind == 'lin':
        return u
    if kind == 'in':  # (slow, then fast: a blow let go)
        return u * u * u
    if kind == 'out':  # (fast, then settling: weight coming to rest)
        return 1 - (1 - u) ** 3
    return u * u * (3 - 2 * u)


def value(track, f, loop=0):
    """A track [(frame, value, ease into it)] at a frame; `loop`: the clip's length if it goes round."""
    keys = track if not loop else [(track[-1][0] - loop, track[-1][1], 's')] + list(track) + [(track[0][0] + loop, track[0][1], track[0][2] if len(track[0]) > 2 else 's')]
    if f <= keys[0][0]:
        return keys[0][1]
    for a, b in zip(keys, keys[1:]):
        if f <= b[0]:
            u = (f - a[0]) / (b[0] - a[0]) if b[0] > a[0] else 1
            return a[1] + (b[1] - a[1]) * ease(b[2] if len(b) > 2 else 's', u)
    return keys[-1][1]


RX = lambda d: Quaternion((1, 0, 0), math.radians(d))
RY = lambda d: Quaternion((0, 1, 0), math.radians(d))
RZ = lambda d: Quaternion((0, 0, 1), math.radians(d))


class Body:
    """The skeleton at rest, and a pose worked out from a clip's numbers at a frame."""

    def __init__(self, rig):
        self.rig = rig
        B = rig.data.bones
        self.rest = {b.name: b.matrix_local.to_quaternion() for b in B}
        self.head = {b.name: b.head_local.copy() for b in B}
        self.tail = {b.name: b.tail_local.copy() for b in B}
        self.parent = {b.name: b.parent.name if b.parent else None for b in B}
        self.order = [b.name for b in B]  # (parents first)

    def pose(self, get):
        """get(name) → degrees or metres of this frame. Returns name → (the bone's turn in the rig's axes, its own turn), and the hips' shift."""
        D, E = {}, {}
        g = get
        E['root'] = RX(-g('root.back')) @ RZ(g('root.turn'))
        E['hips'] = RZ(g('hips.turn')) @ RX(g('hips.lean')) @ RY(g('hips.side'))
        for k in ('spine', 'chest', 'neck', 'head'):
            E[k] = RZ(g(k + '.turn')) @ RX(g(k + '.lean')) @ RY(g(k + '.side'))
        for s, sign in (('L', 1), ('R', -1)):
            E['shoulder.' + s] = RY(-sign * g(f'shoulder{s}.up')) @ RZ(-sign * g(f'shoulder{s}.fwd'))
            E['upperarm.' + s] = RZ(sign * g(f'arm{s}.turn')) @ RX(-g(f'arm{s}.fwd')) @ RY(-sign * g(f'arm{s}.out'))
            E['lowerarm.' + s] = RX(-g(f'arm{s}.bend')) @ RY(sign * g(f'arm{s}.in'))
            E['hand.' + s] = RX(-g(f'arm{s}.curl'))
        shift = Vector((g('hips.x'), g('hips.y'), g('hips.z')))
        P = {}  # where each bone's head is, in the root's own space (before the root's turn)
        for name in self.order:
            if name == 'root':
                D[name], P[name] = Quaternion(), Vector()
                continue
            p = self.parent[name]
            if name.split('.')[0] in ('thigh', 'shin', 'foot'):
                continue
            D[name] = D[p] @ E[name]
            P[name] = P[p] + D[p] @ (self.head[name] - self.head[p]) + (shift if name == 'hips' else Vector())
        # the legs: each foot is put where it is said to stand, the knee looks forward and a little out
        for s, sign in (('L', 1), ('R', -1)):
            th, sh, ft = 'thigh.' + s, 'shin.' + s, 'foot.' + s
            H = P['hips'] + D['hips'] @ (self.head[th] - self.head['hips'])
            A = self.head[ft] + Vector((sign * g(f'foot{s}.x'), g(f'foot{s}.y'), g(f'foot{s}.z')))
            l1, l2 = (self.head[sh] - self.head[th]).length, (self.head[ft] - self.head[sh]).length
            to = A - H
            d = min(to.length, (l1 + l2) * 0.999)
            A = H + to.normalized() * d
            a = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)
            pole = Vector((sign * 0.25, -1, 0))
            side = (pole - pole.project(to)).normalized()
            K = H + to.normalized() * (l1 * a) + side * (l1 * math.sqrt(max(0, 1 - a * a)))
            D[th] = (self.head[sh] - self.head[th]).rotation_difference(K - H)
            D[sh] = (self.head[ft] - self.head[sh]).rotation_difference(A - K)
            D[ft] = RX(g(f'foot{s}.pitch'))
            for n, p in ((th, 'hips'), (sh, th), (ft, sh)):
                E[n] = D[p].inverted() @ D[n]
        E['root'] = E['root']
        return E, shift

    def key(self, E, shift, frame):
        for name, e in E.items():
            pb = self.rig.pose.bones[name]
            r = self.rest[name]
            pb.rotation_mode = 'QUATERNION'
            q = r.inverted() @ e @ r
            prev = pb.get('_q')
            if prev is not None and Quaternion(prev).dot(q) < 0:  # (the same turn the short way round from the last frame)
                q.negate()
            pb['_q'] = list(q)
            pb.rotation_quaternion = q
            pb.keyframe_insert('rotation_quaternion', frame=frame)
            if name == 'hips':
                pb.location = r.inverted() @ shift
                pb.keyframe_insert('location', frame=frame)


# ---------------------------------------------------------------- the clips
# A clip: its length in frames (30 a second), whether it goes round, its marks (frames), and its TRACKS: a number of
# the body → [(frame, value, how it comes to it: 's' smooth (the default), 'in' let go, 'out' landing, 'lin')].
# Angles in degrees, from the pose at rest: lean (forward), side (to its left), turn (to its left); an arm `fwd`
# (swung forward and up), `out` (from the body), `bend` (the elbow), `in` (the forearm across the body), `curl` (the
# hand); `shoulderX.up`; a foot's place x (outwards), y (forward is NEGATIVE), z (up), its `pitch` (toes down); the
# hips' shift in m; `root.back`: the whole body about its feet (a fall). The right arm strikes.
def both(name, track):
    return {name.replace('*', 'L'): track, name.replace('*', 'R'): track}


F = SIM
HIT = round(F['wind'] * FPS)  # 18: the blow's frame
SLAM = round(F['slam'] * FPS)  # 39
OFF, LAND = round(F['crash'] * FPS), round((F['crash'] + F['air']) * FPS)  # 24, 40 (40.5: half a frame early)
STEP = 20  # frames a cycle of its walk: at its kind's speed it goes `stride` m in it
CLIPS = {
    'idle': dict(len=72, loop=True, marks={}, tracks={
        'chest.lean': [(0, 2), (30, -3), (72, 2)], 'spine.lean': [(0, 3), (34, 1), (72, 3)], 'head.lean': [(0, 4), (40, 8), (72, 4)], 'head.turn': [(0, -5), (36, 5), (72, -5)],
        **both('shoulder*.up', [(0, 0), (30, 7), (72, 0)]), **both('arm*.out', [(0, 2), (32, 7), (72, 2)]), **both('arm*.bend', [(0, 14), (36, 20), (72, 14)]),
        **both('arm*.fwd', [(0, 4), (36, 0), (72, 4)]), 'hips.z': [(0, -0.03), (34, -0.01), (72, -0.03)], 'hips.side': [(0, 1.5), (36, -1.5), (72, 1.5)],
    }),
    # a heavy lope: each foot on the floor for `stance` of the cycle, going back under the body at the body's speed
    'walk': dict(len=STEP, loop=True, marks={'stride': SIM['speed'] * STEP / FPS}, walk=dict(stance=0.3, lift=0.34, reach=0.5), tracks={
        'hips.lean': [(0, 14)], 'spine.lean': [(0, 10)], 'chest.lean': [(0, 6)], 'head.lean': [(0, -16)],
        'hips.z': [(0, -0.16), (5, -0.07), (10, -0.16), (15, -0.07), (20, -0.16)], 'hips.turn': [(0, 9), (10, -9), (20, 9)], 'chest.turn': [(0, -16), (10, 16), (20, -16)],
        'hips.side': [(0, 4), (10, -4), (20, 4)],
        'armL.fwd': [(0, -34), (10, 42), (20, -34)], 'armR.fwd': [(0, 42), (10, -34), (20, 42)], 'armL.bend': [(0, 22), (10, 46), (20, 22)], 'armR.bend': [(0, 46), (10, 22), (20, 46)],
        **both('arm*.out', [(0, 10)]), **both('arm*.curl', [(0, 14)]),
    }),
    # a one-arm swipe, the right: drawn back and up (the weight on the back foot), let go in three frames across and
    # down to where she stands, held, and brought back slowly
    'attack': dict(len=44, marks={'hit': HIT / FPS}, tracks={
        'hips.turn': [(0, 0), (11, -22, 'out'), (HIT - 3, -26), (HIT, 30, 'in'), (HIT + 5, 34, 'out'), (44, 0)],
        'chest.turn': [(0, 0), (11, -30, 'out'), (HIT - 3, -36), (HIT, 38, 'in'), (HIT + 5, 44, 'out'), (44, 0)],
        'spine.lean': [(0, 3), (11, -10, 'out'), (HIT - 3, -12), (HIT, 24, 'in'), (HIT + 5, 28, 'out'), (44, 3)],
        'chest.lean': [(0, 2), (11, -8, 'out'), (HIT - 3, -10), (HIT, 18, 'in'), (HIT + 5, 20, 'out'), (44, 2)],
        'head.lean': [(0, 4), (11, 6), (HIT, -14, 'in'), (44, 4)], 'head.turn': [(0, 0), (11, 22, 'out'), (HIT, -20, 'in'), (44, 0)],
        'hips.y': [(0, 0), (11, 0.16, 'out'), (HIT - 3, 0.2), (HIT, -0.34, 'in'), (HIT + 5, -0.38, 'out'), (44, 0)],
        'hips.z': [(0, -0.03), (11, -0.12, 'out'), (HIT - 3, -0.1), (HIT, -0.24, 'in'), (HIT + 6, -0.26), (44, -0.03)],
        'shoulderR.up': [(0, 0), (11, 22, 'out'), (HIT, -6, 'in'), (44, 0)],
        'armR.fwd': [(0, 4), (11, 150, 'out'), (HIT - 3, 165), (HIT, 62, 'in'), (HIT + 5, 40, 'out'), (30, 30), (44, 4)],
        'armR.out': [(0, 2), (11, 50, 'out'), (HIT - 3, 58), (HIT, -28, 'in'), (HIT + 5, -40, 'out'), (30, -24), (44, 2)],
        'armR.bend': [(0, 14), (11, 74, 'out'), (HIT - 3, 84), (HIT, 8, 'in'), (HIT + 5, 16), (44, 14)],
        'armR.curl': [(0, 0), (11, 30), (HIT, 44, 'in'), (44, 0)],
        'armL.fwd': [(0, 4), (11, 36, 'out'), (HIT - 3, 40), (HIT, -42, 'in'), (HIT + 5, -48, 'out'), (44, 4)],
        'armL.out': [(0, 2), (11, 22, 'out'), (HIT, 34, 'in'), (44, 2)], 'armL.bend': [(0, 14), (11, 50, 'out'), (HIT, 30, 'in'), (44, 14)],
        'footL.y': [(0, 0), (HIT - 3, 0), (HIT, -0.3, 'in'), (32, -0.3), (44, 0)], 'footL.z': [(0, 0), (HIT - 3, 0), (HIT - 1, 0.1), (HIT, 0, 'in'), (32, 0), (38, 0.07), (44, 0)],
    }),
    # the blow on a circle: both arms up over its head, tall and leaning back, trembling; then both fists into the floor
    'slam': dict(len=68, marks={'hit': SLAM / FPS}, tremble=('chest.side', 20, SLAM - 4, 1.6), tracks={
        **both('arm*.fwd', [(0, 4), (20, 170, 'out'), (SLAM - 4, 182), (SLAM, 58, 'in'), (SLAM + 7, 54), (68, 4)]),
        **both('arm*.out', [(0, 2), (20, 16, 'out'), (SLAM - 4, 12), (SLAM, -4, 'in'), (68, 2)]),
        **both('arm*.bend', [(0, 14), (20, 40, 'out'), (SLAM - 4, 52), (SLAM, 4, 'in'), (SLAM + 7, 8), (68, 14)]),
        **both('arm*.curl', [(0, 0), (20, 40), (SLAM + 7, 40), (68, 0)]), **both('shoulder*.up', [(0, 0), (20, 26, 'out'), (SLAM, -8, 'in'), (68, 0)]),
        'spine.lean': [(0, 3), (20, -14, 'out'), (SLAM - 4, -18), (SLAM, 40, 'in'), (SLAM + 7, 44, 'out'), (68, 3)],
        'chest.lean': [(0, 2), (20, -14, 'out'), (SLAM - 4, -18), (SLAM, 30, 'in'), (SLAM + 7, 32, 'out'), (68, 2)],
        'hips.lean': [(0, 0), (20, -4), (SLAM, 24, 'in'), (SLAM + 7, 26), (68, 0)],
        'head.lean': [(0, 4), (20, -20, 'out'), (SLAM, -30, 'in'), (68, 4)],
        'hips.z': [(0, -0.03), (10, -0.1), (20, 0.0, 'out'), (SLAM - 4, 0.0), (SLAM, -0.4, 'in'), (SLAM + 7, -0.44, 'out'), (68, -0.03)],
        'hips.y': [(0, 0), (20, 0.1), (SLAM, 0.06, 'in'), (68, 0)],
    }),
    # the leap of a boss: crouched and gathered (0..off), thrown up with its fists over its head (off..land: the page
    # lifts it), down on both fists (land), then up again slowly
    'crash': dict(len=70, marks={'off': OFF / FPS, 'land': LAND / FPS}, tremble=('chest.side', 8, OFF - 4, 1.4), tracks={
        'hips.z': [(0, -0.03), (16, -0.42, 'out'), (OFF - 3, -0.46), (OFF, 0.0, 'in'), (LAND - 4, -0.05), (LAND, -0.46, 'in'), (LAND + 6, -0.5, 'out'), (70, -0.03)],
        'hips.lean': [(0, 0), (16, 26, 'out'), (OFF, -8, 'in'), (LAND - 4, 4), (LAND, 30, 'in'), (LAND + 6, 32), (70, 0)],
        'spine.lean': [(0, 3), (16, 24, 'out'), (OFF, -14, 'in'), (LAND - 5, -10), (LAND, 36, 'in'), (LAND + 6, 40, 'out'), (70, 3)],
        'chest.lean': [(0, 2), (16, 14, 'out'), (OFF, -12, 'in'), (LAND - 5, -12), (LAND, 26, 'in'), (70, 2)],
        'head.lean': [(0, 4), (16, -24, 'out'), (OFF, -10), (LAND, -30, 'in'), (70, 4)],
        **both('arm*.fwd', [(0, 4), (16, -50, 'out'), (OFF - 3, -56), (OFF + 2, 150, 'in'), (LAND - 5, 186, 'out'), (LAND, 60, 'in'), (LAND + 6, 56), (70, 4)]),
        **both('arm*.out', [(0, 2), (16, 26, 'out'), (OFF + 2, 20), (LAND - 5, 10), (LAND, -4, 'in'), (70, 2)]),
        **both('arm*.bend', [(0, 14), (16, 50, 'out'), (OFF + 2, 30), (LAND - 5, 56), (LAND, 4, 'in'), (LAND + 6, 8), (70, 14)]),
        **both('arm*.curl', [(0, 0), (16, 40), (LAND + 6, 40), (70, 0)]),
        **both('foot*.z', [(0, 0), (OFF, 0), (OFF + 5, 0.34, 'out'), (LAND - 5, 0.3), (LAND, 0, 'in'), (70, 0)]),
        **both('foot*.pitch', [(0, 0), (OFF, 0), (OFF + 4, 30, 'out'), (LAND - 4, 20), (LAND, 0, 'in'), (70, 0)]),
        **both('foot*.x', [(0, 0), (16, 0.08), (LAND, 0.14), (70, 0)]),
    }),
    # its call: arms flung wide and back, chest out, its head thrown up, shaking
    'roar': dict(len=50, marks={'hit': 24 / FPS}, tremble=('head.side', 12, 32, 3), tracks={
        **both('arm*.out', [(0, 2), (6, 8), (13, 62, 'out'), (32, 66), (50, 2)]), **both('arm*.fwd', [(0, 4), (6, 20), (13, -24, 'out'), (32, -28), (50, 4)]),
        **both('arm*.bend', [(0, 14), (6, 50), (13, 36, 'out'), (32, 40), (50, 14)]), **both('arm*.turn', [(0, 0), (13, 30), (32, 30), (50, 0)]),
        **both('shoulder*.up', [(0, 0), (13, 14), (32, 14), (50, 0)]),
        'spine.lean': [(0, 3), (6, 18), (13, -14, 'out'), (32, -16), (50, 3)], 'chest.lean': [(0, 2), (6, 12), (13, -16, 'out'), (32, -18), (50, 2)],
        'head.lean': [(0, 4), (6, 20), (13, -34, 'out'), (32, -38), (50, 4)], 'neck.lean': [(0, 0), (13, -12, 'out'), (32, -12), (50, 0)],
        'hips.z': [(0, -0.03), (6, -0.16), (13, -0.06, 'out'), (32, -0.08), (50, -0.03)], **both('foot*.x', [(0, 0), (13, 0.1), (32, 0.1), (50, 0)]),
    }),
    # struck: thrown back from the chest, and back again
    'hit': dict(len=14, marks={}, tracks={
        'spine.lean': [(0, 3), (3, -14, 'out'), (14, 3)], 'chest.lean': [(0, 2), (3, -16, 'out'), (14, 2)], 'head.lean': [(0, 4), (3, 22, 'out'), (14, 4)],
        'chest.turn': [(0, 0), (3, 12, 'out'), (14, 0)], 'hips.y': [(0, 0), (3, 0.08, 'out'), (14, 0)], 'hips.z': [(0, -0.03), (3, -0.08), (14, -0.03)],
        **both('arm*.out', [(0, 2), (3, 22, 'out'), (14, 2)]), **both('arm*.bend', [(0, 14), (3, 36, 'out'), (14, 14)]),
    }),
    # its death: it sways, its knees give, and it comes down on its back, arms wide
    'death': dict(len=48, marks={}, tracks={
        'root.back': [(0, 0), (10, -4), (20, 10), (34, 84, 'in'), (37, 80, 'out'), (40, 84), (48, 84)],
        'hips.z': [(0, -0.03), (10, -0.1), (20, -0.3), (34, -0.12), (48, -0.12)], 'hips.y': [(0, 0), (20, 0.1), (34, 0.0), (48, 0)],
        'spine.lean': [(0, 3), (10, 16), (20, -8), (34, -6), (48, -4)], 'chest.lean': [(0, 2), (10, 12), (20, -10), (48, -4)], 'head.lean': [(0, 4), (10, 20), (26, -24), (34, 6, 'in'), (48, -8)],
        **both('arm*.out', [(0, 2), (10, 10), (26, 40), (34, 70, 'in'), (48, 74)]), **both('arm*.fwd', [(0, 4), (10, 30), (26, 60), (34, 10, 'in'), (48, 4)]),
        **both('arm*.bend', [(0, 14), (26, 40), (34, 20), (48, 24)]),
        **both('foot*.z', [(0, 0), (22, 0), (34, 0.12), (48, 0.1)]), **both('foot*.pitch', [(0, 0), (22, 0), (34, 30), (48, 36)]), 'footL.x': [(0, 0), (34, 0.12), (48, 0.14)], 'footR.x': [(0, 0), (34, 0.06), (48, 0.08)],
    }),
}
PARAMS = ['root.back', 'root.turn', 'hips.x', 'hips.y', 'hips.z'] + [f'{b}.{w}' for b in ('hips', 'spine', 'chest', 'neck', 'head') for w in ('lean', 'side', 'turn')] + \
    [f'{p}{s}.{w}' for s in 'LR' for p, ws in (('shoulder', ('up', 'fwd')), ('arm', ('fwd', 'out', 'turn', 'bend', 'in', 'curl')), ('foot', ('x', 'y', 'z', 'pitch'))) for w in ws]
REST = {'arm*.bend': 14, 'arm*.out': 2, 'arm*.fwd': 4, 'hips.z': -0.03, 'spine.lean': 3, 'chest.lean': 2, 'head.lean': 4}  # (what it stands in between two clips: a little gathered, never the model's stiff A)


def getter(clip, f):
    C, L = CLIPS[clip], CLIPS[clip]['len']
    for k in C['tracks']:
        assert k in PARAMS, f'{clip}: no such number of the body: {k}'

    def get(name):
        t = C['tracks'].get(name)
        v = value(t, f, L if C.get('loop') else 0) if t else REST.get(name[:-3].rstrip('LR') + '*' + name[name.index('.'):] if name[:3] == 'arm' else name, 0)
        if 'tremble' in C and C['tremble'][0] == name and C['tremble'][1] <= f <= C['tremble'][2]:
            a, b, amp = C['tremble'][1:]
            v += math.sin(f * 2.4) * amp * min(1, (f - a) / max(1, b - a) * 2)
        Wk = C.get('walk')
        if Wk and name[:4] == 'foot':
            # a foot's cycle: on the floor going back at the body's speed, then lifted and carried forward
            u = (f / L + (0.5 if name[4] == 'R' else 0)) % 1
            st, half = Wk['stance'], C['marks']['stride'] * Wk['stance'] / 2
            if u < st:
                y, z, pitch = -half + 2 * half * (u / st), 0, 0
            else:
                w = (u - st) / (1 - st)
                y, z, pitch = half - 2 * half * ease('s', w), Wk['lift'] * math.sin(math.pi * w) ** 1.2, 34 * math.sin(math.pi * min(1, w * 1.6))
            y = max(-Wk['reach'], min(Wk['reach'] * 1.15, y)) - 0.06
            return {'y': y, 'z': z, 'pitch': pitch, 'x': 0}[name.split('.')[1]]
        return v
    return get


def animate(rig):
    body = Body(rig)
    rig.animation_data_create()
    marks = {}
    for name, C in CLIPS.items():
        act = bpy.data.actions.new(name)
        rig.animation_data.action = act
        for pb in rig.pose.bones:
            if '_q' in pb:
                del pb['_q']
        for f in range(C['len'] + 1):
            E, shift = body.pose(getter(name, f))
            body.key(E, shift, f)
        for fc in fcurves(act):
            for k in fc.keyframe_points:
                k.interpolation = 'LINEAR'
        marks[name] = {'len': round(C['len'] / FPS, 4), **{k: round(v, 4) for k, v in C['marks'].items()}, **({'loop': 1} if C.get('loop') else {})}
        rig.animation_data.action = None
        tr = rig.animation_data.nla_tracks.new()
        tr.name = name
        tr.strips.new(name, 0, act).name = name
    for pb in rig.pose.bones:
        if '_q' in pb:
            del pb['_q']
    return body, marks


def fcurves(act):
    if hasattr(act, 'fcurves') and len(getattr(act, 'layers', [])) == 0:
        return list(act.fcurves)
    out = []
    for layer in act.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                out.extend(bag.fcurves)
    return out


def write(look, ob, rig, marks):
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc['marks'] = json.dumps(marks)
    sc['bake'] = 'tools/blender/mixamo-rig.py'
    path = os.path.join(OUT_AS or OUT, look, 'yeti.glb')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_skins=True,
                              export_extras=True, export_force_sampling=True, export_frame_step=1, export_optimize_animation_size=True, export_anim_single_armature=True,
                              export_vertex_color='ACTIVE' if look == 'low' else 'NONE', export_all_vertex_colors=False, export_image_format='AUTO', export_def_bones=False,
                              export_materials='EXPORT', export_normals=True, export_tangents=False, export_cameras=False, export_lights=False, export_all_influences=False)
    return path


# ---------------------------------------------------------------- pictures of the clips
def sheets(look, ob, rig, body):
    from PIL import Image, ImageDraw
    os.makedirs(SHEETS, exist_ok=True)
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light = 'STUDIO'
    sc.display.shading.color_type = 'TEXTURE' if look == 'fine' else 'VERTEX'
    sc.render.resolution_x, sc.render.resolution_y = 300, 330
    sc.render.film_transparent = False
    sc.world = bpy.data.worlds.new('w')
    sc.world.color = (0.62, 0.66, 0.7)
    cams = []
    for pos in ((4.2, -7.4, 2.2), (-8.6, -0.6, 1.6)):
        cam = bpy.data.cameras.new('c')
        cam.lens = 82
        co = bpy.data.objects.new('c', cam)
        sc.collection.objects.link(co)
        co.location = pos
        co.rotation_euler = (Vector((0, -0.3, 1.25)) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
        cams.append(co)
    bpy.ops.mesh.primitive_plane_add(size=9, location=(0, 0, -0.005))
    for name, C in CLIPS.items():
        n = 8
        frames = [round(i * C['len'] / (n - 1)) for i in range(n)]
        for k in ('hit', 'off', 'land'):  # (the frames the game hangs on are always shown)
            if k in C['marks']:
                f = round(C['marks'][k] * FPS)
                i = min(range(n), key=lambda i: abs(frames[i] - f))
                frames[i] = f
        sheet = Image.new('RGB', (300 * n, 330 * 2), 'white')
        rig.animation_data.action = bpy.data.actions[name]
        for tr in rig.animation_data.nla_tracks:
            tr.mute = True
        for i, f in enumerate(frames):
            sc.frame_set(f)
            for j, co in enumerate(cams):
                sc.camera = co
                sc.render.filepath = os.path.join(SHEETS, '_f.png')
                bpy.ops.render.render(write_still=True)
                im = Image.open(sc.render.filepath).convert('RGB')
                d = ImageDraw.Draw(im)
                mark = [k for k in ('hit', 'off', 'land') if k in C['marks'] and round(C['marks'][k] * FPS) == f]
                d.text((6, 4), f'{name} f{f} {f / FPS:.2f}s {" ".join(mark).upper()}', fill=(255, 40, 40) if mark else (0, 0, 0))
                sheet.paste(im, (300 * i, 330 * j))
        sheet.save(os.path.join(SHEETS, f'keyed-{look}-{name}.jpg'), quality=88)
        rig.animation_data.action = None
    os.remove(os.path.join(SHEETS, '_f.png'))
    for tr in rig.animation_data.nla_tracks:
        tr.mute = False


for look in LOOKS:
    ob = load(look)
    J = joints(ob)
    rig = skeleton(ob, J)
    W = skin(ob, rig, J)
    body, marks = animate(rig)
    if '--sheets' in sys.argv:
        sheets(look, ob, rig, body)
        for o in [o for o in bpy.data.objects if o.type in ('CAMERA',) or o.name.startswith('Plane')]:
            bpy.data.objects.remove(o)
    path = write(look, ob, rig, marks)
    print(f'{look}: {len(ob.data.vertices)} points on {len(rig.data.bones)} bones, {len(CLIPS)} clips, {os.path.getsize(path) / 1024:.0f} KB → {os.path.relpath(path, ROOT)}')
    print('  marks', json.dumps(marks))
