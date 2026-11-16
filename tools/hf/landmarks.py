# Fits the landmarks' models that Higgsfield made to the game:  python3 tools/hf/landmarks.py [raw] [out] [config] [only]
#   raw:    tools/hf/raw/model/landmark/<name>.glb, as they came (tools/hf/fetch.mjs)
#   out:    assets/models/landmark/<name>.glb (client/landmarks.js)
#   config: shared/config/landmarks.js: a landmark is made the size it has there (w across its front, d deep, h high;
#           0: that side keeps the model's own proportion to its height)
# Needs Blender's module (pip install bpy). As a creature's low look (tools/hf/build.py, whose tools these are): standing
# on 0, its middle over 0, looking along -Y (the game's +z), one piece, no picture: each face its picture's colour.
# A building comes drawn from the front-left and so stands askew: it is turned (TURN) and then squared to the axes.
# Never edit a .glb by hand: change this script and run it again; look at the result with tools/hf/preview.py.
import bpy, math, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build as B

args = [a for a in sys.argv[1:] if not a.startswith('-')]
RAW = args[0] if len(args) > 0 else 'tools/hf/raw/model/landmark'
OUT = args[1] if len(args) > 1 else 'assets/models/landmark'
CONFIG = args[2] if len(args) > 2 else 'shared/config/landmarks.js'
ONLY = args[3] if len(args) > 3 else ''

TRIS = 8000  # triangles a model at most
# degrees a model is turned about the upright so that its front looks along -Y (seen in the preview, YAW=0)
TURN = {'palace': 0, 'castle': -90, 'mermaid': -90, 'tram': -90}
SQUARED = ('palace', 'castle', 'tram')  # what has straight sides: turned the rest of the way to the axes


def sizes():
    """name → (w, d, h) of the game's config: m."""
    text = open(CONFIG, encoding='utf8').read()
    out = {}
    for m in re.finditer(r'^\s*(\w+): \{[^\n]*?\bw: ([\d.]+), d: ([\d.]+), h: ([\d.]+)', text, re.M):
        out[m.group(1)] = tuple(float(m.group(i)) for i in (2, 3, 4))
    return out


def build(name, w, d, h):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(RAW, name + '.glb'))
    ob = B.one_mesh()
    B.fit(ob, h, TURN.get(name, 0), name in SQUARED)
    # (as wide and as deep as it is in the city: the picture it was made from knows nothing of the map's house)
    lo, hi = B.bounds(ob)
    ob.scale = (w / (hi.x - lo.x) if w else 1, d / (hi.y - lo.y) if d else 1, 1)
    bpy.ops.object.transform_apply(scale=True)
    B.thin(ob, TRIS)
    B.paint_corners(ob, B.picture_of(ob))
    B.one_paint(ob, None)
    for layer in list(ob.data.uv_layers):
        ob.data.uv_layers.remove(layer)
    for im in list(bpy.data.images):
        bpy.data.images.remove(im)
    ob.name = ob.data.name = name
    dst = os.path.join(OUT, name + '.glb')
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=dst, export_format='GLB', use_selection=False, export_apply=True, export_yup=True,
        export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False,
        export_vertex_color='MATERIAL', export_normals=False, export_tangents=False, export_draco_mesh_compression_enable=False,
    )
    ob.data.calc_loop_triangles()
    lo, hi = B.bounds(ob)
    print(f'  built  {name}: {len(ob.data.loop_triangles)} triangles, {hi.x - lo.x:.1f} × {hi.y - lo.y:.1f} × {hi.z - lo.z:.1f} m, {os.path.getsize(dst) / 1024:.0f} KB')


if __name__ == '__main__':
    S = sizes()
    for f in sorted(os.listdir(RAW)):
        name = f[:-4]
        if not f.endswith('.glb') or ONLY not in f:
            continue
        if name not in S:
            print(f'  skipped  {f}: no size in {CONFIG}')
            continue
        build(name, *S[name])
