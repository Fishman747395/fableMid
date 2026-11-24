// The trams of a real city (Warsaw), on its tram tracks, by a timetable (the numbers: config/city-life.js TRAMS).
// The lines are worked out from the map once (`linesOf`, kept beside the map, never in it): from each end of the
// tracks on, at every fork the straightest way on, until another end (or a line's most). A tram goes its line to the
// other end and back, speeding up and slowing down, standing at every stop on the way (a shelter by the track) and at
// the ends. Where each tram is, is worked out from the game's step alone (`at`): it keeps nothing between two steps,
// so a game that knows the step knows where every tram is (a replay, a server, a page that comes in late).
// A tram is a body: the cars that touch it are pushed out of its way as by a wall that moves (it never gives way), her
// too; the people of the street it knocks down as a car does (peds.js). Only those round her are in her game (`near`).
import { TICK } from './config/core.js';
import { TRAMS } from './config/city-life.js';
import { RUNOVER } from './config/vehicles.js';
import { carLand, outOfCircle } from './map.js';
import { carCircles, hitWalls } from './car.js';

const T = TRAMS;
/** @typedef {{x:number, z:number, yaw:number, y:number}} Unit  a car of a tram: its middle, its way, its floor's height */
/** @typedef {{id:number, line:number, v:number, vx:number, vz:number, stop:boolean, units:Unit[]}} Tram  v: m/s; stop: standing at a stop */

// ---- the lines: worked out once a map, kept beside it ----
/** @type {WeakMap<object, Map<string, any[]>>} */
const LINES = new WeakMap();

/**
 * The tram lines of a real city: each its points every TRAMS.step m (x, z, y: the height of its floor there, on a
 * bridge the bridge's), m along it at each, its length, its stops (m along it), its timetable.
 * @param {any} W @param {any} m a real city
 */
export function linesOf(W, m) {
  const byMap = LINES.get(W) || LINES.set(W, new Map()).get(W);
  let lines = byMap.get(m.id);
  if (lines) return lines;
  lines = [];
  const ways = m.map.rail.filter((/** @type {any[]} */ r) => r[0]).map((/** @type {any[]} */ [, l]) => {
    const pts = [];
    for (let i = 0; i < l.length; i += 2) pts.push([m.x + l[i] / 10, m.z - l[i + 1] / 10]);
    return pts;
  });
  // the tracks' ends: where ways meet (a metre apart at most)
  const node = (/** @type {number[]} */ p) => Math.round(p[0]) + ',' + Math.round(p[1]);
  /** @type {Map<string, {way:number, start:boolean}[]>} */
  const at = new Map();
  ways.forEach((w, i) => {
    for (const [p, start] of /** @type {[number[], boolean][]} */ ([[w[0], true], [w[w.length - 1], false]])) (at.get(node(p)) || at.set(node(p), []).get(node(p))).push({ way: i, start });
  });
  const used = new Set();
  // a line from an end of the tracks: its ways, each the right way round
  for (const [key, here] of at) {
    if (here.length !== 1 || used.has(here[0].way)) continue;
    let { way, start } = here[0], pts = [], len = 0;
    const mine = new Set();
    for (;;) {
      mine.add(way);
      used.add(way);
      const w = start ? ways[way] : [...ways[way]].reverse();
      for (const p of pts.length ? w.slice(1) : w) {
        if (pts.length) len += Math.hypot(p[0] - pts[pts.length - 1][0], p[1] - pts[pts.length - 1][1]);
        pts.push(p);
      }
      if (len > T.most) break;
      // on: the straightest way at the fork it has come to
      const end = pts[pts.length - 1], back = pts[pts.length - 2], hl = Math.hypot(end[0] - back[0], end[1] - back[1]) || 1;
      const hx = (end[0] - back[0]) / hl, hz = (end[1] - back[1]) / hl;
      let best = null, bd = Math.cos(T.fork);
      for (const o of at.get(node(end)) || []) {
        if (mine.has(o.way)) continue;
        const w = o.start ? ways[o.way] : [...ways[o.way]].reverse(), p = w[1], l = Math.hypot(p[0] - w[0][0], p[1] - w[0][1]) || 1;
        const d = ((p[0] - w[0][0]) * hx + (p[1] - w[0][1]) * hz) / l;
        if (d > bd) (bd = d), (best = o);
      }
      if (!best) break;
      ({ way, start } = best);
    }
    if (len >= Math.max(T.least, 2 * T.units * T.unit)) lines.push(build(W, m, pts, lines.length, key));
  }
  byMap.set(m.id, lines);
  return lines;
}

// a line from its points: even points every TRAMS.step m with their floor's height; its stops; its timetable
function build(W, m, raw, n, key) {
  /** @type {number[][]} */
  const pts = [], land = carLand(W);
  let y = W.groundAt(raw[0][0], raw[0][1]);
  for (let i = 0; i + 1 < raw.length; i++) {
    const a = raw[i], b = raw[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = 0; t < l; t += T.step) {
      const x = a[0] + ((b[0] - a[0]) * t) / l, z = a[1] + ((b[1] - a[1]) * t) / l;
      y = land.landAt(x, z, y); // (what a car's wheels go on: the ground, a bridge's deck; never a rock or a wall's top)
      pts.push([x, z, y]);
    }
  }
  const last = raw[raw.length - 1];
  pts.push([last[0], last[1], land.landAt(last[0], last[1], y)]);
  // (its height evened over TRAMS.even points each way: a footway's slab the track crosses, a metre over the street, is a
  // step a car's wheels take; a tram's floor goes over it, as its rails would)
  const ys = pts.map(p => p[2]);
  pts.forEach((p, i) => {
    let sum = 0, n = 0;
    for (let j = Math.max(0, i - T.even); j <= Math.min(ys.length - 1, i + T.even); j++) (sum += ys[j]), n++;
    p[2] = sum / n;
  });
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = s[s.length - 1];
  // its stops: the shelters by it (m along it), at least TRAMS.apart apart; and its two ends
  const P = m.props, shelter = P ? P.kinds.indexOf('shelter') : -1, stops = [0];
  if (shelter >= 0)
    for (const [k, px, py] of P.props) {
      if (k !== shelter) continue;
      const x = m.x + px / 10, z = m.z - py / 10;
      let bi = -1, bd = T.stop;
      for (let i = 0; i < pts.length; i += 2) {
        const d = Math.hypot(pts[i][0] - x, pts[i][1] - z);
        if (d < bd) (bd = d), (bi = i);
      }
      if (bi >= 0) stops.push(s[bi]);
    }
  stops.push(len);
  // (the timetable is the tram's tail's: its body is [tail, tail + its length] whichever way it goes, so it turns at an
  // end where it stands, never past it; at a stop its middle is at the shelter)
  const body = T.units * (T.unit + T.gap) - T.gap, way = len - body;
  const tails = stops.map(v => Math.max(0, Math.min(way, v - body / 2))).sort((a, b) => a - b);
  const kept = tails.filter((v, i) => i === 0 || i === tails.length - 1 || (v >= T.apart && way - v >= T.apart));
  const apart = kept.filter((v, i) => i === 0 || v - kept[i - 1] >= T.apart || i === kept.length - 1);
  return { n, key, pts, s, len, body, way, stops: apart, ...timetable(apart, way) };
}

// the time to go d m from a stop to a stop: up to speed, on, down (or up and down at once on a short way)
const runTime = d => (d >= (T.speed * T.speed) / T.accel ? d / T.speed + T.speed / T.accel : 2 * Math.sqrt(d / T.accel));
// m gone u s after a stop on a way of d m
function runGone(d, u) {
  const ta = T.speed / T.accel;
  if (d < T.speed * ta) {
    const h = Math.sqrt(d / T.accel); // (the top is halfway: up h s, down h s)
    return u < h ? (T.accel * u * u) / 2 : d - (T.accel * (2 * h - u) ** 2) / 2;
  }
  const total = runTime(d);
  if (u < ta) return (T.accel * u * u) / 2;
  if (u > total - ta) return d - (T.accel * (total - u) ** 2) / 2;
  return (T.speed * ta) / 2 + T.speed * (u - ta);
}

// a line's timetable: its legs there and back, each [the time it begins, its stop's m, m to the next, the run's s, the
// stand's s after it]; the time of a round
function timetable(stops, len) {
  const legs = [];
  let t = 0;
  for (const from of [0, 1])
    for (let i = 0; i + 1 < stops.length; i++) {
      const a = from === 0 ? stops[i] : len - stops[stops.length - 1 - i], b = from === 0 ? stops[i + 1] : len - stops[stops.length - 2 - i];
      const d = b - a, run = runTime(d), stand = i + 2 === stops.length ? T.turn : T.dwell;
      legs.push([t, a, d, run, stand, from === 0 ? 1 : -1]);
      t += run + stand;
    }
  return { legs, round: t, trams: Math.max(1, Math.round(len / T.spacing)) };
}

/**
 * Where a tram of a line is at time t (s): m along the line its tail is (its body is from there on, its length), which
 * way it goes (1: on, -1: back), its speed m/s, whether it stands at a stop.
 */
export function onLine(line, t) {
  const L = line.legs, u = ((t % line.round) + line.round) % line.round;
  let lo = 0, hi = L.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (L[mid][0] <= u) lo = mid;
    else hi = mid - 1;
  }
  const [t0, a, d, run, , dir] = L[lo], into = u - t0, gone = into >= run ? d : runGone(d, into);
  const dt = 0.05, v = into >= run ? 0 : Math.abs(runGone(d, Math.min(run, into + dt)) - gone) / dt;
  // (back: its m are counted from the far end)
  return { s: dir > 0 ? a + gone : line.way - a - gone, dir, v, stop: into >= run };
}

// the point `s` m along a line, its height, and the way the line goes there
function pointAt(line, s) {
  const S = line.s, P = line.pts, c = Math.max(0, Math.min(line.len, s));
  let lo = 0, hi = S.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (S[mid] <= c) lo = mid;
    else hi = mid;
  }
  const k = (c - S[lo]) / (S[hi] - S[lo] || 1), a = P[lo], b = P[hi];
  return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k };
}

/**
 * The trams round a place (within TRAMS.near) at time t (s of the game): where the timetable has each, its cars one after
 * another. The Sim asks it at its step; the page at the moment it draws (between two steps): a pure function of the map
 * and the time. @param {any} W @param {{x:number, z:number}} at @param {number} t @returns {Tram[]}
 */
export function tramsAt(W, at, t) {
  /** @type {Tram[]} */
  const out = [];
  if (!W.realCities) return out; // (a map with no real city: the island)
  for (const m of W.realCities) {
    if (Math.abs(at.x - m.x) > m.half + T.near || Math.abs(at.z - m.z) > m.half + T.near || !m.map.rail) continue;
    for (const line of linesOf(W, m))
      for (let i = 0; i < line.trams; i++) {
        // (a round's time split among the line's trams, each its own share later)
        const on = onLine(line, t + (line.round * i) / line.trams + line.n * 37), front = on.dir > 0 ? on.s + line.body : on.s, head = pointAt(line, front);
        if (Math.abs(head.x - at.x) > T.near || Math.abs(head.z - at.z) > T.near) continue;
        /** @type {Unit[]} */
        const units = [];
        for (let u = 0; u < T.units; u++) {
          // (its cars one after another from its front back; each turned along the track between its bogies)
          const back = u * (T.unit + T.gap), f = pointAt(line, front - on.dir * (back + 1.5)), r = pointAt(line, front - on.dir * (back + T.unit - 1.5));
          const mid = pointAt(line, front - on.dir * (back + T.unit / 2));
          units.push({ x: mid.x, z: mid.z, y: mid.y, yaw: Math.atan2(f.x - r.x, f.z - r.z) });
        }
        const yaw = units[0].yaw;
        out.push({ id: line.n * 100 + i, line: line.n, v: on.v, vx: Math.sin(yaw) * on.v, vz: Math.cos(yaw) * on.v, stop: on.stop, units });
      }
  }
  return out;
}

export class Trams {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** The trams round her in this step. @type {Tram[]} */
    this.near = [];
    /** The step the trams are where the timetable has them at: her game's own (null); online the room's her keys are stepped at (room.js walk, link.js step). @type {number | null} */
    this.at = null;
    this.off = false; // (a test of the streets' own shapes: no tram comes into its way)
  }

  /** The step's trams round her, where the timetable has them; then what they push. */
  step() {
    this.near = this.off ? [] : tramsAt(this.sim.world, this.sim.hero, (this.at ?? this.sim.tick) * TICK);
    if (this.near.length) this.push();
  }

  /** The circles a tram's car is made of (the cars, she and the people meet them). @param {Unit} u */
  static circles(u) {
    const n = Math.max(2, Math.round(T.unit / T.circle)), sx = Math.sin(u.yaw), sz = Math.cos(u.yaw), out = [];
    for (let i = 0; i < n; i++) {
      const at = (i / (n - 1) - 0.5) * (T.unit - T.wide);
      out.push({ x: u.x + sx * at, z: u.z + sz * at, r: T.wide / 2 });
    }
    return out;
  }

  // a tram gives way to nothing: a car in it is put out of it, and loses the speed it had into it (it takes the
  // tram's there); she on foot is put out of it; a person of the street it knocks down as a car does
  push() {
    const sim = this.sim, W = sim.world, h = sim.hero;
    for (const tr of this.near)
      for (const u of tr.units) {
        const ks = Trams.circles(u);
        for (const c of sim.cars) {
          if (Math.abs(c.x - u.x) > T.unit || Math.abs(c.z - u.z) > T.unit || Math.abs(c.y - u.y) > T.tall) continue;
          let hit = false;
          for (const k of carCircles(c))
            for (const q of ks) {
              const dx = k.x - q.x, dz = k.z - q.z, d = Math.hypot(dx, dz), over = k.r + q.r - d;
              if (over <= 0 || d < 1e-6) continue;
              const nx = dx / d, nz = dz / d, vn = (c.vx - tr.vx) * nx + (c.vz - tr.vz) * nz;
              c.x += nx * over;
              c.z += nz * over;
              if (vn < 0) (c.vx -= vn * nx * (1 + RUNOVER.margin)), (c.vz -= vn * nz * (1 + RUNOVER.margin));
              if (vn < -4 && c === sim.car && h.inCar) sim.tell('tramHit', { v: -vn });
              hit = true;
            }
          if (hit) (hitWalls(c, W), sim.awake.add(c));
        }
        if (!h.inCar && Math.abs(h.y - u.y) < T.tall && Math.abs(h.x - u.x) < T.unit && Math.abs(h.z - u.z) < T.unit) for (const q of ks) outOfCircle(h, 0.4, q, q.r);
        if (!sim.peds.off) for (const p of sim.peds.list) // (online the people are the room's: room-peds.js knocks them down)
          if (Math.abs(p.x - u.x) < T.unit && Math.abs(p.z - u.z) < T.unit) sim.peds.meet({ x: u.x, z: u.z, y: u.y, vx: tr.vx, vz: tr.vz, driver: false, tall: T.tall }, ks, p);
      }
  }
}
