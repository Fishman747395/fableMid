// The lessons of the trainee island (config/noob.js LESSONS; the map: noob-island.js W.noob): one after another, each
// teaching one thing and rewarding it, the last a ship to Город Надежды. Only on that map, in a game where her level
// counts (`sim.levels`); every other map has none.
// Where she is among the lessons is not kept anywhere: it IS her level and experience. A lesson's reward lifts her to
// the lesson's mark (`to`: a level and a share of it), and the lesson she is on is the first whose mark she has not
// reached. So a browser's record and the server's keep it by keeping her level, as they always did; a heroine who
// comes back is where her level says; and one whom kills alone have carried past a mark has learnt that lesson.
// What happens is told (`sim.tell`): 'noobNew', 'noobDone' ({q: the lesson}), 'noobGot' (one more felled), 'noobChest',
// 'mapWay' (the ship sails: the page loads the big island, client/map-way.js); the words are the page's (client/noob-view.js).
// Online her game on the server judges the lessons; her page's game only reads which she is on from the level the
// server says (`mirror`: client/online.js), so the two never differ; what a game online has not (things, cards, pets:
// `solo` false, rivals.js arena) is passed over.
// No clock, no Math.random: her state, the steps, a stream of its own for the chest's thing.
import { NOOB, LESSONS } from './config/noob.js';
import { SPECIES, DROPS, SLOTS } from './config/bestiary.js';
import { need, gainXp } from './progress.js';
import { itemName, levelShare } from './loot.js';
import { rng } from './noise.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Has a heroine of this level and experience reached a lesson's mark? @param {{lvl:number, xp:number}} h @param {number[]} to */
export const reached = (h, to) => h.lvl > to[0] || (h.lvl === to[0] && h.xp >= Math.floor(need(to[0]) * to[1]));
/** Does a new game of this level begin on the trainee island (it is open, and she is under NOOB.done), not in Город Надежды? @param {unknown} lvl */
export const beginsOnNoob = lvl => NOOB.open && !(/** @type {number} */ (lvl) >= NOOB.done);
/**
 * A new heroine on the big island while the trainee island is shut (NOOB.open false): she begins as its ship would
 * have left her, of level NOOB.done (the first zone is made for it: under it nothing there is hers to hunt), and in
 * a white thing (NOOB.kit) in every slot, her health and mana whole. The page calls it for a new game alone (no record
 * kept), the room for a player who has no record yet. Elsewhere, with the island open, or once she wears something:
 * nothing. True: she was set so.
 * @param {import('./sim.js').Sim} sim
 */
export function outfit(sim) {
  const L = sim.loot, { tier, lv } = NOOB.kit;
  if (NOOB.open || sim.world.noob || !sim.world.island || L.worn.some(Boolean)) return false;
  const h = sim.hero;
  h.lvl = Math.max(h.lvl, NOOB.done);
  h.xp = 0;
  L.worn = SLOTS.map((S, slot) => ({ slot, tier, lv, v: +(S.v[tier] * levelShare(tier, lv)).toFixed(2), af: [] }));
  L.sum();
  h.hp = L.hpMax;
  h.mp = L.mpMax;
  return true;
}
/** The thing of the lessons' chest in a list of things (her bag, what she wears), or a better one of its slot; or undefined. */
const bladeIn = list => list.find(it => it && it.slot === NOOB.chest.slot && it.tier >= NOOB.chest.tier);

export class Noob {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    this.solo = true; // the game alone: things, cards and pets are hers (false online: rivals.js arena)
    this.mirror = false; // her page's game online: the server's game judges, this one reads her level
    this.was = -1; // the lesson she was on in the last step (-1: the game has just begun)
    this.got = 0; // the lesson's count so far: creatures felled, blows begun
    this.swing = -1; // her swing in the last step (a blow begins as it leaves -1)
    this.dashCd = 0; // her dash's wait in the last step (a dash is made as it grows)
    this.gone = false; // the ship has taken her (the page plays its sailing and goes on to the big island)
    this.rested = false; // every spell of hers was ready at some step of this lesson (a cast after that is the lesson's)
  }
  /** Whether this game has the lessons. */
  on() {
    return !!this.sim.world.noob && this.sim.levels;
  }
  /** The number of the lesson she is on (LESSONS.length: none left), by her level and experience alone. */
  get i() {
    const h = this.sim.hero;
    return LESSONS.findIndex(l => (this.solo || !l.solo) && !(l.to && reached(h, l.to)));
  }
  /** The lesson she is on, or null. */
  get now() {
    return this.on() ? LESSONS[this.i] || null : null;
  }
  /** How far she is in a lesson that counts ([got, of]), or null. */
  get count() {
    const l = this.now, of = l && (l.kill || l.swings);
    return of && !this.mirror ? [Math.min(this.got, of), of] : null;
  }
  /** Where the lesson leads her: {x, y, z, r}; or null. */
  target() {
    const l = this.now, T = this.sim.world.noob;
    if (!l) return null;
    if (l.chest || l.wear) return { ...T.chest, r: NOOB.chest.use };
    if (l.ship) return { x: T.pier.mid.x, y: this.sim.world.sea, z: T.pier.mid.z, r: NOOB.ship.use };
    return T.places[l.at];
  }
  /** May F do something of the lessons now: 'chest', 'ship', or null. */
  canUse() {
    const l = this.now, h = this.sim.hero, T = this.sim.world.noob;
    if (!l || h.dead || h.inCar || this.gone) return null;
    if ((l.chest || (l.wear && !this.blade())) && flat(h, T.chest) <= NOOB.chest.use) return 'chest';
    if (l.ship && flat(h, T.pier.mid) <= NOOB.ship.use) return 'ship';
    return null;
  }
  /** F by the lessons' chest or on the pier. True: F did that. */
  use() {
    const can = this.canUse(), sim = this.sim;
    if (!can) return false;
    if (can === 'ship') (this.gone = true), sim.tell('mapWay', { name: NOOB.ship.name, map: 'island', key: 'ship' });
    else if (!this.mirror) {
      // (a blade better than a new heroine's, laid into her bag: to wear it is the next lesson; a full bag: worn at once)
      const C = NOOB.chest, R = rng(sim.world.seed ^ C.luck), it = { ...sim.loot.roll(C.tier, C.lv, () => R() * 0.999), slot: C.slot };
      it.v = sim.loot.roll(C.tier, C.lv, () => 0).v; // (the first slot's own number: roll's slot is its first number of luck)
      if (sim.loot.bag.length >= DROPS.bag) sim.loot.take(it);
      else sim.loot.bag.push(it);
      sim.tell('noobChest', { name: itemName(it), tier: it.tier });
      if (this.now.chest) this.lift(this.now);
    }
    return true;
  }
  // the lessons' blade, where she has it: worn, or in her bag
  blade() {
    return bladeIn(this.sim.loot.worn) || bladeIn(this.sim.loot.bag);
  }
  // a lesson is learnt: its reward lifts her to its mark
  lift(l) {
    const h = this.sim.hero, [lv, share] = l.to;
    if (reached(h, l.to)) return;
    let xp = Math.floor(need(lv) * share) - (h.lvl === lv ? h.xp : 0);
    for (let k = h.lvl; k < lv; k++) xp += need(k) - (k === h.lvl ? h.xp : 0);
    gainXp(this.sim, xp);
  }
  /**
   * A creature fell to her or to her pet (progress.js killed; online, one of the room's she struck): a lesson that
   * counts kills counts one of its place's. @param {{kind:string, x:number, z:number, grade?:number, home?:{x:number, z:number}}} m
   */
  felled(m) {
    const l = this.now;
    if (!l || !l.kill || this.mirror) return;
    const K = NOOB.packs[l.at === 'den' ? 'den' : l.at], p = this.sim.world.noob.places[l.at];
    if (m.kind !== K.kind || flat(m.home || m, p) > NOOB.hunt) return;
    if (++this.got >= l.kill) this.lift(l);
    else this.sim.tell('noobGot', { q: l.id, got: this.got, of: l.kill });
  }
  /** Every step: the lesson she is on is judged by what she has just done. */
  step() {
    if (!this.on()) return;
    const sim = this.sim, h = sim.hero, i = this.i;
    if (i !== this.was) {
      if (this.was >= 0 && i > this.was) sim.tell('noobDone', { q: LESSONS[this.was].id });
      if (LESSONS[i]) sim.tell('noobNew', { q: LESSONS[i].id });
      this.was = i;
      this.got = 0;
      this.rested = false;
    }
    const l = LESSONS[i], began = this.swing < 0 && h.swing >= 0, dashed = h.dashCd > this.dashCd;
    this.swing = h.swing;
    this.dashCd = h.dashCd;
    if (!l || this.mirror || h.dead) return;
    const p = this.target(), near = p && flat(h, p) <= p.r;
    const casting = Object.values(h.cds).some(s => s > 0);
    if (!casting) this.rested = true;
    if (l.go && near && !h.inCar) this.lift(l);
    else if (l.swings && began && near && ++this.got >= l.swings) this.lift(l);
    else if (l.spell && this.rested && casting) this.lift(l);
    else if (l.dash && dashed) this.lift(l);
    else if (l.wear && bladeIn(sim.loot.worn)) this.lift(l);
    else if (l.pet && sim.pet.it) this.lift(l);
    else if (l.drive && near && h.inCar) this.lift(l);
    // (the lesson of the pet: cards of the glade's kind, again whenever she has none left and no creature bears her mark)
    if (l.pet && !sim.pet.it && !sim.pet.mark && !sim.pet.cast && !sim.loot.cards[NOOB.packs.glade.kind]) {
      for (let k = 0; k < l.cards; k++) sim.loot.card(NOOB.packs.glade.kind);
      sim.tell('noobCards', { name: SPECIES[NOOB.packs.glade.kind].name });
    }
  }
}
