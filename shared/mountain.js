// Лысая гора: the big mountain of the far south (like Mount Chiliad in San Andreas). Pure functions, no DOM.
//   cone(x,z)      the smooth body of the mountain: a slightly oval cone, flat at the summit (the boss arena)
//   rock(x,z)      what the mountain really adds to the ground: the cone + ridges + rough rock, cut into ledges and cliffs
//                  (wide gentle ledges, then a 20 m wall of rock, like strata); no ledges at the very top and at the foot
//   road(under)    the serpentine: from the foot round and round up to the summit at a steady grade, its points and heights
//   land(x,z)      0..1: how much a point belongs to the mountain land
// world.js adds the ground under it (the hills, faded out under the mountain) and carves the road into the slope.
import { makeNoise, smooth } from './noise.js';

export function makeMountain(seed, M) {
  const nR = makeNoise(seed * 13 + 1), nT = makeNoise(seed * 13 + 2), nF = makeNoise(seed * 13 + 3), nP = makeNoise(seed * 13 + 4), nW = makeNoise(seed * 13 + 5);
  const P = Math.PI;
  // a little oval and lopsided, not a perfect cone
  const elong = a => 1 + 0.14 * Math.sin(2 * a + 0.6) + 0.07 * Math.sin(3 * a + 2.0);
  const polar = (x, z) => {
    const dx = x - M.x, dz = z - M.z, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
    return { d, a, u: (d * elong(a)) / M.R };
  };
  const ut = M.top / M.R, HT = M.H * Math.pow(1 - ut, 1.6);
  const coneU = u => (u <= ut ? HT : u >= 1 ? 0 : M.H * Math.pow(1 - u, 1.6));
  const cone = (x, z) => coneU(polar(x, z).u);
  const T = M.terr;
  // ledges: the height range of a step is S; its first (1 - c) is a gentle ledge rising q of S, the rest is the wall
  const terrace = (h, ph) => {
    const t = h / T.S + ph, k = Math.floor(t), f = t - k;
    const F = f < 1 - T.c ? (T.q * f) / (1 - T.c) : T.q + ((1 - T.q) * (f - (1 - T.c))) / T.c;
    return (k + F - ph) * T.S;
  };
  const rock = (x, z) => {
    const { d, a, u } = polar(x, z);
    if (u >= 1) return 0;
    if (u <= ut) return HT + 0.25 * nF(x / 9, z / 9); // the summit: flat, a little rough
    const w = Math.sin(P * u); // ridges, shoulders and rough rock: none at the top and at the foot
    const aw = a + 0.35 * nW(x / 400, z / 400); // the ridges wander
    let h = coneU(u) + 24 * w * Math.sin(7 * aw + 1.4 * Math.sin(2 * aw + 1) + d / 140) + w * (24 * nP(x / 300, z / 300) + 8 * nR(x / 110, z / 110) + 1.6 * nF(x / 30, z / 30));
    // the ledges and walls: in patches (somewhere a smooth slope, somewhere one wall over another), tilted like strata,
    // none at the top and the foot
    const ts = smooth(ut + 0.025, ut + 0.12, u) * (1 - smooth(0.78, 0.95, u)) * smooth(-0.15, 0.35, nT(x / 240 + 7.7, z / 240 - 3.1));
    if (ts > 0) h += (terrace(h, 0.55 * Math.sin(2 * a + 1) + 0.5 * nT(x / 300, z / 300)) - h) * ts;
    return Math.max(0, h);
  };
  const land = (x, z) => {
    const { u } = polar(x, z);
    return 1 - smooth(M.land / M.R - 0.12, M.land / M.R + 0.12, u);
  };

  // the serpentine: from the foot (u0, on the side that looks at `start`) it climbs at the grade g: it follows the slope
  // across (a contour) turned up just enough; where the ground is gentler than g it goes straight up.
  // under(x,z): the ground the mountain stands on (the road must lie on the real smooth surface, not on the cone alone)
  const road = under => {
    const S = (x, z) => cone(x, z) + under(x, z);
    const a0 = Math.atan2(M.start[1] - M.z, M.start[0] - M.x);
    const d0 = (M.u0 * M.R) / elong(a0);
    let x = M.x + Math.cos(a0) * d0, z = M.z + Math.sin(a0) * d0;
    const pts = [[x, z]], hs = [S(x, z)], ds = 2, e = 2, g = M.grade, dir = M.dir || 1;
    let walked = 0;
    for (let n = 0; n < 20000; n++) {
      if (polar(x, z).u <= ut + 0.0004) break;
      const gx = (S(x + e, z) - S(x - e, z)) / (2 * e), gz = (S(x, z + e) - S(x, z - e)) / (2 * e), gl = Math.hypot(gx, gz) || 1e-6;
      const ux = gx / gl, uz = gz / gl, sa = Math.min(1, g / gl), ca = Math.sqrt(1 - sa * sa);
      x += (-uz * dir * ca + ux * sa) * ds;
      z += (ux * dir * ca + uz * sa) * ds;
      walked += ds;
      if (walked >= 8) {
        walked = 0;
        pts.push([x, z]);
        hs.push(S(x, z));
      }
    }
    // onto the summit, straight to near its middle, flat
    if (walked > 2) {
      pts.push([x, z]);
      hs.push(S(x, z));
    }
    const d1 = Math.hypot(x - M.x, z - M.z), ex = (M.x - x) / d1, ez = (M.z - z) / d1;
    for (let s = 8; s < d1 - 14; s += 8) {
      pts.push([x + ex * s, z + ez * s]);
      hs.push(HT + under(x + ex * s, z + ez * s));
    }
    return { pts, hs };
  };
  return { cone, rock, land, road, polar, HT, ut, elong };
}
