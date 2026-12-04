// What a kill leaves lies on the ground by the body, as in Fortnite: a card, a cube of enchanting (enchant.js) or a
// thing, each where it fell, for DROPS.life s. A card or a cube is hers when she walks over it; a thing she picks up with F (loot.js pick: worn if its slot is
// bare, else into her bag), and a thing she throws out of her bag lies at her feet again. The page draws each with a
// beam of its tier's colour (client/drops-view.js) and words the F hint by `near()`.
// What drops is loot.js's luck, as it always was; only where a drop falls round the body is a stream of this file's
// own, so that no other luck is shifted. Drops are kept by the step they fell, never by a clock.
import { rng } from './noise.js';
import { TICK, HERO } from './config/core.js';
import { DROPS, LOOT, SPECIES, TIERS } from './config/bestiary.js';
import { floorAt, freeSpot } from './map.js';
import { itemName } from './loot.js';

/**
 * @typedef {{id:number, what:'card' | 'item' | 'cube', kind?:string, item?:import('./loot.js').Item, tier:number, x:number, y:number, z:number, ox:number, oy:number, oz:number, at:number}} Drop
 *   kind: a card's; item: a thing's; tier: its colour 1..5 (LOOT.colors: a card's is its kind's tier D..S; a cube of
 *   enchanting's, enchant.js); ox, oy, oz: where it burst out of (the body's middle), its arc's start; at: the step it
 *   fell. It flies DROPS.fly s from there to where it lies, and is not hers until it lies there (`flying`).
 */

/** The colour of a card of a kind, 1..5 (white..gold) by its kind's tier D..S. */
export const cardTier = kind => TIERS.indexOf(SPECIES[kind].tier) + 1;
const SPOT = 0.3; // m: the room a drop needs on the ground (a drop is moved out of a wall)

export class Drops {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** A kill's card and thing fall to the ground (the page's game alone sets it, and every game online: rivals.js arena); off, in a bare Sim, they are hers at once. */
    this.on = false;
    this.random = rng(sim.world.seed ^ 0xd209);
    /** What lies on the ground, the oldest first. @type {Drop[]} */
    this.list = [];
    this.next = 1; // the next drop's number (the page knows a drop by it)
  }

  /** A card of a kind falls by a body. @param {{x:number, y:number, z:number, r:number}} by */
  card(kind, by) {
    return this.put({ what: 'card', kind, tier: cardTier(kind) }, by, by.r);
  }

  /** A cube of enchanting of a colour 1..5 falls by a body (enchant.js). @param {{x:number, y:number, z:number, r:number}} by */
  cube(tier, by) {
    return this.put({ what: 'cube', tier }, by, by.r);
  }

  /** A thing falls by a body. @param {import('./loot.js').Item} it @param {{x:number, y:number, z:number, r:number}} by */
  item(it, by) {
    if (it.tier >= LOOT.told) this.sim.tell('lies', { name: itemName(it), tier: it.tier }); // (a rare one is news: its beam is somewhere)
    return this.put({ what: 'item', item: it, tier: it.tier }, by, by.r);
  }

  /** A thing she threw out of her bag lies at her feet. @param {import('./loot.js').Item} it */
  lay(it) {
    return this.put({ what: 'item', item: it, tier: it.tier }, this.sim.hero, HERO.r);
  }

  // a drop on the ground a little way off the body, each its own way round it; out of a wall, on the floor there
  put(d, by, r) {
    const W = this.sim.world, a = this.random() * Math.PI * 2, far = r + DROPS.near[0] + (DROPS.near[1] - DROPS.near[0]) * this.random();
    const at = freeSpot(W, by.x + Math.sin(a) * far, by.z + Math.cos(a) * far, SPOT, by.y) || by;
    /** @type {Drop} */
    const drop = { id: this.next++, ...d, x: at.x, y: floorAt(W, at.x, at.z, by.y), z: at.z, ox: by.x, oy: by.y + (by.h || 2 * r) * 0.5, oz: by.z, at: this.sim.tick };
    this.list.push(drop);
    return drop;
  }

  // how far a drop is from her feet, along the ground (out of her reach up or down, or still in its arc: never)
  far(d) {
    const h = this.sim.hero;
    return this.flying(d) || Math.abs(d.y - h.y) > DROPS.up ? Infinity : Math.hypot(d.x - h.x, d.z - h.z);
  }

  /** Is a drop still in its arc out of the body (not hers yet)? @param {Drop} d */
  flying(d) {
    return this.sim.tick - d.at < Math.round(DROPS.fly / TICK);
  }

  /** One step: the old drops are gone; a card or a cube she walks over is hers. */
  step() {
    const L = this.list, life = Math.round(DROPS.life / TICK);
    while (L.length && this.sim.tick - L[0].at >= life) L.shift(); // (the oldest first: they were put in their steps' order)
    const h = this.sim.hero;
    if (!L.length || h.dead || h.inCar) return;
    for (let i = L.length - 1; i >= 0; i--) {
      const d = L[i];
      if (d.what === 'item' || this.far(d) > DROPS.walk) continue;
      L.splice(i, 1);
      if (d.what === 'cube') this.sim.loot.enchant.take(d.tier);
      else this.sim.loot.card(/** @type {string} */ (d.kind));
    }
  }

  /** The thing she would pick up with F now: the nearest within reach, on foot. @returns {Drop | null} */
  near() {
    const h = this.sim.hero;
    if (h.dead || h.inCar || !this.list.length) return null;
    let best = null, bd = DROPS.reach;
    for (const d of this.list) {
      const f = this.far(d);
      if (d.what === 'item' && f <= bd) (bd = f), (best = d);
    }
    return best;
  }

  /** F: the nearest thing is picked up (or, her bag full, stays where it lies). True: F did that. */
  pick() {
    const d = this.near();
    if (!d) return false;
    if (this.sim.loot.pick(/** @type {import('./loot.js').Item} */ (d.item))) this.list.splice(this.list.indexOf(d), 1);
    return true;
  }
}
