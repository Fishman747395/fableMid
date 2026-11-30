# A four-legged creature's model given bones and clips, so that the page plays a blow, a walk, a run on it:
#   python3 tools/blender/mon-rig.py <kind> [low|fine: both]
# Reads tools/blender/raw/<kind>/<look>.glb (the model in one piece as tools/hf/build.py fitted it: feet at 0,
# looking along -Y, which is the game's +z; copied there from assets/ the first time, before it is written over)
# and writes assets/models/mon/<look>/<kind>.glb: the same mesh, the same size and place, skinned to a skeleton,
# with the kind's clips under the names the page plays (client/monster-rig.js: idle, walk, run, attack, hit, death,
# and its trick's: crash, roar, slam), and in its scene's extras `marks`: each clip's length and the moments the page
# plays it by (hit: s, where its blow lands; off, land: s, where it leaves the floor and comes down; stride: m a
# round of its walk carries it). A blow's mark is the Sim's number (SPECIES[kind].wind, FEATS): a clip is cut to
# the Sim, never the Sim to a clip; tools/looks-test.js holds the file to it.
# Needs Blender's module (pip install bpy) and numpy. Nothing is drawn by hand: everything is tables and rules.
#   mon_rig_kinds.py  the skeleton every four-legged kind is given, and how a kind's line is read
#   mon_kind_<kind>.py  a kind's line: where its joints are in ITS model, its own bones, its mouth, its clips
#   mon_rig_clips.py  clips cut from the wolf's for another size and another blow's time
#   mon_rig_skin.py   whose bone each vertex is. The model is a crust of loose flakes of fur, so its volume is filled
#                     with small cubes and a vertex belongs to a bone by how far it is from it THROUGH the body (a
#                     leg does not take the belly beside it). And the shut mouth cut open, with a palate, a tongue
#                     and teeth
#   mon_rig_pose.py   a clip is a table of channels: waves (loops) and keys (one shots) on the bones, and the feet's
#                     places. The legs are solved from where the feet must be: a foot on the ground stays there
#   here              Blender: the model in, the skeleton, the keys, the file out (made lighter), and the checks
# The checks are printed at the end: bones, triangles, the file's size, the clips, how much the mesh's edges are
# stretched in the worst frame of each clip, how far a standing foot is from where it was put.
# Then LOOK at it: python3 tools/blender/mon-rig-sheet.py <kind> [out folder] [look]
# Units: metres, seconds, radians. Never edit a .glb by hand: change the tables and run it again.
import json, os, shutil, struct, sys
import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)  # (its parts lie beside it: mon_rig_kinds.py the tables, mon_rig_pose.py, mon_rig_skin.py)
from mon_rig_kinds import BONES, FPS, LEGS, load, use
from mon_rig_pose import all_poses, channels, frames
import mon_rig_skin
from mon_rig_skin import edges_of, mouth_weights, open_mouth, strain, weigh

ARGS = [a for a in sys.argv[1:] if not a.startswith('-')]
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
KIND = ARGS[0] if ARGS else 'wolf'
LOOKS = [a for a in ARGS[1:] if a in ('low', 'fine')] or ['fine', 'low']
RAW = os.path.join(HERE, 'raw', KIND)
OUT = os.path.join(ROOT, 'assets/models/mon')


# ---------------------------------------------------------------------------------------------------------------
# Blender: the model in, the skeleton, the keys, the file out

def read(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    assert len(meshes) == 1, 'one mesh a creature (tools/hf/build.py makes it so)'
    return meshes[0]


def arrays(ob):
    me = ob.data
    V = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', V)
    me.calc_loop_triangles()
    T = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('vertices', T)
    return V.reshape(-1, 3), T.reshape(-1, 3)


def skeleton(K, name):
    arm = bpy.data.objects.new(name + '-rig', bpy.data.armatures.new(name + '-rig'))
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for bone, parent, end, _ in BONES:
        b = arm.data.edit_bones.new(bone)
        b.head, b.tail = K['joints'][bone], K['joints'][end]
        b.parent = arm.data.edit_bones[parent] if parent else None
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    return arm


def bind(ob, arm, W):
    groups = [ob.vertex_groups.new(name=b[0]) for b in BONES]
    for v, n in zip(*np.nonzero(W)):
        groups[n].add([int(v)], float(W[v, n]), 'REPLACE')
    ob.parent = arm
    ob.modifiers.new('rig', 'ARMATURE').object = arm


def key(arm, K, poses):
    """Every clip as an action of its name, each on a track of its own (the exporter writes a clip a track)."""
    rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}
    arm.animation_data_create()
    for name, clip in K['clips'].items():
        act = bpy.data.actions.new(name)
        arm.animation_data.action = act
        last = {}
        for f, G in enumerate(poses[name]):
            for pb in arm.pose.bones:
                M = G[pb.name] @ rest[pb.name]
                if pb.parent:
                    M = (G[pb.parent.name] @ rest[pb.parent.name]).inverted() @ M
                    M = (rest[pb.parent.name].inverted() @ rest[pb.name]).inverted() @ M
                else:
                    M = rest[pb.name].inverted() @ M
                    pb.location = M.to_translation()
                    pb.keyframe_insert('location', frame=f)
                q = M.to_quaternion()
                if pb.name in last and last[pb.name].dot(q) < 0:
                    q.negate()  # (the same turn; else the page would spin the long way round between two keys)
                last[pb.name] = q
                pb.rotation_quaternion = q
                pb.keyframe_insert('rotation_quaternion', frame=f)
        tr = arm.animation_data.nla_tracks.new()
        tr.name = name
        tr.strips.new(name, 0, act).name = name
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.location, pb.rotation_quaternion = (0, 0, 0), (1, 0, 0, 0)


def write(path, look, marks):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.context.scene.render.fps = FPS
    bpy.context.scene['marks'] = json.dumps(marks)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=False, export_apply=False, export_yup=True, export_extras=True,
        export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=False, export_optimize_animation_keep_anim_object=False,
        export_skins=True, export_all_influences=False, export_def_bones=False, export_morph=False, export_cameras=False, export_lights=False,
        export_normals=look == 'fine', export_tangents=False, export_vertex_color='ACTIVE' if look == 'low' else 'NONE', export_all_vertex_colors=False,
        export_image_format='JPEG', export_image_quality=82, export_draco_mesh_compression_enable=False,
    )


def slim(path):
    """The file made lighter with what the format allows and three.js reads: a vertex's weights as four bytes (they
    are parts of 255) and its place in the picture as two shorts, not as floats."""
    data = open(path, 'rb').read()
    n = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20 + n])
    raw = data[28 + n:]
    views = [bytearray(raw[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]) for v in doc['bufferViews']]
    for mesh in doc['meshes']:
        for prim in mesh['primitives']:
            for name, kind, top in (('WEIGHTS_0', np.uint8, 255), ('TEXCOORD_0', np.uint16, 65535)):
                acc = doc['accessors'][prim['attributes'][name]] if name in prim['attributes'] else None
                if not acc or acc['componentType'] != 5126:
                    continue
                a = np.frombuffer(bytes(views[acc['bufferView']]), np.float32).reshape(acc['count'], -1).astype(np.float64)
                assert a.min() >= 0 and a.max() <= 1, name + ' out of 0..1'
                q = np.floor(a * top)
                if name == 'WEIGHTS_0':  # the four must make 255 exactly: what is left over goes to the largest
                    q[np.arange(len(q)), q.argmax(1)] += top - q.sum(1)
                else:
                    q = np.round(a * top)
                views[acc['bufferView']] = bytearray(q.astype(kind).tobytes())
                acc['componentType'], acc['normalized'] = (5121 if kind is np.uint8 else 5123), True
                acc.pop('min', None), acc.pop('max', None)
    out = bytearray()
    for v, b in zip(doc['bufferViews'], views):
        out += b'\0' * (-len(out) % 4)
        v['byteOffset'], v['byteLength'] = len(out), len(b)
        out += b
    out += b'\0' * (-len(out) % 4)
    doc['buffers'][0]['byteLength'] = len(out)
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(out)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(out), b'BIN\0') + out)


# ---------------------------------------------------------------------------------------------------------------
# the checks

def checks(V, T, W, K, poses):
    one, first, E, rest = edges_of(V, T)
    v, w = V[first], W[first]
    names = [b[0] for b in BONES]
    mouth = (w[E[:, 0], names.index('jaw')] > 0) | (w[E[:, 1], names.index('jaw')] > 0) if 'mouth' in K else np.zeros(len(E), bool)
    out = {}
    for name, clip in K['clips'].items():
        most, least = strain(v, w, E, rest, poses[name])
        slide = 0.0
        for f, G in enumerate(poses[name]):  # a foot that should stand: is its ball where it was put?
            ch = channels(clip, f / FPS)
            for leg, (_, _, _, _, toes, _) in LEGS.items():
                if ch.get((leg, 'z'), 0) > 1e-6 or ch.get((leg, 'ride'), 0) > 0:
                    continue
                J = Vector(K['joints'][toes])
                slide = max(slide, ((G[toes] @ J) - (J + Vector((ch.get((leg, 'x'), 0), -ch.get((leg, 'f'), 0), 0)))).length)
        out[name] = (most[~mouth].max(), np.quantile(most[~mouth], 0.999), (most[~mouth] > 1.6).sum(), least[~mouth].min(),
                     most[mouth].max() if mouth.any() else 1, slide)
    return out, len(E)


def marks_of(K):
    """What the page plays each clip by (client/monster-rig.js)."""
    out = {}
    for name, c in K['clips'].items():
        m = out[name] = {'len': round(frames(c) / FPS, 4)}
        if c.get('loop'):
            m['loop'] = 1
        if 'steps' in c:
            m['stride'] = round(c['steps']['stride'], 3)
        for k in ('hit', 'off', 'land'):
            if k in c:
                m[k] = round(c[k], 4)
    return out


def plain(look):
    """The model in one piece: kept in raw/ from the first time, for assets/ is written over."""
    src, kept = os.path.join(OUT, look, KIND + '.glb'), os.path.join(RAW, look + '.glb')
    if not os.path.exists(kept):
        data = open(src, 'rb').read()
        assert b'"skins"' not in data[:struct.unpack_from('<I', data, 12)[0] + 20], src + ' has bones already, and its plain model is not in ' + RAW
        os.makedirs(RAW, exist_ok=True)
        shutil.copyfile(src, kept)
    return kept


def main():
    files = {look: plain(look) for look in ('fine', 'low')}
    for look in LOOKS:
        K = load(KIND, look, files['fine'], files['low'])
        for c in K['clips'].values():  # (a clip is whole frames long: a loop's last key is its first)
            c['len'] = round(c['len'] * FPS) / FPS
        use(K)
        mon_rig_skin.size(K['size'] / mon_rig_skin.SIZE)
        mon_rig_skin.SIZE = K['size']
        ob = read(files[look])
        if 'mouth' in K:
            open_mouth(ob, K['mouth'])
        V, T = arrays(ob)
        poses = all_poses(K)
        W, _, _ = weigh(V, T, K)
        if 'mouth' in K:
            W = mouth_weights(ob, V, W, K)
        arm = skeleton(K, KIND)
        bind(ob, arm, W)
        key(arm, K, poses)
        dst, marks = os.path.join(OUT, look, KIND + '.glb'), marks_of(K)
        write(dst, look, marks)
        slim(dst)
        res, edges = checks(V, T, W, K, poses)
        print(f'{look}/{KIND}: {len(BONES)} bones, {len(T)} triangles, {len(V)} vertices, {os.path.getsize(dst) / 1024:.0f} KB  →  {dst}')
        print(f'  a vertex has {np.count_nonzero(W, 1).mean():.2f} bones on average; the stretch test: {edges} edges, every frame of every clip')
        for name, (most, most999, over, least, jaw, slide) in res.items():
            clip = K['clips'][name]
            print(f'  {name:7s} {clip["len"]:.3f} s, {frames(clip) + 1} keys{", a loop" if clip.get("loop") else ""}: the worst edge ×{most:.2f} (999 of 1000 under ×{most999:.2f}; '
                  f'{over} over ×1.6; the most squeezed ×{least:.2f}; the mouth\'s ×{jaw:.2f}); a standing foot is off its place by {slide * 1000:.1f} mm at most')
        print('  marks', json.dumps(marks))


if __name__ == '__main__':
    main()
