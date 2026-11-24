// The people of a real city's streets (Warsaw), round her (the numbers: config/city-life.js PEDS).
// A person walks one of the city's pavements (the map's walks, W.pedLoops: there and back along a street, so a walk
// never ends), at her own pace. Passing a door — a shop's front under its sign, or a house's entrance — she may turn
// into it, stay inside a while and come out again; some come out of a door to begin with. A car runs her down as in
// GTA (config/vehicles.js RUNOVER): thrown along its way and up, she falls, lies, and gets up and runs, or lies dead
// a while and is gone. A driver of the street only pushes her aside (the drivers do not see people: they would mow
// the crossings down). A car coming at her fast, somebody knocked down by her, her blow near her: she runs away.
// As the parked cars (traffic.js parkedLife), they live only round her: further than PEDS.far one is gone, and new
// ones come on the pavements between PEDS.least and PEDS.near from her. The game alone (online: the next step).
// Their luck is their own stream (rng(seed ^ SALT)): it never shifts the numbers the older systems get. What the
// doors and the walks are, square by square, is worked out from the map once and kept beside it (never in it).
import { PEDS } from './config/city-life.js';
import { RUNOVER, CAR_SHAPE } from './config/vehicles.js';
import { rng } from './noise.js';
import { floorAt } from './map.js';
import { carCircles } from './car.js';
import { frontDoor } from './world/front-door.js';

const SALT = 0x9ed5;
const key = (x, z) => Math.floor(x / PEDS.cell) * 100003 + Math.floor(z / PEDS.cell);
const push = (map, k, v) => (map.get(k) || map.set(k, []).get(k)).push(v);

/**
 * @typedef {{x:number, z:number, yaw:number, home:boolean}} Door  a door's spot on the pavement, the way into the house
 * @typedef {Object} Ped
 * @property {number} id
 * @property {number} look  which of the people's models, and her colours (the page's)
 * @property {number} x
 * @property {number} y  her feet's height in the world
 * @property {number} z
 * @property {number} yaw
 * @property {number} v  m/s her walk
 * @property {'walk' | 'door' | 'in' | 'out' | 'flee' | 'back' | 'down'} state  walking her pavement; going to a door; inside; coming
 *   out to her pavement again; running away; walking back to her pavement; knocked down (lying, or flying)
 * @property {number} loop  her walk (an index of W.pedLoops)
 * @property {number} k  the point of it she walks from
 * @property {number} s  m she has gone from it
 * @property {{t:number, x:number, z:number, yaw:number} | null} turn  the door she will turn into, `t` m along this stretch
 * @property {{x:number, z:number, yaw:number} | null} to  where she goes (a door; her pavement again)
 * @property {number} t  s left: inside, running, lying
 * @property {number} vx  m/s she is thrown at, when knocked down
 * @property {number} vy
 * @property {number} vz
 * @property {boolean} air  thrown and not yet landed
 * @property {number} hp  her strength, 0..PEDS.hp (0: dead)
 */

// ---- what the map's city is to its people: worked out once a map, kept beside it ----
/** @type {WeakMap<object, Map<string, {walks: Map<number, number[][]>, doors: Map<number, Door[]>}>>} */
const CITIES = new WeakMap();
/** The walks and the doors of a city, by squares of PEDS.cell m. @param {any} W @param {any} m a real city */
export function streetsOf(W, m) {
  const byMap = CITIES.get(W) || CITIES.set(W, new Map()).get(W);
  let s = byMap.get(m.id);
  if (s) return s;
  s = { walks: new Map(), doors: new Map() };
  // the walks, a point every half a square along each stretch: [loop, the stretch's first point, m along it]
  W.pedLoops.forEach((l, i) => {
    if (l.group !== m.id || !l.pts) return;
    // (a walk is there and back: its first half is every stretch of it)
    for (let k = 0; k < Math.ceil(l.pts.length / 2); k++) {
      const a = l.pts[k], b = l.pts[(k + 1) % l.pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let t = 0; t < len; t += PEDS.cell / 2) push(s.walks, key(a[0] + ((b[0] - a[0]) * t) / len, a[1] + ((b[1] - a[1]) * t) / len), [i, k, t]);
    }
  });
  for (const d of doorsOf(W, m)) push(s.doors, key(d.x, d.z), d);
  byMap.set(m.id, s);
  return s;
}

/** The doors of a city: its places' fronts (shops, cafés, chemists, banks) and its houses' entrances. @returns {Door[]} */
export function doorsOf(W, m) {
  /** @type {Door[]} */
  const out = [];
  // a door's spot: out of the walls (the Sim's are a little wider than the drawn ones) by steps of a decimetre; and a
  // wall of the Sim's behind it (a front drawn where the Sim has no house — a tower's piece in the air — is no door)
  const spot = (x, z, nx, nz, home) => {
    for (let o = PEDS.out; o < PEDS.out + 1.2; o += 0.1) {
      const px = x + nx * o, pz = z + nz * o;
      if (W.col.blocked(px, pz)) continue;
      if (W.col.ray(px, pz, -nx, -nz, o + 1) < o + 1) out.push({ x: px, z: pz, yaw: Math.atan2(-nx, -nz), home });
      return;
    }
  };
  // the fronts: the door where client/real-city-fronts.js draws it (frontDoor), as the Rzabka's doors are (world/shop-room.js)
  m.places.forEach((/** @type {any[]} */ p, /** @type {number} */ i) => {
    const w = (m.wide[i] || 0) / 10;
    if (!w) return;
    const a = (p[2] * Math.PI) / 180, nx = Math.cos(a), nz = -Math.sin(a), rx = nz, rz = -nx, { s } = frontDoor(p[0], p[1], w);
    spot(m.x + p[0] / 10 + rx * s, m.z - p[1] / 10 + rz * s, nx, nz, false);
  });
  // the houses' entrances: on every straight run of an outer wall long enough, one for each PEDS.entry m of it, each in
  // the middle of its share of the wall (client/real-city-facade.js stands its pictures of an entrance so, then moves
  // each to the middle of a window's bay: a metre or so)
  const D = m.map, storey = (D.storey || 32) / 10, kinds = D.buildingKinds;
  D.b.forEach((/** @type {any[]} */ b, /** @type {number} */ bi) => {
    const [h, base, , ring] = b;
    if (base > 0 || h / 10 < PEDS.house) return;
    const home = /^(apartments|house|residential|detached|terrace|semidetached_house|dormitory|bungalow)$/.test(kinds[D.bk[bi]]);
    const pts = [];
    for (let i = 0; i < ring.length; i += 2) pts.push([m.x + ring[i] / 10, m.z - ring[i + 1] / 10]);
    for (const [a, c] of runsOf(pts)) {
      const wl = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (wl < storey + 2 * PEDS.edge) continue;
      const tx = (c[0] - a[0]) / wl, tz = (c[1] - a[1]) / wl, mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      // (its way out: the side away from the house)
      const sg = inRing(pts, mx + tz * 0.6, mz - tx * 0.6) ? -1 : 1, nx = tz * sg, nz = -tx * sg, ne = Math.max(1, Math.round(wl / PEDS.entry));
      for (let e = 0; e < ne; e++) {
        const u = ((e + 0.5) * wl) / ne;
        spot(a[0] + tx * u, a[1] + tz * u, nx, nz, home);
      }
    }
  });
  return out;
}

// the straight runs of a closed outline [[x, z]…]: its edges that go on straight (3°) are one wall; [from, to] each
function runsOf(pts) {
  const n = pts.length, dir = i => {
    const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  const straight = (i, j) => {
    const p = dir(i), q = dir(j);
    return p[0] * q[0] + p[1] * q[1] > Math.cos((3 * Math.PI) / 180);
  };
  // (begin at a corner: an edge that does not go on from the one before it)
  let first = 0;
  while (first < n && straight((first - 1 + n) % n, first)) first++;
  if (first === n) return [];
  const runs = [];
  for (let i = 0; i < n; ) {
    const from = (first + i) % n;
    let j = i + 1;
    while (j < n && straight((first + j - 1) % n, (first + j) % n)) j++;
    runs.push([pts[from], pts[(first + j) % n]]);
    i = j;
  }
  return runs;
}

function inRing(pts, x, z) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

// ---- the people ----
export class Peds {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** @type {Ped[]} */
    this.list = [];
    this.next = 1; // a person keeps her number for life (the page knows her by it)
    this.wait = 0; // s until the street's people are looked over again
    this.random = rng((sim.world.seed ^ SALT) >>> 0);
    this.off = false; // (a player's own game online: the people are the room's, room-peds.js)
  }

  // ---- what the people live round, what moves among them, what frightens them: her game's (online, the room's: room-peds.js) ----
  /** Where the people live round: her. @returns {{x:number, z:number}[]} */
  round() {
    return [this.sim.hero];
  }
  /** The cars that moved in this step, each with the game told when it runs somebody down. @returns {{c:any, sim:any}[]} */
  movers() {
    return [...this.sim.awake].map(c => ({ c, sim: this.sim }));
  }
  /** The blows that landed in this step (where). @returns {{x:number, z:number}[]} */
  blows() {
    return this.sim.monsters.hits.filter(b => b.tick === this.sim.tick);
  }

  /** One step: who comes and goes, how each walks, what the cars do to them. */
  step(dt) {
    const W = this.sim.world;
    if (this.off || (!this.list.length && !W.realCities)) return; // (a map with no real city: the island)
    if ((this.wait -= dt) <= 0) {
      this.wait = PEDS.every;
      this.look();
    }
    if (!this.list.length) return;
    this.frights();
    for (const p of this.list) this.move(p, dt);
    this.cars();
    this.list = this.list.filter(p => !(p.state === 'down' && p.hp <= 0 && p.t <= 0));
  }

  // who is gone (too far from all she lives round), who comes (round each in a real city, fewer than there should be)
  look() {
    const W = this.sim.world, round = this.round();
    this.list = this.list.filter(p => round.some(h => Math.hypot(p.x - h.x, p.z - h.z) <= PEDS.far));
    for (const h of round) {
      const m = W.realCityAt ? W.realCityAt(h.x, h.z) : null;
      if (!m) continue;
      const most = Math.min(PEDS.most, W.peds[m.id] || 0), here = () => this.list.filter(p => Math.hypot(p.x - h.x, p.z - h.z) <= PEDS.far).length;
      // (as she comes into the city, its street is full at once: not one by one before her eyes)
      for (let n = 0, have = here(), want = have < most / 2 ? most : PEDS.add; n < want && have < most; n++) if (this.come(m, h, round)) have++;
    }
  }

  // a new person on a pavement between PEDS.least and PEDS.near from her (h), never nearer than PEDS.least to any she
  // lives round, walking; or coming out of a door there. True: one came
  come(m, h, round = [h]) {
    const sim = this.sim, W = sim.world, S = streetsOf(W, m), R = this.random, near = (x, z) => round.some(o => Math.hypot(x - o.x, z - o.z) < PEDS.least);
    for (let tries = 0; tries < 12; tries++) {
      const a = R() * Math.PI * 2, d = PEDS.least + R() * (PEDS.near - PEDS.least), x = h.x + Math.sin(a) * d, z = h.z + Math.cos(a) * d;
      if (R() < PEDS.comes) {
        const doors = S.doors.get(key(x, z));
        if (!doors) continue;
        const door = doors[Math.floor(R() * doors.length)], at = this.nearestWalk(S, door.x, door.z);
        if (!at || near(door.x, door.z)) continue;
        const p = this.person(door.x, door.z, at.loop, at.k);
        Object.assign(p, { state: 'in', t: R() * 2, s: at.t, turn: null });
        return true;
      }
      const here = S.walks.get(key(x, z));
      if (!here) continue;
      const [loop, k, t] = here[Math.floor(R() * here.length)], at = this.along(loop, k, t);
      if (near(at.x, at.z)) continue;
      this.person(at.x, at.z, loop, k).s = t;
      return true;
    }
    return false;
  }

  person(x, z, loop, k) {
    const sim = this.sim, R = this.random;
    /** @type {Ped} */
    const p = {
      id: this.next++, look: Math.floor(R() * 1000), x, y: floorAt(sim.world, x, z, sim.world.groundAt(x, z)), z, yaw: 0, v: PEDS.walk * (1 + R() * PEDS.pace), state: 'walk',
      loop, k, s: 0, turn: null, to: null, t: 0, vx: 0, vy: 0, vz: 0, air: false, hp: PEDS.hp,
    };
    this.list.push(p);
    this.plan(p);
    return p;
  }

  // the point of a walk of the city nearest to (x, z) (of those every half a square along them), in its square and the ones round it
  nearestWalk(S, x, z) {
    let best = null, bd = Infinity;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const [loop, k, t] of S.walks.get(key(x + i * PEDS.cell, z + j * PEDS.cell)) || []) {
          const at = this.along(loop, k, t), d = Math.hypot(at.x - x, at.z - z);
          if (d < bd) (bd = d), (best = { loop, k, t, x: at.x, z: at.z });
        }
    return best;
  }

  // the point `t` m along the stretch of a walk from its point k
  along(loop, k, t) {
    const pts = this.sim.world.pedLoops[loop].pts, a = pts[k], b = pts[(k + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x: a[0] + ((b[0] - a[0]) * t) / len, z: a[1] + ((b[1] - a[1]) * t) / len };
  }

  // the stretch she now walks: will she turn into a door on it?
  plan(p) {
    p.turn = null;
    const W = this.sim.world, m = W.realCityAt(p.x, p.z);
    if (!m || this.random() >= PEDS.chance) return;
    const pts = W.pedLoops[p.loop].pts, a = pts[p.k], b = pts[(p.k + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1) return;
    const tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len, S = streetsOf(W, m);
    // the doors by the stretch, within PEDS.door of it, in the squares it crosses
    /** @type {{t:number, x:number, z:number, yaw:number}[]} */
    const by = [];
    const seen = new Set();
    for (let u = 0; u <= len + PEDS.cell; u += PEDS.cell / 2)
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const c = key(a[0] + tx * Math.min(u, len) + i * PEDS.cell, a[1] + tz * Math.min(u, len) + j * PEDS.cell);
          if (seen.has(c)) continue;
          seen.add(c);
          for (const d of S.doors.get(c) || []) {
            const t = (d.x - a[0]) * tx + (d.z - a[1]) * tz;
            if (t < 0 || t > len || Math.abs((d.x - a[0]) * tz - (d.z - a[1]) * tx) > PEDS.door) continue;
            const off = Math.hypot(d.x - a[0] - tx * t, d.z - a[1] - tz * t);
            // (a straight way to it, nothing in between)
            if (W.col.ray(a[0] + tx * t, a[1] + tz * t, ...unit(d.x - a[0] - tx * t, d.z - a[1] - tz * t), off + 1) >= off) by.push({ t, x: d.x, z: d.z, yaw: d.yaw });
          }
        }
    if (by.length) p.turn = by[Math.floor(this.random() * by.length)];
  }

  // what frightens the people near it: somebody knocked down, her blow (the step's own: monsters' hits)
  frights() {
    const scared = (x, z) => {
      for (const p of this.list) if (p.state !== 'down' && p.state !== 'in' && Math.hypot(p.x - x, p.z - z) < PEDS.scare) this.flee(p, x, z);
    };
    for (const b of this.blows()) scared(b.x, b.z);
  }

  flee(p, x, z) {
    const dx = p.x - x, dz = p.z - z;
    p.state = 'flee';
    p.t = PEDS.flee;
    p.turn = null;
    p.yaw = dx || dz ? Math.atan2(dx, dz) : p.yaw;
  }

  // one person's step, by what she is doing
  move(p, dt) {
    const W = this.sim.world;
    if (p.state === 'down') return this.lie(p, dt);
    if (p.state === 'in') {
      if ((p.t -= dt) > 0) return;
      // (out, back to where she left her pavement: s m along the stretch from its point k)
      const at = this.along(p.loop, p.k, p.s);
      p.state = 'out';
      p.to = { x: at.x, z: at.z, yaw: 0 };
      return;
    }
    if (p.state === 'flee') {
      if ((p.t -= dt) <= 0) return this.back(p);
      // (a wall before her: she turns from it, one way or the other)
      for (let n = 0; n < 4 && W.col.blocked(p.x + Math.sin(p.yaw) * 1.2, p.z + Math.cos(p.yaw) * 1.2); n++) p.yaw += PEDS.turn * (p.id % 2 ? 1 : -1);
      return this.go(p, Math.sin(p.yaw), Math.cos(p.yaw), PEDS.run * dt);
    }
    if (p.state === 'door' || p.state === 'out' || p.state === 'back') {
      const t = /** @type {{x:number, z:number}} */ (p.to), dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz), go = p.v * dt;
      if (d > go) return this.go(p, dx / d, dz / d, go);
      this.go(p, dx / (d || 1), dz / (d || 1), d);
      if (p.state === 'door') return void ((p.state = 'in'), (p.t = PEDS.inside[0] + this.random() * (PEDS.inside[1] - PEDS.inside[0])));
      p.state = 'walk'; // (on her pavement again, where she left it)
      return;
    }
    // walking her pavement: on along the stretch; at its end the next one (the walk goes back the way it came: never ends)
    const pts = W.pedLoops[p.loop].pts;
    let a = pts[p.k], b = pts[(p.k + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    p.s += p.v * dt;
    if (p.turn && p.s >= p.turn.t) {
      p.s = p.turn.t;
      p.state = 'door';
      p.to = { x: p.turn.x, z: p.turn.z, yaw: p.turn.yaw };
      p.turn = null;
    }
    while (p.s >= len) {
      p.s -= len;
      p.k = (p.k + 1) % pts.length;
      (a = pts[p.k]), (b = pts[(p.k + 1) % pts.length]), (len = Math.hypot(b[0] - a[0], b[1] - a[1]));
      this.plan(p);
      if (len < 1e-6) break;
    }
    const tx = (b[0] - a[0]) / (len || 1), tz = (b[1] - a[1]) / (len || 1);
    p.x = a[0] + tx * p.s;
    p.z = a[1] + tz * p.s;
    p.yaw = Math.atan2(tx, tz);
    p.y = floorAt(W, p.x, p.z, p.y);
  }

  // a step of `d` m along the unit (ux, uz), on her floor; her yaw the way she goes
  go(p, ux, uz, d) {
    p.x += ux * d;
    p.z += uz * d;
    if (ux || uz) p.yaw = Math.atan2(ux, uz);
    p.y = floorAt(this.sim.world, p.x, p.z, p.y);
  }

  // after a fright: back to the point of her walk nearest to her, then on along it
  back(p) {
    const W = this.sim.world, m = W.realCityAt(p.x, p.z), at = m && this.nearestWalk(streetsOf(W, m), p.x, p.z);
    if (!at) return void (p.t = PEDS.flee); // (nowhere to go back to: she runs on; far from her she is soon gone)
    Object.assign(p, { state: 'back', loop: at.loop, k: at.k, s: at.t, to: { x: at.x, z: at.z, yaw: 0 } });
  }

  // knocked down: she flies, lands, slides, lies; then gets up and runs, or (dead) lies on
  lie(p, dt) {
    const W = this.sim.world;
    if (p.air || p.vx || p.vz) {
      const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
      if (W.col.blocked(nx, nz, false, p.y + 0.3)) (p.vx = 0), (p.vz = 0); // (a wall stops her)
      else (p.x = nx), (p.z = nz);
    }
    const floor = floorAt(W, p.x, p.z, p.y);
    if (p.air) {
      p.vy -= RUNOVER.g * dt;
      p.y += p.vy * dt;
      if (p.y <= floor) Object.assign(p, { y: floor, vy: 0, air: false, vx: p.vx * RUNOVER.land, vz: p.vz * RUNOVER.land });
    } else {
      p.y = floor;
      const v = Math.hypot(p.vx, p.vz), slow = Math.max(0, v - PEDS.slide * dt);
      (p.vx = v ? (p.vx * slow) / v : 0), (p.vz = v ? (p.vz * slow) / v : 0);
      if ((p.t -= dt) <= 0 && p.hp > 0) Object.assign(p, { state: 'flee', t: PEDS.flee }); // (up: and away from here)
    }
  }

  // the cars that moved: a driver's pushes a person out of its way; any other knocks her down if it came fast enough
  cars() {
    const movers = this.movers();
    for (const { c, sim } of movers) {
      if (Math.hypot(c.vx, c.vz) < 0.3) continue;
      let circles = null;
      for (const p of this.list) {
        if (p.state === 'in' || Math.abs(p.x - c.x) > 6 || Math.abs(p.z - c.z) > 6) continue;
        this.meet(c, (circles = circles || carCircles(c)), p, sim);
      }
    }
    // (cars coming at her fast scare those ahead of them)
    for (const { c } of movers) {
      const v = Math.hypot(c.vx, c.vz);
      if (v < PEDS.car || c.driver) continue;
      for (const p of this.list) {
        if (p.state === 'down' || p.state === 'in' || p.state === 'flee') continue;
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
        if (d < PEDS.ahead && (c.vx * dx + c.vz * dz) / (d || 1) > 0.8 * v) this.flee(p, c.x, c.z);
      }
    }
  }

  /**
   * A moving body (a car; a tram's car: trams.js) against a person: if one of its circles is on her, she is pushed out of
   * its way (a driver's car, one slower than RUNOVER.nudge into her, or she already lies) or knocked down.
   * @param {{x:number, y:number, z:number, vx:number, vz:number, driver?:any, tall?:number}} c @param {{x:number, z:number, r:number}[]} circles @param {Ped} p
   * @param {any} [by] the game told when it runs her down (online: its driver's)
   */
  meet(c, circles, p, by = this.sim) {
    const v = Math.hypot(c.vx, c.vz);
    if (p.state === 'in' || v < 0.3) return;
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || 1e-6, at = (c.vx * dx + c.vz * dz) / d;
    const k = circles.find(o => Math.hypot(o.x - p.x, o.z - p.z) < o.r + PEDS.r + RUNOVER.margin);
    if (!k || p.y > c.y + (c.tall || CAR_SHAPE.roof) || p.y + PEDS.h < c.y || (p.state === 'down' && !p.air && p.hp <= 0)) return;
    if (c.driver || at < RUNOVER.nudge || p.state === 'down') {
      // pushed out of its way, to the side she is on
      const ox = p.x - k.x, oz = p.z - k.z, od = Math.hypot(ox, oz) || 1e-6, by = k.r + PEDS.r + RUNOVER.margin - od;
      p.x += (ox / od) * by;
      p.z += (oz / od) * by;
      if (c.driver && p.state !== 'down') this.flee(p, c.x, c.z);
      return;
    }
    this.knock(p, c, at, v, by);
  }

  // a car came at her at `at` m/s (its speed v): she is hurt by it and thrown along its way and up; it loses a little
  /** @param {Ped} p @param {{x:number, z:number, vx:number, vz:number, tall?:number}} c @param {number} at @param {number} v @param {any} [sim] the game told */
  knock(p, c, at, v, sim = this.sim) {
    const sx = c.vx / v, sz = c.vz / v, side = (p.x - c.x) * sz - (p.z - c.z) * sx > 0 ? 1 : -1;
    p.hp = Math.max(0, p.hp - (at / RUNOVER.kill) * PEDS.hp);
    Object.assign(p, {
      state: 'down', air: true, turn: null, to: null, t: p.hp > 0 ? PEDS.down : PEDS.corpse,
      vx: c.vx * RUNOVER.throw + sz * side * RUNOVER.aside, vz: c.vz * RUNOVER.throw - sx * side * RUNOVER.aside, vy: Math.min(RUNOVER.liftMax, at * RUNOVER.lift),
    });
    if (!c.tall) (c.vx *= RUNOVER.keep), (c.vz *= RUNOVER.keep); // (a tram is not slowed: its timetable is its way)
    sim.tell('runDown', { dead: p.hp <= 0, x: p.x, z: p.z });
    for (const o of this.list) if (o !== p && o.state !== 'down' && o.state !== 'in' && Math.hypot(o.x - p.x, o.z - p.z) < PEDS.scare) this.flee(o, p.x, p.z);
  }
}

/** @param {number} x @param {number} z @returns {[number, number]} */
function unit(x, z) {
  const l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
}

/**
 * Where one walking her pavement is `d` m on from s m along the stretch from its point k (the walk goes on round, there
 * and back: it never ends): the stretch and m along it, the point, her way. A page online goes the room's walkers on
 * by it between the room's words of them (protocol.js packPed). @param {any} W
 */
export function walkOn(W, loop, k, s, d) {
  const pts = W.pedLoops[loop].pts, n = pts.length;
  let a = pts[k % n], b = pts[(k + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  s += d;
  for (let i = 0; i < 4 * n && s >= len; i++) {
    s -= len;
    k = (k + 1) % n;
    (a = pts[k]), (b = pts[(k + 1) % n]), (len = Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const tx = (b[0] - a[0]) / (len || 1), tz = (b[1] - a[1]) / (len || 1);
  return { k, s, x: a[0] + tx * s, z: a[1] + tz * s, yaw: Math.atan2(tx, tz) };
}
