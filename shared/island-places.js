// The island's places as they are built (island.js buildIsland): the plan's towns, villages and camps (the
// generator's G.places), each by one template of its kind (ISLE.sites): a round lot of level ground by its road, a few
// houses on an arc round it, open to the road, the place's name on a board by the road, a car of the map waiting on
// the shoulder. A place is safe: no tree and no pack stands in it (W.zoneAt says 'village' there), and the packs'
// homes are further off than a creature is led (config/worldgen.js PACKS, MON.leash). Fallen, she rises in the place
// nearest to where she fell (W.riseAt), on her side of the ring of mountains.
//   W.sites         [{key, kind, name, x, z, y, r, nx, nz, tx, tz, houses, sign, car, rise}] — x, z: the lot's middle,
//                   y its level, r its radius; n: the unit way from the road to it, t: along the road;
//                   houses [{x, z, w, d, h, roof, hut, tint}] (found with the lot: a lot is laid where they all have room): boxes along the map's axes (w along x, d along z);
//                   sign {x, z, yaw, nx, nz, name}: its middle, the way its face looks, the way its width runs; car {x, z, yaw, type, color} or null; rise {x, z, yaw, name}
//   W.lotCut(x, z, h)  the land's height with the lots levelled into it (island-land.js asks it after the rivers' beds;
//                   the roads' beds are cut and banked into that)
//   W.riseAt(x, z)  where one who fell at a place rises (map.js riseOf)
// Why houses along the map's axes, each one box? A wall askew is a row of small boxes, and a body pushed out of one
// of them stands in the next; one box is one clean wall to her, to a car and to a creature.
// Plain functions of the generated world: no DOM, no three.js, no Math.random, no clock; only + - * / and square
// roots (and the generator's own sin, cos) go into a place: the page and its server build the same places.
import { ISLE } from './config/island.js';
import { RIM } from './config/worldgen.js';
import { rng } from './noise.js';
import { sin, cos, atan2, hypot } from './worldgen/det.js';

const S = ISLE.sites;
const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// a road as a line to walk along: the place s m along it, its way there, its height, whether a deck
function along(rd, s) {
  const len = rd.len, n = len.length;
  let i = 1;
  while (i < n - 1 && len[i] < s) i++;
  const a = rd.pts[i - 1], b = rd.pts[i], L = len[i] - len[i - 1] || 1, t = Math.max(0, Math.min(1, (s - len[i - 1]) / L));
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, tx: (b[0] - a[0]) / L, tz: (b[1] - a[1]) / L, h: rd.hs[i - 1] + (rd.hs[i] - rd.hs[i - 1]) * t, deck: !!(rd.deck[i - 1] || rd.deck[i]) };
}

// the road a place of the plan stands by: the nearest that is driven (no railway, no tunnel's mouth), and how far along it
function roadBy(W, p) {
  let best = null;
  W.roads.forEach(rd => {
    if (rd.rail || rd.mouth) return;
    for (let i = 0; i < rd.pts.length; i++) {
      const d = hypot(rd.pts[i][0] - p.x, rd.pts[i][1] - p.z);
      if (!best || d < best.d) best = { rd, d, s: rd.len[i] };
    }
  });
  return best;
}

// The houses of a lot: on an arc round its middle, open to the road, each a box along the map's axes; none on a
// road, none in another. Their sizes are the place's own luck (a stream of its key).
function housesOf(W, site, T, seed) {
  const luck = rng(seed);
  const H = T.houses <= 2 ? S.hut : S.house, out = [], N = T.houses, between = r => r[0] + luck() * (r[1] - r[0]);
  for (let i = 0; i < N; i++) {
    const a = (N > 1 ? i / (N - 1) - 0.5 : 0) * S.wide, c = cos(a), s = sin(a), R = site.r * S.ring;
    const x = site.x + (site.nx * c + site.tx * s) * R, z = site.z + (site.nz * c + site.tz * s) * R;
    let w = between(H.side), d = between(H.side);
    const h = between(H.h), tint = luck();
    // (no room for it as it is: the smallest house there is)
    for (let tries = 0; tries < 2; tries++, w = d = H.side[0]) {
      let free = !out.some(q => Math.abs(q.x - x) < (q.w + w) / 2 + S.gap && Math.abs(q.z - z) < (q.d + d) / 2 + S.gap);
      for (const [ex, ez] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) {
        const by = W.roadNear(x + (ex * w) / 2, z + (ez * d) / 2, S.other + 30);
        if (by && by.edge < S.other) free = false;
      }
      if (!free) continue;
      out.push({ x, z, w, d, h, roof: H.roof, hut: H === S.hut, tint });
      break;
    }
  }
  return out;
}

// A lot for a place of the plan, by its road: the cheapest of the places along the road, on either side of it, where
// the land lets a lot lie (dry, off the rivers, under the cliffs, nearly level already, no bridge beside it). Null: none.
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
    for (const side of [mine, -mine]) {
      const nx = -q.tz * side, nz = q.tx * side, x = q.x + nx * off, z = q.z + nz * off;
      if (Math.abs(x) > ISLE.edge - reach || Math.abs(z) > ISLE.edge - reach) continue;
      if (best && Math.abs(ds) + (side === mine ? 0 : S.cost[0]) >= best.cost) continue;
      let ok = true, lift = 0;
      for (let a = -reach; a <= reach && ok; a += S.look)
        for (let b = -reach; b <= reach && ok; b += S.look) {
          const d = hypot(a, b);
          if (d > reach) continue;
          const h = W.heightAt(x + a, z + b), wl = W.waterAt(x + a, z + b);
          if (h > top || wl > h - 0.5 || W.seaAt(x + a, z + b) || W.riverAt(x + a, z + b, S.water)) ok = false;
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
 * The plan's towns, villages and camps become places of the map: their lots are found and levelled into the land.
 * Called once the roads are laid and the water is known, before anything asks the mesh for a height (the lots are in it).
 */
export function sites(W, G) {
  W.sites = [];
  for (const p of G.places) {
    const T = S.kinds[p.kind];
    if (!T) continue; // (a door, the portal, the station: not built by this template)
    const site = siteOf(W, p, T, (W.seed ^ 0x51735 ^ Math.imul(W.sites.length + 1, 0x9e3779b1)) >>> 0);
    if (!site) continue;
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
    for (const b of s.houses) W.solids.add({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2, small: false });
    // (a thing by the road: `past` m along the road itself from the lot's middle (the road may bend), `off` m from its middle on the lot's side)
    const rd = W.roads.find(r => r.id === s.road), total = rd.len[rd.len.length - 1];
    const beside = (past, off) => {
      const q = along(rd, Math.max(0, Math.min(total, s.s + past * s.side)));
      return { x: q.x - q.tz * s.side * off, z: q.z + q.tx * s.side * off, tx: q.tx * s.side, tz: q.tz * s.side, nx: -q.tz * s.side, nz: q.tx * s.side };
    };
    // the board: by the road before the lot, across the way (both ways read it); its two posts are walls
    const b = beside(-B.before, s.half + B.off + B.w / 2);
    s.sign = { x: b.x, z: b.z, yaw: atan2(b.tx, b.tz), nx: b.nx, nz: b.nz, name: s.name };
    for (const e of [-1, 1]) {
      const px = b.x + (b.nx * e * B.w) / 2, pz = b.z + (b.nz * e * B.w) / 2;
      W.solids.add({ minX: px - B.post / 2, maxX: px + B.post / 2, minZ: pz - B.post / 2, maxZ: pz + B.post / 2, small: true });
    }
    // the waiting car: on the shoulder past the lot's middle, along the road
    const c = beside(P.past, s.half + P.off);
    s.car = T.car ? { type: T.car, color: S.colors[k % S.colors.length], x: c.x, z: c.z, yaw: atan2(c.tx, c.tz) } : null;
    if (s.car) W.cars.push(s.car);
    // she rises in the lot's middle, looking at the road (at the start: where the game begins)
    s.rise = s.kind === 'start' ? W.start : { x: s.x, z: s.z, yaw: atan2(-s.nx, -s.nz), name: s.name };
  });
  // Where one who fell rises: the place nearest to where she fell, on her side of the ring of mountains (a fall in
  // the crater does not throw her out of it). Fallen in a dungeon, she fell at its door.
  const inner = (x, z) => x * x + z * z < RIM.crest * RIM.crest;
  W.riseAt = (x, z) => {
    const d = W.dunAt(x, z), door = d && W.portals.find(q => q.di === d.i && q.id === d.id + '_in');
    if (door) (x = door.x), (z = door.z);
    const side = inner(x, z);
    let best = null, bd = Infinity;
    for (const s of W.sites) {
      const far = (s.x - x) * (s.x - x) + (s.z - z) * (s.z - z);
      if (inner(s.x, s.z) === side && far < bd) (bd = far), (best = s);
    }
    return best ? best.rise : W.start;
  };
}
