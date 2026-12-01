// The bot that clears the mine, «Шахта», from its entry to the boss's chest and out by the lift (tools/mine-test.js
// holds its run to the plan and prints its minutes). It plays the page's game alone only by the Sim's inputs, as the
// keys would: it goes through the den's packs in the order the mine's ways lead past them (the depot, the way to the
// flooded gallery, the gallery and its elite, back and down the ramp, the shaft's chamber, the vein and its elite, the
// way to the hall, the boss), runs to each along a way found on the map and fells it; then opens the vault's chest
// with F and steps into the lift. How it runs and fights is the pace-bot's (shared/bot-player.js).
// No luck and no clock: the same mine gives the same run, step for step.
import { NO_INPUT } from '../../shared/sim.js';
import { TICK } from '../../shared/config/core.js';
import { BOT } from '../../shared/config/bot.js';
import { CHESTS } from '../../shared/config/chests.js';
import { Player } from '../../shared/bot-player.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// the chamber a spot of the den stands in: by the mine's plan (config/mine.js rooms, ways), for the minutes' table
const PLACES = [['entry', 'entry'], ['depot', 'depot'], ['flood', 'flooded gallery'], ['shaft', 'collapsed shaft'], ['vein', 'vein'], ['hall', 'boss hall'], ['vault', 'vault']];

export class MineBot extends Player {
  /** @param {import('../../shared/sim.js').Sim} sim  the page's game alone in the mine: levels on @param {{log?:(s:string)=>void}} [o] */
  constructor(sim, o = {}) {
    super(sim);
    this.log = o.log || (() => {});
    this.seen = sim.told;
    const W = sim.world, d = W.dungeons[0];
    /** The den's spots in the order she goes through them (config/mine.js lists them so). */
    this.order = d.spots.map((s, k) => k);
    this.k = 0; // (the spot she is on in that order)
    /** A chamber's name → the s it was cleared at. @type {Record<string, number>} */
    this.done = {};
    this.deaths = 0;
    this.chest = -1; // s her chest was opened at (-1: not yet)
    this.out = false; // the lift has taken her (the Sim told `mapWay`)
    this.got = []; // what came out of the chest
    this.place = s => placeOf(W, s);
  }
  get secs() {
    return this.n * TICK;
  }
  /** The den's pack of a spot, as the game has it (null until the den is opened). */
  pack(k) {
    const den = this.sim.monsters.dens[0];
    return den && den.packs ? den.packs.find(p => p.spot === k) : null;
  }
  /** Plays until the lift takes her or `secs` of game have gone. */
  play(secs) {
    const sim = this.sim, steps = Math.round(secs / TICK);
    for (; this.n < steps && !this.out; this.n++) {
      if (this.n % BOT.every === 0) this.decide();
      sim.step(this.inp);
      const once = { spell: null, roll: 0, dash: false, jump: false, use: false, swap: false, tame: false, bag: null };
      for (const k in once) if (this.inp[k]) this.inp = { ...this.inp, [k]: once[k] };
    }
    return this;
  }
  read() {
    const sim = this.sim;
    for (const e of sim.events) {
      if (e.n <= this.seen) continue;
      if (e.kind === 'died') this.deaths++, this.log(`${(this.secs / 60).toFixed(1)} min: fell (level ${sim.hero.lvl})`);
      if (e.kind === 'sealOpen') this.log(`${(this.secs / 60).toFixed(1)} min: ${e.vault ? 'the vault' : 'the hall\'s gate'} is open`);
      if (e.kind === 'chest') (this.chest = this.secs), (this.got = e.got), this.log(`${(this.secs / 60).toFixed(1)} min: the chest: ${e.got.map(g => g.what + (g.name ? ' ' + g.name : g.v ? ' ' + g.v : '')).join(', ')}`);
      if (e.kind === 'mapWay') (this.out = true), this.log(`${(this.secs / 60).toFixed(1)} min: out by ${e.name}`);
    }
    this.seen = sim.told;
  }
  decide() {
    const sim = this.sim, h = sim.hero, W = sim.world;
    this.read();
    if (h.dead) return void ((this.inp = NO_INPUT), (this.way = null));
    // the spot she is on: felled (its pack all down, or waiting to stand again), the next; a chamber all cleared is noted
    while (this.k < this.order.length) {
      const p = this.pack(this.order[this.k]);
      if (p && (p.wait > 0 || !p.members.some(m => !m.dead))) {
        const s = W.dungeons[0].spots[this.order[this.k]], place = this.place(s), rest = this.order.slice(this.k + 1).some(k => this.place(W.dungeons[0].spots[k]) === place);
        if (!rest && this.done[place] === undefined) (this.done[place] = this.secs), this.log(`${(this.secs / 60).toFixed(1)} min: ${place} cleared (level ${h.lvl}, ${this.deaths} falls)`);
        this.k++;
        this.way = null;
      } else break;
    }
    const target = this.k < this.order.length ? this.pack(this.order[this.k]) : null;
    // the creatures she must mind: those after her, and her pack's within the archer's reach
    const foes = sim.monsters.near.filter(m => !m.dead && !m.gone && (this.after(m) || (target && target.members.includes(m) && flat(m, h) < BOT.shoot + 4)));
    if (foes.length) {
      if (h.hp < sim.loot.hpMax * BOT.flee && foes.length > 1) return this.flee(foes);
      return this.fight(foes);
    }
    if (h.hp < sim.loot.hpMax * BOT.rest[0] || (this.resting && h.hp < sim.loot.hpMax * BOT.rest[1])) return void ((this.resting = true), (this.inp = NO_INPUT));
    this.resting = false;
    if (target) {
      const m = target.members.find(q => !q.dead) || target;
      return this.toward(m, 6);
    }
    // all felled: the chest (F by it), then the lift
    if (this.chest < 0) {
      const c = sim.chests.near();
      if (c) return void (this.inp = { ...NO_INPUT, use: true });
      return this.toward(W.shaft.chest, CHESTS.reach * 0.6);
    }
    this.toward(W.shaft.lift, 0.3);
  }
}

/** The chamber of the mine a place is in, by its plan's shapes (the nearest; a tunnel's by its number). */
export function placeOf(W, p) {
  const S = W.shaft;
  for (const [key, name] of PLACES) {
    const r = S.rooms[key];
    if (r && r.box && p.x >= r.box[0] && p.x <= r.box[2] && p.z >= r.box[1] && p.z <= r.box[3]) return name;
    if (r && r.round && Math.hypot(p.x - r.round[0], p.z - r.round[1]) <= r.round[2]) return name;
  }
  // (a tunnel: the plan's ways, by their order)
  if (p.z > -60 && p.z < 30 && Math.abs(p.x + 45) < 5) return 'ramp';
  if (p.z < -60) return 'way to the gallery';
  return p.x < -60 ? 'way to the vein' : 'way to the hall';
}

/** A chamber's minutes in a bot's run, in the order it cleared them: {place, min: it took, at: the minute it was done at}. @param {MineBot} bot */
export function minutesOf(bot) {
  let was = 0;
  return Object.entries(bot.done)
    .sort((a, b) => a[1] - b[1])
    .map(([place, at]) => {
      const row = { place, min: (at - was) / 60, at: at / 60 };
      was = at;
      return row;
    });
}
