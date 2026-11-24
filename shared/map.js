// The map, as the Sim asks it: the island (island.js) or the old world (old-map.js buildMap), built from a seed. This
// file turns either into the few questions the hero and the cars ask:
//   a car:  the land under its wheels (the ground or a bridge's deck), a wall of the land, a circle out of the walls
//           (carLand: the engine's Land, core/car.js), a bridge's rails;
//   she:    the floor under her feet (the ground with its kerbs, a deck, a low thing she stands on), a wall of the land
//           to her feet, a circle out of the walls.
// It imports nothing of the old world's building (old-map.js): every module of the game asks the map here, and the
// island's page must not fetch the old world through it (tools/load-test.js).
// Plain functions of the world: no DOM, no three.js, no Math.random, no clock.
import { CORE_CAR, SLOPE } from './config/vehicles.js';
import { HERO, HQ } from './config/core.js';

/**
 * Where she comes into the world, and back after a fall: in МИД (Mid-City), by the Defenders' headquarters (hq.js), on
 * the square before it, facing it. (Warsaw's own square is W.home.start: its police and its tests.)
 * @returns {{x:number, z:number, yaw:number, name:string}}
 */
export const startOf = W => W.begin || W.start || (HQ.spawn === 'airfield' ? airfieldStart(W) : W.hq.start); // (a map that says where the game begins: the island, by its drill line, island-drill.js)
/**
 * Where one who fell at (x, z) rises: on a map with safe places of its own (the island: island-places.js W.riseAt) in
 * the nearest of them; else where the game begins. @returns {{x:number, z:number, yaw:number, name:string}}
 */
export const riseOf = (W, x, z) => (W.riseAt ? W.riseAt(x, z) : startOf(W));
/** Where her own car waits for her: at the kerb by her side there. @returns {{x:number, z:number, yaw:number}} */
export const carStartOf = W => W.beginCar || W.carStart || (HQ.spawn === 'airfield' ? W.decor.airfield.carAt : W.hq.car);

// At the airfield: by the pad, facing the middle of the show across the runway (monsters.js: the show stands
// MON.show.off m past the runway's far edge, all along it).
const AIR = new WeakMap();
function airfieldStart(W) {
  let s = AIR.get(W);
  if (!s) {
    const A = W.decor.airfield, h = A.hub, sx = A.x, sz = A.z - A.w / 2;
    AIR.set(W, (s = { x: h.x, z: h.z, yaw: Math.atan2(sx - h.x, sz - h.z), name: h.name }));
  }
  return s;
}

// ---- for a car ----
const LANDS = new WeakMap();
/**
 * The map as the car's engine asks a world (made once for a world).
 * @returns {import('./core/car.js').Land}
 */
export function carLand(W) {
  let L = LANDS.get(W);
  if (L) return L;
  // the ground, or a bridge's deck the wheels are on (a deck high over the car: it is under the bridge)
  const floor = (x, z, y) => W.floorAt(x, z, y + CORE_CAR.deck);
  L = {
    landAt: floor,
    landWall(ox, oz, x, z, y) {
      const d = Math.hypot(x - ox, z - oz), from = floor(ox, oz, y), to = floor(x, z, y);
      // a sudden rise: the side or the back of a stunt ramp, the end of a low deck
      const rise = to - Math.max(y, from);
      // (not in a real city, where the rise is onto a deck: there every footway and cycle path OpenStreetMap marks as a
      // bridge is a slab of its own, up to a metre over the street beside it: a kerb along the street's edge and along
      // every bridge, which the wheels take as a bump. A deck higher than CORE_CAR.deck over them is over the car)
      if (rise > CORE_CAR.step && rise > CORE_CAR.wall * d && !(W.realCityAt(x, z) && to > W.groundAt(x, z))) return true;
      // rock steeper than wheels climb, standing over the car: the real rise along its way from where it was to a metre
      // past where it is (not the tilt of the one triangle under it: on a ridge that is often its steep side)
      if (to <= y + CORE_CAR.cliff) return false;
      return (floor(x + (x - ox) / d, z + (z - oz) / d, y) - from) / (d + 1) > SLOPE.car;
    },
    // (in the air a rock, a trunk, a post is a box as high as itself, flown over; high up the small ones are not there at all)
    pushOut: (p, r, y) => W.col.resolve(p, r, y === undefined ? -Infinity : y + 0.3, y !== undefined && y - W.groundAt(p.x, p.z) > 9),
  };
  LANDS.set(W, L);
  return L;
}

/**
 * A bridge's rails: a car on a deck stays on it. oy: its height before the step. Returns a hard knock (the way out of
 * the rail and its speed into it, m/s), or null: no rail, or it only scrapes along it.
 * Decks side by side at one height (an avenue's two halves; a cycle path's own bridge along a street's: the real city
 * draws each way OpenStreetMap marks as a bridge as a deck of its own) are one floor: a deck's edge is a rail only
 * where no other deck goes on past it. (Held to the highest deck near it, a car on the street's bridge was pulled
 * onto the cycle path's line beside it and held there: the Vistula could not be crossed.)
 * @param {import('./core/car.js').Car} c @param {import('./core/car.js').Spec} S
 */
export function rails(c, W, S, oy) {
  const top = oy + CORE_CAR.deck, on = d => d && Math.abs(d.h - oy) < RAIL.near;
  let dk = null, over = Infinity;
  // (the decks at its wheels from the highest down, each one under the one before)
  for (let y = top, n = 0; n < RAIL.decks; n++) {
    const d = W.deckAt(c.x, c.z, y, 0, RAIL.pad);
    if (!d || oy - d.h >= RAIL.near) break;
    y = d.h - 0.01;
    if (!on(d)) continue;
    if (W.groundAt(c.x, c.z) >= d.h - RAIL.near) return null; // (a deck at the ground: its end, no rail)
    const o = Math.abs(d.off) - (d.half - RAIL.in);
    if (o <= 0) return null; // (between this deck's rails)
    // past its rail: is there a deck under the car's outer side all the same?
    const sg = Math.sign(d.off), qx = c.x - d.tz * sg * RAIL.in, qz = c.z + d.tx * sg * RAIL.in;
    if (on(W.deckAt(qx, qz, top, 0, 0))) continue;
    if (o < over) (dk = d), (over = o);
  }
  if (!dk) return null;
  const nx = -dk.tz, nz = dk.tx, sg = Math.sign(dk.off); // n: to the left of the road
  c.x -= nx * sg * over;
  c.z -= nz * sg * over;
  const vn = (c.vx * nx + c.vz * nz) * sg;
  if (vn <= 0) return null;
  c.vx -= nx * sg * vn * (1 + S.bounce);
  c.vz -= nz * sg * vn * (1 + S.bounce);
  return vn > 8 ? { x: -nx * sg, z: -nz * sg, v: vn } : null;
}
// The rails' own numbers, m. decks: how many decks one on another are looked at under a car; pad: a deck is looked for
// this far past its edge (a car past the rail by a step's way is found and put back; further, it is another deck's);
// near: a deck this near the car's height is one it is on, and one this near the ground has no rail; in: from a
// deck's edge to where a car's middle is held (half its width and the parapet)
const RAIL = { decks: 4, pad: 1.5, near: 1.5, in: 1.2 };

// ---- for her ----
/**
 * The floor under her feet at (x, z) when they are at height y: the ground with its kerbs, a bridge's deck she is on,
 * the top of a low thing (a rock, a wreck) under her. What is more than a step over her feet is not her floor (a deck
 * over her head, a roof).
 */
export function floorAt(W, x, z, y) {
  const reach = y + HERO.step;
  return W.col.floor(x, z, reach, W.standAt(x, z, reach));
}

/**
 * Is her way from (ox, oz) to (x, z), her feet at y, into a wall of the land? A rise higher than a step is one (the
 * side of a ramp, a ledge). On her feet, so is rock too steep to walk UP (down it or across it she may go: there she
 * slides, hero.js). A bridge's deck is never steep: its way up from the road is gentle.
 */
export function footWall(W, ox, oz, x, z, y, air) {
  const reach = y + HERO.step, floor = W.standAt(x, z, reach);
  if (floor > reach) return true;
  if (air || floor <= y + 0.02 || floor > W.surfaceAt(x, z) + HERO.deck || W.underAt(x, z, y)) return false; // (under the land: no slope of it, under.js)
  const s = W.slopeAt(x, z);
  return s.s > SLOPE.walk && s.sx * (x - ox) + s.sz * (z - oz) > 0;
}

/**
 * Moves the circle p (radius r), a body with its feet at y, out of the walls and back inside the map's edge. What is
 * no higher than a step over its feet is not a wall (it is stood on: floorAt). True if it touched anything.
 */
export function pushOut(W, p, r, y) {
  const hit = !!W.col.resolve(p, r, y + HERO.step, false, !!(W.underAt && W.underAt(p.x, p.z, y + HERO.step))); // (under the land: only what was dug, grid.js; a map being built has none yet)
  W.clampEdge(p);
  return hit;
}

/** Is there room here for a body of radius r with its feet at y? */
export const isFree = (W, x, z, r, y) => !W.col.resolve({ x, z }, r, y + HERO.step, false, !!(W.underAt && W.underAt(x, z, y + HERO.step)));

/**
 * A free place for a body of radius r at (x, z) or near it (rings of 2r round it, out to `far` m), its feet at about
 * y. Null: none.
 * @returns {{x:number, z:number} | null}
 */
export function freeSpot(W, x, z, r, y, far = 12) {
  if (isFree(W, x, z, r, y)) return { x, z };
  for (let d = 2 * r; d <= far; d += 2 * r)
    for (let a = 0; a < 8; a++) {
      const px = x + Math.cos((a * Math.PI) / 4) * d, pz = z + Math.sin((a * Math.PI) / 4) * d;
      if (isFree(W, px, pz, r, y)) return { x: px, z: pz };
    }
  return null;
}

/** A circle out of another: `p` moves, the other stands. True if they overlapped. */
export function outOfCircle(p, r, c, cr) {
  const dx = p.x - c.x, dz = p.z - c.z, reach = r + cr;
  const d2 = dx * dx + dz * dz;
  if (d2 >= reach * reach) return false;
  const d = Math.sqrt(d2);
  if (d < 1e-6) p.x += reach; // (dead centre: any way out is as good)
  else {
    p.x += (dx / d) * (reach - d);
    p.z += (dz / d) * (reach - d);
  }
  return true;
}
