// The map, as the Sim asks it. The map itself is the copied world (world.js builds it from a seed: the land, the roads,
// the cities, the bridges, every wall) with its decor (gta/decor.js: the stunt ramps, the airfield, the pier), this
// game's own forest over its forest land (forest.js) and every tree of it made a tall one (trees.js). This file turns
// that big world into the few questions the hero and the cars ask:
//   a car:  the land under its wheels (the ground or a bridge's deck), a wall of the land, a circle out of the walls
//           (carLand: the engine's Land, core/car.js), a bridge's rails;
//   she:    the floor under her feet (the ground with its kerbs, a deck, a low thing she stands on), a wall of the land
//           to her feet, a circle out of the walls.
// Plain functions of the world: no DOM, no three.js, no Math.random, no clock.
import { buildWorld } from './world.js';
import { buildDecor } from './gta/decor.js';
import { growForest } from './forest.js';
import { growTrees } from './trees.js';
import { CORE_CAR, SLOPE } from './config/vehicles.js';
import { HERO } from './config/core.js';

/** The world the game is played in: the same from the same seed. */
export function buildMap(seed) {
  const W = buildWorld(seed);
  buildDecor(W, {});
  growForest(W); // (after the map: its trees keep clear of everything built before them)
  growTrees(W); // (last: every tree of the map, the forest's too, is one kind of thing from here on)
  return W;
}

/**
 * Where she comes into the world, and back after a fall: by the airfield's pad, near the portals (as in GTA MID).
 * @returns {{x:number, z:number, yaw:number, name:string}}
 */
export const startOf = W => W.decor.airfield.hub;
/** Where her own car waits for her: by the pad, its nose to the runway. @returns {{x:number, z:number, yaw:number}} */
export const carStartOf = W => W.decor.airfield.carAt;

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
      if (rise > CORE_CAR.step && rise > CORE_CAR.wall * d) return true;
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
 * @param {import('./core/car.js').Car} c @param {import('./core/car.js').Spec} S
 */
export function rails(c, W, S, oy) {
  const dk = W.deckAt(c.x, c.z, oy + CORE_CAR.deck, 0, 6), room = dk ? dk.half - 1.2 : 0;
  if (!dk || Math.abs(dk.h - oy) >= 1.5 || Math.abs(dk.off) <= room || W.groundAt(c.x, c.z) >= dk.h - 1.5) return null;
  const nx = -dk.tz, nz = dk.tx, sg = Math.sign(dk.off), over = Math.abs(dk.off) - room; // n: to the left of the road
  c.x -= nx * sg * over;
  c.z -= nz * sg * over;
  const vn = (c.vx * nx + c.vz * nz) * sg;
  if (vn <= 0) return null;
  c.vx -= nx * sg * vn * (1 + S.bounce);
  c.vz -= nz * sg * vn * (1 + S.bounce);
  return vn > 8 ? { x: -nx * sg, z: -nz * sg, v: vn } : null;
}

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
  if (air || floor <= y + 0.02 || floor > W.surfaceAt(x, z) + HERO.deck) return false;
  const s = W.slopeAt(x, z);
  return s.s > SLOPE.walk && s.sx * (x - ox) + s.sz * (z - oz) > 0;
}

/**
 * Moves the circle p (radius r), a body with its feet at y, out of the walls and back inside the map's edge. What is
 * no higher than a step over its feet is not a wall (it is stood on: floorAt). True if it touched anything.
 */
export function pushOut(W, p, r, y) {
  const hit = !!W.col.resolve(p, r, y + HERO.step);
  W.clampEdge(p);
  return hit;
}

/** Is there room here for a body of radius r with its feet at y? */
export const isFree = (W, x, z, r, y) => !W.col.resolve({ x, z }, r, y + HERO.step);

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
