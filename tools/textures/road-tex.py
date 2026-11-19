"""Make the pictures the first zone's country roads wear (client/island-roads.js), by code from a seed: no picture of
Higgsfield's, no pack's. The same pictures every time.

Usage: python3 tools/textures/road-tex.py [where to write]          (needs numpy and Pillow)
       --sheet <file>   also a sheet to look at: each picture laid 2 x 2 (its seams), and a strip of a road of each

  road-dirt.jpg    packed earth and gravel, SIZE px a side (the page lays it LOOK.dirt.m metres wide): the ground of
                   a country road. Its broad light and shade is the shader's (the ruts, the damp patches, the puddles,
                   the grassy crown are drawn along the road there): the picture is the grain only, even in its light
  road-setts.jpg   cobbles (setts) in rows (the page lays the rows across the road, LOOK.setts.m metres wide): stones of
                   uneven length, rounded and worn, lit from the picture's top left, earth and a little moss in the
                   joints

Both are made on a ring: what leaves one side comes in at the other, so the picture meets itself at every edge.
How: the earth is noise of a chosen grain (white noise shaped in its frequencies: a ring by itself), the gravel and the
stones are drawn one by one where their place wraps round; the light is a height's slope (each stone a dome: its
middle up, its edge down into the joint).
"""
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
args = sys.argv[1:]
SHEET = None
if '--sheet' in args:
    i = args.index('--sheet')
    SHEET = args[i + 1]
    del args[i:i + 2]
OUT = args[0] if args else os.path.join(ROOT, 'assets', 'tex')

SIZE = 512       # px a side (a multiple of 16: a JPEG's squares end on the picture's edge)
QUALITY = 88
SEED = 0x50ad    # the pictures' own

# the colours, as the screen's 0..255 (sRGB)
EARTH = [(134, 113, 82), (168, 146, 108), (192, 172, 134)]               # packed earth: its dark, its middle, its dusty light
GRAVEL = [(172, 165, 152), (140, 133, 123), (192, 181, 160), (150, 134, 108), (116, 109, 100), (204, 196, 180)]
STONE = [(152, 146, 137), (134, 129, 121), (165, 157, 144), (145, 132, 114), (125, 123, 121), (173, 163, 146), (114, 108, 99), (157, 147, 130)]
JOINT = (74, 64, 50)     # the earth between the setts
SAND = (128, 112, 86)    # and the sand in it
MOSS = (82, 92, 50)      # and a little moss
LIGHT = np.array([-0.45, -0.55, 0.7])   # the light, from the picture's top left and above (x right, y down, z up)
LIGHT = LIGHT / np.linalg.norm(LIGHT)


def noise(rng, n, lo, hi, beta=1.0):
    """Noise on a ring, n px a side, of the wavelengths lo..hi px (beta: how much more of the long than of the short), mean 0, deviation 1."""
    w = np.fft.fft2(rng.standard_normal((n, n)))
    fy, fx = np.fft.fftfreq(n)[:, None], np.fft.fftfreq(n)[None, :]
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1e-9
    band = (1 - np.exp(-((f * hi) ** 4))) * np.exp(-((f * lo) ** 4))   # (steep at both ends: nothing finer than lo is left)
    out = np.real(np.fft.ifft2(w * band * f ** (-beta / 2)))
    out -= out.mean()
    return out / (out.std() or 1)


def mix(a, b, t):
    return a + (b - a) * t[..., None] if np.ndim(t) else a + (b - a) * t


def slope_light(h, k):
    """The light on a height h (px of height a px), k times as steep: lambert of its slope's normal, 1 on the level."""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * k
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * k
    nz = 1 / np.sqrt(1 + gx * gx + gy * gy)
    return (-gx * LIGHT[0] - gy * LIGHT[1] + LIGHT[2]) * nz / LIGHT[2]


def stamp(n, cx, cy, half):
    """The pixels of a square round (cx, cy), `half` px each way, on the ring: their rows, their columns, and the
    place of each relative to (cx, cy)."""
    ix, iy = int(np.floor(cx)), int(np.floor(cy))
    xs = np.arange(ix - half, ix + half + 2)
    ys = np.arange(iy - half, iy + half + 2)
    dx, dy = np.meshgrid(xs - cx, ys - cy)
    return np.ix_(ys % n, xs % n), dx, dy


def dirt(rng):
    n = SIZE
    # the earth: broad soft blotches (most of them are the shader's, along the road), a middle mottle, a fine grain
    broad, mid, fine = noise(rng, n, 60, 260, 1.4), noise(rng, n, 8, 40, 0.8), noise(rng, n, 1.5, 5, 0.3)
    t = np.clip(0.5 + broad * 0.16 + mid * 0.2, 0, 1)
    e = np.array(EARTH, float)
    col = np.where(t[..., None] < 0.5, mix(e[0], e[1], np.clip(t * 2, 0, 1)), mix(e[1], e[2], np.clip(t * 2 - 1, 0, 1)))
    col *= (1 + fine * 0.06)[..., None]
    # its own small relief: the grit (lit as the stones are, but faint: packed earth is smooth)
    height = mid * 0.3 + fine * 0.22
    # the gravel: many small stones, fewer pebbles, a few stones; each sits in the earth (a soft shadow round it), its top lit
    for count, r0, r1, sink in ((2600, 1.1, 2.4, 0.6), (700, 2.2, 4.2, 0.4), (90, 4.2, 7.5, 0.25)):
        for _ in range(count):
            cx, cy, r = rng.uniform(0, n), rng.uniform(0, n), rng.uniform(r0, r1)
            ang, flat = rng.uniform(0, np.pi), rng.uniform(0.55, 1.0)
            (rows, cols), dx, dy = stamp(n, cx, cy, int(r * 1.8) + 2)
            c, s = np.cos(ang), np.sin(ang)
            u, v = (dx * c + dy * s) / r, (-dx * s + dy * c) / (r * flat)
            # (an angular stone: its edge pushed in and out by its own few lobes)
            a = np.arctan2(v, u)
            lobes = 1 + 0.16 * np.cos(3 * a + rng.uniform(0, 6.3)) + 0.1 * np.cos(5 * a + rng.uniform(0, 6.3))
            d = np.sqrt(u * u + v * v) / lobes
            inside = np.clip((1.0 - d) * 4, 0, 1)
            dome = np.sqrt(np.clip(1 - d * d, 0, 1)) * r * 0.7
            ring = np.clip(1 - np.abs(d - 1.2) / 0.5, 0, 1) * (1 - inside)
            g = np.array(GRAVEL[rng.integers(len(GRAVEL))], float) * rng.uniform(0.85, 1.12)
            show = inside * (1 - sink * rng.uniform(0, 1))
            col[rows, cols] = mix(col[rows, cols], g, show) * (1 - 0.22 * ring)[..., None]
            height[rows, cols] = np.maximum(height[rows, cols], dome * show)
    lit = np.clip(slope_light(height, 0.8), 0.45, 1.45)
    col *= (0.2 + 0.8 * lit)[..., None]
    # a few bits of straw from the hay carts: thin pale streaks
    for _ in range(22):
        cx, cy, ln, ang = rng.uniform(0, n), rng.uniform(0, n), rng.uniform(6, 15), rng.uniform(0, np.pi)
        (rows, cols), dx, dy = stamp(n, cx, cy, int(ln) + 2)
        c, s = np.cos(ang), np.sin(ang)
        along, across = dx * c + dy * s, -dx * s + dy * c
        k = np.clip(1 - np.abs(across) / 0.8, 0, 1) * (np.abs(along) < ln)
        col[rows, cols] = mix(col[rows, cols], np.array((196, 172, 110), float), k * 0.6)
    return even(col)


def setts(rng):
    n = SIZE
    # the rows: heights that add up to the picture's side; in each row, stones of uneven length that go round it
    rows_h = rng.uniform(30, 42, 15)
    rows_h = np.round(rows_h / rows_h.sum() * n).astype(int)
    rows_h[-1] += n - rows_h.sum()
    height = np.zeros((n, n))
    inside = np.zeros((n, n))
    col = np.zeros((n, n, 3))
    wob = noise(rng, n, 10, 30, 0.5)    # (a stone's edge wanders)
    speck = noise(rng, n, 1, 2.5, 0)
    blot = noise(rng, n, 4, 16, 0.6)    # (its face: lighter and darker spots)
    y0 = 0
    for hgt in rows_h:
        lens, total = [], 0
        while total < n - 44:
            ln = int(rng.uniform(0.95, 1.55) * hgt)
            lens.append(ln)
            total += ln
        lens[-1] += n - total                                     # (the row goes round the picture exactly)
        x0 = rng.uniform(0, n)
        for ln in lens:
            cx, cy = x0 + ln / 2 + rng.uniform(-1.5, 1.5), y0 + hgt / 2 + rng.uniform(-2, 2)
            hw, hh = ln / 2 - rng.uniform(2.0, 4.0), hgt / 2 - rng.uniform(2.0, 4.5)
            rr = min(hw, hh) * rng.uniform(0.5, 0.85)                # (its corners: well rounded)
            tilt = rng.uniform(-0.09, 0.09)
            (ry, rx), dx, dy = stamp(n, cx, cy, int(max(hw, hh)) + 4)
            c, s = np.cos(tilt), np.sin(tilt)
            u, v = dx * c + dy * s, -dx * s + dy * c
            qx, qy = np.abs(u) - (hw - rr), np.abs(v) - (hh - rr)
            sd = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2) + np.minimum(np.maximum(qx, qy), 0) - rr
            # (worn round, not cut straight: its outline bulges by a few lobes of its own, and wanders a little)
            a = np.arctan2(v / hh, u / hw)
            sd += min(hw, hh) * (0.07 * np.cos(2 * a + rng.uniform(0, 6.3)) + 0.05 * np.cos(3 * a + rng.uniform(0, 6.3))) + wob[ry, rx] * 0.5
            k = np.clip(-sd / 1.0 + 0.5, 0, 1)
            # its height: up from its edge over `soft` px into a dome, worn flatter on top; each sits a little higher or lower
            soft = min(hw, hh) * 0.8
            dome = np.clip(-sd / soft, 0, 1)
            hgt_px = (1 - (1 - dome) ** 2.2) * soft * 0.75 + rng.uniform(-1.0, 1.0)
            base = np.array(STONE[rng.integers(len(STONE))], float) * rng.uniform(0.8, 1.16)
            take = k > inside[ry, rx]
            face = base * (1 + blot[ry, rx] * 0.07)[..., None]
            col[ry, rx] = np.where(take[..., None], face, col[ry, rx])
            height[ry, rx] = np.where(take, hgt_px, height[ry, rx])
            inside[ry, rx] = np.maximum(inside[ry, rx], k)
            x0 += ln
        y0 += hgt
    # the joints: earth, sand, a little moss; and the stones' own speckle, their tops worn lighter
    ground = mix(np.array(JOINT, float), np.array(SAND, float), np.clip(0.5 + noise(rng, n, 3, 20) * 0.4, 0, 1))
    moss = np.clip((noise(rng, n, 2, 12) - 0.8) * 1.5, 0, 1)
    ground = mix(ground, np.array(MOSS, float), moss)
    col = col * (1 + speck * 0.07)[..., None]
    col = mix(ground, col, inside)
    height = height * inside - (1 - inside) * 1.5
    lit = np.clip(slope_light(height, 0.55), 0.3, 1.5)
    top = np.clip(height / (height.max() or 1), 0, 1)
    col *= (0.15 + 0.85 * lit)[..., None] * (0.86 + 0.24 * top)[..., None]
    return even(col)


def even(col):
    """The picture's broad light and shade taken out (a picture laid again and again shows each blotch as a pattern), its mean kept."""
    n = col.shape[0]
    f = np.fft.fftfreq(n)
    low = np.exp(-((f[:, None] ** 2 + f[None, :] ** 2) * (n / 48) ** 2) * 4)
    out = col.copy()
    for k in range(3):
        c = col[..., k]
        broad = np.real(np.fft.ifft2(np.fft.fft2(c) * low))
        out[..., k] = c - (broad - c.mean()) * 0.8
    return np.clip(out, 0, 255).astype(np.uint8)


def main():
    os.makedirs(OUT, exist_ok=True)
    rng = np.random.default_rng(SEED)
    made = {'road-dirt': dirt(rng), 'road-setts': setts(rng)}
    for name, px in made.items():
        Image.fromarray(px).save(os.path.join(OUT, name + '.jpg'), quality=QUALITY, optimize=True)
        m = px.reshape(-1, 3).mean(0)
        print(f'{name}.jpg: {SIZE} px, mean colour #{int(m[0]):02x}{int(m[1]):02x}{int(m[2]):02x}')
    if SHEET:
        tiles = [np.tile(px, (2, 2, 1)) for px in made.values()]
        sheet = np.concatenate(tiles, 1)
        Image.fromarray(sheet).save(SHEET, quality=90)
        print('sheet:', SHEET)


main()
