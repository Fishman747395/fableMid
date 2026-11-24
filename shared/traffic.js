// The drivers of the street. A driver does not move its car: it only presses the pedals, as she does, and the same
// physics (car.js) and the same crashes (crash.js) do the rest. So a car of the street can be rammed, spun round and
// shoved off its lane like any other, and its driver then steers it back.
//
// A driver knows its way as a place on the map's roads: a road, the point of it it drives to, and which way along it
// (roads.js). At a junction it may leave for another road; at a road's end it must, or turns back. What it does
// every step:
//   * steers at the point of its lane a few metres ahead (so it comes back to its lane from wherever it is);
//   * looks along its lane as far as it needs to stop, and holds a speed: the road's, slower into a bend, and no
//     faster than it can stop before what is in its way (a car, her on foot);
//   * a junction takes one car at a time: it asks for it on the way in, and waits short of it if another has it;
//   * behind a car nobody drives it waits a little, then goes round it by the middle of the road (behind one that
//     stands with its driver in it: a long while, then round it too);
//   * not moving with nothing in its way (its nose in a wall after a blow): it backs up and tries again.
// The drivers live round her: new ones appear on a road out of sight, those left far behind are gone (streetLife).
// So do the cars parked along the streets of the city the game is played in (parkedLife).
// Everything random (which way at a junction, where a new one appears) comes from the Sim's own seeded numbers.
import { BUSES } from './config/city-life.js';
import { busWant } from './buses.js';
import { DRIVERS as T, POLICE, HOME, CRASH } from './config/core.js';
import { forwardSpeed, specOf } from './car.js';
import { turnTo } from './hero.js';
import { roadsOf } from './roads.js';
import { lotKey } from './home.js';

/**
 * @typedef {Object} Driver
 * @property {number} ri  the road it is on
 * @property {number} i  the point of that road it drives to
 * @property {number} dir  +1 or -1: up or down the road's points
 * @property {{ri:number, i:number, to:[number, number, number]} | null} turn  what it has made up its mind to: at
 *   point i of road ri it goes on to [road, point, dir]
 * @property {number[]} seen  the last junctions it has made up its mind about (each is thought over once)
 * @property {number} own  the junction it holds ahead, -1: none
 * @property {number} leaving  the junction it is driving out of, -1: none
 * @property {number} line  s it has waited at a junction's line
 * @property {number} wait  s behind a standing car
 * @property {number} pass  s left of going round one
 * @property {number} stuck  s not moving
 * @property {number} back  s left of backing up
 * @property {{x:number, z:number} | null} goal  a place it is after (the police): at a junction it takes the way that heads for it
 * @property {number} rush  m/s, 0: none. On a chase: this fast whatever the road, no waiting at a junction's line, round a standing car at once
 * @property {number} flip  s until it may turn back on its road again
 */

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const BACK = 30; // m: its lane's line is drawn from this far behind the point it drives to
const SLOWEST = 2.5; // m/s: the sharpest corner is taken no slower
const STRETCH = 10; // m: a bend's sharpness is its turn over no more than this much road (two long stretches meet at a corner)

/** @returns {Driver} */
export const newDriver = (ri, i, dir) => ({ ri, i, dir, turn: null, seen: [], own: -1, leaving: -1, line: 0, wait: 0, pass: 0, stuck: 0, back: 0, goal: null, rush: 0, flip: 0 });

/** How fast the drivers go on a road, m/s. */
export const speedOf = rd => (rd.city ? T.speed.city : rd.id === 'M' ? T.speed.mount : rd.motorway ? T.speed.motorway : T.speed.road);

/** The lane's point at point i of road ri for a car going `dir`: `off` m to the right of the road's middle line. */
export function lanePt(W, ri, i, dir, off = T.lane) {
  const rd = W.roads[ri], p = rd.pts[i], t = rd.tan[i], o = Math.min(off, rd.w / 2 - T.edge);
  return [p[0] - t[1] * dir * o, p[1] + t[0] * dir * o];
}

// The point of its way after (ri, i, dir): the turn it has planned there; else on along the road; at a road's end,
// back the way it came.
function after(W, d, ri, i, dir) {
  if (d.turn && d.turn.ri === ri && d.turn.i === i) return d.turn.to;
  const rd = W.roads[ri], n = rd.pts.length;
  if (rd.closed) return [ri, (i + dir + n) % n, dir];
  return i + dir < 0 || i + dir >= n ? [ri, i - dir, -dir] : [ri, i + dir, dir];
}

// A junction on its way, seen for the first time: does it leave its road here, and for which? (At its road's end it
// must, if there is a way on.) Thought over once: the answer stays (d.turn) until it has driven it.
function think(sim, d, ri, i, dir) {
  const W = sim.world, X = roadsOf(W), id = X.at[ri][i];
  if (id < 0 || d.turn || d.seen.includes(id)) return;
  d.seen.push(id);
  if (d.seen.length > 4) d.seen.shift();
  const rd = W.roads[ri], end = !rd.closed && (i + dir < 0 || i + dir >= rd.pts.length);
  if (!d.goal && !end && sim.random() >= T.turn) return;
  // the ways on: each other road here, up it or down it (never against a one-way, never into a road's last points)
  const ways = [];
  for (const [rj, j] of X.junctions[id].at) {
    const o = W.roads[rj];
    if (rj === ri) continue;
    for (const to of [1, -1]) if ((!o.oneway || to === o.oneway) && (o.closed || (j + to * 3 >= 0 && j + to * 3 < o.pts.length))) ways.push([rj, j, to]);
  }
  if (d.goal) {
    // after a place: the way that heads straightest for it, its own road too (no turn) unless it ends here
    const p = rd.pts[i], gx = d.goal.x - p[0], gz = d.goal.z - p[1];
    const toGoal = (r, k, to) => (W.roads[r].tan[k][0] * gx + W.roads[r].tan[k][1] * gz) * to;
    let best = null, most = end ? -Infinity : toGoal(ri, i, dir);
    for (const w of ways) if (toGoal(w[0], w[1], w[2]) > most) (most = toGoal(w[0], w[1], w[2])), (best = w);
    if (best) d.turn = { ri, i, to: best };
    return;
  }
  if (ways.length) d.turn = { ri, i, to: ways[Math.floor(sim.random() * ways.length)] };
}

// Its lane ahead, as a line of points: where each is, how far along the line (m), the junction there (-1: none), and
// how fast the bend at it may be taken. One list for every driver's every step (no litter).
const P = { n: 0, x: [], z: [], s: [], id: [], v: [] };

// Draws its lane ahead into P: from BACK m behind the point it drives to, on along its way for `far` m past the car.
// Returns how far along that line the car itself is.
function lookAhead(sim, c, d, off, far) {
  const W = sim.world, X = roadsOf(W), t = W.roads[d.ri].tan[d.i];
  let [x, z] = lanePt(W, d.ri, d.i, d.dir, off), ri = d.ri, i = d.i, dir = d.dir, s = BACK;
  const bx = x - t[0] * d.dir * BACK, bz = z - t[1] * d.dir * BACK;
  const at = (c.x - bx) * t[0] * d.dir + (c.z - bz) * t[1] * d.dir;
  P.x[0] = bx;
  P.z[0] = bz;
  P.s[0] = 0;
  P.id[0] = -1;
  P.n = 1;
  for (;;) {
    think(sim, d, ri, i, dir);
    const k = P.n++;
    P.x[k] = x;
    P.z[k] = z;
    P.s[k] = s;
    P.id[k] = X.at[ri][i];
    if (s - at > far || k > 60) break;
    [ri, i, dir] = after(W, d, ri, i, dir);
    const [nx, nz] = lanePt(W, ri, i, dir, off);
    s += Math.hypot(nx - x, nz - z);
    x = nx;
    z = nz;
  }
  // how fast each bend may be taken: v² / R is the pull across the car, R = the road it turns over / the angle it turns by
  for (let k = 1; k < P.n; k++) {
    P.v[k] = Infinity;
    if (k === P.n - 1) break;
    const ax = P.x[k] - P.x[k - 1], az = P.z[k] - P.z[k - 1], bx2 = P.x[k + 1] - P.x[k], bz2 = P.z[k + 1] - P.z[k];
    const la = Math.hypot(ax, az), lb = Math.hypot(bx2, bz2);
    if (la < 1e-6 || lb < 1e-6) continue;
    const turn = Math.abs(Math.atan2(ax * bz2 - az * bx2, ax * bx2 + az * bz2));
    if (turn > 0.02) P.v[k] = Math.max(SLOWEST, Math.sqrt((T.bend * Math.min(STRETCH, (la + lb) / 2)) / turn));
  }
  return at;
}

// How much free way it has on its lane's line (P), and what ends it: the nearest car or her ahead, measured along the
// line and across it (not along the car's nose: shoved askew, it still looks down its lane). at: where the car is
// along the line. still: a car nobody drives.
function wayAhead(sim, c, at, far) {
  const h = sim.hero, len = specOf(c).len;
  let best = { room: Infinity, still: false, speed: 0 };
  const see = (x, z, side, body, still, vx, vz) => {
    for (let k = 0; k < P.n - 1; k++) {
      const sx = P.x[k + 1] - P.x[k], sz = P.z[k + 1] - P.z[k], l = Math.hypot(sx, sz);
      if (l < 1e-6) continue;
      const along = ((x - P.x[k]) * sx + (z - P.z[k]) * sz) / l, across = Math.abs((x - P.x[k]) * sz - (z - P.z[k]) * sx) / l;
      if (along < 0 || along > l || across >= side) continue;
      const ahead = P.s[k] + along - at;
      if (ahead > 0 && ahead - body < best.room) best = { room: ahead - body, still, speed: Math.max(0, (vx * sx + vz * sz) / l) };
    }
  };
  for (const o of sim.cars) {
    if (o === c || Math.abs(o.x - c.x) > far || Math.abs(o.z - c.z) > far || Math.abs(o.y - c.y) > 3) continue;
    const driven = o.driver || (o === sim.car && h.inCar);
    const still = !driven && Math.hypot(o.vx, o.vz) < 0.5;
    see(o.x, o.z, T.side, len / 2 + specOf(o).len / 2 + (still ? T.room : T.gap), still, o.vx, o.vz);
  }
  if (!h.inCar && Math.abs(h.y - c.y) < 3) see(h.x, h.z, T.hero, len / 2 + T.gap, false, 0, 0);
  return best;
}

/** A junction is free again (its driver has left it, or has lost the wheel). @param {import('./car.js').Car} c */
export function letGo(sim, c) {
  const d = c.driver;
  for (const id of [d.own, d.leaving]) if (sim.crossings.get(id) === c.id) sim.crossings.delete(id);
  d.own = d.leaving = -1;
}

/**
 * The pedals of a car's driver for this step.
 * @param {import('./sim.js').Sim} sim @param {import('./car.js').Car} c @returns {import('./car.js').Pedals}
 */
export function driverPedals(sim, c, dt) {
  const W = sim.world, X = roadsOf(W), d = c.driver, v = forwardSpeed(c);
  // the point it drives to: the next of its way, once this one is near or behind it
  for (let n = 0; n < 8; n++) {
    const [lx, lz] = lanePt(W, d.ri, d.i, d.dir), t = W.roads[d.ri].tan[d.i];
    if (Math.hypot(lx - c.x, lz - c.z) > T.look && ((lx - c.x) * t[0] + (lz - c.z) * t[1]) * d.dir > 0) break;
    think(sim, d, d.ri, d.i, d.dir);
    if (X.at[d.ri][d.i] === d.own && d.own >= 0) {
      // (into the junction it holds: the one before it is let go of)
      if (d.leaving >= 0 && sim.crossings.get(d.leaving) === c.id) sim.crossings.delete(d.leaving);
      d.leaving = d.own;
      d.own = -1;
    }
    const turned = d.turn && d.turn.ri === d.ri && d.turn.i === d.i;
    [d.ri, d.i, d.dir] = after(W, d, d.ri, d.i, d.dir);
    if (turned) d.turn = null;
  }
  // after a place that is behind it on its road (and no junction took it there): it turns back, now and then
  d.flip = Math.max(0, d.flip - dt);
  if (d.goal && !d.turn && !d.flip && !W.roads[d.ri].oneway) {
    const t = W.roads[d.ri].tan[d.i], gx = d.goal.x - c.x, gz = d.goal.z - c.z, far = Math.hypot(gx, gz);
    if (far > T.look && (t[0] * gx + t[1] * gz) * d.dir < -0.5 * far) (d.dir = -d.dir), (d.flip = T.flip), (d.seen.length = 0);
  }
  if (d.leaving >= 0) {
    // (left: far enough from its middle, and its middle behind the car. Far from it alone is not left: the point of
    // its road at a junction is behind a driver's eyes before the car has come to the junction at all)
    const J = X.junctions[d.leaving], dx = c.x - J.x, dz = c.z - J.z;
    if (Math.hypot(dx, dz) > J.r + T.clear && dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw) > 0) (sim.crossings.get(d.leaving) === c.id && sim.crossings.delete(d.leaving)), (d.leaving = -1);
  }

  const stopFor = room => Math.sqrt(2 * T.brake * Math.max(0, room)); // the speed it can still stop from in that room
  const road = d.rush || speedOf(W.roads[d.ri]), far = specOf(c).len + T.gap + T.reserve + Math.max(v, 5) ** 2 / (2 * T.brake);
  const at = lookAhead(sim, c, d, d.pass > 0 ? 0 : T.lane, far); // (going round a car: the road's middle)

  // the speed it wants: the road's; into a bend what the bend takes, reached by braking in time
  let want = road;
  for (let k = 1; k < P.n; k++) if (P.v[k] < road) want = Math.min(want, Math.sqrt(P.v[k] ** 2 + 2 * T.brake * Math.max(0, P.s[k] - at)));
  // the junction ahead: one car at a time
  let k = 1;
  while (k < P.n && !(P.id[k] >= 0 && P.id[k] !== d.leaving && X.junctions[P.id[k]].real && P.s[k] > at)) k++;
  if (k < P.n && !d.rush) {
    const id = P.id[k], J = X.junctions[id], toEdge = Math.hypot(c.x - J.x, c.z - J.z) - J.r;
    if (d.own !== id && toEdge < T.reserve && (!sim.crossings.has(id) || d.line > T.giveUp)) {
      if (d.own >= 0) letGo(sim, c);
      sim.crossings.set(id, c.id);
      d.own = id;
    }
    if (d.own !== id) want = Math.min(want, stopFor(toEdge - T.stopLine));
    d.line = d.own !== id && v < 0.5 && toEdge < T.reserve ? d.line + dt : 0;
  } else d.line = 0;
  // what is in its way
  const way = wayAhead(sim, c, at, far);
  want = Math.min(want, stopFor(way.room) + way.speed);
  if (c.type === 'bus') want = Math.min(want, busWant(sim, c, d, dt, stopFor)); // (its stops: buses.js)
  // behind a car nobody drives: patience, then round it (a car that stands with a driver in it: a longer patience)
  d.wait = way.room < 2 && (way.still || way.speed < 0.3) ? d.wait + dt : 0;
  if (d.wait > (d.rush ? 0 : way.still ? T.patience : T.jam)) (d.pass = T.passFor), (d.wait = 0);
  else if (d.pass > 0 && way.room > road) d.pass = Math.max(0, d.pass - dt);

  // It steers at the point of its lane's line `look` m ahead of where it is along it. Its nose far off that way (a
  // corner it is turning, a blow that spun it): slowly, as round a bend of that much turn over that much road.
  let n = 1;
  while (n < P.n - 1 && P.s[n] < at + T.look) n++;
  const f = clamp((at + T.look - P.s[n - 1]) / Math.max(1e-6, P.s[n] - P.s[n - 1]), 0, 1);
  const off = turnTo(c.yaw, Math.atan2(P.x[n - 1] + (P.x[n] - P.x[n - 1]) * f - c.x, P.z[n - 1] + (P.z[n] - P.z[n - 1]) * f - c.z));
  const steer = clamp(off * T.steer, -1, 1);
  if (Math.abs(off) > 0.02) want = Math.min(want, Math.max(SLOWEST, Math.sqrt((T.bend * T.look) / Math.abs(off))));

  // not moving though the way is free: back up a little, the wheels the other way
  d.stuck = want > 1 && Math.abs(v) < 0.3 && d.back <= 0 ? d.stuck + dt : 0;
  if (d.stuck > T.stuck) (d.back = T.backFor), (d.stuck = 0);
  if (d.back > 0) {
    d.back -= dt;
    return { throttle: -T.gas, steer: -steer, handbrake: false };
  }
  if (want < 0.3 && v < 0.3) return { throttle: 0, steer, handbrake: true }; // waiting: it holds still
  // (the brake only while it rolls forward: the same pedal at rest would be the reverse gear)
  const throttle = v < want - 0.5 ? T.gas : v > want + 0.5 && v > 0.2 ? -clamp((v - want) / 6, 0.1, 1) : 0;
  return { throttle, steer, handbrake: false };
}

/**
 * A place for a new car on a road round (x, z), r0..r1 m from it, in its lane, clear of her and of every car: where it
 * is, which way it heads, its place on the roads. Null: no good place this time (the caller tries again later).
 */
export function roadPlace(sim, x0, z0, r0, r1) {
  const W = sim.world, X = roadsOf(W), h = sim.hero;
  for (let tries = 0; tries < 6; tries++) {
    const a = sim.random() * Math.PI * 2, r = r0 + sim.random() * (r1 - r0);
    const found = X.nearest(x0 + Math.cos(a) * r, z0 + Math.sin(a) * r, 60);
    if (!found) continue;
    const [ri, i] = found, rd = W.roads[ri];
    if (i < 2 || i > rd.pts.length - 3 || (rd.deck && rd.deck[i])) continue; // (not on a bridge: a car is put on the ground)
    const dir = rd.oneway || (sim.random() < 0.5 ? 1 : -1), [x, z] = lanePt(W, ri, i, dir), t = rd.tan[i];
    if (Math.hypot(h.x - x, h.z - z) < r0 * 0.8 || W.col.blocked(x, z)) continue;
    if (sim.cars.some(c => Math.abs(c.x - x) < T.apart && Math.abs(c.z - z) < T.apart)) continue;
    return { x, z, yaw: Math.atan2(t[0] * dir, t[1] * dir), ri, i, dir };
  }
  return null;
}

// A new car of the street on a road out of her sight, rolling (now and then a police patrol). Null: no good place this time.
function arrive(sim) {
  const h = sim.hero, at = roadPlace(sim, h.x, h.z, T.near[0], T.near[1]);
  if (!at) return null;
  const patrol = sim.random() < T.patrol;
  const types = sim.world.realCityAt(at.x, at.z) ? BUSES.types : T.types; // (a real city's streets: buses, more taxis)
  const type = patrol ? 'police' : types[Math.floor(sim.random() * types.length)];
  // (the paint drawn as ever, a bus's then laid over it: the numbers the other drivers get stay the same)
  const paint = patrol ? POLICE.color : T.colors[Math.floor(sim.random() * T.colors.length)], color = type === 'bus' ? BUSES.color : paint;
  const c = sim.addCar({ type, color, x: at.x, z: at.z, yaw: at.yaw });
  const v = speedOf(sim.world.roads[at.ri]) * T.start;
  c.tmp = true;
  if (patrol) c.patrol = true;
  c.driver = newDriver(at.ri, at.i, at.dir);
  c.vx = Math.sin(c.yaw) * v;
  c.vz = Math.cos(c.yaw) * v;
  return c;
}

/**
 * The cars parked along the streets of the city the game is played in (home.js) are cars of the game only round her,
 * as the drivers are: thousands stand about Warsaw, and every car of the game is looked at by every driver every
 * step. One she has left far behind is gone (never the one she drives or drove last), and stands at its place again
 * when she is back, whatever she did with it.
 * @param {import('./sim.js').Sim} sim
 */
export function parkedLife(sim) {
  if (!sim.world.home) return; // (a map with no city the game is played in, the island: nothing is parked)
  const { cars, lots } = sim.world.home, P = HOME.parked, h = sim.hero, here = new Set();
  const by = (c, d) => Math.abs(c.x - h.x) < d && Math.abs(c.z - h.z) < d;
  if (sim.cars.some(c => c.lot !== undefined && c !== sim.car && !by(c, P.far))) sim.cars = sim.cars.filter(c => c.lot === undefined || c === sim.car || by(c, P.far));
  for (const c of sim.cars) if (c.lot !== undefined) here.add(c.lot);
  for (let x = h.x - P.near; x < h.x + P.near + P.cell; x += P.cell)
    for (let z = h.z - P.near; z < h.z + P.near + P.cell; z += P.cell)
      for (const i of lots.get(lotKey(x, z)) || []) {
        const p = cars[i];
        // (not onto a car that stands at its place now: hers left there, a driver waiting)
        if (here.has(i) || !by(p, P.near) || sim.cars.some(c => Math.hypot(c.x - p.x, c.z - p.z) < CRASH.reach)) continue;
        sim.addCar(p).lot = i;
      }
}

/**
 * The street lives round her: now and then the cars of the street left far behind are gone (never the one she drives
 * or drove last), and a new one comes if too few drive near her.
 * @param {import('./sim.js').Sim} sim
 */
export function streetLife(sim, dt) {
  sim.life -= dt;
  if (sim.life > 0) return;
  sim.life = T.every;
  if (sim.world.street === false) return; // (a map whose roads no traffic lives on yet: the island)
  parkedLife(sim);
  const W = sim.world, h = sim.hero, from = c => Math.hypot(c.x - h.x, c.z - h.z);
  const stay = sim.cars.filter(c => !c.tmp || c === sim.car || from(c) < T.far);
  if (stay.length < sim.cars.length) {
    for (const c of sim.cars) if (c.driver && !stay.includes(c)) letGo(sim, c);
    sim.cars = stay;
  }
  const drivers = sim.cars.filter(c => c.driver);
  if (drivers.length >= T.max) return;
  const city = W.cityAt(h.x, h.z) || W.realCityAt(h.x, h.z); // (a city's streets are busier than a highway)
  if (drivers.filter(c => from(c) < T.near[1] + 30).length < (city ? T.perCity : T.perHero)) arrive(sim);
}
