// A bot that runs the obstacle course by Город Надежды (shared/island-course.js) from its west end to its east end,
// by the Sim's inputs alone, as a player's keys would: it runs along the course's line, vaults the low boxes at a run,
// mantles the wall, jumps the gap, drops and rolls, jumps at the wall with ledges and hangs, shimmies to the ledge's
// end, leaps to the ledge beside, then up ledge by ledge onto the wall, and runs off the tower. It decides by what a
// player sees (where she is, whether she hangs), never by luck. tools/parkour-bot.js prints its report; the tests ask it.
import { TICK } from '../../shared/config/core.js';
import { COURSE } from '../../shared/config/course.js';
import { NO_INPUT } from '../../shared/sim.js';

/**
 * Runs the course of `sim`'s map with its heroine, put at the course's start.
 * @param {import('../../shared/sim.js').Sim} sim @param {{log?: (s:string) => void, most?: number, each?: () => void}} [opt]  most: s a stage may take; each: called after every step
 * @returns {{done:boolean, at:string, secs:number, stages:Record<string, number>, vaults:number, mantles:number, hangs:number, leaps:number, rolls:number, shimmy:number, top:number}}
 *   at: the stage it ended in; stages: s each took; shimmy: m along ledges; top: the highest her feet were over the floor
 */
export function runCourse(sim, opt = {}) {
  const W = sim.world, C = W.course, h = sim.hero, part = Object.fromEntries(C.parts.map(p => [p.id, p])), lane = C.z + COURSE.lane;
  Object.assign(h, { x: C.x + 3, z: lane, y: C.y, yaw: Math.PI / 2, vx: 0, vz: 0, vy: 0, air: false, park: null, rush: null });
  const R = { done: false, at: '', secs: 0, stages: {}, vaults: 0, mantles: 0, hangs: 0, leaps: 0, rolls: 0, shimmy: 0, top: 0 };
  let was = '', rolled = false, wait = 0, still = 0, lastX = h.x;
  const east = { mx: 1, mz: 0, run: true, aim: Math.PI / 2 }, on = p => !h.air && Math.abs(h.y - p.top) < 0.05;
  // a jump is one step's press, and not again for a quarter of a second
  const jump = keys => (wait > 0 ? keys : ((wait = 0.25), { ...keys, jump: true }));
  // (running east: a jump when a thing stops her, as a player presses it at a wall)
  const run = () => (!h.air && !h.park && still > 0.1 ? jump(east) : east);
  const hangs = () => !!h.park && h.park.k === 'hang';
  const stages = [
    ['vaults', run, () => h.x > part.vault3.maxX + 1 && !h.park],
    ['mantle', run, () => on(part.block)],
    ['step', run, () => on(part.step)],
    ['gap', () => (h.x > part.step.maxX - 0.7 && !h.air ? jump(east) : east), () => on(part.far) && h.x > part.far.minX],
    ['drop', () => east, () => on(part.floor) && h.x > part.far.maxX && !h.rush],
    ['hang', () => (!h.air && h.x > part.ledge1.minX - 1.6 ? jump(east) : h.x > part.ledge1.minX - 6 ? { ...east, mz: (lane - h.z) * 2 } : east), hangs],
    ['shimmy', () => ({ mx: 0, mz: 1 }), () => h.z > part.ledge1.maxZ - 0.3 && hangs() && !h.park.s],
    ['aside', () => (hangs() && h.z < part.ledge2.minZ ? jump({ mx: 0, mz: 1 }) : {}), () => hangs() && h.z > part.ledge2.minZ],
    ['up', () => (hangs() ? jump({}) : {}), () => on(part.wall)],
    ['tower', () => east, () => on(part.floor) && h.x > part.tower.maxX && !h.rush],
    ['end', () => east, () => h.x > C.x + C.len - 2],
  ];
  for (const [name, keys, over] of stages) {
    R.at = name;
    let t = 0;
    for (; !over(); t += TICK) {
      if (t > (opt.most || 20)) return R;
      const z0 = h.z;
      sim.step({ ...NO_INPUT, aim: h.yaw, ...keys() });
      if (opt.each) opt.each();
      wait -= TICK;
      still = Math.abs(h.x - lastX) < 0.01 ? still + TICK : 0;
      lastX = h.x;
      const now = h.park ? h.park.k : '';
      if (now !== was) {
        if (now === 'vault') R.vaults++;
        if (now === 'mantle') R.mantles++;
        if (now === 'hang') R.hangs++;
        if (now === 'leap') R.leaps++;
        if (now && opt.log) opt.log(`  ${(R.secs + t).toFixed(2)} s  ${name}: ${now} at x ${(h.x - C.x).toFixed(1)}, z ${(h.z - C.z).toFixed(1)}, ${(h.y - C.y).toFixed(2)} m up`);
        was = now;
      }
      if (hangs() && h.park.s) R.shimmy += Math.abs(h.z - z0);
      const rolls = !!h.rush && h.rush.roll === 2;
      if (rolls && !rolled) R.rolls++, opt.log && opt.log(`  ${(R.secs + t).toFixed(2)} s  ${name}: a landing roll at x ${(h.x - C.x).toFixed(1)}`);
      rolled = rolls;
      R.top = Math.max(R.top, h.y - C.y);
    }
    R.stages[name] = Math.round(t * 100) / 100;
    R.secs += t;
  }
  R.done = true;
  return R;
}
