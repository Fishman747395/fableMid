# The game's things (the six slots of config/bestiary.js SLOTS) as 3D models, by the style of tools/style/ITEM-STYLE.md:
# carved metal holding a heart that glows from inside. One table (SLOTS x RARITY) drives it: a new rarity is a row.
#
#   pip install bpy numpy pillow            (bpy 5 needs Python 3.11: `uv venv -p 3.11 .venv`)
#   python tools/blender/items.py                     every slot of every rarity -> assets/models/item/<rarity>/<slot>.glb
#   python tools/blender/items.py crit hp --shots     only these slots, and their pictures + the sheet (Cycles, CPU)
#   OUT=<folder> RARITY=gold  environment: where to write, which rarity
#
# HOW A THING IS MADE (why it is not sculpted and baked):
# every part is a parametric patch f(u, v) -> a point (a swept tube, a dome, an orb), built with few faces: that is all
# the geometry the game gets (<= 3 k triangles a thing). Its carving is PAINTED AS HEIGHTS into the patch's own
# rectangle of one 512 px atlas (swirls are tapered spirals, blurred into round ridges), and from the heights the
# script works out, with no rays: the normal map (the heights' slope over the patch's true metres a texel), the colour
# (the metal's ramp from groove to ridge, enamel fields) and metal/roughness. So relief costs no triangles and a thing
# builds in seconds. What must show in the silhouette (curls, prongs, spikes, rims) is real swept tubes.
# The heart is an object of its own, "heart" (the page makes it glow), everything else is "body".
# Blender is Z up, a thing's front looks along -Y (three.js: +Z); a thing is built about 1 unit big, then scaled.
import math
import os
import sys

import numpy as np
import bpy
from PIL import Image, ImageDraw, ImageFont

TAU = 2 * math.pi
SS = 2  # the atlas is painted this many times bigger and shrunk: smooth edges of the carving
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get('OUT', os.path.join(HERE, '..', '..', 'assets', 'models', 'item'))


# ---------- small maths
def smooth(a, b, x):
    q = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return q * q * (3 - 2 * q)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def blur(a, sx, sy, wrap=(False, False)):
    """A Gaussian blur by FFT (numpy only). The edges are padded first: wrapped where the patch closes on itself."""
    px, py = int(3 * sx) + 1, int(3 * sy) + 1
    a = np.pad(a, ((py, py), (0, 0)), mode='wrap' if wrap[1] else 'edge')
    a = np.pad(a, ((0, 0), (px, px)), mode='wrap' if wrap[0] else 'edge')
    fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.rfftfreq(a.shape[1])[None, :]
    g = np.exp(-2 * math.pi ** 2 * ((fx * sx) ** 2 + (fy * sy) ** 2))
    return np.fft.irfft2(np.fft.rfft2(a) * g, s=a.shape)[py:-py, px:-px]


# ---------- the carving: heights painted in a patch's rectangle
class Canvas:
    """A patch's rectangle. Painted in the patch's own metres (x along u: 0..Lu, y along v: 0..Lv), so a swirl is round
    whatever the rectangle's pixels. A ridge is stamped into a mask and blurred: round, as if cut with a gouge."""

    def __init__(self, w, h, Lu, Lv, wrap):
        self.w, self.h, self.Lu, self.Lv, self.wrap = w, h, Lu, Lv, wrap
        self.sx, self.sy = w / Lu, h / Lv
        self.layers = {}  # (height, softness) -> mask
        self.tints = {}  # a tint's number -> mask (1: enamel, 2: dark leather)

    def _draw(self, store, key):
        if key not in store:
            store[key] = Image.new('L', (self.w, self.h), 0)
        return ImageDraw.Draw(store[key])

    def _stamp(self, d, x, y, r):
        for ox in ((-self.Lu, 0, self.Lu) if self.wrap[0] else (0,)):
            for oy in ((-self.Lv, 0, self.Lv) if self.wrap[1] else (0,)):
                cx, cy = (x + ox) * self.sx, (y + oy) * self.sy
                d.ellipse((cx - r * self.sx, cy - r * self.sy, cx + r * self.sx, cy + r * self.sy), fill=255)

    def ridge(self, pts, w0, w1=None, amp=0.02, soft=None):
        """A raised line along pts, w0 wide at its start, w1 at its end, amp high."""
        pts = np.asarray(pts, float)
        w1 = w0 if w1 is None else w1
        d = self._draw(self.layers, (amp, soft or (w0 + w1) * 0.16))
        seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
        n = max(2, int(seg[-1] * max(self.sx, self.sy) / 1.5))
        t = np.linspace(0, seg[-1], n)
        xs, ys = np.interp(t, seg, pts[:, 0]), np.interp(t, seg, pts[:, 1])
        for x, y, q in zip(xs, ys, t / max(seg[-1], 1e-9)):
            self._stamp(d, x, y, (w0 + (w1 - w0) * q) / 2)

    def dot(self, x, y, r, amp=0.02):
        self._stamp(self._draw(self.layers, (amp, r * 0.4)), x, y, r)

    def tint(self, x, y, r, k=1):
        self._stamp(self._draw(self.tints, k), x, y, r)

    def swirl(self, x, y, r, a0=0.0, d=1, turns=1.4, w=None, amp=0.02):
        """The style's own mark: a curl that winds in from its rim to a bead in its middle (d: +1 left, -1 right)."""
        w = w or r * 0.3
        t = np.linspace(0, 1, 48)
        rad, a = r * (0.1 + 0.9 * (1 - t) ** 1.25), a0 + d * turns * TAU * t
        p = np.c_[x + rad * np.cos(a), y + rad * np.sin(a)]
        self.ridge(p, w, w * 0.5, amp)
        self.dot(p[-1, 0], p[-1, 1], w * 0.55, amp * 1.25)
        return p[0]

    def vine(self, x0, y0, x1, y1, n, r, w=None, amp=0.02, flip=1):
        """A stem from one point to another with n curls leaving it by turns to each side (a running scroll)."""
        w = w or r * 0.3
        a, b = np.array([x0, y0]), np.array([x1, y1])
        along = (b - a) / max(np.linalg.norm(b - a), 1e-9)
        side = np.array([-along[1], along[0]])
        t = np.linspace(0, 1, 60)
        stem = a + (b - a) * t[:, None] + side * (np.sin(t * math.pi * n) * r * 0.45 * flip)[:, None]
        self.ridge(stem, w, w * 0.6, amp)
        for i in range(n):
            q = (i + 0.5) / n
            s = flip * (1 if i % 2 == 0 else -1)
            k = 1 - 0.35 * q  # (the curls grow smaller along the stem: it flows away from where it starts)
            c = a + (b - a) * q - side * s * r * 0.75 * k
            self.swirl(c[0], c[1], r * k, math.atan2(side[1] * s, side[0] * s), -s, 1.3, w * k, amp)

    def filigree(self, y0, y1, r, amp=0.012, seed=3):
        """Small curls all over a strip (y0..y1), touching one another: the dense ground of carving the bigger marks
        lie on, so that no face of the metal is left plain."""
        rng = np.random.default_rng(seed)
        rows = max(1, int(round((y1 - y0) / (2.1 * r))))
        cols = max(1, int(round(self.Lu / (2.1 * r))))
        for j in range(rows):
            for i in range(cols):
                x, y = (i + 0.5 + 0.5 * (j % 2)) / cols * self.Lu, y0 + (j + 0.5) / rows * (y1 - y0)
                self.swirl(x, y, r, rng.random() * TAU, 1 if (i + j) % 2 else -1, 1.2, r * 0.3, amp)

    def rope(self, n, w, amp=0.015, lean=0.5):
        """Slanted ridges all over the rectangle: a twisted rope (a collar's, a rim's)."""
        for i in range(n):
            x = self.Lu * i / n
            self.ridge([(x, 0), (x + self.Lv * lean, self.Lv)], w, w, amp)

    def done(self, mu, mv, row):
        """-> the patch's colour, normals, metal/roughness. mu, mv: the patch's true metres a pixel along u and v."""
        H = np.zeros((self.h, self.w))
        for (amp, soft), mask in self.layers.items():
            H += amp * blur(np.asarray(mask, float) / 255, soft * self.sx, soft * self.sy, self.wrap)
        ref = max(0.012, max((k[0] for k in self.layers), default=0.02))
        cav = H - blur(H, 0.05 * self.sx, 0.05 * self.sy, self.wrap)  # (> 0 on a ridge, < 0 in the groove beside it)
        gy, gx = np.gradient(H)
        k = row['relief']  # (the slope told stronger than it is: a carving must read from six metres)
        n = unit(np.dstack([-gx / mu * k, -gy / mv * k, np.ones_like(H)]))
        # the metal: dark and warm in a groove, pale on a ridge, so that it reads as carved even in flat light
        t = np.clip(0.42 + 0.55 * H / ref + 1.5 * cav / ref, 0, 1)[..., None]
        lo, mid, hi = (np.array(c) for c in row['metal'])
        col = np.where(t < 0.5, lo + (mid - lo) * (t * 2), mid + (hi - mid) * (t * 2 - 2 + 1))
        metal, rough = np.ones_like(H), row['rough'] + 0.25 * (1 - t[..., 0])
        for kind, mask in self.tints.items():
            m = blur(np.asarray(mask, float) / 255, 1.2, 1.2, self.wrap) * (1 - smooth(0.12, 0.4, H / ref))
            tone = np.array(row['enamel'] if kind == 1 else row['dark'])
            col = col * (1 - m[..., None]) + tone * m[..., None]
            metal, rough = metal * (1 - m), rough * (1 - m) + (0.12 if kind == 1 else 0.8) * m
        return col, n * 0.5 + 0.5, np.dstack([np.ones_like(H), rough, metal])


# ---------- the mesh and its atlas
class Build:
    """One object of a thing (the body, or the heart): its patches' faces, and the atlas they are painted into."""

    def __init__(self, row, size=512):
        self.row, self.n = row, size * SS
        self.col = np.zeros((self.n, self.n, 3)) + np.array(row['metal'][1])
        self.nrm = np.zeros((self.n, self.n, 3)) + np.array([0.5, 0.5, 1.0])
        self.mr = np.zeros((self.n, self.n, 3)) + np.array([1, row['rough'], 1])
        self.x = self.y = self.rowh = 0
        self.V, self.F, self.UV = [], [], []

    def _rect(self, w, h, pad):
        """A free rectangle of the atlas (shelves, left to right), `pad` pixels of its own colour round it."""
        w, h = w * SS, h * SS
        if self.x + w + 2 * pad > self.n:
            self.x, self.y, self.rowh = 0, self.y + self.rowh, 0
        assert self.y + h + 2 * pad <= self.n, 'the atlas is full: give the patches fewer pixels'
        r = (self.x + pad, self.y + pad, w, h)
        self.x, self.rowh = self.x + w + 2 * pad, max(self.rowh, h + 2 * pad)
        return r

    def patch(self, f, nu, nv, px=(64, 64), size=(1, 1), paint=None, wrap=(False, False), uvf=None):
        """f(U, V) -> points (U, V arrays in 0..1). nu x nv faces; px: its rectangle in the atlas; size: about how
        many of the thing's units it is along u and v (the painter's ruler); wrap: it closes on itself along u, v.
        Its outside is where du x dv looks. uvf: its own place in the picture instead of a rectangle (the heart)."""
        U, V = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1))
        P = f(U, V)
        if uvf:
            s, t = uvf(U, V)
        else:
            pad = 3 * SS
            x0, y0, w, h = self._rect(px[0], px[1], pad)
            c = Canvas(w, h, size[0], size[1], wrap)
            if paint:
                paint(c)
            Ut, Vt = np.meshgrid((np.arange(w) + 0.5) / w, (np.arange(h) + 0.5) / h)
            Pt = f(Ut, Vt)
            mu, mv = np.linalg.norm(np.gradient(Pt, axis=1), axis=2), np.linalg.norm(np.gradient(Pt, axis=0), axis=2)
            mu, mv = np.maximum(mu, np.median(mu) * 0.25), np.maximum(mv, np.median(mv) * 0.25)  # (a pole: no slope there)
            for dst, src in zip((self.col, self.nrm, self.mr), c.done(mu, mv, self.row)):
                src = np.pad(src, ((pad, pad), (0, 0), (0, 0)), mode='wrap' if wrap[1] else 'edge')
                src = np.pad(src, ((0, 0), (pad, pad), (0, 0)), mode='wrap' if wrap[0] else 'edge')
                dst[y0 - pad:y0 + h + pad, x0 - pad:x0 + w + pad] = src
            s, t = (x0 + U * w) / self.n, (y0 + V * h) / self.n
        o, W = len(self.V), nu + 1
        self.V.extend(map(tuple, P.reshape(-1, 3)))
        self.UV.extend(zip(s.ravel(), t.ravel()))
        for j in range(nv):
            for i in range(nu):
                a = o + j * W + i
                self.F.append((a, a + 1, a + W + 1, a + W))

    def pictures(self, path):
        """The atlas shrunk to its size and written; -> the files' names (colour, normals, metal/roughness)."""
        names = []
        for key, a in (('col', self.col), ('nrm', self.nrm), ('mr', self.mr)):
            a = a.reshape(self.n // SS, SS, self.n // SS, SS, 3).mean(axis=(1, 3))
            if key == 'nrm':
                a = unit(a * 2 - 1) * 0.5 + 0.5
            names.append(f'{path}-{key}.png')
            Image.fromarray((np.clip(a[::-1], 0, 1) * 255 + 0.5).astype(np.uint8)).save(names[-1])  # (row 0 of ours is v = 0: the picture's bottom)
        return names

    def mesh(self, name, k):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(np.array(v) * k) for v in self.V], [], self.F)
        uv = me.uv_layers.new(name='UVMap')
        for lp in me.loops:
            uv.data[lp.index].uv = self.UV[lp.vertex_index]
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


# ---------- the shapes
def sweep(path, ra, rb=None, out=(0, 1, 0), closed=False, turn=0.5):
    """A tube along `path` (points). Its section is an ellipse: ra along `out` (a direction, or one a point), rb
    across it. turn: where round the section v = 0 lies (0.5: the side looking along `out` is the middle of the
    rectangle, its seam on the far side). -> f(U, V), U along the path, V round it."""
    path = np.asarray(path, float)
    N = len(path)
    T = unit(np.roll(path, -1, 0) - np.roll(path, 1, 0)) if closed else unit(np.gradient(path, axis=0))
    o = np.broadcast_to(np.asarray(out, float), path.shape)
    n1 = unit(o - T * np.sum(o * T, axis=1, keepdims=True))
    n2 = np.cross(n1, T)
    ra, rb = np.broadcast_to(ra, (N,)), np.broadcast_to(ra if rb is None else rb, (N,))

    def at(arr, U):
        x = U * N if closed else U * (N - 1)
        i = np.floor(x).astype(int)
        q = (x - i)[..., None] if arr.ndim > 1 else x - i
        a, b = (arr[i % N], arr[(i + 1) % N]) if closed else (arr[np.clip(i, 0, N - 1)], arr[np.clip(i + 1, 0, N - 1)])
        return a + (b - a) * q

    def f(U, V):
        a = TAU * (V - turn)
        return at(path, U) + at(n1, U) * (at(ra, U) * np.cos(a))[..., None] + at(n2, U) * (at(rb, U) * np.sin(a))[..., None]
    return f


def frame(axis):
    axis = unit(np.asarray(axis, float))
    a = unit(np.cross(axis, (0, 0, 1) if abs(axis[2]) < 0.9 else (1, 0, 0)))
    return a, np.cross(axis, a), axis


def circle(c, axis, r, n=48):
    a, b, _ = frame(axis)
    t = np.linspace(0, TAU, n, endpoint=False)[:, None]
    return np.asarray(c, float) + r * (np.cos(t) * a + np.sin(t) * b), np.cos(t) * a + np.sin(t) * b


def collar(B, c, axis, R, r, seg=16, px=(96, 14)):
    """A twisted rope ring round a heart: what holds it."""
    path, out = circle(c, axis, R)
    B.patch(sweep(path, r, r, out, closed=True), seg, 5, px, (TAU * R, TAU * r), lambda cv: cv.rope(14, r * 0.9, r * 0.5), (True, True))


def curl(B, pts, r0, r1, out, seg=10, sides=5, px=(72, 14), flat=1.0):
    """A horn that tapers along pts: a flame's tongue, a prong, a spike. Its carving: one vein winding round it."""
    pts = np.asarray(pts, float)
    t = np.linspace(0, 1, len(pts))
    r = r0 + (r1 - r0) * t ** 0.8
    L = float(np.sum(np.linalg.norm(np.diff(pts, axis=0), axis=1)))
    B.patch(sweep(pts, r * flat, r, out), seg, sides, px, (L, TAU * r0 * 0.7),
            lambda cv: [cv.ridge([(0, cv.Lv * q), (cv.Lu, cv.Lv * (q + 0.5))], r0 * 0.5, r0 * 0.2, r0 * 0.3) for q in (0, 0.5)], (False, True))


def bez(p0, p1, p2, p3, n=24):
    t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 3 * np.array(p0) + 3 * (1 - t) ** 2 * t * np.array(p1) + 3 * (1 - t) * t ** 2 * np.array(p2) + t ** 3 * np.array(p3)


def orb(Hb, c, r, axis, squash=1.0, seg=(14, 8)):
    """The heart: a ball whose picture is the nebula seen from `axis` (its middle is the ball's front)."""
    a, b, ax = frame(axis)
    c = np.asarray(c, float)

    def f(U, V):
        ph, th = -TAU * U, math.pi * V
        return c + r * ((np.sin(th) * np.cos(ph))[..., None] * a + (np.sin(th) * np.sin(ph))[..., None] * b + (np.cos(th) * squash)[..., None] * ax)
    Hb.patch(f, seg[0], seg[1], uvf=lambda U, V: (0.5 + 0.5 * V * np.cos(TAU * U), 0.5 + 0.5 * V * np.sin(TAU * U)))


def spark(Hb, c, r, axis=(0, -1, 0)):
    """A four-pointed star of light: two thin crossed blades, painted with the nebula's white middle."""
    a, b, _ = frame(axis)
    c = np.asarray(c, float)
    for long, short in ((a, b), (b, a)):
        o = len(Hb.V)
        Hb.V.extend(map(tuple, (c + long * r, c + short * r * 0.12, c - long * r, c - short * r * 0.12)))
        Hb.UV.extend([(0.5, 0.5)] * 4)
        Hb.F.append((o, o + 1, o + 2, o + 3))


def nebula(n, row, seed=7):
    """The heart's picture: a spiral of gas with stars in it, its middle white-hot (it is the light the page glows)."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]
    r, th = np.hypot(x, y), np.arctan2(y, x)
    cloud = blur(rng.random((n, n)), n / 24, n / 24, (True, True))
    cloud = (cloud - cloud.min()) / np.ptp(cloud)
    arms = 0.5 + 0.5 * np.cos(2 * th + 7.5 * np.sqrt(r) + 5 * (cloud - 0.5))
    v = np.clip((1 - r * 0.55) * (0.25 + 0.75 * arms ** 1.5) * (0.6 + 0.8 * cloud), 0, 1)
    v = np.clip(v + 0.9 * np.exp(-(r / 0.16) ** 2), 0, 1.3)
    stops = [np.array(c) for c in row['heart']]  # (deep, mid, bright, the core)
    q = np.clip(v, 0, 1)[..., None] * 3
    col = np.zeros((n, n, 3))
    for i in range(3):
        m = np.clip(q - i, 0, 1) if i else np.clip(q, 0, 1)
        col = stops[0] + (stops[1] - stops[0]) * m if i == 0 else col + (stops[i + 1] - stops[i]) * m
    stars = np.zeros((n, n))
    for sx, sy in rng.integers(0, n, (int(n * 0.35), 2)):
        stars[sy, sx] = rng.random() ** 2
    col += (blur(stars, 0.8, 0.8)[..., None] * 9) * np.array([0.9, 0.95, 1.0])
    return Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8))


# ---------- the six things. Each: (B: the body, Hb: the heart, row: its rarity). Built about 1 unit big.
def ring(B, Hb, row):
    R = 0.40  # the band's middle line; its hole looks along Y, the heart sits on top
    ph = np.linspace(-math.pi, math.pi, 96, endpoint=False)  # (round the finger; 0 is the top, the middle of u)
    w = (0.5 + 0.5 * np.cos(ph)) ** 2  # the band swells to its top: a signet's shoulders
    out = np.c_[np.sin(ph), 0 * ph, np.cos(ph)]
    Lu, Lv = TAU * R, 0.62

    def carve(c):
        c.filigree(Lv * 0.3, Lv * 0.7, 0.05, 0.012)
        for s in (-1, 1):  # (two sides, mirrored about the heart)
            c.tint(Lu / 2 + s * 0.42, Lv / 2, 0.2)
            c.vine(Lu / 2 + s * 0.2, Lv / 2, Lu / 2 + s * 1.2, Lv / 2, 4, 0.105, 0.034, 0.022, flip=s)
            for e in (0.24, 0.76):  # the rims: a line and a row of beads at each edge of the outside
                c.ridge([(Lu / 2 + s * 0.02, Lv * e), (Lu / 2 + s * Lu / 2, Lv * e)], 0.026, 0.026, 0.016)
        for i in range(14):
            c.dot((i + 0.5) / 14 * Lu, Lv / 2 + (0.03 if i % 2 else -0.03), 0.014, 0.012) if abs((i + 0.5) / 14 - 0.5) > 0.42 else None
    B.patch(sweep(R * out, 0.05 + 0.05 * w, 0.085 + 0.13 * w, out, closed=True), 44, 10, (372, 96), (Lu, Lv), carve, (True, True))
    top = np.array([0, 0, R + 0.17])
    collar(B, top - (0, 0, 0.05), (0, 0, 1), 0.2, 0.042)
    for i in range(6):  # prongs: claws that hold the ball
        a = TAU * (i + 0.5) / 6
        d = np.array([math.cos(a), math.sin(a), 0])
        curl(B, bez(top + d * 0.2 - (0, 0, 0.07), top + d * 0.25 + (0, 0, 0.04), top + d * 0.2 + (0, 0, 0.12), top + d * 0.1 + (0, 0, 0.165), 8),
             0.034, 0.008, d, 4, 4, (30, 10))
    for s in (-1, 1):  # a flame's tongue from each shoulder, curling back from the heart
        curl(B, bez((s * 0.33, 0, R * 0.72), (s * 0.5, 0, R + 0.02), (s * 0.44, 0, R + 0.3), (s * 0.60, 0, R + 0.2), 20), 0.05, 0.012, (0, 1, 0), 9, 5, (84, 16), 1.5)
        for y in (-1, 1):
            curl(B, bez((s * 0.3, y * 0.15, R * 0.78), (s * 0.42, y * 0.2, R + 0.03), (s * 0.34, y * 0.2, R + 0.14), (s * 0.44, y * 0.24, R + 0.16), 14), 0.03, 0.008, (0, y, 0), 6, 4, (48, 10))
    orb(Hb, top, 0.185, (0, -0.25, 1))
    for p, r in (((0.3, -0.1, R + 0.42), 0.05), ((-0.22, 0.05, R + 0.5), 0.035), ((-0.36, -0.12, R + 0.36), 0.03))[:row['sparks']]:
        spark(Hb, p, r)


def helmet(B, Hb, row):
    rx, ry, rz, v0 = 0.42, 0.50, 0.55, 0.52  # half-sizes; the share of v that is the round crown

    def edge(da):
        """How low the helmet's edge hangs round it (da: the angle from its front): open at the face, long cheeks."""
        a = np.abs(da)
        return -0.03 - 0.60 * smooth(0.42, 0.8, a) + 0.2 * smooth(1.1, 2.7, a)

    def dome(U, V, grow=1.0):
        da = TAU * (U - 0.5)
        ph = -da - math.pi / 2
        q = np.clip((V - v0) / (1 - v0), 0, 1)
        th = np.clip(V / v0, 0, 1) * math.pi / 2
        rh = np.sin(th) * (1 + 0.07 * q ** 2) * grow
        z = np.where(V < v0, rz * np.cos(th), edge(da) * q)
        return np.dstack([rx * rh * np.cos(ph), ry * rh * np.sin(ph), z])
    Lu, Lv = 2.9, 1.45

    def carve(c):
        c.filigree(Lv * v0 + 0.2, Lv - 0.12, 0.075, 0.012)
        c.ridge([(0, Lv - 0.06), (Lu, Lv - 0.06)], 0.05, 0.05, 0.02)  # the edge's band
        c.ridge([(0, Lv * v0 + 0.14), (Lu, Lv * v0 + 0.14)], 0.03, 0.03, 0.014)
        for s in (-1, 1):
            x = Lu / 2 + s * 0.74  # the cheek and the temple: the biggest curl of the thing, on enamel
            c.tint(x, 1.08, 0.27)
            c.swirl(x, 1.08, 0.2, math.pi / 2 - s * 0.6, s, 1.6, 0.06, 0.026)
            c.vine(x + s * 0.24, 1.05, x + s * 0.95, 1.12, 3, 0.11, 0.036, 0.02, flip=-s)
            c.vine(x - s * 0.05, 1.3, x - s * 0.26, 1.02, 2, 0.06, 0.022, 0.016, flip=s)
        for i in range(12):  # tongues of flame running down the crown from its top
            x = (i + 0.5) / 12 * Lu
            t = np.linspace(0, 1, 20)
            c.ridge(np.c_[x + 0.05 * np.sin(t * 7 + i), 0.1 + t * (0.5 if i % 2 else 0.34)], 0.09, 0.02, 0.02)
        c.swirl(0.0, 1.0, 0.16, 0, 1, 1.5, 0.05, 0.022)  # the nape: a sun
        for i in range(10):
            a = TAU * i / 10
            c.ridge([(0.2 * math.cos(a), 1.0 + 0.2 * math.sin(a)), (0.3 * math.cos(a), 1.0 + 0.3 * math.sin(a))], 0.04, 0.012, 0.016)
    B.patch(dome, 32, 10, (400, 200), (Lu, Lv), carve, (True, False))
    u = np.linspace(0, 1, 96, endpoint=False)
    rim = dome(u[None, :], np.ones((1, 96)), 1.0)[0]
    B.patch(sweep(rim, 0.022, 0.022, unit(rim * (1, 1, 0)), closed=True), 48, 4, (400, 10), (3.6, 0.14), lambda c: c.rope(60, 0.02, 0.01), (True, True))
    # the circlet: a carved crown's band round the brow, and its points
    band = dome(u[None, :], np.full((1, 96), v0 * 0.86), 1.02)[0]
    bout = unit(band * (1, 1, 0))

    def gems(c):
        for e in (0.33, 0.67):
            c.ridge([(0, c.Lv * e), (c.Lu, c.Lv * e)], 0.014, 0.014, 0.012)
        for i in range(24):
            c.dot((i + 0.5) / 24 * c.Lu, c.Lv * 0.5, 0.02, 0.016)
    B.patch(sweep(band, 0.028, 0.07, bout, closed=True), 32, 4, (400, 28), (2.9, 0.34), gems, (True, True))
    for da, h in ((0, 0.46), (0.5, 0.2), (-0.5, 0.2), (1.05, 0.34), (-1.05, 0.34), (1.75, 0.22), (-1.75, 0.22), (2.5, 0.28), (-2.5, 0.28)):
        i = int(round((da / TAU + 0.5) * 96)) % 96
        p, o = band[i] + (0, 0, 0.04), bout[i]
        side = np.cross(o, (0, 0, 1))
        lean = 0.5 if da else 0.25  # (a point leans out and curls back in at its tip: a flame, not a spike)
        pts = bez(p, p + o * 0.14 * lean + (0, 0, h * 0.4), p + o * 0.3 * lean + (0, 0, h * 0.75), p + o * 0.12 * lean + (0, 0, h), 14)
        t = np.linspace(0, 1, 14)
        B.patch(sweep(pts, 0.024 * (1 - t) + 0.004, (0.075 if da else 0.1) * (1 - t) ** 0.7 + 0.004, o), 5, 4, (20, 40), (0.2, h),
                lambda c: c.ridge([(c.Lu / 2, 0), (c.Lu / 2, c.Lv)], 0.05, 0.01, 0.02), (False, True))
    front = np.array([0, -ry * 1.04, band[48][2]])
    nose = bez(front + (0, 0.0, -0.06), front + (0, -0.05, -0.2), front + (0, -0.07, -0.36), front + (0, -0.03, -0.52), 12)
    curl(B, nose, 0.05, 0.02, (0, -1, 0), 5, 4, (48, 12), 0.5)
    collar(B, front + (0, -0.02, 0.01), (0, -1, 0), 0.105, 0.026, 14, (72, 10))
    orb(Hb, front + (0, -0.03, 0.01), 0.1, (0, -1, 0.15), 0.8)
    for p, r in (((0.2, -0.62, 0.42), 0.05), ((-0.16, -0.6, 0.62), 0.035), ((-0.3, -0.56, 0.3), 0.03))[:row['sparks']]:
        spark(Hb, p, r)


# ---------- the tables: a rarity is a row, a slot is a row
RARITY = {
    # metal: its colour in a groove, on the flat, on a ridge (sRGB 0..1); rough: its roughness; relief: how strongly the
    # carving is told; enamel, dark: the fields between the carving; heart: the nebula from its deep to its core
    # (None: no heart); glow: the heart's light (glTF emissive strength); sparks: stars of light round the heart
    'gold': dict(metal=((0.33, 0.14, 0.03), (0.86, 0.58, 0.17), (1.0, 0.88, 0.5)), rough=0.26, relief=2.6,
                 enamel=(0.07, 0.05, 0.3), dark=(0.12, 0.07, 0.05),
                 heart=((0.05, 0.02, 0.28), (0.42, 0.14, 0.95), (0.3, 0.6, 1.0), (1.0, 1.0, 1.0)), glow=1.5, sparks=3),
}
SLOTS = {
    # make: its builder; size: m, its longest side as it lies dropped (a ring the size of a fist); view: the camera's yaw, pitch (degrees)
    'crit': dict(make=ring, size=0.13, ru='Кольцо королей', view=(28, 24)),
    'hp': dict(make=helmet, size=0.34, ru='Корона пепла', view=(32, 14)),
}


# ---------- Blender: the materials, the file
def picture(path, data=False):
    im = bpy.data.images.load(path)
    if data:
        im.colorspace_settings.name = 'Non-Color'
    return im


def body_mat(files):
    m = bpy.data.materials.new('body')
    m.use_nodes = True
    m.use_backface_culling = False  # (a shell with no inner wall: glTF doubleSided)
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    tex = []
    for f, data in zip(files, (False, True, True)):
        t = N.new('ShaderNodeTexImage')
        t.image = picture(f, data)
        tex.append(t)
    L.new(tex[0].outputs['Color'], b.inputs['Base Color'])
    nm = N.new('ShaderNodeNormalMap')
    L.new(tex[1].outputs['Color'], nm.inputs['Color'])
    L.new(nm.outputs['Normal'], b.inputs['Normal'])
    sep = N.new('ShaderNodeSeparateColor')
    L.new(tex[2].outputs['Color'], sep.inputs['Color'])
    L.new(sep.outputs['Green'], b.inputs['Roughness'])
    L.new(sep.outputs['Blue'], b.inputs['Metallic'])
    return m


def heart_mat(file, glow):
    m = bpy.data.materials.new('heart')
    m.use_nodes = True
    m.use_backface_culling = False
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    t = N.new('ShaderNodeTexImage')
    t.image = picture(file)
    b.inputs['Base Color'].default_value = (0.01, 0.01, 0.03, 1)  # (dark glass: all its colour is its own light)
    b.inputs['Roughness'].default_value = 0.06
    L.new(t.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = glow
    return m


def tidy(ob):
    """Weld the seams (a closed patch has two columns in one place) so that the light runs smooth over them."""
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=1e-6)
    bpy.ops.mesh.dissolve_degenerate(threshold=1e-7)
    bpy.ops.mesh.quads_convert_to_tris()
    bpy.ops.object.mode_set(mode='OBJECT')
    ob.select_set(False)
    return len(ob.data.polygons)


def build(slot, rarity):
    """-> the .glb's path, its triangles."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    row, S = RARITY[rarity], SLOTS[slot]
    B, Hb = Build(row), Build(row, 128)
    S['make'](B, Hb, row)
    pts = np.array(B.V + Hb.V)
    mid, k = (pts.min(0) + pts.max(0)) / 2, S['size'] / np.ptp(pts, axis=0).max()
    B.V, Hb.V = [np.array(v) - mid for v in B.V], [np.array(v) - mid for v in Hb.V]
    folder = os.path.join(OUT, rarity)
    os.makedirs(os.path.join(folder, 'tex'), exist_ok=True)
    stem = os.path.join(folder, 'tex', slot)
    tris = 0
    body = B.mesh('body', k)
    body.data.materials.append(body_mat(B.pictures(stem)))
    tris += tidy(body)
    if row['heart'] and Hb.F:
        nebula(256, row).save(stem + '-heart.png')
        heart = Hb.mesh('heart', k)
        heart.data.materials.append(heart_mat(stem + '-heart.png', row['glow']))
        tris += tidy(heart)
    path = os.path.join(folder, slot + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=88,
                              export_tangents=True, export_apply=True)
    return path, tris


# ---------- the pictures (python items.py --shots): the .glb itself, as the game gets it, on a dark table
def bloom(im, k=0.6):
    """The glow the page gives the heart (client/glow.js), here by hand: what is brighter than white, blurred and added."""
    a = np.asarray(im, float) / 255
    hot = np.clip(a.max(axis=2) - 0.9, 0, 1)[..., None] * a * 4
    soft = sum(np.dstack([blur(hot[..., c], s, s) for c in range(3)]) * w for s, w in ((4, 0.5), (14, 0.5), (36, 0.4)))
    return Image.fromarray((np.clip(a + soft * k, 0, 1) * 255).astype(np.uint8))


def light(sc, name, kind, energy, color, loc, size=1.0):
    d = bpy.data.lights.new(name, kind)
    d.energy, d.color = energy, color
    if kind == 'AREA':
        d.size = size
    o = bpy.data.objects.new(name, d)
    o.location = loc
    o.rotation_euler = (-np.array(loc)).tolist() and __import__('mathutils').Vector(loc).to_track_quat('Z', 'Y').to_euler()
    o.visible_camera = False
    sc.collection.objects.link(o)


def shot(glb, png, view, px=640, samples=48):
    from mathutils import Vector
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=glb)
    model = [o for o in sc.objects if o.type == 'MESH']
    pts = [o.matrix_world @ Vector(c) for o in model for c in o.bound_box]
    lo, hi = (Vector([f(p[i] for p in pts) for i in range(3)]) for f in (min, max))
    size = max(hi - lo)
    bpy.ops.mesh.primitive_plane_add(size=size * 400, location=(0, 0, lo.z))
    table = bpy.data.materials.new('table')
    table.use_nodes = True
    b = table.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value, b.inputs['Roughness'].default_value = (0.012, 0.014, 0.03, 1), 0.22
    bpy.context.object.data.materials.append(table)
    s = size
    light(sc, 'key', 'AREA', 90 * s * s, (1.0, 0.93, 0.82), (-1.6 * s, -2.0 * s, 2.6 * s), 1.6 * s)
    light(sc, 'top', 'AREA', 50 * s * s, (1.0, 1.0, 1.0), (0.4 * s, 0.3 * s, 3.0 * s), 3.0 * s)
    light(sc, 'rim', 'AREA', 110 * s * s, (0.55, 0.45, 1.0), (2.4 * s, 2.2 * s, 1.2 * s), 1.4 * s)
    light(sc, 'warm', 'AREA', 40 * s * s, (1.0, 0.6, 0.3), (2.6 * s, -1.4 * s, 0.6 * s), 1.2 * s)
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.022, 0.04, 1)
    sc.world = w
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.lens = 70
    sc.collection.objects.link(cam)
    sc.camera = cam
    yaw, pitch = (math.radians(a) for a in view)
    d = size * 2.7
    cam.location = Vector((math.sin(yaw) * math.cos(pitch) * d, -math.cos(yaw) * math.cos(pitch) * d, math.sin(pitch) * d))
    cam.rotation_euler = (-cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.engine = 'CYCLES'
    sc.cycles.samples, sc.cycles.use_denoising = samples, True
    sc.render.resolution_x = sc.render.resolution_y = px
    sc.view_settings.view_transform = 'Standard'
    sc.render.filepath = png
    bpy.ops.render.render(write_still=True)
    bloom(Image.open(png).convert('RGB')).save(png)


def sheet(shots, path, cols=3):
    ims = [Image.open(p) for p, _ in shots]
    w, h = ims[0].size
    rows = -(-len(ims) // cols)
    out = Image.new('RGB', (w * cols, (h + 44) * rows), (8, 9, 16))
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', 24)
    d = ImageDraw.Draw(out)
    for i, (im, (_, name)) in enumerate(zip(ims, shots)):
        x, y = (i % cols) * w, (i // cols) * (h + 44)
        out.paste(im, (x, y))
        d.text((x + w / 2, y + h + 20), name, font=font, fill=(255, 210, 74), anchor='mm')
    out.save(path)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    shots = []
    for rarity in [os.environ['RARITY']] if os.environ.get('RARITY') else RARITY:
        for slot in args or SLOTS:
            path, tris = build(slot, rarity)
            print(f'{rarity}/{slot}: {tris} triangles, {os.path.getsize(path) / 1024:.0f} KB')
            if '--shots' in sys.argv:
                png = os.path.join(OUT, f'shot-{rarity}-{slot}.png')
                shot(path, png, SLOTS[slot]['view'])
                shots.append((png, f"{SLOTS[slot]['ru']} · {tris} △"))
        if shots:
            sheet(shots, os.path.join(OUT, f'sheet-{rarity}.png'))


main()
