# The pieces of Quaternius' Medieval Village MegaKit (the free version, CC0: tools/free-assets/megakit/, as downloaded)
# and how they go together, for a script that assembles whole buildings out of them (tools/blender/houses.py).
# The kit's grid: a wall piece is CELL m wide and STOREY m high (its beam reaches 3.12), its outer face on the cell's
# edge (it looks along -Y unturned), 0.2 m thick inwards; a floor tile is CELL × CELL; corner posts and stone quoins go
# on a corner; a roof piece Roof_RoundTiles_<span>x<length> covers a footprint of those metres (its ridge along its
# length), a gable Roof_Front_Brick<span> closes its end. Every piece wears one of our materials (MI_* → ours):
#   plaster, wood (the kit's trim sheet: beams, planks, frames), stone (rubble walls), rock (dressed stone: quoins,
#   door frames), brick (plinths, chimneys), tiles (the round red tiles), metal (hinges, the tower's finial), glass
#   (no picture: an opaque dark pane; the page may light it at night), vine (leaves, alpha-tested).
# Needs Blender's module (pip install bpy) and Pillow.
import math
import os
import random

import bpy
import bmesh
from mathutils import Matrix, Vector

KIT = 'tools/free-assets/megakit/glTF'
TMP = '/tmp/houses-tex'

CELL, STOREY = 2.0, 3.0  # m: the kit's grid (see the head)
FOOT = 1.5  # m: the stone foot under 0, so that a house set on a slope shows no gap under its walls
# the materials: the kit's own (MI_*) → ours; px: the side of each picture (JPEG; the vine's PNG keeps its alpha).
# A wall's picture repeats every 2 m, so 512 px is 256 px a metre: as sharp as the screen shows a wall from 3 m on
# (1024 would be a third of a house's bytes, in every house's file). No normal maps: the kit's pictures are painted
# with their light, the game's default look is flat-lit, and they would double the bytes.
KIT_MAT = {'MI_Plaster': 'plaster', 'MI_WoodTrim': 'wood', 'MI_WoodTrim_Wear': 'wood', 'MI_UnevenBrick': 'stone',
           'MI_RockTrim': 'rock', 'MI_Brick': 'brick', 'MI_RedBrick': 'brick', 'MI_RoundTiles': 'tiles',
           'MI_MetalOrnaments': 'metal', 'MI_WindowGlass': 'glass', 'MI_Vine': 'vine'}
PICS = {'plaster': ('T_Plaster_BaseColor', 512), 'wood': ('T_WoodTrim_BaseColor', 512), 'stone': ('T_UnevenBrick_BaseColor', 512),
        'rock': ('T_RockTrim_BaseColor', 512), 'brick': ('T_Brick_BaseColor', 512), 'tiles': ('T_RoundTiles_BaseColor', 512),
        'metal': ('T_MetalOrnaments_BaseColor', 256), 'vine': ('T_VineLeaf_png', 256)}
PROP_PX = 256  # px: the props' trim sheet (a fence is 40 triangles: a big picture would be most of its bytes)
QUALITY = 82  # JPEG
GLASS = (0.10, 0.13, 0.17)  # linear: a pane's colour by day (the kit's glass is see-through, into an empty house)
VINE = (0.10, 0.35, 0.0)  # the kit's colour of the vine's leaves (its picture is grey): put into the picture itself
# pieces with far more triangles than they show (a quoin is 3100: every stone bevelled): their share kept
# (less and their shapes break: a quoin's stones twist under 0.18, a door's little panes under 0.8)
THIN = {'Corner_Exterior_Brick': 0.18, 'DoorFrame_Round_Brick': 0.3, 'DoorFrame_Flat_Brick': 0.3, 'Door_8_Round': 0.5,
        'Window_Thin_Round1': 0.45, 'Prop_Chimney': 0.5, 'Roof_Dormer_RoundTile': 0.6, 'Roof_Tower_RoundTiles': 0.6}
# what a roof piece is: span → (its ridge over the walls' top, its gable's peak, its slope: m up a metre in)
ROOF = {4: (3.73, 2.94, 1.54), 6: (4.89, 4.38, 1.38), 8: (6.0, 5.31, 1.36)}
ROOF_END = 0.79  # m: how far a roof piece reaches past its length at each end

# ---------- a wall cell by its code: the piece of each style, and what goes into its hole
WALLS = {
    'stone': {'.': 'Wall_UnevenBrick_Straight', 'w': 'Wall_UnevenBrick_Window_Wide_Flat', 'W': 'Wall_UnevenBrick_Window_Wide_Round',
              't': 'Wall_UnevenBrick_Window_Thin_Round', 'd': 'Wall_UnevenBrick_Door_Flat', 'D': 'Wall_UnevenBrick_Door_Round'},
    'plaster': {'.': 'Wall_Plaster_Straight_Base', 'x': 'Wall_Plaster_Straight_L', 'w': 'Wall_Plaster_Window_Wide_Flat',
                'W': 'Wall_Plaster_Window_Wide_Round', 't': 'Wall_Plaster_Window_Thin_Round', 'd': 'Wall_Plaster_Door_Flat',
                'D': 'Wall_Plaster_Door_Round', 'g': 'Wall_Plaster_WoodGrid'},
    'timber': {'.': 'Wall_Plaster_Straight', 'x': 'Wall_Plaster_Straight_R', 'w': 'Wall_Plaster_Window_Wide_Flat2',
               'W': 'Wall_Plaster_Window_Wide_Round', 't': 'Wall_Plaster_Window_Thin_Round', 'd': 'Wall_Plaster_Door_Flat',
               'g': 'Wall_Plaster_WoodGrid'},
}
CORNER = {'stone': 'Corner_Exterior_Brick', 'plaster': 'Corner_Exterior_Wood', 'timber': 'Corner_Exterior_Wood'}
FAR_WALL = {'stone': 'stone', 'plaster': 'plaster', 'timber': 'plaster'}
WINDOW = {'w': ('Window_Wide_Flat1', 'WindowShutters_Wide_Flat_Open', 'WindowShutters_Wide_Flat_Closed'),
          'W': ('Window_Wide_Round1', 'WindowShutters_Wide_Round_Open', 'WindowShutters_Wide_Round_Closed'),
          't': ('Window_Thin_Round1', 'WindowShutters_Thin_Round_Open', 'WindowShutters_Thin_Round_Closed')}
# a door: its leaf (hinged at its left edge: put 0.53 m left of the hole's middle, 0.1 m into the wall) and its frame
DOOR = {('stone', 'd'): ('Door_1_Flat', 'DoorFrame_Flat_Brick'), ('stone', 'D'): ('Door_8_Round', 'DoorFrame_Round_Brick'),
        ('plaster', 'd'): ('Door_1_Flat', 'DoorFrame_Flat_WoodDark'), ('plaster', 'D'): ('Door_1_Round', 'DoorFrame_Round_WoodDark'),
        ('timber', 'd'): ('Door_1_Flat', 'DoorFrame_Flat_WoodDark')}
# the far mesh's dark panes: code → (half width, bottom, top) m of the hole
HOLE = {'w': (0.6, 1.0, 2.5), 'W': (0.6, 1.0, 2.7), 't': (0.32, 1.05, 2.45), 'g': (0.92, 0.9, 2.85), 'd': (0.55, 0.0, 2.2), 'D': (0.55, 0.0, 2.45)}
# the trim sheet's bands (v): the light planks, the dark planks (Floor_WoodLight, Floor_WoodDark)
LIGHT, DARK = ((0.003, 0.124), (0.126, 0.247)), ((0.312, 0.432), (0.435, 0.555))


# ---------- the kit
def base_name(n):
    return n.rsplit('.', 1)[0] if n[-4:-3] == '.' and n[-3:].isdigit() else n


def pictures():
    """Our pictures, made smaller from the kit's (Pillow): name → path."""
    from PIL import Image
    os.makedirs(TMP, exist_ok=True)
    out = {}
    for name, (src, px) in list(PICS.items()) + [('wood-prop', ('T_WoodTrim_BaseColor', PROP_PX))]:
        im = Image.open(os.path.join(KIT, src + '.png'))
        if name == 'vine':  # its leaves' colour into the picture, its alpha kept
            im = im.convert('RGBA').resize((px, px), Image.LANCZOS)
            r, g, b, a = im.split()
            k = [round(255 * (c ** (1 / 2.4))) for c in VINE]  # (roughly sRGB: the factor is linear)
            im = Image.merge('RGBA', [x.point(lambda v, k=k[i]: v * k // 255) for i, x in enumerate((r, g, b))] + [a])
            path = os.path.join(TMP, name + '.png')
            im.save(path, optimize=True)
        else:
            path = os.path.join(TMP, name + '.jpg')
            im.convert('RGB').resize((px, px), Image.LANCZOS).save(path, quality=QUALITY, optimize=True)
        out[name] = path
    return out


def make_materials(pics):
    """Our materials: matte, no metal (the game has no reflections), two-sided as the kit's (a wall is two planes, a
    roof one shell)."""
    M = {}
    for name in ('plaster', 'wood', 'stone', 'rock', 'brick', 'tiles', 'metal', 'glass', 'vine'):
        m = bpy.data.materials.new(name)  # (Blender 5: a material has its nodes from the start)
        m.use_backface_culling = False
        nt = m.node_tree
        b = nt.nodes['Principled BSDF']
        b.inputs['Roughness'].default_value = 1.0 if name != 'glass' else 0.35
        b.inputs['Metallic'].default_value = 0.0
        if name == 'glass':
            b.inputs['Base Color'].default_value = (*GLASS, 1)
        else:
            tex = nt.nodes.new('ShaderNodeTexImage')
            tex.image = bpy.data.images.load(os.path.abspath(pics[name]))
            nt.links.new(tex.outputs['Color'], b.inputs['Base Color'])
            nt.nodes.active = tex
            if name == 'vine':  # alpha-tested: the exporter writes MASK for a "greater than" before the alpha
                cut = nt.nodes.new('ShaderNodeMath')
                cut.operation = 'GREATER_THAN'
                cut.inputs[1].default_value = 0.5
                nt.links.new(tex.outputs['Alpha'], cut.inputs[0])
                nt.links.new(cut.outputs[0], b.inputs['Alpha'])
                m.blend_method = 'CLIP'
                m.surface_render_method = 'DITHERED'
        M[name] = m
    return M


class Kit:
    """The kit's pieces, each read once: name → its mesh, in our materials, one UV map (the kit's second is for its
    own shaders), the heavy ones thinned."""

    def __init__(self, mats):
        self.M = mats
        self.lib = {}
        self.profiles = {}

    def profile(self, name, cone=False):
        """A roof piece's tiles: the lowest of them (m, its own z) in each 0.1 m from its ridge (its middle, for a cone):
        what lies lower inside the walls is under them, unseen."""
        if name not in self.profiles:
            me = self(name)
            tiles = [i for i, m in enumerate(me.materials) if m.name == 'tiles']
            low = {}
            for f in me.polygons:
                if f.material_index in tiles:
                    for vi in f.vertices:
                        co = me.vertices[vi].co
                        d = int((max(abs(co.x), abs(co.y)) if cone else abs(co.x)) / 0.1)
                        low[d] = min(low.get(d, 1e9), co.z)
            self.profiles[name] = [low.get(i, None) for i in range(max(low) + 1)]
        return self.profiles[name]

    def __call__(self, name):
        if name not in self.lib:
            before = set(bpy.data.objects)
            bpy.ops.import_scene.gltf(filepath=os.path.join(KIT, name + '.gltf'))
            new = [o for o in bpy.data.objects if o not in before]
            ob = next(o for o in new if o.type == 'MESH')
            me = ob.data
            for i, m in enumerate(me.materials):
                me.materials[i] = self.M[KIT_MAT[base_name(m.name)]]
            while len(me.uv_layers) > 1:
                me.uv_layers.remove(me.uv_layers[-1])
            if name in THIN:
                mod = ob.modifiers.new('thin', 'DECIMATE')
                mod.ratio = THIN[name]
                ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
                me = bpy.data.meshes.new_from_object(ev)
            me.name = 'kit-' + name
            me.use_fake_user = True
            for o in new:
                bpy.data.objects.remove(o)
            self.lib[name] = me
        return self.lib[name]


# ---------- faces of our own (the barn's planks, a pane behind a grid, the stone foot; and the whole far mesh)
class Faces:
    def __init__(self):
        self.faces = []  # (material, [points], [uvs])

    def add(self, mat, pts, uvs):
        self.faces.append((mat, [Vector(p) for p in pts], uvs))

    def wall(self, mat, a, b, z0, z1, out=0.0, u0=0.0, band=None, ku=0.5):
        """An upright rectangle from a to b (x, y), z0..z1, pushed `out` m along its outward side (a→b turning right is
        outward: the walls go round anticlockwise seen from above); its picture as the kit's walls (0.5 a metre across,
        0.47 up), or squeezed into the trim sheet's `band` (v0, v1)."""
        a, b = Vector((*a, 0)), Vector((*b, 0))
        d = b - a
        n = Vector((d.y, -d.x, 0)).normalized() * out
        L = d.length
        if band:
            uv = [(u0, band[0]), (u0 + L * ku, band[0]), (u0 + L * ku, band[1]), (u0, band[1])]
        else:
            uv = [(u0, z0 * 0.47), (u0 + L * ku, z0 * 0.47), (u0 + L * ku, z1 * 0.47), (u0, z1 * 0.47)]
        self.add(mat, [a + n + Vector((0, 0, z0)), b + n + Vector((0, 0, z0)), b + n + Vector((0, 0, z1)), a + n + Vector((0, 0, z1))], uv)

    def mesh(self, name, mats):
        me = bpy.data.meshes.new(name)
        bm = bmesh.new()
        uvl = bm.loops.layers.uv.new('UVMap')
        order = []
        for mat, pts, uvs in self.faces:
            f = bm.faces.new([bm.verts.new(p) for p in pts])
            if mat not in order:
                order.append(mat)
            f.material_index = order.index(mat)
            for loop, (u, v) in zip(f.loops, uvs):
                loop[uvl].uv = (u, 1 - v)  # (our numbers are glTF's, as the kit's: v down from the picture's top)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        bm.to_mesh(me)
        bm.free()
        for m in order:
            me.materials.append(mats[m])
        return me


def rot(deg):
    return Matrix.Rotation(math.radians(deg), 4, 'Z')


# The four sides of a block, as seen from outside: where its cells go, the turn of a piece (a piece's outer face looks
# along -Y unturned), and which way along the side is the viewer's right.
def side_cells(side, x0, y0, W, D):
    """[(x, y)] the middle of each cell's outer edge, from the viewer's left to right, and the turn (degrees)."""
    x1, y1 = x0 + W * CELL, y0 + D * CELL
    if side == 'front':
        return [(x0 + CELL * (i + 0.5), y0) for i in range(W)], 0
    if side == 'back':
        return [(x1 - CELL * (i + 0.5), y1) for i in range(W)], 180
    if side == 'left':
        return [(x0, y1 - CELL * (j + 0.5)) for j in range(D)], -90
    return [(x1, y0 + CELL * (j + 0.5)) for j in range(D)], 90


class Build:
    """A building being assembled in Blender's space (Z up), its front (the door's side) towards -Y; turned and
    centred when it is written."""

    def __init__(self, name, kit, seed=1):
        self.name, self.kit = name, kit
        self.rng = random.Random(seed)
        self.parts = []  # (mesh, matrix)
        self.own = Faces()  # near faces of our own
        self.far = Faces()
        self.walls = []  # [x0, y0, x1, y1, top]: the solid boxes (the Sim's walls later)
        self.door = None  # (x, y, width, height) of the front door
        self.top = 0.0  # m: the highest point
        self.roofs = []  # [x0, y0, x1, y1, under(x, y) → z]: what is lower than `under` inside that rectangle is under a roof

    def hidden(self, p, m=0.13):
        """Is a point inside the house, unseen from anywhere outside (m: deeper than this behind the walls' outer
        faces; a wall is 0.2 m thick)? The kit's pieces are made for walking into a house: their insides, the walls'
        inner faces and beams, the rafters under the tiles, are half of a closed house's triangles."""
        for x0, y0, x1, y1, top in self.walls:
            if x0 + m < p.x < x1 - m and y0 + m < p.y < y1 - m:
                if p.z < top - 0.05:
                    return True
                for rx0, ry0, rx1, ry1, under in self.roofs:
                    if rx0 + m < p.x < rx1 - m and ry0 + m < p.y < ry1 - m and p.z < under(p.x, p.y):
                        return True
        return False

    def under(self, piece, x, y, z, across=None, margin=0.12):
        """A roof piece's underside at (x, y, z): across: the unit vector across its ridge (None: a cone)."""
        prof = self.kit.profile(piece, cone=across is None)
        c = Vector((x, y, 0))

        def f(px, py):
            q = Vector((px, py, 0)) - c
            d = abs(q.dot(across)) if across is not None else max(abs(q.x), abs(q.y))
            i = min(int(d / 0.1), len(prof) - 1)
            vals = [v for v in prof[max(0, i - 1):i + 2] if v is not None]
            return z + min(vals) - margin if vals else -1e9
        return f

    def put(self, piece, x, y, z, turn=0, scale=(1, 1, 1), local=(0, 0, 0)):
        """A piece at (x, y, z) turned by `turn` degrees, its own offset `local` (in its unturned frame) first."""
        M = Matrix.Translation((x, y, z)) @ rot(turn) @ Matrix.Translation(local) @ Matrix.Diagonal((*scale, 1))
        self.parts.append((self.kit(piece), M))

    # ----- walls
    def block(self, x0, y0, W, D, storeys, sides, corners=(True, True, True, True), shutters=0.5, foot=True):
        """A box of W × D cells, its front-left corner at (x0, y0), `storeys` styles from the ground up; sides:
        {'front'|'back'|'left'|'right': [a string of cell codes for each storey]} ('.' wall, 'w' 'W' 't' windows, 'd' 'D'
        doors, 'g' a lattice, 'x' a braced wall, '-' none: it opens into another block); corners: front-left,
        front-right, back-right, back-left: a post or a quoin there (False: a wall goes on through it)."""
        top = len(storeys) * STOREY
        self.walls.append([x0, y0, x0 + W * CELL, y0 + D * CELL, top])
        for side, rows in sides.items():
            cells, turn = side_cells(side, x0, y0, W, D)
            for s, codes in enumerate(rows):
                style, z = storeys[s], s * STOREY
                assert len(codes) == len(cells), f'{self.name}: {side} {s}: {codes} for {len(cells)} cells'
                for (x, y), c in zip(cells, codes):
                    if c != '-':
                        self.cell(style, c, x, y, z, turn, shutters)
            # the far mesh: a cell at a time (a block may open into another), its dark panes, and the foot
            for s, codes in enumerate(rows):
                for (x, y), c in zip(cells, codes):
                    if c == '-':
                        continue
                    ca, cb = self.cell_ends(x, y, turn)
                    self.far.wall(FAR_WALL[storeys[s]], ca, cb, s * STOREY, (s + 1) * STOREY)
                    if c in HOLE:
                        hw, h0, h1 = HOLE[c]
                        m = (Vector(ca) + Vector(cb)) / 2
                        d = (Vector(cb) - Vector(ca)).normalized()
                        self.far.wall('glass' if c not in 'dD' else 'wood', tuple(m - d * hw), tuple(m + d * hw),
                                      s * STOREY + h0, s * STOREY + h1, out=0.04, band=DARK[0] if c in 'dD' else None)
                    if foot and s == 0:
                        for F in (self.own, self.far):
                            F.wall('stone', ca, cb, -FOOT, 0.02)
        for k, (cx, cy, turn) in enumerate(((x0, y0, 0), (x0 + W * CELL, y0, 90), (x0 + W * CELL, y0 + D * CELL, 180), (x0, y0 + D * CELL, 270))):
            if corners[k]:
                for s, style in enumerate(storeys):
                    self.put(CORNER[style], cx, cy, s * STOREY, turn)
        self.top = max(self.top, top)

    @staticmethod
    def cell_ends(x, y, turn):
        """The two ends of a cell's outer edge, the viewer's left one first (anticlockwise seen from above)."""
        d = rot(turn) @ Vector((1, 0, 0))
        return (x - d.x * CELL / 2, y - d.y * CELL / 2), (x + d.x * CELL / 2, y + d.y * CELL / 2)

    def cell(self, style, c, x, y, z, turn, shutters):
        piece = WALLS[style][c]
        if c == 'x' and self.rng.random() < 0.5:
            piece = piece[:-1] + ('R' if piece.endswith('L') else 'L')
        self.put(piece, x, y, z, turn)
        if c in WINDOW:
            win, open_, shut = WINDOW[c]
            self.put(win, x, y, z, turn)
            if self.rng.random() < shutters:
                self.put(open_ if self.rng.random() < 0.75 else shut, x, y, z, turn)
        elif c in 'dD':
            leaf, frame = DOOR[(style, c)]
            self.put(leaf, x, y, z, turn, local=(-0.53, 0.1, 0))
            self.put(frame, x, y, z, turn)
            if self.door is None and z == 0 and turn == 0:
                self.door = (x, y, 1.1, 2.45 if c == 'D' else 2.2)
        elif c == 'g':  # a dark pane behind the lattice (else one sees into the empty house)
            p = Vector((x, y, z))
            d = rot(turn) @ Vector((1, 0, 0))
            n = rot(turn) @ Vector((0, 1, 0)) * 0.12  # (inwards)
            hw, h0, h1 = HOLE['g']
            self.own.add('glass', [p + n - d * hw + Vector((0, 0, h0)), p + n + d * hw + Vector((0, 0, h0)),
                                   p + n + d * hw + Vector((0, 0, h1)), p + n - d * hw + Vector((0, 0, h1))], [(0, 0), (1, 0), (1, 1), (0, 1)])

    # ----- roofs
    def roof(self, cx, cy, span, length, z, along='y', ends=(True, True), fit=None, rect=None):
        """A tiled roof over a footprint of span × length m centred at (cx, cy), its ridge along x or y, on walls `z` m
        high; ends: a gable at its start (-x or -y) and at its end. fit: (from, to) along the ridge: the piece is
        squeezed to reach exactly those (a wing's roof that ends in another's ridge). rect: what it covers (x0, y0, x1, y1),
        if not its footprint."""
        piece = f'Roof_RoundTiles_{span}x{length}'
        turn = 0 if along == 'y' else 90  # (the piece's ridge is along y)
        ridge, peak, slope = ROOF[span]
        u = Vector((1, 0, 0)) if along == 'x' else Vector((0, 1, 0))  # along the ridge
        w = Vector((0, 1, 0)) if along == 'x' else Vector((1, 0, 0))  # across it
        c = Vector((cx, cy, 0))
        for e, sign in ((0, -1), (1, 1)):  # (the gables stand on the footprint's ends)
            if ends[e]:
                g = c + u * sign * length / 2
                self.gable(g.x, g.y, span, z, (0 if sign < 0 else 180) if along == 'y' else 90 * sign)
        k = 1.0
        if fit:  # (squeezed along the ridge, its middle moved)
            k = (fit[1] - fit[0]) / (length + 2 * ROOF_END)
            mid = (fit[0] + fit[1]) / 2
            cx, cy = (mid, cy) if along == 'x' else (cx, mid)
            c = Vector((cx, cy, 0))
        self.put(piece, cx, cy, z, turn, scale=(1, k, 1))
        L, S = (length, span) if along == 'x' else (span, length)
        x0, y0 = c.x - L / 2, c.y - S / 2
        self.roofs.append(list(rect or (x0, y0, x0 + L, y0 + S)) + [self.under(piece, cx, cy, z, across=w)])
        half = length / 2 * k + ROOF_END * k
        # the far roof: two slopes from the ridge out past the walls
        eave = span / 2 + 0.7
        for sgn in (-1, 1):
            r0, r1 = c - u * half + Vector((0, 0, z + ridge - 0.3)), c + u * half + Vector((0, 0, z + ridge - 0.3))
            e0, e1 = r0 + w * sgn * eave - Vector((0, 0, eave * slope * 0.92)), r1 + w * sgn * eave - Vector((0, 0, eave * slope * 0.92))
            pts = [r0, r1, e1, e0] if sgn > 0 else [r1, r0, e0, e1]
            L = 2 * half
            self.far.add('tiles', pts, [(0, 0), (L * 0.6, 0), (L * 0.6, eave * 0.4), (0, eave * 0.4)])
        self.top = max(self.top, z + ridge)

    def gable(self, x, y, span, z, turn):
        """A roof's end: the kit's timbered gable of that span, its outer face along `turn` (as a wall's)."""
        self.put(f'Roof_Front_Brick{span}', x, y, z, turn)
        peak = ROOF[span][1]
        w = rot(turn) @ Vector((span / 2, 0, 0))
        g = Vector((x, y, z))
        self.far.add('plaster', [g - w, g + w, g + Vector((0, 0, peak))], [(0, 0), (span * 0.5, 0), (span * 0.25, peak * 0.47)])

    def dormer(self, x, y, span, z, turn, d0):
        """A dormer on a roof of that span whose walls are z high, looking along `turn` (as a wall's outer face), its back
        d0 m from the ridge at (x, y) on the ridge: as low as it goes with its front's foot still under the slope."""
        ridge, _, slope = ROOF[span]
        z0 = z + ridge - slope * (d0 + 1.9) - 0.08
        o = Vector((x, y, 0)) + rot(turn) @ Vector((0, -d0, 0))
        self.put('Roof_Dormer_RoundTile', o.x, o.y, z0, turn - 90)  # (the piece looks along its own +x)

    def tower_roof(self, cx, cy, z, size=4.0):
        self.put('Roof_Tower_RoundTiles', cx, cy, z)
        self.roofs.append([cx - size / 2, cy - size / 2, cx + size / 2, cy + size / 2, self.under('Roof_Tower_RoundTiles', cx, cy, z)])
        h, r = 4.72, size / 2 + 0.8
        tip = Vector((cx, cy, z + h))
        corners = [Vector((cx - r, cy - r, z - 0.3)), Vector((cx + r, cy - r, z - 0.3)), Vector((cx + r, cy + r, z - 0.3)), Vector((cx - r, cy + r, z - 0.3))]
        for i in range(4):
            self.far.add('tiles', [corners[i], corners[(i + 1) % 4], tip], [(0, 0), (2.4, 0), (1.2, 2.0)])
        self.top = max(self.top, z + 6.79)

    def chimney(self, x, y, z, stone=False):
        """A chimney whose foot is at z (inside the roof: only its top shows)."""
        self.put('Prop_Chimney2' if stone else 'Prop_Chimney', x, y, z)
        h = 3.0 if stone else 3.18
        for a, b in (((x - 0.45, y - 0.45), (x + 0.45, y - 0.45)), ((x + 0.45, y - 0.45), (x + 0.45, y + 0.45)),
                     ((x + 0.45, y + 0.45), (x - 0.45, y + 0.45)), ((x - 0.45, y + 0.45), (x - 0.45, y - 0.45))):
            self.far.wall('stone' if stone else 'brick', a, b, z, z + h)
        self.top = max(self.top, z + h)

    def balcony(self, x0, y, z, cells):
        """A wooden balcony 1 m deep along the front (-Y) from x0, `cells` long, its floor at z: its floor, rails, the
        rails' two ends and a bracket under each cell."""
        for i in range(cells):
            x = x0 + CELL * (i + 0.5)
            self.put('Floor_WoodDark_Half3', x, y, z, 180)
            self.put('Balcony_Cross_Straight', x, y, z)
            self.put('Roof_Support2', x - 0.6, y, z)
            self.put('Roof_Support2', x + 0.6, y, z)
        x1 = x0 + cells * CELL
        for x, turn in ((x0, -90), (x1, 90)):  # (the piece's rail stands 1 m out of its line: brought back onto it)
            self.put('Balcony_Cross_Straight', x, y - 0.5, z, turn, local=(0, 1.0, 0), scale=(0.5, 1, 1))

    def vine(self, kind, x, y, z, turn=0):
        """A vine hanging from (x, y, z) down a wall whose outer face looks along `turn`."""
        self.put(f'Prop_Vine{kind}', x, y, z, turn, local=(0, -0.05, 0))

    # ----- the barn's own: planks
    def planks(self, a, b, z0, z1, dark=False, upright=False, out=0.0, clip=None):
        """Planks 0.25 m wide over the rectangle a→b, z0..z1 (outer side to the right of a→b): lying (a barn's
        weatherboards) or upright (a door); clip(s) → the top at s m along a→b (a gable's slope)."""
        a, b = Vector((*a, 0)), Vector((*b, 0))
        d = b - a
        L = d.length
        d.normalize()
        n = Vector((d.y, -d.x, 0)) * out
        bands = DARK if dark else LIGHT
        if upright:
            k = max(1, round(L / 0.25))
            for i in range(k):
                s0, s1 = L * i / k, L * (i + 1) / k
                v0, v1 = bands[i % 2]
                pts = [a + n + d * s0 + Vector((0, 0, z0)), a + n + d * s1 + Vector((0, 0, z0)), a + n + d * s1 + Vector((0, 0, z1)), a + n + d * s0 + Vector((0, 0, z1))]
                u = self.rng.random()
                self.own.add('wood', pts, [(u, v0), (u, v1), (u + (z1 - z0), v1), (u + (z1 - z0), v0)])
            return
        k = max(1, round((z1 - z0) / 0.25))
        for j in range(k):
            h0, h1 = z0 + (z1 - z0) * j / k, z0 + (z1 - z0) * (j + 1) / k
            (s0, s1), (t0, t1) = (clip(h0), clip(h1)) if clip else ((0.0, L), (0.0, L))  # (a row's ends at its foot and top)
            if s1 - s0 < 0.05:
                continue
            v0, v1 = bands[j % 2]
            u = self.rng.random()
            lap = Vector((d.y, -d.x, 0)) * 0.035  # (outwards: a board's foot over the board below it)
            P = lambda s, h: a + n + d * s + Vector((0, 0, h)) + (lap if h == h0 else Vector())  # noqa: E731
            if t1 - t0 < 0.02:  # (the last row under a ridge: a triangle)
                self.own.add('wood', [P(s0, h0), P(s1, h0), P((t0 + t1) / 2, h1)], [(u + s0, v0), (u + s1, v0), (u + (t0 + t1) / 2, v1)])
            else:
                self.own.add('wood', [P(s0, h0), P(s1, h0), P(t1, h1), P(t0, h1)], [(u + s0, v0), (u + s1, v0), (u + t1, v1), (u + t0, v1)])

    def beam(self, a, b, z=None, size=1.0):
        """A timber (the kit's corner post, 0.22 m thick and 3 m up its own z) from a to b: points (x, y, z), or (x, y)
        at the height z (its middle)."""
        a, b = Vector(a if z is None else (*a, z)), Vector(b if z is None else (*b, z))
        d = b - a
        q = d.normalized().to_track_quat('Z', 'Y' if abs(d.normalized().z) < 0.9 else 'X')
        M = Matrix.Translation(a) @ q.to_matrix().to_4x4() @ Matrix.Diagonal((size, size, d.length / 3.0, 1))
        self.parts.append((self.kit('Corner_Exterior_Wood'), M))

    def post(self, x, y, z0, z1, turn=0):
        self.put('Corner_Exterior_Wood', x, y, z0, turn, scale=(1, 1, (z1 - z0) / 3.0))


# ---------- assembling and writing
def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def joined(name, parts, own=None, mats=None, hidden=None):
    """One mesh of all the parts (each a mesh and where it goes): their faces merged by material; the faces whose
    every corner is hidden(point) left out (never a pane: some sit deep in their wall)."""
    target = link(bpy.data.objects.new(name, bpy.data.meshes.new(name)))
    obs = [link(bpy.data.objects.new(name + '-p', me)) for me, _ in parts]
    for o, (_, M) in zip(obs, parts):
        o.matrix_world = M
    if own and own.faces:
        obs.append(link(bpy.data.objects.new(name + '-own', own.mesh(name + '-own', mats))))
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    target.select_set(True)
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.join()
    uv = target.data.uv_layers  # (joined into an empty mesh, its one map is not marked as the one to draw with: the
    assert len(uv) == 1, [u.name for u in uv]  # exporter then writes a texCoord of -1)
    uv.active = uv[0]
    uv[0].active_render = True
    while target.data.materials and target.data.materials[0] is None:  # (the empty mesh's own empty slot)
        target.data.materials.pop(index=0)
    if hidden:
        me = target.data
        keep = [i for i, m in enumerate(me.materials) if m and m.name in ('glass', 'vine')]
        bm = bmesh.new()
        bm.from_mesh(me)
        inside = {v.index: hidden(v.co) for v in bm.verts}
        gone = [f for f in bm.faces if f.material_index not in keep and all(inside[v.index] for v in f.verts)]
        bmesh.ops.delete(bm, geom=gone, context='FACES')
        bm.to_mesh(me)
        bm.free()
        print(f'    {name}: {len(gone)} faces inside, left out')
    return target


def settle(ob, M):
    """Puts a mesh where it is written: M (turned, centred) applied to it (its points and its own normals)."""
    ob.matrix_world = M
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def tris(ob):
    ob.data.calc_loop_triangles()
    return len(ob.data.loop_triangles)


def export(path, obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(path), export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
        export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False,
        export_image_format='AUTO', export_normals=True, export_tangents=False, export_texcoords=True,
        export_materials='EXPORT', export_extras=False, export_draco_mesh_compression_enable=False)
    return os.path.getsize(path)
