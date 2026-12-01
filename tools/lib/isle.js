// What the tests of the game's rules share: THE ISLAND (the game's map: shared/island.js), built once; a game with
// nobody about; her, a creature and a pet put at a place (tools/lib/kit.js); the list of tests and its run; and the
// places the tests are played at, each FOUND on the island by what it is (never a number typed in: another seed, or
// a change of the generator, moves them and the tests follow). tools/sim-test.js checks first that each is what it
// is taken for. The old world's tests have the same helpers on the old map: tools/lib/creatures.js.
import { buildIsland } from '../../shared/island.js';
import { BIOME } from '../../shared/config/worldgen.js';
import { SLOPE } from '../../shared/config/vehicles.js';
import { ISLE } from '../../shared/config/island.js';
import { kit } from './kit.js';

export { test, run } from './run.js';
export { input, play, until, flat, beast, go, cutAt } from './kit.js';
export const W = buildIsland();
const K = kit(W);
export const alone = K.alone, stand = K.stand, petOf = K.petOf, rayAt = K.rayAt;

const G = W.island, g = G.g;
// open ground: no wall, no tree, no water, no road within `road` m
const open = (x, z, road = 12) => !W.col.blocked(x, z) && W.roadClear(x, z, road) && W.waterAt(x, z) < W.groundAt(x, z) && W.biomeW(x, z).forest < 0.01;
const SPAN = 4800; // m from the middle each way: the land the places are looked for in

/**
 * A field: the first stretch of the salt lake (the generator's BIOME.salt) that is open and level `len` m along x
 * and `wide` m along z: nothing on it, no slope over 1 cm a metre. x, z: its middle.
 */
function fieldOf(len = 420, wide = 100) {
  for (let c = 0; c < g.n * g.n; c++) {
    if (G.biome[c] !== BIOME.salt) continue;
    const x = (c % g.n) * g.cell - g.half, z = Math.floor(c / g.n) * g.cell - g.half;
    let good = W.slopeAt(x, z).s < 0.012;
    for (let dx = -len / 2; dx <= len / 2 && good; dx += 10) for (let dz = -wide / 2; dz <= wide / 2 && good; dz += 10) good = open(x + dx, z + dz) && W.slopeAt(x + dx, z + dz).s < 0.012;
    if (good) return { x, z, len, wide };
  }
  return null;
}
/**
 * A house of a place (W.sites) with room round it: `room` m of open level ground past each of its walls (the tests
 * stand her and a creature by its south, east and north walls and round its corners). {x, z: its middle; w, d: its sides}.
 */
function houseOf(room = 9) {
  // (the places' houses, then the town of Hope's: its park's café stands on its lawn: hope-town.js)
  const town = (W.hopeTown ? W.hopeTown.houses : []).map(h => ({ x: (h.x0 + h.x1) / 2, z: (h.z0 + h.z1) / 2, w: h.x1 - h.x0, d: h.z1 - h.z0, walls: [[h.x0, h.z0, h.x1, h.z1]], name: W.hopeTown.name }));
  for (const s of [...W.sites, { name: W.hopeTown && W.hopeTown.name, houses: town }])
    for (const b of s.houses) {
      if (b.walls.length > 1 || W.cars.some(c => Math.hypot(c.x - b.x, c.z - b.z) < 20)) continue; // (a house of one wall: the tests walk round its four sides)
      let good = true;
      for (let x = b.x - b.w / 2 - room; x <= b.x + b.w / 2 + room && good; x += 1)
        for (let z = b.z - b.d / 2 - room; z <= b.z + b.d / 2 + room && good; z += 1) {
          const inside = Math.abs(x - b.x) <= b.w / 2 + 0.5 && Math.abs(z - b.z) <= b.d / 2 + 0.5;
          good = inside || (open(x, z, 1) && W.slopeAt(x, z).s < 0.05 && !W.col.blocked(x, z, true));
        }
      if (good) return { ...b, site: s.name };
    }
  return null;
}
/** A hill to walk and drive: the slope 0.3 .. 0.6 for 24 m down and 44 m up from x, z along ux, uz (the way up), 6 m to each side, open. */
function hillOf() {
  for (let x = -SPAN; x <= SPAN; x += 60)
    for (let z = -SPAN; z <= SPAN; z += 60) {
      const sl = W.slopeAt(x, z);
      if (sl.s < 0.36 || sl.s > 0.5) continue;
      const ux = sl.sx / sl.s, uz = sl.sz / sl.s;
      let good = true;
      for (let d = -24; d <= 44 && good; d += 2)
        for (const o of [-6, 0, 6]) {
          const px = x + ux * d - uz * o, pz = z + uz * d + ux * o, s = W.slopeAt(px, pz);
          if (!open(px, pz, 30) || s.s < 0.3 || s.s > 0.6 || s.sx * ux + s.sz * uz < 0.28) good = false;
        }
      if (good) return { x, z, ux, uz };
    }
  return null;
}
/**
 * A wall of rock that is ground, not a wall of W.col: gentle open ground for 10 m (no steeper than 0.45), then from
 * x, z on, up along ux, uz, 14 m steeper than feet climb (SLOPE.walk), 3 m to each side too. On the island such
 * rock is the ring of mountains' side just over its belt of cliffs (ISLE.cliff.to: under it the rock is a wall of
 * W.col, a ledge leads to its foot): looked for where the generator's land is at that height. Of all such, the one
 * whose gentle ground is the gentlest (the ledge rises towards the rock: she must not walk up it beside the face).
 */
function rockOf() {
  const top = ISLE.cliff.to;
  let best = null, gentlest = 0.45;
  for (let c = 0; c < g.n * g.n; c += 2) {
    if (G.h[c] < top - 5 || G.h[c] > top + 25) continue;
    const x = (c % g.n) * g.cell - g.half, z = Math.floor(c / g.n) * g.cell - g.half, sl = W.slopeAt(x, z);
    if (sl.s < SLOPE.walk * 1.15 || sl.s > 3 || W.col.blocked(x, z)) continue;
    const ux = sl.sx / sl.s, uz = sl.sz / sl.s;
    let d = 0; // (down the face to its foot)
    while (d > -60 && W.slopeAt(x + ux * d, z + uz * d).s > SLOPE.walk) d -= 1;
    const fx = x + ux * d, fz = z + uz * d;
    let good = d > -60, steep = 0;
    for (let k = -10; k <= -1 && good; k++) (steep = Math.max(steep, W.slopeAt(fx + ux * k, fz + uz * k).s)), (good = open(fx + ux * k, fz + uz * k, 20) && steep < gentlest);
    for (let k = 2; k <= 15 && good; k++)
      for (const o of [-3, 0, 3]) {
        const px = fx + ux * k - uz * o, pz = fz + uz * k + ux * o, s = W.slopeAt(px, pz);
        if (!open(px, pz, 20) || s.sx * ux + s.sz * uz <= SLOPE.walk * 1.05) good = false;
      }
    if (good) (best = { x: fx, z: fz, ux, uz }), (gentlest = steep);
  }
  return best;
}
/**
 * A bridge: the longest deck of the roads that stands over dry land (W.decks: a road's points i0..i1 with `deck`),
 * and on it the point `mid` where the dry ground under it is the most level, at least `over` m under the deck (on the
 * island: a bridge over the rift, its floor far below). before: [x, z, y]: the way onto it, 30 m before its deck
 * (on its own road, or on the road that comes to it: a bridge of the plan is a road of its own).
 */
function bridgeOf(over = 8) {
  let best = null;
  for (const d of W.decks) {
    const rd = W.roads[d.ri];
    if (rd.rail) continue;
    let mid = -1, level = 0.2;
    for (let i = d.i0 + 2; i <= d.i1 - 2; i++) {
      const [x, z] = rd.pts[i], y = W.groundAt(x, z), s = W.slopeAt(x, z).s;
      if (rd.hs[i] - y >= over && W.waterAt(x, z) < y && s < level) (mid = i), (level = s);
    }
    if (mid < 0 || (best && d.i1 - d.i0 <= best.to - best.from)) continue;
    const [x0, z0] = rd.pts[d.i0], t = rd.tan[d.i0], bx = x0 - t[0] * 30, bz = z0 - t[1] * 30;
    best = { ri: d.ri, rd, from: d.i0, to: d.i1, mid, x: rd.pts[mid][0], z: rd.pts[mid][1], h: rd.hs[mid], tx: rd.tan[mid][0], tz: rd.tan[mid][1], before: [bx, bz, W.floorAt(bx, bz, rd.hs[d.i0] + 2)] };
  }
  return best;
}

// ---- the places ----
export const FIELD = fieldOf(); // the salt lake: open and level, 420 m along x and 100 m across; x, z: its middle
export const X0 = FIELD.x + 15, Z0 = FIELD.z; // the fights' place on it: the tests use x0 - 30 .. x0 + 130
export const HOUSE = houseOf(); // a house of a town, open level ground round it
export const hill = hillOf, rock = rockOf, bridge = bridgeOf; // (found when asked for: only tools/sim-test.js is played there)
// a long straight wall: the north face of МИД's spire (island.js: the first of the strips its round foot is made
// of), along x at z, `half` m to each side of x; the peak's level top before it
export const WALL = { x: ISLE.spire.x, z: ISLE.spire.z - ISLE.spire.r, half: ISLE.spire.r * Math.sin(Math.PI / (2 * ISLE.spire.walls)) };
