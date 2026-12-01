// The bot that walks a deep dungeon (shared/deep-map.js) from its entrance through its first seal (tools/deep-test.js
// holds its run and prints its minutes): it plays the page's game alone only by the Sim's inputs, as the keys would.
// It goes for the wardens of the first seal one by one, the nearest by the floor first (a walk over the plan's cells
// from where it stands), runs to each along a way found on the map, fights whatever comes after it on the way and fells
// the warden's pack; the seal open, it walks into the gate and past it into the hall behind. How it runs and fights is
// the pace-bot's (shared/bot-player.js). A fall: she rises at the entrance and goes on.
// No luck and no clock: the same dungeon gives the same run, step for step.
import { NO_INPUT } from '../../shared/sim.js';
import { TICK } from '../../shared/config/core.js';
import { BOT } from '../../shared/config/bot.js';
import { Player } from '../../shared/bot-player.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class DeepBot extends Player {
  /** @param {import('../../shared/sim.js').Sim} sim  the page's game alone in a deep dungeon: levels on @param {{log?:(s:string)=>void}} [o] */
  constructor(sim, o = {}) {
    super(sim);
    this.log = o.log || (() => {});
    this.seen = sim.told;
    const W = sim.world, h = sim.hero;
    this.d = W.dunAt(h.x, h.z);
    if (!this.d) throw new Error('the bot is not in a dungeon');
    /** The wardens of the first seal, by their places among the den's wardens; the next one is the nearest by the floor. */
    this.left = [...this.d.gmb[0]];
    this.ward = -1; // (the warden it goes for)
    /** What happened when, s: [what, s]. */
    this.marks = [];
    this.deaths = 0;
    this.open = -1; // s the seal opened at
    this.through = -1; // s she stood behind it
  }
  get secs() {
    return this.n * TICK;
  }
  mark(what) {
    this.marks.push([what, this.secs]);
    this.log(`${(this.secs / 60).toFixed(1)} min: ${what} (level ${this.sim.hero.lvl}, ${this.deaths} falls)`);
  }
  /** The den's pack of a warden (null until the den is opened). */
  pack(ward) {
    const den = this.sim.monsters.dens[this.d.i];
    return den && den.packs ? den.packs.find(p => p.ward === ward) : null;
  }
  /** Plays until she stands behind the first seal or `secs` of game have gone. */
  play(secs) {
    const sim = this.sim, steps = Math.round(secs / TICK);
    for (; this.n < steps && this.through < 0; this.n++) {
      if (this.n % BOT.every === 0) this.decide();
      sim.step(this.inp);
      const once = { spell: null, roll: 0, dash: false, jump: false, use: false, swap: false, tame: false, bag: null };
      for (const k in once) if (this.inp[k]) this.inp = { ...this.inp, [k]: once[k] };
    }
    return this;
  }
  read() {
    for (const e of this.sim.events) {
      if (e.n <= this.seen) continue;
      if (e.kind === 'died') this.deaths++;
      if (e.kind === 'sealOpen' && this.open < 0) (this.open = this.secs), this.mark('the first seal is open');
    }
    this.seen = this.sim.told;
  }
  /** The walk over the floor from a place: the cells' steps (Int32Array, -1: not reached), the seals let through only while open. */
  walk(from) {
    const d = this.d, w = d.w, h = d.h, far = new Int32Array(w * h).fill(-1), shut = g => this.sim.dungeons.isShut(d.i, g);
    const c0 = Math.floor((from.z - d.z0) / d.cell) * w + Math.floor((from.x - d.x0) / d.cell), q = [c0];
    far[c0] = 0;
    for (let k = 0; k < q.length; k++) {
      const c = q[k], i = c % w;
      for (const n of [i > 0 ? c - 1 : -1, i < w - 1 ? c + 1 : -1, c - w, c + w])
        if (n >= 0 && n < w * h && d.floor[n] && far[n] < 0 && !(d.seal[n] % 2 && shut((d.seal[n] - 1) / 2))) (far[n] = far[c] + 1), q.push(n);
    }
    return far;
  }
  decide() {
    const sim = this.sim, h = sim.hero, d = this.d;
    this.read();
    if (h.dead) return void ((this.inp = NO_INPUT), (this.way = null), (this.ward = -1));
    // behind the seal (the hall it shut): done
    if (d.sealAt(h.x, h.z) >= 2) return void (this.through < 0 && ((this.through = this.secs), this.mark('through the first seal')));
    // the warden it goes for: felled (its pack down, or waiting to stand again), the next, the nearest by the floor
    if (this.ward >= 0) {
      const p = this.pack(this.ward);
      if (p && (p.wait > 0 || !p.members.some(m => !m.dead))) {
        this.mark(`warden ${d.spots.filter(s => s.warden)[this.ward].name} felled`);
        this.left.splice(this.left.indexOf(this.ward), 1);
        this.ward = -1;
        this.way = null;
      }
    }
    if (this.ward < 0 && this.left.length && this.pack(this.left[0])) {
      const far = this.walk(h), at = k => {
        const m = this.pack(k).members.find(q => !q.dead) || this.pack(k);
        return far[Math.floor((m.z - d.z0) / d.cell) * d.w + Math.floor((m.x - d.x0) / d.cell)];
      };
      this.ward = this.left.reduce((a, k) => (at(k) >= 0 && (at(a) < 0 || at(k) < at(a)) ? k : a));
    }
    const target = this.ward >= 0 ? this.pack(this.ward) : null;
    // the creatures she must mind: those after her, and her warden's pack within the archer's reach
    const foes = sim.monsters.near.filter(m => !m.dead && !m.gone && (this.after(m) || (target && target.members.includes(m) && flat(m, h) < BOT.shoot + 4)));
    if (foes.length) {
      if (h.hp < sim.loot.hpMax * BOT.flee && foes.length > 1) return this.flee(foes);
      return this.fight(foes);
    }
    if (h.hp < sim.loot.hpMax * BOT.rest[0] || (this.resting && h.hp < sim.loot.hpMax * BOT.rest[1])) return void ((this.resting = true), (this.inp = NO_INPUT));
    this.resting = false;
    if (target) return this.toward(target.members.find(q => !q.dead) || target, 6);
    if (this.left.length) return void (this.inp = NO_INPUT); // (the den not stood yet: a step)
    // the wardens down and the seal open: into the nearest cell behind it, by the floor
    if (!this.goal || this.goal.behind !== true) {
      const far = this.walk(h);
      let best = -1;
      for (let c = 0; c < far.length; c++) if (far[c] > 0 && d.seal[c] === 2 && (best < 0 || far[c] < far[best])) best = c;
      if (best < 0) return void (this.inp = NO_INPUT);
      this.goal = { x: d.x0 + ((best % d.w) + 0.5) * d.cell, z: d.z0 + (Math.floor(best / d.w) + 0.5) * d.cell, behind: true };
      this.way = null;
    }
    this.toward(this.goal, 0.8);
  }
}
