// The Defenders' headquarters, in МИД (Mid-City, the first city of the old world): where the game begins and where she
// rises after a fall (map.js startOf), alone and online. Found in the map by what a place is, once, when the map is built
// (old-map.js buildMap), the same from the same seed:
//   W.hq.tower   the HQ: the tallest tower of the city's old middle (its core blocks: shared/world/city.js) that one of its
//                parks looks at with no house between: {x, z, w, d, h}
//   W.hq.start   where she comes into the world: {x, z, yaw, name}: in the nearest such park, on its
//                side towards the tower, facing it (the page writes «Штаб Defenders» over it: client/hq-view.js)
//   W.hq.car     where her own car waits: {x, z, yaw}: at the kerb of the street between her and the tower, by her right side
// Plain functions of the world: no DOM, no three.js, no Math.random, no clock.
import { HQ, HERO } from './config/core.js';
import { CORE_CAR } from './config/vehicles.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Finds the HQ and where she starts by it, in a map just built: W.hq. */
export function settleHq(W) {
  const core = W.blocks.filter(b => b.core), within = (b, x, z) => Math.abs(x - b.cx) <= b.w / 2 && Math.abs(z - b.cz) <= b.d / 2;
  const free = (x, z, r) => !W.col.blocked(x, z) && [0, 1, 2, 3, 4, 5, 6, 7].every(k => !W.col.blocked(x + Math.sin((k * Math.PI) / 4) * r, z + Math.cos((k * Math.PI) / 4) * r));
  // Where she would stand in a park to look at a tower right across the street from it: HQ.edge m inside the park's edge on
  // its side towards the tower (the streets run along x and z: u, a unit way across the street), in line with the tower; a
  // trunk there: the nearest free ground along the edge. Null: the tower is not across the street, or a house is between.
  const before = (park, tower) => {
    const dx = tower.x - park.cx, dz = tower.z - park.cz, u = Math.abs(dx) >= Math.abs(dz) ? { x: Math.sign(dx), z: 0 } : { x: 0, z: Math.sign(dz) };
    const half = (u.x ? park.w : park.d) / 2, side = (u.x ? park.d : park.w) / 2 - HQ.edge;
    const across = u.x ? tower.z - park.cz : tower.x - park.cx;
    if (Math.abs(across) > side) return null; // (in line with the tower: it stands right across the street)
    for (let s = 0; s < side; s += 0.5)
      for (const sg of [1, -1]) {
        const a = across + s * sg, x = park.cx + u.x * (half - HQ.edge) + (u.x ? 0 : a), z = park.cz + u.z * (half - HQ.edge) + (u.x ? a : 0);
        if (Math.abs(a) > side || !free(x, z, HQ.room)) continue;
        const d = flat({ x, z }, tower), face = d - Math.max(tower.w, tower.d) / 2 - 1;
        if (d > HQ.near) return null;
        return W.col.ray(x, z, (tower.x - x) / d, (tower.z - z) / d, face) >= face ? { x, z, u, half, park } : null;
      }
    return null;
  };
  // the HQ: the tallest tower of the city's old middle that one of its parks looks at with no house between; she stands in
  // the nearest such park
  const parks = W.parks.filter(p => core.some(c => within(c, p.cx, p.cz)));
  const towers = W.buildings.filter(b => core.some(c => within(c, b.x, b.z))).sort((a, b) => b.h - a.h);
  let tower = null, at = null;
  for (const t of towers) {
    const seen = parks.map(p => before(p, t)).filter(Boolean).sort((a, b) => flat(a, t) - flat(b, t));
    if (seen.length) {
      (tower = t), (at = seen[0]);
      break;
    }
  }
  if (!tower || !at) throw new Error('no tower of Mid-City stands in sight of a park');
  const { u, half, park } = at, start = { x: at.x, z: at.z }, yaw = Math.atan2(tower.x - start.x, tower.z - start.z);
  // her car: at the kerb of the street before her (between the park and the tower), HQ.car m to her right, its nose along the
  // street with the kerb on its right; a lamp there: further along
  const kerb = half + HQ.kerb, right = { x: -Math.cos(yaw), z: Math.sin(yaw) }, along = u.x ? { x: 0, z: Math.sign(right.z) || 1 } : { x: Math.sign(right.x) || 1, z: 0 };
  const wide = Math.max(CORE_CAR.width, 2) / 2 + HERO.r;
  let car = null;
  for (let s = HQ.car; !car && s < HQ.car * 4; s += 1) {
    const x = (u.x ? park.cx + u.x * kerb : start.x) + along.x * s, z = (u.x ? start.z : park.cz + u.z * kerb) + along.z * s;
    // (the kerb on its right: a body's right at yaw y is (−cos y, sin y), and it is −u)
    if (free(x, z, wide)) car = { x, z, yaw: Math.atan2(-u.z, u.x) };
  }
  if (!car) throw new Error('no room for her car by the HQ');
  W.hq = { tower: { x: tower.x, z: tower.z, w: tower.w, d: tower.d, h: tower.h }, start: { ...start, yaw, name: HQ.name }, car };
}
