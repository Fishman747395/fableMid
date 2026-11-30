# The poses of tools/blender/mon-rig.py: a clip's channels at a moment (mon_rig_kinds.py), and the skeleton they give.
# Plain arithmetic on mathutils; nothing of Blender's scene is touched here.
import math
from mathutils import Matrix, Quaternion, Vector
from mon_rig_kinds import BONES, FPS, FRAME, LEGS

FLOOR = 0.03  # m: a foot's ball is never lower than this (nor than where it stands in the model)


def ease(x, how):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x) if how == 's' else x * x if how == 'in' else 1 - (1 - x) ** 2 if how == 'out' else x


def track(keys, t):
    if t <= keys[0][0]:
        return keys[0][1]
    for a, b in zip(keys, keys[1:]):
        if t <= b[0]:
            return a[1] + (b[1] - a[1]) * ease((t - a[0]) / (b[0] - a[0]), b[2])
    return keys[-1][1]


def stride(p, S):
    """A foot at the part p (0..1, from when it lands) of its stride: (m behind its middle, m up, heel, toe)."""
    reach = S['stride'] * S['duty']  # m the ground goes back under a standing foot
    if p < S['duty']:
        s = p / S['duty']
        return reach * (s - 0.5), 0.0, S['push'] * ease((s - 0.6) / 0.4, 's'), 0.0
    q = (p - S['duty']) / (1 - S['duty'])
    m = S['carry'] * reach * (1 - S['duty']) / S['duty']  # (its speed over the ground as it leaves and lands)
    back = (2 * q ** 3 - 3 * q * q + 1) * reach / 2 + (q ** 3 - 2 * q * q + q) * m - (-2 * q ** 3 + 3 * q * q) * reach / 2 + (q ** 3 - q * q) * m
    heel = S['push'] * (1 - ease(q / 0.5, 's')) + S['fold'] * math.sin(math.pi * q) ** 2 * (1 - 0.5 * q) - 0.2 * ease((q - 0.75) / 0.25, 's') * (1 - ease((q - 0.92) / 0.08, 'lin'))
    return back, S['lift'] * math.sin(math.pi * q) ** 0.8, heel, 0.5 * max(heel, 0)


def channels(clip, t):
    ch = {}
    u = t / clip['len']
    for who, what, mid, swing, times, at in clip.get('waves', []):
        ch[who, what] = ch.get((who, what), 0) + mid + swing * math.cos(2 * math.pi * (times * u - at))
    for key, keys in clip.get('keys', {}).items():
        ch[key] = ch.get(key, 0) + track(keys, t)
    S = clip.get('steps')
    for leg, land in (S['land'].items() if S else []):
        back, up, heel, toe = stride((u - land) % 1.0, S)
        for what, v in (('f', -back), ('z', up), ('heel', heel), ('toe', toe)):
            ch[leg, what] = ch.get((leg, what), 0) + v
    return ch


def turn(p=0, y=0, r=0):
    return Matrix.Rotation(y, 4, 'Z') @ Matrix.Rotation(-p, 4, 'X') @ Matrix.Rotation(r, 4, 'Y')


def about(point, R):
    return Matrix.Translation(point) @ R @ Matrix.Translation(-Vector(point))


def heading(J, bone):
    """The way a bone points seen from above, as a turn from the model's front (a tail's bone: from its back)."""
    end = next(b[2] for b in BONES if b[0] == bone)
    d = Vector(J[end]) - Vector(J[bone])
    return math.atan2(d.x, -d.y) if d.y < 0 else math.atan2(-d.x, d.y)


def pose(K, ch):
    """G[bone]: the 4×4 that takes a point of the model as it stands to where the bone carries it in this pose."""
    J = {k: Vector(v) for k, v in K['joints'].items()}
    get = lambda who, what: ch.get((who, what), 0.0)
    legged = {b for leg in LEGS.values() for b in leg[1:5]}
    G = {}
    for bone, parent, _, _ in BONES:
        if bone in legged:
            continue
        F = Matrix.Rotation(heading(K['joints'], FRAME[bone]), 4, 'Z') if bone in FRAME else Matrix.Identity(4)
        M = about(J[bone], F @ turn(get(bone, 'p'), get(bone, 'y'), get(bone, 'r')) @ F.inverted())
        if parent is None:
            M = Matrix.Translation((get(bone, 'x'), -get(bone, 'f'), get(bone, 'z'))) @ M
        G[bone] = (G[parent] @ M) if parent else M
    for leg, (parent, upper, lower, foot, toes, tip) in LEGS.items():
        A0, B0, C0, D0 = J[upper], J[lower], J[foot], J[toes]
        ride = get(leg, 'ride')
        body = Quaternion().slerp(G[parent].to_quaternion(), ride).to_matrix()  # how much of the body's turn the leg takes
        Rfoot = body @ Matrix.Rotation(get(leg, 'heel'), 3, 'X')
        Rtoes = body @ Matrix.Rotation(get(leg, 'toe'), 3, 'X')
        D1 = D0.lerp(G[parent] @ D0, ride) + Vector((get(leg, 'x'), -get(leg, 'f'), get(leg, 'z')))
        D1.z = max(D1.z, min(D0.z, FLOOR * K.get('size', 1)))  # (a foot carried by a falling body does not go into the ground)
        A1 = G[parent] @ A0
        Rup, Rlow, C1 = two_bones(A0, B0, C0, A1, D1 - Rfoot @ (D0 - C0), body)
        B1 = A1 + Rup @ (B0 - A0)
        D1 = C1 + Rfoot @ (D0 - C0)
        for bone, at, R, rest in ((upper, A1, Rup, A0), (lower, B1, Rlow, B0), (foot, C1, Rfoot, C0), (toes, D1, Rtoes, D0)):
            G[bone] = Matrix.Translation(at) @ R.to_4x4() @ Matrix.Translation(-rest)
    return G


def two_bones(A0, B0, C0, A1, C1, base):
    """A leg's two bones (A-B-C as it stands) with its top at A1, reaching for C1: their turns, and where it reaches."""
    u0, l0, d0 = B0 - A0, C0 - B0, C0 - A0
    t = C1 - A1
    l1, l2 = u0.length, l0.length
    d = min(max(t.length, abs(l1 - l2) + 1e-4), (l1 + l2) * 0.999)  # (never quite straight: a straight knee snaps)
    way = t.normalized()
    R1 = (base @ d0).rotation_difference(way).to_matrix() @ base
    n = R1 @ u0.cross(l0).normalized()  # the knee's axis
    a0 = u0.angle(d0)
    a1 = math.acos(min(1, max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
    Rup = Matrix.Rotation(-(a1 - a0), 3, n) @ R1
    B1 = A1 + Rup @ u0
    C = A1 + way * d
    Rlow = (Rup @ l0).rotation_difference(C - B1).to_matrix() @ Rup
    return Rup, Rlow, C


def frames(clip):
    return int(round(clip['len'] * FPS))


def all_poses(K):
    return {name: [pose(K, channels(clip, f / FPS)) for f in range(frames(clip) + 1)] for name, clip in K['clips'].items()}
