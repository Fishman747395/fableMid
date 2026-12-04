// The others, as her blows see them: the game online (server/room.js; the page: client/link.js).
// A game online is a game of the arena: every player has her own Sim, as in the game alone, with nobody else in it
// (no street, no pets, no invasions: they come online later; her car she calls with C: garage.js; what a kill leaves her lies in it, hers alone: loot.js). The other players, and the room's creatures (herd.js:
// one world of them for everybody), are put into it as bodies: `Rivals` takes the place of the creatures
// (sim.monsters), so her bow and her spells find them in `near` and strike them through `damage`, as they do a
// creature of the game alone, and none of them has to know of players or of a server.
// Why a game for each player and not one game with all of them? Her game is the game alone, as it is tested: online
// changes none of its code. And the page steps exactly what the server steps for her, so it can predict her.
// A blow is not dealt where it lands: her game holds only her. It is noted (`out`), and the room deals it: to a
// player in the struck one's own game (`deal`), where her armour, her shield, her dodge and her fall are (life.js
// hurtHero); to a creature in the room's herd (herd.js `take`), so that two who strike one wolf strike the same wolf.
// On the page the notes are dropped: whether a blow landed is the server's to say.
// A blow between two players lands only if both have their PvP on (P: stepPvp, PVP in config/core.js): one who has it
// off is a body her blows go through (`gone` to them; the creatures' blows reach her all the same).
import { TICK, HERO, NET, PVP } from './config/core.js';
import { FIGHT, MON } from './config/bestiary.js';
import { CAR_SHAPE } from './config/vehicles.js';
import { carCircles } from './car.js';
import { Garage } from './garage.js';
import { hurtHero } from './life.js';
import { openClasses } from './classes.js';

/**
 * Another player, as a body her blows can strike: where she is, and what of her a blow asks of what it strikes (a
 * creature's face: its size `k`, its height `h`, whether it is fallen or gone).
 * @typedef {Object} Rival
 * @property {number} id  her player's number (the room's)
 * @property {string} name
 * @property {true} player
 * @property {number} x
 * @property {number} y
 * @property {number} z
 * @property {number} r
 * @property {number} h
 * @property {number} k  1: of a hero's size (a creature's measures are its kind's times its k)
 * @property {number} hp
 * @property {number} max
 * @property {number} dead  s she still lies (fallen, nothing strikes her)
 * @property {boolean} gone  her blows go through her: she or the one whose game this is has PvP off (stepPvp)
 * @property {boolean} pv  her PvP is on (drawn: a red name, a red dot on the map)
 * @property {true} boss  a player is no creature: nothing tames her, and what stops a creature's blow (a stun, a shove)
 *   does not stop hers, as it does not stop a leader's
 * @property {null} foe
 * @property {{}} ail
 * @property {boolean} inCar  she is at the wheel (her car is met as a car: garage.js)
 * @property {number} lvl  her level (progress.js)
 *
 * A blow of hers that the room is to deal: to whom (a player's number, or a creature's with a minus: herd.js), how
 * hard (a player's share of it already), critical or not, of what kind. With `ail` it is no blow but what one lays on
 * a creature for `secs` s (config AIL; `dmg`: a burn's health a second).
 * @typedef {{to:number, dmg:number, crit:boolean, kind:string, ail?:string, secs?:number}} Blow
 */

/**
 * A player's body, as the others' blows see it: a copy of where she is now.
 * @param {number} id @param {string} name @param {import('./hero.js').Hero} h @param {number} max  her whole health
 * @param {boolean} [pv]  her PvP is on @param {boolean} [mine]  the PvP of the one whose game she is put into is on
 * @returns {Rival}
 */
export const bodyOf = (id, name, h, max, pv = false, mine = false) => ({
  id, name, player: true, x: h.x, y: h.y, z: h.z, r: h.r, h: HERO.h, k: 1, hp: h.hp, max, dead: h.dead, gone: !(pv && mine), pv, boss: true, foe: null, ail: {}, inCar: h.inCar, lvl: h.lvl || 1,
});

/** Her PvP in a game of the arena's (Rivals.pvp); alone: undefined. @param {import('./sim.js').Sim} sim @returns {{on:boolean, off:number}} */
export const pvpOf = sim => /** @type {Rivals} */ (/** @type {any} */ (sim.monsters)).pvp;

/**
 * Her PvP switch, before every step of her game online (the room's and her page's alike: the same keys, the same
 * steps): P turns it on at once; on, P begins the wait of PVP.off s, and P again in it keeps it on; the wait over, it
 * is off. Alone there is no switch (sim.monsters is the creatures): nothing is done.
 * @param {import('./sim.js').Sim} sim @param {import('./sim.js').Input} inp
 */
export function stepPvp(sim, inp) {
  const P = pvpOf(sim);
  if (!P) return;
  if (P.off && sim.tick >= P.off) (P.on = false), (P.off = 0), sim.tell('pvpOff');
  if (!inp.pvp) return;
  if (!P.on) (P.on = true), sim.tell('pvpOn');
  else if (P.off) (P.off = 0), sim.tell('pvpStays');
  else (P.off = sim.tick + Math.round(PVP.off / TICK)), sim.tell('pvpLeaving', { s: PVP.off });
}

// A blow between her and a player: a wait to turn her PvP off begins anew (it is no way out of a fight).
const fought = sim => {
  const P = pvpOf(sim);
  if (P && P.off) P.off = sim.tick + Math.round(PVP.off / TICK);
};

export class Rivals {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** The other players and the creatures near her, put here before every step. @type {(Rival | import('./herd.js').Beast)[]} */
    this.near = [];
    // (the packs are the room's: herd.js; the page's map of the world finds none here)
    this.packs = [];
    this.loose = [];
    /** What the creatures shot, for the page to draw (the room's word: link.js). @type {import('./monsters.js').Shot[]} */
    this.shots = [];
    /**
     * Her blows that landed on players, for the page to show as monsters.js `hits` (the room notes them as it deals them).
     * @type {{n:number, tick:number, x:number, y:number, z:number, dmg:number, crit:boolean, by:'hero', kind:string, fell:boolean, boss:boolean}[]}
     */
    this.hits = [];
    this.struck = 0; // how many have landed in all
    /** Her blows of this step, for the room to deal. @type {Blow[]} */
    this.out = [];
    /** Whom her car has just run over: a body's number → the step of her game from which it may again. @type {Record<number, number>} */
    this.ran = {};
    /** Her PvP (stepPvp): on, and the step of her game it goes off at (0: it is not going off). The room's word: sent to her page when it changes. */
    this.pvp = { on: false, off: 0 };
  }

  /**
   * (The bodies are put by the room before every step: nothing moves here.) Her car, going, hurts who is in its way,
   * as it does a creature of the game alone (monsters.js runOver): a player on foot, a creature of the room. The blow
   * is noted for the room as every blow of hers.
   */
  step() {
    const sim = this.sim, c = sim.car, R = FIGHT.runOver;
    if (!c || !sim.hero.inCar) return;
    const v = Math.hypot(c.vx, c.vz);
    if (v < R.from) return;
    for (const id in this.ran) if (this.ran[id] <= sim.tick) delete this.ran[id];
    const circles = carCircles(c);
    for (const m of this.near) {
      // (a player at the wheel is in her car: the two cars meet)
      if (m.dead || m.gone || /** @type {Rival} */ (m).inCar || this.ran[m.id] || m.y > c.y + CAR_SHAPE.roof || m.y + m.h < c.y) continue;
      if (!circles.some(k => Math.hypot(k.x - m.x, k.z - m.z) < k.r + m.r)) continue;
      this.ran[m.id] = sim.tick + Math.round(R.every / TICK);
      this.damage(m, v * R.dmg, 'hero', false, 'car');
    }
  }

  /**
   * One of her blows has met a player or a creature: it is noted for the room (a player takes PVP.dmg of it). Returns
   * what it would take, as far as this game can know (only her own lifesteal asks).
   * @param {Rival | import('./herd.js').Beast} m @param {number} dmg @param {string} by @param {boolean} [crit] @param {string} [kind]
   */
  damage(m, dmg, by, crit = false, kind = 'slash') {
    if (m.dead || m.gone || !(dmg > 0)) return 0; // (a player gone to her blows: one of the two has PvP off)
    this.sim.hero.safe = 0; // (her own blow ends the peace she rose with, as against a creature of the game alone)
    if (m.id > 0) (dmg *= PVP.dmg), fought(this.sim);
    this.out.push({ to: m.id, dmg, crit, kind });
    return Math.min(m.hp, dmg);
  }

  /**
   * What her blow lays on a creature (a burn, a slowing, a stun) is noted for the room too; on a player nothing is
   * laid yet.
   * @param {Rival | import('./herd.js').Beast} m @param {string} kind @param {number} secs @param {number} [dps]  of a burn: health a second
   */
  afflict(m, kind, secs, dps = 0) {
    if (m.id > 0 || m.dead || m.gone) return false;
    this.out.push({ to: m.id, dmg: dps, crit: false, kind: 'ail', ail: kind, secs });
    return true;
  }

  /** (the blade's chain does not know players yet: NET.classes) */
  cut() {}
}

/**
 * Makes a game the arena's: nobody in it but her (the others and the creatures are put into it as bodies before every step), and her
 * classes are those that fight players; her level counts (progress.js: the server gives her experience). Returns the game.
 * @param {import('./sim.js').Sim} sim
 */
export function arena(sim) {
  sim.cars = [];
  sim.nextId = 1; // (her car's number, when she calls it)
  sim.car = null; // (no car waits for her: there is no street; C calls hers: garage.js)
  sim.garage = new Garage(sim);
  sim.awake.clear();
  sim.dummies = [];
  sim.chests.share(); // (the chests are the room's, one world of them for everybody: chests.js)
  sim.life = Infinity; // (no street life)
  sim.raid.next = Infinity; // (no invasions)
  sim.peds.off = true; // (the people of the street are the room's: room-peds.js; her page draws those it is sent)
  sim.monsters = /** @type {any} */ (new Rivals(sim)); // (in the creatures' place: the same face to her blows)
  openClasses(sim, NET.classes);
  sim.levels = true;
  sim.noob.solo = false; // (the trainee island's lessons of things, cards and pets are passed over online: noob.js)
  sim.drops.on = true; // (what a kill leaves her lies on the ground, as alone: the room shares the kill out, server/room.js)
  sim.quests.side.late = sim.loot.enchant.late = true; // (a task's gift and a try at the anvil are luck: the room's to give, her key only asks)
  return sim;
}

/** Have both players' games PvP on? @param {import('./sim.js').Sim} a @param {import('./sim.js').Sim} b */
export const pvpBoth = (a, b) => !!(pvpOf(a)?.on && pvpOf(b)?.on);

/**
 * A blow of one player's, dealt in the struck one's own game (by the room, after every game has stepped): her armour,
 * her shield, her dodge and the peace after her rising do there what they do against a creature's blow. The striker
 * is told where it landed (her `hits`: the page's sparks and sounds); a fall is told to both. Returns that note of
 * the blow, or null: it took nothing (she was fallen, or just risen, or in a dash).
 * @param {import('./sim.js').Sim} from  the striker's game @param {import('./sim.js').Sim} to  the struck one's
 * @param {Blow} blow @param {{from:string, to:string}} names
 */
export function deal(from, to, blow, names) {
  if (!pvpBoth(from, to)) return null; // (the room's word: a blow between players lands only if both have PvP on now)
  const h = to.hero, by = from.hero, R = /** @type {Rivals} */ (/** @type {any} */ (from.monsters));
  const took = hurtHero(to, blow.dmg, true);
  if (!(took > 0)) return null;
  fought(to);
  const fell = h.dead > 0;
  // (where it landed: her side that faces whoever struck, at her chest)
  const d = Math.hypot(by.x - h.x, by.z - h.z) || 1, k = Math.min(1, h.r / d);
  const hit = { n: ++R.struck, tick: from.tick, x: h.x + (by.x - h.x) * k, y: h.y + HERO.h * 0.6, z: h.z + (by.z - h.z) * k, dmg: took, crit: blow.crit, by: /** @type {'hero'} */ ('hero'), kind: blow.kind, fell, boss: false };
  R.hits.push(hit);
  if (R.hits.length > MON.hits) R.hits.shift();
  if (fell) to.tell('slainBy', { name: names.from }), from.tell('slew', { name: names.to });
  return hit;
}
