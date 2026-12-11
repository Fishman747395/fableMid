// A duel with a field boss, for the tests and the measure (tools/field-bosses-test.js, tools/field-boss-fight.js): a
// heroine of a level and a class, dressed in six things of a colour, put by a boss of the island with nobody else
// about, fights it by keys only, as the pace-bot fights (shared/bot-player.js: her spells, her roll out of a trick).
// Seeded: the same duel, the same numbers.
import { TICK } from '../../shared/config/core.js';
import { BOT } from '../../shared/config/bot.js';
import { Sim, NO_INPUT } from '../../shared/sim.js';
import { Player } from '../../shared/bot-player.js';
import { setClass } from '../../shared/classes.js';
import { setLevel } from '../../shared/progress.js';
import { rng } from '../../shared/noise.js';

/** A game of the island `W` with the bosses on and no pack, no invasion, no street: only what a test puts in it. */
export function withBosses(W, o = {}) {
  const sim = new Sim(W);
  sim.life = Infinity;
  if (!o.packs) sim.monsters.packs = [];
  sim.raid.next = Infinity;
  sim.levels = o.levels !== false;
  sim.drops.on = !!o.drops;
  if (o.lvl) setLevel(sim, o.lvl);
  sim.bosses.on = true;
  sim.step(NO_INPUT); // (the bosses begin in the first step they are on)
  return sim;
}

/** She stands `far` m east of a boss, on the ground. @param {import('../../shared/field-bosses.js').Boss} b */
export function standBy(sim, b, far = 25) {
  const W = sim.world, x = b.m.x + far, z = b.m.z;
  Object.assign(sim.hero, { x, z, y: W.surfaceAt(x, z) + 0.05, vx: 0, vy: 0, vz: 0, air: false, inCar: false, yaw: -Math.PI / 2 });
}

/** She wears six things of the colour `tier` and the level `lv`, by a seed of its own. */
export function dress(sim, tier, lv) {
  const L = sim.loot, R = rng(0x9ea4 + lv);
  for (let slot = 0; slot < L.worn.length; slot++) {
    let it = L.roll(tier, lv, R);
    while (it.slot !== slot) it = L.roll(tier, lv, R);
    L.worn[slot] = it;
  }
  L.sum();
  sim.hero.hp = L.hpMax;
}

/**
 * The duel: the boss `key` against a heroine of `lvl` and `cls` in things of `gear` {tier, lv}, `most` s at most.
 * @returns {{won:boolean, fell:boolean, secs:number, low:number, left:number, hp:number, dmg:number, max:number}}
 *   won: the boss fell; fell: she did; secs: how long; low: her least share of health; left: the boss's share left;
 *   hp, dmg: the boss's health and blow; max: her health
 */
export function duel(W, key, { lvl, cls = 'archer', gear = null, most = 600 }) {
  const sim = withBosses(W, { lvl, drops: true }), b = sim.bosses.list.find(q => q.key === key);
  setClass(sim, cls);
  if (gear) dress(sim, gear.tier, gear.lv);
  standBy(sim, b);
  const bot = new Player(sim), h = sim.hero, m = b.m, ONCE = { spell: null, roll: 0, dash: false, jump: false };
  let low = 1, n = 0;
  for (; n < most / TICK && !m.dead && !h.dead; n++) {
    if (n % BOT.every === 0) bot.fight([m]);
    const inp = bot.inp, len = Math.hypot(inp.mx, inp.mz);
    sim.step(len > 1 ? { ...inp, mx: inp.mx / len, mz: inp.mz / len } : { ...inp });
    bot.inp = { ...bot.inp, ...ONCE }; // (a key of one press is pressed once)
    bot.n++;
    low = Math.min(low, h.dead ? 0 : h.hp / sim.loot.hpMax);
  }
  return { won: m.dead > 0, fell: h.dead, secs: n * TICK, low, left: m.hp / m.max, hp: m.max, dmg: m.dmg, max: sim.loot.hpMax, sim, b };
}
