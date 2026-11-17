# Pictures of the island's fitted props, to look at before they go into the game:
#   python3 tools/hf/prop-sheet.py [out] [sheet.jpg] [only]
# A row a kind: its near mesh from two sides, its far mesh from the same two (as big in the picture as the near
# one: in the game it is drawn past some hundred metres, a tenth of this), and what of its picture shines (GLOW of
# tools/hf/props.py), if anything. Drawn plainly (Blender's Workbench: the picture's colours, no sun).
import bpy, math, os, sys
from mathutils import Vector
args = [a for a in sys.argv[1:] if not a.startswith('-')]
OUT = args[0] if len(args) > 0 else 'assets/models/prop'
SHEET = args[1] if len(args) > 1 else 'tools/hf/sheets/props.jpg'
ONLY = args[2] if len(args) > 2 else ''
TILE = int(os.environ.get('TILE', 300))
rows = []
for f in sorted(os.listdir(OUT)):
    if not f.endswith('.glb') or ONLY not in f:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, f))
    name = f[:-4]
    meshes = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
    near, far = meshes[name], meshes[name + '-far']
    pts = [v.co for v in near.data.vertices]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    size = max(hi - lo); c = (lo + hi) / 2
    sc = bpy.context.scene
    for m in bpy.data.materials:  # (Workbench draws a material's ACTIVE picture: its colours', not the one of what shines)
        for l in (m.node_tree.links if m.node_tree else []):
            if l.to_socket.name == 'Base Color' and l.from_node.type == 'TEX_IMAGE':
                m.node_tree.nodes.active = l.from_node
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'TEXTURE'
    sc.render.resolution_x = sc.render.resolution_y = TILE
    shots = []
    for ob, other in ((near, far), (far, near)):
        ob.hide_render, other.hide_render = False, True
        for yaw in (-0.7, 2.4):
            d = size * 2.2
            cam.location = c + Vector((math.sin(yaw) * d, -math.cos(yaw) * d, size * 0.45))
            cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
            shot = f'/tmp/prop-{name}-{len(shots)}.png'
            sc.render.filepath = shot
            bpy.ops.render.render(write_still=True)
            shots.append(shot)
    glow = next((i for i in bpy.data.images if i.size[0] and i != bpy.data.images.get('Render Result') and any(l.to_socket.name == 'Emission Color' for m in bpy.data.materials if m.node_tree for l in m.node_tree.links if l.from_node.type == 'TEX_IMAGE' and l.from_node.image == i)), None)
    if glow:
        glow.file_format = 'PNG'
        glow.filepath_raw = f'/tmp/prop-{name}-glow.png'
        glow.save()
        shots.append(glow.filepath_raw)
    near.data.calc_loop_triangles(); far.data.calc_loop_triangles()
    rows.append((f'{name}: {len(near.data.loop_triangles)} / {len(far.data.loop_triangles)} triangles, {hi.x - lo.x:.1f} x {hi.y - lo.y:.1f} x {hi.z - lo.z:.1f} m, {os.path.getsize(os.path.join(OUT, f)) // 1024} KB', shots))
from PIL import Image, ImageDraw
sheet = Image.new('RGB', (5 * TILE, len(rows) * TILE), (24, 24, 28)); d = ImageDraw.Draw(sheet)
for j, (label, shots) in enumerate(rows):
    for i, shot in enumerate(shots):
        sheet.paste(Image.open(shot).convert('RGB').resize((TILE, TILE)), (i * TILE, j * TILE))
    d.text((6, j * TILE + 4), label, fill=(255, 255, 120))
os.makedirs(os.path.dirname(SHEET) or '.', exist_ok=True)
sheet.save(SHEET, quality=85)
print('sheet', SHEET, sheet.size, len(rows))
