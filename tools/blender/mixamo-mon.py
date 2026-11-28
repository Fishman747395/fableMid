# A creature's rigged model and clips from Mixamo (mixamo.com: a free auto-rigger and a library of motion-captured
# clips for human-like bodies), joined into one file the page plays:
#   python3 tools/blender/mixamo-mon.py <kind> [in folder: tools/hf/raw/mixamo/<kind>] [out folder: assets/models/mon/rig]
# The folder holds one FBX a clip, named as the page names the clip (CLIPS): idle.fbx downloaded «With Skin» (the
# body, its bones and its picture: the kind's fine model, tools/hf/raw/mixamo/<kind>.fbx, uploaded to Mixamo and
# rigged there), the others «Without Skin» (bones and motion only), FBX Binary, 30 fps, walk and run «In Place».
# Out: <kind>.glb (the skinned body as tall as its kind, feet at 0, looking along +z in three.js; one clip a name) and
# its line in rig.json (the numbers the page needs: where the blow lands in `attack`, how far a loop of `walk` and of
# `run` carries the body; tools/blender/mon-rig.py writes the same file's other lines).
# Units: metres, seconds. Never edit a .glb by hand: change this and run it again.
import json, os, sys
import bpy
from mathutils import Vector

ARGS = [a for a in sys.argv[1:] if not a.startswith('-')]
KIND = ARGS[0] if ARGS else 'orc'
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SRC = ARGS[1] if len(ARGS) > 1 else os.path.join(ROOT, 'tools', 'hf', 'raw', 'mixamo', KIND)
OUT = ARGS[2] if len(ARGS) > 2 else os.path.join(ROOT, 'assets', 'models', 'mon', 'rig')
CLIPS = ['idle', 'walk', 'run', 'attack', 'hit', 'die']  # the page's names; idle first: it brings the body
LOOPS = {'walk', 'run'}  # clips whose body must end where it began (any drift of the hips across is taken out)
SIDE = 1024  # px: the picture's side at most
FPS = 30
# the bone that holds the weapon (its lowest point after its highest is where the blow lands), and the feet
HAND, FEET = 'mixamorig:RightHand', ('mixamorig:LeftFoot', 'mixamorig:RightFoot')
PLANT = 0.04  # m: a foot this near its lowest is on the ground


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


def load(name):
    """Imports a clip's file; returns its armature and its action, named as the clip."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=os.path.join(SRC, name + '.fbx'))
    new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == 'ARMATURE')
    act = arm.animation_data.action
    act.name = name
    return arm, act, new


def detrend(act):
    """A loop's hips drift across (In Place left off, or its own sway): the straight line from its first key to its
    last is taken out of the two channels across, so it ends where it began."""
    for fc in act.fcurves if hasattr(act, 'fcurves') else [c for l in act.layers for s in l.strips for b in s.channelbags for c in b.fcurves]:
        if not fc.data_path.endswith('location') or 'Hips' not in fc.data_path or fc.array_index == 1:
            continue  # (the hips bone's own y is up: its bounce stays)
        k = fc.keyframe_points
        if len(k) < 2:
            continue
        (t0, v0), (t1, v1) = k[0].co, k[-1].co
        for p in k:
            d = (p.co[0] - t0) / (t1 - t0) * (v1 - v0)
            p.co[1] -= d
            p.handle_left[1] -= d
            p.handle_right[1] -= d


def track(arm, act, frames):
    """Where the hand and the feet are, in the world, at every frame of an action (the body's own armature plays it)."""
    arm.animation_data.action = act
    sc = bpy.context.scene
    out = []
    for f in frames:
        sc.frame_set(f)
        out.append({b: (arm.matrix_world @ arm.pose.bones[b].head).copy() for b in (HAND, *FEET)})
    return out


def numbers(arm, acts):
    """rig.json's line: the blow's moment in `attack`, the strides of `walk` and `run`."""
    line = {}
    for name, act in acts.items():
        a, b = int(act.frame_range[0]), int(act.frame_range[1])
        at = track(arm, act, range(a, b + 1))
        length = (b - a) / FPS
        if name == 'attack':
            ys = [p[HAND].z for p in at]
            top = max(range(len(ys)), key=lambda i: ys[i])
            low = min(range(top, len(ys)), key=lambda i: ys[i])
            line['attack'] = {'hit': round(low / FPS, 3), 'len': round(length, 3)}
        if name in LOOPS:
            strides = []
            for foot in FEET:
                zs = [p[foot].z for p in at]
                down = [p[foot].y for p, z in zip(at, zs) if z < min(zs) + PLANT]
                share = len(down) / len(at)
                # (a foot on the ground slides back under the body as far as the body goes in that share of the loop)
                strides.append((max(down) - min(down)) / share if share else 0)
            line[name] = {'stride': round(sum(strides) / len(strides), 3), 'len': round(length, 3)}
    return line


def main():
    clear()
    body, idle, keep = load('idle')
    acts = {'idle': idle}
    for name in CLIPS[1:]:
        if not os.path.exists(os.path.join(SRC, name + '.fbx')):
            print('no clip:', name)
            continue
        arm, act, new = load(name)
        acts[name] = act
        for o in new:
            bpy.data.objects.remove(o, do_unlink=True)  # (its bones are the body's by name: the action plays on the body)
    for name in LOOPS & acts.keys():
        detrend(acts[name])
    line = numbers(body, acts)
    # every clip a track of its own, muted: the exporter writes one animation a track, by its name
    body.animation_data.action = None
    for name in CLIPS:
        if name in acts:
            t = body.animation_data.nla_tracks.new()
            t.name = name
            t.strips.new(name, int(acts[name].frame_range[0]), acts[name])
            t.mute = True
    for img in bpy.data.images:
        if max(img.size) > SIDE:
            k = SIDE / max(img.size)
            img.scale(round(img.size[0] * k), round(img.size[1] * k))
    for o in list(bpy.data.objects):
        if o not in keep:
            bpy.data.objects.remove(o, do_unlink=True)
    os.makedirs(OUT, exist_ok=True)
    out = os.path.join(OUT, KIND + '.glb')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=True, export_animation_mode='NLA_TRACKS',
                              export_force_sampling=True, export_frame_step=1, export_image_format='JPEG', export_cameras=False, export_lights=False)
    rig = os.path.join(OUT, 'rig.json')
    all_ = json.load(open(rig)) if os.path.exists(rig) else {}
    all_[KIND] = line
    json.dump(all_, open(rig, 'w'), separators=(',', ':'))
    mesh = next(o for o in keep if o.type == 'MESH')
    print(KIND, 'clips:', list(acts), 'bones:', len(body.data.bones), 'triangles:', sum(len(p.vertices) - 2 for p in mesh.data.polygons), 'bytes:', os.path.getsize(out))
    print('rig.json', KIND, line)


main()
