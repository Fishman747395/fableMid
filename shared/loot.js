// What a kill leaves her: a card now and then, and a thing to wear; or, if the creature bore her mark of taming and
// luck says so, the creature itself, as her pet (pet.js tames).
// The cards: a card is a card of a kind, and one try at taming that kind (pet.js). Any creature may leave a card of any
// kind, the weaker creature mostly a weaker card (config/bestiary.js CARDS); a card of a tier her level has not opened
// never drops (that tier is not there for her). Their luck is a stream of its own: the things' numbers are what they were.
// The things, as in MID (mid.now): six slots, five tiers by colour (white, green, blue, red, gold), the level of the
// creature the thing fell from; its stat is its slot's by tier, a share of it by level; it carries as many random
// properties as its tier. She wears the better of two at once (the other is left). What is done differently here, and
// why: config/bestiary.js LOOT.
import { rng } from './noise.js';
import { SLASH, MANA } from './config/core.js';
import { FIGHT, LOOT, SLOTS, AFFIX, TIER, TIERS, SPECIES, CARDS } from './config/bestiary.js';
import { tierIndex, kindsOf } from './monsters.js';
import { grow, sees } from './progress.js';

/**
 * @typedef {{slot:number, tier:number, lv:number, v:number, af:{k:string, v:number}[]}} Item
 *   v: what its slot gives (SLOTS[slot].k); af: its random properties
 * @typedef {{dmg:number, hp:number, armor:number, speed:number, crit:number, regen:number, dmK:number, hpK:number, ls:number, rgK:number, pet:number, tame:number, card:number,
 *   mp:number, mpRegen:number, dodge:number, spK:number, haste:number}} Bonus
 *   The last five come from her pet only (pet-skills.js giftsOf): mana and mana a second more, per cent of the blows
 *   at her that miss, her spells' blows a share harder, per cent her blade is quicker.
 */

/** @returns {Bonus} */
const noBonus = () => ({ dmg: 0, hp: 0, armor: 0, speed: 0, crit: 0, regen: 0, dmK: 0, hpK: 0, ls: 0, rgK: 0, pet: 0, tame: 0, card: 0, mp: 0, mpRegen: 0, dodge: 0, spK: 0, haste: 0 });
const mix = (r, t) => r[0] + (r[1] - r[0]) * t;

/** The share of its slot's stat a thing of a tier has at a level: never under its tier's floor. */
export const levelShare = (tier, lv) => LOOT.floor[tier] + (1 - LOOT.floor[tier]) * (Math.min(100, lv) / 100);
/** A thing's name: its slot's by tier, and its first property's. @param {Item} it */
export const itemName = it => SLOTS[it.slot].names[it.tier] + (it.af[0] ? ' ' + AFFIX[it.af[0].k].of : '');
/** How good a thing is, to tell the better of two of one slot: its stat and its properties, each as a share of the best there is. @param {Item} it */
export const itemWorth = it => it.v / SLOTS[it.slot].v[5] + it.af.reduce((sum, a) => sum + a.v / AFFIX[a.k].v[1], 0) / 10;

export class Loot {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    this.random = rng(sim.world.seed ^ 0x1007);
    /** Which card a creature leaves (its tier, its kind): a stream of its own. */
    this.deck = rng(sim.world.seed ^ 0xcad5);
    /** The cards she has: a kind → how many (never 0: a kind she has none of is not there). @type {Record<string, number>} */
    this.cards = {};
    /** What she wears, by slot. @type {(Item | null)[]} */
    this.worn = SLOTS.map(() => null);
    this.pity = 0; // what a run of drops under blue has added to the share of blue
    this.bonus = noBonus(); // what the things she wears give her, summed
  }

  /** Her whole health (her level's, and what she wears). */
  get hpMax() {
    return (FIGHT.hp * grow(this.sim.hero.lvl, 'hp') + this.bonus.hp) * (1 + this.bonus.hpK);
  }

  /** Her whole mana (her level's, and what her pet gives her). */
  get mpMax() {
    return MANA.max * grow(this.sim.hero.lvl, 'mp') + this.bonus.mp;
  }

  /** One blow of her blade (her level's), and her blade's, at times a critical one. @returns {{dmg:number, crit:boolean}} */
  blow() {
    const B = this.bonus, crit = this.random() < B.crit / 100;
    return { dmg: (SLASH.dmg * grow(this.sim.hero.lvl, 'dmg') + B.dmg) * (1 + B.dmK) * (crit ? FIGHT.crit : 1), crit };
  }

  /** A creature fell to her or to her pet: tamed, nothing; else now and then a card, a thing. @param {import('./monsters.js').Mon} m */
  drop(m) {
    if (this.sim.pet.tames(m)) return; // (it bore her mark and luck tamed it: it rises as her pet, and leaves nothing)
    const ti = tierIndex(m.tier);
    if (m.boss || this.random() < CARDS.drop[ti] * (1 + this.bonus.card)) this.card(m.boss ? m.kind : this.cardOf(m));
    if (m.boss) this.take(this.roll(Math.max(LOOT.leaderTier, this.tier(Math.min(4, ti + 1))), TIER[m.tier].lv));
    else if (this.random() < LOOT.item[ti]) this.take(this.roll(this.tier(ti), TIER[m.tier].lv));
  }

  /** The kind of the card a creature leaves: the card's tier by the creature's (CARDS.of, of the tiers she sees), then a kind of that tier. @param {import('./monsters.js').Mon} m */
  cardOf(m) {
    const ti = tierIndex(m.tier), w = CARDS.of[ti].map((share, i) => (sees(this.sim, TIERS[i]) ? share : 0));
    let x = this.deck() * w.reduce((a, b) => a + b, 0), t = w.findIndex(share => (x -= share) < 0);
    if (t < 0) t = ti; // (the very top of the roll, by rounding)
    if (t === ti && this.deck() < CARDS.own) return m.kind;
    const kinds = kindsOf(TIERS[t]);
    return kinds[Math.floor(this.deck() * kinds.length)];
  }

  /** A card of a kind is hers. */
  card(kind) {
    this.cards[kind] = (this.cards[kind] || 0) + 1;
    this.sim.tell('card', { name: SPECIES[kind].name, tier: SPECIES[kind].tier, has: this.cards[kind] }); // (never `n`: that is the event's own number)
  }

  /** A card of a kind is spent (a try at taming: pet.js). */
  spend(kind) {
    if (!(--this.cards[kind] > 0)) delete this.cards[kind]; // (none left: the kind is not in her list; a record never keeps 0)
  }

  // the colour of a drop from a creature of a tier (0..4: D..S). Under blue, the next is a little likelier blue.
  tier(ti) {
    const r = this.random(), gold = LOOT.gold[ti], red = gold + LOOT.red[ti], blue = red + LOOT.blue[ti] + this.pity, green = blue + LOOT.green[ti];
    const tier = r < gold ? 5 : r < red ? 4 : r < blue ? 3 : r < green ? 2 : 1;
    this.pity = tier >= 3 ? 0 : this.pity + LOOT.pity;
    return tier;
  }

  /** A new thing of a tier and a level: a random slot, its stat by the level, as many properties as its tier. @returns {Item} */
  roll(tier, lv) {
    const slot = Math.floor(this.random() * SLOTS.length), q = Math.min(100, lv) / 100, keys = Object.keys(AFFIX), af = [];
    while (af.length < tier) {
      const k = keys.splice(Math.floor(this.random() * keys.length), 1)[0]; // (each property once)
      const top = AFFIX[k].v[1] * LOOT.tm[tier], lo = Math.max(AFFIX[k].v[0] * 0.1, top * mix(LOOT.lo, q)), hi = top * mix(LOOT.hi, q);
      af.push({ k, v: +(lo + (hi - lo) * this.random()).toFixed(3) });
    }
    return { slot, tier, lv, v: +(SLOTS[slot].v[tier] * levelShare(tier, lv)).toFixed(2), af };
  }

  /** A thing is hers: worn if it is better than what she wears in its slot, left if not. True: she wears it. @param {Item} it */
  take(it) {
    const was = this.worn[it.slot], better = !was || itemWorth(it) > itemWorth(was);
    if (better) (this.worn[it.slot] = it), this.sum();
    this.sim.tell('item', { name: itemName(it), tier: it.tier, worn: better });
    return better;
  }

  // what she wears and what her pet gives her, summed; her speed follows, and her health keeps its share of the whole
  sum() {
    const h = this.sim.hero, share = h.hp / this.hpMax, B = (this.bonus = noBonus());
    for (const it of this.worn) {
      if (!it) continue;
      B[SLOTS[it.slot].k] += it.v;
      for (const a of it.af) B[a.k] += a.v;
    }
    const gifts = this.sim.pet ? this.sim.pet.gifts() : null; // (her pet's bond and auras, while it is on its feet)
    if (gifts) for (const k in gifts) B[k] += gifts[k];
    h.fast = 1 + B.speed / 100;
    h.quick = 1 + B.haste / 100;
    if (!h.dead) h.hp = this.hpMax * share;
  }
}
