// The real cities (Minsk, Warsaw: shared/config/minsk.js, warsaw.js): the real centre of a city, its hills and its valley (its map:
// shared/world/minsk-data.js, warsaw-data.js, made by tools/real-city/osm-to-scene.py from OpenStreetMap), laid past the edge of the world. A step of the world after the dungeons:
// it wraps the ground, the zones and the edge of the world the same way, so every system (the heroes, the cars, the camera, the
// browser's prediction) finds a city's ground, its bridges and its houses where they are.
//   W.realCities       [{id, key, name, sub, x, z, y, half, x0, x1, z0, z1, map, places, brands, wide, bc, roofs, mats, plates, paved, props, at, hAt, decks, hub}] — map: decimetres, x east, y north
//     .at(x, z)        true inside its square (and `near` m round it)
//     .hAt(x, y)       the ground's height over its y at the map's local metres (x east, y north): the triangles the browser draws
//     .decks           the bridges: [{r, hs}] — r a street of map.r, hs its deck's height over its y at each of its points
//     .hub             its safe place (W.hubs), where one steps out of the portal
//   W.realCityAt(x, z) the real city there, or null
//   W.portals          + a pair for each: to it and back (not walked: the old world's game begins in Warsaw), and
//                      a ring back to Город Надежды on the island where the way back stood (shared/map-ways.js)
import { homeWay, neonWay } from '../map-ways.js';
import { MINSK } from '../config/minsk.js';
import { WARSAW } from '../config/warsaw.js';
import { MINSK_MAP } from './minsk-data.js';
import { WARSAW_MAP } from './warsaw-data.js';
import { WARSAW_PLACES } from './warsaw-places.js';
import { stationHall } from './station-hall.js';
import { shopRoom } from './shop-room.js';
import { WARSAW_LOOK } from './warsaw-look.js';
import { WARSAW_PLATES } from './warsaw-plates.js';
import { WARSAW_PAVING } from './warsaw-paving.js';
import { WARSAW_PROPS } from './warsaw-props.js';
import { WARSAW_UNDER } from './warsaw-under.js';
import { digCity } from './under-build.js';

// each city's settings, its map and what newer exports add to it, beside the map (not in a copy of it: shared/floors.js
// knows a map it has settled by the very object). Warsaw's: its places (their signs) are all of OpenStreetMap's shops,
// cafés, banks… now (tools/real-city/osm-places.mjs), their chains named the game's way; its houses' look (osm-look.mjs);
// its plates, the addresses' and the streets' (osm-plates.mjs); its streets of setts (osm-paving.mjs);
// what stands on its streets (osm-props.mjs)
const CITIES = /** @type {[typeof MINSK, any, any][]} */ ([[MINSK, MINSK_MAP, {}], [WARSAW, WARSAW_MAP, { signs: WARSAW_PLACES, look: WARSAW_LOOK, plates: WARSAW_PLATES, paving: WARSAW_PAVING, props: WARSAW_PROPS }]]);
const PORTAL_R = 2.2; // as the dungeons' portals

export function realCities(C) {
  const { W } = C;
  W.realCities = [];
  W.realCityAt = (x, z) => W.realCities.find(m => m.at(x, z)) || null;
  for (const [cfg, map, more] of CITIES) city(C, cfg, map, more);
  const warsaw = W.realCities.find(m => m.key === WARSAW.key);
  shopRoom(C, warsaw); // (the room every Rzabka's door leads into, under Warsaw)
  digCity(C, warsaw, WARSAW_UNDER); // (its underground: the Central station's passages, the metro: tools/real-city/osm-under.mjs)
  warsaw.under = WARSAW_UNDER; // (the page draws it: client/under-view.js)
  stationHall(C, warsaw); // (the Central station's hall, its street doors, its way down to the passages: after them)
}

/**
 * @param {any} C @param {typeof MINSK} cfg @param {any} map
 * @param {{signs?: any, look?: any, plates?: any, paving?: any, props?: any}} more its places and chains when not the map's own, its
 * houses' look over the map's, its plates, its paved streets, what stands on its streets
 */
function city(C, cfg, map, { signs, look, plates, paving, props }) {
  const { W, solids } = C;
  const half = map.half, near = cfg.near, G = ground(map, half);
  const x0 = cfg.x - half, x1 = cfg.x + half, z0 = cfg.z - half, z1 = cfg.z + half;
  const m = {
    ...cfg, half, x0, x1, z0, z1, map,
    // the signs: [[x, y (dm), deg, kind (map.placeKinds), name, chain?]…] and the chains' colours
    places: signs ? signs.places : map.places || [],
    brands: signs ? signs.brands : [],
    // dm: how wide a place's shop front is under its sign (0: its sign only: client/real-city-fronts.js)
    wide: signs ? signs.wide : [],
    // the houses' look by their number in map.b: [walls' colour, roof's, glass, material (mats)]; their roofs' shapes
    bc: look ? map.bc.map((/** @type {number[]} */ c, /** @type {number} */ i) => look.bc[i] || [...c, -1]) : map.bc,
    roofs: look ? { ...map.roofs, ...look.roofs } : map.roofs,
    mats: look ? look.mats : [],
    // its plates: the addresses' and the streets' at crossings, their names (client/real-city-plates.js)
    plates: plates || { names: [], areas: [], plates: [], streets: [] },
    // its streets of setts or paving stones (their numbers in map.r): drawn with setts, not asphalt
    paved: paving ? paving.sett : [],
    // what stands on its streets: {kinds, props: [[kind, x, y (dm), deg]…]} (client/real-city-props.js)
    props: props || { kinds: [], props: [] },
    at: (/** @type {number} */ x, /** @type {number} */ z) => x >= x0 - near && x < x1 + near && z >= z0 - near && z < z1 + near,
    // the map's local metres (x east, y north) → the world (x east, z south)
    toWorld: (/** @type {number} */ x, /** @type {number} */ y) => ({ x: cfg.x + x, z: cfg.z - y }),
    // the ground's height over m.y at the map's local metres
    hAt: (/** @type {number} */ x, /** @type {number} */ y) => G(x, -y).h,
    decks: /** @type {Deck[]} */ ([]),
    hub: /** @type {{id: string, name: string, x: number, z: number, yaw: number} | null} */ (null),
  };
  W.realCities.push(m);
  const decks = bridges(m);
  m.decks = decks.list;

  // the houses: walls up to their roofs (one flies over a roof and stands on it). A roof's height is the mean ground under the
  // house's corners plus its height, as client/real-city-scene.js raises it
  for (const b of map.b) {
    if (!b[2]) continue;
    const rings = /** @type {number[][]} */ (b.slice(3)), r0 = rings[0], tall = /** @type {number} */ (b[0]);
    let sum = 0;
    for (let i = 0; i < r0.length; i += 2) sum += G(r0[i] / 10, -r0[i + 1] / 10).h;
    walls(rings, m, solids, m.y + sum / (r0.length / 2) + tall / 10);
  }

  // the ground (its triangles), the bridges' decks over it; no water to swim, no roads for the traffic, no city rules
  const wrap = (name, f) => {
    const was = W[name];
    W[name] = (x, z, ...a) => (m.at(x, z) ? f(x, z, ...a) : was(x, z, ...a));
  };
  const at = (x, z) => G(x - m.x, z - m.z);
  const groundAt = (x, z) => m.y + at(x, z).h;
  const deckAt = (x, z, y, reach = 1.6, pad = 0) => (y === undefined ? null : decks.under(x - m.x, z - m.z, y - m.y, reach, pad));
  const floorAt = (x, z, y) => {
    const g = groundAt(x, z), d = deckAt(x, z, y, 0), h = d ? d.h + m.y : -Infinity;
    return h > g ? h : g;
  };
  wrap('groundAt', groundAt);
  wrap('surfaceAt', groundAt);
  wrap('heightAt', groundAt);
  wrap('meshHeightAt', groundAt);
  wrap('floorAt', floorAt);
  wrap('standAt', floorAt);
  wrap('slopeAt', (x, z) => {
    const { sx, sz } = at(x, z);
    return { sx, sz, s: Math.hypot(sx, sz) };
  });
  wrap('seaAt', () => false);
  wrap('riverAt', () => false);
  wrap('deckAt', (x, z, y, reach, pad) => {
    const d = deckAt(x, z, y, reach, pad);
    return d && { ...d, h: d.h + m.y };
  });
  wrap('roadNear', () => null);
  wrap('inCity', () => false);
  wrap('biomeAt', () => m.id);
  wrap('zoneAt', () => m.id);
  const clamp = W.clampEdge;
  W.clampEdge = p => {
    if (!m.at(p.x, p.z)) return clamp(p);
    const e = half - 3; // the square's edge: one stays on the map
    p.x = Math.min(m.x + e, Math.max(m.x - e, p.x));
    p.z = Math.min(m.z + e, Math.max(m.z - e, p.z));
  };

  // the portals: one in the world, one where one steps out of it, back to beside the first
  const arrive = m.toWorld(cfg.arrive.x, cfg.arrive.y);
  const pIn = { id: m.id + '_in', dun: m.id, name: m.name, sub: m.sub, x: cfg.portal.x, z: cfg.portal.z, r: PORTAL_R };
  pIn.y = W.groundAt(pIn.x, pIn.z);
  const pOut = { id: m.id + '_out', dun: m.id, name: cfg.portal.at, x: arrive.x, z: arrive.z - 8, r: PORTAL_R };
  pOut.y = W.groundAt(pOut.x, pOut.z);
  pIn.to = { x: arrive.x, z: arrive.z, yaw: Math.PI };
  pOut.to = { x: pIn.x, z: pIn.z + 6, yaw: 0 };
  W.portals.push(pIn, pOut);
  homeWay(W, cfg.key, pOut, arrive); // (the island's twin of it stands by Город Надежды: one who comes from there stands at `arrive`)
  if (W.clearVeg) W.clearVeg({ minX: pIn.x - 8, maxX: pIn.x + 8, minZ: pIn.z - 8, maxZ: pIn.z + 8 });

  // the hub: the city's safe place, where one who dies here comes back when the nearest safe place is the rule (SPAWN=city on a server)
  m.hub = { id: m.id, name: m.name, x: arrive.x, z: arrive.z, yaw: Math.PI };
  W.hubs.push(m.hub);
  streets(W, m, decks.list);
  walks(W, m);
  neonWay(W, cfg.key, arrive, W.roads.filter(r => r.real === m.id)); // (the ring to Neon City, beside where one steps out, off the streets)
}

// The streets the traffic drives (shared/gta/traffic.js drives W.roads): those of DRIVE's kinds, a point every STREET_STEP m, on the
// ground or on their bridge's deck, one-way where OpenStreetMap says so. city: true keeps the old world's road makers off them (the
// billboards and ramps, the big map's and the scene's road drawing: client/real-city-scene.js draws the city's own); real: its city.
const DRIVE = ['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'living_street'];
const STREET_STEP = 8; // m
/** @param {any} W @param {any} m @param {Deck[]} decks */
function streets(W, m, decks) {
  const D = m.map, deckOf = new Map(decks.map(d => [d.r, d]));
  D.r.forEach(([w, k, l, , ow], r) => {
    if (!DRIVE.includes(D.roadKinds[k])) return;
    const dk = deckOf.get(r), pts = [], hs = [], deck = [];
    if (dk) dk.xs.forEach((x, i) => (pts.push([m.x + x, m.z + dk.zs[i]]), hs.push(m.y + dk.hs[i]), deck.push(true)));
    else
      for (let i = 0; i + 1 < l.length; i += 2) {
        const x = l[i] / 10, z = -l[i + 1] / 10;
        if (pts.length) {
          const [px, pz] = pts[pts.length - 1], ax = px - m.x, az = pz - m.z, d = Math.hypot(x - ax, z - az), n = Math.ceil(d / STREET_STEP);
          for (let s = 1; s < n; s++) pts.push([m.x + ax + ((x - ax) * s) / n, m.z + az + ((z - az) * s) / n]);
        }
        pts.push([m.x + x, m.z + z]);
      }
    if (pts.length < 2) return;
    if (!dk) for (const p of pts) (hs.push(W.groundAt(p[0], p[1])), deck.push(false));
    const tan = pts.map((p, i) => {
      const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    });
    W.roads.push({ id: m.key + r, w: w / 10, pts, tan, hs, deck, city: true, real: m.id, oneway: ow });
  });
}

// The people's walks (shared/sim/people.js): along one pavement of a stretch of a street — WALK_LEN m of it at most — and back the
// same way: nobody walks across the street in the middle of it. A pavement is a walk only where it is one: no wall on it, and
//   not on another street's asphalt for longer than CROSS m in one go (it crosses the side streets it meets, it does not run down
//   the other half of an avenue drawn as two streets) or for more than ON of its length;
//   not on the rails (a tram line down the middle of an avenue);
//   not between the two halves of an avenue: for a one-way street, the side another one-way street runs along within PAIR m.
// (Round both pavements with a crossing at each end of the stretch, half of the people in Minsk were on the asphalt at any moment,
// and half of those were walking along it: down the middle of the avenues.) W.peds: how many walk in the city.
const WALK_LEN = 120; // m
const CROSS = 30; // m: the longest way over other streets' asphalt in one go (a wide avenue crossed)
const ON = 0.4; // the share of a walk that may lie on other streets' asphalt (short walks between two crossings)
const RAIL = 1.6; // m: half the width of a track, the room a tram takes
const LANE_CELL = 32; // m: the grid the streets' pieces are looked up in
/** @param {any} W @param {any} m */
function walks(W, m) {
  const D = m.map, side = (w, sd) => (w / 20 + m.pavement / 2) * sd;
  // the asphalt and the rails, as pieces [ax, az, bx, bz, half width, the street's number (-1 a rail), one way, its kind] in a grid
  const grid = new Map(), key = (x, z) => Math.floor(x / LANE_CELL) * 100003 + Math.floor(z / LANE_CELL);
  const lay = (l, half, r, ow, kind) => {
    for (let i = 0; i + 3 < l.length; i += 2) {
      const ax = l[i] / 10, az = -l[i + 1] / 10, bx = l[i + 2] / 10, bz = -l[i + 3] / 10, n = Math.ceil(Math.hypot(bx - ax, bz - az) / LANE_CELL) || 1;
      for (let s = 0; s < n; s++) {
        const p = [ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n, ax + ((bx - ax) * (s + 1)) / n, az + ((bz - az) * (s + 1)) / n, half, r, ow, kind];
        for (const c of new Set([key(p[0], p[1]), key(p[2], p[3])])) (grid.get(c) || grid.set(c, []).get(c)).push(p);
      }
    }
  };
  D.r.forEach(([w, k, l, , ow], r) => DRIVE.includes(D.roadKinds[k]) && lay(l, w / 20, r, ow, k));
  for (const [, l] of D.rail) lay(l, RAIL, -1, 0, -1);
  // What lies at a point of a pavement (x, z: local metres, z south) of the street `self`, of kind `kind`, that runs along (tx, tz)
  // with its middle `o` m to the pavement's right (o < 0: to its left): on — asphalt or rails of another street under it; pair —
  // a one-way street of the same kind runs the same line further out on this side, within PAIR m of the street's middle
  const at = (x, z, self, kind, tx, tz, o) => {
    const cx = x + tz * o, cz = z - tx * o, sg = Math.sign(o);
    let on = false, pair = false;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const [ax, az, bx, bz, half, r, ow, kd] of grid.get(key(x + i * LANE_CELL, z + j * LANE_CELL)) || []) {
          if (r === self) continue;
          const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
          let t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
          if (Math.hypot(x - ax - dx * t, z - az - dz * t) < half) on = true;
          if (!ow || kd !== kind || Math.abs(dx * tx + dz * tz) < 0.8 * Math.sqrt(L2)) continue;
          t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cz - az) * dz) / L2));
          const vx = ax + dx * t - cx, vz = az + dz * t - cz, d = Math.hypot(vx, vz);
          if (d < PAIR && (vx * -tz + vz * tx) * sg > 0.85 * d) pair = true;
        }
    return { on, pair };
  };
  D.r.forEach(([w, k, l, br, ow], r) => {
    if (br || !DRIVE.includes(D.roadKinds[k])) return;
    const line = [];
    for (let i = 0; i + 1 < l.length; i += 2) line.push([l[i] / 10, -l[i + 1] / 10]);
    // (cut into stretches of at most WALK_LEN m)
    let run = 0, part = [line[0]];
    const parts = [];
    for (let i = 1; i < line.length; i++) {
      run += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      part.push(line[i]);
      if (run >= WALK_LEN || i === line.length - 1) (parts.push(part), (part = [line[i]]), (run = 0));
    }
    for (const P of parts) {
      if (P.length < 2) continue;
      for (const sd of [1, -1]) {
        // the pavement's middle line on this side, o m to the left of the way ((-tz, tx): + left), local metres
        const o = side(w, sd), S = P.map((p, i) => {
          const a = P[Math.max(i - 1, 0)], b = P[Math.min(i + 1, P.length - 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          return [p[0] - ((b[1] - a[1]) / L) * o, p[1] + ((b[0] - a[0]) / L) * o];
        });
        let len = 0, on = 0, go = 0, pair = 0, n = 0, ok = true;
        for (let i = 0; i + 1 < S.length && ok; i++) {
          const a = S[i], b = S[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / d, tz = (b[1] - a[1]) / d;
          len += d;
          for (let t = 0; t <= d && ok; t += 2) {
            const x = a[0] + tx * t, z = a[1] + tz * t, q = at(x, z, r, k, tx, tz, o);
            n++;
            if (q.on) (on++, (go += 2));
            else go = 0;
            if (ow && q.pair) pair++;
            ok = go <= CROSS && !W.col.blocked(m.x + x, m.z + z);
          }
        }
        if (!ok || 2 * len < 30 || on > ON * n || pair > 0.6 * n) continue;
        // (there and back: the same points the other way, the two ends once each)
        const pts = [...S, ...S.slice(1, -1).reverse()].map(p => [m.x + p[0], m.z + p[1]]);
        const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        W.pedLoops.push({ group: m.id, cx, cz, pts });
      }
    }
  });
  W.peds[m.id] = m.peds;
}

// The ground: the heights at the corners of `step` m cells (map.ground, decimetres over m.y, rows north to south), two triangles
// a cell split along the same diagonal as the old world's terrain (shared/world/ground.js) and as client/real-city-scene.js draws them.
// Without heights (an old map) it is flat. x, z: metres from the map's middle (x east, z south); returns the height and its slope along x, z.
function ground(map, half) {
  const g = map.ground;
  if (!g) return () => ({ h: 0, sx: 0, sz: 0 });
  const S = g.step, N = g.n, H = g.h;
  const gh = (i, j) => H[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))] / 10;
  return (x, z) => {
    const gx = (x + half) / S, gz = (z + half) / S, i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
    if (fx + fz <= 1) {
      const h00 = gh(i, j), sx = (gh(i + 1, j) - h00) / S, sz = (gh(i, j + 1) - h00) / S;
      return { h: h00 + sx * S * fx + sz * S * fz, sx, sz };
    }
    const h11 = gh(i + 1, j + 1), sx = (h11 - gh(i, j + 1)) / S, sz = (h11 - gh(i + 1, j)) / S;
    return { h: h11 - sx * S * (1 - fx) - sz * S * (1 - fz), sx, sz };
  };
}

// The bridges: the streets OpenStreetMap marks as one (map.r's 4th field: what it crosses). A deck runs straight in height from the
// ground at one end to the ground at the other, DECK_UP over them, and rises over what it crosses by LIFT (less on a short one:
// GRADE): up a ramp over the first and the last RAMP share of its length, level between (the approaches OSM does not mark). Never
// lower than DECK_UP over the ground.
// under() finds the deck one stands on (as W.deckAt in shared/world/ground.js: the highest not higher than y + reach; pad: look this far
// past its edges).
const DECK_UP = 0.3; // m: a deck's top over the ground at its ends
const LIFT = [0, 0, 10, 2]; // m by what it crosses: -, water (none: a bridge over the river runs level from bank to bank), a street (a bus passes under), something else
const RAMP = 0.35; // the share of a deck's length its ramp takes at either end (an S-curve: no kink at its foot or at its top)
const GRADE = 0.65; // rise per metre: the steepest its ramp may be at its middle — a short bridge is lifted less (16 m of it lifted 10 m were a wall across the street)
const DECK_CELL = 16; // m: the grid the decks' pieces are looked up in
const DECK_STEP = 4; // m: the longest piece of a deck
const FOOTWAYS = ['footway', 'path', 'cycleway', 'steps']; // (their bridges have no pavement: the deck is the path)
/** @typedef {{r: number, hs: number[], xs: number[], zs: number[], foot: boolean, road: number, half: number, halfL: number, halfR: number, innerL: boolean, innerR: boolean}} Deck */
// (road: half the asphalt; halfL, halfR: from the middle to the parapet on the left, on the right, the pavement in; innerL / innerR:
// the avenue's other half runs on its own bridge beside it on that side — the deck reaches over to meet it, no pavement, no parapet)
/** @param {{map: any, pavement: number, hAt: (x: number, y: number) => number}} m */
function bridges(m) {
  /** @type {Deck[]} */
  const list = [];
  const grid = new Map(), D = m.map;
  const key = (x, z) => Math.floor(x / DECK_CELL) * 100000 + Math.floor(z / DECK_CELL);
  D.r.forEach(([w, k, l, br], r) => {
    if (!br) return;
    // (a point every DECK_STEP m at least: the ramps bend the deck between OSM's points)
    const xs = [l[0] / 10], zs = [-l[1] / 10], run = [0];
    for (let i = 2; i < l.length; i += 2) {
      const x = l[i] / 10, z = -l[i + 1] / 10, px = xs[xs.length - 1], pz = zs[zs.length - 1], d = Math.hypot(x - px, z - pz);
      const k = Math.max(1, Math.ceil(d / DECK_STEP));
      for (let s = 1; s <= k; s++) {
        xs.push(px + ((x - px) * s) / k);
        zs.push(pz + ((z - pz) * s) / k);
        run.push(run[run.length - 1] + d / k);
      }
    }
    const n = xs.length;
    const L = run[n - 1] || 1, h0 = m.hAt(xs[0], -zs[0]), h1 = m.hAt(xs[n - 1], -zs[n - 1]);
    const ease = (/** @type {number} */ u) => (u >= 1 ? 1 : u * u * (3 - 2 * u));
    const up = Math.min(LIFT[br], (GRADE * RAMP * L) / 1.5); // (the S-curve is 1.5 times as steep at its middle as on the average)
    const lift = (/** @type {number} */ t) => up * ease(Math.min(t, 1 - t) / RAMP);
    const hs = xs.map((x, i) => Math.max(h0 + ((h1 - h0) * run[i]) / L + lift(run[i] / L), m.hAt(x, -zs[i])) + DECK_UP);
    const foot = FOOTWAYS.includes(D.roadKinds[k]), half = w / 20 + (foot ? 0.3 : m.pavement);
    const deck = { r, hs, xs, zs, foot, road: w / 20, half, halfL: half, halfR: half, innerL: false, innerR: false };
    list.push(deck);
    for (let i = 0; i + 1 < n; i++) {
      const seen = new Set(), steps = Math.ceil(Math.hypot(xs[i + 1] - xs[i], zs[i + 1] - zs[i]) / (DECK_CELL / 2)) + 1;
      for (let s = 0; s <= steps; s++) {
        const x = xs[i] + ((xs[i + 1] - xs[i]) * s) / steps, z = zs[i] + ((zs[i + 1] - zs[i]) * s) / steps;
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++) {
            const k = key(x + a * DECK_CELL, z + b * DECK_CELL);
            if (seen.has(k)) continue;
            seen.add(k);
            if (!grid.has(k)) grid.set(k, []);
            grid.get(k).push([deck, i]);
          }
      }
    }
  });
  pair(list);
  return {
    list,
    under(/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ y, /** @type {number} */ reach, /** @type {number} */ pad) {
      let best = null;
      for (const [d, i] of grid.get(key(x, z)) || []) {
        const ax = d.xs[i], az = d.zs[i], sx = d.xs[i + 1] - ax, sz = d.zs[i + 1] - az, ll = sx * sx + sz * sz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * sx + (z - az) * sz) / ll)), L = Math.sqrt(ll), tx = sx / L, tz = sz / L;
        const off = (x - ax) * -tz + (z - az) * tx; // + to the left
        const half = off > 0 ? d.halfL : d.halfR;
        if (Math.abs(off) > half + pad || (t >= 1 && i < d.xs.length - 2)) continue;
        // (before this span's start the point is the span's before it, if it is really over that one: past its end as
        // well — the joint's own line, the outer side of a bend — it was nobody's, a slit in the deck: shared/world/ground.js)
        if (t <= 0 && i > 0) {
          const px = ax - d.xs[i - 1], pz = az - d.zs[i - 1];
          if ((x - d.xs[i - 1]) * px + (z - d.zs[i - 1]) * pz < px * px + pz * pz) continue;
        }
        const h = d.hs[i] + (d.hs[i + 1] - d.hs[i]) * t;
        if (h > y + reach) continue;
        if (!best || h > best.h) best = { h, off, half, tx, tz };
      }
      return best;
    },
  };
}

// The avenue's two halves on two bridges side by side (OSM draws a divided street as two ways): each is checked at a quarter, a half
// and three quarters of its length — the other one beside it there (not ahead), on the same side, within PAIR m — and then each
// deck reaches over to the middle between them on that side, so one wide deck carries both, with no pavement or parapet between.
const PAIR = 30; // m: two decks' middles at most this far apart are one street
/** @param {Deck[]} list */
function pair(list) {
  for (const a of list) {
    if (a.foot) continue;
    const n = a.xs.length;
    for (const b of list) {
      if (b === a || b.foot) continue;
      let side = 0, gap = 0, ok = true;
      for (const f of [0.25, 0.5, 0.75]) {
        const i = Math.round((n - 1) * f), p = Math.max(i - 1, 0), q = Math.min(i + 1, n - 1);
        let tx = a.xs[q] - a.xs[p], tz = a.zs[q] - a.zs[p];
        const L = Math.hypot(tx, tz) || 1;
        tx /= L;
        tz /= L;
        let bd = Infinity, bx = 0, bz = 0;
        for (let j = 0; j < b.xs.length; j++) {
          const d = (b.xs[j] - a.xs[i]) ** 2 + (b.zs[j] - a.zs[i]) ** 2;
          if (d < bd) (bd = d), (bx = b.xs[j] - a.xs[i]), (bz = b.zs[j] - a.zs[i]);
        }
        const d = Math.sqrt(bd), off = bx * -tz + bz * tx; // + to the left
        if (d > PAIR || Math.abs(off) < d * 0.85 || (side && Math.sign(off) !== side)) ok = false;
        side = Math.sign(off);
        gap += Math.abs(off) / 3;
      }
      if (!ok || !side) continue;
      const half = Math.max(gap / 2, a.road);
      if (side > 0 && (!a.innerL || half < a.halfL)) (a.innerL = true), (a.halfL = half);
      if (side < 0 && (!a.innerR || half < a.halfR)) (a.innerR = true), (a.halfR = half);
    }
  }
}

// A house's walls as boxes: its footprint (an outer ring and holes, decimetres) is filled on a `cell` m grid by scanlines (a row's
// crossings with the rings, paired: inside between the 1st and the 2nd, the 3rd and the 4th…), and a run that goes on the same in the
// next rows grows down into one box (as the dungeons' walls).
function walls(rings, m, solids, top) {
  const c = m.cell;
  let y0 = Infinity, y1 = -Infinity, x0 = Infinity;
  for (const r of rings)
    for (let i = 0; i < r.length; i += 2) {
      x0 = Math.min(x0, r[i] / 10);
      y0 = Math.min(y0, r[i + 1] / 10);
      y1 = Math.max(y1, r[i + 1] / 10);
    }
  // (one grid for the whole map: two houses wall to wall share its lines, so no gap opens between their boxes)
  x0 = Math.floor(x0 / c) * c;
  y0 = Math.floor(y0 / c) * c;
  y1 = Math.ceil(y1 / c) * c;
  const open = new Map(); // "i0,i1" → the box still growing (rows go from the north down)
  const close = b => {
    const w = m.toWorld(x0 + b.i0 * c, y1 - b.j0 * c), e = m.toWorld(x0 + (b.i1 + 1) * c, y1 - (b.j1 + 1) * c);
    solids.add({ minX: w.x, maxX: e.x, minZ: w.z, maxZ: e.z, small: false, top });
  };
  const rows = Math.ceil((y1 - y0) / c);
  for (let j = 0; j <= rows; j++) {
    const runs = new Set();
    if (j < rows) {
      const y = y1 - (j + 0.5) * c, xs = [];
      for (const r of rings)
        for (let i = 0, n = r.length; i < n; i += 2) {
          const ax = r[i] / 10, ay = r[i + 1] / 10, k = (i + 2) % n, bx = r[k] / 10, by = r[k + 1] / 10;
          if (ay > y !== by > y) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
        }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const i0 = Math.round((xs[k] - x0) / c), i1 = Math.round((xs[k + 1] - x0) / c) - 1;
        if (i1 >= i0) runs.add(i0 + ',' + i1);
      }
    }
    for (const [key, b] of open)
      if (!runs.has(key)) {
        close(b);
        open.delete(key);
      }
    for (const key of runs) {
      if (open.has(key)) open.get(key).j1 = j;
      else {
        const [i0, i1] = key.split(',').map(Number);
        open.set(key, { i0, i1, j0: j, j1: j });
      }
    }
  }
}
