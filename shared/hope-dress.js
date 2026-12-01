// Город Надежды dressed as the owner's concept (2-village-hope) shows it: on top of what every place wears
// (island-kit-places.js dressPlace), the start's own (config/village.js HOPE.dress):
//   the way in      a market street along it, from the road to the square: stalls either side looking at the way,
//                   their goods beside them (crates of apples, barrels, bags, pots), a cart at its end; lanterns
//                   either side, flowers along its edges
//   the smithy      a roof on posts with the anvil before it, its hearth burning (it smokes), the wood, the
//                   water butt and a rack of blades: the smith (config/quests.js NPCS) stands at the anvil
//   the tavern      a table with benches before the door of a house of the first ring (its sign: hope-village.js
//                   settleHope, drawn by client/hope-village.js), barrels by its wall
//   round the lot   lanterns round the square's edge; fields of a few kinds round the houses, fenced on their far
//                   side, a scarecrow in one; a pen of sheep by the barn; the mill on the highest ground by the lot;
//                   a path from the square out between the houses to the nearest forest
// Everything by rule from the place's own frame (t: along the road, n: from the road in) and the kit's luck: no number
// of a map. What has a wall is a wall of the Sim as every kit's thing (KITS.things); her way from the road to the
// middle, the hall's yard and the middle (the elder's) are kept free by the place's own `put`.
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { HOPE } from './config/village.js';
import { quarterTo } from './island-places.js';
import { pen } from './island-fences.js';
import { hypot, TAU } from './worldgen/det.js';

const D = HOPE.dress;
// (a kind a square draws is one call more, near: the goods are kinds the village's doors have already)
const GOODS = ['crate-apples', 'barrel-apples', 'bag', 'crate-farm', 'pot', 'barrel'];
const CROPS = ['crop', 'wheat', 'tilled', 'wheat', 'crop', 'rape'];

/**
 * Dresses the start `s` with the kit `k` (after dressPlace). f: the place's own helpers: put(kind, x, z, o) (null: no
 * room), rect(kind, xa, za, xb, zb, more) (a patch of the map), onWay(x, z, pad), square: m, the square's reach.
 */
export function dressHope(env, k, s, f) {
  /** @returns {[number, number]} */
  const at = (t, n) => [s.x + s.tx * t + s.nx * n, s.z + s.tz * t + s.nz * n];
  const put = (kind, t, n, o = {}) => {
    const [x, z] = at(t, n);
    return f.put(kind, x, z, o);
  };
  // what stands there already, near: a thing that has no wall (a fire, a log) keeps clear of it too
  const clear = (t, n, r) => {
    const [x, z] = at(t, n);
    return k.parts.every(p => hypot(p.x - x, p.z - z) > r);
  };
  const facing = (dt, dn) => quarterTo(s.tx * dt + s.nx * dn, s.tz * dt + s.nz * dn);
  const end = -(hypot(s.qx - s.x, s.qz - s.z) - s.half - D.street.road); // n of the street's road end

  // ---- the market street: stalls either side of the way, looking at it; their goods beside and behind them
  const M = D.street;
  for (let n = -f.square - M.from, i = 0; n > end; n -= M.every, i++)
    for (const e of [-1, 1]) {
      const ns = n - (e > 0 ? M.every / 2 : 0); // (the two sides not abreast: the street's two rows interleave)
      if (ns <= end || !clear(e * M.off, ns, M.room)) continue;
      const kind = (i + (e > 0 ? 1 : 0)) % 3 === 2 ? 'stall-cart' : 'stall';
      if (!put(kind, e * M.off, ns, { q: facing(-e, 0), room: 0.2 })) continue;
      for (const [dt, dn] of [[0.2, 1.7], [0.3, -1.7], [1.6, 0.9], [1.5, -0.8]]) {
        if (k.R() < 0.2) continue;
        put(GOODS[Math.floor(k.R() * GOODS.length)], e * (M.off + dt), ns + dn * (kind === 'stall-cart' ? 1.4 : 1), { room: 0.1 });
      }
    }
  // its cart at the road end, hay by it; lanterns either side, flowers along its edges
  const cs = k.R() < 0.5 ? 1 : -1;
  if (!put('wagon', cs * M.cart, end + 4, { q: facing(0, 1) })) put('wagon', -cs * M.cart, end + 4, { q: facing(0, 1) });
  put('hay-bale', cs * (M.cart + 1.7), end + 5.2, { room: 0.1 });
  // (and a haystack past the wagon, the farmer's: config/quests.js NPCS `part:haystack@hope`; a barn of the town has one by it only if the seed gave the town a barn)
  for (const [t, n] of [[cs * (M.cart + 5), end + 9], [-cs * (M.cart + 5), end + 9], [cs * (M.cart + 8), end + 3], [-cs * (M.cart + 8), end + 3]]) if (put('haystack', t, n, { room: 0.3 })) break;
  for (let n = -f.square - D.lamps.from; n > end + 1; n -= D.lamps.every) for (const e of [-1, 1]) if (clear(e * D.lamps.off, n, 0.9)) put('lamp-post', e * D.lamps.off, n, { room: 0.2, face: k.own(...at(0, n)) });
  for (const e of [-1, 1]) {
    // (round beds: the way runs askew to the map's axes, and a patch's rectangle lies along them)
    for (let n = -f.square - 0.8; n > end + 1; n -= M.bed[1]) if (clear(e * M.bed[0], n, 0.6)) k.patches.push({ t: 'disc', kind: 'bloom', x: at(e * M.bed[0], n)[0], z: at(e * M.bed[0], n)[1], r: M.bed[2] });
  }
  // lanterns round the square's edge, between the houses (none before a door)
  for (let a = 0, n = 0; a < TAU && n < D.lamps.ring; a += TAU / 16) {
    const t = Math.sin(a) * (f.square + 0.6), m = Math.cos(a) * (f.square + 0.6), [x, z] = at(t, m);
    if (m < 0 && Math.abs(t) < 5) continue; // (not on the way in: it has its own)
    if (s.houses.some(b => hypot(b.door.x + b.door.nx * 2 - x, b.door.z + b.door.nz * 2 - z) < 3.4) || !clear(t, m, 2.2)) continue;
    if (put('lamp-post', t, m, { room: 0.3, face: k.own(s.x, s.z) })) n++;
  }

  // ---- the smithy: by the street, on the side the luck gives (the other if it has no room)
  const S = D.smithy;
  smithy: for (const e of [cs, -cs])
    for (const n of S.n)
      for (const t of S.t) {
        if (!clear(e * t, n, 4.5)) continue;
        // (laid along the map's axes as the kit's things are turned: u its front, towards the way; v its side)
        const q = facing(-e, 0), ux = [0, 1, 0, -1][q], uz = [1, 0, -1, 0][q], vx = uz, vz = -ux, [cx, cz] = at(e * t, n);
        const by = (fu, fv, kind, o = {}) => f.put(kind, cx + ux * fu + vx * fv, cz + uz * fu + vz * fv, { room: 0.1, ...o });
        if (!by(0, 0, 'shelter', { q, s: 1, room: 0.3 })) continue;
        by(2.5, 0.6, 'anvil', { face: k.own(cx + ux * 9, cz + uz * 9) });
        by(2.4, -1.6, 'campfire', { lit: 1, s: 0.75 });
        by(-0.4, -3.0, 'woodpile', { q: (q + 1) & 3 });
        by(1.9, 2.4, 'barrel');
        by(1.6, -2.9, 'weapons');
        break smithy;
      }

  // ---- the tavern: the house of the first ring nearest the way in whose door looks at the square, a table before it
  const T = D.tavern;
  const doors = s.houses
    .filter(b => !b.hall && b.kind !== 'barn' && hypot(b.door.x - s.x, b.door.z - s.z) < f.square + 6)
    .map(b => ({ b, far: hypot(b.door.x - at(0, -f.square)[0], b.door.z - at(0, -f.square)[1]) }))
    .sort((p, q) => p.far - q.far);
  for (const { b } of doors) {
    const d = b.door, tx = -d.nz, tz = d.nx, cx = d.x + d.nx * T.out + tx * T.side, cz = d.z + d.nz * T.out + tz * T.side;
    if (!f.put('table', cx, cz, { q: quarterTo(d.nx, d.nz), room: 0.2 })) continue; // (its long side along the wall)
    f.put('bench', cx + d.nx * 0.95, cz + d.nz * 0.95, { q: quarterTo(-d.nx, -d.nz), room: 0.05 });
    f.put('bench', cx - d.nx * 0.95, cz - d.nz * 0.95, { q: quarterTo(d.nx, d.nz), room: 0.05 });
    f.put('barrel', d.x - tx * 1.4 + d.nx * 0.5, d.z - tz * 1.4 + d.nz * 0.5, { room: 0.05 });
    f.put('barrel', d.x - tx * 2.1 + d.nx * 0.5, d.z - tz * 2.1 + d.nz * 0.5, { room: 0.05 });
    break;
  }

  // ---- the path to the forest: out of the square on its far side, between the houses, towards the nearest wood
  const P = D.path, inHouse = (x, z, pad) => s.houses.some(b => b.walls.some(w => x > w[0] - pad && x < w[2] + pad && z > w[1] - pad && z < w[3] + pad));
  // (nor over a garden the place has laid: a crop does not grow on a path)
  const inBed = (x, z, pad) => k.patches.some(p => p.t === 'rect' && CROPS.includes(p.kind) && x > p.x0 - pad && x < p.x1 + pad && z > p.z0 - pad && z < p.z1 + pad);
  // (a straight leg from the square's edge out between the houses to the lot's edge, then on to the wood: the pair
  // of the two ends whose leg is clear and whose wood is nearest)
  const clearLeg = ([ax, az], [bx, bz]) => {
    for (let d = 0, l = hypot(bx - ax, bz - az); d <= l; d += 1.5) {
      const x = ax + ((bx - ax) * d) / l, z = az + ((bz - az) * d) / l;
      if (inHouse(x, z, P.room) || inBed(x, z, P.w / 2 + 0.5)) return false;
    }
    return true;
  };
  const woodFrom = (ut, un) => {
    for (let r = s.r + 2; r < P.far; r += 3) if (env.W.forest.depth(...at(ut * r, un * r)) > 0) return r;
    return Infinity;
  };
  let way = null;
  for (let i = 0, best = Infinity; i < 36; i++) {
    const a = (i * TAU) / 36, ut = Math.sin(a), un = Math.cos(a), wood = un < P.front ? Infinity : woodFrom(ut, un);
    if (wood === Infinity) continue;
    for (let j = -4; j <= 4; j++) {
      const a0 = a + (j * TAU) / 36, score = wood + Math.abs(j) * P.turn, from = at(Math.sin(a0) * (f.square - 1), Math.cos(a0) * (f.square - 1)), out = at(ut * (s.r + 2), un * (s.r + 2));
      if (Math.cos(a0) < P.front || score >= best || !clearLeg(from, out)) continue;
      (best = score), (way = { from, out, end: at(ut * Math.min(wood, s.r + P.past), un * Math.min(wood, s.r + P.past)) });
    }
  }
  const trail = [];
  if (way) {
    // (the leg out of the village straight, the way on bending a little)
    const [ox, oz] = way.out, [ex, ez] = way.end, l = hypot(ex - ox, ez - oz), n = Math.max(1, Math.round(l / 8)), bend = k.luck(-1, 1) * P.bend;
    trail.push(way.from);
    for (let i = 0; i <= n; i++) {
      const t = i / n, off = bend * 4 * t * (1 - t);
      trail.push([ox + (ex - ox) * t - ((ez - oz) / (l || 1)) * off, oz + (ez - oz) * t + ((ex - ox) / (l || 1)) * off]);
    }
    f.patch({ t: 'path', kind: 'earth', pts: trail, w: P.w });
  }
  const onTrail = (x, z, pad) => trail.some(p => hypot(p[0] - x, p[1] - z) < P.w / 2 + 3 + pad);

  // ---- the pen of sheep by the barn: beside it or behind it, its gateway towards the village's middle
  const barn = s.houses.find(b => b.kind === 'barn');
  if (barn) {
    const [ba, bb] = k.own(barn.x, barn.z), [ma, mb] = k.own(s.x, s.z), W2 = D.pen.w / 2, H2 = D.pen.d / 2, gap = Math.max(barn.w, barn.d) / 2 + D.pen.gap;
    for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ca = ba + da * (gap + W2), cb = bb + db * (gap + H2), toward = Math.abs(ma - ca) > Math.abs(mb - cb) ? (ma > ca ? 'r' : 'l') : mb > cb ? 'f' : 'k';
      const [cx, cz] = k.at(ca, cb);
      if (hypot(cx - s.x, cz - s.z) > s.r - 2 || onTrail(cx, cz, W2) || f.onWay(cx, cz, W2 + 2)) continue;
      if (pen(k, env, ca - W2, cb - H2, ca + W2, cb + H2, toward, 'sheep')) break;
    }
  }

  // ---- the fields round the houses: a ring of plots on the lot's far part, fenced on their outer side
  const F = D.fields;
  let scare = false;
  for (let a = k.luck(0, 0.4), n = 0; a < TAU && n < F.n; a += F.step) {
    const ut = Math.sin(a), un = Math.cos(a), r = k.luck(F.r[0], F.r[1]);
    if (un < F.front) continue; // (none by the way in: the street and the meadow before the village are seen from the road)
    const [cx, cz] = at(ut * r, un * r), [ca, cb] = k.own(cx, cz), wa = k.luck(F.w[0], F.w[1]) / 2, wb = k.luck(F.w[0], F.w[1]) / 2;
    if (onTrail(cx, cz, Math.max(wa, wb))) continue;
    const kind = CROPS[n % CROPS.length], [fa, fz] = k.at(ca - wa, cb - wb), [fb, fw] = k.at(ca + wa, cb + wb);
    // (env.fit knows the fields laid before this kit: the place's own gardens are its kit's)
    if (k.patches.some(p => p.t === 'rect' && p.x1 > Math.min(fa, fb) - 2 && p.x0 < Math.max(fa, fb) + 2 && p.z1 > Math.min(fz, fw) - 2 && p.z0 < Math.max(fz, fw) + 2)) continue;
    if (!k.rect(kind, ca - wa, cb - wb, ca + wa, cb + wb, { slope: 0.2, across: k.R() < 0.5 })) continue;
    n++;
    // (its fence on the side away from the middle)
    // (none where a fence of the kit already runs within F.apart m: two fences side by side are a trap, no field's edge)
    const [ma, mb] = k.own(s.x, s.z), da = ca - ma, db = cb - mb;
    const line = Math.abs(da) > Math.abs(db) ? [ca + Math.sign(da) * (wa + 0.5), cb - wb, ca + Math.sign(da) * (wa + 0.5), cb + wb] : [ca - wa, cb + Math.sign(db) * (wb + 0.5), ca + wa, cb + Math.sign(db) * (wb + 0.5)];
    const [xa, za] = k.at(line[0], line[1]), [xb, zb] = k.at(line[2], line[3]), G = F.apart;
    if (!k.parts.some(p => (p.kind === 'fence' || p.kind === 'fence-ext') && p.x > Math.min(xa, xb) - G && p.x < Math.max(xa, xb) + G && p.z > Math.min(za, zb) - G && p.z < Math.max(za, zb) + G)) k.fence(line[0], line[1], line[2], line[3]);
    if (!scare && kind !== 'tilled') scare = !!k.put('scarecrow', ca + k.luck(-1, 1), cb + k.luck(-1, 1), { room: 0.1, face: [ma, mb] });
    else if (k.R() < 0.5) k.put('hay-bale', ca + wa + 1.2, cb - wb + 1.2, { room: 0.1 });
  }

  // ---- the mill: on the highest ground just past the lot, off the fields, the trail and the way
  const mills = [];
  for (let i = 0; i < 24; i++)
    for (const r of D.mill.r) {
      const a = (i * TAU) / 24, [x, z] = at(Math.sin(a) * r, Math.cos(a) * r);
      if (Math.cos(a) < D.mill.front || onTrail(x, z, 4) || env.inField(x, z) || k.patches.some(p => p.t === 'rect' && x > p.x0 - 4 && x < p.x1 + 4 && z > p.z0 - 4 && z < p.z1 + 4)) continue;
      mills.push({ x, z, h: env.W.heightAt(x, z) });
    }
  mills.sort((p, q) => q.h - p.h);
  for (const m of mills) if (f.put('windmill', m.x, m.z, { out: D.mill.out, face: k.own(s.x, s.z), room: 1 })) break;
}
