# Fits the island's props that Higgsfield made to the game:  python3 tools/hf/props.py [raw] [out] [config] [only]
#   raw:    tools/hf/raw/model/prop/<kind>.glb, as they came (tools/hf/fetch.mjs): one mesh, its largest side 1,
#           some 8000 triangles, one 2048 px picture
#   out:    assets/models/prop/<kind>.glb (client/island-props.js): TWO meshes in one file, `<kind>` (near the
#           camera) and `<kind>-far`, both wearing the one picture
#   config: shared/config/island.js: a prop's model is as big as the middle of its kind's `size` there (ISLE.props.kinds:
#           m, its largest side); the page scales each thing from that to its own size
#   only:   a part of a file's name: only those are made again
# Needs Blender's module (pip install bpy). A model leaves standing on 0 with the middle of its foot over 0, 0:
#   near    NEAR triangles: seen from a few metres its outline is still the model's (TRIS: the kinds that need
#           more or do with less)
#   far     FAR triangles: drawn past some 100 m, where the thing is a few dozen dots high; hundreds of them are in
#           a picture at once
#   picture PICTURE px, JPEG (GLTFLoader of three r160 reads it); GLOW kinds get a second, small one of what shines
#           in their own picture (the mushrooms' caps, the obsidian's veins, the embers, the crystals): the page adds
#           it as the thing's own light by night: no lamp
# It prints each kind's foot (the half sides of what stands under FOOT m, as shares of its size): the walls' numbers
# in ISLE.props.kinds are taken from these.
# Never edit a .glb by hand: change this script and run it again; look at the result with tools/hf/prop-sheet.py.
import bpy, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build as B

args = [a for a in sys.argv[1:] if not a.startswith('-')]
RAW = args[0] if len(args) > 0 else 'tools/hf/raw/model/prop'
OUT = args[1] if len(args) > 1 else 'assets/models/prop'
CONFIG = args[2] if len(args) > 2 else 'shared/config/island.js'
ONLY = args[3] if len(args) > 3 else ''

NEAR, FAR = 2000, 320  # triangles: a model near the camera (within some 70 m: client/island-props.js PROPS.near), and far from it
# the kinds that need more (a dead tree is all branches; a boat's ribs and mast), or less (the mushrooms and the
# boulders are small and stand many together: forty near the camera at once)
TRIS = {'swamp-tree': (2400, 700), 'charred-tree': (2000, 600), 'boat-wreck': (2600, 420), 'moon-shrooms': (1500, 380), 'boulder': (1400, 260)}
PICTURE, SHINE = 1024, 512  # px: the side of a model's picture, and of the picture of what shines
QUALITY = 82  # the pictures' JPEG quality
FOOT = 1.5  # m: what of a thing stands lower than this is its foot (a body meets it)
TRUNKS = ('swamp-tree', 'charred-tree')  # their middle is their trunk's (between TRUNK shares of their height), not their roots'
TRUNK = (0.25, 0.45)


# What shines in a kind's picture: (r, g, b: 0..1 as the picture has them) → 0..1.
def ramp(v, a, b):
    return np.clip((v - a) / (b - a), 0, 1)


GLOW = {
    'moon-shrooms': lambda r, g, b: ramp(np.maximum(g, b), 0.6, 0.9) * 0.9,  # the pale caps and gills
    'obsidian': lambda r, g, b: ramp(r - np.maximum(g, b), 0.12, 0.4),  # the red veins
    'charred-tree': lambda r, g, b: ramp(r - b, 0.22, 0.45) * ramp(r, 0.35, 0.6),  # the embers in the cracks
    'crystals': lambda r, g, b: ramp(b - g, 0.14, 0.4) * ramp(b, 0.45, 0.8) * 0.45,  # the quartz, faintly
}


def sizes():
    """kind → the middle of its `size` in the game's config: m."""
    text = open(CONFIG, encoding='utf8').read()
    body = text[text.index('  props: {'):]
    return {m.group(1): (float(m.group(2)) + float(m.group(3))) / 2 for m in re.finditer(r"^\s*'?([\w-]+)'?: \{ size: \[([\d.]+), ([\d.]+)\]", body, re.M)}


def count(ob):
    ob.data.calc_loop_triangles()
    return len(ob.data.loop_triangles)


def thinned(ob, name, most):
    """A copy of the model with `most` triangles at most."""
    c = ob.copy()
    c.data = ob.data.copy()
    c.name = c.data.name = name
    bpy.context.scene.collection.objects.link(c)
    bpy.ops.object.select_all(action='DESELECT')
    c.select_set(True)
    bpy.context.view_layer.objects.active = c
    B.thin(c, most)
    for p in c.data.polygons:
        p.use_smooth = True
    return c


def shine(name, img):
    """The picture of what shines of a model's own picture (made smaller): its colour where the kind's rule says, black elsewhere."""
    small = img.copy()
    small.scale(SHINE, SHINE)
    px = np.array(small.pixels[:], dtype=np.float32).reshape(SHINE, SHINE, 4)
    bpy.data.images.remove(small)
    srgb = np.where(px[..., :3] <= 0.0031308, px[..., :3] * 12.92, 1.055 * np.power(np.maximum(px[..., :3], 1e-6), 1 / 2.4) - 0.055)  # (the rules are written for the picture as it looks)
    k = GLOW[name](srgb[..., 0], srgb[..., 1], srgb[..., 2])
    out = np.ones((SHINE, SHINE, 4), dtype=np.float32)
    out[..., :3] = px[..., :3] * k[..., None]
    glow = bpy.data.images.new(name + '-glow', SHINE, SHINE, alpha=False)
    glow.pixels.foreach_set(out.ravel())
    glow.pack()
    return glow, float(k.mean())


def build(name, size):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(RAW, name + '.glb'), merge_vertices=True)  # (merged: a seam of its picture is no crack when triangles are taken off)
    ob = B.one_mesh()
    was = count(ob)
    # its size, then its place: standing on 0, the middle of its foot (a tree's: of its trunk) over 0, 0
    lo, hi = B.bounds(ob)
    k = size / max(hi - lo)
    ob.scale = (k, k, k)
    bpy.ops.object.transform_apply(scale=True)
    lo, hi = B.bounds(ob)
    h = hi.z - lo.z
    band = (lo.z + TRUNK[0] * h, lo.z + TRUNK[1] * h) if name in TRUNKS else (lo.z, lo.z + min(FOOT, h))
    low = [v.co for v in ob.data.vertices if band[0] <= v.co.z <= band[1]]
    cx = (min(v.x for v in low) + max(v.x for v in low)) / 2
    cy = (min(v.y for v in low) + max(v.y for v in low)) / 2
    ob.location = (-cx, -cy, -lo.z)
    bpy.ops.object.transform_apply(location=True)
    low = [v.co for v in ob.data.vertices if (band[0] - lo.z) <= v.co.z <= (band[1] - lo.z)]
    foot = (max(abs(v.x) for v in low) / size, max(abs(v.y) for v in low) / size)
    lo, hi = B.bounds(ob)
    # its picture, smaller; what shines in it
    img = B.picture_of(ob)
    mat = ob.data.materials[0]
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Metallic'].default_value = 0
    bsdf.inputs['Roughness'].default_value = 1
    lit = ''
    if name in GLOW:
        glow, share = shine(name, img)
        node = mat.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = glow
        mat.node_tree.links.new(node.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 1
        lit = f', {share * 100:.1f}% of its picture shines'
    img.scale(PICTURE, PICTURE)
    img.pack()
    near_n, far_n = TRIS.get(name, (NEAR, FAR))
    near = thinned(ob, name, near_n)
    far = thinned(ob, name + '-far', far_n)
    bpy.data.objects.remove(ob)
    dst = os.path.join(OUT, name + '.glb')
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=dst, export_format='GLB', use_selection=False, export_apply=True, export_yup=True,
        export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False,
        export_image_format='JPEG', export_jpeg_quality=QUALITY, export_image_quality=QUALITY,
        export_normals=True, export_tangents=False, export_draco_mesh_compression_enable=False,
    )
    print(f'  built  {name}: {was} → {count(near)} / {count(far)} triangles, {hi.x - lo.x:.1f} × {hi.y - lo.y:.1f} × {hi.z - lo.z:.1f} m, '
          f'foot {foot[0]:.2f} × {foot[1]:.2f} of its size{lit}, {os.path.getsize(dst) / 1024:.0f} KB')
    return os.path.getsize(dst)


if __name__ == '__main__':
    S = sizes()
    total = 0
    for f in sorted(os.listdir(RAW)):
        name = f[:-4]
        if not f.endswith('.glb') or ONLY not in f:
            continue
        if name not in S:
            print(f'  skipped  {f}: no size in {CONFIG}')
            continue
        total += build(name, S[name])
    print(f'  all: {total / 1024:.0f} KB')
