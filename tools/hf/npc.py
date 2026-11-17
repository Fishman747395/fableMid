# The people of the places as the game draws them (client/npc-view.js): one .glb a person, from Meshy's rigged
# files (one file a clip: Meshy rigs the body anew for each clip, with the same bones), joined into one body with its
# clips named as the page plays them (`idle`, `talk`), its feet at 0, its height true, looking along +z (three.js),
# its picture shrunk.
#   python3 tools/hf/npc.py <raw folder: tools/hf/raw/model/npc> <out folder: assets/models/npc>
# Units: metres.
import bpy, sys, os
from mathutils import Vector

RAW, OUT = sys.argv[-2], sys.argv[-1]
# Each person: his height (m), his clips (the page's name → the raw file), his picture's side (px).
PEOPLE = {
    'elder': {'height': 1.72, 'clips': {'idle': 'elder-idle.glb', 'talk': 'elder-talk.glb'}, 'side': 1024},
}


def bounds(meshes):
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        pts += [o.matrix_world @ v.co for v in me.vertices]
        ev.to_mesh_clear()
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def build(name, P):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    first = True
    arm = None
    for clip, file in P['clips'].items():
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(RAW, file))
        new = [o for o in bpy.data.objects if o not in before]
        a = next(o for o in new if o.type == 'ARMATURE')
        act = a.animation_data.action if a.animation_data else None
        if act is None and bpy.data.actions:
            act = bpy.data.actions[-1]
        act.name = clip
        act.use_fake_user = True
        if first:
            arm, first = a, False
        else:
            for o in new:  # (the body is the first file's: only the clip is taken from the others)
                bpy.data.objects.remove(o, do_unlink=True)
    # every clip on a track of its own, as the exporter writes one animation a track
    arm.animation_data_create()
    arm.animation_data.action = None
    for act in [a for a in bpy.data.actions if a.name in P['clips']]:
        tr = arm.animation_data.nla_tracks.new()
        tr.name = act.name
        tr.strips.new(act.name, int(act.frame_range[0]), act)
    # (anything not bound to the bones goes: Blender's importer adds a sphere it draws bones with)
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and not any(m.type == 'ARMATURE' for m in o.modifiers)]:
        bpy.data.objects.remove(o, do_unlink=True)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    # its true height, its feet at 0, its middle over 0, 0 (in its rest pose: no clip on)
    for tr in arm.animation_data.nla_tracks:
        tr.mute = True
    bpy.context.view_layer.update()
    lo, hi = bounds(meshes)
    k = P['height'] / (hi.z - lo.z)
    arm.scale = arm.scale * k
    bpy.context.view_layer.update()
    lo, hi = bounds(meshes)
    arm.location -= Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    for tr in arm.animation_data.nla_tracks:
        tr.mute = False
    # its picture shrunk
    for img in bpy.data.images:
        if img.size[0] > P['side']:
            img.scale(P['side'], P['side'])
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_animations=True, export_nla_strips=True,
                              export_image_format='JPEG', export_jpeg_quality=85, export_apply=False)
    print(name, 'height', P['height'], 'scale', round(k, 4), 'clips', list(P['clips']), 'bytes', os.path.getsize(path))


os.makedirs(OUT, exist_ok=True)
for name, P in PEOPLE.items():
    build(name, P)
