// The people of the town of Hope who walk its streets and give her tasks (config/hope-quests.js FOLK, HOPE_NPCS):
// each walks a round of its own on the pavements (W.hopeTown.loops: hope-town.js), staying a while at each corner,
// and stops, turns to her and waits while she stands by him (on foot, FOLK.stop m near, not running past), so that
// she can talk.
//   the rounds    a pure function of the map: their corners, a pace and stays of each one's own luck, worked out
//                 once for a map (roundsOf)
//   where now     the room's schedule (the step's time, as the hour: alone the Sim's step, online the step the room
//                 gives her game) less how long he has waited for her (`lag`, s): his place on his round at that time.
//                 While he waits his lag grows; standing at a corner afterwards he cuts his stay short until he is
//                 back on the schedule (never a jump: he leaves the corner sooner). So every game of the room, the
//                 page's and the server's, has him on the same schedule, and her page's foresight of her own steps
//                 agrees with the room's of them.
//   replayed      a step her page plays again over the server's word (client/link.js) is not counted twice: a
//                 step's wait is decided once, the first time that step is stepped (`last`), never undone
// Her game's own (sim.quests.folk): nothing of it goes on the wire. Plain functions and numbers: no DOM, no
// three.js, no Math.random, no clock; the luck of the rounds is a stream of their own.
import { FOLK, HOPE_NPCS } from './config/hope-quests.js';
import { TICK, HERO } from './config/core.js';
import { floorAt } from './map.js';
import { rng } from './noise.js';
import { atan2, hypot } from './worldgen/det.js';

const kept = new WeakMap(); // the map → the rounds

/**
 * The rounds of the town's walking people: by key, its legs (a stay: {t0, t1, at:{x, z, yaw}}; a walk: {t0, t1,
 * a, b, len, speed}) and the length of the round T s, and where in it he is at the time 0. Empty: no town.
 * @returns {Record<string, {legs:any[], T:number, at:number}>}
 */
export function roundsOf(W) {
  if (kept.has(W)) return kept.get(W);
  const t = W.hopeTown, out = /** @type {Record<string, any>} */ ({});
  if (t && t.loops && t.loops.length)
    FOLK.who.forEach((key, i) => {
      const luck = rng((W.seed ^ FOLK.luck ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0), loop = t.loops[i % t.loops.length];
      const pts = luck() < 0.5 ? [...loop] : [...loop].reverse(), speed = FOLK.walk[0] + luck() * (FOLK.walk[1] - FOLK.walk[0]), legs = [];
      let s = 0;
      pts.forEach((p, k) => {
        const q = pts[(k + 1) % pts.length], o = pts[(k + pts.length - 1) % pts.length], stay = FOLK.stay[0] + luck() * (FOLK.stay[1] - FOLK.stay[0]);
        // (at a corner he looks along the way he came, a little turned: at the street, the shop windows)
        legs.push({ t0: s, t1: s + stay, at: { x: p[0], z: p[1], yaw: atan2(p[0] - o[0], p[1] - o[1]) } });
        s += stay;
        const len = hypot(q[0] - p[0], q[1] - p[1]);
        legs.push({ t0: s, t1: s + len / speed, a: p, b: q, len, speed });
        s += len / speed;
      });
      out[key] = { legs, T: s, at: luck() * s };
    });
  kept.set(W, out);
  return out;
}

/** Where on his round one is `u` s along it: {x, z, yaw, act, speed, leg}. */
function along(R, u) {
  const v = ((u % R.T) + R.T) % R.T, leg = R.legs.find(l => v < l.t1) || R.legs[R.legs.length - 1];
  if (leg.at) return { x: leg.at.x, z: leg.at.z, yaw: leg.at.yaw, act: 'idle', speed: 0, leg, v };
  const f = Math.min(1, Math.max(0, (v - leg.t0) / (leg.t1 - leg.t0)));
  return { x: leg.a[0] + (leg.b[0] - leg.a[0]) * f, z: leg.a[1] + (leg.b[1] - leg.a[1]) * f, yaw: atan2(leg.b[0] - leg.a[0], leg.b[1] - leg.a[1]), act: 'walk', speed: leg.speed, leg, v };
}

export class HopeFolk {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** How long each has waited for her, s, by key (behind the schedule by that much). @type {Record<string, number>} */
    this.lag = {};
    /** Whether each waits for her now, by key. @type {Record<string, boolean>} */
    this.held = {};
    this.last = -1; // the last step whose waits are decided (a step played again is not counted twice)
  }
  /** The rounds of this game's map. */
  get rounds() {
    return roundsOf(this.sim.world);
  }
  /** Does this person walk a round here? @param {string} key */
  has(key) {
    return !!this.rounds[key];
  }

  /** Every step (quests.js step): who waits for her, who walks on, who cuts a stay short. */
  step() {
    const sim = this.sim, k = sim.tick, R = this.rounds;
    if (k <= this.last) return;
    this.last = k;
    const h = sim.hero, near = !h.inCar && !h.dead && Math.hypot(h.vx, h.vz) <= FOLK.slow, time = k * TICK; // (she who runs past is not waited for)
    for (const key in R) {
      const r = R[key], lag = this.lag[key] || 0, p = along(r, time + r.at - lag);
      const y = floorAt(sim.world, p.x, p.z, sim.world.groundAt(p.x, p.z) + 1);
      const wait = near && hypot(h.x - p.x, h.z - p.z) < FOLK.stop && Math.abs(h.y - y) < HERO.h;
      this.held[key] = wait;
      if (wait) this.lag[key] = (lag + TICK) % r.T; // (a whole round behind is where he is: no further behind)
      else if (lag > 0 && p.act === 'idle') this.lag[key] = lag - Math.min(lag, p.leg.t1 - p.v); // (back on the schedule: his stay cut short)
    }
  }

  /**
   * Where one of them is now (`part`: a share of a step on, for the picture between two steps): {key, x, y, z, yaw,
   * r, act: 'walk' | 'idle', speed}; waiting for her, he stands facing her. Null: no such one here.
   * @param {string} key @param {number} [part]
   */
  at(key, part = 0) {
    const r = this.rounds[key];
    if (!r) return null;
    const sim = this.sim, held = this.held[key], p = along(r, (sim.tick + (held ? 0 : part)) * TICK + r.at - (this.lag[key] || 0));
    const y = floorAt(sim.world, p.x, p.z, sim.world.groundAt(p.x, p.z) + 1), h = sim.hero;
    const yaw = held ? atan2(h.x - p.x, h.z - p.z) : p.yaw;
    return { key, x: p.x, y, z: p.z, yaw, r: HOPE_NPCS[key].r, act: held ? 'idle' : p.act, speed: held ? 0 : p.speed };
  }
}
