// The trainee island, Росток, as a map of the game (numbers: config/noob.js NOOB; the map `noob` of island.js
// loadMap): a small island of its own where a new heroine begins and learns the game lesson by lesson (shared/noob.js),
// then sails from its pier to Город Надежды. It is an island as the big one is: a generated world (W.island: here a
// small one, made below by a few lines, not by the big island's generator) laid as the game's map by the island's own
// layers (island-land.js, island-roads.js, island-water.js, island-cover.js, forest.js, trees.js, island-kits.js), so
// it answers every question the big island answers and the page draws it with the island's drawers.
//   W.noob   {name, places: {key: {x, y, z, r, yaw}} (and `gate`: where the car's lesson ends), chest: {x, z, y}, pier: {x, z, yaw}: the pier's
//            seaward end and the way out to sea, ship: {x, z, y, yaw}}: what the lessons and the page ask of it
//   W.start, W.carStart   where the game begins: the landing camp on the beach
//   W.packs  the yard's dummies, the meadow's and the glade's weak ones, the camp's stronger ones, the boss
// The sea is all round: nobody walks or drives off it (island-water.js W.clampEdge; the car's the same).
// Plain functions of a seed: no DOM, no three.js, no Math.random, no clock; only + - * / and square roots (and the
// generator's own sin, cos, atan2) go into a place: the page and its server build the same island.
import { NOOB as N } from './config/noob.js';
import { LAND, BIOME } from './config/worldgen.js';
import { SPECIES, MON } from './config/bestiary.js';
import { DRILL } from './config/drill.js';
import { SparseGrid, Collision } from './grid.js';
import { makeNoise } from './noise.js';
import { sin, cos, atan2, hypot, TAU } from './worldgen/det.js';
import { freeSpot } from './map.js';
import { bareIsle, cover } from './island-cover.js';
import { land } from './island-land.js';
import { water } from './island-water.js';
import { roads } from './island-roads.js';
import { growForest } from './forest.js';
import { growTrees } from './trees.js';
import { kits } from './island-kits.js';
import { layNoobKits } from './noob-kits.js';

const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** The small world the island is made of: the same grids the big island's generator gives (worldgen/index.js). */
function generate(seed) {
  const g = { n: Math.round(N.size / N.cell) + 1, cell: N.cell, half: N.size / 2 }, n = g.n;
  const phase = N.lobes.map((_, i) => makeNoise(seed * 131 + 7)(i * 3.7 + 0.5, 0.5) * TAU);
  /** m from the middle to the shore along a bearing. */
  const shoreR = a => N.r * (1 + N.lobes.reduce((s, [k, amp], i) => s + amp * sin(k * a + phase[i]), 0));
  /** A place of the plan: a bearing and a share of the way to the shore. */
  const polar = (/** @type {number[]} */ [a, share]) => ({ x: sin(a) * shoreR(a) * share, z: cos(a) * shoreR(a) * share });
  const roll = makeNoise(seed * 131 + 11), wood = makeNoise(seed * 131 + 13), H = N.hill, hill = polar(H.at);
  const places = Object.entries(N.places).map(([key, p]) => ({ key, ...polar(p.at), r: p.r }));
  const h = new Float32Array(n * n), shore = new Float32Array(n * n), landOf = new Uint8Array(n * n), biome = new Uint8Array(n * n), forest = new Uint8Array(n * n);
  // the ring road's line (before the forest: no tree by it)
  const ring = [], R = N.road, turns = Math.round((TAU * N.r * R.share) / R.step);
  for (let i = 0; i <= turns; i++) {
    const a = ((i % turns) / turns) * TAU;
    ring.push([sin(a) * shoreR(a) * R.share, cos(a) * shoreR(a) * R.share]);
  }
  for (let iz = 0; iz < n; iz++)
    for (let ix = 0; ix < n; ix++) {
      const x = ix * g.cell - g.half, z = iz * g.cell - g.half, c = ix + iz * n, far = hypot(x, z), d = shoreR(atan2(x, z)) - far;
      shore[c] = d;
      if (d <= 0) {
        h[c] = Math.max(-N.sea.deep, d * N.sea.slope);
        continue;
      }
      const t = Math.min(1, d / N.beach.rise), up = t * (2 - t), at = hypot(x - hill.x, z - hill.z);
      h[c] = N.top * up + N.roll.m * roll(x / N.roll.wave, z / N.roll.wave) * up * up + H.h * smooth((H.r - at) / (H.r - H.top));
      landOf[c] = LAND.hope;
      biome[c] = h[c] < 1.2 ? BIOME.beach : BIOME.plain;
      // the wood: by a wide noise, none on the beach, by a place or by the road
      let f = smooth((wood(x / N.wood.wave, z / N.wood.wave) * 0.5 + 0.5 - N.wood.from) * N.wood.k + 0.5) * smooth((d - N.wood.shore / 2) / N.wood.shore);
      for (const p of places) f *= smooth((hypot(x - p.x, z - p.z) - p.r - 10) / 40);
      f *= smooth((Math.abs(far - shoreR(atan2(x, z)) * R.share) - N.wood.road) / 30);
      forest[c] = Math.round(f * 255);
      if (f > 0.5) biome[c] = BIOME.forest;
    }
  const G = {
    seed, g, h, shore, land: landOf, biome, forest, lake: new Uint8Array(n * n), level: new Float32Array(n * n), lakes: [],
    places: [], pois: [], wrecks: [], knolls: [], stops: [], issues: [], ways: [],
    // (no `packs`: the generator's own packs are what the big island's chests are hidden by, chests.js: none here)
    /** (the island's own, for its builder) */
    plan: { shoreR, polar, places, ring },
  };
  return G;
}

/** The trainee island of a seed, as a map of the game: the same from the same seed. */
export function buildNoob(seed = N.seed) {
  const G = /** @type {any} */ (generate(seed)), { places, ring, shoreR } = G.plan;
  const W = bareIsle(seed, G, N.edge);
  land(W, G);
  // the ring road: a dirt lane, its height the land's own, evened along it (a closed line: its ends meet)
  const raw = ring.map(p => W.heightAt(p[0], p[1])), m = ring.length - 1, E = N.road.even;
  const y = ring.map((_, i) => {
    let s = 0;
    for (let k = -E; k <= E; k++) s += raw[(((i + k) % m) + m) % m];
    return Math.max(1.2, s / (2 * E + 1));
  });
  G.ways.push({ id: 'ring', kind: 'lane', name: N.road.name, straight: true, parts: [{ pts: ring, y, deck: ring.map(() => 0) }] });
  roads(W, G);
  water(W, G);
  const P = Object.fromEntries(places.map(p => [p.key, p])), safe = ['camp', 'yard', 'garage'].map(k => P[k]);
  cover(W, G, safe); // (no creature is put, no tree grows where she lands, trains, and calls her car)
  W.solids = new SparseGrid(16);
  W.col = new Collision(W.solids, { cell: W.VC, get: W.vegCell });
  // the island's own edge: the sea all round (island-water.js keeps a body out of deep water; this, inside the square)
  const wade = W.clampEdge;
  W.clampEdge = p => {
    if (p.x < -N.edge) p.x = -N.edge;
    else if (p.x > N.edge) p.x = N.edge;
    if (p.z < -N.edge) p.z = -N.edge;
    else if (p.z > N.edge) p.z = N.edge;
    wade(p);
  };

  // ---- the places: each looks at the island's middle but the camp (at the yard) and the pier (out to sea)
  const ground = (x, z) => W.groundAt(x, z), look = (p, to) => atan2(to.x - p.x, to.z - p.z);
  for (const p of places) (p.y = ground(p.x, p.z)), (p.yaw = look(p, { x: 0, z: 0 }));
  P.camp.yaw = look(P.camp, P.yard);
  // the pier: on the line from the island's middle out through its place, where the kits lay it (noob-kits.js)
  const out = atan2(P.pier.x, P.pier.z);
  P.pier.yaw = out;

  // ---- where the game begins: in the camp, looking at the yard; her car to her right
  const at = (p, r, f) => ({ x: p.x - cos(p.yaw) * r + sin(p.yaw) * f, z: p.z + sin(p.yaw) * r + cos(p.yaw) * f });
  const s0 = at(P.camp, N.start.off[0], N.start.off[1]), s = freeSpot(W, s0.x, s0.z, 1, ground(s0.x, s0.z), 20) || s0;
  W.start = { x: s.x, z: s.z, yaw: P.camp.yaw, name: N.name };
  const car = { x: s.x - cos(P.camp.yaw) * N.start.car, z: s.z + sin(P.camp.yaw) * N.start.car };
  W.carStart = { x: car.x, z: car.z, yaw: P.camp.yaw };
  W.cars = [{ type: 'sport', color: 0xd93025, x: car.x, z: car.z, yaw: P.camp.yaw, starter: true }];
  W.riseAt = () => W.start; // (fallen, she rises in the camp)

  // ---- the creatures
  const K = N.packs, pack = (x, z, kind, o) => W.packs.push({ x, z, out: 0, city: 'noob', tier: SPECIES[kind].tier, kind, members: [], wait: 0, worth: K.worth, respawn: Math.max(0.1, K.back - MON.corpse), ...o });
  W.packs = [];
  W.packsLeft = 0;
  // the yard's dummies (as the drill line's: island-drill.js): they stand, strike nobody, give nothing
  const drill = [];
  for (const [kind, r, f] of K.yard) {
    const q = at(P.yard, r, f), yaw = look(q, W.start);
    drill.push({ kind, lv: 1, k: 1, x: q.x, z: q.z, yaw });
    pack(q.x, q.z, kind, { layer: 'drill', size: 1, stand: yaw, lv: 1, k: 1, hp: 1, respawn: Math.max(0.1, DRILL.back - MON.corpse), wake: 120, dummy: true });
  }
  W.drill = { list: drill };
  const round = (key, o) => {
    const p = P[key], { n: count, ring: far, kind, back, ...more } = o;
    for (let i = 0; i < count; i++) {
      const a = p.yaw + ((i + 0.5) / count) * TAU, x = p.x + sin(a) * far, z = p.z + cos(a) * far, spot = freeSpot(W, x, z, 1.5, ground(x, z), 12) || { x, z };
      pack(spot.x, spot.z, kind, { layer: key, ...more, ...(back ? { respawn: back } : {}) });
    }
  };
  round('meadow', K.meadow);
  round('glade', K.glade);
  round('den', { ...K.den, band: true });
  pack(P.boss.x, P.boss.z, K.boss.kind, { layer: 'boss', size: 1, lv: K.boss.lv, k: K.boss.k, hp: K.boss.hp, dmg: K.boss.dmg, grade: K.boss.grade, name: N.boss, respawn: K.boss.back, worth: 1 });
  W.bossName = q => (q.grade === K.boss.grade ? N.boss : null);

  // ---- the forest and the trees, then the places' dress (tents, fences, the pier: noob-kits.js)
  W.sites = [];
  growForest(W);
  growTrees(W);
  const laid = { pier: null, chest: null };
  kits(W, G, (env, kit) => layNoobKits(env, kit, P, laid));
  if (!laid.pier) throw new Error('no room for the pier of ' + N.name);

  // ---- what the lessons ask of the map (shared/noob.js)
  const ga = atan2(P.den.x, P.den.z), gate = { x: sin(ga) * shoreR(ga) * N.road.share, z: cos(ga) * shoreR(ga) * N.road.share, r: N.drive.r }; // (where the ring passes the camp)
  const pier = laid.pier, chest = laid.chest || { x: P.chest.x, z: P.chest.z };
  const ship = { x: pier.x + sin(pier.yaw) * N.ship.off, z: pier.z + cos(pier.yaw) * N.ship.off, y: W.sea, yaw: pier.yaw + TAU / 4 }; // (broadside to the pier's end)
  W.noob = { name: N.name, places: { ...Object.fromEntries(places.map(p => [p.key, { x: p.x, z: p.z, y: p.y, r: p.r, yaw: p.yaw }])), gate: { ...gate, y: ground(gate.x, gate.z), yaw: 0 } }, chest: { x: chest.x, z: chest.z, y: ground(chest.x, chest.z) }, pier, ship };

  // ---- what the big island has and this one has not: none of each
  Object.assign(W, { villas: [], glens: [], nooks: [], town: null, hope: null, hopeTown: null, hopeWall: null, stops: [], stopLinks: {}, settlements: [], questPlaces: [], course: null, dailyStone: null, dailyArenas: [] });
  W.props = { list: [], cell: () => NONE };
  W.underAt = () => null;
  return W;
}
const NONE = Object.freeze([]);
