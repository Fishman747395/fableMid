// The buses of a real city's streets (Warsaw): drivers of the street (traffic.js) in a bus, who stop at the stops on
// their way. A stop is a shelter on the right of the bus's way (the map's street things: real-city props, `shelter`), a
// little ahead: the bus slows to stand by it, stands BUSES.dwell s, and drives on; it does not stop at that one again.
// The shelters are looked up by squares, worked out once a map and kept beside it (never in it).
import { BUSES } from './config/city-life.js';

/** @type {WeakMap<object, Map<number, number[][]>>} */
const SHELTERS = new WeakMap();
const key = (x, z) => Math.floor(x / BUSES.cell) * 100003 + Math.floor(z / BUSES.cell);

// the shelters of the real cities of a map, by squares: [x, z] each
function sheltersOf(W) {
  let s = SHELTERS.get(W);
  if (s) return s;
  s = new Map();
  for (const m of W.realCities || []) {
    const P = m.props, k = P ? P.kinds.indexOf('shelter') : -1;
    if (k < 0) continue;
    for (const [kind, px, py] of P.props) {
      if (kind !== k) continue;
      const x = m.x + px / 10, z = m.z - py / 10, c = key(x, z);
      (s.get(c) || s.set(c, []).get(c)).push([x, z]);
    }
  }
  SHELTERS.set(W, s);
  return s;
}

/**
 * The speed a bus's driver may go at for its stops (Infinity: none near): it slows to stand by the next stop ahead on its
 * right, stands there, then goes on. Its stop is a word of its driver (`d.stop`): [x, z, s left to stand].
 * @param {import('./sim.js').Sim} sim @param {import('./car.js').Car} c @param {any} d its driver
 * @param {number} dt @param {(room: number) => number} stopFor the speed it can still stop from in that room
 */
export function busWant(sim, c, d, dt, stopFor) {
  const sx = Math.sin(c.yaw), sz = Math.cos(c.yaw), rx = -sz, rz = sx; // (its way; its right)
  if (!d.stop) {
    // the nearest shelter ahead, on its right, by its way
    const S = sheltersOf(sim.world);
    let best = null, bd = BUSES.ahead;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const [x, z] of S.get(key(c.x + i * BUSES.cell, c.z + j * BUSES.cell)) || []) {
          const ax = x - c.x, az = z - c.z, along = ax * sx + az * sz, side = ax * rx + az * rz;
          if (along < BUSES.least || along > bd || side < 0 || side > BUSES.side || (d.last && d.last[0] === x && d.last[1] === z)) continue;
          (bd = along), (best = [x, z, BUSES.dwell]);
        }
    if (!best) return Infinity;
    d.stop = best;
  }
  const [x, z] = d.stop, along = (x - c.x) * sx + (z - c.z) * sz;
  // (past it: it has missed it, or stood there — on to the next)
  if (along < -BUSES.least) {
    d.last = [x, z];
    d.stop = null;
    return Infinity;
  }
  if (along > BUSES.at) return stopFor(along - BUSES.at);
  if (Math.hypot(c.vx, c.vz) > 0.5) return 0;
  if ((d.stop[2] -= dt) > 0) return 0;
  d.last = [x, z];
  d.stop = null;
  return Infinity;
}
