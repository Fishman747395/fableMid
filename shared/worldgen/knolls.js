// The knolls (config/worldgen.js KNOLLS): hills that stand by themselves over the rolling land, so that a road has
// something to wind round and the land hides what lies behind it. Laid once the water is done (as the rolling hills:
// a knoll's foot holds no water, the lakes were found before) and before the cover and the ways: the forest, the
// places and the roads find the land with them. Its own stream of the seed: nothing older shifts.
import { rng, smooth } from '../noise.js';
import { GEN, STREAM, KNOLLS, LAND, LANDS, FOREST, PLACES, MID, WAY_LIST } from '../config/worldgen.js';
import { SETTLEMENTS } from '../config/settlements.js';
import { sin, cos, TAU, hypot } from './det.js';
import { rollFree } from './terrain.js';

const K = KNOLLS, SPOTS = [...PLACES.map(q => q.at), ...SETTLEMENTS.map(q => q.at)];
// the view from the start (FOREST.view): m from its line's middle strip to a point beside it (Infinity: not along it)
const V = FOREST.view, [VX, VZ] = PLACES.find(q => q.key === V.from).at, VL = hypot(MID[0] - VX, MID[1] - VZ), VU = [(MID[0] - VX) / VL, (MID[1] - VZ) / VL];
const offView = (x, z) => {
  const t = (x - VX) * VU[0] + (z - VZ) * VU[1];
  return t < -200 || t > V.len + 200 ? Infinity : Math.abs((x - VX) * VU[1] - (z - VZ) * VU[0]) - (V.w[0] + V.w[1] * Math.max(0, t));
};

// m from a point to the railway's line of the plan
const RAIL = WAY_LIST.filter(w => w.kind === 'rail').map(w => w.pts);
const offRail = (x, z) => {
  let best = Infinity;
  for (const pts of RAIL)
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, hypot(x - ax - dx * t, z - az - dz * t));
    }
  return best;
};

/** W.knolls: [{x, z, h, r, long, turn}] (its top, its height, its foot's reach, how drawn out and which way), raised into W.h. */
export function knolls(W, seed) {
  const { g, h, land, shore } = W, n = g.n, half = GEN.size / 2, luck = rng(seed ^ STREAM.knolls), out = (W.knolls = []);
  const cellOf = (x, z) => Math.max(0, Math.min(n - 1, Math.round((x + g.half) / g.cell))) + Math.max(0, Math.min(n - 1, Math.round((z + g.half) / g.cell))) * n;
  let count = 0;
  for (let gz = -half; gz < half; gz += K.every)
    for (let gx = -half; gx < half; gx += K.every) {
      // (every square draws the same numbers whether a knoll stands in it or not: one kept off shifts no other)
      const x = gx + (0.15 + 0.7 * luck()) * K.every, z = gz + (0.15 + 0.7 * luck()) * K.every, roll = luck(), tall = luck(), long = 1 + (K.long - 1) * luck() * luck(), turn = luck() * TAU;
      const c = cellOf(x, z), L = K.lands[LANDS[land[c]].key];
      if (!L || roll > L[0] || W.lake[c]) continue;
      const big = ++count % K.big === 0, top = (L[1] + (L[2] - L[1]) * tall) * (big ? K.tall : 1), r = top * (L[3] || K.wide);
      let free = Math.min(rollFree(x, z), smooth(K.coast[0], K.coast[1], shore[c] - r));
      for (const [px, pz] of SPOTS) free = Math.min(free, smooth(K.place[0], K.place[1], hypot(x - px, z - pz) - r));
      if (offView(x, z) < K.view + r * long || offRail(x, z) < K.rail + r * long) free = 0;
      if (free < 0.5) continue;
      out.push({ x, z, h: top * free, r, long, turn });
    }
  for (const q of K.set) out.push({ x: q.at[0], z: q.at[1], h: q.h, r: q.r, long: q.long, turn: q.turn }); // (the plan's own: the mine's hillside)
  // each knoll raised: a rounded top, a foot that runs out level (a cosine's bell), drawn out along its own axis
  for (const q of out) {
    const reach = q.r * q.long, cs = cos(q.turn), sn = sin(q.turn);
    for (let iz = Math.max(0, Math.floor((q.z - reach + g.half) / g.cell)); iz <= Math.min(n - 1, Math.ceil((q.z + reach + g.half) / g.cell)); iz++)
      for (let ix = Math.max(0, Math.floor((q.x - reach + g.half) / g.cell)); ix <= Math.min(n - 1, Math.ceil((q.x + reach + g.half) / g.cell)); ix++) {
        const i = ix + iz * n, dx = ix * g.cell - g.half - q.x, dz = iz * g.cell - g.half - q.z, d = hypot((dx * cs + dz * sn) / q.long, dz * cs - dx * sn) / q.r;
        if (d >= 1 || land[i] === LAND.sea || land[i] === LAND.rift || W.lake[i]) continue;
        const up = q.h * (0.5 + 0.5 * cos(d * Math.PI)) * smooth(K.coast[0] / 2, K.coast[0], shore[i]);
        if (up > 0) W.level[i] = h[i] += up; // (dry: the ground is its own water's level)
      }
  }
}
