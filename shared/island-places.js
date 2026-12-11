// The island's places as they are built (island.js buildIsland): the plan's towns, villages and camps (the
// generator's G.places), each by one template of its kind (ISLE.sites): a round lot of level ground by its road, a few
// houses round its square, open to the road (the kit's buildings: config/kits.js), the place's name on a board by the
// road, a car of the map waiting on the shoulder. A place is safe: no tree and no pack stands in it (W.zoneAt says 'village' there), and the packs'
// homes are further off than a creature is led (config/worldgen.js PACKS, MON.leash). Fallen, she rises in the place
// nearest to where she fell (W.riseAt), on her side of the ring of mountains.
//   W.sites         [{key, kind, name, x, z, y, r, nx, nz, tx, tz, houses, sign, car, rise}] — x, z: the lot's middle,
//                   y its level, r its radius; n: the unit way from the road to it, t: along the road;
//                   houses [{kind, x, z, q, yaw, s, w, d, h, walls, box, door, k, hall?}] (found with the lot: a lot is laid where they have room): a building of
//                   the kit (config/kits.js HOUSES), `q` quarter turns round, s times its model's size; walls: its boxes along the map's axes
//                   [minX, minZ, maxX, maxZ] (one, or an L of two); w, d: the box round them (along x, along z), x, z its middle; h: its walls' height;
//                   door {x, z, nx, nz}: its door's middle and the way it looks; k: 0..1, its own number for the picture; hall: the place's big house;
//                   sign {x, z, yaw, nx, nz, name}: its middle, the way its face looks, the way its width runs; car {x, z, yaw, type, color} or null; rise {x, z, yaw, name}
//   W.lotCut(x, z, h)  the land's height with the lots levelled into it (island-land.js asks it after the capes' sea;
//                   the roads' beds are cut and banked into that)
//   W.riseAt(x, z)  where one who fell at a place rises (map.js riseOf)
// Why houses along the map's axes, turned by quarters only? A wall askew is a row of small boxes, and a body pushed
// out of one of them stands in the next; a box along the axes is one clean wall to her, to a car and to a creature.
// Plain functions of the generated world: no DOM, no three.js, no Math.random, no clock; only + - * / and square
// roots (and the generator's own sin, cos) go into a place: the page and its server build the same places.
import { ISLE } from './config/island.js';
import { KITS, HOUSES } from './config/kits.js';
import { RIM, RIDGE, fromMid } from './config/worldgen.js';
import { ridgeAt } from './worldgen/plan.js';
import { SETTLEMENTS, HAMLET } from './config/settlements.js';
import { rng } from './noise.js';
import { sin, cos, atan2, hypot, PI } from './worldgen/det.js';

const S = ISLE.sites;
const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** A road as a line to walk along: the place s m along it, its way there, its height, whether a deck. */
export function along(rd, s) {
  const len = rd.len, n = len.length;
  let i = 1;
  while (i < n - 1 && len[i] < s) i++;
  const a = rd.pts[i - 1], b = rd.pts[i], L = len[i] - len[i - 1] || 1, t = Math.max(0, Math.min(1, (s - len[i - 1]) / L));
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, tx: (b[0] - a[0]) / L, tz: (b[1] - a[1]) / L, h: rd.hs[i - 1] + (rd.hs[i] - rd.hs[i - 1]) * t, deck: !!(rd.deck[i - 1] || rd.deck[i]) };
}

// the road a place of the plan stands by: the nearest that is driven (no railway, no tunnel's mouth), and how far along it
function roadBy(W, p) {
  let best = null;
  const mine = new Set((W.island.hamlets || []).map(h => 'to-' + h.key));
  W.roads.forEach(rd => {
    if (rd.rail || rd.mouth || (!p.face && mine.has(rd.id.split(':')[0]))) return; // (a place of the plan stands by the plan's roads, not by a hamlet's)
    for (let i = 0; i < rd.pts.length; i++) {
      const d = hypot(rd.pts[i][0] - p.x, rd.pts[i][1] - p.z);
      if (!best || d < best.d) best = { rd, d, s: rd.len[i] };
    }
  });
  return best;
}

// A building of a kind stood at (x, z), `q` quarter turns round (its door looks along +z unturned: q 1 along +x), s
// times its model's size: its walls' boxes along the map's axes [minX, minZ, maxX, maxZ], and the box round them all.
export function houseAt(kind, x, z, q, s) {
  const H = HOUSES[kind], c = [1, 0, -1, 0][q], n = [0, 1, 0, -1][q]; // (cos, sin of the turn)
  const turn = (a, b) => [x + (a * c + b * n) * s, z + (-a * n + b * c) * s];
  const walls = H.walls.map(([x0, z0, x1, z1]) => {
    const [ax, az] = turn(x0, z0), [bx, bz] = turn(x1, z1);
    return [Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)];
  });
  const box = [Math.min(...walls.map(w => w[0])), Math.min(...walls.map(w => w[1])), Math.max(...walls.map(w => w[2])), Math.max(...walls.map(w => w[3]))];
  const [dx, dz] = turn(H.door[0], H.door[1]);
  return { kind, x, z, q, yaw: (q * PI) / 2, s, w: box[2] - box[0], d: box[3] - box[1], h: H.top * s, walls, box, door: { x: dx, z: dz, nx: n, nz: c } };
}
// m from a point to the stretch between two points
function offLine(x, z, a, b) {
  const sx = b[0] - a[0], sz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / (sx * sx + sz * sz || 1)));
  return hypot(x - a[0] - sx * t, z - a[1] - sz * t);
}
/** The quarter turn (0..3) that looks most nearly along (dx, dz). */
export const quarterTo = (dx, dz) => (Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 0 : 2);

// The houses of a lot (KITS.sites): its big house (the hall) across the square from the road, the others round the
// square in one or two rings, each a building of the kit turned by quarters so that its door looks at the square;
// none on a road, none in another, the lot's middle free. Which building, how big, its tint: the place's own luck
// (a stream of its key).
function housesOf(W, site, T, seed) {
  const luck = rng(seed), K = KITS.sites, P = K[site.kind], out = [], between = r => r[0] + luck() * (r[1] - r[0]);
  const total = P.kinds.reduce((n, k) => n + k[1], 0);
  const pick = () => {
    let roll = luck() * total;
    for (const [kind, share] of P.kinds) if ((roll -= share) < 0) return kind;
    return P.kinds[0][0];
  };
  // may this house stand? (on the lot, off every road, apart from the others: `yard` m round a hall)
  const free = (b, yard) => {
    const far = Math.max(Math.abs(b.box[0] - site.x), Math.abs(b.box[2] - site.x)), deep = Math.max(Math.abs(b.box[1] - site.z), Math.abs(b.box[3] - site.z));
    if (hypot(far, deep) > site.r - 1.5) return false;
    if (b.box[0] < site.x + KITS.clear.mid && b.box[2] > site.x - KITS.clear.mid && b.box[1] < site.z + KITS.clear.mid && b.box[3] > site.z - KITS.clear.mid) return false;
    for (const q of out) {
      const gap = Math.max(S.gap, yard, q.yard || 0);
      if (b.box[0] - q.box[2] < gap && q.box[0] - b.box[2] < gap && b.box[1] - q.box[3] < gap && q.box[1] - b.box[3] < gap) return false;
    }
    const reach = hypot(b.w, b.d) / 2, by = W.roadNear(b.x, b.z, reach + S.other + 30);
    if (!by || by.edge - reach >= S.other) return true; // (no road near it)
    for (const w of b.walls)
      for (const [ex, ez] of [[w[0], w[1]], [w[2], w[1]], [w[0], w[3]], [w[2], w[3]], [(w[0] + w[2]) / 2, (w[1] + w[3]) / 2]]) {
        const near = W.roadNear(ex, ez, S.other + 30);
        if (near && near.edge < S.other) return false;
      }
    return true;
  };
  // a building whose door's wall is `r` m from the lot's middle, at the angle `a` round it (0: across the square from the road)
  const at = (kind, a, r, s, yard) => {
    const c = cos(a), n = sin(a), ux = site.nx * c + site.tx * n, uz = site.nz * c + site.tz * n, q = quarterTo(-ux, -uz), H = HOUSES[kind];
    // (its depth along its own front: the half of it past its door's wall, so that its door stands on the ring)
    const half = ((H.walls.reduce((m, w) => Math.max(m, w[3]), -1e9) - H.walls.reduce((m, w) => Math.min(m, w[1]), 1e9)) / 2) * s;
    const b = houseAt(kind, site.x + ux * (r + half), site.z + uz * (r + half), q, s);
    return free(b, yard) ? Object.assign(b, { k: luck(), yard }) : null;
  };
  // the hall, then the rings: along each, the next free place after the last house
  // (across the square from the road first; a lot crossed by a second road: a little to one side, then the other)
  const size = between(K.s);
  for (const a of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35])
    for (let r = P.ring; r <= P.ring + 12 && !out.length; r += 3) {
      const hall = at(P.hall, a, r + (P.yard > S.gap ? P.yard - 4 : 0), size, P.yard);
      if (hall) out.push(Object.assign(hall, { hall: true }));
    }
  for (let row = 0; row < P.rows && out.length < T.houses; row++) {
    const r = P.ring + row * P.row;
    // (from the far side outwards, a side at a time: the houses nearest the hall first)
    for (let a = K.step * (row ? 3 : 1); a <= P.arc / 2 && out.length < T.houses; a += K.step)
      for (const side of [1, -1]) {
        if (out.length >= T.houses) break;
        const kind = pick(), s = between(K.s), b = at(kind, a * side + (row ? 0.07 * side : 0), r, s, 0) || at('cottage', a * side, r, K.s[0], 0);
        if (b) out.push(b);
      }
  }
  return out;
}

// A lot for a place of the plan, by its road: the cheapest of the places along the road, on either side of it, where
// the land lets a lot lie (dry, under the cliffs, nearly level already, no bridge beside it). Null: none.
function siteOf(W, p, T, seed) {
  const by = roadBy(W, p);
  if (!by) return null;
  const { rd } = by, total = rd.len[rd.len.length - 1], off = rd.w / 2 + ISLE.roads.shoulder + T.r * S.in, reach = T.r + S.fade, top = ISLE.cliff.from - S.under;
  let best = null;
  // (the nearest along the road first: a place further along than the best so far costs is not looked at)
  for (let k = 0; k <= (2 * S.search) / S.step; k++) {
    const ds = Math.ceil(k / 2) * S.step * (k % 2 ? 1 : -1), s = by.s + ds;
    if (best && Math.abs(ds) >= best.cost) break;
    if (s < 0 || s > total) continue;
    const q = along(rd, s);
    if (q.deck || along(rd, Math.max(0, s - T.r)).deck || along(rd, Math.min(total, s + T.r)).deck) continue;
    const mine = (p.x - q.x) * -q.tz + (p.z - q.z) * q.tx >= 0 ? 1 : -1; // (the plan's place is on this side of the road)
    for (const side of S.side && S.side[p.key] ? [S.side[p.key]] : [mine, -mine]) { // (a place whose side of its road is said: config/island.js)
      const nx = -q.tz * side, nz = q.tx * side, x = q.x + nx * off, z = q.z + nz * off;
      if (Math.abs(x) > ISLE.edge - reach || Math.abs(z) > ISLE.edge - reach) continue;
      if (p.face && W.sites.some(o => hypot(o.x - x, o.z - z) < o.r + T.r + HAMLET.lots)) continue; // (a settlement's lot keeps off the places laid before it)
      if (best && Math.abs(ds) + (side === mine ? 0 : S.cost[0]) >= best.cost) continue;
      let ok = true, lift = 0;
      for (let a = -reach; a <= reach && ok; a += S.look)
        for (let b = -reach; b <= reach && ok; b += S.look) {
          const d = hypot(a, b);
          if (d > reach) continue;
          const h = W.heightAt(x + a, z + b), wl = W.waterAt(x + a, z + b);
          if (h > top || wl > h - 0.5 || W.seaAt(x + a, z + b)) ok = false;
          else if (d <= T.r) lift = Math.max(lift, Math.abs(h - q.h));
        }
      if (!ok || lift > S.lift) continue;
      let cost = Math.abs(ds) + (side === mine ? 0 : S.cost[0]) + S.cost[1] * lift;
      if (best && cost >= best.cost) continue;
      // (t: along the road with the lot on its right hand, the same for every lot)
      const site = { key: p.key, kind: p.kind, name: p.name, x, z, y: q.h, r: T.r, nx, nz, tx: q.tx * side, tz: q.tz * side, road: rd.id, qx: q.x, qz: q.z, half: rd.w / 2, s, side, houses: [] };
      site.houses = housesOf(W, site, T, seed);
      cost += S.cost[2] * (T.houses - site.houses.length); // (a house that has no room there: another road, a bend)
      if (!best || cost < best.cost) best = { cost, site };
    }
  }
  return best && best.site;
}

/**
 * A settlement that wants a crossroads (an inn, a smithy) stands by the meeting of two roads nearest it within
 * HAMLET.cross m (one road's end on the other: a side road leaving the Tract), clear of the places laid so far; with
 * none, where the generator laid it.
 */
function crossroadsBy(W, h) {
  let best = null, bd = HAMLET.cross;
  for (const rd of W.roads) {
    if (rd.rail || rd.mouth) continue;
    for (const e of [0, rd.pts.length - 1]) {
      const [x, z] = rd.pts[e], d = hypot(x - h.x, z - h.z);
      if (d >= bd || W.sites.some(s => hypot(s.x - x, s.z - z) < HAMLET.apart * 0.7)) continue;
      if (Object.values(W.cities).some(c => c.keep && hypot(c.x - x, c.z - z) < c.keep + HAMLET.lots)) continue; // (not under a walled town's wall)
      const on = W.roads.some(o => o !== rd && !o.rail && !o.mouth && o.pts.some(q => hypot(q[0] - x, q[1] - z) < o.w / 2 + 12));
      if (on) (bd = d), (best = { x, z });
    }
  }
  return best ? { ...h, x: best.x, z: best.z } : h;
}

/**
 * The plan's towns, villages and camps become places of the map: their lots are found and levelled into the land.
 * Called once the roads are laid and the water is known, before anything asks the mesh for a height (the lots are in it).
 */
export function sites(W, G) {
  W.sites = [];
  // (the plan's places, then the zone's settlements but the one the orcs hold: config/settlements.js, laid by their
  // face's template; one that wants a crossroads by the meeting of roads nearest it)
  for (const p of [...G.places, ...(G.hamlets || []).filter(h => !h.taken).map(h => ((SETTLEMENTS.find(q => q.key === h.key) || {}).cross ? crossroadsBy(W, h) : h))]) {
    const T = S.kinds[p.kind];
    if (!T) continue; // (a door, the portal, the station: not built by this template)
    const site = siteOf(W, p, T, (W.seed ^ 0x51735 ^ Math.imul(W.sites.length + 1, 0x9e3779b1)) >>> 0);
    if (!site) continue;
    if (p.face) site.face = p.face;
    W.sites.push(site);
  }
  // (the lots in the land: level inside a lot, meeting the land over S.fade m past it)
  const all = W.sites;
  W.lotCut = (x, z, h) => {
    for (const s of all) {
      const dx = x - s.x, dz = z - s.z, far = s.r + S.fade;
      if (dx > far || dx < -far || dz > far || dz < -far) continue;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < far) return h + (s.y - h) * smooth((far - d) / S.fade);
    }
    return h;
  };
}

/**
 * What stands in the places: the houses' walls (W.solids), the board's posts, the waiting cars (W.cars), where she
 * rises. Called once the map has its walls and its start, before the forest grows (no trunk by a wall or a car).
 */
export function settleSites(W) {
  const P = S.parked, B = S.sign;
  W.sites.forEach((s, k) => {
    const T = S.kinds[s.kind];
    for (const b of s.houses) for (const w of b.walls) W.solids.add({ minX: w[0], maxX: w[2], minZ: w[1], maxZ: w[3], small: false });
    // (a thing by the road: `past` m along the road itself from the lot's middle (the road may bend), `off` m from its middle on the lot's side)
    const rd = W.roads.find(r => r.id === s.road), total = rd.len[rd.len.length - 1];
    const beside = (past, off) => {
      const q = along(rd, Math.max(0, Math.min(total, s.s + past * s.side)));
      return { x: q.x - q.tz * s.side * off, z: q.z + q.tx * s.side * off, tx: q.tx * s.side, tz: q.tz * s.side, nx: -q.tz * s.side, nz: q.tx * s.side };
    };
    // (a thing by the road keeps `P.clear` m off any other road's carriageway: a road that meets this one there)
    const clear = (q, pad = 0) => W.roads.every(o => o.id === s.road || o.pts.every((a, i) => i === 0 || offLine(q.x, q.z, o.pts[i - 1], a) > o.w / 2 + P.clear + pad));
    // the board: by the road before the lot, across the way (both ways read it), or further along the road from the
    // lot where another road meets this one; its two posts are walls
    let b = beside(-B.before, s.half + B.off + B.w / 2);
    for (let k = 1; k <= 8 && !clear(b, B.w / 2); k++) b = beside((k % 2 ? -1 : 1) * (B.before + 12 * Math.ceil(k / 2)), s.half + B.off + B.w / 2);
    s.sign = { x: b.x, z: b.z, yaw: atan2(b.tx, b.tz), nx: b.nx, nz: b.nz, name: s.name };
    for (const e of [-1, 1]) {
      const px = b.x + (b.nx * e * B.w) / 2, pz = b.z + (b.nz * e * B.w) / 2;
      W.solids.add({ minX: px - B.post / 2, maxX: px + B.post / 2, minZ: pz - B.post / 2, maxZ: pz + B.post / 2, small: true });
    }
    // the waiting car: on the shoulder past the lot's middle, along the road (or further along it, either way, where
    // another road meets this one there)
    let c = beside(P.past, s.half + P.off);
    for (let k = 1; k <= 8 && !clear(c); k++) c = beside(P.past * (k % 2 ? -1 : 1) * Math.ceil((k + 1) / 2), s.half + P.off);
    s.car = T.car ? { type: T.car, color: S.colors[k % S.colors.length], x: c.x, z: c.z, yaw: atan2(c.tx, c.tz) } : null;
    if (s.car) W.cars.push(s.car);
    // she rises in the lot's middle, looking at the road (by the port: where the game begins, island-drill.js)
    s.rise = s.key === ISLE.start.place ? W.start : { x: s.x, z: s.z, yaw: atan2(-s.nx, -s.nz), name: s.name };
  });
  // Where one who fell rises: the place nearest to where she fell, on her side of the ring of mountains (a fall in
  // the crater does not throw her out of it) and of the ridge (a fall at its west foot does not carry her to the east
  // way: by the ridge's whole length a place on its other side is not hers; a pass's post, in the ridge's own width,
  // is of both sides). Fallen in a dungeon, she fell at its door.
  const inner = (x, z) => fromMid(x, z) < RIM.crest;
  const flank = (x, z) => { const R = ridgeAt(x, z); return R.end < 1 || Math.abs(R.d) < RIDGE.half ? 0 : R.d > 0 ? 1 : -1; }; // (1 east of the ridge, -1 west, 0: by neither face)
  W.riseAt = (x, z) => {
    const d = W.dunAt(x, z), door = d && W.portals.find(q => q.di === d.i && q.id === d.id + '_in');
    if (door) (x = door.x), (z = door.z);
    const side = inner(x, z), f = flank(x, z);
    let best = null, bd = Infinity;
    for (const s of W.sites) {
      const far = (s.x - x) * (s.x - x) + (s.z - z) * (s.z - z);
      if (inner(s.x, s.z) === side && f * flank(s.x, s.z) >= 0 && far < bd) (bd = far), (best = s);
    }
    return best ? best.rise : W.start;
  };
}
