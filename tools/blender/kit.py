# The kit for building the game's 3D models from code in Blender (`pip install bpy`): flat-colour materials, rounded shapes
# (tubes, plates, balls, boxes), each bound whole to one bone, an armature, clips, and the export to .glb.
# A model script (tools/blender/traffic.py, hypercar.py) describes its shapes (and a creature's bones and poses) with it. Blender is Z up and a model
# looks along -Y (its right is -X); glTF turns that into Y up, +Z.
# Sizes are given in "body units": a man whose head bone ends at 1.85. Body(k) scales them all by k to the model's real height.
import math
import os

import bpy
import bmesh  # (after bpy: it comes with it)
from mathutils import Matrix, Quaternion, Vector

FPS = 30
TAU = 2 * math.pi
# degrees: where two faces meet at more than this the edge is hard, less — shaded as one round surface. The look of the
# game's models is 30: a chunky round part (a limb of 8–10 sides, a tree's crown) shows its facets and catches the light
# plane by plane, a big gentle surface (a car's bonnet, a face) stays smooth. Tried: 50 (all smooth) made the trees and
# the beasts look like balloons; 0 (all flat) made a car's panels look dented. KIT_SHARP=<degrees> to try another.
SHARP = float(os.environ.get('KIT_SHARP', 30))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


# ---------- materials (flat colours, as the rest of the game)
def srgb(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def mat(name, hex_rgb, rough=0.6, glow=0.0):
    """glow: emission strength (eyes, runes). No metal: the game has no reflections, metal looks black."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*srgb(hex_rgb), 1)
    b.inputs['Roughness'].default_value = rough
    if glow:
        b.inputs['Emission Color'].default_value = (*srgb(hex_rgb), 1)
        b.inputs['Emission Strength'].default_value = glow
    return m


def frame(f, up):
    """Two axes across the direction f: for an upright part, built up or down, s = +X and u = +Y (an angle of 0° is the model's
    left, 90° its back, 180° its right, 270° its front); else s is sideways and u as near `up` as it gets."""
    if abs(f.z) > 0.9:
        return Vector((1, 0, 0)), Vector((0, 1, 0))
    s = f.cross(Vector(up))
    if s.length < 1e-4:
        s = f.cross(Vector((0, 1, 0)))
    s.normalize()
    return s, s.cross(f)


def smooth(a, b, x):
    """0 at a, 1 at b, eased between (a may be above b)."""
    q = max(0.0, min(1.0, (x - a) / (b - a)))
    return q * q * (3 - 2 * q)


class Body:
    """The mesh being built: every shape is bound whole to one bone (bones do not bend). k: body units → metres."""

    def __init__(self, k, materials, detail=1.0):
        """detail: a share of the segments round every round shape (fewer triangles for a monster seen small and many times)."""
        self.k = k
        self.detail = detail
        self.M = materials
        self.order = list(materials)
        self.verts, self.faces, self.mats, self.groups = [], [], [], []

    def add(self, bone, m, pts, fs, groups=None):
        """groups: a bone for each point, when the shape is bound to more than one (a bowstring: its ends to the bow, its middle
        to the nock — it stretches as the nock is drawn). A point's entry may also be ((bone, weight), ...), weights summing
        to 1: it moves with several bones at once (a skirt's hem between the two legs)."""
        o = len(self.verts)
        self.verts.extend(Vector(p) * self.k for p in pts)
        for f in fs:
            self.faces.append(tuple(i + o for i in f))
            self.mats.append(self.order.index(m))
        self.groups.extend(groups or [bone] * len(pts))

    def loft(self, bone, m, path, n=12, arc=None, shell=0.015, up=(0, 0, 1), groups=None, square=2.0):
        """A tube through `path` [(point, rx, ry)], its ends closed. With arc=(a0, a1) degrees, only that part of the round, as a
        curved plate `shell` thick (armour, a pelvis). square: the section's shape — 2 an ellipse, more a rounded box (a car's
        body, ~4)."""
        path = [(Vector(p), rx, ry) for p, rx, ry in path]
        s, u = frame((path[-1][0] - path[0][0]).normalized(), up)
        n = self.seg_count(n, 2 if arc else 4)
        e = 2 / square

        def cos_(a):
            return math.copysign(abs(math.cos(a)) ** e, math.cos(a))

        def sin_(a):
            return math.copysign(abs(math.sin(a)) ** e, math.sin(a))
        if arc:
            a0, a1 = (math.radians(a) for a in arc)
            angs = [a0 + (a1 - a0) * i / n for i in range(n + 1)]
            k = len(angs)
            outer = [c + s * rx * cos_(a) + u * ry * sin_(a) for c, rx, ry in path for a in angs]
            inner = [c + s * (rx - shell) * cos_(a) + u * (ry - shell) * sin_(a) for c, rx, ry in path for a in angs]
            O = lambda i, j: i * k + j  # noqa: E731
            I = lambda i, j: len(path) * k + i * k + j  # noqa: E731
            fs = []
            for i in range(len(path) - 1):
                for j in range(k - 1):
                    fs.append((O(i, j), O(i, j + 1), O(i + 1, j + 1), O(i + 1, j)))
                    fs.append((I(i, j), I(i + 1, j), I(i + 1, j + 1), I(i, j + 1)))
                fs.append((O(i, 0), O(i + 1, 0), I(i + 1, 0), I(i, 0)))
                fs.append((O(i, k - 1), I(i, k - 1), I(i + 1, k - 1), O(i + 1, k - 1)))
            last = len(path) - 1
            for j in range(k - 1):
                fs.append((O(0, j), I(0, j), I(0, j + 1), O(0, j + 1)))
                fs.append((O(last, j), O(last, j + 1), I(last, j + 1), I(last, j)))
            self.add(bone, m, outer + inner, fs, groups and [g for g in groups for _ in range(k)] * 2)  # (a bone per ring)
            return
        pts = [c + s * rx * cos_(TAU * j / n) + u * ry * sin_(TAU * j / n) for c, rx, ry in path for j in range(n)]
        fs = []
        for i in range(len(path) - 1):
            for j in range(n):
                fs.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
        a, b = len(pts), len(pts) + 1
        pts += [path[0][0], path[-1][0]]
        last = (len(path) - 1) * n
        for j in range(n):
            fs.append((a, (j + 1) % n, j))
            fs.append((b, last + j, last + (j + 1) % n))
        if groups:  # (one bone per ring of the path, then the two caps)
            groups = [g for g in groups for _ in range(n)] + [groups[0], groups[-1]]
        self.add(bone, m, pts, fs, groups)

    def bind(self, start, fn):
        """Binds again the points added since `start` (= len(body.verts) before them) by where each is:
        fn(point in body units) → a bone, or ((bone, weight), ...) — cloth that hangs between bones."""
        for i in range(start, len(self.verts)):
            self.groups[i] = fn(self.verts[i] / self.k)

    def seg_count(self, n, least):
        return max(least, round(n * self.detail))

    def tube(self, bone, m, pts, rs, n=10, sq=1.0, up=(0, 0, 1)):
        """A limb through the points `pts` with the radii `rs` (sq: how flat it is across), in straight pieces."""
        for i in range(len(pts) - 1):
            self.loft(bone, m, [(pts[i], rs[i], rs[i] * sq), (pts[i + 1], rs[i + 1], rs[i + 1] * sq)], n=n, up=up)

    def ball(self, bone, m, c, r, sx=1.0, sy=1.0, sz=1.0, n=14, rings=8, half=False):
        """An egg (sx, sy, sz: its stretch). half: only its top half, flat underneath (a helmet's dome)."""
        c = Vector(c)
        n, rings = self.seg_count(n, 5), self.seg_count(rings, 4)
        rings += rings % 2  # (even: a half ball ends on a ring)
        last_ring = rings // 2 if half else rings - 1
        pts, fs = [c + Vector((0, 0, r * sz))], []
        for i in range(1, last_ring + 1):
            th = math.pi * i / rings
            for j in range(n):
                ph = TAU * j / n
                pts.append(c + Vector((r * sx * math.sin(th) * math.cos(ph), r * sy * math.sin(th) * math.sin(ph), r * sz * math.cos(th))))
        pts.append(c + Vector((0, 0, 0 if half else -r * sz)))
        last = len(pts) - 1
        for j in range(n):
            fs.append((0, 1 + (j + 1) % n, 1 + j))
        for i in range(last_ring - 1):
            for j in range(n):
                a, b = 1 + i * n + j, 1 + i * n + (j + 1) % n
                fs.append((a, b, b + n, a + n))
        base = 1 + (last_ring - 1) * n
        for j in range(n):
            fs.append((last, base + j, base + (j + 1) % n))
        self.add(bone, m, pts, fs)

    def seg(self, bone, m, a, b, w, d, w2=None, d2=None, up=(0, 0, 1)):
        """A box along a→b, w×d at a and w2×d2 at b (w across `up`'s side, d along it): a blade, a plank."""
        a, b = Vector(a), Vector(b)
        w2 = w if w2 is None else w2
        d2 = d if d2 is None else d2
        s, u = frame((b - a).normalized(), up)
        pts = [p + s * sx * ww / 2 + u * sy * dd / 2 for p, ww, dd in ((a, w, d), (b, w2, d2)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        self.add(bone, m, pts, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])


def merge_colors(me, keep=()):
    """One material for all the plain colours: each vertex carries the colour of its shape (every shape has vertices of its own),
    so the model costs one draw call for them instead of one per colour. Kept as materials of their own: the glowing ones (their
    light is the material's) and `keep` (the game recolours them by name, as the dragon's scales). Their roughness gives way to
    one for all."""
    def glows(m):
        return m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value > 0

    old = list(me.materials)
    own = [m for m in old if glows(m) or m.name in keep]
    body = bpy.data.materials.get('body')  # (one for every part of a model made of parts)
    if not body:
        body = bpy.data.materials.new('body')
        body.use_nodes = True
        nt = body.node_tree
        b = nt.nodes['Principled BSDF']
        b.inputs['Roughness'].default_value = 0.65
        col = nt.nodes.new('ShaderNodeVertexColor')
        col.layer_name = 'Color'
        nt.links.new(col.outputs['Color'], b.inputs['Base Color'])
    attr = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    for p in me.polygons:
        rgba = old[p.material_index].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value
        for vi in p.vertices:
            attr.data[vi].color = tuple(rgba)
    remap = [1 + own.index(m) if m in own else 0 for m in old]
    index = [remap[p.material_index] for p in me.polygons]
    me.materials.clear()  # (this resets the faces' material indices: they are set after it)
    for m in [body] + own:
        me.materials.append(m)
    for p, i in zip(me.polygons, index):
        p.material_index = i


# ---------- the armature and the mesh on it
def make_rig(name, bones, k):
    """bones: {name: (head, tail, parent)} in body units. No bone is connected: any may move (the bones fall apart)."""
    data = bpy.data.armatures.new(name + '-rig')
    rig = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for bn, (h, t, p) in bones.items():
        b = data.edit_bones.new(bn)
        b.head, b.tail = Vector(h) * k, Vector(t) * k
        b.roll = 0
        if p:
            b.parent = data.edit_bones[p]
            b.use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    return rig


def build_mesh(name, verts, faces, mats, materials, keep=()):
    """A mesh object of these faces: smooth, sharp where faces meet at more than SHARP° (the rims of plates, blades); every face
    outward; its plain colours merged into one material (merge_colors)."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    for m in materials:
        me.materials.append(m)
    for p, mi in zip(me.polygons, mats):
        p.material_index = mi
    merge_colors(me, keep)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = SHARP > 0
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(SHARP):
            e.smooth = False
    bm.to_mesh(me)
    bm.free()
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def make_mesh(body, rig, name):
    """The body on its skeleton: every shape bound whole to its bone."""
    ob = build_mesh(name, body.verts, body.faces, body.mats, [body.M[m] for m in body.order])
    for bn in rig.data.bones.keys():
        ob.vertex_groups.new(name=bn)
    for i, g in enumerate(body.groups):
        if isinstance(g, str):
            ob.vertex_groups[g].add([i], 1.0, 'REPLACE')
        else:  # ((bone, weight), ...): a point shared by bones — cloth between two legs, a cloak between the back and the arm
            for bn, w in g:
                ob.vertex_groups[bn].add([i], w, 'REPLACE')
    ob.parent = rig
    ob.modifiers.new('rig', 'ARMATURE').object = rig
    return ob


def make_parts(body, origins, keep=()):
    """A model of rigid parts with no skeleton (a car): one object per part (the shapes' `bone` names it), its origin at
    origins[part] in body units — a wheel turns about its own middle in the game. keep: materials the game swaps by name."""
    obs = []
    for part in dict.fromkeys(body.groups):
        o = Vector(origins.get(part, (0, 0, 0))) * body.k
        idx = [i for i, g in enumerate(body.groups) if g == part]
        at = {i: j for j, i in enumerate(idx)}
        fm = [(f, m) for f, m in zip(body.faces, body.mats) if f[0] in at]
        ob = build_mesh(part, [body.verts[i] - o for i in idx], [tuple(at[i] for i in f) for f, _ in fm], [m for _, m in fm],
                        [body.M[m] for m in body.order], keep)
        ob.location = o
        obs.append(ob)
    return obs


# ---------- the clips
class Aim(tuple):
    """A pose given as where a bone points (a direction in the model's space) instead of how it turns: a blade held upright."""


class Reach:
    """A pose for a forearm: its hand (wrist) goes to `to` (body units, the model's space), the elbow bending towards `pole`
    (a direction) — two-bone IK, so a hand finds a grip whatever the body does."""

    def __init__(self, to, pole):
        self.to, self.pole = Vector(to), Vector(pole)


def elbow(S, H, a, b, pole):
    """Where the elbow goes for a shoulder S, a hand H, the upper arm a and the forearm b long: by the law of cosines the angle
    at the shoulder, the bend towards the pole. Out of reach, the arm goes straight at H."""
    d = (H - S).length
    u = (H - S).normalized()
    if d >= a + b - 1e-4:
        return S + u * a
    cos_s = (a * a + d * d - b * b) / (2 * a * d)
    w = pole - u * pole.dot(u)
    w.normalize()
    return S + (u * cos_s + w * math.sqrt(max(0.0, 1 - cos_s * cos_s))) * a


class Anim:
    """Poses are rotations about the world's axes in a bone's rest frame (x: forward/back — a limb hanging down swings forward
    with a negative x, the body (going up) bends forward with a positive one; y: sideways; z: a turn)."""

    def __init__(self, rig):
        self.rig = rig
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode='POSE')
        self.rest = {b.name: b.bone.matrix_local.copy() for b in rig.pose.bones}
        self.order = [b.name for b in rig.pose.bones]  # (parents come before their children)
        for b in rig.pose.bones:
            b.rotation_mode = 'QUATERNION'

    def R(self, bone, x=0, y=0, z=0):
        q = Matrix.Rotation(math.radians(z), 3, 'Z') @ Matrix.Rotation(math.radians(y), 3, 'Y') @ Matrix.Rotation(math.radians(x), 3, 'X')
        L = self.rest[bone].to_3x3()
        return (L.inverted() @ q @ L).to_quaternion()

    def new(self, name):
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        self.rig.animation_data_create()
        self.rig.animation_data.action = act
        return act

    def clip(self, name, keys):
        """keys: [(frame, {bone: (x, y, z)}, lift, extra)] — every bone not listed is at rest; lift raises (lowers) the whole
        body, in body units; extra (or None): {'loc': {bone: (x, y, z) metres along its own axes}, 'scale': {bone: s}} — a
        bowstring drawn back, an arrow gone from the bow."""
        act = self.new(name)
        for f, pose, lift, extra in keys:
            self.pose(pose, lift, extra)
            for b in self.rig.pose.bones:
                b.keyframe_insert('rotation_quaternion', frame=f)
                b.keyframe_insert('location', frame=f)
                b.keyframe_insert('scale', frame=f)
        return act

    def pose(self, pose, lift=0, extra=None):
        """Sets a pose (see clip): first the turns, then — parents first — the aims and the reaches."""
        extra = extra or {}
        for b in self.rig.pose.bones:
            v = pose.get(b.name, (0, 0, 0))
            b.rotation_quaternion = Quaternion() if isinstance(v, (Aim, Reach)) else self.R(b.name, *v)
            b.location = extra.get('loc', {}).get(b.name, (0, 0, 0))
            b.scale = [extra.get('scale', {}).get(b.name, 1)] * 3
        self.rig.pose.bones['root'].location = (0, lift * self.k, 0)  # (the root bone points up: its local Y is world Z)
        for n in self.order:
            v = pose.get(n)
            if isinstance(v, Aim):
                self.point(n, Vector(v))
            elif isinstance(v, Reach):
                b = self.rig.pose.bones[n]
                bpy.context.view_layer.update()
                S = b.parent.head.copy()
                a = (b.bone.head_local - b.parent.bone.head_local).length
                E = elbow(S, v.to * self.k, a, b.bone.length, v.pole)
                self.point(b.parent.name, E - S)
                self.point(n, v.to * self.k - E)
        bpy.context.view_layer.update()

    @property
    def k(self):
        return self.rig.data.bones['root'].length / 0.2  # (the root bone is 0.2 body units long)

    def point(self, n, d):
        """Turns bone n (as little as it takes) to point along d."""
        bpy.context.view_layer.update()
        b = self.rig.pose.bones[n]
        M = b.matrix.copy()
        q = M.col[1].xyz.normalized().rotation_difference(d.normalized())
        b.matrix = Matrix.Translation(M.to_translation()) @ (q.to_matrix() @ M.to_3x3()).to_4x4()

    def world(self):
        """Where every bone is now, in the armature's space."""
        bpy.context.view_layer.update()
        return {n: self.rig.pose.bones[n].matrix.copy() for n in self.order}

    def set_world(self, f, mats):
        """Puts every bone where `mats` says (parents first: a child is placed against where its parent already is) and keys it."""
        for n in self.order:
            b = self.rig.pose.bones[n]
            b.matrix = mats[n]
            bpy.context.view_layer.update()
            b.keyframe_insert('rotation_quaternion', frame=f)
            b.keyframe_insert('location', frame=f)

    def done(self):
        self.rig.animation_data.action = None
        for b in self.rig.pose.bones:
            b.rotation_quaternion = Quaternion()
            b.location = (0, 0, 0)
            b.scale = (1, 1, 1)
        bpy.ops.object.mode_set(mode='OBJECT')


def export(path, extras):
    """extras: numbers the game reads from the model (glTF scene extras → three.js gltf.scene.userData)."""
    scene = bpy.context.scene
    for key, v in extras.items():
        scene[key] = v
    path = os.path.abspath(path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_animations=True, export_extras=True,
                              export_vertex_color='MATERIAL', export_animation_mode='ACTIONS', export_force_sampling=True, export_apply=False, export_yup=True)
    return path
