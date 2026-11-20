# Makes a hero's model for the game out of what Higgsfield made:  python3 tools/hf/heroes.py [raw] [out] [config] [only]
#   raw:    tools/hf/raw/model/hero/: <class>-<clip>.glb, the class's body with Meshy's bones playing one clip (each
#           file is one call of `meshy_rigging` on the same body, so each has the body again, rigged a little
#           differently), and w-<weapon>.glb, a thing she holds (lifted from a picture by `sam_3_3d`)
#   out:    assets/models/hero/<class>.glb: one body, one skeleton, the clips the page plays (client/views.js: idle,
#           walk, run, jump, attack), what she holds bound to her hand
#   config: shared/config/core.js: she is made as high as HERO.h says
#   only:   a class: only it is made again
# A class is made in every look of LOOKS it has files for: the low-poly one the game always had (assets/models/hero/
# <class>.glb, drawn on «Низкие» graphics), and a detailed one (assets/models/hero/fine/<class>.glb, drawn on every
# other preset: client/hero-looks.js) out of the files in the folder beside raw, tools/hf/raw/model/hero-fine/: the
# same names, a body of some 30 000 triangles made from a smooth picture. A file the detailed look has none of (a
# clip, a weapon) is the low-poly look's.
# Needs Blender's module (pip install bpy). The body is taken from the class's `attack` file. A clip is carried over
# bone by bone as how far each bone is turned from its rest in the world, not as the numbers in the file: so a clip
# fits a body rigged apart from it, and a clip one class lacks is borrowed from another class's file (HEROES `from`).
# She leaves standing on 0, looking along -Y (the game's +z), the top of her head about HERO.h over it (SHOULDER).
# Never edit a .glb by hand: change this script and run it again.
import bpy, bmesh, math, numpy, os, re, sys
from mathutils import Matrix, Quaternion, Vector

args = [a for a in sys.argv[1:] if not a.startswith('-')]
RAW = (args[0] if len(args) > 0 else 'tools/hf/raw/model/hero').rstrip('/\\')
OUT = args[1] if len(args) > 1 else 'assets/models/hero'
CONFIG = args[2] if len(args) > 2 else 'shared/config/core.js'
ONLY = args[3] if len(args) > 3 else ''

FPS = 30  # frames a second of the clips written
# of HERO.h: where her shoulders are: the top of her head is then about HERO.h (horns, a hood's peak, antlers stand
# over it: they do not make her smaller)
SHOULDER = 0.8
# how much a picture (the body's, a held thing's) is lightened (1: as it came): Meshy paints shade into it, and
# under the game's sun she came out dimmer than the world she walks in
LIGHT = 1.35
THING = {'picture': 256, 'tris': 400, 'sharp': 50}  # a held thing: px its picture's side, triangles at most, degrees as `sharp` below
# The looks a class is made in. `raw`: its files' folder is the low-poly one's with this added to its name; `out`:
# the folder in `out` it is written into; `tris`: triangles a body at most (more are taken off); `picture`: px, the
# side of the body's picture; `sharp`: degrees: an edge sharper than this is drawn as an edge, a softer one is
# smoothed over (the low-poly body shows its faces; the detailed one is round, only a true crease stays: a blade's
# edge, a plate's rim).
LOOKS = {
    'low': {'raw': '', 'out': '', 'tris': 9000, 'picture': 1024, 'sharp': 50},
    'fine': {'raw': '-fine', 'out': 'fine', 'tris': 30000, 'picture': 2048, 'sharp': 80},
}
# The clips every class has, and how each is cut out of Meshy's: [from, to] in shares of the file's clip; `secs`: how
# long it lasts in the game at its own speed (None: as long as it is in the file); `pin`: her hips stay where they
# stand (the Sim lifts her in a jump, the clip must not lift her once more; 'flat': they rise and sink but stay over
# her place: a lunge of a clip is not a step of the Sim's); `turn`: degrees she is turned to her
# left (Meshy's jump flies a little askew, its calm idle stands a little askew); `file`: the file's name after the
# class's, when it is not the clip's own (Meshy's first idle, <class>-idle.glb, looks about her and over her shoulder
# all the time: the calm one is idle2); `spare`: a clip a class may lack: left out when no file gives it;
# `mirror`: (the side taken, the side given): the arm of the side given hangs as the other one does, mirrored by her
# chest (Meshy's calm idle holds her right forearm out to her side as if on a hilt, for the whole clip: standing,
# she looked as if she had raised her arm and frozen).
#   idle2, idle3: what she does now and then while she stands (client/hero-life.js plays them in turn): idle2 is
#   Meshy's first idle (she looks about her and over her shoulder), idle3 is Meshy's Idle_03, of the detailed look
#   walk: Meshy's casual walk is three slow cycles; the page plays it at 1 when she walks HERO.walk, a brisk pace
#   jump: from her feet leaving the ground to just before they touch it again
COMMON = {
    'idle': {'file': 'idle2', 'cut': (0, 1), 'secs': None, 'turn': 12, 'mirror': ('Left', 'Right')},
    'idle2': {'file': 'idle', 'cut': (0, 1), 'secs': None, 'turn': 20, 'spare': True},
    'idle3': {'file': 'idle3', 'cut': (0, 1), 'secs': None, 'spare': True},
    'walk': {'cut': (0, 1), 'secs': 2.4},
    'run': {'cut': (0, 1), 'secs': None},
    'jump': {'cut': (0.3, 0.58), 'secs': 0.8, 'pin': True, 'turn': 25},
}
# A class: `from`: whose files give the clips it has none of its own for; `attack`: its blow, cut out of its own
# file: it begins at `cut[0]`, lands at `hit` and ends at `cut[1]` (shares of the file's clip), and the blow lands at
# the share `at` of the clip written (the page sets the clip by how far the Sim is into her swing: SLASH.at,
# ARCHER.shot.at, ASSASSIN.stab.at); `holds`: (a thing of THINGS, the hand's bone).
# A key named as a look of LOOKS (`fine`) holds what is other in that look (the archer's detailed body was given the
# same clip of Meshy's, Archery_Shot, of the same length: its cut is the low-poly one's, looked at on the sheet).
HEROES = {
    'blade': {'from': 'blade', 'attack': {'cut': (0.22, 0.5), 'hit': 0.36, 'at': 0.55, 'secs': 0.6}, 'holds': [('katana', 'RightHand')]},
    # (Meshy's archer shoots to her left, her body side-on to the mark: turned, the arrow leaves along her yaw)
    'archer': {'from': 'blade', 'attack': {'cut': (0.44, 0.92), 'hit': 0.84, 'at': 0.6, 'secs': 0.6, 'turn': -90}, 'holds': [('bow', 'LeftHand')]},
    'assassin': {'from': 'blade', 'attack': {'cut': (0.17, 0.33), 'hit': 0.26, 'at': 0.5, 'secs': 0.4, 'pin': 'flat'}, 'holds': [('dagger', 'RightHand'), ('dagger', 'LeftHand')]},
    # (the three below are not classes of the game yet: their models wait in assets/models/hero/, their blow is a cast)
    # (Meshy's mages stand side-on, their left shoulder to the foe: turned to face where she looks)
    'healer': {'from': 'blade', 'attack': {'cut': (0.15, 0.65), 'hit': 0.37, 'at': 0.5, 'secs': 0.6, 'turn': 40}, 'holds': [('sceptre', 'RightHand')]},
    'summoner': {'from': 'blade', 'attack': {'cut': (0.56, 0.92), 'hit': 0.7, 'at': 0.5, 'secs': 0.6, 'turn': 15}, 'holds': []},
    'warlock': {'from': 'blade', 'attack': {'cut': (0.5, 0.78), 'hit': 0.64, 'at': 0.5, 'secs': 0.6, 'turn': 20}, 'holds': [('staff', 'RightHand')]},
}
# A thing she holds. `long`: m from end to end; `grip`: where her fist is, as a share of its length from the end
# that is in her hand; `flip`: that end came as the upper one; `lean`: degrees its far end leans from straight out of
# her fist toward her fingers; `bow`: it lies along her fist as a bow does, its string toward her elbow (the string itself is
# too thin to be lifted from a picture: it is drawn here, from tip to tip); `slim`: its width and its thickness are
# made this share of what came (a thing lifted from a picture comes plump).
THINGS = {
    'katana': {'long': 1.0, 'grip': 0.13, 'flip': False, 'lean': 12},
    'bow': {'long': 1.25, 'grip': 0.5, 'flip': False, 'bow': True, 'slim': (0.8, 0.55)},
    'dagger': {'long': 0.42, 'grip': 0.2, 'flip': True, 'lean': 12},
    'sceptre': {'long': 0.8, 'grip': 0.12, 'flip': False, 'lean': 0},
    'staff': {'long': 1.5, 'grip': 0.4, 'flip': True, 'lean': 0},
}


def hero_height():
    text = open(CONFIG, encoding='utf8').read()
    body = text[text.index('export const HERO'):]
    return float(re.search(r'\bh: ([\d.]+)', body).group(1))


def rot_of(m):
    """The turn of a matrix, its scale thrown away."""
    return m.to_3x3().normalized().to_quaternion()


ARM = ['Shoulder', 'Arm', 'ForeArm', 'Hand']  # an arm's bones after their side's name, for `mirror`


def mirrored(q):
    """A turn as a mirror across her middle (the plane x = 0) shows it."""
    return Quaternion((q.w, q.x, -q.y, -q.z))


def find(names, look):
    """The first of the files `names` there is: in the look's own folder, then in the low-poly look's. → its path, or None."""
    for name in names:
        for folder in dict.fromkeys([RAW + look['raw'], RAW]):
            path = os.path.join(folder, name + '.glb')
            if os.path.exists(path):
                return path
    return None


def load(path):
    """A file as it came, alone in the scene. → its armature, its meshes."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    bpy.context.scene.render.fps = 24  # (the importer's own: a file's frames are counted in it)
    for o in list(bpy.data.objects):
        if o.name.startswith('Icosphere'):  # (the importer's shape for a bone)
            bpy.data.objects.remove(o)
    arm = next((o for o in bpy.data.objects if o.type == 'ARMATURE'), None)
    return arm, [o for o in bpy.data.objects if o.type == 'MESH']


def rest_of(arm):
    """Each bone at rest in the world: its turn and where its head is, m."""
    W = arm.matrix_world
    return {b.name: (rot_of(W @ b.matrix_local), W @ b.head_local) for b in arm.data.bones}


def read_clip(path, cut, frames, hit=None, at=None, turn=0, mirror=None):
    """
    A file's clip, frame by frame, as it is told from one body to another: for each bone the turn from its rest (in
    the world), and for the hips how far they are from their rest, in shares of their height over the ground.
    `frames` frames are taken evenly from the share cut[0] of the clip to cut[1]; with `hit`, the first `at` of them
    run up to the share `hit` and the rest from it (the blow lands where the game wants it). `turn`: degrees the
    whole of her is turned to her left (a clip made standing askew is set straight). `mirror`: COMMON's.
    """
    arm, _ = load(path)
    act = arm.animation_data.action if arm.animation_data and arm.animation_data.action else bpy.data.actions[0]
    if not arm.animation_data or arm.animation_data.action != act:
        arm.animation_data_create().action = act
        arm.animation_data.action_slot = act.slots[0]
    lo, hi = act.frame_range
    rest = rest_of(arm)
    high = rest['Hips'][1].z
    round_up = Quaternion((0, 0, 1), math.radians(turn))
    out = []
    for i in range(frames):
        k = i / (frames - 1)
        if hit is None:
            share = cut[0] + (cut[1] - cut[0]) * k
        else:
            share = cut[0] + (hit - cut[0]) * k / at if k < at else hit + (cut[1] - hit) * (k - at) / (1 - at)
        t = lo + (hi - lo) * share
        bpy.context.scene.frame_set(int(t), subframe=t - int(t))
        W = arm.matrix_world
        turns = {pb.name: rot_of(W @ pb.matrix) @ rest[pb.name][0].inverted() for pb in arm.pose.bones}
        if mirror:
            # (by her chest, not by the world: she may stand turned)
            chest = turns[arm.pose.bones[mirror[0] + ARM[0]].parent.name]
            for b in ARM:
                turns[mirror[1] + b] = chest @ mirrored(chest.inverted() @ turns[mirror[0] + b])
        turns = {b: round_up @ q for b, q in turns.items()}
        out.append((turns, round_up @ (W @ arm.pose.bones['Hips'].matrix.translation - rest['Hips'][1]) / high))
    return out


def write_clip(arm, name, clip, pin):
    """The clip `clip` (read_clip) as an action of this armature, a key on every frame."""
    act = bpy.data.actions.new(name)
    arm.animation_data_create().action = act
    W = arm.matrix_world
    A = rot_of(W).inverted()  # the world's turn → the armature's
    rest = rest_of(arm)
    local = {b.name: rot_of(b.matrix_local) for b in arm.data.bones}
    bones = [b for b in arm.data.bones]  # (parents come before their children)
    last = {}
    for f, (turns, hips) in enumerate(clip):
        posed = {}
        for b in bones:
            pb = arm.pose.bones[b.name]
            pb.rotation_mode = 'QUATERNION'
            # where the bone is to look, in the armature; its own turn is what is left after its parent's
            posed[b.name] = A @ (turns.get(b.name, Quaternion()) @ rest[b.name][0])
            q = (posed[b.parent.name] @ local[b.parent.name].inverted() @ local[b.name]).inverted() @ posed[b.name] if b.parent else local[b.name].inverted() @ posed[b.name]
            if b.name in last and last[b.name].dot(q) < 0:
                q.negate()  # (the same turn, the short way round from the frame before)
            last[b.name] = q.copy()
            pb.rotation_quaternion = q
            pb.keyframe_insert('rotation_quaternion', frame=f)
        hp = arm.pose.bones['Hips']
        move = hips * rest['Hips'][1].z
        if pin:  # ('flat': she bobs but stays over her place; else she does not move at all)
            move = Vector((0, 0, move.z if pin == 'flat' else 0))
        hp.location = local['Hips'].inverted() @ (W.to_3x3().inverted() @ move)
        hp.keyframe_insert('location', frame=f)
    for fc in fcurves_of(act):
        for k in fc.keyframe_points:
            k.interpolation = 'LINEAR'
    return act


def fcurves_of(act):
    if hasattr(act, 'layers'):
        return [fc for layer in act.layers for strip in layer.strips for bag in strip.channelbags for fc in bag.fcurves]
    return list(act.fcurves)


def picture_of(ob):
    for mat in ob.data.materials:
        if mat and mat.node_tree:
            for node in mat.node_tree.nodes:
                if node.type == 'TEX_IMAGE' and node.image:
                    return node.image
    return None


def plain(ob, name, side, light=1):
    """One paint with its picture made small (and lightened); nothing shines."""
    mat = bpy.data.materials.get(name)  # (the second of two daggers wears the first one's)
    if not mat:
        img = picture_of(ob)
        img.scale(side, side)
        if light != 1:
            px = numpy.empty(side * side * 4, dtype=numpy.float32)
            img.pixels.foreach_get(px)
            px = px.reshape(-1, 4)
            px[:, :3] = 1 - (1 - numpy.clip(px[:, :3], 0, 1)) ** light  # (black stays black, white stays white, what is between rises)
            img.pixels.foreach_set(px.ravel())
        mat = bpy.data.materials.new(name)
        nt = mat.node_tree
        bsdf = nt.nodes['Principled BSDF']
        bsdf.inputs['Metallic'].default_value = 0
        bsdf.inputs['Roughness'].default_value = 0.9
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = img
        nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    ob.data.materials.clear()
    ob.data.materials.append(mat)
    for poly in ob.data.polygons:
        poly.material_index = 0


def thin(ob, most):
    ob.data.calc_loop_triangles()
    n = len(ob.data.loop_triangles)
    if n <= most:
        return
    mod = ob.modifiers.new('thin', 'DECIMATE')
    mod.ratio = most / n
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=0)  # (before the bones bend it)
    bpy.ops.object.modifier_apply(modifier=mod.name)


def smooth(ob, sharp):
    """Its corners share their normals (a third of the file: each face had its own three); a sharp edge stays sharp."""
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    if ob.data.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(sharp))


def strand(ob, ends, half, a, b):
    """A bow's string: two thin strips crossed, from one tip to the other, painted as the tip is."""
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    uv = bm.loops.layers.uv.active
    tip = min((l for f in bm.faces for l in f.loops), key=lambda l: (l.vert.co - ends[0]).length)
    paint = tip[uv].uv.copy()
    for axis in (a, b):
        side = Vector((0, 0, 0))
        side[axis] = half
        face = bm.faces.new([bm.verts.new(c) for c in (ends[0] - side, ends[0] + side, ends[1] + side, ends[1] - side)])
        for l in face.loops:
            l[uv].uv = paint
    bm.to_mesh(me)
    bm.free()


def hold(arm, body, thing, hand, look):
    """Brings the thing in and puts it into her fist: a part of her body's mesh, bound whole to the hand's bone."""
    T = THINGS[thing]
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=find(['w-' + thing], look))
    parts = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    for o in [o for o in bpy.data.objects if o not in before and o.type != 'MESH']:
        bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    plain(ob, thing, THING['picture'], LIGHT)
    thin(ob, T.get('tris', THING['tris']))
    smooth(ob, THING['sharp'])
    me = ob.data
    # its own axes: the longest side is its length, the shortest its thickness
    lo = Vector([min(v.co[i] for v in me.vertices) for i in range(3)])
    hi = Vector([max(v.co[i] for v in me.vertices) for i in range(3)])
    order = sorted(range(3), key=lambda i: hi[i] - lo[i])
    thick, wide, along = order
    k = T['long'] / (hi[along] - lo[along])
    size = hi[along] - lo[along]
    grip = Vector((0, 0, 0))
    grip[along] = hi[along] - size * T['grip'] if T['flip'] else lo[along] + size * T['grip']
    # (the middle of the thing where her fist is, not of the whole of it: a bow's grip is far from the line of its tips)
    near = [v.co for v in sorted(me.vertices, key=lambda v: abs(v.co[along] - grip[along]))[:max(6, len(me.vertices) // 12)]]
    grip[wide] = sum(c[wide] for c in near) / len(near)
    grip[thick] = sum(c[thick] for c in near) / len(near)
    tips = [[v.co for v in me.vertices if abs(v.co[along] - end) < size * 0.03] for end in (lo[along], hi[along])]
    tips = [sum(t, Vector((0, 0, 0))) / len(t) for t in tips]
    string = 1 if (tips[0][wide] + tips[1][wide]) / 2 > grip[wide] else -1  # the side of a bow its string is on
    if T.get('bow'):
        strand(ob, tips, 0.004 / k, wide, thick)
    # her fist at rest: u along her hand, f out of the thumb's side (forward: she stands with her palms down), p into her palm
    W = arm.matrix_world
    b = arm.data.bones[hand]
    head, tail = W @ b.head_local, W @ b.tail_local
    u = (tail - head).normalized()
    f = Vector((0, -1, 0))
    f = (f - u * f.dot(u)).normalized()
    p = u.cross(f)
    if p.z > 0:
        p.negate()
    span = (W @ arm.data.bones[hand.replace('Hand', 'ForeArm')].head_local - head).length  # her forearm: her hand is about a third of it
    palm = head + u * span * 0.33 + p * span * 0.1
    if T.get('bow'):
        # along her fist, its string toward her elbow
        z, x = f, -u * string
    else:
        lean = math.radians(T['lean'])
        z, x = (f * math.cos(lean) + u * math.sin(lean)).normalized(), p
    x = (x - z * x.dot(z)).normalized()
    y = z.cross(x)
    axes = [None, None, None]
    axes[along], axes[wide], axes[thick] = z * (-1 if T['flip'] else 1), x, y
    M = Matrix((axes[0], axes[1], axes[2])).transposed()  # its own x, y, z → the world's
    if M.determinant() < 0:
        axes[thick] = -axes[thick]
        M = Matrix((axes[0], axes[1], axes[2])).transposed()
    slim = Vector((1, 1, 1))
    slim[wide], slim[thick] = T.get('slim', (1, 1))
    for v in me.vertices:
        v.co = palm + M @ ((v.co - grip) * slim * k)
    # into her body's mesh, all of it the hand's
    bone = ob.vertex_groups.new(name=hand)
    bone.add(range(len(me.vertices)), 1, 'REPLACE')
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    body.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()


def build(cls, H, look_name):
    look = LOOKS[look_name]
    hero = {**HEROES[cls], **HEROES[cls].get(look_name, {})}
    own = find([f'{cls}-attack'], look)
    clips = {}
    for name, c in COMMON.items():
        file = c.get('file', name)
        src = find([f'{cls}-{file}', f"{hero['from']}-{file}"], look)
        if not src and c.get('spare'):
            continue
        arm, _ = load(src)
        lo, hi = arm.animation_data.action.frame_range
        secs = c['secs'] or (hi - lo) / 24 * (c['cut'][1] - c['cut'][0])
        clips[name] = (read_clip(src, c['cut'], round(secs * FPS) + 1, turn=c.get('turn', 0), mirror=c.get('mirror')), c.get('pin', False))
    a = hero['attack']
    clips['attack'] = (read_clip(own, a['cut'], round(a['secs'] * FPS) + 1, a['hit'], a['at'], a.get('turn', 0)), a.get('pin', False))

    arm, meshes = load(own)
    body = meshes[0]
    arm.animation_data.action = None
    for track in list(arm.animation_data.nla_tracks):  # (the importer's own track of the file's clip)
        arm.animation_data.nla_tracks.remove(track)
    for act in list(bpy.data.actions):
        bpy.data.actions.remove(act)
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
    bpy.context.scene.render.fps = FPS
    # her size and her place: shoulders at their share of H, feet on 0, the middle of her hips over 0
    k = SHOULDER * H / (arm.matrix_world @ arm.data.bones['LeftArm'].head_local).z
    arm.scale = arm.scale * k
    bpy.context.view_layer.update()
    pts = [body.matrix_world @ v.co for v in body.data.vertices]
    hips = arm.matrix_world @ arm.data.bones['Hips'].head_local
    arm.location = arm.location + Vector((-hips.x, -hips.y, -min(p.z for p in pts)))
    bpy.context.view_layer.update()
    thin(body, look['tris'])
    smooth(body, look['sharp'])
    plain(body, cls, look['picture'], LIGHT)
    for thing, hand in hero['holds']:
        hold(arm, body, thing, hand, look)
    body.name = body.data.name = cls
    arm.name = arm.data.name = cls + '-bones'
    keep = {m.node_tree.nodes['Image Texture'].image for m in body.data.materials}
    for im in list(bpy.data.images):
        if im not in keep:
            bpy.data.images.remove(im)
    # each clip on a track of its own, named: the exporter writes a track as a clip
    for name, (clip, pin) in clips.items():
        act = write_clip(arm, name, clip, pin)
        track = arm.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, 0, act).name = name
        track.mute = True
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
    dst = os.path.join(OUT, look['out'], cls + '.glb')
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=dst, export_format='GLB', use_selection=False, export_apply=False, export_yup=True,
        export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_frame_range=False,
        # (every clip sets every bone, one that stands still too: a bone a clip leaves out goes back to its rest in the page)
        export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=True,
        export_skins=True, export_morph=False, export_cameras=False, export_lights=False, export_normals=True, export_tangents=False,
        export_image_format='JPEG', export_image_quality=85, export_draco_mesh_compression_enable=False,
    )
    body.data.calc_loop_triangles()
    top = max((body.matrix_world @ v.co).z for v in body.data.vertices)
    print(f'  built  {look_name} {cls}: {len(body.data.loop_triangles)} triangles, {len(body.data.materials)} paints, {len(arm.data.bones)} bones, {top:.2f} m to its top, clips {", ".join(f"{n} {len(c[0]) - 1}" for n, c in clips.items())} frames, {os.path.getsize(dst) / 1024:.0f} KB')


H = hero_height()
for cls in HEROES:
    if ONLY and cls != ONLY:
        continue
    if not os.path.exists(os.path.join(RAW, cls + '-attack.glb')):
        print(f'  skipped  {cls}: no {cls}-attack.glb in {RAW}')
        continue
    for look_name, look in LOOKS.items():
        # (a look is made of the class's own body: one with no body of its own in the look's folder is not made in it)
        if os.path.exists(os.path.join(RAW + look['raw'], cls + '-attack.glb')):
            build(cls, H, look_name)
