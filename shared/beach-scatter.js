// Where the dress of the beach where the game begins lies (numbers: config/beach.js; drawn by client/beach-dress.js):
// dune grass on the dry sand, shells and seaweed along the wrack line, stones and driftwood by the water, her car's tyre
// tracks from where it waits to the road, a signpost where they meet it. Read from the map alone and the same every time
// (a hash of the cell, no luck): the picture's, not the Sim's (none of it is a wall; nothing of the game stands there).
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { BEACH as B } from './config/beach.js';
import { stonesOf } from './waystones.js';

// a number in [0, 1) for a cell and a salt
const hash = (i, j, k) => {
  let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// a slow smooth noise of `size` m (clumps of grass)
const noise = (x, z, size, k) => {
  const u = x / size, v = z / size, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, s = t => t * t * (3 - 2 * t);
  const a = hash(i, j, k), b = hash(i + 1, j, k), c = hash(i, j + 1, k), d = hash(i + 1, j + 1, k);
  return a + (b - a) * s(fu) + (c - a) * s(fv) + (a - b - c + d) * s(fu) * s(fv);
};
const lerp = (a, b, t) => a + (b - a) * t;
// a cell of the bits' picture, by how often each lies (BEACH.bits.cells), for a number in [0, 1)
const CELLS = B.bits.cells, ALL = CELLS.reduce((a, b) => a + b, 0);
const pickCell = u => {
  let k = u * ALL;
  for (let i = 0; i < CELLS.length; i++) if ((k -= CELLS[i]) < 0) return i;
  return CELLS.length - 1;
};

/**
 * The beach's dress round where the game begins, or null (a map with no such beach).
 * @param W  the island's map (W.begin, W.beginCar)
 * @returns {{grass: number[][], bits: number[][], rocks: number[][], wood: number[][], track: number[][][], sign: {x:number,z:number,yaw:number,to:{name:string,yaw:number}[]}|null}|null}
 *   grass [x, z, yaw, size, tint]; bits [x, z, yaw, size, cell]; rocks [x, z, yaw, size, seed]; wood [x, z, yaw, len, seed];
 *   track: two ruts, each [[x, z], ...] from the car to the road
 */
export function beachScatter(W) {
  const S = W.begin, car = W.beginCar;
  if (!S || !car || !W.groundAt) return null;
  const K = B.keep, sea = W.sea ?? 0, stones = stonesOf(W).filter(s => Math.hypot(s.x - S.x, s.z - S.z) < B.r + 20);
  const kits = ((W.kits && W.kits.list) || []).filter(k => Math.hypot(k.x - S.x, k.z - S.z) < B.r + 20);
  // ---- the tracks: from the car, along its look, to the nearest road, bending a little (a drive, not a ruler's line)
  // (where the port's paved ground lies, island-harbour.js: her car stands on its road, so no tracks and no signpost; nothing of the beach lies on the paving)
  const paved = W.harbour ? W.harbour.paved : null;
  const way = !paved && W.roadNear ? W.roadNear(car.x, car.z, 250) : null, track = [[], []];
  let sign = null;
  if (way) {
    const dx = way.x - car.x, dz = way.z - car.z, len = Math.hypot(dx, dz), fx = dx / len, fz = dz / len, rx = -fz, rz = fx;
    const end = len - way.road.w / 2;
    for (let t = 0; t <= end; t += B.track.every) {
      const bend = Math.sin((t / end) * Math.PI) * B.track.bend, x = car.x + fx * t + rx * bend, z = car.z + fz * t + rz * bend;
      track[0].push([x - rx * (B.track.apart / 2), z - rz * (B.track.apart / 2)]);
      track[1].push([x + rx * (B.track.apart / 2), z + rz * (B.track.apart / 2)]);
    }
    // the signpost: where the tracks meet the road, to their right; its arms point to Hope and to the harbour's village
    const at = Math.max(0, end - B.sign.back), x = car.x + fx * at + rx * B.sign.side, z = car.z + fz * at + rz * B.sign.side;
    const to = ['hope', 'harbour'].map(k => (W.sites || []).find(s => s.key === k)).filter(Boolean).map(s => ({ name: s.name, yaw: Math.atan2(s.x - x, s.z - z) }));
    sign = { x, z, yaw: Math.atan2(fx, fz), to };
  }
  const onTrack = (x, z) => track.some(r => r.some(([px, pz]) => Math.hypot(px - x, pz - z) < K.track));
  // a place kept clear: where she rises, her car, the fisherman, the waystones, the kits, the roads, the laid ground
  const clear = (x, z, pad = 0) => {
    if (Math.hypot(x - S.x, z - S.z) < K.spawn + pad || Math.hypot(x - car.x, z - car.z) < K.car + pad) return false;
    if (S.fisher && Math.hypot(x - S.fisher.x, z - S.fisher.z) < K.fisher + pad) return false;
    if (stones.some(s => Math.hypot(x - s.x, z - s.z) < K.stone + pad)) return false;
    if (kits.some(k => Math.hypot(x - k.x, z - k.z) < K.kit + pad + (k.kind === 'pier' ? 9 : 1.5))) return false;
    if (W.roadClear && !W.roadClear(x, z, K.road + pad)) return false;
    if (W.dress && W.dress.by && W.dress.by(x, z, K.laid + pad) < K.laid + pad) return false;
    if (W.col && W.col.blocked(x, z)) return false;
    if (paved && paved(x, z, K.laid + pad)) return false;
    if (sign && Math.hypot(x - sign.x, z - sign.z) < 1.5 + pad) return false;
    return !onTrack(x, z);
  };
  const grass = [], bits = [], rocks = [], wood = [];
  const n = Math.ceil(B.r / B.step), G = B.grass, T = B.bits;
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const x = S.x + (i + hash(i, j, 1)) * B.step, z = S.z + (j + hash(i, j, 2)) * B.step;
      if (Math.hypot(x - S.x, z - S.z) > B.r) continue;
      if (W.biomeAt && W.biomeAt(x, z) !== 'coast') continue;
      const h = W.groundAt(x, z) - sea, wet = W.waterAt ? W.waterAt(x, z) : null;
      if (h < T.h0 || (wet !== null && wet !== undefined && wet > h + sea)) continue;
      const roll = hash(i, j, 3), yaw = hash(i, j, 4) * Math.PI * 2;
      if (h >= G.h[0] && h <= G.h[1]) {
        const c = Math.max(0, Math.min(1, (noise(x, z, G.clump, 7) - G.from) / (G.to - G.from)));
        if (roll < Math.max(G.alone, c * G.share)) {
          if (clear(x, z)) grass.push([x, z, yaw, lerp(G.size[0], G.size[1], hash(i, j, 5)), hash(i, j, 6)]);
          continue;
        }
      }
      const share = h >= T.line[0] && h <= T.line[1] ? T.lineShare : T.share;
      if (roll < share) {
        if (clear(x, z)) bits.push([x, z, yaw, lerp(T.size[0], T.size[1], hash(i, j, 5)), pickCell(hash(i, j, 8))]);
        continue;
      }
      const r2 = hash(i, j, 9);
      if (h >= B.rock.h[0] && h <= B.rock.h[1] && r2 < B.rock.share && clear(x, z, 0.6)) {
        const s = lerp(B.rock.size[0], B.rock.size[1], hash(i, j, 10));
        rocks.push([x, z, yaw, s, hash(i, j, 11)]);
        if (hash(i, j, 12) < B.rock.clump) rocks.push([x + s * 1.2, z + s * 0.6, yaw + 1, s * 0.55, hash(i, j, 13)]);
      } else if (h >= B.wood.h[0] && h <= B.wood.h[1] && r2 > 1 - B.wood.share && clear(x, z, 1)) wood.push([x, z, yaw, lerp(B.wood.len[0], B.wood.len[1], hash(i, j, 14)), hash(i, j, 15)]);
    }
  return { grass, bits, rocks, wood, track: track[0].length ? track : [], sign };
}
