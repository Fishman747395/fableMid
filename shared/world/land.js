// Part of the world builder (shared/world.js): the lands, the height of the ground, the mountain, the rivers and the road beds carved into it.
// Each step reads what the steps before it made from the context C and adds what the steps after it need.
import { MOUNTAIN, OUTER } from '../config.js';
import { makeMountain } from '../mountain.js';
import { makeNoise, smooth } from '../noise.js';
import { DEG, hyp } from './util.js';

// ================= lands and height =================
export function lands(C) {
  const { W, fieldsR, inner, seed } = C;
  const n1 = makeNoise(seed * 7 + 1), n2 = makeNoise(seed * 7 + 2), n3 = makeNoise(seed * 7 + 3);
  const nA = makeNoise(seed * 7 + 4), nB = makeNoise(seed * 7 + 5);
  // the lands: the fields within fieldsR of the centre, then sectors by the (warped) compass angle:
  // forest north, steppe east, swamp west, hills south, with soft borders; the mountain land over them in the far south
  const MT = makeMountain(seed, MOUNTAIN);
  W.mountain = { ...MOUNTAIN, cone: MT.cone, polar: MT.polar, top: MT.HT };
  let wf = 0, wForest = 0, wSide = 0, wHills = 0, east = false, wMt = 0;
  // The new lands past ±inner: wo — how much of a new land is here (0 everywhere in the old world), and which one:
  // oT taiga (north), oS the coast (south), oSide the canyons (east) or the desert (west)
  const nO = makeNoise(seed * 7 + 11), OB = OUTER.blend;
  let wo = 0, oT = 0, oS = 0, oSide = 0;
  const lands = (x, z) => {
    wMt = MT.land(x, z);
    const r = hyp(x, z) + 140 * nB(x / 500, z / 500);
    let t = Math.atan2(x, -z) * DEG + 22 * nA(x / 700, z / 700);
    t = ((((t + 180) % 360) + 360) % 360) - 180;
    const a = Math.abs(t);
    east = t >= 0;
    wf = 1 - smooth(fieldsR - 150, fieldsR + 150, r);
    wForest = 1 - smooth(38, 62, a);
    wHills = smooth(118, 142, a);
    wSide = 1 - wForest - wHills;
    const d = Math.max(Math.abs(x), Math.abs(z));
    if (d <= inner) wo = 0;
    else {
      // the border wanders: the new land is full 280–1100 m past the old edge
      wo = smooth(inner, inner + OB, inner + (d - inner) * Math.max(0.12, 1 + 1.3 * nO(x / 650, z / 650) + 0.9 * nO(x / 1900 + 7.7, z / 1900 - 3.1)));
      oT = 1 - smooth(36, 54, a);
      oS = smooth(126, 144, a);
      oSide = 1 - oT - oS;
    }
  };
  // the shore: where the land ends in the south (z), wandering a little; straight along the port's docks
  const nC = makeNoise(seed * 7 + 12), CO = OUTER.coast;
  const BAY = OUTER.bay;
  W.coastZ = x => {
    const z = CO.z + CO.wander * nC(x / 900, 0.5) + 60 * nC(x / 260, 3.5);
    const k = smooth(CO.port.half, CO.port.half + 260, Math.abs(x - CO.port.x));
    const u = (x - BAY.x) / BAY.w; // the bay east of the port
    return CO.port.z + (z - CO.port.z) * k - BAY.d * Math.exp(-u * u);
  };
  W.atPort = x => Math.abs(x - CO.port.x) < CO.port.half;
  // how far out one may go into the water: up to the knees on a beach; at the docks — the edge of the quay
  W.seaLimit = x => W.coastZ(x) + (W.atPort(x) ? 1.5 : 38);
  W.seaAt = (x, z) => z > W.coastZ(x) + 20; // the water (the land's own height is under the sea level there)
  W.biomeW = (x, z) => {
    lands(x, z);
    const o = (1 - wf) * (1 - wMt);
    const w = { fields: wf * (1 - wMt), forest: o * wForest, steppe: east ? o * wSide : 0, swamp: east ? 0 : o * wSide, hills: o * wHills, mountains: wMt };
    if (wo > 0) {
      const k = 1 - wo, m = wo * (1 - wMt);
      for (const l in w) if (l !== 'mountains') w[l] *= k;
      w.taiga = m * oT;
      w.coast = m * oS;
      w.canyon = east ? m * oSide : 0;
      w.desert = east ? 0 : m * oSide;
    }
    return w;
  };
  W.biomeAt = (x, z) => {
    lands(x, z);
    if (wo > 0 && W.seaAt(x, z)) return 'sea';
    if (wMt >= 0.5) return 'mountains';
    if (wo >= 0.5) return oT >= oSide && oT >= oS ? 'taiga' : oS >= oSide ? 'coast' : east ? 'canyon' : 'desert';
    if (wf >= 0.5) return 'fields';
    if (wForest >= wSide && wForest >= wHills) return 'forest';
    if (wHills >= wSide) return 'hills';
    return east ? 'steppe' : 'swamp';
  };
  // the hills; under the mountain they fade (to 15%), so the mountain stands on nearly flat ground
  const hills = (x, z) => {
    lands(x, z);
    const amp = wf * 0.7 + (1 - wf) * (wForest * 1.15 + wSide * (east ? 0.95 : 0.35) + wHills * 1.3);
    let h = (24 * n1(x / 1000, z / 1000) + 8 * n2(x / 330 + 17.3, z / 330 - 4.1) + 2 * n3(x / 110 + 5.7, z / 110 + 9.2)) * amp;
    if (wo > 0) h = h * (1 - wo) + outerH(x, z) * wo;
    return h * (1 - 0.85 * (1 - smooth(0.75, 1.1, MT.polar(x, z).u)));
  };
  // the new lands' own ground (the weights of lands() are set): the taiga's big rolling hills, the canyons' red tablelands cut by
  // gorges, the desert's dunes, the coast low and coming down to the beach; past the shore the sea floor
  const nD = makeNoise(seed * 7 + 13), nE = makeNoise(seed * 7 + 14);
  const outerH = (x, z) => {
    let h = 0;
    if (oT > 0) h += oT * (30 * n1(x / 900 + 3.1, z / 900 - 2.2) + 11 * n2(x / 280 - 8.4, z / 280 + 1.9) + 3 * n3(x / 90, z / 90) + 6);
    if (oSide > 0) {
      if (east) {
        // the tablelands: a gorge where the noise passes 0, terraces up the sides
        const q = Math.abs(nD(x / 700, z / 700)), lift = smooth(0.06, 0.32, q), terr = Math.round(lift * 3) / 3;
        h += oSide * (6 + 34 * (lift * 0.6 + terr * 0.4) + 3 * n3(x / 70 + 2, z / 70));
      } else h += oSide * (5 + 10 * n1(x / 800 - 5.5, z / 800 + 7.7) + 4 * Math.abs(nE(x / 140, z / 100)) + 1.5 * n3(x / 45, z / 45));
    }
    if (oS > 0) {
      // the coast: low, and down to the beach and the sea floor
      const s = z - W.coastZ(x);
      let c = 4 + 9 * n1(x / 700 + 1.3, z / 700 + 4.4) * (1 - smooth(-700, -250, s));
      c += (1.2 - c) * smooth(-300, -30, s);
      if (s > 0) c = W.atPort(x) ? -7 : Math.max(OUTER.depth, 1.2 - s * 0.06);
      h += oS * c;
    }
    return h;
  };
  const base = (x, z) => hills(x, z) + MT.rock(x, z);
  // features that shape the ground: mounds (kurgans) add a bump; flats level the ground to f.h within f.r,
  // blending back over f.b metres. Kept in a coarse grid so heightAt only looks at the few near ones.
  const FC = 500, feats = new Map();
  const addFeat = f => {
    const rad = f.rad || (f.kind === 'mound' ? f.r : f.kind === 'mesa' ? f.reach : Math.max(f.r + f.b, f.clear || 0));
    for (let ix = Math.floor((f.x - rad) / FC); ix <= Math.floor((f.x + rad) / FC); ix++)
      for (let iz = Math.floor((f.z - rad) / FC); iz <= Math.floor((f.z + rad) / FC); iz++) {
        const k = ix * 1000 + iz;
        let l = feats.get(k);
        if (!l) feats.set(k, (l = []));
        l.push(f);
        if (f.kind === 'mound') l.sort((a, b) => (a.kind === 'mound' ? 0 : 1) - (b.kind === 'mound' ? 0 : 1));
      }
    return f;
  };
  const featsAt = (x, z) => feats.get(Math.floor(x / FC) * 1000 + Math.floor(z / FC)) || [];
  // roads carved into a slope (the serpentine): a flat shelf at the road's own height, the slope cut away above it and filled
  // below it over CB metres. Its segments are kept in a fine grid.
  const KC = 32, carves = new Map(), CB = 12;
  C.carveRoad = null; // the road being carved into the ground right now (shared/world/roads.js sets it)
  const carveAt = (x, z) => {
    const rd = C.carveRoad;
    if (!rd) return null;
    let best = null;
    const ix0 = Math.floor(x / KC), iz0 = Math.floor(z / KC);
    for (let ix = ix0 - 1; ix <= ix0 + 1; ix++)
      for (let iz = iz0 - 1; iz <= iz0 + 1; iz++) {
        const l = carves.get(ix * 10000 + iz);
        if (!l) continue;
        for (const i of l) {
          const a = rd.pts[i], b = rd.pts[i + 1], sx = b[0] - a[0], sz = b[1] - a[1], ll = sx * sx + sz * sz || 1;
          const t = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / ll));
          const d = hyp(x - a[0] - sx * t, z - a[1] - sz * t);
          if (!best || d < best.d) best = { d, h: rd.hs[i] + (rd.hs[i + 1] - rd.hs[i]) * t };
        }
      }
    return best;
  };
  // the new highways (OUTER_ROADS) lie on an even bed too out in the new lands (cut into the hills, banked over the gorges);
  // in the old world they lie on the ground as the old roads do
  const ocarves = new Map(), OCB = 26;
  const DKC = 32, deckGrid = new Map(); // the decks of the bridges (W.deckAt)
  const ocarveAt = (x, z) => {
    let best = null;
    const ix0 = Math.floor(x / KC), iz0 = Math.floor(z / KC);
    for (let ix = ix0 - 1; ix <= ix0 + 1; ix++)
      for (let iz = iz0 - 1; iz <= iz0 + 1; iz++) {
        const l = ocarves.get(ix * 10000 + iz);
        if (!l) continue;
        for (const e of l) {
          const rd = W.roads[(e / 100000) | 0], i = e % 100000;
          const a = rd.pts[i], b = rd.pts[i + 1], sx = b[0] - a[0], sz = b[1] - a[1], ll = sx * sx + sz * sz || 1;
          const t = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / ll));
          const d = hyp(x - a[0] - sx * t, z - a[1] - sz * t) - rd.w / 2;
          if (!best || d < best.d) best = { d, h: rd.hs[i] + (rd.hs[i + 1] - rd.hs[i]) * t, k: rd.ck[i] + (rd.ck[i + 1] - rd.ck[i]) * t };
        }
      }
    return best;
  };
  W.heightAt = (x, z) => {
    let h = base(x, z);
    const cv = carveAt(x, z);
    if (cv) {
      const half = C.carveRoad.w / 2 + 4.5;
      if (cv.d < half + CB) h = cv.h + (h - cv.h) * smooth(half, half + CB, cv.d);
    }
    for (const f of featsAt(x, z)) {
      if (f.kind === 'mesa') {
        // a high ground: a flat top, a wall of rock all round, a path up on one side
        const dx = x - f.x, dz = z - f.z, d = hyp(dx, dz);
        if (d > f.reach) continue;
        const a = Math.atan2(dz, dx), rr = f.r * (1 + 0.12 * Math.sin(5 * a + f.p1) + 0.06 * Math.sin(11 * a + f.p2));
        let m = f.top + 0.3 * Math.sin(x * 0.31 + z * 0.17) - (f.top - h) * smooth(rr, rr + f.cw, d);
        const ca = Math.cos(f.ra), sa = Math.sin(f.ra), along = dx * ca + dz * sa, across = -dx * sa + dz * ca;
        if (along > 0 && Math.abs(across) < f.rw / 2) m = Math.max(m, f.top - (f.top - h) * Math.max(0, Math.min(1, (along - f.r0) / f.rl)));
        if (m > h) h = m;
        continue;
      }
      if (f.kind === 'mound') {
        const d = hyp(x - f.x, z - f.z);
        if (d < f.r) h += f.a * (0.5 + 0.5 * Math.cos((Math.PI * d) / f.r));
      } else if (f.kind === 'stadium') {
        // the MID lane: its own profile inside, fading out over a few metres outside the fence, then back to the hills
        const d = Math.max(Math.abs(x - f.x) - f.hw, Math.abs(z - f.z) - f.hd, 0);
        if (d < f.b) {
          const u = Math.max(0, Math.min(f.L, x - f.x0)), t = f.h + f.prof(u) * (1 - smooth(0, 8, d));
          h = t + (h - t) * smooth(0, f.b, d);
        }
      } else {
        const d = f.dist ? f.dist(x, z) : f.rect ? Math.max(Math.abs(x - f.x) - f.hx, Math.abs(z - f.z) - f.hz, 0) : f.square ? Math.max(Math.abs(x - f.x), Math.abs(z - f.z)) : hyp(x - f.x, z - f.z);
        if (d < f.r + f.b) h = f.h + (h - f.h) * smooth(f.r, f.r + f.b, d);
      }
    }
    // the new roads' beds (after the levelled grounds: a road keeps its grade into a village's square)
    if (ocarves.size) {
      const oc = ocarveAt(x, z);
      if (oc && oc.d < 4 + OCB && oc.k > 0) h += (oc.h - h) * oc.k * (1 - smooth(4, 4 + OCB, oc.d));
    }
    // the rivers cut their beds last: the water, its banks
    if (rivGrid.size) {
      const rv = riverAt(x, z, 40);
      if (rv) {
        const half = rv.r.w / 2, t = rv.d < half ? rv.wl - 1.5 + 1.2 * (rv.d / half) * (rv.d / half) : rv.wl - 0.3 + (rv.d - half) * 0.55;
        if (t < h) h = t;
      }
    }
    return h;
  };
  // ---- the rivers: their segments in a grid; the nearest one within R: {d, wl (the water level there), r} ----
  const RVC = 64, rivGrid = new Map();
  const riverAt = (x, z, R) => {
    let best = null;
    const ix0 = Math.floor(x / RVC), iz0 = Math.floor(z / RVC);
    for (let ix = ix0 - 1; ix <= ix0 + 1; ix++)
      for (let iz = iz0 - 1; iz <= iz0 + 1; iz++) {
        const l = rivGrid.get(ix * 1000 + iz);
        if (!l) continue;
        for (const e of l) {
          const r = W.rivers[(e / 100000) | 0], i = e % 100000;
          const a = r.pts[i], b = r.pts[i + 1], sx = b[0] - a[0], sz = b[1] - a[1], ll = sx * sx + sz * sz || 1;
          const t = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / ll));
          const d = hyp(x - a[0] - sx * t, z - a[1] - sz * t);
          if (d < R + r.w / 2 && (!best || d < best.d)) best = { d, wl: r.wl[i] + (r.wl[i + 1] - r.wl[i]) * t, r };
        }
      }
    return best;
  };
  W.riverAt = (x, z, R = 0) => riverAt(x, z, R);
  W.rivers = [];
  Object.assign(C, { MT, east, lands, CO, hills, base, addFeat, featsAt, KC, carves, CB, ocarves, OCB, DKC, deckGrid, RVC, rivGrid, riverAt });
}
