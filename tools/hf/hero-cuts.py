# Three different cuts for a heroine's chain of blows, from Mixamo:  python3 tools/hf/hero-cuts.py [class]
#   in:   assets/models/hero/<class>.glb (tools/hf/heroes.py made it: Meshy's 24 bones, an A-pose at rest) and
#         tools/blender/raw/mixamo/heroine/<file>.fbx: Mixamo's clips on its own Y Bot (FBX Binary, 30 fps, Without
#         Skin: 65 bones `mixamorig:*`, a T-pose at rest). Which file is which cut, and how each is cut: CUTS.
#   out:  the same .glb with the clips `cut1`, `cut2`, `cut3` ADDED, and in its scene's extras `cuts` (a JSON text, as
#         mixamo-rig.py's `marks`): for each cut `hit`, the share of the clip its blow lands at (the Sim's SLASH.at),
#         and `top`, the share at which the cut itself begins (client/cut-curve.js CUT.top: before it she winds up).
# Nothing else of the file is touched: the new keys are laid after the file's own bytes and named in its JSON, so
# her mesh, weights, pictures, bones and the clips she had stay byte for byte (heroes.py cannot be run again: the
# raw files of Meshy's are not kept; and a trip through Blender would write her pictures and her mesh anew).
# Rerunnable: the cuts a run before this one added are taken off first.
# A clip is carried over bone by bone as how far each bone is turned from its rest in the world (as heroes.py does),
# after her rest is first turned onto Mixamo's (ARM below: her arms hang in an A, Mixamo's lie in a T; without that
# every blow would come out 40 degrees lower than it was made).
# Here everything is in the file's own axes (glTF: +y up, she looks along +z, +x is her left), metres.
# Needs Blender's module (pip install bpy): only to read Mixamo's files. Never edit a .glb by hand.
import bpy, json, math, os, struct, sys
from mathutils import Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
RAW = os.path.join(ROOT, 'tools', 'blender', 'raw', 'mixamo', 'heroine')
CLS = ([a for a in sys.argv[1:] if not a.startswith('-')] or ['blade'])[0]
FILE = os.path.join(ROOT, 'assets', 'models', 'hero', CLS + '.glb')
FPS = 30  # frames a second of the clips written, a key a frame
AT = 0.55  # the share of a clip its blow lands at: the Sim's SLASH.at (the page sets the clip by the swing's share)
# The cuts, each: file: Mixamo's file (its clip's name there, for who brings it again); begin, hit, end: the source's
# frames kept: where the wind-up begins, where the blade passes the middle of its blow (straight before her), where
# the follow-through is over (the stance before and the walk back to it after are dropped); secs: how long the clip
# written lasts; turn: degrees the whole of her is turned to her left (a clip that strikes askew is set straight:
# the blow must pass where her `attack` lands it, straight before her).
CUTS = {
    'cut1': dict(file='outward', begin=13, hit=27.6, end=34, secs=0.6, turn=0),  # Stable Sword Outward Slash: one hand, flat, from her right to her left
    'cut2': dict(file='inward', begin=18, hit=37.5, end=43, secs=0.6, turn=0),  # Stable Sword Inward Slash: one hand, flat, from her left to her right
    'cut3': dict(file='downward', begin=5, hit=21, end=28, secs=0.8, turn=0),  # Great Sword Slash, Downward Slash: both hands, from over her right shoulder down across
}
# Her bone → Mixamo's (after `mixamorig:`). Her spine goes Hips, Spine02, Spine01, Spine (the chest: her shoulders
# and neck hang on it), neck, Head: Mixamo's goes Hips, Spine, Spine1, Spine2, Neck, Head. Her head's two end bones
# (head_end, headfront) have no clip: they keep their rest on her head. Mixamo's fingers and ends are not read.
SIDES = ('Left', 'Right')
LIMBS = ('Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase')
MAP = {'Hips': 'Hips', 'Spine02': 'Spine', 'Spine01': 'Spine1', 'Spine': 'Spine2', 'neck': 'Neck', 'Head': 'Head',
       **{s + b: s + b for s in SIDES for b in LIMBS}}
# The bones whose rest differs between the two bodies, each with the bone its length runs to (the same names on both
# sides): at rest her bone is first turned the short way so that it points as Mixamo's does. A hand has nothing to
# point at on her: it takes its forearm's turn (her palm then faces down, as Mixamo's). Her feet are left as they
# are: both bodies stand with their soles flat at rest, though their foot bones slope differently (aimed like
# Mixamo's, her toes stood 3 cm over the floor).
AIM = {s + a: s + b for s in SIDES for a, b in (('Arm', 'ForeArm'), ('ForeArm', 'Hand'), ('UpLeg', 'Leg'), ('Leg', 'Foot'))}
LIKE = {s + 'Hand': s + 'ForeArm' for s in SIDES}
FEET = [s + b for s in SIDES for b in ('Foot', 'ToeBase')]
BLADE = 'katana'  # the paint of what she holds: its far end is the tip the blow is measured by
TO_GLTF = Quaternion((1, 0, 0), -math.pi / 2)  # Blender's axes (+z up, she looks along -y) → the file's


def rot_of(m):
    """The turn of a matrix, its scale thrown away."""
    return m.to_3x3().normalized().to_quaternion()


# ---- the file -------------------------------------------------------------------------------------------------------
def read_glb(path):
    data = open(path, 'rb').read()
    assert data[:4] == b'glTF', f'{path} is not a .glb'
    n = struct.unpack_from('<I', data, 12)[0]
    J = json.loads(data[20:20 + n])
    m = struct.unpack_from('<I', data, 20 + n)[0]
    return J, bytearray(data[28 + n:28 + n + m])


def write_glb(path, J, B):
    text = json.dumps(J, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    B = bytes(B) + b'\0' * (-len(B) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(B)))
        f.write(struct.pack('<I4s', len(text), b'JSON') + text)
        f.write(struct.pack('<I4s', len(B), b'BIN\0') + B)


def floats(J, B, i):
    """An accessor's floats, in rows."""
    a = J['accessors'][i]
    v = J['bufferViews'][a['bufferView']]
    w = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
    at = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    step = v.get('byteStride', 4 * w)
    return [struct.unpack_from(f'<{w}f', B, at + k * step) for k in range(a['count'])]


def strip(J, B):
    """The cuts a run before this one added are taken off: they are the file's last clips and its last bytes."""
    ours = [a for a in J['animations'] if a['name'] in CUTS]
    if not ours:
        return
    assert all(a['name'] in CUTS for a in J['animations'][-len(ours):]), 'the cuts are not the last clips of the file: it was written by something else since'
    first = min(i for a in ours for s in a['samplers'] for i in (s['input'], s['output']))
    view = min(J['accessors'][i]['bufferView'] for i in range(first, len(J['accessors'])))
    del B[J['bufferViews'][view]['byteOffset']:]
    del J['accessors'][first:], J['bufferViews'][view:], J['animations'][-len(ours):]
    J['scenes'][J.get('scene', 0)].get('extras', {}).pop('cuts', None)


def add(J, B, kind, rows):
    """Floats laid after the file's bytes. → the accessor's number."""
    B.extend(b'\0' * (-len(B) % 4))
    J['bufferViews'].append({'buffer': 0, 'byteOffset': len(B), 'byteLength': 4 * len(rows) * len(rows[0])})
    for r in rows:
        B.extend(struct.pack(f'<{len(r)}f', *r))
    acc = {'bufferView': len(J['bufferViews']) - 1, 'componentType': 5126, 'count': len(rows), 'type': kind}
    if kind == 'SCALAR':  # (a clip's seconds must say their ends)
        acc['min'], acc['max'] = [rows[0][0]], [rows[-1][0]]
    J['accessors'].append(acc)
    return len(J['accessors']) - 1


# ---- her body, from the file ----------------------------------------------------------------------------------------
class Body:
    """Her skeleton as the file has it: each bone's parent, its place and turn in its parent at rest, and in the world."""

    def __init__(self, J, B):
        N = J['nodes']
        self.J = J
        skin = J['skins'][0]
        root = next(i for i, n in enumerate(N) if any(c in skin['joints'] for c in n.get('children', [])) and i not in skin['joints'])
        self.size = N[root].get('scale', [1, 1, 1])[0]  # (her bones' node carries their units: about a centimetre)
        self.at = Vector(N[root].get('translation', (0, 0, 0)))
        assert 'rotation' not in N[root], 'her bones\' node is turned'
        self.parent, self.node, self.order = {}, {}, []
        walk = [(c, None) for c in N[root]['children'] if c in skin['joints']]
        while walk:  # (parents before their children)
            i, p = walk.pop(0)
            name = N[i]['name']
            self.node[name], self.parent[name] = i, p
            self.order.append(name)
            walk += [(c, name) for c in N[i].get('children', [])]
        quat = lambda n: Quaternion((n['rotation'][3], *n['rotation'][:3])) if 'rotation' in n else Quaternion()
        self.rot = {b: quat(N[i]) for b, i in self.node.items()}
        self.off = {b: Vector(N[i].get('translation', (0, 0, 0))) for b, i in self.node.items()}
        self.rest_rot, self.rest_at = self.pose(self.rot, self.off['Hips'])
        # the tip of what she holds, in her hand's own axes: the point of its paint furthest from her wrist
        prims = [p for m in J['meshes'] for p in m['primitives'] if J['materials'][p['material']]['name'] == BLADE]
        self.tip = None
        if prims:
            hand = self.rest_at['RightHand']
            far = max((Vector(p) for p in floats(J, B, prims[0]['attributes']['POSITION'])), key=lambda p: (p - hand).length)
            self.tip = self.rest_rot['RightHand'].inverted() @ (far - hand)

    def pose(self, rot, hips):
        """Every bone's turn and place in the world, from each bone's turn in its parent and the hips' place in theirs."""
        R, P = {}, {}
        for b in self.order:
            p = self.parent[b]
            if p is None:
                R[b], P[b] = rot[b], self.at + hips * self.size
            else:
                R[b], P[b] = R[p] @ rot[b], P[p] + R[p] @ self.off[b] * self.size
        return R, P

    def tip_at(self, R, P):
        return P['RightHand'] + R['RightHand'] @ self.tip


# ---- Mixamo's clip --------------------------------------------------------------------------------------------------
def mixamo(file):
    """One of Mixamo's files. → its armature (as it came: centimetres, lying on its back; read through its matrix)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(RAW, file + '.fbx'), automatic_bone_orientation=False)
    bpy.context.scene.render.fps = FPS
    return next(o for o in bpy.data.objects if o.type == 'ARMATURE')


def rest_of(rig):
    """Mixamo's bones at rest in the world, in the file's axes: their turns and where their heads are, m."""
    W = rig.matrix_world
    name = lambda b: b.name.split(':')[-1]
    return ({name(b): TO_GLTF @ rot_of(W @ b.matrix_local) for b in rig.data.bones},
            {name(b): TO_GLTF @ (W @ b.head_local) for b in rig.data.bones})


def sample(rig, frame):
    """The same at a frame of its clip (a part of a frame too: the clip is played faster or slower)."""
    bpy.context.scene.frame_set(int(math.floor(frame)), subframe=frame - math.floor(frame))
    W = rig.matrix_world
    name = lambda b: b.name.split(':')[-1]
    return ({name(b): TO_GLTF @ rot_of(W @ b.matrix) for b in rig.pose.bones},
            {name(b): TO_GLTF @ (W @ b.head) for b in rig.pose.bones})


def fit(body, m_at):
    """How her rest is turned onto Mixamo's, bone by bone (AIM), in the world."""
    C = {}
    for b, to in AIM.items():
        hers = (body.rest_at[to] - body.rest_at[b]).normalized()
        theirs = (m_at[MAP[to]] - m_at[MAP[b]]).normalized()
        C[b] = hers.rotation_difference(theirs)
    for b, like in LIKE.items():
        C[b] = C[like]
    return C


def carry(body, name):
    """
    A cut on her bones: frame by frame, each bone's turn in its parent and the hips' place in theirs (the file's own
    units). The source's frames begin..hit are laid over the first AT of the clip, hit..end over the rest.
    """
    T = CUTS[name]
    rig = mixamo(T['file'])
    m_rot, m_at = rest_of(rig)
    C = fit(body, m_at)
    n = round(T['secs'] * FPS) + 1
    turn = Quaternion((0, 1, 0), math.radians(T['turn']))
    # (her legs are as long as Mixamo's but her hips' bone sits higher over them: how far the hips go from their rest is
    # carried by the legs' size, not by the bone's height, or her feet would leave the floor in a crouch)
    k = body.rest_at['LeftUpLeg'].y / m_at['LeftUpLeg'].y
    frames, ways = [], []
    for i in range(n):
        s = i / (n - 1)
        f = T['begin'] + (T['hit'] - T['begin']) * s / AT if s < AT else T['hit'] + (T['end'] - T['hit']) * (s - AT) / (1 - AT)
        R, P = sample(rig, f)
        world = {}
        for b in body.order:
            if b in MAP:
                world[b] = turn @ R[MAP[b]] @ m_rot[MAP[b]].inverted() @ C.get(b, Quaternion()) @ body.rest_rot[b]
            else:
                world[b] = world[body.parent[b]] @ body.rot[b]
        frames.append({b: (world[body.parent[b]].inverted() @ world[b] if body.parent[b] else world[b]) for b in body.order})
        ways.append((P['Hips'], (P['LeftFoot'] + P['RightFoot']) / 2))
    # her hips: over the middle of her feet as the cut begins; what the clip travels from its first frame to its last
    # is taken out evenly (the Sim moves her, never a clip: mixamo-rig.py's `home`), its sway and its step in stay
    (h0, mid), h1 = ways[0], ways[-1][0]
    hips = []
    for i, (h, _) in enumerate(ways):
        way = (h - h0) - (h1 - h0) * i / (n - 1)
        p = turn @ (Vector((h0.x - mid.x + way.x, 0, h0.z - mid.z + way.z)) * k)
        p.y = body.rest_at['Hips'].y + (h.y - m_at['Hips'].y) * k
        hips.append(p)
    # her feet on the floor: the clip is lifted or lowered whole, so that her lowest foot stands, over the clip, as
    # low as her feet stand at rest (bone by bone the two bodies' ankles differ by a centimetre or two)
    low = min(min(body.pose(fr, (h - body.at) / body.size)[1][b].y - body.rest_at[b].y for b in FEET) for fr, h in zip(frames, hips))
    hips = [(h - Vector((0, low, 0)) - body.at) / body.size for h in hips]
    last = {}
    for fr in frames:  # (the same turn, the short way round from the frame before)
        for b, q in fr.items():
            if b in last and last[b].dot(q) < 0:
                q.negate()
            last[b] = q
    return frames, hips


def top_of(body, frames, hips):
    """
    Where the cut itself begins, as a share of the clip: the knee of her hand's way up to the blow. Before it the hand
    goes slowly (the wind-up), after it fast (the cut): the knee is the frame at which the way gone so far lags most
    behind an even pace from the clip's start to the blow. (No number to choose: a speed's threshold picked another
    frame for every clip. Her old `attack` gives 0.28 by this rule; client/cut-curve.js took 0.22 for it by eye.)
    """
    poses = [body.pose(fr, h) for fr, h in zip(frames, hips)]
    hand = [P['RightHand'] for _, P in poses]
    gone = [0.0]
    for a, b in zip(hand, hand[1:]):
        gone.append(gone[-1] + (b - a).length)
    hit = AT * (len(frames) - 1)
    at_hit = gone[int(hit)] + (gone[int(hit) + 1] - gone[int(hit)]) * (hit - int(hit))
    knee = max(range(1, int(hit) + 1), key=lambda i: at_hit * i / hit - gone[i])
    return knee / (len(frames) - 1), [body.tip_at(R, P) for R, P in poses]


def main():
    J, B = read_glb(FILE)
    strip(J, B)
    body = Body(J, B)
    assert all(b in body.node for b in MAP), f'{CLS}: not Meshy\'s bones: {sorted(set(MAP) - set(body.node))}'
    marks = {}
    for name, T in CUTS.items():
        frames, hips = carry(body, name)
        top, tips = top_of(body, frames, hips)
        marks[name] = {'hit': AT, 'top': round(top, 3)}
        n = len(frames)
        times = add(J, B, 'SCALAR', [(i / FPS,) for i in range(n)])
        chans, samps = [], []

        def channel(bone, path, kind, rows):
            samps.append({'input': times, 'interpolation': 'LINEAR', 'output': add(J, B, kind, rows)})
            chans.append({'sampler': len(samps) - 1, 'target': {'node': body.node[bone], 'path': path}})

        channel('Hips', 'translation', 'VEC3', [tuple(h) for h in hips])
        for b in body.order:  # (every bone, one that stands still too: a bone a clip leaves out goes back to its rest in the page)
            channel(b, 'rotation', 'VEC4', [(fr[b].x, fr[b].y, fr[b].z, fr[b].w) for fr in frames])
        J['animations'].append({'name': name, 'channels': chans, 'samplers': samps})
        hit = tips[round(AT * (n - 1))]
        print(f'  {name}: {T["file"]}.fbx f{T["begin"]}..{T["hit"]}..{T["end"]} → {n - 1} frames, {T["secs"]} s; top {top:.3f}; the tip at the blow {hit.x:+.2f} {hit.y:.2f} {hit.z:+.2f} (left, up, ahead)')
    J['buffers'][0]['byteLength'] = len(B) + (-len(B) % 4)
    J['scenes'][J.get('scene', 0)].setdefault('extras', {})['cuts'] = json.dumps(marks)
    write_glb(FILE, J, B)
    print(f'{os.path.relpath(FILE, ROOT)}: {len(J["animations"])} clips ({", ".join(a["name"] for a in J["animations"])}), {os.path.getsize(FILE) / 1024:.0f} KB')
    print('  cuts', json.dumps(marks))


if __name__ == '__main__':
    main()
