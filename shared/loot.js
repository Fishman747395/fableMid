// What a kill leaves her: a card now and then, and a thing to wear; or, if the creature bore her mark of taming and
// luck says so, the creature itself, as her pet (pet.js tames).
// The cards: a card is a card of a kind, and one try at taming that kind (pet.js). Any creature may leave a card of any
// kind, the weaker creature mostly a weaker card (config/bestiary.js CARDS); a card of a tier her level has not opened
// never drops (that tier is not there for her). Their luck is a stream of its own: the things' numbers are what they were.
// The things, as in MID (mid.now): six slots, five tiers by colour (white, green, blue, red, gold), the level of the
// creature the thing fell from; its stat is its slot's by tier, a share of it by level; it carries as many random
// properties as its tier. She wears the better of two at once (the other is left). What is done differently here, and
// why: config/bestiary.js LOOT.
// In the game alone a kill's card and thing fall to the ground by the body (drops.js): a card is hers when she walks
// over it, a thing she picks up into her bag (`pick`), and from the bag she wears it, takes it off or throws it down
// (`act`: the page asks through her input, the Sim does it). Online the same, in her game on the server (the room
// shares a kill out to each who struck the creature: server/room.js; her page is sent what lies and what she has).
// In a bare Sim they are hers at once.
import { rng } from './noise.js';
import { SLASH, MANA } from './config/core.js';
import { FIGHT, LOOT, SLOTS, AFFIX, TIER, TIERS, SPECIES, CARDS, DROPS } from './config/bestiary.js';
import { DEN } from './config/dungeon.js';
import { FIELD_BOSS } from './config/field-boss.js';
import { tierIndex, kindsOf } from './monsters.js';
import { grow, sees } from './progress.js';
import { Enchant, enchantK } from './enchant.js';
import { ENCHANT } from './config/enchant.js';

/**
 * @typedef {{slot:number, tier:number, lv:number, v:number, af:{k:string, v:number}[], en?:number, lk?:1}} Item
 *   v: what its slot gives (SLOTS[slot].k); af: its random properties; en: its level of enchanting 1..10 (none: 0; enchant.js);
 *   lk: 1, she locked it (never salvaged by «разобрать всё» nor by the auto-battle; none: not locked)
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
export const itemName = it => (it.en ? `+${it.en} ` : '') + SLOTS[it.slot].names[it.tier] + (it.af[0] ? ' ' + AFFIX[it.af[0].k].of : '');
/** How good a thing is, to tell the better of two of one slot: its stat and its properties, each as a share of the best there is. @param {Item} it */
export const itemWorth = it => (it.v / SLOTS[it.slot].v[5] + it.af.reduce((sum, a) => sum + a.v / AFFIX[a.k].v[1], 0) / 10) * enchantK(it);

/**
 * What a thing gives: its slot's stat and its properties, enchanted (`en`: as it would at another level), by the keys
 * of Bonus. The one rule of it: her sum (Loot.sum), a thing's card and the smith's read it here.
 * @param {Item} it @returns {Record<string, number>}
 */
export function itemGives(it, en = it.en || 0) {
  const K = enchantK({ en }), out = { [SLOTS[it.slot].k]: it.v * K };
  for (const a of it.af) out[a.k] = (out[a.k] || 0) + a.v * K;
  return out;
}
/**
 * A thing against another of its slot (what she wears; none: against nothing): `rows`, each number that would change
 * for her, [its key, by how much] (over 0: more of it); `better`: 1, -1 or 0, by the very rule that chooses what she
 * wears (itemWorth: Loot.take).
 * @param {Item} it @param {Item | null} was @returns {{rows:[string, number][], better:number}}
 */
export function itemDiff(it, was) {
  const mine = itemGives(it), theirs = was ? itemGives(was) : {}, rows = [];
  for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    const d = (mine[k] || 0) - (theirs[k] || 0);
    if (Math.abs(d) > 1e-6) rows.push(/** @type {[string, number]} */ ([k, d]));
  }
  return { rows, better: was ? Math.sign(itemWorth(it) - itemWorth(was)) : 1 };
}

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
    /** What she carries and does not wear, in the order of her bag's cells (DROPS.bag at most). @type {Item[]} */
    this.bag = [];
    this.pity = 0; // what a run of drops under blue has added to the share of blue
    /** The luck of what a kill leaves, when it is not her blade's stream (online the room gives every visit its own: from the map's seed every visit would begin with the same drops). @type {(() => number) | null} */
    this.fate = null;
    this.bonus = noBonus(); // what the things she wears give her, summed
    this.enchant = new Enchant(sim); // her cubes, and the smith's anvil (the game alone)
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
    this.sim.book.fell(m);
    if (this.sim.pet.tames(m)) return void this.sim.book.tamed(m); // (it bore her mark and luck tamed it: it rises as her pet, and leaves nothing)
    const ti = tierIndex(m.tier), D = this.sim.drops.on ? this.sim.drops : null, R = this.fate || this.random; // (D: on the ground by the body)
    // (a leader: always, of its own kind; a field boss by its sort: the super boss as a leader, a land's as any creature, config/field-boss.js)
    const B = m.field ? FIELD_BOSS.sorts[m.field] : null, sure = B ? B.card : m.boss;
    if (sure || R() < CARDS.drop[ti] * (1 + this.bonus.card)) {
      const kind = sure ? m.kind : this.cardOf(m);
      D ? D.card(kind, m) : this.card(kind);
    }
    this.enchant.drop(m); // (a cube now and then: where drops lie on the ground)
    let it = null;
    // (one of a den, a dungeon's: oftener, and its colour as from the tier over its own, as an elite's: DEN.pay)
    const elite = (m.grade || 0) >= LOOT.elite, up = Math.max(elite ? 1 : 0, m.dun ? DEN.pay.up : 0);
    if (m.boss) it = this.roll(Math.max(B ? B.least : LOOT.leaderTier, this.tier(Math.min(4, ti + 1), R)), TIER[m.tier].lv, R);
    else if (R() < LOOT.item[ti] * (m.dun ? DEN.pay.drop : 1) || elite) it = this.roll(this.tier(Math.min(4, ti + up), R), TIER[m.tier].lv, R);
    if (it) D ? D.item(it, m) : this.take(it);
  }

  /** The kind of the card a creature leaves: the card's tier by the creature's (CARDS.of, of the tiers she sees), then a kind of that tier. @param {import('./monsters.js').Mon} m */
  cardOf(m) {
    const ti = tierIndex(m.tier), w = CARDS.of[ti].map((share, i) => (sees(this.sim, TIERS[i]) ? share : 0));
    let x = this.deck() * w.reduce((a, b) => a + b, 0), t = w.findIndex(share => (x -= share) < 0);
    if (t < 0) t = ti; // (the very top of the roll, by rounding)
    // (its own kind's, if that kind's card is there for her: a small djinn of the desert leaves no djinn's card to a
    // heroine the djinns' tier is not open to: config/forms.js)
    if (t === ti && this.deck() < CARDS.own && sees(this.sim, SPECIES[m.kind].tier)) return m.kind;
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
  tier(ti, R = this.random) {
    const r = R(), gold = LOOT.gold[ti], red = gold + LOOT.red[ti], blue = red + LOOT.blue[ti] + this.pity, green = blue + LOOT.green[ti];
    const tier = r < gold ? 5 : r < red ? 4 : r < blue ? 3 : r < green ? 2 : 1;
    this.pity = tier >= 3 ? 0 : this.pity + LOOT.pity;
    return tier;
  }

  /** A new thing of a tier and a level: a random slot, its stat by the level, as many properties as its tier; by `R`, another stream than the kills' (a chest's own: chests.js). @returns {Item} */
  roll(tier, lv, R = this.random) {
    const slot = Math.floor(R() * SLOTS.length), q = Math.min(100, lv) / 100, keys = Object.keys(AFFIX), af = [];
    while (af.length < tier) {
      const k = keys.splice(Math.floor(R() * keys.length), 1)[0]; // (each property once)
      const top = AFFIX[k].v[1] * LOOT.tm[tier], lo = Math.max(AFFIX[k].v[0] * 0.1, top * mix(LOOT.lo, q)), hi = top * mix(LOOT.hi, q);
      af.push({ k, v: +(lo + (hi - lo) * R()).toFixed(3) });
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

  /** A thing picked up from the ground: worn if nothing is worn in its slot, else into her bag. False: her bag is full (it stays where it lies). @param {Item} it */
  pick(it) {
    const worn = !this.worn[it.slot];
    if (!worn && this.bag.length >= DROPS.bag) return this.sim.tell('bagFull'), false;
    if (worn) (this.worn[it.slot] = it), this.sum();
    else this.bag.push(it);
    this.sim.tell('got', { name: itemName(it), tier: it.tier, worn });
    return true;
  }

  /**
   * What she asks of her bag (Input.bag): `wear` the thing of a cell (what she wore in its slot takes its cell), take
   * `off` the thing of a slot (into the bag, if there is room), throw the thing of a cell (`drop`) or of a slot
   * (`dropWorn`) to the ground at her feet; at the smith, a try at the next level of the thing of a cell (`enchant`) or
   * of a slot (`enchantWorn`: enchant.js); `salvage` the thing of a cell into cubes of its colour (ENCHANT.salvage),
   * or every thing of her bag under a colour (`salvageUnder`: `i` the tier 2..6, 6: all) but those she locked (`lock`:
   * the thing of a cell, locked or free again). Nothing she wears is ever salvaged: it is taken off first. No luck in
   * it, so online her page foresees it as the room does it. Asked wrong (no such cell, the bag full): nothing.
   * @param {{do:import('./sim.js').BagDo, i:number}} a
   */
  act(a) {
    const B = this.bag, i = a.i;
    if (!Number.isInteger(i) || i < 0) return;
    if (a.do === 'wear' && i < B.length) {
      const it = B[i], was = this.worn[it.slot];
      this.worn[it.slot] = it;
      if (was) B[i] = was;
      else B.splice(i, 1);
      this.sum();
      this.sim.tell('wore', { name: itemName(it), tier: it.tier });
    } else if (a.do === 'off' && i < SLOTS.length && this.worn[i]) {
      if (B.length >= DROPS.bag) return void this.sim.tell('bagFull');
      B.push(/** @type {Item} */ (this.worn[i]));
      this.worn[i] = null;
      this.sum();
    } else if (a.do === 'salvage' && i < B.length) this.salvage([i]);
    else if (a.do === 'salvageUnder' && i >= 2 && i <= 6) this.salvage(B.map((it, k) => (it.tier < i && !it.lk ? k : -1)).filter(k => k >= 0));
    else if (a.do === 'lock' && i < B.length) B[i].lk ? delete B[i].lk : (B[i].lk = 1);
    else if (a.do === 'enchant' || a.do === 'enchantWorn') this.enchant.up(a.do === 'enchant' ? 'bag' : 'worn', i);
    else if (a.do === 'drop' && i < B.length) this.sim.drops.lay(B.splice(i, 1)[0]);
    else if (a.do === 'dropWorn' && i < SLOTS.length && this.worn[i]) {
      this.sim.drops.lay(/** @type {Item} */ (this.worn[i]));
      this.worn[i] = null;
      this.sum();
    }
  }

  // the things of these cells of her bag become cubes of their colours (ENCHANT.salvage); told once, with what it gave
  salvage(cells) {
    if (!cells.length) return;
    const gave = [0, 0, 0, 0, 0], gone = new Set(cells);
    for (const k of cells) gave[this.bag[k].tier - 1] += ENCHANT.salvage[this.bag[k].tier];
    this.bag = this.bag.filter((_, k) => !gone.has(k));
    gave.forEach((c, t) => (this.enchant.cubes[t] += c));
    this.sim.tell('salvaged', { things: cells.length, cubes: gave });
  }

  // what she wears and what her pet gives her, summed; her speed follows, and her health keeps its share of the whole
  sum() {
    const h = this.sim.hero, share = h.hp / this.hpMax, B = (this.bonus = noBonus());
    for (const it of this.worn) {
      if (!it) continue;
      const gives = itemGives(it); // (enchanted: all it gives, a share more)
      for (const k in gives) B[k] += gives[k];
    }
    const gifts = this.sim.pet ? this.sim.pet.gifts() : null; // (her pet's bond and auras, while it is on its feet)
    if (gifts) for (const k in gifts) B[k] += gifts[k];
    h.fast = 1 + B.speed / 100;
    h.quick = 1 + B.haste / 100;
    if (!h.dead) h.hp = this.hpMax * share;
  }
}
