// The bot that plays the first zone the way a player would (tools/pace-bot.js runs it and reports; tools/zone-test.js
// runs its first minutes). It plays the page's game alone (her level counts, her tasks are given) only by the Sim's
// inputs, as the keys would: it runs to the elder of Hope, listens to the talk, then hunts: the packs its task names
// while it dares them, else the pack that gives the most experience for the way to it; it rests when hurt, runs
// from a fight it is losing, and rises where the game puts it when it falls. It knows what the player sees: where
// the packs are, their kinds and levels and whether they stand (the map, M), what is after her.
// No luck and no clock: the same island and the same options give the same run, step for step.
import { NO_INPUT } from '../../shared/sim.js';
import { TICK, HERO } from '../../shared/config/core.js';
import { MON, TIER } from '../../shared/config/bestiary.js';
import { GRADES, LEAD } from '../../shared/config/dungeon.js';
import { BOT } from '../../shared/config/bot.js';
import { npcAt } from '../../shared/quests.js';
import { killXp, sees } from '../../shared/progress.js';
import { Player } from '../../shared/bot-player.js';

export { BOT } from '../../shared/config/bot.js'; // (its numbers and its ways are shared with the autopilot now: shared/bot-player.js)
export { Ways } from '../../shared/bot-ways.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------------------------------------------------------------- the bot (how it runs and fights: shared/bot-player.js)
export class Bot extends Player {
  /**
   * @param {import('../../shared/sim.js').Sim} sim  the page's game alone: levels on, tasks begun, her class set
   * @param {{log?:(s:string)=>void, only?:(p:any)=>boolean, rooms?:boolean}} [o]
   */
  constructor(sim, o = {}) {
    super(sim);
    this.log = o.log || (() => {});
    // mode: go: to the elder or a pack; fight; rest; wait: for a fallen pack to be back; flee; talk; dead
    this.pack = null; // the pack she hunts
    this.seen = sim.told; // the events read
    this.talkLeft = 0;
    this.felled = new Set(); // the numbers of the creatures counted fallen
    this.picked = 0; // the step the pack was last chosen at
    this.standoff = null; // where she waits for a fallen pack
    /** @type {null | ((p: any) => boolean)} The packs she may hunt (null: any). */
    this.only = o.only || null;
    this.rooms = !!o.rooms; // may she hunt in a villa's ground floor rooms
    // what is counted
    this.t = { go: 0, fight: 0, rest: 0, wait: 0, flee: 0, talk: 0, dead: 0 };
    this.deaths = 0;
    this.kills = {};
    this.peaks = []; // the s an elite (config/dungeon.js LEAD) fell at: the hunt's peaks
    this.levels = { 1: 0 }; // level → the s it was reached at
    this.quests = {}; // a task's id → the s it was done at
    this.run = 0; // m she covered
    this.track = []; // [s, x, z, lvl] every 10 s
  }

  /** Plays until her level is `to` or `secs` of game have gone. */
  play(secs, to = 100) {
    const sim = this.sim, steps = Math.round(secs / TICK);
    for (; this.n < steps && sim.hero.lvl < to; this.n++) {
      if (this.n % BOT.every === 0) this.decide();
      const h = sim.hero, x = h.x, z = h.z;
      sim.step(this.inp);
      if (!h.dead && !h.inCar) this.run += Math.hypot(h.x - x, h.z - z);
      if (this.inp.spell) this.inp = { ...this.inp, spell: null };
      if (this.inp.roll) this.inp = { ...this.inp, roll: 0 };
      if (this.inp.dash) this.inp = { ...this.inp, dash: false };
      if (this.inp.jump) this.inp = { ...this.inp, jump: false };
      this.t[this.mode] += TICK;
      if (h.lvl > 1 && this.levels[h.lvl] === undefined) for (let l = 2; l <= h.lvl; l++) if (this.levels[l] === undefined) (this.levels[l] = this.secs), this.log(`${this.clock} level ${l}`);
      if (this.n % 600 === 0) this.track.push([Math.round(this.secs), Math.round(h.x), Math.round(h.z), h.lvl]);
    }
    return this;
  }
  get secs() {
    return this.n * TICK;
  }
  get clock() {
    const s = Math.round(this.secs);
    return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  // what has happened since the last decision
  read() {
    const sim = this.sim;
    for (const e of sim.events) {
      if (e.n <= this.seen) continue;
      if (e.kind === 'died') this.deaths++, this.log(`${this.clock} DIED (lvl ${sim.hero.lvl}) by ${this.pack ? `${this.pack.kind} ${this.pack.lv}` : '?'}`);
      if (e.kind === 'questDone') {
        this.quests[e.q] = this.secs;
        this.log(`${this.clock} task done: ${e.q}`);
        if (e.q === 'hope') this.talkLeft = BOT.talk;
      }
    }
    this.seen = sim.told;
  }

  decide() {
    const sim = this.sim, h = sim.hero;
    this.read();
    for (const m of sim.monsters.near) if (m.dead && !this.felled.has(m.id)) this.felled.add(m.id), (this.kills[m.kind] = (this.kills[m.kind] || 0) + 1), m.grade === LEAD && this.peaks.push(Math.round(this.secs));
    if (h.dead) return void ((this.mode = 'dead'), (this.inp = NO_INPUT), (this.way = null));
    if (this.talkLeft > 0) return void ((this.talkLeft -= BOT.every * TICK), (this.mode = 'talk'), (this.inp = NO_INPUT));
    const foes = this.foes(), max = sim.loot.hpMax;
    if (this.mode === 'flee') {
      if (foes.some(m => this.after(m))) return this.flee(foes);
      this.mode = 'rest';
    }
    if (foes.length) {
      if (h.hp < max * BOT.flee && foes.some(m => this.after(m))) return this.flee(foes);
      this.mode = 'fight';
      return this.fight(foes);
    }
    if (this.mode === 'rest' || h.hp < max * BOT.rest[0]) {
      if (h.hp < max * BOT.rest[1]) return void ((this.mode = 'rest'), (this.inp = NO_INPUT));
    }
    this.mode = 'go';
    this.goOn();
  }

  // the creatures she fights: those after her, and those of the pack she came for that are near
  foes() {
    const sim = this.sim, h = sim.hero;
    return sim.monsters.near.filter(m => !m.dead && !m.gone && sees(sim, m.tier) && (this.after(m) || (this.pack && this.pack.members.includes(m) && flat(m, h) < BOT.shoot + 6)));
  }

  // ---- going: to the elder, else to the pack worth the most
  goOn() {
    const sim = this.sim, h = sim.hero, q = sim.quests.now;
    let goal;
    if (q && q.go) goal = npcAt(sim.world, q.who) || sim.quests.target();
    else {
      // (looked over again now and then: a pack that came back, a stronger one she now dares)
      if (!this.pack || (this.pack.wait <= 0 && this.pack.members.every(m => m.dead || m.gone)) || this.n - this.picked > 10 / TICK) {
        const was = this.pack;
        this.pack = this.pick();
        this.picked = this.n;
        if (this.pack && this.pack !== was) this.log(`${this.clock} lvl ${h.lvl} (${Math.round(h.hp)}/${Math.round(sim.loot.hpMax)}) hunts ${this.pack.kind} lv ${this.pack.lv} ×${this.pack.members.length} ${Math.round(flat(this.pack, h))} m off${this.pack.wait > 0 ? ` (back in ${Math.round(this.pack.wait)} s)` : ''}`);
      }
      goal = this.pack;
      // (a fallen pack is back only out of her sight: she waits for it out of there)
      if (goal && goal.wait > 0) {
        const far = goal.far || MON.far, d = flat(goal, h) || 1, off = far + 12; // (a villa's pack is back with her nearer: its own `far`)
        if (d > far + 5 && d < off + 6) return void ((this.mode = 'wait'), (this.inp = NO_INPUT));
        goal = this.standoff && flat(this.standoff, goal) < 1 + off && this.standoff.of === goal ? this.standoff : (this.standoff = { x: goal.x + ((h.x - goal.x) / d) * off, z: goal.z + ((h.z - goal.z) / d) * off, of: goal });
      }
    }
    if (!goal) return void (this.inp = NO_INPUT);
    if (goal !== this.goal) (this.goal = goal), (this.way = null);
    this.toward(goal, q && q.go ? q.r * 0.5 : 6);
  }

  // the pack worth the most: its experience for the time it takes (the way there, a wait for it, the fight); the task's kinds
  // are worth more; none stronger than she dares
  pick() {
    const sim = this.sim, h = sim.hero, q = sim.quests.now;
    let best = null, bs = 0;
    // (a task to fell some kind: the nearest pack of it she dares, as the gold mark on her map leads her, if it stands or is back by the time she is there)
    if (q && q.kill)
      for (const p of sim.monsters.packs) {
        const d = flat(p, h);
        if (q.kill.includes(p.kind) && !p.dummy && sees(sim, p.tier) && p.lv <= h.lvl + BOT.dare && p.wait < d / HERO.run && d < BOT.far && (!best || d < flat(best, h))) best = p;
      }
    if (best) return best;
    const low = sim.monsters.packs.some(p => !p.dummy && p.lv >= h.lvl - BOT.low && p.lv <= h.lvl + BOT.dare && sees(sim, p.tier) && flat(p, h) < BOT.far) ? h.lvl - BOT.low : 0;
    for (const p of sim.monsters.packs) {
      if (p.dummy || !sees(sim, p.tier) || p.lv > h.lvl + BOT.dare || (p.lv < low && !(q && q.kill && q.kill.includes(p.kind))) || !this.fits(p)) continue;
      const d = flat(p, h);
      if (d > BOT.far) continue;
      const n = p.wait > 0 ? p.size || (TIER[p.tier].pack[0] + TIER[p.tier].pack[1]) / 2 : p.members.filter(m => !m.dead).length;
      if (!n) continue;
      const go = (d * 1.2) / HERO.run, wait = Math.max(0, p.wait - go), fight = n * (6 + 1.5 * Math.max(0, p.lv - h.lvl)) * (p.hp || 1) * GRADES[p.grade || 0].hp; // (a tougher creature takes as much longer)
      let score = (n * killXp(h.lvl, p)) / (go + wait + fight + 15);
      if (q && q.kill && q.kill.includes(p.kind)) score *= BOT.quest;
      if (score > bs) (bs = score), (best = p);
    }
    return best;
  }

  /**
   * May she hunt this pack? Not one of a villa's rooms, unless she is sent there (`rooms`): as a dungeon's, they are a
   * place one goes into on purpose, and her ways are found on the ground (never one on an upper floor, nor the boss);
   * a bot of one place: only its packs.
   */
  fits(p) {
    return !(p.grade >= 3) && (p.y === undefined || (this.rooms && p.y < this.sim.world.groundAt(p.x, p.z) + 1)) && (!this.only || this.only(p));
  }

  /** What the run came to: the s each level was reached at, the tasks, the deaths, the time by what she did. */
  report() {
    return { secs: this.secs, lvl: this.sim.hero.lvl, levels: this.levels, quests: this.quests, deaths: this.deaths, kills: this.kills, peaks: this.peaks, t: this.t, run: Math.round(this.run), track: this.track };
  }
}
