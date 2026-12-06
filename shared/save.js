// What of her game is kept from one visit to the next: her level and experience, the things she wears and carries,
// her cards, the bestiary, her pet (its kind, its level, its learning), her class, the town of the
// island she was by and the towns she has found (waystones.js). Not kept: her x and z, her health, her stars, the
// creatures: she comes into the world in that town (or where the game begins), whole. The page keeps the record in the browser (client/save.js); online the server keeps hers by the
// player (server/players.js: its words are read by the readers here). A record is checked whole before a word of it is taken, and only what is known is copied out of it: a
// broken one must never break the game. (No guard against a player who writes her own: until a server keeps the
// records the game is hers alone.)
import { HERO } from './config/core.js';
import { SPECIES, SLOTS, AFFIX, LOOT, PET, DROPS } from './config/bestiary.js';
import { CLASSES } from './config/classes.js';
import { setClass } from './classes.js';
import { freeSpot, floorAt } from './map.js';
import { readProgress } from './progress.js';
import { readQuest, firstQuest } from './quests.js';
import { readSide, noSide } from './side-quests.js';
import { readLore, noLore } from './journal.js';
import { readSpec } from './spec.js';
import { readCubes } from './enchant.js';
import { ENCHANT } from './config/enchant.js';
import { readDaily } from './daily.js';
import { readPlace, readFound } from './waystones.js';

/**
 * The record's form. A change an older reader cannot take is a new number (and a way from the old one here). (Her
 * level came later as two words more, `lvl` and `xp`: a record without them is of level 1, so the number stayed. Her
 * cards are kept as they always were, so many of each kind: each of them is a try at taming its kind now. Her side
 * tasks came later as the word `side`: a record without it has taken none. Her bag and the bestiary came later as the
words `bag` and `book`: a record without them carries nothing and has met nobody. Her journal came later as the word `lore`:
 * a record without it has opened no note and not seen the opening film. Her way, chosen at the change of class, came
 * later as the word `spec`: a record without it has chosen none. Enchanting came later as a thing's word `en`
 * (none: not enchanted) and her `cubes`: a record without them has none. The daily boss challenge came later as the
 * word `daily`: a record without it has tried none. Where she is came later as the words `at` (the key of the place of
 * the island she would rise at, never her x and z) and `found` (the towns she has stood in: waystones.js): a record
 * without them begins where the game begins and has found none. A thing's lock came later as its word `lk`.)
 */
export const SAVE_V = 1;

/**
 * @typedef {import('./loot.js').Item} Item
 * @typedef {{v:number, lvl:number, xp:number, cards:Record<string, number>, worn:(Item | null)[], pity:number, pet:{kind:string, lvl:number, xp:number} | null, cls:keyof typeof CLASSES, quest:{i:number, got:number}, side:{on:[string, number][], done:string[]}, bag:Item[], book:Record<string, [number, number, number]>, lore:{open:string[], intro:boolean}, spec:string, cubes:number[], daily:import('./daily.js').Daily, at:string, found:string[]}} Save
 */

/** The record of her game as it is now. @param {import('./sim.js').Sim} sim @returns {Save} */
export function saveOf(sim) {
  const L = sim.loot, p = sim.pet.it;
  return {
    v: SAVE_V,
    lvl: sim.hero.lvl,
    xp: sim.hero.xp,
    cards: { ...L.cards },
    worn: L.worn.map(it => it && copyItem(it)),
    bag: L.bag.map(copyItem),
    book: Object.fromEntries(Object.entries(sim.book.kinds).map(([k, row]) => [k, [...row]])),
    pity: L.pity,
    pet: p ? { kind: p.kind, lvl: p.lvl, xp: p.xp } : null,
    cls: sim.hero.cls,
    quest: { i: sim.quests.i, got: sim.quests.got },
    side: sim.quests.side.save(),
    lore: sim.quests.journal.save(),
    spec: sim.hero.spec,
    cubes: L.enchant.save(),
    daily: { ...sim.daily.rec },
    at: sim.stones.place(),
    found: [...sim.stones.found],
  };
}

/** A thing's clean copy (nothing of it shared with the thing). @param {Item} it */
export const copyItem = it => ({ slot: it.slot, tier: it.tier, lv: it.lv, v: it.v, af: it.af.map(a => ({ k: a.k, v: a.v })), ...(it.en ? { en: it.en } : {}), ...(it.lk ? { lk: /** @type {1} */ (1) } : {}) });
const num = (x, lo, hi) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const SIDE = 1.5; // m between her and her pet as the game begins
const ROUND = 0.01; // (a thing's numbers are kept rounded: this much over their most is still theirs)
// the most a property of a thing of a tier can be (loot.js roll)
const affixMost = (k, tier) => Math.max(AFFIX[k].v[1] * LOOT.tm[tier], AFFIX[k].v[0] * 0.1);

// a thing as loot.js makes them, of this slot: a clean copy of it, or null
function readItem(it, slot) {
  if (!it || typeof it !== 'object' || it.slot !== slot || !int(it.tier, 1, 5) || !int(it.lv, 1, 100)) return null;
  if (!num(it.v, 0, SLOTS[slot].v[it.tier] + ROUND) || !Array.isArray(it.af) || it.af.length > it.tier) return null;
  if (!it.af.every(a => a && has(AFFIX, a.k) && num(a.v, 0, affixMost(a.k, it.tier) + ROUND))) return null;
  if (it.en !== undefined && !int(it.en, 1, ENCHANT.most)) return null; // (enchanted: enchant.js)
  if (it.lk !== undefined && it.lk !== 1) return null; // (locked: loot.js act 'lock')
  return copyItem(it);
}

/**
 * What she wears as loot.js keeps it, a slot a place (a thing or null): a clean copy, or null if a word of it is not
 * what the game could have written. The record of the browser and her record on the server (server/players.js) read it so.
 * @returns {(Item | null)[] | null}
 */
export function readWorn(worn) {
  if (!Array.isArray(worn) || worn.length !== SLOTS.length) return null;
  const things = Array.from(worn, (it, slot) => (it === null ? null : readItem(it, slot))); // (Array.from: a hole in the list is looked at too)
  return things.some((it, slot) => !it && worn[slot] !== null) ? null : things;
}

/** Her bag as loot.js keeps it: a clean copy, or null (a record without one carries nothing). The browser's record and the server's read it so. @returns {Item[] | null} */
export function readBag(bag) {
  if (bag === undefined) return [];
  if (!Array.isArray(bag) || bag.length > DROPS.bag) return null;
  const things = Array.from(bag, it => (it && int(it.slot, 0, SLOTS.length - 1) ? readItem(it, it.slot) : null));
  return things.every(Boolean) ? /** @type {Item[]} */ (things) : null;
}

/** The bestiary as book.js keeps it: a clean copy, or null (a record without one has met nobody). @returns {Record<string, [number, number, number]> | null} */
export function readBook(book) {
  if (book === undefined) return {};
  if (!book || typeof book !== 'object' || Array.isArray(book)) return null;
  /** @type {Record<string, [number, number, number]>} */
  const out = {};
  for (const k of Object.keys(book)) {
    const row = book[k];
    if (!has(SPECIES, k) || !Array.isArray(row) || row.length !== 3 || !row.every(x => int(x, 0, 1e9))) return null;
    out[k] = [row[0], row[1], row[2]];
  }
  return out;
}

/** Her cards as loot.js keeps them, a kind → how many (never 0): a clean copy, or null. @returns {Record<string, number> | null} */
export function readCards(cards) {
  if (!cards || typeof cards !== 'object' || Array.isArray(cards) || !Object.keys(cards).every(k => has(SPECIES, k) && int(cards[k], 1, 1e9))) return null;
  return { ...cards };
}

/**
 * A record read: a clean copy of it if every word of it is what the game could have written, or null.
 * @param {any} data  what was kept, parsed @returns {Save | null}
 */
export function readSave(data) {
  if (!data || typeof data !== 'object' || data.v !== SAVE_V) return null;
  const { worn, pity, pet } = data, cards = readCards(data.cards);
  const cls = data.cls === undefined ? 'blade' : data.cls; // (a record kept before there were classes: she was the blade)
  // (a record kept before there were tasks: begun by what she has done: quests.js firstQuest)
  const quest = data.quest === undefined ? firstQuest(data.lvl, data.xp) : readQuest(data.quest);
  if (!quest) return null;
  const side = data.side === undefined ? noSide() : readSide(data.side); // (a record kept before there were side tasks: none taken)
  if (!side) return null;
  const lore = data.lore === undefined ? noLore() : readLore(data.lore); // (a record kept before there was a journal: nothing opened yet)
  if (!lore) return null;
  if (!has(CLASSES, cls)) return null;
  const spec = readSpec(data.spec); // (a record kept before the ways: none chosen)
  if (spec === null) return null;
  // (a record kept before there were levels: she was of the first, with nothing towards the next)
  const level = data.lvl === undefined && data.xp === undefined ? { lvl: 1, xp: 0 } : readProgress(data);
  if (!level) return null;
  if (!cards) return null;
  const things = readWorn(worn);
  if (!things || !num(pity, 0, 1)) return null;
  const bag = readBag(data.bag), book = readBook(data.book);
  const cubes = readCubes(data.cubes); // (a record kept before enchanting: no cubes)
  const daily = readDaily(data.daily); // (a record kept before the daily boss: none tried)
  // (a record kept before the waystones: where the game begins, none found; a word of them that is no key is read so
  // too: where she stands is no possession of hers, and her things are not refused for it)
  const at = readPlace(data.at) || '', found = readFound(data.found) || [];
  if (!bag || !book || !cubes || !daily) return null;
  if (pet !== null && !(pet && typeof pet === 'object' && has(SPECIES, pet.kind) && int(pet.lvl, 1, PET.maxLvl) && num(pet.xp, 0, 1e9))) return null;
  return { v: SAVE_V, lvl: level.lvl, xp: level.xp, cards, worn: things, pity, pet: pet && { kind: pet.kind, lvl: pet.lvl, xp: pet.xp }, cls, quest: { i: quest.i, got: quest.got }, side, bag, book, lore, spec, cubes, daily, at, found };
}

/**
 * A record is taken into a game that has just begun: her things are on her, her cards are hers, her pet is by her,
 * whole, and she stands in the place it kept (waystones.js; `stay`: where she is, she came through a portal). False:
 * the record is not one, and nothing of the game was touched.
 * @param {import('./sim.js').Sim} sim @param {any} data @param {{stay?:boolean}} [o]
 */
export function loadSave(sim, data, o = {}) {
  const s = readSave(data);
  if (!s) return false;
  const L = sim.loot, P = sim.pet;
  sim.hero.lvl = s.lvl;
  sim.hero.xp = s.xp;
  L.cards = s.cards;
  L.worn = s.worn;
  L.pity = s.pity;
  L.bag = s.bag;
  L.enchant.cubes = s.cubes;
  sim.book.kinds = s.book;
  L.sum();
  sim.hero.hp = L.hpMax;
  sim.hero.mp = L.mpMax;
  setClass(sim, s.cls);
  sim.hero.spec = s.spec; // (before her pet is made: the tracker's is stronger, pet.js grow)
  sim.quests.i = s.quest.i;
  sim.quests.got = s.quest.got;
  sim.quests.side.load(s.side);
  sim.quests.journal.load(s.lore);
  sim.daily.rec = s.daily;
  sim.stones.load(s.at, s.found, !o.stay); // (before her pet is put by her)
  P.it = null;
  if (s.pet) {
    // (at her left hand, clear of her: behind her it would stand between her and the camera)
    const h = sim.hero, W = sim.world, far = HERO.r + SPECIES[s.pet.kind].r + SIDE;
    const at = freeSpot(W, h.x + Math.cos(h.yaw) * far, h.z - Math.sin(h.yaw) * far, SPECIES[s.pet.kind].r, h.y) || h;
    const p = (P.it = P.make(s.pet.kind, { x: at.x, y: floorAt(W, at.x, at.z, h.y), z: at.z, yaw: h.yaw }));
    p.lvl = s.pet.lvl;
    p.xp = s.pet.xp;
    P.grow(p);
    p.hp = p.max;
  }
  sim.tell('loaded', { things: s.worn.filter(Boolean).length, cards: Object.keys(s.cards).length, pet: s.pet ? SPECIES[s.pet.kind].name : '', lvl: s.pet ? s.pet.lvl : 0 });
  return true;
}
