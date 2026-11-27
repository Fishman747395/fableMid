// A real city's trees (Warsaw's, Minsk's: shared/world/real-city.js), handed to the map's trees (shared/trees.js
// W.trees.plant), so that the page draws them as every other tree of the game (client/trees.js): a park is a wood,
// a tree every CITY_TREES.park m on a grid of its own, each moved a little from its point; a street with cars has a
// row of trees along each pavement's outer edge. None on a way, none by a bridge, none in the water, none in a house.
// The numbers: CITY_TREES (config/city-trees.js). Plain functions of the world: no DOM, no three.js, no Math.random.
import { hash2 } from '../noise.js';
import { TREES } from '../config/core.js';
import { CITY_TREES } from '../config/city-trees.js';

const RAIL_BED = 1.5; // m from a track's middle to its bed's edge (client/real-city-scene.js RAILS.bed: a tram's 1.4, a train's 1.5)
const NO_STREET_TREES = new Set(['footway', 'path', 'cycleway', 'steps', 'service', 'pedestrian', 'crossing']);

/** Plants the trees of every real city of the map. After growTrees (W.trees). @param {any} W */
export function plantCityTrees(W) {
  for (const m of W.realCities || []) W.trees.plant(cityTrees(W, m));
}

/**
 * The trees of one real city: [{x, z, kind, size, own}] in the world's metres.
 * @param {any} W @param {any} m  one of W.realCities (its map: decimetres, x east, y north)
 */
export function cityTrees(W, m) {
  const T = CITY_TREES, D = m.map, half = m.half, cell = T.cell, n = Math.ceil((2 * half) / cell);
  // where the ways run: a grid of cells over the city (local metres, y north), 1 where one does
  const ways = new Uint8Array(n * n);
  const mark = (x, y) => {
    const i = Math.floor((x + half) / cell), j = Math.floor((y + half) / cell);
    if (i >= 0 && j >= 0 && i < n && j < n) ways[j * n + i] = 1;
  };
  // a way's ribbon on the grid: points (local metres) a, b; hw m each side, and as far on past either end (a way's end is
  // round: the next way of a crossing goes on from it)
  const ribbon = (ax, ay, bx, by, hw) => {
    const L = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / L, ny = (bx - ax) / L;
    for (let d = -hw; d <= L + hw; d += cell / 2) for (let s = -hw; s <= hw + cell / 2; s += cell / 2) mark(ax + ((bx - ax) * d) / L + nx * Math.min(s, hw), ay + ((by - ay) * d) / L + ny * Math.min(s, hw));
  };
  // every way of the map (the footways too), and the Sim's own streets of the city (shared/world/real-city.js streets: a
  // bridge's runs on to where its ramps meet the ground, and TREES.deck m further each side: a tall tree by its deck would
  // stand through the road)
  // (each kept TREES.kerb clear of a tree's bark: its trunk's half more)
  const clear = TREES.kerb + TREES.trunk;
  for (const [w, , l] of D.r) for (let i = 0; i + 3 < l.length; i += 2) ribbon(l[i] / 10, l[i + 1] / 10, l[i + 2] / 10, l[i + 3] / 10, w / 20 + clear);
  // (and the rails: a tram's or a train's track and its bed, RAIL_BED m each side of its middle)
  for (const [, l] of D.rail) for (let i = 0; i + 3 < l.length; i += 2) ribbon(l[i] / 10, l[i + 1] / 10, l[i + 2] / 10, l[i + 3] / 10, RAIL_BED + clear);
  for (const rd of W.roads) {
    if (rd.real !== m.id) continue;
    const hw = rd.w / 2 + clear + (rd.deck.some(Boolean) ? TREES.deck : 0); // (deck: a flag a point; a bridge's ramps are its too)
    for (let i = 0; i + 1 < rd.pts.length; i++) ribbon(rd.pts[i][0] - m.x, m.z - rd.pts[i][1], rd.pts[i + 1][0] - m.x, m.z - rd.pts[i + 1][1], hw);
  }
  const onWay = (x, y) => ways[Math.floor((y + half) / cell) * n + Math.floor((x + half) / cell)] === 1;
  const water = D.water.map(rings => ({ rings, b: boxOf(rings[0]) }));
  const free = (x, y) => {
    if (Math.abs(x) > half - T.edge || Math.abs(y) > half - T.edge || onWay(x, y)) return false;
    if (water.some(q => x >= q.b[0] && x <= q.b[2] && y >= q.b[1] && y <= q.b[3] && inside(q.rings, x, y))) return false;
    const p = m.toWorld(x, y);
    return !W.col.blocked(p.x, p.z);
  };
  const out = [], seed = (m.id || 0) * 7919 + 11;
  const add = (x, y, list, k) => {
    const p = m.toWorld(x, y);
    out.push({ x: p.x, z: p.z, kind: pick(list, hash2(Math.round(x * 4), Math.round(y * 4), seed + k)), size: hash2(Math.round(x * 4), Math.round(y * 4), seed + k + 1), own: true });
  };
  // the parks: each its own grid, its points jittered by their own numbers
  const s = T.park;
  D.green.forEach((g, gi) => {
    const rings = g.slice(1), [x0, y0, x1, y1] = boxOf(rings[0]);
    for (let a = 0; x0 + (a + 0.5) * s < x1; a++)
      for (let b = 0; y0 + (b + 0.5) * s < y1; b++) {
        const x = x0 + (a + 0.5) * s + (hash2(a, b, gi) - 0.5) * s * T.jitter, y = y0 + (b + 0.5) * s + (hash2(b, a, gi + 7) - 0.5) * s * T.jitter;
        if (inside(rings, x, y) && free(x, y)) add(x, y, T.parks, 1);
      }
  });
  // along the streets with cars: a row at each pavement's outer edge
  const kinds = D.roadKinds;
  D.r.forEach(([w, k, l, br]) => {
    if (br || NO_STREET_TREES.has(kinds[k])) return;
    const off = w / 20 + m.pavement - T.kerb;
    let next = T.street / 2;
    for (let i = 0, run = 0; i + 3 < l.length; i += 2) {
      const ax = l[i] / 10, ay = l[i + 1] / 10, bx = l[i + 2] / 10, by = l[i + 3] / 10, L = Math.hypot(bx - ax, by - ay);
      if (!L) continue;
      const nx = -(by - ay) / L, ny = (bx - ax) / L;
      while (next <= run + L) {
        const u = (next - run) / L, x = ax + (bx - ax) * u, y = ay + (by - ay) * u;
        for (const sd of [-1, 1]) if (free(x + nx * off * sd, y + ny * off * sd)) add(x + nx * off * sd, y + ny * off * sd, T.streets, 3);
        next += T.street;
      }
      run += L;
    }
  });
  return out;
}

// the kind a share `u` (0..1) falls on in a list of [kind, share]
function pick(list, u) {
  let all = 0;
  for (const [, share] of list) all += share;
  let at = u * all;
  for (const [kind, share] of list) if ((at -= share) < 0) return kind;
  return list[list.length - 1][0];
}

// a ring's box (decimetres in, local metres out): [x0, y0, x1, y1]
function boxOf(r) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < r.length; i += 2) {
    x0 = Math.min(x0, r[i] / 10);
    x1 = Math.max(x1, r[i] / 10);
    y0 = Math.min(y0, r[i + 1] / 10);
    y1 = Math.max(y1, r[i + 1] / 10);
  }
  return [x0, y0, x1, y1];
}

// is a point (local metres) inside decimetre rings (even-odd)?
function inside(rings, x, y) {
  let n = false;
  for (const r of rings)
    for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) {
      const ax = r[i] / 10, ay = r[i + 1] / 10, bx = r[k] / 10, by = r[k + 1] / 10;
      if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) n = !n;
    }
  return n;
}
