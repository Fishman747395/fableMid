# The skin of tools/blender/mon-rig.py: whose bone each vertex is (the weights), and the mouth cut open.
#   weights  the model is a crust of loose flakes of fur: nothing can be asked of its surface. Its volume is filled
#            with small cubes, and a vertex belongs to a bone by how far it is from it THROUGH the body (not through
#            the air: a leg does not take the belly beside it), shared with the bones next to its nearest one
#   mouth    the model comes with its mouth shut, in one piece: it is cut along the lips, given a palate, a tongue
#            and teeth, and a strip of the picture for their colours
# Units: metres.
import math
import bmesh
import numpy as np
from mathutils import Vector
from mon_rig_kinds import BONES
from mon_rig_pose import track

VOXEL = 0.0125  # m: the side of a cube the body is filled with
REACH = 0.5  # m: a bone has no say over a vertex farther than this through the body
SOFT = 0.035  # m: how gently one bone hands the skin over to the next (more: wider, softer bends)
EVEN = 14  # times the weights are evened out along the mesh's edges (a flake of fur must not be torn between two bones)
THICK = 0.12  # m: flesh this thick over its bone is evened out fully (a flank), thinner flesh less (a leg keeps its joints)
EVEN_LEAST = 0.2  # the part of the evening the thinnest flesh still gets
KIN = 2  # a vertex is shared only by bones this many joints or fewer from its nearest bone
LEAST = 0.03  # a bone's share of a vertex under this is dropped
MOST = 4  # bones a vertex at most (what three.js skins with)

SIZE = 1.0  # the size the metres above now stand at


def size(s):
    """The metres above are the wolf's: a kind `s` times its size has them `s` times as long (the same count of cubes,
    a joint bent as softly for its size)."""
    global VOXEL, REACH, SOFT, THICK
    VOXEL, REACH, SOFT, THICK = VOXEL * s, REACH * s, SOFT * s, THICK * s


# The mouth: the model comes with its mouth shut, in one piece. It is cut open along the lips' plane (the kind's
# `mouth`: the lips' front and the two corners), given a palate, a tongue and teeth, and a strip of the picture.
MOUTH = {
    'wide': 0.03,  # m: the cut reaches this far past a corner sideways, and past the lips' front
    'deep': 0.04,  # m: faces this near the plane are tried
    'gap': 0.0002,  # m: the two lips stand this far off the plane (they must not be one place: each has its own bone)
    'hinge': 0.3,  # the part of the mouth's length, from its corners, over which the lower lip becomes wholly the jaw's
    'inset': (0.16, 0.22),  # the teeth and the fangs stand this much farther in still (shut, none may show through a lip)
    'in': 0.86,  # the palate and the tongue: the cut's outline made this much smaller (they lie inside the lips)
    'teeth': (0.009, 0.0025, 0.0045),  # m: one every so far along the lip, half its thickness, its length
    'fangs': (0.004, 0.009, 0.012, 0.74, 0.86),  # m: half thickness, the upper's length, the lower's; where along the mouth (0 the corners, 1 the front)
    'strip': 32,  # px of the picture's foot given to the mouth's colours (the rest is squeezed a little)
    'colours': ((0.36, 0.07, 0.08), (0.93, 0.9, 0.78), (0.1, 0.02, 0.03)),  # the flesh, the teeth, the throat
}


# ---------------------------------------------------------------------------------------------------------------
# the mouth

def open_mouth(ob, M):
    """Cuts the shut mouth open along the lips, puts a palate with teeth over the cut and a tongue with teeth under
    it, and paints them. Every vertex of the muzzle is marked in the mesh's `part`: 1 the palate's (the head's
    alone), 2 the tongue's (the jaw's alone), 3 the lower lip and chin (the jaw's), 4 the upper lip (never the jaw's)."""
    me = ob.data
    front, left, right = (Vector(M[k]) for k in ('front', 'left', 'right'))
    mid = (left + right) / 2
    a, b = (front - mid).normalized(), (left - right).normalized()
    n = a.cross(b).normalized()
    if n.z < 0:
        n = -n
    reach = (front - mid).length
    long, wide = reach + MOUTH['wide'], (left - right).length / 2 + MOUTH['wide']
    flat = lambda p: ((p - mid).dot(a), (p - mid).dot(b), (p - mid).dot(n))
    within = lambda p, deep: (lambda u, v, w: 0 <= u <= long and abs(v) <= wide and abs(w) <= deep)(*flat(p))
    sag = lambda p: n * track([(u * reach, d, 's') for u, d in M['sag']], (p - mid).dot(a))  # the lips' line under the plane

    bm = bmesh.new()
    bm.from_mesh(me)
    part = bm.verts.layers.int.new('part')
    uv = bm.loops.layers.uv.active
    for v in bm.verts:  # the lips' curve laid flat on the plane for the cut (and bent back after it)
        v.co += sag(v.co)
    faces = [f for f in bm.faces if within(f.calc_center_median(), MOUTH['deep'])]
    geom = set(faces) | {e for f in faces for e in f.edges} | {v for f in faces for v in f.verts}
    cut = bmesh.ops.bisect_plane(bm, geom=list(geom), dist=1e-5, plane_co=mid, plane_no=n, clear_inner=False, clear_outer=False)['geom_cut']
    lips = [e for e in cut if isinstance(e, bmesh.types.BMEdge) and all(within(v.co, 1e-3) for v in e.verts)]
    bmesh.ops.split_edges(bm, edges=lips)
    outline = []
    for v in bm.verts:
        if not v.link_faces or not within(v.co, MOUTH['deep']):
            continue
        side = sum(flat(f.calc_center_median())[2] for f in v.link_faces)
        v[part] = 4 if side > 0 else 3
        if within(v.co, 1e-4):
            outline.append(flat(v.co)[:2])
            v.co += n * math.copysign(MOUTH['gap'], side)
    # the cut's outline: the hull of its points, made a little smaller
    hull = hull_of(outline)
    cu, cv = sum(p[0] for p in hull) / len(hull), sum(p[1] for p in hull) / len(hull)
    small = lambda u, v, k: (cu + (u - cu) * k, cv + (v - cv) * k)
    at = lambda u, v, w: mid + a * u + b * v + n * w
    us = (1 / 6, 0.5, 5 / 6)
    vs = MOUTH['strip'] / 2 / me_picture(me).size[1]

    def face(points, colour, who, towards):
        f = bm.faces.new([bm.verts.new(p) for p in points])
        f.normal_update()
        if f.normal.dot(towards) < 0:
            f.normal_flip()
        for v in f.verts:
            v[part] = who
        for l in f.loops:
            l[uv].uv = (us[colour], vs)

    def tooth(u, v, half, length, who, up):
        """A three-sided spike standing on the palate (pointing down) or on the tongue (up)."""
        base = [at(u + half * math.cos(t), v + half * math.sin(t), -up * MOUTH['gap'] * 2) for t in (0.5, 2.6, 4.7)]
        tip = at(u, v, up * length)
        for i in range(3):
            p, q = base[i], base[(i + 1) % 3]
            face([p, q, tip], 1, who, (p + q) / 2 - at(u, v, 0))

    every, half, length = MOUTH['teeth']
    fang_half, fang_up, fang_low, where_up, where_low = MOUTH['fangs']
    rim = along(hull, every)
    for who, up in ((1, 1), (2, -1)):  # the palate looks down, the tongue up; each lies a little inside its own lip
        ring = [at(*small(u, v, MOUTH['in']), up * MOUTH['gap'] * 2) for u, v in rim]
        for p, q in zip(ring, ring[1:] + ring[:1]):
            face([p, q, at(cu, cv, up * MOUTH['gap'] * 2)], 2 if who == 1 else 0, who, n * -up)
        fang = (where_up if who == 1 else where_low) * reach
        for side in (-1, 1):  # a fang each side: the rim's point nearest to its place along the mouth
            u, v = min((p for p in rim if p[1] * side > 0), key=lambda p: abs(p[0] - fang))
            tooth(*small(u, v, MOUTH['in'] - MOUTH['inset'][1]), fang_half, fang_up if who == 1 else fang_low, who, -up)
        for u, v in rim:
            if u > 0.3 * reach:  # (no teeth by the corners: the cheeks close over them)
                tooth(*small(u, v, MOUTH['in'] - MOUTH['inset'][0]), half, length, who, -up)
    for v in bm.verts:
        v.co -= sag(v.co)
    bm.to_mesh(me)
    bm.free()
    paint_mouth(me)


def mouth_weights(ob, V, W, K):
    """The mouth's vertices given to the head and the jaw by their marks (open_mouth): they lie against one another,
    so nothing can be asked of the body's cubes there."""
    part = np.empty(len(V), np.int32)
    ob.data.attributes['part'].data.foreach_get('value', part)
    ob.data.attributes.remove(ob.data.attributes['part'])
    names = [b[0] for b in BONES]
    head, jaw = names.index('head'), names.index('jaw')
    M = K['mouth']
    mid = (np.array(M['left']) + np.array(M['right'])) / 2
    a = np.array(M['front']) - mid
    u = ((V - mid) @ a) / (a @ a)  # 0 at the corners, 1 at the lips' front
    W = W.copy()
    W[part == 4, jaw] = 0
    low = part == 3  # the lower lip: wholly the jaw's a little way before the corners, by the corners as the cubes say
    full = np.clip(u[low] / MOUTH['hinge'], 0, 1)[:, None]
    W[low] = W[low] * (1 - full) + np.eye(len(BONES))[jaw] * full
    W[part == 1] = np.eye(len(BONES))[head]
    W[part == 2] = np.eye(len(BONES))[jaw]
    return few(W / W.sum(1, keepdims=True))


def hull_of(points):
    """The convex outline of points on a plane, in order round it."""
    pts = sorted(set((round(u, 5), round(v, 5)) for u, v in points))
    cross = lambda o, p, q: (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0])
    out = []
    for run in (pts, pts[::-1]):
        half = []
        for p in run:
            while len(half) >= 2 and cross(half[-2], half[-1], p) <= 0:
                half.pop()
            half.append(p)
        out += half[:-1]
    return out


def along(outline, every):
    """Points every so far along a closed outline."""
    out, left = [], 0.0
    for p, q in zip(outline, outline[1:] + outline[:1]):
        d = math.dist(p, q)
        while left < d:
            out.append((p[0] + (q[0] - p[0]) * left / d, p[1] + (q[1] - p[1]) * left / d))
            left += every
        left -= d
    return out


def me_picture(me):
    return next(node.image for mat in me.materials for node in mat.node_tree.nodes if node.type == 'TEX_IMAGE' and node.image)


def paint_mouth(me):
    """The picture squeezed up to leave a strip at its foot for the mouth's colours; every corner's place in it moved."""
    img = me_picture(me)
    w, h = img.size
    k = MOUTH['strip']
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)  # (rows from the foot up)
    rows = (np.arange(h - k) + 0.5) * h / (h - k) - 0.5
    lo = np.clip(np.floor(rows).astype(int), 0, h - 1)
    hi = np.clip(lo + 1, 0, h - 1)
    f = (rows - np.floor(rows))[:, None, None]
    new = np.ones_like(px)
    new[k:] = px[lo] * (1 - f) + px[hi] * f
    for i, c in enumerate(MOUTH['colours']):
        new[:k, i * w // 3:(i + 1) * w // 3, :3] = c
    img.pixels.foreach_set(new.ravel())
    img.pack()
    uv = np.empty(len(me.loops) * 2)
    me.uv_layers.active.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    part = np.empty(len(me.vertices), np.int32)
    me.attributes['part'].data.foreach_get('value', part)
    corner = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('vertex_index', corner)
    old = (part[corner] != 1) & (part[corner] != 2)
    uv[old, 1] = (k + uv[old, 1] * (h - k)) / h
    me.uv_layers.active.data.foreach_set('uv', uv.ravel())


# ---------------------------------------------------------------------------------------------------------------
# the weights: whose a vertex is

def spots(V, T, step):
    """Points all over the triangles, no farther apart than `step`."""
    A, B, C = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    longest = np.sqrt(np.maximum(((B - A) ** 2).sum(1), np.maximum(((C - B) ** 2).sum(1), ((A - C) ** 2).sum(1))))
    n = np.clip(np.ceil(longest / step).astype(int), 1, 24)
    out = [V]
    for k in np.unique(n):
        a, b, c = A[n == k], B[n == k], C[n == k]
        for i in range(k + 1):
            for j in range(k + 1 - i):
                out.append((a * i + b * j + c * (k - i - j)) / k)
    return np.concatenate(out)


def fill(V, T):
    """The body as cubes: (solid, lo): solid[i, j, k] of the cube whose corner is lo + (i, j, k) * VOXEL."""
    lo = V.min(0) - 2 * VOXEL
    shape = np.ceil((V.max(0) + 2 * VOXEL - lo) / VOXEL).astype(int)
    skin = np.zeros(shape, bool)
    idx = ((spots(V, T, VOXEL * 0.5) - lo) / VOXEL).astype(int)
    skin[idx[:, 0], idx[:, 1], idx[:, 2]] = True
    solid = skin.copy()
    inside = np.ones(shape, bool)
    for ax in range(3):  # inside: skin on both sides of it along every axis (the mesh has holes: no flood would do)
        before = np.logical_or.accumulate(skin, ax)
        after = np.flip(np.logical_or.accumulate(np.flip(skin, ax), ax), ax)
        inside &= before & after
    return solid | inside, lo


def to_segment(P, a, b):
    """Distances from points P to the segment a-b."""
    ab = b - a
    t = np.clip(((P - a) @ ab) / max(ab @ ab, 1e-12), 0, 1)
    return np.linalg.norm(P - (a + t[..., None] * ab), axis=-1)


NEAR = [(i, j, k) for i in (-1, 0, 1) for j in (-1, 0, 1) for k in (-1, 0, 1) if (i, j, k) != (0, 0, 0)]


def cut(n, s):
    """The two slices of an axis of length n that lie `s` apart."""
    return (slice(s, n), slice(0, n - s)) if s > 0 else (slice(0, n + s), slice(-s, n)) if s < 0 else (slice(0, n), slice(0, n))


def through(solid, lo, lines):
    """How far every cube is from a bone (its lines: (a, b, thickness)) going only through the body."""
    INF = np.float32(1e9)
    pts = np.array([p for a, b, _ in lines for p in (a, b)])
    i0 = np.maximum(((pts.min(0) - REACH - lo) / VOXEL).astype(int), 0)
    i1 = np.minimum(((pts.max(0) + REACH - lo) / VOXEL).astype(int) + 1, solid.shape)
    box = solid[i0[0]:i1[0], i0[1]:i1[1], i0[2]:i1[2]]
    grid = np.stack(np.meshgrid(*[np.arange(i0[a], i1[a]) for a in range(3)], indexing='ij'), -1)
    C = lo + (grid + 0.5) * VOXEL
    air = ~box
    d = np.full(box.shape, INF, np.float32)
    for a, b, thick in lines:
        # from the bone's own line outwards, cube to cube; its thickness is taken off at the end (not given at the
        # start: flesh the other side of a wall would be the bone's own)
        e = to_segment(C, np.array(a), np.array(b)).astype(np.float32)
        seed = (e < VOXEL * 1.8) & box
        if not seed.any():  # a bone in the air (an ear's): the cube nearest it
            seed = e == e[box].min()
        one = np.where(seed, e, INF)
        for _ in range(int((REACH + thick) / VOXEL * 1.6)):
            before = one.sum(dtype=np.float64)
            for off in NEAR:
                L = np.float32(VOXEL * math.sqrt(off[0] ** 2 + off[1] ** 2 + off[2] ** 2))
                to, frm = zip(*[cut(one.shape[a], off[a]) for a in range(3)])
                np.minimum(one[to], one[frm] + L, out=one[to])
            one[air] = INF
            if one.sum(dtype=np.float64) == before:
                break
        d = np.minimum(d, np.where(one < 1e8, np.maximum(one - thick, 0), INF))
    full = np.full(solid.shape, INF, np.float32)
    full[i0[0]:i1[0], i0[1]:i1[1], i0[2]:i1[2]] = d
    return full


def at_vertices(d, solid, lo, V):
    """A field of the cubes read at the vertices: between the eight cubes round each, the solid ones only."""
    g = (V - lo) / VOXEL - 0.5
    i = np.floor(g).astype(int)
    f = g - i
    total = np.zeros(len(V))
    share = np.zeros(len(V))
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                j = np.clip(i + (dx, dy, dz), 0, np.array(solid.shape) - 1)
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2]) + 1e-6
                ok = solid[j[:, 0], j[:, 1], j[:, 2]] & (d[j[:, 0], j[:, 1], j[:, 2]] < 1e8)
                total += np.where(ok, w * d[j[:, 0], j[:, 1], j[:, 2]], 0)
                share += np.where(ok, w, 0)
    return np.where(share > 0, total / np.maximum(share, 1e-9), 1e9)


def even(W, V, T, by):
    """The weights evened out along the edges, each vertex as much as `by` says (0..1); vertices at one place get
    the same weights (else the skin would open there)."""
    one, first, E, _ = edges_of(V, T)
    w, by = W[first], by[first, None]
    n = np.zeros(len(w))
    np.add.at(n, E.ravel(), 1)
    for _ in range(EVEN):
        s = np.zeros_like(w)
        np.add.at(s, E[:, 0], w[E[:, 1]])
        np.add.at(s, E[:, 1], w[E[:, 0]])
        w = w + by * np.where(n[:, None] > 0, s / np.maximum(n, 1)[:, None] - w, 0)
    return w[one]


def kin(far):
    """K[a, b]: bone b is no more than `far` joints from bone a in the skeleton."""
    names = [b[0] for b in BONES]
    K = np.eye(len(BONES), dtype=bool)
    for n, (_, parent, _, _) in enumerate(BONES):
        if parent:
            K[n, names.index(parent)] = K[names.index(parent), n] = True
    step = K.copy()
    for _ in range(far - 1):
        K = (K.astype(int) @ step.astype(int)) > 0
    return K


def weigh(V, T, K):
    """W[vertex, bone]: each vertex shared between the bones nearest it through the body, at most MOST of them."""
    J = K['joints']
    solid, lo = fill(V, T)
    open_ = solid.copy()
    walls = K.get('walls', [])
    for wall in walls:  # a wall in the flesh no distance passes
        idx = ((spots(np.array(wall, float), np.array([[0, 1, 2], [0, 2, 3]]), VOXEL * 0.4) - lo) / VOXEL).astype(int)
        idx = idx[((idx >= 0) & (idx < solid.shape)).all(1)]
        open_[idx[:, 0], idx[:, 1], idx[:, 2]] = False
    S = V.copy()  # where each vertex reads the cubes: one by a wall, a cube's side away from it on its own side
    for wall in walls:
        q = np.array(wall, float)
        e1, e2 = q[1] - q[0], q[3] - q[0]
        nn = np.cross(e1, e2) / np.linalg.norm(np.cross(e1, e2))
        d = (V - q[0]) @ nn
        s, t = ((V - q[0]) @ e1) / (e1 @ e1), ((V - q[0]) @ e2) / (e2 @ e2)
        near = (np.abs(d) < VOXEL) & (s >= 0) & (s <= 1) & (t >= 0) & (t <= 1)
        S[near] += (nn * (np.sign(d) * (VOXEL - np.abs(d)))[:, None])[near]
    D = np.empty((len(V), len(BONES)))
    for n, (bone, _, end, thick) in enumerate(BONES):
        lines = [(J[bone], J[end], thick * K.get('size', 1))] + [(a, b, t) for who, a, b, t in K.get('flesh', []) if who == bone]
        field = through(open_, lo, lines)
        D[:, n] = at_vertices(field, open_, lo, S)
        lost = D[:, n] > 1e8  # (its reading place fell out of the body: read where it is)
        D[lost, n] = at_vertices(field, open_, lo, V[lost])
        if bone in K.get('only', {}):  # (an ear has no say over the mane behind it)
            D[D[:, n] > K['only'][bone], n] = 1e9
    W = np.exp(-(D - D.min(1, keepdims=True)) / SOFT)
    W *= kin(KIN)[D.argmin(1)]  # (only the bones next to its nearest one: the tail's end has no say over the rump)
    deep = (D + np.array([b[3] for b in BONES]) * K.get('size', 1)).min(1)  # m from the vertex to the nearest bone's line
    W = even(W, V, T, np.clip(deep / THICK, EVEN_LEAST, 1) * 0.7)
    return few(W), solid, lo


def few(W):
    """At most MOST bones a vertex, none with a share under LEAST."""
    W = np.where(W < np.sort(W, 1)[:, [-MOST]], 0, W)
    W /= W.sum(1, keepdims=True)
    W[W < LEAST] = 0
    return W / W.sum(1, keepdims=True)


def edges_of(V, T):
    """The mesh's edges between its places (the file's mesh is split at every seam of its picture: vertices at one
    place are one): (the place of each vertex, a vertex of each place, the edges as pairs of places, their lengths)."""
    _, first, one = np.unique(np.round(V, 5), axis=0, return_index=True, return_inverse=True)
    one = one.ravel()
    E = np.unique(np.sort(one[np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])], 1), axis=0)
    E = E[E[:, 0] != E[:, 1]]
    return one, first, E, np.linalg.norm(V[first][E[:, 0]] - V[first][E[:, 1]], axis=1)


def strain(V, W, E, rest, poses):
    """Each edge's length in every frame of every clip, over its length at rest: (the most, the least)."""
    most, least = np.ones(len(E)), np.ones(len(E))
    for G in poses:
        P = skinned(V, W, G)
        ratio = np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1) / rest
        most, least = np.maximum(most, ratio), np.minimum(least, ratio)
    return most, least


def skinned(V, W, G):
    """The vertices where a pose carries them: what three.js will do with these weights."""
    M = np.array([np.array(G[b[0]]) for b in BONES])  # bone, 4, 4
    Vh = np.concatenate([V, np.ones((len(V), 1))], 1)
    out = np.zeros((len(V), 3))
    for n in np.nonzero(W.any(0))[0]:
        out += W[:, [n]] * (Vh @ M[n].T)[:, :3]
    return out
