# The chest of the island's chests (shared/chests.js, client/chests-view.js), fitted to the game:
#   python3 tools/blender/chest.py        (needs numpy and Pillow; no Blender: the kit's model is taken as it is)
# in:   tools/free-assets/props-kit/Exports/glTF/Chest_Wood.gltf + .bin, Textures/T_Trim_{Furniture,Metal}_BaseColor.png
#       (Quaternius' Fantasy Props MegaKit, CC0: License_Standard.txt beside them)
# out:  assets/models/prop/chest.glb: two things, `base` and `lid`, each of two parts: its wood (the material `wood`)
#       and its iron (`metal`: the page paints it by the chest's rarity). The lid's own place is its hinge (the back
#       edge of the box), so the page opens it by turning it about x. The kit's bones are left out: the lid is one
#       stiff piece. It stands on 0 with its middle over 0, 0, its front along the game's +z, SIZE m long.
# Never edit a .glb by hand: change this script and run it again.
import io
import json
import os
import struct

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
KIT = os.path.join(ROOT, 'tools/free-assets/props-kit')
SRC = os.path.join(KIT, 'Exports/glTF/Chest_Wood.gltf')
OUT = os.path.join(ROOT, 'assets/models/prop/chest.glb')
SIZE = 1.0  # m: the chest's length (the kit's is 1.28)
PX = 256  # px: the side of each picture (a chest is a metre long: sharp from two metres on)
QUALITY = 85  # JPEG
PICS = {'MI_Trim_Furniture': ('wood', 'T_Trim_Furniture_BaseColor.png'), 'MI_Trim_Metal': ('metal', 'T_Trim_Metal_BaseColor.png')}
PARTS = {'Chest_Wood_Base': 'base', 'Chest_Wood_Lid': 'lid'}
HINGE = 'Chest_Top'  # the kit's bone the lid turns about

g = json.load(open(SRC))
raw = open(os.path.splitext(SRC)[0] + '.bin', 'rb').read()
TYPES = {5126: 'f4', 5123: 'u2', 5125: 'u4', 5121: 'u1'}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def read(i):
    a = g['accessors'][i]
    v = g['bufferViews'][a['bufferView']]
    assert 'byteStride' not in v, 'the kit\'s file keeps its numbers apart: a stride is not read here'
    n = WIDTH[a['type']]
    return np.frombuffer(raw, TYPES[a['componentType']], a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)


lo = np.min([g['accessors'][p['attributes']['POSITION']]['min'] for m in g['meshes'] for p in m['primitives']], 0)
hi = np.max([g['accessors'][p['attributes']['POSITION']]['max'] for m in g['meshes'] for p in m['primitives']], 0)
k = SIZE / (hi[0] - lo[0])
off = np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2], np.float32)  # (its middle over 0, 0, its foot on 0)
hinge = (np.array(next(n for n in g['nodes'] if n['name'] == HINGE)['translation'], np.float32) - off) * k

blob = bytearray()
views, accessors, images, textures, materials, meshes, nodes = [], [], [], [], [], [], []


def view(data, target=None):
    while len(blob) % 4:
        blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})})
    blob.extend(data)
    return len(views) - 1


def accessor(arr, kind, target):
    arr = np.ascontiguousarray(arr)
    a = {'bufferView': view(arr.tobytes(), target), 'componentType': {'float32': 5126, 'uint16': 5123}[arr.dtype.name], 'count': len(arr), 'type': kind}
    if kind == 'VEC3' and target == 34962:
        a['min'], a['max'] = arr.min(0).tolist(), arr.max(0).tolist()
    accessors.append(a)
    return len(accessors) - 1


for name, (ours, pic) in PICS.items():
    im = Image.open(os.path.join(KIT, 'Textures', pic)).convert('RGB').resize((PX, PX), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=QUALITY)
    images.append({'bufferView': view(buf.getvalue()), 'mimeType': 'image/jpeg', 'name': ours})
    textures.append({'source': len(images) - 1, 'sampler': 0})
    materials.append({'name': ours, 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(textures) - 1}, 'metallicFactor': 0, 'roughnessFactor': 1}})
ours_of = {i: list(PICS).index(m['name']) for i, m in enumerate(g['materials'])}

tris = 0
for n in g['nodes']:
    part = PARTS.get(n['name'])
    if not part:
        continue
    at = hinge if part == 'lid' else np.zeros(3, np.float32)
    prims = []
    for p in g['meshes'][n['mesh']]['primitives']:
        pos = ((read(p['attributes']['POSITION']) - off) * k - at).astype(np.float32)
        idx = read(p['indices']).reshape(-1).astype(np.uint16)
        tris += len(idx) // 3
        prims.append({'attributes': {'POSITION': accessor(pos, 'VEC3', 34962), 'NORMAL': accessor(read(p['attributes']['NORMAL']).astype(np.float32), 'VEC3', 34962),
                                     'TEXCOORD_0': accessor(read(p['attributes']['TEXCOORD_0']).astype(np.float32), 'VEC2', 34962)},
                      'indices': accessor(idx, 'SCALAR', 34963), 'material': ours_of[p['material']]})
    meshes.append({'name': part, 'primitives': prims})
    nodes.append({'name': part, 'mesh': len(meshes) - 1, **({'translation': [float(v) for v in at]} if part == 'lid' else {})})

while len(blob) % 4:
    blob.append(0)
doc = {'asset': {'version': '2.0', 'generator': 'tools/blender/chest.py', 'copyright': 'Quaternius, Fantasy Props MegaKit (CC0)'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}],
       'nodes': nodes, 'meshes': meshes, 'materials': materials, 'textures': textures, 'images': images, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}],
       'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
text = json.dumps(doc, separators=(',', ':')).encode()
text += b' ' * (-len(text) % 4)
with open(OUT, 'wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(text) + 8 + len(blob)))
    f.write(struct.pack('<I4s', len(text), b'JSON') + text)
    f.write(struct.pack('<I4s', len(blob), b'BIN\0') + bytes(blob))
size = (hi - lo) * k
print(f'{os.path.relpath(OUT, ROOT)}: {os.path.getsize(OUT)} bytes, {tris} triangles, {size[0]:.2f} x {size[1]:.2f} x {size[2]:.2f} m, the hinge at y {hinge[1]:.2f}, z {hinge[2]:.2f}')
