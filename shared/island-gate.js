// A town's gate and its wall (the owner's concept «Южные Врата»: a stone arch across the road with its wooden gate
// swung open, a tower either side, a wall with battlements going off from them along the town's edge). Laid as a kit
// of its own (island-kits.js), before the places' dress: what the place puts round its lot keeps clear of it.
//   the gate     across the place's road before its lot, on the side the road comes from (the Tract: from the start):
//                the arch's two piers stand on the shoulders, the carriageway runs through it (a car under its crown,
//                8 m); a gate tower beside each pier
//   the wall     from the tower on the lot's side out past the lot's far edge, along it, and back to the road; on the
//                road's other side a short stretch; a corner tower where it turns and where it ends. Where a stretch
//                has no room (another road, a steep bank, a wall) it is left out: a breach
// Every piece stands any way it is turned (its walls are strips along the map's axes: island-kits.js footOf); its
// shape is the page's (client/zone-shapes.js gateArch, gateTower, townWall). The numbers: config/kits.js KITS.gate.
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock; only + - * / and square roots (and the
// generator's own atan2).
import { KITS } from './config/kits.js';
import { atan2, hypot } from './worldgen/det.js';
import { along } from './island-places.js';

const G = KITS.gate, HALF = KITS.things['gate-tower'].foot[0][2]; // (a gate tower's half side, m)

/**
 * Lays the gate and the wall of each place of KITS.gate.at. kit(kind, x, z, q, n, o): a kit to be laid (island-kits.js).
 * @returns {number} how many were laid
 */
export function townGates(env, kit) {
  let laid = 0;
  env.W.sites.forEach((s, i) => {
    if (!G.at.includes(s.key)) return;
    const rd = env.W.roads.find(r => r.id === s.road), total = rd.len[rd.len.length - 1];
    for (let t = 0; t < 2 * G.tries; t++) {
      const end = t < G.tries ? -1 : 1, at = s.s + end * (s.r + G.before + (t % G.tries) * G.step);
      if (at < 40 || at > total - 40) continue;
      const q = along(rd, at), k = kit('gate', q.x, q.z, 0, 3000 + i * 32 + t, { at: s.key, town: s });
      if (gate(env, k, s, q) && k.commit()) return void laid++;
    }
  });
  return laid;
}

// the gate across the road at q (along(): its place and way), and the wall; false: no room for the gate
function gate(env, k, s, q) {
  const W = env.W, yaw = atan2(q.tx, q.tz), px = -q.tz, pz = q.tx, side = px * (s.x - q.x) + pz * (s.z - q.z) > 0 ? 1 : -1;
  const nx = px * side, nz = pz * side; // (from the road to the lot's side)
  // a thing at a place of the map, turned to `turn` (rad, the map's), its walls the kit's
  const put = (kind, x, z, turn, o = {}) => {
    const [a, b] = k.own(x, z), p = k.put(kind, a, b, { yaw: turn - k.yaw, s: 1, wall: false, room: 0.4, ...o });
    if (p) for (const w of env.boxes(p)) k.walls.push(w);
    return p;
  };
  if (!put('gate-arch', q.x, q.z, yaw, { road: 1.5, must: true })) return false;
  for (const e of [1, -1]) if (!put('gate-tower', q.x + nx * e * G.tower, q.z + nz * e * G.tower, yaw, { road: 3, must: true })) return false;
  // the wall: a run of pieces from (x0, z0) to (x1, z1), the last one ending at its end; a corner tower at its end
  const run = (x0, z0, x1, z1, tower = true) => {
    const len = hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len, turn = atan2(-uz, ux), half = G.piece / 2;
    for (let d = half; d < len + half - 0.5; d += G.piece) {
      const m = Math.min(d, len - half);
      put('town-wall', x0 + ux * m, z0 + uz * m, turn, { road: G.road });
    }
    if (tower) put('gate-tower', x1 + ux * HALF * G.corner, z1 + uz * HALF * G.corner, turn, { s: G.corner, road: G.road });
  };
  // on the lot's side: out past its far edge, along it past its other end, back to the road
  const out = G.tower + HALF, deep = nx * (s.x - q.x) + nz * (s.z - q.z) + s.r + G.back, ox = q.x + nx * out, oz = q.z + nz * out;
  const ax = q.x + nx * deep, az = q.z + nz * deep, toward = q.tx * (s.x - q.x) + q.tz * (s.z - q.z) > 0 ? 1 : -1, wide = Math.abs(q.tx * (s.x - q.x) + q.tz * (s.z - q.z)) + s.r + G.back;
  const bx = ax + q.tx * toward * wide, bz = az + q.tz * toward * wide;
  run(ox, oz, ax, az);
  run(ax, az, bx, bz);
  // (back to the road: as near as its corner tower may stand to it)
  const stop = G.road + 2 * HALF * G.corner + 1;
  let cx = bx, cz = bz;
  for (let d = 0; d < deep; d += 2) {
    const by = W.roadNear(bx - nx * d, bz - nz * d, stop + 12);
    if (by && by.edge < stop) break;
    (cx = bx - nx * d), (cz = bz - nz * d);
  }
  if (hypot(cx - bx, cz - bz) > G.piece) run(bx, bz, cx, cz);
  // the road's other side: a short stretch
  run(q.x - nx * out, q.z - nz * out, q.x - nx * (out + G.stub), q.z - nz * (out + G.stub));
  // trodden ground at the towers' feet and under the arch's piers
  for (const e of [1, -1]) k.disc('trod', ...k.own(q.x + nx * e * G.tower, q.z + nz * e * G.tower), 4.5);
  return true;
}
