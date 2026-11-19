# The trees' picture drawn by software, with no browser and no video card: what client/trees.js sends to the video
# card round a place (trees-dump.mjs) put through the words its shaders say (tree-shapes.js leafLook, bakedLeaf,
# farLook, fadesFar: the clumps' light, the far crowns' picture, the far tree behind the near one, the dots of the
# band), lit about as the high look lights at noon. Two seconds a picture of some trees, twenty of a forest's edge.
#   python3 tools/headless/trees-soft.py <dump.json> <out.jpg> [yaw=rad] [pitch=rad] [cam=x,y,z look=x,y,z]
#       [mode=game|near|far|allfar] [size=960x540] [sun=x,y,z] [fov=62]
#   yaw, pitch: the game's camera at the dump's place, a little behind her (trees-shots.mjs' cameras: [x, z, yaw,
#   pitch]); mode: as the game draws the trees | every tree its near one | far ones from the band on | all far.
# It is for the trees' SHAPES, their light and the band: the ground is a plain green, there are no shadows, no grass,
# no houses, and the colours are near the page's, not the page's. What it showed must still be seen in the page
# (trees-shots.mjs) before it is called seen. Its words are a copy of the shaders': change one, change the other.
import json
import math
import os
import sys
import numpy as np
from PIL import Image

args = dict(a.split('=', 1) for a in sys.argv[3:])
D = json.load(open(sys.argv[1]))
OUT, GAME = sys.argv[2], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
Wd, Ht = (int(v) for v in args.get('size', '960x540').split('x'))
MODE = args.get('mode', 'game')
FOV = float(args.get('fov', 62))
vec = lambda s: np.array([float(v) for v in s.split(',')], np.float64)
unit = lambda v: v / np.linalg.norm(v)
hexc = lambda h: np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255], np.float64) / 255
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - 0.055)

# the light of the high look at noon (client/look.js CYCLE h 12, PAINT.light; client/light.js LIGHT.back)
SUN = unit(vec(args['sun'])) if 'sun' in args else unit(np.array([0.18, 0.584, 0.79]))
SUNC = lin(hexc(0xffd09a)) * 2.75
SKYC, GROUNDC, SKYI = lin(hexc(0xa8c0f0)), lin(hexc(0x4a4436)), 1.12
BACK = unit(np.array([-SUN[0], math.tan(math.radians(26)) * math.hypot(SUN[0], SUN[2]), -SUN[2]]))
BACKC = lin(hexc(0xc2d2ff)) * 2.75 * 0.5
WRAP = 0.45
FOGC, ZENITH = lin(hexc(0xc4d6ea)), lin(hexc(0x3674d2))
EXPO = 1.05 * 0.94 / math.pi  # (three.js r160 lights: a Lambert thing gives back its colour times the light over pi)


def light(n):
    """The light on a point whose way out is n (…, 3), as a Lambert material of the painted look takes it."""
    d = np.clip((n @ SUN + WRAP) / (1 + WRAP), 0, 1)[..., None] * SUNC
    b = np.clip((n @ BACK + WRAP) / (1 + WRAP), 0, 1)[..., None] * BACKC
    h = (GROUNDC + (SKYC - GROUNDC) * (0.5 * n[..., 1:2] + 0.5)) * SKYI
    return d, b + h


class Tex:
    def __init__(self, rgba, repeat=False):
        self.repeat = repeat
        self.mips = [rgba.astype(np.float32)]
        while self.mips[-1].shape[0] > 1 and self.mips[-1].shape[1] > 1:
            m = self.mips[-1]
            h, w = m.shape[0] // 2 * 2, m.shape[1] // 2 * 2
            self.mips.append((m[0:h:2, 0:w:2] + m[1:h:2, 0:w:2] + m[0:h:2, 1:w:2] + m[1:h:2, 1:w:2]) / 4)

    @staticmethod
    def load(path, repeat=False):
        a = np.asarray(Image.open(path).convert('RGBA')).astype(np.float64) / 255
        a[..., :3] = lin(a[..., :3])
        return Tex(a[::-1].copy(), repeat)  # (row 0 is v = 0: the picture's bottom)

    def level(self, k, u, v):
        m = self.mips[k]
        h, w = m.shape[:2]
        x, y = u * w - 0.5, v * h - 0.5
        x0, y0 = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
        fx, fy = (x - x0)[..., None], (y - y0)[..., None]
        if self.repeat:
            xa, xb, ya, yb = x0 % w, (x0 + 1) % w, y0 % h, (y0 + 1) % h
        else:
            xa, xb, ya, yb = np.clip(x0, 0, w - 1), np.clip(x0 + 1, 0, w - 1), np.clip(y0, 0, h - 1), np.clip(y0 + 1, 0, h - 1)
        return (m[ya, xa] * (1 - fx) + m[ya, xb] * fx) * (1 - fy) + (m[yb, xa] * (1 - fx) + m[yb, xb] * fx) * fy

    def sample(self, u, v, lod):
        lod = min(max(lod, 0), len(self.mips) - 1)
        k = int(math.floor(lod))
        f = lod - k
        a = self.level(k, u, v)
        return a if f < 0.02 or k + 1 >= len(self.mips) else a * (1 - f) + self.level(k + 1, u, v) * f


def raster(color, depth, clip, vary, frag, size, both=True, texsize=None, push=0.0):
    """Triangles (T, 3, 4 in clip space; their varyings T, 3, K: the first two are uv) into a picture: frag(v, x, y, lod) -> (rgb, keep).
    push: m a triangle is drawn deeper than it stands (a number, or one a triangle)."""
    Wp, Hp = size
    w = clip[..., 3]
    ok = (w > 0.05).all(axis=1)
    sx = (clip[..., 0] / np.where(w > 0.05, w, 1) * 0.5 + 0.5) * Wp
    sy = (clip[..., 1] / np.where(w > 0.05, w, 1) * 0.5 + 0.5) * Hp
    area = (sx[:, 1] - sx[:, 0]) * (sy[:, 2] - sy[:, 0]) - (sx[:, 2] - sx[:, 0]) * (sy[:, 1] - sy[:, 0])
    x0 = np.maximum(0, np.floor(sx.min(axis=1))).astype(np.int64)
    x1 = np.minimum(Wp - 1, np.floor(sx.max(axis=1))).astype(np.int64)
    y0 = np.maximum(0, np.floor(sy.min(axis=1))).astype(np.int64)
    y1 = np.minimum(Hp - 1, np.floor(sy.max(axis=1))).astype(np.int64)
    ok &= (x1 >= x0) & (y1 >= y0) & (np.abs(area) > 1e-9)
    if not both:
        ok &= area > 0
    iw = 1 / np.where(w > 0.05, w, 1)
    for t in np.nonzero(ok)[0]:
        X, Y, A = sx[t], sy[t], area[t]
        px = np.arange(x0[t], x1[t] + 1) + 0.5
        py = (np.arange(y0[t], y1[t] + 1) + 0.5)[:, None]
        l0 = ((X[1] - px) * (Y[2] - py) - (X[2] - px) * (Y[1] - py)) / A
        l1 = ((X[2] - px) * (Y[0] - py) - (X[0] - px) * (Y[2] - py)) / A
        l2 = 1 - l0 - l1
        m = (l0 >= 0) & (l1 >= 0) & (l2 >= 0)
        if not m.any():
            continue
        q0, q1, q2 = l0 * iw[t, 0], l1 * iw[t, 1], l2 * iw[t, 2]
        qs = q0 + q1 + q2
        z = 1 / qs + (push[t] if isinstance(push, np.ndarray) else push)
        dz = depth[y0[t]:y1[t] + 1, x0[t]:x1[t] + 1]
        m &= z < dz
        if not m.any():
            continue
        b = np.stack([q0 / qs, q1 / qs, q2 / qs], axis=-1)[m]
        v = b @ vary[t]
        lod = 0.0
        if texsize:
            # (how many dots of the picture a dot of the screen covers, along its long side and its short one)
            du1, dv1 = (vary[t, 1, 0] - vary[t, 0, 0]) * texsize[0], (vary[t, 1, 1] - vary[t, 0, 1]) * texsize[1]
            du2, dv2 = (vary[t, 2, 0] - vary[t, 0, 0]) * texsize[0], (vary[t, 2, 1] - vary[t, 0, 1]) * texsize[1]
            ex1, ey1, ex2, ey2 = X[1] - X[0], Y[1] - Y[0], X[2] - X[0], Y[2] - Y[0]
            J = np.array([[du1, du2], [dv1, dv2]]) @ np.linalg.inv(np.array([[ex1, ex2], [ey1, ey2]]))
            s = np.linalg.svd(J, compute_uv=False)
            lod = math.log2(max(1e-6, s[0] / min(4, max(1, s[0] / max(1e-9, s[1])))))
        yy, xx = np.nonzero(m)
        rgb, keep = frag(v, xx + x0[t] + 0.5, yy + y0[t] + 0.5, lod)
        if not keep.any():
            continue
        yy, xx = yy[keep] + y0[t], xx[keep] + x0[t]
        color[yy, xx] = rgb[keep]
        depth[yy, xx] = z[m][keep]


def tris_of(shape, mats, extra=None):
    """A shape's triangles for every instance: positions (N, T, 3, 3), normals (N, T, 3, 3), uvs (T, 3, 2)."""
    pos = np.array(shape['pos'], np.float64).reshape(-1, 3)
    nor = np.array(shape['nor'], np.float64).reshape(-1, 3)
    uv = np.array(shape['uv'], np.float64).reshape(-1, 2)
    idx = np.array(shape['idx'], np.int64).reshape(-1, 3)
    M = np.array(mats, np.float64).reshape(-1, 4, 4).transpose(0, 2, 1)  # (column-major)
    P = np.einsum('nij,vj->nvi', M[:, :3, :3], pos) + M[:, None, :3, 3]
    s2 = (M[:, :3, :3] ** 2).sum(axis=1)  # (each column's length squared)
    N = np.einsum('nij,vj->nvi', M[:, :3, :3] / s2[:, None, :], nor)
    N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-12
    return P[:, idx], N[:, idx], uv[idx], M


def view_proj(cam, look, fov, aspect, near=0.1, far=3000):
    f = unit(look - cam)
    s = unit(np.cross(f, np.array([0, 1, 0.0])))
    u = np.cross(s, f)
    V = np.eye(4)
    V[0, :3], V[1, :3], V[2, :3] = s, u, -f
    V[:3, 3] = -V[:3, :3] @ cam
    t = 1 / math.tan(math.radians(fov) / 2)
    Pm = np.array([[t / aspect, 0, 0, 0], [0, t, 0, 0], [0, 0, (far + near) / (near - far), 2 * far * near / (near - far)], [0, 0, -1, 0]])
    return V, Pm


def ortho(x0, x1, y0, y1):
    """The camera the far crowns' picture is drawn with (trees.js drawFar): from +z, a box of the world to the picture."""
    V = np.eye(4)
    V[2, 3] = -100
    Pm = np.array([[2 / (x1 - x0), 0, 0, -(x1 + x0) / (x1 - x0)], [0, 2 / (y1 - y0), 0, -(y1 + y0) / (y1 - y0)], [0, 0, -1, 0], [0, 0, 0, 1.0]])
    return V, Pm


def to_clip(P, V, Pm, persp=True):
    h = np.concatenate([P, np.ones(P.shape[:-1] + (1,))], axis=-1)
    c = h @ (Pm @ V).T
    if not persp:
        c[..., 3] = 1  # (an orthographic picture: every point as deep as the next for the varyings)
    return c


DOT = lambda x, y: np.modf(52.9829189 * np.modf(x * 0.06711056 + y * 0.00583715)[0])[0]
def ROUND_N(n, out, up, r):
    m = n + out * r[0] + up * r[1]
    m = m / np.linalg.norm(m, axis=-1, keepdims=True)
    return m + up * np.maximum(0, (r[3] if len(r) > 3 else 0) - m[..., 1:2])

ROUND_SHADE = lambda n, out, r: 1 - r[2] * (0.5 - 0.5 * (n * out).sum(axis=-1))
UP = np.array([0, 1.0, 0])
texes = {}
tex = lambda p, rep=False: texes.get(p) or texes.setdefault(p, Tex.load(GAME + '/' + p, rep))
W_ = D['WOOD']


def leaf_vary(o, Pw, Nw, uv, M, cam):
    """A crown's varyings as leafLook words them: uv, the way out (round), its colour, m from the camera."""
    n, T = Pw.shape[:2]
    r = o.get('round', [0, 0, 0])
    col = np.array(o['cols'], np.float64).reshape(-1, 3)[:, None, None, :] * np.ones((n, T, 3, 3))
    N = Nw
    if r[0] + r[1] > 0:
        out = M[:, :3, 0] / np.linalg.norm(M[:, :3, 0], axis=1, keepdims=True)
        out = out[:, None, None, :]
        N = ROUND_N(Nw, out, UP, r)
        N /= np.linalg.norm(N, axis=-1, keepdims=True)
        col = col * ROUND_SHADE(Nw, out, r)[..., None]
    dist = np.linalg.norm(Pw - cam, axis=-1, keepdims=True)
    face = np.cross(Pw[:, :, 1] - Pw[:, :, 0], Pw[:, :, 2] - Pw[:, :, 0])
    face /= np.linalg.norm(face, axis=-1, keepdims=True) + 1e-12
    view = Pw - cam
    view /= np.linalg.norm(view, axis=-1, keepdims=True)
    graze = np.abs((view * face[:, :, None, :]).sum(axis=-1, keepdims=True))
    return np.concatenate([np.broadcast_to(uv, (n, T, 3, 2)), N, col, dist, graze], axis=-1).reshape(n * T, 3, 10)


def bake(canon):
    """The far crowns' picture (trees.js drawFar, tree-shapes.js bakedLeaf): a row a kind, its canon trees side by side."""
    S, of = W_['far']['pic'], len(W_['far']['of'])
    rows = len(canon)
    pic = np.zeros((S * rows, S * of, 4), np.float32)
    for kind, C in canon.items():
        x0, x1, y0, y1 = C['box']
        V, Pm = ortho(x0, x1, y0, y1)
        Pw, Nw, uv, M = tris_of(D['shapes'][C['shape']], C['mats'])
        n, T = Pw.shape[:2]
        r, lit = C['round'], W_['far'].get('lit', [1, 1])
        col = np.array(C['cols'], np.float64).reshape(-1, 3)[:, None, None, :] * np.ones((n, T, 3, 3))
        if r[0] + r[1] > 0:
            out = (M[:, :3, 0] / np.linalg.norm(M[:, :3, 0], axis=1, keepdims=True))[:, None, None, :]
            Nr = ROUND_N(Nw, out, UP, r)
            Nr /= np.linalg.norm(Nr, axis=-1, keepdims=True)
            k = 0.5 + 0.5 * (Nr @ unit(np.array([0, 0.8, 0.6])))
            col = col * (ROUND_SHADE(Nw, out, r) * (lit[0] + (lit[1] - lit[0]) * k))[..., None]
        face = np.cross(Pw[:, :, 1] - Pw[:, :, 0], Pw[:, :, 2] - Pw[:, :, 0])
        face /= np.linalg.norm(face, axis=-1, keepdims=True) + 1e-12
        gz = W_['crown'].get('graze', 0) if r[0] + r[1] > 0 else 0
        keepf = np.abs(face[..., 2]) >= gz
        Pw, col = Pw[keepf][None], col[keepf][None]
        uvk = np.broadcast_to(uv, (n, T, 3, 2))[keepf][None]
        vary = np.concatenate([uvk, col], axis=-1).reshape(-1, 3, 5)
        t = tex(C['pic'])
        row = np.zeros((S, S * of, 4), np.float32)
        row[..., :3] = lin(hexc(C['plain']))
        depth = np.full((S, S * of), 1e9)
        cut = W_['crown']['cut']

        def frag(v, x, y, lod, t=t, cut=cut):
            s = t.sample(v[:, 0], v[:, 1], lod)
            return np.concatenate([s[:, :3] * v[:, 2:5], np.ones((len(s), 1))], axis=1), s[:, 3] >= cut

        raster(row, depth, to_clip(Pw.reshape(-1, 3, 3), V, Pm, False), vary, frag, (S * of, S), True, t.mips[0].shape[1::-1])
        pic[C['row'] * S:(C['row'] + 1) * S] = row
    return Tex(pic), of, rows


def tone(c):
    c = c * (EXPO / 0.6)
    a_in = np.array([[0.59719, 0.35458, 0.04823], [0.07600, 0.90834, 0.01566], [0.02840, 0.13383, 0.83777]])
    a_out = np.array([[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]])
    c = c @ a_in.T
    c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081)
    c = np.clip(c @ a_out.T, 0, 1)
    c = srgb(c)
    # (the look's grade, about: a little contrast and fuller colours)
    c = (c - 0.3) * 1.12 + 0.3
    g = c @ np.array([0.2126, 0.7152, 0.0722])
    return np.clip(g[..., None] + (c - g[..., None]) * 1.14, 0, 1)


def haze(rgb, d):
    return rgb  # (laid over the toned picture at the end: picture())


def picture(cam, look, mode=MODE, size=(Wd, Ht), parts=('ground', 'trunk', 'crown', 'far')):
    Wp, Hp = size
    V, Pm = view_proj(cam, look, FOV, Wp / Hp)
    color = np.zeros((Hp, Wp, 3))
    depth = np.full((Hp, Wp), 1e9)
    # the sky, and a level ground where the map gave none
    ys = (np.arange(Hp) + 0.5) / Hp * 2 - 1
    xs = (np.arange(Wp) + 0.5) / Wp * 2 - 1
    t = math.tan(math.radians(FOV) / 2)
    f = unit(look - cam)
    s = unit(np.cross(f, UP))
    u = np.cross(s, f)
    ray = f + xs[None, :, None] * t * Wp / Hp * s + ys[:, None, None] * t * u
    ray /= np.linalg.norm(ray, axis=-1, keepdims=True)
    k = np.clip(ray[..., 1] / 0.7, 0, 1)[..., None] ** 0.6
    color[:] = FOGC * (1 - k) + ZENITH * k
    grass = lin(hexc(0x5a8a3a))
    if not D['ground'] and 'ground' in parts:
        hit = ray[..., 1] < -1e-4
        d = np.where(hit, -cam[1] / np.where(hit, ray[..., 1], -1), 1e9)
        gl, ga = light(np.broadcast_to(UP, ray.shape))
        color[hit] = haze(grass * (gl + ga), d)[hit]
        depth[hit] = (d * (ray @ f))[hit]
    elif 'ground' in parts:
        G = D['ground']
        n, st = G['n'], G['step']
        H = np.array(G['h']).reshape(n, n)
        gx, gz = G['x0'] + np.arange(n) * st, G['z0'] + np.arange(n) * st
        P = np.stack([np.broadcast_to(gx[None, :], (n, n)), H, np.broadcast_to(gz[:, None], (n, n))], axis=-1)
        a, b, c, d = P[:-1, :-1], P[:-1, 1:], P[1:, :-1], P[1:, 1:]
        tr = np.concatenate([np.stack([a, c, b], axis=2).reshape(-1, 3, 3), np.stack([b, c, d], axis=2).reshape(-1, 3, 3)])
        nrm = np.cross(tr[:, 1] - tr[:, 0], tr[:, 2] - tr[:, 0])
        nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
        nrm *= np.sign(nrm[:, 1:2])
        gl, ga = light(nrm)
        col = grass * (gl + ga)
        vary = np.concatenate([np.zeros((len(tr), 3, 2)), np.broadcast_to(col[:, None, :], (len(tr), 3, 3)), np.linalg.norm(tr - cam, axis=-1, keepdims=True)], axis=-1)
        raster(color, depth, to_clip(tr, V, Pm), vary, lambda v, x, y, lod: (haze(v[:, 2:5], v[:, 5]), np.ones(len(v), bool)), size)
    Fn, Ff, Ffn = D['fade']['near'], D['fade']['far'], D['fade']['farNear']
    NEVER = 1e9
    if mode == 'near':
        Fn = [NEVER, 1, NEVER, 1]
        Ffn = [NEVER, 1, Ffn[2], Ffn[3]]
    if mode == 'far':
        Fn = [Fn[0], 1e6, NEVER, 1]
        Ffn = [Ffn[0], 1e6, Ffn[2], Ffn[3]]
    if mode == 'allfar':
        Fn = [-NEVER, 1e6, NEVER, 1]
        Ffn = [-NEVER, 1, Ffn[2], Ffn[3]]

    def fades_near(x, y, d, F):
        dot = DOT(x, Hp - y)
        return ~((dot < (d - F[0]) * F[1]) | (dot >= (F[2] - d) * F[3]))

    def fades_far(x, y, d, F):
        dot = DOT(x, Hp - y)
        return ~((dot >= (d - F[0]) * F[1]) | (dot >= (F[2] - d) * F[3]))

    for o in D['near']:
        if o['role'] not in parts:
            continue
        Pw, Nw, uv, M = tris_of(D['shapes'][o['shape']], o['mats'])
        n, T = Pw.shape[:2]
        if o['role'] == 'crown':
            vary = leaf_vary(o, Pw, Nw, uv, M, cam)
            tx = tex(D['looks'][o['look']]['pic'])
            cut = W_['crown']['cut']
            rnd = o.get('round', [0, 0, 0])
            gz = W_['crown'].get('graze', 0) if rnd[0] + rnd[1] > 0 else 0

            def frag(v, x, y, lod, tx=tx, cut=cut, gz=gz):
                s = tx.sample(v[:, 0], v[:, 1], lod)
                nn = v[:, 2:5] / np.linalg.norm(v[:, 2:5], axis=1, keepdims=True)
                gl, ga = light(nn)
                return haze(s[:, :3] * v[:, 5:8] * (gl + ga), v[:, 8]), (s[:, 3] >= cut) & fades_near(x, y, v[:, 8], Fn) & (v[:, 9] >= gz)

            raster(color, depth, to_clip(Pw.reshape(-1, 3, 3), V, Pm), vary, frag, size, True, tx.mips[0].shape[1::-1])
        else:
            skin = D['looks'][o['look']]['skin']
            tx = tex(skin['pic'] if skin else 'assets/tex/forest-bark.jpg', True)
            litk = skin['lit'] if skin else W_['trunk']['lit']
            col = np.array(o['cols'], np.float64).reshape(-1, 3)[:, None, None, :] * np.ones((n, T, 3, 3))
            dist = np.linalg.norm(Pw - cam, axis=-1, keepdims=True)
            vary = np.concatenate([np.broadcast_to(uv, (n, T, 3, 2)), Nw, col, dist], axis=-1).reshape(n * T, 3, 9)

            def frag(v, x, y, lod, tx=tx, litk=litk):
                s = tx.sample(v[:, 0], v[:, 1], lod)
                nn = v[:, 2:5] / np.linalg.norm(v[:, 2:5], axis=1, keepdims=True)
                gl, ga = light(nn)
                # (a trunk stands in its crown's shade, about: the sun's own light halved)
                return haze(s[:, :3] * litk * v[:, 5:8] * (gl * 0.5 + ga), v[:, 8]), fades_near(x, y, v[:, 8], Fn)

            raster(color, depth, to_clip(Pw.reshape(-1, 3, 3), V, Pm), vary, frag, size, True, tx.mips[0].shape[1::-1])
    if 'far' in parts and D['far']:
        atlas, cols, rows = bake(D['canon'])
        ball = [1, 0.6, 0.5]  # (farLook's own)
        sunk = W_['far']['sun']
        fwd = f
        for o in D['far']:
            sh = D['shapes'][o['shape']]
            pos = np.array(sh['pos']).reshape(-1, 3)
            uv = np.array(sh['uv']).reshape(-1, 2)
            stem = np.array(sh['stem']).reshape(-1, 3)
            idx = np.array(sh['idx']).reshape(-1, 3)
            M = np.array(o['mats'], np.float64).reshape(-1, 4, 4).transpose(0, 2, 1)
            C = np.array(o['cols'], np.float64).reshape(-1, 3)
            F = Ffn if o['whole'] else Ff
            if not o['whole'] and mode == 'allfar':
                F = Ff
            isstem = C[:, 0] < 0
            org = M[:, :3, 3]
            # --- crowns
            ci = np.nonzero(~isstem & (M[:, 1, 1] > 0))[0]
            if len(ci):
                mid = org[ci]
                eye = cam - mid
                eye /= np.linalg.norm(eye, axis=1, keepdims=True)
                side = np.cross(UP, eye)
                side /= np.linalg.norm(side, axis=1, keepdims=True)
                sx_, sy_ = M[ci, 0, 0], M[ci, 1, 1]
                P = mid[:, None, :] + side[:, None, :] * (pos[None, :, 0:1] * sx_[:, None, None]) + UP * (pos[None, :, 1:2] * sy_[:, None, None])
                rnd = M[ci, 1, 2]  # (the third column's y)
                N = UP + rnd[:, None, None] * (side[:, None, :] * (pos[None, :, 0:1] * np.sign(sx_)[:, None, None] * ball[0]) + UP * (pos[None, :, 1:2] * ball[1] - 0.25) + eye[:, None, :] * ball[2])
                N /= np.linalg.norm(N, axis=-1, keepdims=True)
                pic = np.floor(M[ci, 2, 2] - 0.5)
                tile = np.stack([np.mod(pic, cols), np.floor((pic + 0.5) / cols)], axis=1)
                UV = (uv[None, :, :] + tile[:, None, :]) / np.array([cols, rows])
                col = np.broadcast_to(C[ci][:, None, :], (len(ci), 4, 3))
                dist = np.linalg.norm(P - cam, axis=-1, keepdims=True)
                vary = np.concatenate([UV, N, col, dist], axis=-1)[:, idx].reshape(-1, 3, 9)
                cut = W_['far']['cut']

                def frag(v, x, y, lod, cut=cut, F=F):
                    s = atlas.sample(v[:, 0], v[:, 1], lod)
                    nn = v[:, 2:5] / np.linalg.norm(v[:, 2:5], axis=1, keepdims=True)
                    gl, ga = light(nn)
                    return haze(s[:, :3] * v[:, 5:8] * (gl + ga), v[:, 8]), (s[:, 3] >= cut) & fades_far(x, y, v[:, 8], F)

                raster(color, depth, to_clip(P[:, idx].reshape(-1, 3, 3), V, Pm), vary, frag, size, True, atlas.mips[0].shape[1::-1], np.repeat(np.abs(sx_), len(idx)))
            # --- stems
            si = np.nonzero(isstem)[0]
            if len(si) and 'trunk' in parts:
                up = M[si, :3, 1]
                ulen = np.linalg.norm(up, axis=1, keepdims=True)
                base = org[si][:, None, :] + up[:, None, :] * stem[None, :, 1:2]
                eye = cam - base
                eye /= np.linalg.norm(eye, axis=-1, keepdims=True)
                upn = (up / ulen)[:, None, :]
                side = np.cross(np.broadcast_to(upn, eye.shape), eye)
                side /= np.linalg.norm(side, axis=-1, keepdims=True)
                wid = np.linalg.norm(M[si, :3, 0], axis=1)
                P = base + side * (stem[None, :, 0:1] * wid[:, None, None])
                N = side * np.sign(stem[None, :, 0:1]) * 0.85 + np.cross(side, np.broadcast_to(upn, side.shape)) * 0.5
                N /= np.linalg.norm(N, axis=-1, keepdims=True)
                col = np.broadcast_to(-C[si][:, None, :], (len(si), 4, 3))
                dist = np.linalg.norm(P - cam, axis=-1, keepdims=True)
                vary = np.concatenate([np.zeros((len(si), 4, 2)), N, col, dist], axis=-1)[:, idx].reshape(-1, 3, 9)

                def frag(v, x, y, lod, F=F):
                    nn = v[:, 2:5] / np.linalg.norm(v[:, 2:5], axis=1, keepdims=True)
                    gl, ga = light(nn)
                    return haze(v[:, 5:8] * (gl * sunk + ga), v[:, 8]), fades_far(x, y, v[:, 8], F)

                raster(color, depth, to_clip(P[:, idx].reshape(-1, 3, 3), V, Pm), vary, frag, size)
    out = tone(color)
    d = np.where(depth < 1e8, depth / np.maximum(1e-6, ray @ f), 0)
    hz = np.minimum(0.92, 1 - np.exp(-(0.0021 * d) ** 1.6))[..., None]
    out = out * (1 - hz) + np.clip(srgb(FOGC * np.array([0.74, 0.88, 1.12])), 0, 1) * hz
    sky = depth >= 1e8
    k = np.clip(ray[..., 1] / 0.7, 0, 1)[..., None] ** 0.6
    out[sky] = (srgb(FOGC) * (1 - k) + srgb(ZENITH) * k)[sky]
    return out[::-1]


if __name__ == '__main__':
    if 'cam' in args:
        cam, look = vec(args['cam']), vec(args['look'])
    else:
        # (the game's camera: some metres behind her and over her, looking along yaw: 0 is +z, as the Sim counts)
        yaw, pitch, e = float(args.get('yaw', math.pi)), float(args.get('pitch', 0.15)), D['eye']
        dx, dz = math.sin(yaw), math.cos(yaw)
        cam = np.array([e[0] - dx * 6, e[1] + 0.5, e[2] - dz * 6])
        look = cam + np.array([dx * 50, math.tan(pitch) * 50, dz * 50])
    img = picture(cam, look)
    Image.fromarray((img * 255 + 0.5).astype(np.uint8)).save(OUT, quality=92)
    print(OUT)
