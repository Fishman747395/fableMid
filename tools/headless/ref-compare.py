# How far a picture of the game is from a reference painting, in numbers (the work on a place's look against its
# reference: tools/headless/out/harbour/). Numbers guide the work; they do not judge it.
#   python3 tools/headless/ref-compare.py <reference> <game shot> [--mirror] [--out <folder>] [--name <label>] [--log <file.md> "<what changed>"]
# Both pictures are brought to 768x512 (the middle 3:2 of each). --mirror flips the reference left to right (a place
# whose sea lies on the other hand than the painting's). It prints
#   (a) a 16x9 grid: each cell's difference of mean lightness (L, game - reference) and of mean colour (dE, CIE Lab)
#   (b) how alike the outlines are, by region (4x3): the correlation of the two blurred edge maps, -1..1
#   (c) how alike the palettes are: the overlap of the two Lab histograms (0..1) and the distance between the two
#       lightness curves (L units)
#   (d) one score, 0..100: 40% colour by place, 35% outlines, 25% palette
# and writes <name>-side.jpg (reference | game) and <name>-heat.jpg (the grid's dE over the game's picture; a cell's
# sign: is the game lighter or darker there), and with --log one line into the log.
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, GX, GY, RX, RY = 768, 512, 16, 9, 4, 3
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'

def fit(path, mirror=False):
    im = Image.open(path).convert('RGB')
    w, h = im.size
    if w * H > h * W:  # (wider than 3:2: its middle)
        nw = round(h * W / H); im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    elif w * H < h * W:
        nh = round(w * H / W); im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    im = im.resize((W, H), Image.LANCZOS)
    return im.transpose(Image.FLIP_LEFT_RIGHT) if mirror else im

def lab(im):
    a = np.asarray(im, dtype=np.float64) / 255
    a = np.where(a > 0.04045, ((a + 0.055) / 1.055) ** 2.4, a / 12.92)
    m = np.array([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.0721750], [0.0193339, 0.1191920, 0.9503041]])
    xyz = a @ m.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)

def cells(a, nx, ny):
    h, w = a.shape[:2]
    return np.array([[a[j * h // ny:(j + 1) * h // ny, i * w // nx:(i + 1) * w // nx].reshape(-1, *a.shape[2:]).mean(0) for i in range(nx)] for j in range(ny)])

def edges(im):
    g = np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(1.5)), dtype=np.float64)
    gx = np.zeros_like(g); gy = np.zeros_like(g)
    gx[:, 1:-1] = g[:, 2:] - g[:, :-2]; gy[1:-1] = g[2:] - g[:-2]
    e = np.hypot(gx, gy)
    e = np.asarray(Image.fromarray(np.clip(e, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4)), dtype=np.float64)  # (an outline a few px off still counts)
    return e

def corr(a, b):
    a = a - a.mean(); b = b - b.mean()
    d = np.sqrt((a * a).sum() * (b * b).sum())
    return float((a * b).sum() / d) if d > 1e-9 else 0.0

def hist(L):
    q = np.stack([np.clip(L[..., 0] / 100 * 8, 0, 7.999), np.clip((L[..., 1] + 60) / 120 * 8, 0, 7.999), np.clip((L[..., 2] + 60) / 120 * 8, 0, 7.999)], -1).astype(int).reshape(-1, 3)
    h = np.bincount(q[:, 0] * 64 + q[:, 1] * 8 + q[:, 2], minlength=512).astype(np.float64)
    return h / h.sum()

def compare(ref, shot):
    A, B = lab(ref), lab(shot)
    ca, cb = cells(A, GX, GY), cells(B, GX, GY)
    dL = cb[..., 0] - ca[..., 0]
    dE = np.sqrt(((cb - ca) ** 2).sum(-1))
    ea, eb = edges(ref), edges(shot)
    ec = np.array([[corr(ea[j * H // RY:(j + 1) * H // RY, i * W // RX:(i + 1) * W // RX], eb[j * H // RY:(j + 1) * H // RY, i * W // RX:(i + 1) * W // RX]) for i in range(RX)] for j in range(RY)])
    ha, hb = hist(A), hist(B)
    overlap = float(np.minimum(ha, hb).sum())
    la, lb = np.sort(A[..., 0].ravel()), np.sort(B[..., 0].ravel())
    lw = float(np.abs(la - lb).mean())  # (the distance between the two lightness curves)
    colour = max(0.0, 1 - dE.mean() / 40)  # (a mean dE of 40: nothing alike)
    outline = max(0.0, float(ec.mean()))
    palette = 0.6 * overlap + 0.4 * max(0.0, 1 - lw / 30)
    score = 100 * (0.40 * colour + 0.35 * outline + 0.25 * palette)
    return dict(dL=dL, dE=dE, ec=ec, overlap=overlap, lw=lw, colour=colour, outline=outline, palette=palette, score=score)

def sheets(ref, shot, r, out, name):
    side = Image.new('RGB', (W * 2 + 6, H), (12, 12, 14)); side.paste(ref, (0, 0)); side.paste(shot, (W + 6, 0)); side.save(f'{out}/{name}-side.jpg', quality=88)
    heat = shot.convert('RGBA'); over = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(over); f = ImageFont.truetype(F, 12)
    for j in range(GY):
        for i in range(GX):
            e, l = r['dE'][j, i], r['dL'][j, i]
            x0, y0, x1, y1 = i * W // GX, j * H // GY, (i + 1) * W // GX, (j + 1) * H // GY
            d.rectangle((x0, y0, x1 - 1, y1 - 1), fill=(255, 40, 40, int(min(170, e * 4.5))) if l >= 0 else (40, 90, 255, int(min(170, e * 4.5))), outline=(0, 0, 0, 90))
            d.text((x0 + 3, y0 + 3), f'{e:.0f}', font=f, fill=(255, 255, 255, 230)); d.text((x0 + 3, y0 + 17), f'{l:+.0f}', font=f, fill=(255, 255, 160, 230))
    Image.alpha_composite(heat, over).convert('RGB').save(f'{out}/{name}-heat.jpg', quality=88)

def main():
    a = sys.argv[1:]
    mirror = '--mirror' in a
    opt = lambda k, d: a[a.index(k) + 1] if k in a else d
    out, name = opt('--out', '.'), opt('--name', 'cmp')
    ref, shot = fit(a[0], mirror), fit(a[1])
    r = compare(ref, shot)
    os.makedirs(out, exist_ok=True)
    sheets(ref, shot, r, out, name)
    print(f'score {r["score"]:.1f}  (colour {r["colour"]:.3f}: mean dE {r["dE"].mean():.1f}, mean |dL| {np.abs(r["dL"]).mean():.1f};  outline {r["outline"]:.3f};  palette {r["palette"]:.3f}: overlap {r["overlap"]:.3f}, lightness curve {r["lw"]:.1f})' + ('  [reference mirrored]' if mirror else ''))
    print('dE by cell (16x9), rows top to bottom:')
    for j in range(GY): print(' '.join(f'{v:3.0f}' for v in r['dE'][j]))
    print('dL by cell (game - reference):')
    for j in range(GY): print(' '.join(f'{v:+3.0f}' for v in r['dL'][j]))
    print('outline by region (4x3):')
    for j in range(RY): print(' '.join(f'{v:+.2f}' for v in r['ec'][j]))
    worst = sorted(((r['dE'][j, i], i, j) for j in range(GY) for i in range(GX)), reverse=True)[:3]
    wt = ', '.join(f'col {i + 1} row {j + 1} (dE {e:.0f}, dL {r["dL"][j, i]:+.0f})' for e, i, j in worst)
    wr = min(((r['ec'][j, i], i, j) for j in range(RY) for i in range(RX)))
    print('worst cells:', wt, '| worst outline region: col', wr[1] + 1, 'row', wr[2] + 1, f'({wr[0]:+.2f})')
    if '--log' in a:
        i = a.index('--log')
        with open(a[i + 1], 'a') as fh:
            fh.write(f'| {name} | {a[i + 2]} | {r["score"]:.1f} | {r["dE"].mean():.1f} | {r["outline"]:.3f} | {r["palette"]:.3f} | {wt}; outline col {wr[1] + 1} row {wr[2] + 1} ({wr[0]:+.2f}) |\n')

if __name__ == '__main__':
    main()
