# Fits the creatures' models that Higgsfield made to the game:  python3 tools/hf/build.py [raw] [out] [config] [only]
#   raw:    tools/hf/raw/model/<look>/<kind>.glb, as they came (tools/hf/fetch.mjs)
#   out:    assets/models/mon/<look>/<kind>.glb and index.json, the list of what there is (client/monster-looks.js)
#   config: shared/config/bestiary.js: a creature is made as high as its kind is there (SPECIES[kind].h)
#   only:   a part of a file's name: only those are made again
# Needs Blender's module (pip install bpy). A model comes any size, looking any way, with a 2048 px picture on it.
# It leaves standing on 0, looking along -Y (the game's +z), as high as its kind, in one piece with one paint:
#   low:  no picture at all: each face takes the picture's colour under it into its corners (the game shows them flat)
#   fine: its picture made smaller and kept
# Never edit a .glb by hand: change this script and run it again.
import bpy, bmesh, json, math, os, re, sys
from mathutils import Vector

args = [a for a in sys.argv[1:] if not a.startswith('-')]
RAW = args[0] if len(args) > 0 else 'tools/hf/raw/model'
OUT = args[1] if len(args) > 1 else 'assets/models/mon'
CONFIG = args[2] if len(args) > 2 else 'shared/config/bestiary.js'
ONLY = args[3] if len(args) > 3 else ''

LOOKS = ('low', 'fine')
TRIS = {'low': 7000, 'fine': 14000}  # triangles a model at most (more are taken off)
PICTURE = 1024  # px: the side of a fine model's picture
# degrees a model is turned about the upright to look along -Y: by look (who made it), then by 'look/kind'
TURN = {'low': -90, 'fine': 0, 'fine/centaur': -90, 'low/nightmare': 0, 'low/unicorn': 0}
# The four-legged ones were drawn from the front-left and often come standing askew (up to 45 degrees): a long body
# is turned the rest of the way, so that its length lies along the way it looks. Not the others: a sword held out
# or a wing would be taken for the body's length.
LONG = ('wolf', 'predator', 'salamander', 'nightmare', 'unicorn', 'centaur', 'cerberus')


def heights():
    """SPECIES[kind].h of the game's config: m."""
    text = open(CONFIG, encoding='utf8').read()
    body = text[text.index('export const SPECIES'):]
    body = body[:body.index('\n};')]
    return {m.group(1): float(m.group(2)) for m in re.finditer(r'^\s*(\w+): \{[^\n]*?\bh: ([\d.]+)', body, re.M)}


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def one_mesh():
    """Everything that came, joined into one object with its place and size made its own."""
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in list(bpy.data.objects):
        if o != ob:
            bpy.data.objects.remove(o)
    return ob


def bounds(ob):
    xs = [ob.matrix_world @ v.co for v in ob.data.vertices]
    return Vector((min(v.x for v in xs), min(v.y for v in xs), min(v.z for v in xs))), Vector((max(v.x for v in xs), max(v.y for v in xs), max(v.z for v in xs)))


def fit(ob, h, turn, long):
    ob.rotation_mode = 'XYZ'  # (as it came it is turned by a quaternion: the angles would be ignored)
    ob.rotation_euler = (0, 0, math.radians(turn))
    bpy.ops.object.transform_apply(rotation=True)
    if long:
        ob.rotation_euler = (0, 0, math.radians(-askew(ob)))
        bpy.ops.object.transform_apply(rotation=True)
    lo, hi = bounds(ob)
    k = h / (hi.z - lo.z)
    ob.scale = (k, k, k)
    bpy.ops.object.transform_apply(scale=True)
    lo, hi = bounds(ob)
    ob.location = (-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z)
    bpy.ops.object.transform_apply(location=True)


def askew(ob):
    """Degrees its length (seen from above) stands off the nearer of the two axes."""
    pts = [(v.co.x, v.co.y) for v in ob.data.vertices]
    mx = sum(p[0] for p in pts) / len(pts)
    my = sum(p[1] for p in pts) / len(pts)
    sxx = sum((p[0] - mx) ** 2 for p in pts)
    syy = sum((p[1] - my) ** 2 for p in pts)
    sxy = sum((p[0] - mx) * (p[1] - my) for p in pts)
    a = math.degrees(0.5 * math.atan2(2 * sxy, sxx - syy))  # the long axis, from +X
    return (a + 45) % 90 - 45


def thin(ob, most):
    me = ob.data
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    if n <= most:
        return
    mod = ob.modifiers.new('thin', 'DECIMATE')
    mod.ratio = most / n
    bpy.ops.object.modifier_apply(modifier=mod.name)


def picture_of(ob):
    for mat in ob.data.materials:
        if mat and mat.node_tree:
            for node in mat.node_tree.nodes:
                if node.type == 'TEX_IMAGE' and node.image:
                    return node.image
    return None


def paint_corners(ob, img):
    """low: each face's colour is the picture's under it (its middle and the three points halfway to its corners)."""
    me = ob.data
    w, h = img.size
    px = list(img.pixels)  # (read once: reading it value by value is very slow)
    uv = me.uv_layers.active.data
    col = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')

    def at(u, v):
        x = min(w - 1, max(0, int((u % 1) * w)))
        y = min(h - 1, max(0, int((v % 1) * h)))
        i = (y * w + x) * 4
        return px[i], px[i + 1], px[i + 2]

    for poly in me.polygons:
        uvs = [uv[i].uv for i in poly.loop_indices]
        mid = sum(uvs, Vector((0, 0))) / len(uvs)
        spots = [mid] + [(mid + p) / 2 for p in uvs]
        rgb = [sum(c) / len(spots) for c in zip(*(at(p.x, p.y) for p in spots))]
        lin = [srgb_to_linear(c) for c in rgb]
        for i in poly.loop_indices:
            col.data[i].color = (lin[0], lin[1], lin[2], 1)
    me.color_attributes.active_color = col
    me.color_attributes.render_color_index = me.color_attributes.find('Color')


def one_paint(ob, img):
    """One plain paint: its colour from the corners (low) or from the picture (fine); nothing shines."""
    mat = bpy.data.materials.new('creature')
    nt = mat.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Metallic'].default_value = 0
    bsdf.inputs['Roughness'].default_value = 0.9
    if img:
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = img
        nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    else:
        attr = nt.nodes.new('ShaderNodeVertexColor')
        attr.layer_name = 'Color'
        nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
    ob.data.materials.clear()
    ob.data.materials.append(mat)
    for poly in ob.data.polygons:
        poly.material_index = 0


def build(look, kind, h):
    src = os.path.join(RAW, look, kind + '.glb')
    dst = os.path.join(OUT, look, kind + '.glb')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src)
    ob = one_mesh()
    fit(ob, h, TURN.get(look + '/' + kind, TURN[look]), kind in LONG)
    thin(ob, TRIS[look])
    img = picture_of(ob)
    if look == 'low':
        paint_corners(ob, img)
        one_paint(ob, None)
        for layer in list(ob.data.uv_layers):
            ob.data.uv_layers.remove(layer)
    else:
        img.scale(PICTURE, PICTURE)
        one_paint(ob, img)
    for im in list(bpy.data.images):
        if im != img or look == 'low':
            bpy.data.images.remove(im)
    ob.name = ob.data.name = kind
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=dst, export_format='GLB', use_selection=False, export_apply=True, export_yup=True,
        export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False,
        # (low: no normals either: the game shows its faces flat, and three.js then works them out by itself)
        export_vertex_color='MATERIAL' if look == 'low' else 'NONE', export_normals=look != 'low', export_tangents=False,
        export_image_format='JPEG', export_image_quality=85, export_draco_mesh_compression_enable=False,
    )
    ob.data.calc_loop_triangles()
    lo, hi = bounds(ob)
    print(f'  built  {look}/{kind}: {len(ob.data.loop_triangles)} triangles, {hi.x - lo.x:.2f} × {hi.y - lo.y:.2f} × {hi.z - lo.z:.2f} m, {os.path.getsize(dst) / 1024:.0f} KB')


def main():
    H = heights()
    for look in LOOKS:
        folder = os.path.join(RAW, look)
        for name in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
            kind = name[:-4]
            if not name.endswith('.glb') or ONLY not in look + '/' + name:
                continue
            if kind not in H:
                print(f'  skipped  {look}/{name}: no such kind in SPECIES')
                continue
            build(look, kind, H[kind])
    index = {look: sorted(f[:-4] for f in os.listdir(os.path.join(OUT, look)) if f.endswith('.glb')) if os.path.isdir(os.path.join(OUT, look)) else [] for look in LOOKS}
    json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), indent=1)
    print('index.json:', {k: len(v) for k, v in index.items()})


# (tools/hf/landmarks.py takes this file's tools: it must not build the creatures by being read)
if __name__ == '__main__':
    main()
