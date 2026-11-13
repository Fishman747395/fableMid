export const MESH_STEP = 4;
// How the outer cities grow: E cells each way at most, an ellipse (centre cx/cz, half-axes ax/az) of the new quarters
export const OUTER_GROW = {
  port: { E: 11, cx: -900, cz: 4760, ax: 860, az: 560 },
  vegas: { E: 13, cx: -5500, cz: -200, ax: 1020, az: 1060, specials: [{ kind: 'mall', i0: 6, i1: 7, j0: 2, j1: 2 }] },
};
export const portDistrict = c => (x, z, i, j, R) => {
  const r = Math.hypot(x - c.x, (z - c.z) * 1.3);
  if (R() < 0.05) return 'park';
  if (z > c.z - 40 && Math.abs(x - c.x) > 300) return R() < 0.7 ? 'industrial' : 'parking';
  if (r < 420) return R() < 0.15 ? 'resid' : 'midtown';
  if (r < 650) return R() < 0.5 ? 'resid' : 'suburb';
  return R() < 0.04 ? 'gas' : 'suburb';
};
export const vegasDistrict = c => (x, z, i, j, R) => {
  const strip = Math.abs(x - c.x) < 240, r = Math.hypot(x - c.x, z - c.z);
  if (R() < 0.04) return 'park';
  if (strip && r < 700) return R() < 0.2 ? 'parking' : 'midtown';
  if (x < c.x - 650) return R() < 0.6 ? 'industrial' : 'ghetto';
  if (r < 520) return R() < 0.3 ? 'resid' : R() < 0.15 ? 'parking' : 'suburb';
  return R() < 0.025 ? 'gas' : R() < 0.12 ? 'ghetto' : 'suburb';
};
export const CORE_PAL = [0xb5651d, 0x8c8c8c, 0xd9c7a3, 0x7a8fa6, 0xa34a3a, 0xc9b27c, 0x6b7b6e, 0xe0dcd2]; // the terrain mesh grid (client/terrain.js): groundAt interpolates the same way

export const hyp = Math.hypot;
export const DEG = 180 / Math.PI;

// Catmull-Rom through the control points, about one sample every `step` metres
export function spline(pts, closed, step) {
  const n = pts.length, out = [];
  const P = i => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const k = Math.max(1, Math.ceil(hyp(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(closed ? out[0].slice() : pts[n - 1].slice());
  return out;
}
