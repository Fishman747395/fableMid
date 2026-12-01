// The bot that takes the tasks of the town of Hope's people and finishes them (tools/hope-test.js holds its run): it
// plays the page's game alone only by the Sim's inputs, as the keys would: it runs to the townsman as he walks his
// round (he stops when she comes near: shared/hope-folk.js), presses F by him, hunts the task's creatures round the
// town, comes back to him wherever he walks by then and presses F again. How it runs and fights is the pace-bot's
// (shared/bot-player.js). No luck and no clock: the same island gives the same run, step for step.
import { NO_INPUT } from '../../shared/sim.js';
import { TICK } from '../../shared/config/core.js';
import { BOT } from '../../shared/config/bot.js';
import { SIDE } from '../../shared/config/quests.js';
import { isReady } from '../../shared/side-quests.js';
import { placeOf } from '../../shared/quest-places.js';
import { Player } from '../../shared/bot-player.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class HopeBot extends Player {
  /**
   * @param {import('../../shared/sim.js').Sim} sim  the page's game alone, her tasks given, past the elder
   * @param {string[]} tasks  the ids of the side tasks to take and finish, in turn @param {{log?:(s:string)=>void}} [o]
   */
  constructor(sim, tasks, o = {}) {
    super(sim);
    this.tasks = tasks;
    this.log = o.log || (() => {});
    this.seen = sim.told;
    /** A task's id → [the s it was taken at, the s it was handed in at]. @type {Record<string, number[]>} */
    this.when = {};
    this.deaths = 0;
    this.k = 0; // the task she is on (tasks' place)
    this.goalKey = ''; // what her way leads to (found anew when it changes)
  }
  get secs() {
    return this.n * TICK;
  }
  get done() {
    return this.k >= this.tasks.length;
  }
  /** Plays until every task is handed in or `secs` of game have gone. */
  play(secs) {
    const sim = this.sim, steps = Math.round(secs / TICK);
    for (; this.n < steps && !this.done; this.n++) {
      if (this.n % BOT.every === 0) this.decide();
      sim.step(this.inp);
      if (this.inp.use || this.inp.jump || this.inp.dash || this.inp.roll || this.inp.spell) this.inp = { ...this.inp, use: false, jump: false, dash: false, roll: 0, spell: null };
    }
    return this;
  }
  read() {
    for (const e of this.sim.events) {
      if (e.n <= this.seen) continue;
      if (e.kind === 'died') this.deaths++, this.log(`${this.secs.toFixed(0)} s: fell`);
      if (e.kind === 'sideNew' && this.tasks.includes(e.q)) (this.when[e.q] = [this.secs]), this.log(`${this.secs.toFixed(0)} s: took ${e.q} from ${e.by}`);
      if (e.kind === 'sideDone' && e.q === this.tasks[this.k]) this.when[e.q].push(this.secs), this.log(`${this.secs.toFixed(0)} s: handed in ${e.q}`), this.k++;
    }
    this.seen = this.sim.told;
  }
  // her way to a goal that may move (a townsman walking): looked for anew when it is another, or has gone on
  to(key, goal, near) {
    if (this.goalKey !== key || !this.goal || flat(this.goal, goal) > 6) (this.goalKey = key), (this.goal = { x: goal.x, z: goal.z }), (this.way = null);
    if (this.way) this.way[this.way.length - 1] = { x: goal.x, z: goal.z }; // (its last point where he is now)
    this.toward(goal, near);
  }
  decide() {
    const sim = this.sim, h = sim.hero, S = sim.quests.side;
    this.read();
    if (h.dead || this.done) return void (this.inp = NO_INPUT);
    const q = S.task(this.tasks[this.k]), mine = S.on.find(t => t.id === q.id);
    const foes = sim.monsters.near.filter(m => !m.dead && !m.gone && !m.dummy && this.after(m));
    if (foes.length && h.hp < sim.loot.hpMax * BOT.rest[0]) return this.flee(foes); // (a fight she is losing: away, past their leash)
    if (foes.length) return this.fight(foes);
    if (h.hp < sim.loot.hpMax * BOT.rest[0] || (this.resting && h.hp < sim.loot.hpMax * BOT.rest[1])) return void ((this.resting = true), (this.inp = NO_INPUT));
    this.resting = false;
    // (to him: to take it, or to hand it in; F once he stands within her reach)
    if (!mine || isReady(q, mine.got)) {
      const n = sim.quests.who(q.by);
      if (flat(h, n) < SIDE.talk - 0.6 && S.reach().n?.key === q.by) return void (this.inp = { ...NO_INPUT, use: true, aim: Math.atan2(n.x - h.x, n.z - h.z) });
      return this.to('npc ' + q.by, n, SIDE.talk - 1);
    }
    // (the hunt: the pack of the task's creatures of her level nearest her within the task's reach of its place; at it, its own)
    const at = placeOf(sim.world, q.near), prey = sim.monsters.near.filter(m => !m.dead && !m.gone && !m.dummy && q.kill.includes(m.kind) && flat(m, h) < 40);
    if (prey.length) return this.fight(prey);
    // (a pack that stands, or one not yet woken far off: a fallen one is back only out of her sight, so the next one
    // on; the open fields' only: never the drill line's dummies, the test field's, the old town's in its houses)
    const live = p => p.members.some(m => !m.dead) || (!p.members.length && flat(p, h) > 120);
    const p = sim.monsters.packs.filter(c => q.kill.includes(c.kind) && !c.test && !c.dummy && c.stand === undefined && c.layer !== 'town' && (c.lv || 1) <= h.lvl + 1 && live(c) && (c.x - at.x) ** 2 + (c.z - at.z) ** 2 < q.r * q.r).sort((a, b) => flat(a, h) - flat(b, h))[0];
    if (p) return this.to('pack ' + p.x + ',' + p.z, p, 6);
    this.inp = NO_INPUT;
  }
}
