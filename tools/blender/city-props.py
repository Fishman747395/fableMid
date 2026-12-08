# The neon city's small things on the walls, modelled here (no kit of ours has them): an air conditioner's outdoor
# unit, a balcony, a drainpipe's storey. Each is one mesh with its colours in its vertices and one material (the page
# draws each kind as one instanced mesh: one draw for all of a kind).
#   python3 tools/blender/city-props.py            (needs `pip install bpy`)
#   PREVIEW=<folder> python3 tools/blender/city-props.py   writes there instead of into the game
# out: assets/models/city/<ac|balcony|pipe>.glb. A thing hangs on a wall at x = 0..: its back on the wall's plane
# (z = 0), it stands out towards +z (three.js), its foot at y = 0, its middle over x = 0. Metres.
# Never edit a .glb by hand: change this script and run it again.
import math
import os

import bpy
import bmesh  # (after bpy: it comes with it)

OUT = os.path.join(os.environ.get('PREVIEW', '') or 'assets/models', 'city')

# colours (linear rgb): the unit's casing, its grille, the fan; the balcony's slab and rails; the pipe
CASE, GRILLE, FAN = (0.62, 0.64, 0.66), (0.05, 0.055, 0.06), (0.18, 0.19, 0.2)
SLAB, RAIL = (0.32, 0.33, 0.36), (0.07, 0.075, 0.085)
PIPE = (0.16, 0.17, 0.19)


def clear():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)


class Mesh:
    """A mesh made of boxes and cylinders, each face coloured (Blender's z up; the export turns it to three.js's y up)."""

    def __init__(self):
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.color.new('Col')

    def paint(self, faces, c):
        for f in faces:
            for lp in f.loops:
                lp[self.col] = (*c, 1.0)

    def box(self, x0, y0, z0, x1, y1, z1, c):
        """A box from (x0, y0, z0) to (x1, y1, z1), Blender's axes (y out of the wall, z up)."""
        r = bmesh.ops.create_cube(self.bm, size=1.0)
        vs = r['verts']
        for v in vs:
            v.co.x = x0 if v.co.x < 0 else x1
            v.co.y = y0 if v.co.y < 0 else y1
            v.co.z = z0 if v.co.z < 0 else z1
        self.paint({f for v in vs for f in v.link_faces}, c)

    def cyl(self, x, y, z0, z1, r, c, seg=10, axis='z'):
        """A cylinder of radius r: along z from z0 to z1 at (x, y); or along y (axis 'y': from y = z0 to z1 at x, z = y)."""
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=z1 - z0)
        vs = res['verts']
        for v in vs:
            if axis == 'z':
                v.co.x += x
                v.co.y += y
                v.co.z += (z0 + z1) / 2
            else:
                v.co.x, v.co.y, v.co.z = v.co.x + x, v.co.z + (z0 + z1) / 2, v.co.y + y
        self.paint({f for v in vs for f in v.link_faces}, c)

    def save(self, name):
        # (built with y out of the wall; Blender's -y is three.js's +z after the export, so out is turned to -y)
        for v in self.bm.verts:
            v.co.y = -v.co.y
        bmesh.ops.reverse_faces(self.bm, faces=list(self.bm.faces))
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        nodes = mat.node_tree.nodes
        bsdf = nodes.get('Principled BSDF')
        attr = nodes.new('ShaderNodeVertexColor')
        attr.layer_name = 'Col'
        mat.node_tree.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
        bsdf.inputs['Roughness'].default_value = 0.7
        me.materials.append(mat)
        os.makedirs(OUT, exist_ok=True)
        path = os.path.join(OUT, name + '.glb')
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_vertex_color='MATERIAL', export_yup=True)
        print('wrote', path, len(me.polygons), 'faces')


def ac_unit():
    """An outdoor unit: a casing 0.84 x 0.56 x 0.3 m on two brackets, a round fan behind a grille on its front."""
    m = Mesh()
    W, H, D, G = 0.84, 0.56, 0.3, 0.05  # (G: the gap to the wall the brackets keep)
    m.box(-W / 2, G, 0, W / 2, G + D, H, CASE)
    for x in (-W / 2 + 0.08, W / 2 - 0.08):  # the brackets under it, into the wall
        m.box(x - 0.015, 0, -0.04, x + 0.015, G + D, 0, RAIL)
    fx, fz, fr = -0.12, H / 2, 0.22
    m.cyl(fx, fz, G + D - 0.002, G + D + 0.004, fr, GRILLE, seg=12, axis='y')  # the dark round under the grille
    # (the grille: a ring and a cross of thin bars over the fan's round; the fan's hub)
    m.cyl(fx, fz, G + D + 0.004, G + D + 0.014, fr * 0.97, FAN, seg=12, axis='y')
    m.cyl(fx, fz, G + D + 0.006, G + D + 0.016, fr * 0.85, GRILLE, seg=12, axis='y')
    m.box(fx - fr, G + D, fz - 0.007, fx + fr, G + D + 0.018, fz + 0.007, FAN)
    m.box(fx - 0.007, G + D, fz - fr, fx + 0.007, G + D + 0.018, fz + fr, FAN)
    m.cyl(fx, fz, G + D + 0.01, G + D + 0.024, 0.05, FAN, seg=8, axis='y')
    m.box(0.2, G + D, 0.1, 0.36, G + D + 0.006, H - 0.1, GRILLE)  # the louvres' dark panel on its right
    m.save('ac')


def balcony():
    """A balcony 2.4 m wide, 1 m out from the wall: a slab and a rail of posts and two bars."""
    m = Mesh()
    W, O, T, R = 2.4, 1.0, 0.14, 1.05
    m.box(-W / 2, 0, -T, W / 2, O, 0, SLAB)
    m.box(-W / 2, O - 0.04, R - 0.04, W / 2, O, R, RAIL)  # the top bar along its front
    m.box(-W / 2, O - 0.04, R * 0.45, W / 2, O, R * 0.45 + 0.03, RAIL)
    for x in (-W / 2, W / 2 - 0.04):  # the ends' bars back to the wall
        m.box(x, 0, R - 0.04, x + 0.04, O, R, RAIL)
    for i in range(13):  # the posts
        x = -W / 2 + 0.02 + i * (W - 0.04) / 12
        m.box(x - 0.015, O - 0.035, 0, x + 0.015, O - 0.005, R, RAIL)
    m.save('balcony')


def pipe():
    """A drainpipe's storey: 3.3 m of pipe a little off the wall, a clamp to the wall at its foot."""
    m = Mesh()
    m.cyl(0, 0.12, 0, 3.3, 0.06, PIPE, seg=8)
    m.box(-0.07, 0, 0.3, 0.07, 0.12, 0.36, RAIL)
    m.cyl(0, 0.12, 0.28, 0.38, 0.075, RAIL, seg=8)
    m.save('pipe')


clear()
ac_unit()
clear()
balcony()
clear()
pipe()
