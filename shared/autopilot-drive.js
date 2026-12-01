// The autopilot at the wheel (shared/autopilot.js): her way over the map's roads to a place, and the pedals that
// drive it, worked out by the street's drivers' own rule (traffic.js driverPedals: its lane a few metres ahead, its
// speed by the bends and by what is in its way, backing up when it gets nowhere). Her driver is no driver of the
// Sim's: it lives here, it reserves no junction of the game and takes no number of its luck (driverPedals is given a
// view of the game with a junctions' map and a luck of its own, and the way's turns are planned, never drawn).
// What it gives are keys: a key is down or not (protocol.js packInput), so a pedal of 0.4 is pressed in four steps of
// ten (`Keys`: the share kept over the steps), and the car's wheels, which turn at their own rate, follow the mean.
import { DRIVERS } from './config/core.js';
import { AUTOPILOT } from './config/autopilot.js';
import { roadsOf } from './roads.js';
import { driverPedals, newDriver } from './traffic.js';
import { forwardSpeed } from './car.js';

const drivable = rd => rd.kind !== 'rail' && !rd.rail;
const CUM = new WeakMap();
/** m along each road from its first point to each point (the map's own `len` where it is a list of them). */
function cumOf(W) {
  let C = CUM.get(W);
  if (!C) {
    C = W.roads.map(rd => {
      const out = new Float64Array(rd.pts.length);
      for (let i = 1; i < rd.pts.length; i++) out[i] = out[i - 1] + Math.hypot(rd.pts[i][0] - rd.pts[i - 1][0], rd.pts[i][1] - rd.pts[i - 1][1]);
      return out;
    });
    CUM.set(W, C);
  }
  return C;
}
const STOPS = new WeakMap();
/** Each road's points where a junction is, in their order. */
function stopsOf(W) {
  let S = STOPS.get(W);
  if (!S) {
    const X = roadsOf(W);
    S = X.at.map(at => [...at.keys()].filter(i => at[i] >= 0));
    STOPS.set(W, S);
  }
  return S;
}

/** The nearest point of a road a car may drive, within r m: [road, point], or null. */
export function nearestRoad(W, x, z, r) {
  let best = null, bd = Infinity;
  roadsOf(W).near(x, z, r, (ri, i) => {
    if (!drivable(W.roads[ri])) return;
    const p = W.roads[ri].pts[i], d = Math.hypot(p[0] - x, p[1] - z);
    if (d < bd) (bd = d), (best = [ri, i]);
  });
  return best;
}

/**
 * Her way over the roads from a road's point to another's: Dijkstra over the junctions (no turn back at one, never
 * the wrong way along a one-way road). Returns the turns to take (as traffic.js plans one: at point i of road ri on
 * to [road, point, way]), the way she sets off along her first road, and its length in m; null: no way.
 * @param W @param {[number, number]} from @param {[number, number]} to
 * @returns {{turns:{ri:number, i:number, to:[number, number, number]}[], dir:number, len:number} | null}
 */
export function route(W, from, to) {
  const X = roadsOf(W), C = cumOf(W), S = stopsOf(W), R = W.roads;
  const [r0, i0] = from, [rG, iG] = to;
  const ways = rd => (rd.oneway ? [rd.oneway] : [1, -1]);
  const arc = (ri, a, b) => Math.abs(C[ri][b] - C[ri][a]);
  // the next junction's point from point i of road ri, going `dir` (-1: none)
  const nextStop = (ri, i, dir) => {
    const L = S[ri];
    if (dir > 0) {
      for (const j of L) if (j > i) return j;
    } else for (let k = L.length - 1; k >= 0; k--) if (L[k] < i) return L[k];
    return -1;
  };
  const best = new Map(), came = new Map(), heap = [];
  let goal = Infinity;
  /** @type {{ri:number, a:number, b:number, dir:number, back:number} | null} */
  let goalCame = null;
  const push = (cost, id, leg) => {
    if (cost >= (best.get(id) ?? Infinity)) return;
    best.set(id, cost);
    came.set(id, leg);
    heap.push([cost, id]);
  };
  // along a road from (ri, i) going dir: the place, if it is on the way before the next junction; then that junction
  const along = (ri, i, dir, cost, back) => {
    if (i + dir < 0 || i + dir >= R[ri].pts.length) return;
    const j = nextStop(ri, i, dir);
    if (ri === rG && (iG - i) * dir >= 0 && (j < 0 || (j - iG) * dir >= 0)) {
      const c = cost + arc(ri, i, iG);
      if (c < goal) (goal = c), (goalCame = { ri, a: i, b: iG, dir, back });
    }
    if (j >= 0) push(cost + arc(ri, i, j), X.at[ri][j], { ri, a: i, b: j, dir, back });
  };
  for (const dir of ways(R[r0])) along(r0, i0, dir, 0, -1);
  while (heap.length) {
    let k = 0;
    for (let q = 1; q < heap.length; q++) if (heap[q][0] < heap[k][0]) k = q;
    const [cost, id] = heap.splice(k, 1)[0];
    if (cost > (best.get(id) ?? Infinity) || cost >= goal) continue;
    const inLeg = came.get(id);
    for (const [rj, j] of X.junctions[id].at) {
      if (!drivable(R[rj])) continue;
      for (const dir of ways(R[rj])) if (!(rj === inLeg.ri && dir === -inLeg.dir)) along(rj, j, dir, cost, id);
    }
  }
  if (!goalCame) return null;
  const legs = [];
  for (let leg = goalCame; leg; leg = leg.back >= 0 ? came.get(leg.back) || null : null) legs.unshift(leg);
  const turns = [];
  for (let k = 0; k < legs.length - 1; k++) {
    const L = legs[k], N = legs[k + 1];
    if (N.ri !== L.ri || N.dir !== L.dir) turns.push({ ri: L.ri, i: L.b, to: /** @type {[number, number, number]} */ ([N.ri, N.a, N.dir]) });
  }
  return { turns, dir: legs[0].dir, len: goal };
}

/** Pedals as keys: what a pedal of -1..1 asks, given as -1, 0 or 1 a step, the same on the mean. */
export class Keys {
  constructor() {
    this.acc = { throttle: 0, steer: 0 };
  }
  /** @param {'throttle' | 'steer'} k @param {number} v */
  key(k, v) {
    const a = (this.acc[k] += Math.max(-1, Math.min(1, v)));
    const out = a >= 0.5 ? 1 : a <= -0.5 ? -1 : 0;
    this.acc[k] -= out;
    return out;
  }
}

/** Her drive to a place: the way over the roads, her own driver along it. */
export class Drive {
  /**
   * @param {import('./sim.js').Sim} sim @param {{x:number, z:number}} to  the place
   */
  constructor(sim, to) {
    this.sim = sim;
    this.to = to;
    this.crossings = new Map(); // (her driver's own: it reserves no junction of the game)
    this.d = null; // her driver (traffic.js Driver), on the way
    this.turns = []; // the turns of her way still to take
    this.end = null; // the place's road point
    this.len = 0; // m of her way, as planned
    this.arrived = false;
  }

  /** Her way from where her car is. False: no road near the car or the place, or no way between. */
  plan() {
    const sim = this.sim, W = sim.world, c = sim.car, D = AUTOPILOT.drive;
    const a = nearestRoad(W, c.x, c.z, D.road), b = nearestRoad(W, this.to.x, this.to.z, D.road * 2);
    if (!a || !b) return false;
    const r = route(W, a, b);
    if (!r) return false;
    this.turns = r.turns;
    this.len = r.len;
    this.end = { x: W.roads[b[0]].pts[b[1]][0], z: W.roads[b[0]].pts[b[1]][1] };
    this.d = Object.assign(newDriver(a[0], a[1], r.dir), { rush: D.speed });
    return true;
  }

  /** The pedals of this step, as her driver presses them (-1..1). @returns {import('./car.js').Pedals} */
  pedals(dt) {
    const sim = this.sim, c = sim.car, d = /** @type {import('./traffic.js').Driver} */ (this.d);
    if (Math.hypot(c.x - this.end.x, c.z - this.end.z) < AUTOPILOT.drive.arrive) this.arrived = true;
    if (this.arrived) return { throttle: forwardSpeed(c) > 0.3 ? -1 : 0, steer: 0, handbrake: true };
    if (!d.turn && this.turns.length) d.turn = this.turns[0];
    const next = d.turn;
    // (a view of the game: the drivers' rule reads the map, the cars but hers, and asks a junction and its luck of it;
    // with its luck at the top, a driver takes no turn of its own but at a road's end)
    const view = Object.assign(Object.create(sim), { crossings: this.crossings, cars: sim.cars.filter(o => o !== c), random: () => 1 - 1e-9 });
    const p = driverPedals(view, Object.assign(Object.create(c), { driver: d }), dt);
    if (next && next === this.turns[0] && d.turn !== next) this.turns.shift(); // (the turn planned is taken)
    return p;
  }

  /** Her driver backs up now (the watchdog: she got nowhere). */
  back() {
    if (this.d) this.d.back = DRIVERS.backFor;
  }
}
