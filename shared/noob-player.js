// A player that is a program and plays the trainee island's lessons, from the landing to the ship (shared/noob.js):
// it reads the lesson she is on and where it leads, runs there along a way found on the map, strikes, casts, dashes,
// hunts the lesson's creatures, opens the chest, wears its blade, tames, calls her car and drives the ring, fells the
// boss and boards. It gives the keys of each step, as a hand would; how it runs and fights is the pace-bot's
// (shared/bot-player.js). Two players use it: the test bot (tools/lib/noob-bot.js: the whole run, its minutes) and the
// auto-battle on Росток (shared/autobattle.js: the lessons a hand need not do itself, its pedals pressed as keys).
// No luck and no clock: the same island gives the same run, step for step.
import { NO_INPUT } from './sim.js';
import { TICK, SEAT } from './config/core.js';
import { PET } from './config/bestiary.js';
import { CLASSES } from './config/classes.js';
import { NOOB } from './config/noob.js';
import { BOT } from './config/bot.js';
import { Player } from './bot-player.js';
import { Drive, Keys } from './autopilot-drive.js';
import { spellOpen } from './progress.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const READ = 15; // s she stands reading a new lesson's words, as a player does (the page shows them: client/noob-view.js)
const ONCE = { spell: null, roll: 0, dash: false, jump: false, use: false, swap: false, tame: false, bag: null }; // (keys of one press: a step takes them)

export class NoobPlayer extends Player {
  /**
   * @param {import('./sim.js').Sim} sim  the page's game on the trainee island: levels on
   * @param {{log?:(s:string)=>void, read?:number, keyed?:boolean}} [o]  read: s she stands at a new lesson; keyed: her
   *   pedals pressed as keys (-1/0/1, the mean kept over the steps: the wire carries no fraction), as the page must
   */
  constructor(sim, o = {}) {
    super(sim);
    this.log = o.log || (() => {});
    this.readFor = o.read ?? READ;
    this.keyed = !!o.keyed;
    this.keys = new Keys();
    this.seen = sim.told;
    /** A lesson's id → the s it was done at. @type {Record<string, number>} */
    this.done = {};
    this.deaths = 0;
    this.sailed = false; // the ship has taken her (the Sim told `mapWay`)
    /** @type {Drive | null} */
    this.drive = null;
    this.wait = 0; // steps she stands (a new lesson's words, the taming's cast)
  }
  get secs() {
    return this.n * TICK;
  }
  /** Her keys for this step (once a step, before the game steps). @returns {import('./sim.js').Input} */
  take() {
    if (this.n % BOT.every === 0) this.decide();
    // (at the wheel her driver presses the pedals every step, as a hand holds them)
    const p = this.drive && this.sim.hero.inCar && !this.inp.use ? this.drive.pedals(TICK) : null;
    const inp = !p ? this.inp : this.keyed ? { ...NO_INPUT, throttle: this.keys.key('throttle', p.throttle), steer: this.keys.key('steer', p.steer), handbrake: p.handbrake } : { ...NO_INPUT, ...p };
    for (const k in ONCE) if (this.inp[k]) this.inp = { ...this.inp, [k]: ONCE[k] };
    this.n++;
    return inp;
  }
  read() {
    const sim = this.sim;
    for (const e of sim.events) {
      if (e.n <= this.seen) continue;
      if (e.kind === 'noobNew' && !sim.hero.inCar) this.wait = Math.ceil(this.readFor / TICK);
      if (e.kind === 'died') this.deaths++, this.log(`${this.secs.toFixed(0)} s: fell`);
      if (e.kind === 'noobDone') (this.done[e.q] = this.secs), this.log(`${(this.secs / 60).toFixed(1)} min: lesson done: ${e.q} (level ${sim.hero.lvl})`);
      if (e.kind === 'mapWay') (this.sailed = true), (this.done.ship = this.secs), this.log(`${(this.secs / 60).toFixed(1)} min: the ship sails`);
    }
    this.seen = sim.told;
  }
  // the creatures she must mind: those after her, and the lesson's own within reach
  foes(l) {
    const sim = this.sim, h = sim.hero, K = l.kill ? NOOB.packs[l.at] : null;
    return sim.monsters.near.filter(m => !m.dead && !m.gone && !m.dummy && (this.after(m) || (K && m.kind === K.kind && flat(m, h) < 34)));
  }
  decide() {
    const sim = this.sim, h = sim.hero, l = sim.noob.now, T = sim.world.noob;
    this.read();
    if (h.dead || !l) return void ((this.inp = NO_INPUT), (this.way = null), (this.drive = null));
    if (this.wait > 0) return void ((this.wait -= BOT.every), (this.inp = NO_INPUT));
    if (h.inCar) return this.wheel(l);
    this.drive = null;
    const goal = sim.noob.target();
    // (the taming: the creature that bears her mark is felled; else, a card in hand, the cast at the nearest)
    if (l.pet) {
      const wild = sim.monsters.near.filter(m => !m.dead && !m.gone && m.kind === NOOB.packs.glade.kind), mark = sim.pet.mark;
      if (mark && !mark.dead) return this.fight([mark]);
      const m = wild.sort((a, b) => flat(a, h) - flat(b, h))[0];
      if (m && flat(m, h) - m.r < PET.tame.r - 2 && sim.pet.tameable()) return void ((this.inp = { ...NO_INPUT, tame: true }), (this.wait = Math.ceil(PET.tame.cast / TICK) + BOT.every));
      if (m) return this.toward(m, 4);
      return this.toward(goal, 4);
    }
    const foes = this.foes(l);
    if (foes.length) return this.fight(foes);
    if (h.hp < sim.loot.hpMax * BOT.rest[0] && (l.kill || this.resting)) return void ((this.resting = h.hp < sim.loot.hpMax * BOT.rest[1]), (this.inp = NO_INPUT));
    if (l.drive) return this.toCar();
    if (l.kill) {
      // (the nearest pack of the lesson's place that stands)
      const packs = sim.monsters.packs.filter(p => p.layer === l.at && (p.members || []).some(m => !m.dead));
      const p = packs.sort((a, b) => flat(a, h) - flat(b, h))[0];
      // (none stands: a fallen pack is back only out of her sight, so she walks off towards the island's middle)
      return this.toward(p || { x: goal.x * 0.6, z: goal.z * 0.6 }, 6);
    }
    if (l.chest || l.ship) {
      if (sim.noob.canUse()) return void (this.inp = { ...NO_INPUT, use: true });
      return this.toward(l.ship ? T.pier.mid : goal, 1.5);
    }
    if (l.wear) {
      const i = sim.loot.bag.findIndex(it => it.slot === NOOB.chest.slot && it.tier >= NOOB.chest.tier);
      if (i >= 0) return void (this.inp = { ...NO_INPUT, bag: { do: /** @type {const} */ ('wear'), i } });
      return sim.noob.canUse() ? void (this.inp = { ...NO_INPUT, use: true }) : this.toward(goal, 1.5);
    }
    if (flat(h, goal) > goal.r - 4) return this.toward(goal, goal.r - 5);
    if (l.swings) {
      const d = sim.monsters.near.filter(m => m.dummy && !m.dead).sort((a, b) => flat(a, h) - flat(b, h))[0];
      if (d && flat(d, h) > d.r + 2) return this.toward(d, d.r + 1.6);
      return void (this.inp = { ...NO_INPUT, attack: true, aim: d ? yawTo(h, d) : h.yaw });
    }
    if (l.spell) {
      // (each spell her level has opened in turn: one of them may need what she has not now, a wound to heal)
      const open = CLASSES[h.cls].spells.filter(k => spellOpen(sim, k));
      return void (this.inp = { ...NO_INPUT, spell: open[Math.floor(this.n / 30) % open.length], aim: h.yaw });
    }
    if (l.dash) return void (this.inp = { ...NO_INPUT, dash: true, aim: h.yaw });
    this.inp = NO_INPUT;
  }
  // the car's lesson on foot: C calls her car to her side, F takes the wheel
  toCar() {
    const sim = this.sim, h = sim.hero, c = sim.car;
    if (sim.canUse() === 'enter') return void (this.inp = { ...NO_INPUT, use: true });
    if (!c || flat(c, h) > 12) return void (this.inp = this.n % 120 < BOT.every ? { ...NO_INPUT, swap: true, aim: h.yaw } : NO_INPUT);
    this.toward(c, SEAT.enterR - 1);
  }
  // at the wheel: along the ring to the lesson's place; the lesson done, she stops and gets out
  wheel(l) {
    const sim = this.sim, goal = sim.noob.target();
    if (!l.drive) {
      this.drive = null;
      return void (this.inp = sim.canUse() === 'exit' ? { ...NO_INPUT, use: true } : { ...NO_INPUT, throttle: 0, handbrake: true });
    }
    if (!this.drive) (this.drive = new Drive(sim, goal)), this.drive.plan() || this.log('no way for the car');
    this.inp = NO_INPUT;
  }
}
