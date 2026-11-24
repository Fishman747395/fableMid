// A ride in the metro (Warsaw's: the trains standing at the stations, W.subway, world/under-build.js): F by a train
// takes her to the next station of its line the way she looks (at an interchange, of either line); the ride is a short
// wait (TRAIN.ride s) in which nothing she presses moves her, and it sets her down by a train of the station she rode to.
// The page draws the wait (client/metro-view.js) and names the station she would ride to (client/hud.js).
// The Sim's own: no DOM, no three.js, no Math.random, no clock.
import { TRAIN } from './config/core.js';
import { sin, cos, atan2 } from './worldgen/det.js';

/** @typedef {{line: string, from: string, to: string, t: number}} Ride */

export class MetroRide {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** The ride she is on, or null. @type {Ride | null} */
    this.ride = null;
  }

  /** Where F would take her from where she stands, looking as she looks: {line, from, to}, or null. */
  near() {
    const h = this.sim.hero, M = this.sim.world.subway;
    if (!M || this.ride || h.inCar || h.dead || h.air) return null;
    const here = M.trains.find((/** @type {any} */ t) => Math.abs(t.y - h.y) < 1.5 && sideOf(t, h.x, h.z) <= TRAIN.half + TRAIN.board);
    if (!here) return null;
    // the stations next to hers on the lines through it; the one most ahead of her
    const fx = sin(h.yaw), fz = cos(h.yaw);
    let best = null, bd = -Infinity;
    for (const l of M.lines) {
      const k = l.stops.indexOf(here.stop);
      if (k < 0) continue;
      for (const to of [l.stops[k - 1], l.stops[k + 1]]) {
        const there = to && M.trains.find((/** @type {any} */ t) => t.stop === to);
        if (!there) continue;
        const dx = there.spot.x - here.spot.x, dz = there.spot.z - here.spot.z, d = (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1);
        if (d > bd) (bd = d), (best = { line: l.ref, from: here.stop, to });
      }
    }
    return best;
  }

  /** F: she boards, if she is by a train; false if she is not (F goes on: sim.js). */
  use() {
    const way = this.near();
    if (!way) return false;
    this.ride = { ...way, t: 0 };
    const h = this.sim.hero;
    h.vx = h.vz = h.vy = 0;
    h.rush = null;
    this.sim.tell('metroGo', { line: way.line, to: way.to });
    return true;
  }

  /** A step of her ride: true while she rides (nothing she presses is done); at its end she is set down by her station's train. */
  step(/** @type {number} */ dt) {
    const r = this.ride;
    if (!r) return false;
    r.t += dt;
    if (r.t < TRAIN.ride) return true;
    this.ride = null;
    const sim = this.sim, h = sim.hero, there = sim.world.subway.trains.find((/** @type {any} */ t) => t.stop === r.to);
    // (she steps out looking along the platform, the way the train goes on: not into its side)
    Object.assign(h, { x: there.spot.x, z: there.spot.z, y: there.spot.y, vx: 0, vy: 0, vz: 0, air: false, yaw: atan2(there.bx - there.ax, there.bz - there.az) });
    sim.tell('metroCome', { line: r.line, to: r.to });
    return false;
  }
}

// how far a point is from a train's middle line (m)
function sideOf(/** @type {any} */ t, /** @type {number} */ x, /** @type {number} */ z) {
  const dx = t.bx - t.ax, dz = t.bz - t.az, l2 = dx * dx + dz * dz || 1;
  const s = Math.max(0, Math.min(1, ((x - t.ax) * dx + (z - t.az) * dz) / l2));
  return Math.hypot(x - t.ax - dx * s, z - t.az - dz * s);
}
