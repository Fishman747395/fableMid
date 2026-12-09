// Neon City as a map of the game (its numbers: config/neon.js NEON; the map `neon` of island.js loadMap, played alone):
// the cyberpunk city's first cut, the greybox. A square of streets laid out from two avenues that cross at its middle,
// blocks of houses between them (a podium on the lot, a tower set back over it, the landmark in the middle block),
// back alleys and cuts through the blocks, a walkway over the north-south avenue's east pavement with a stair at each
// end, the plaza one comes in at by the south wall with the rings back to Город Надежды, Warsaw and Minsk, a wall all round.
// A map of its own as the mine is (mine-map.js): an island's shell (a flat land deep under it, never seen) with the
// city laid over it: inside the city's square the ground is the city's.
//   W.neon      {name, y, half, storey, wall, streets, lots, houses, plaza, deck, alleys}: the plan as the page draws it
//               (client/neon-view.js). streets: [{a, b, mid, kind, along, road, walk}] (`along` 'x': it runs along x, its
//               band [a, b] across z; 'z' the other way); houses: [{x0, z0, x1, z1, podium, tower: {x0, z0, x1, z1} |
//               null, n, h, tint, seed, mega?}] (n: storeys in all, h: m); deck: {x0, x1, z0, z1, top, thick, stairs:
//               [{x0, x1, z0, z1, top}], posts: [{x, z}], rails: [{x0, x1, z0, z1}]}
//   W.hour      the hour its sky stands at, whatever the look (client/day-clock.js)
//   W.portals   its rings back: to the island (`map` 'island', `key` 'neon-hope': its twin stands by the island's pair to
//               Warsaw and Minsk, map-ways.js islandWays) and to the old world (`map` 'world', `key` 'neon-warsaw',
//               'neon-minsk': their twins stand in those cities, map-ways.js neonWay)
//   W.start, W.carStart, W.cars   where one comes in: before the rings, looking north at the city; her car beside her
// Walls: every house its lot (one box of W.solids of any height), the city's wall, the walkway's posts; the walkway a
// box that hangs (`base`, grid.js: walked on and under), its rails boxes that hang on it, its stairs boxes with a top.
// Plain functions of a seed: no DOM, no three.js, no Math.random, no clock.
import { NEON as N } from './config/neon.js';
import { MAP_WAYS } from './config/map-ways.js';
import { SparseGrid, Collision } from './grid.js';
import { rng } from './noise.js';
import { hypot, PI } from './worldgen/det.js';
import { underShell, bareRest } from './under-shell.js';

/** @typedef {{a:number, b:number, kind:string, mid?:number}} Cut */

/**
 * One way's cuts from wall to wall: the avenue across the middle, then blocks and streets out to the wall either side.
 * [{a, b, kind: 'avenue' | 'street' | 'block', mid?}] in order. @param {() => number} luck
 */
function cuts(luck) {
  const A = N.avenue, S = N.street, lim = N.half - N.wall.t, av = A.road + A.walk, sw = 2 * (S.road + S.walk);
  /** @type {Cut[]} */
  const out = [{ a: -av, b: av, kind: 'avenue', mid: 0 }];
  for (const e of [1, -1]) {
    let s = av;
    while (s < lim - 1e-6) {
      let L = N.block[0] + luck() * (N.block[1] - N.block[0]);
      if (lim - (s + L) < N.block[0] + sw) L = lim - s; // (the last block takes what is left to the wall)
      out.push(e > 0 ? { a: s, b: s + L, kind: 'block' } : { a: -(s + L), b: -s, kind: 'block' });
      s += L;
      if (s >= lim - 1e-6) break;
      out.push(e > 0 ? { a: s, b: s + sw, kind: 'street', mid: s + sw / 2 } : { a: -(s + sw), b: -s, kind: 'street', mid: -(s + sw / 2) });
      s += sw;
    }
  }
  return out.sort((p, q) => p.a - q.a);
}

/** Lots along [p0, p1]: [from, to] each, an alley left after some. @param {() => number} luck */
function lotsAlong(p0, p1, luck) {
  const [lo, hi] = N.lot, out = [];
  let s = p0;
  while (p1 - s >= lo - 1e-6) {
    let w = lo + luck() * (hi - lo);
    if (p1 - s - w < lo) w = p1 - s; // (the last of a row takes what is left)
    out.push([s, s + w]);
    s += w;
    if (p1 - s > N.alley + lo && luck() < N.alleys) s += N.alley;
  }
  return out;
}

/** Neon City of a seed, as a map of the game: the same from the same seed. */
export function buildNeon(seed = N.seed) {
  const { W, G } = underShell(seed, N.edge, N.deep);
  const luck = rng((seed * 2654435761) ^ 0x6e30), Y = N.y, H = N.half, T = N.wall.t, lim = H - T;
  const xs = cuts(luck), zs = cuts(luck);

  // ---- the streets: each band of a cut from wall to wall the other way
  /** @type {any[]} */
  const streets = [];
  for (const [list, along] of /** @type {[Cut[], string][]} */ ([[zs, 'x'], [xs, 'z']]))
    for (const c of list) if (c.kind !== 'block') streets.push({ a: c.a, b: c.b, mid: c.mid, kind: c.kind, along, ...(c.kind === 'avenue' ? N.avenue : N.street) });

  // ---- the blocks: the plaza one comes in at (east of the north-south avenue, at the south wall), the middle block
  // (north-east of the crossing: the landmark), the rest cut into rows of lots
  const xb = xs.filter(c => c.kind === 'block'), zb = zs.filter(c => c.kind === 'block');
  const av = N.avenue.road + N.avenue.walk;
  const plazaX = xb.find(c => Math.abs(c.a - av) < 1e-6), plazaZ = zb[zb.length - 1];
  const midX = plazaX, midZ = zb.find(c => Math.abs(c.b + av) < 1e-6);
  const plaza = { x0: plazaX.a, x1: plazaX.b, z0: plazaZ.a, z1: plazaZ.b };
  const houses = [], alleys = [];
  const storeys = (cx, cz) => {
    const k = 1 - Math.min(1, hypot(cx, cz) / H), [lo, hi] = N.tower;
    let n = (lo + (hi - lo) * Math.pow(k, 1.3)) * (0.6 + 0.8 * luck());
    if (luck() < N.spires) n *= N.spire;
    return Math.max(3, Math.round(n));
  };
  const house = (x0, z0, x1, z1) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, bare = luck() < N.bare, P = N.podium;
    const podium = bare ? 0 : P[0] + Math.floor(luck() * (P[1] - P[0] + 1)), sb = N.setback[0] + luck() * (N.setback[1] - N.setback[0]);
    const up = storeys(cx, cz), set = podium > 0 && Math.min(x1 - x0, z1 - z0) > 2 * sb + 8;
    const n = (set ? podium : 0) + up;
    houses.push({ x0, z0, x1, z1, y: Y, podium: set ? podium : 0, tower: set ? { x0: x0 + sb, z0: z0 + sb, x1: x1 - sb, z1: z1 - sb } : null, n, h: n * N.storey, tint: Math.floor(luck() * 8), seed: Math.floor(luck() * 997) });
  };
  for (const bx of xb)
    for (const bz of zb) {
      if (bx === plazaX && bz === plazaZ) continue;
      if (bx === midX && bz === midZ) {
        // the landmark: one house on the whole block but a margin round it, its tower far over all the others
        const m = 6, sb = 9, x0 = bx.a + m, x1 = bx.b - m, z0 = bz.a + m, z1 = bz.b - m;
        houses.push({ x0, z0, x1, z1, y: Y, podium: 4, tower: { x0: x0 + sb, z0: z0 + sb, x1: x1 - sb, z1: z1 - sb }, n: N.mega, h: N.mega * N.storey, tint: 7, seed: 1, mega: true });
        continue;
      }
      // (the lots run along the block's longer side; across it, two rows back to back with a back alley when deep)
      const alongX = bx.b - bx.a >= bz.b - bz.a, [p0, p1] = alongX ? [bx.a, bx.b] : [bz.a, bz.b], [q0, q1] = alongX ? [bz.a, bz.b] : [bx.a, bx.b];
      const rows = q1 - q0 > N.twoRows ? [[q0, (q0 + q1) / 2 - N.alley / 2], [(q0 + q1) / 2 + N.alley / 2, q1]] : [[q0, q1]];
      if (rows.length === 2) alleys.push(alongX ? { x0: p0, x1: p1, z0: rows[0][1], z1: rows[1][0] } : { x0: rows[0][1], x1: rows[1][0], z0: p0, z1: p1 });
      for (const [r0, r1] of rows) {
        const lots = lotsAlong(p0, p1, luck);
        lots.forEach(([s0, s1], i) => {
          if (alongX) house(s0, r0, s1, r1);
          else house(r0, s0, r1, s1);
          const next = lots[i + 1];
          if (next && next[0] - s1 > 0.5) alleys.push(alongX ? { x0: s1, x1: next[0], z0: r0, z1: r1 } : { x0: r0, x1: r1, z0: s1, z1: next[0] });
        });
      }
    }

  // ---- inside the city's square the ground is the city's, flat (the land of the shell lies deep under it, unseen)
  const here = (x, z) => Math.abs(x) <= H && Math.abs(z) <= H;
  const wrap = (name, f) => {
    const was = W[name];
    W[name] = (x, z, ...a) => (here(x, z) ? f(x, z) : was(x, z, ...a));
  };
  for (const name of ['groundAt', 'surfaceAt', 'floorAt', 'standAt']) wrap(name, () => Y);
  wrap('slopeAt', () => ({ sx: 0, sz: 0, s: 0 }));
  wrap('seaAt', () => false);
  wrap('deckAt', () => null);
  wrap('roadNear', () => null);
  wrap('roadClear', () => true);
  wrap('biomeAt', () => 'city');
  wrap('zoneAt', () => 'neon');
  wrap('inCity', () => true); // (a city of houses: no lawn of the island, no fireflies, client/grass.js, birds.js)
  W.clearVeg({ minX: -H, maxX: H, minZ: -H, maxZ: H }); // (no plant of the land in it)

  // ---- the walls: every house its lot, the city's wall all round
  W.solids = new SparseGrid(16);
  W.col = new Collision(W.solids, { cell: W.VC, get: W.vegCell });
  for (const h of houses) W.solids.add({ minX: h.x0, maxX: h.x1, minZ: h.z0, maxZ: h.z1, small: false });
  for (const [x0, z0, x1, z1] of [[-H, -H, H, -lim], [-H, lim, H, H], [-H, -lim, -lim, lim], [lim, -lim, H, lim]]) W.solids.add({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, small: false });

  // ---- the walkway over the north-south avenue's east pavement: its stairs within the blocks' stretches (never in a
  // street that crosses it), its posts at the pavement's outer edge along the blocks, its rails along both sides
  const D = N.deck, walk = N.avenue.road + N.avenue.walk, dx1 = walk - 0.3, dx0 = dx1 - D.w, steps = Math.round(D.top / D.rise), run = steps * D.run;
  const blockAt = z => zb.find(c => z >= c.a && z <= c.b) || zb.reduce((p, c) => (Math.abs((c.a + c.b) / 2 - z) < Math.abs((p.a + p.b) / 2 - z) ? c : p));
  const nb = blockAt(D.from), sbk = blockAt(D.to), from = nb.a + 2 + run, to = sbk.b - 2 - run, top = Y + D.top;
  const deck = { x0: dx0, x1: dx1, z0: from, z1: to, top, thick: D.thick, stairs: /** @type {any[]} */ ([]), posts: /** @type {any[]} */ ([]), rails: /** @type {any[]} */ ([]) };
  W.solids.add({ minX: dx0, maxX: dx1, minZ: from, maxZ: to, base: top - D.thick, top, small: false });
  for (let k = 1; k <= steps; k++) {
    const t = Y + k * D.rise, n0 = from - (steps - k + 1) * D.run, s1 = to + (steps - k + 1) * D.run;
    for (const st of [{ x0: dx0, x1: dx1, z0: n0, z1: n0 + D.run, top: t }, { x0: dx0, x1: dx1, z0: s1 - D.run, z1: s1, top: t }]) {
      deck.stairs.push(st);
      W.solids.add({ minX: st.x0, maxX: st.x1, minZ: st.z0, maxZ: st.z1, top: st.top, small: false });
    }
  }
  for (const c of zb)
    for (let z = Math.max(c.a, from) + D.every / 2; z < Math.min(c.b, to) - 2; z += D.every) {
      const x = dx1 - D.post / 2;
      deck.posts.push({ x, z });
      W.solids.add({ minX: x - D.post / 2, maxX: x + D.post / 2, minZ: z - D.post / 2, maxZ: z + D.post / 2, small: true });
    }
  for (const [x0, x1] of [[dx0, dx0 + 0.1], [dx1 - 0.1, dx1]]) {
    deck.rails.push({ x0, x1, z0: from, z1: to });
    W.solids.add({ minX: x0, maxX: x1, minZ: from, maxZ: to, base: top, top: top + D.rail, small: true });
  }

  // ---- the plaza: the rings back by its south edge (to Город Надежды in the middle, Minsk and Warsaw either side), she
  // before them looking north, her car beside her
  const Q = N.plaza, px = (plaza.x0 + plaza.x1) / 2, rz = plaza.z1 - Q.in, north = PI;
  const ring = (from, map, name, x) => ({ id: `${N.key}-${from}_${map}_in`, key: `${N.key}-${from}`, map, name, x, z: rz, y: Y, r: MAP_WAYS.r, yaw: north, to: { x, z: rz - MAP_WAYS.out, yaw: north } });
  const named = k => (MAP_WAYS.cities.find(c => c.key === k) || { name: '' }).name;
  W.portals.push(ring('hope', 'island', MAP_WAYS.home, px), ring('warsaw', 'world', named('warsaw'), px + Q.apart), ring('minsk', 'world', named('minsk'), px - Q.apart));
  W.start = { x: px, z: rz - Q.ahead, yaw: north, name: N.name, dummies: false };
  W.carStart = { x: px + Q.car, z: rz - Q.ahead, yaw: north };
  W.cars = [{ type: 'sport', color: 0x1fd1ff, x: W.carStart.x, z: W.carStart.z, yaw: north, starter: true }];
  W.riseAt = () => W.start; // (fallen, she rises at the plaza)
  W.hour = N.hour;

  W.neon = { name: N.name, y: Y, half: H, storey: N.storey, wall: { t: T, h: N.wall.h }, streets, houses, alleys, plaza, deck };
  bareRest(W, G); // (the island's shell: what its drawers and systems ask, all of it none here)
  return W;
}
