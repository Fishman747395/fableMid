// Enchanting (Rappelz): her things go +1..+10 at a town's smith (Hope's Демид, and one in every town: config/quests.js SMITHS) for «кубы заточки» (config/enchant.js ENCHANT).
// A cube is dropped by a creature as a card is: its own chance by the creature's tier, its colour by the same (a
// leader's: always, a colour over), on the ground with the drops' beams, hers when she walks over it (drops.js).
// At the smith she asks (her input's bag: 'enchant' a cell of her bag, 'enchantWorn' a slot) and luck says whether
// the thing rises a level; the cubes are spent either way, the thing is never broken (why: config/enchant.js).
// A level makes all a thing gives a share stronger (`enchantK`), summed in loot.js like the rest.
// Two streams of luck of its own: which cube a creature leaves, and a try at the anvil; the older luck is not shifted.
// Only where drops lie on the ground (sim.drops.on: alone and online); in a bare Sim no cube falls and the anvil takes
// nothing. Online a try's luck is the room's: her key only asks (`ask`), the room strikes (server/room.js), and her
// page hears how it went as news (a page that tried its own luck would tell her a level the server did not give).
import { rng } from './noise.js';
import { HERO } from './config/core.js';
import { ENCHANT } from './config/enchant.js';
import { tierIndex } from './monsters.js';
import { npcAt } from './quest-places.js';
import { SMITH_KEYS } from './config/quests.js';

/** How much stronger a thing is by its level (1 as it fell). @param {{en?:number}} it */
export const enchantK = it => 1 + ENCHANT.add[it.en || 0];

/** What a try at the next level of a thing is: its chance, its cost in cubes of its colour; null at the top. @param {{tier:number, en?:number}} it */
export function tryOf(it) {
  const to = (it.en || 0) + 1;
  return to > ENCHANT.most ? null : { to, chance: ENCHANT.chance[to], cost: ENCHANT.cost[to] };
}

export class Enchant {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    this.deck = rng(sim.world.seed ^ 0xc0be5); // which cube a creature leaves
    this.random = rng(sim.world.seed ^ 0xe4c4a); // a try at the anvil
    /** The cubes she has, by colour (white..gold: [0] is white). */
    this.cubes = [0, 0, 0, 0, 0];
    this.late = false; // online: a try is only asked for by her key, the room strikes (rivals.js arena)
    /** The try she asked for in this step, for the room. @type {{at:'bag' | 'worn', i:number} | null} */
    this.ask = null;
  }

  /** A creature fell (loot.js drop): now and then a cube lies by it. @param {import('./monsters.js').Mon} m */
  drop(m) {
    const D = this.sim.drops, ti = tierIndex(m.tier);
    if (!D.on || (!m.boss && this.deck() >= ENCHANT.drop[ti])) return;
    const row = ENCHANT.of[ti];
    let x = this.deck(), t = row.findIndex(share => (x -= share) < 0);
    if (t < 0) t = ti; // (the very top of the roll, by rounding)
    if (m.boss) t = Math.min(4, t + 1);
    D.cube(t + 1, m);
  }

  /** A cube of a colour 1..5 is hers. */
  take(tier) {
    this.cubes[tier - 1]++;
    this.sim.tell('cube', { tier, has: this.cubes[tier - 1] }); // (never `n`: that is the event's own number)
  }

  /** She stands by a smith's anvil (on foot, within ENCHANT.reach of any town's smith): his window may be open. */
  atSmith() {
    const h = this.sim.hero, W = this.sim.world;
    if (!this.sim.drops.on || h.inCar || h.dead) return false;
    return SMITH_KEYS.some(k => {
      const p = npcAt(W, k);
      return !!p && Math.hypot(p.x - h.x, p.z - h.z) <= ENCHANT.reach && Math.abs(p.y - h.y) < HERO.h;
    });
  }

  /**
   * A try at the next level of the thing in a cell of her bag ('bag') or of a slot she wears ('worn'). Asked wrong
   * (not at the anvil, no such thing, at the top, too few cubes): nothing. Else the cubes are spent and luck says.
   * Online her key only notes it (`ask`); the room tries it `now`.
   * @param {'bag' | 'worn'} at @param {number} i @param {boolean} [now]
   */
  up(at, i, now = !this.late) {
    const L = this.sim.loot, it = at === 'bag' ? L.bag[i] : L.worn[i], next = it && tryOf(it);
    if (!it || !next || !this.atSmith() || this.cubes[it.tier - 1] < next.cost) return;
    if (!now) return void (this.ask = { at, i });
    this.cubes[it.tier - 1] -= next.cost;
    const ok = this.random() < next.chance;
    if (ok) {
      it.en = next.to;
      if (at === 'worn') L.sum();
    }
    this.sim.tell(ok ? 'enchanted' : 'enchantFail', { tier: it.tier, en: it.en || 0, slot: it.slot });
  }

  /** The record of her cubes (save.js). */
  save() {
    return [...this.cubes];
  }
}

/** Her cubes from a record: a clean copy, or null (a record without them has none). */
export function readCubes(c) {
  if (c === undefined) return [0, 0, 0, 0, 0];
  return Array.isArray(c) && c.length === 5 && c.every(n => Number.isInteger(n) && n >= 0 && n <= 1e9) ? [...c] : null;
}
