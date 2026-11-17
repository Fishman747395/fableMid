// What of her game is kept from one visit to the next: her level and experience, the things she wears, her cards, her
// pet (its kind, its level, its learning), her class. Not kept: where she is, her health, her stars, the creatures: she comes into the world at the
// airfield, whole. The page keeps the record in the browser (client/save.js); a server will keep the same by the
// player. A record is checked whole before a word of it is taken, and only what is known is copied out of it: a
// broken one must never break the game. (No guard against a player who writes her own: until a server keeps the
// records the game is hers alone.)
import { HERO } from './config/core.js';
import { SPECIES, SLOTS, AFFIX, LOOT, PET } from './config/bestiary.js';
import { CLASSES } from './config/classes.js';
import { setClass } from './classes.js';
import { freeSpot, floorAt } from './map.js';
import { readProgress } from './progress.js';
import { QUESTS } from './config/quests.js';

/**
 * The record's form. A change an older reader cannot take is a new number (and a way from the old one here). (Her
 * level came later as two words more, `lvl` and `xp`: a record without them is of level 1, so the number stayed.)
 */
export const SAVE_V = 1;

/**
 * @typedef {import('./loot.js').Item} Item
 * @typedef {{v:number, lvl:number, xp:number, cards:Record<string, number>, worn:(Item | null)[], pity:number, pet:{kind:string, lvl:number, xp:number} | null, cls:keyof typeof CLASSES, quest:{i:number, got:number}}} Save
 */

/** The record of her game as it is now. @param {import('./sim.js').Sim} sim @returns {Save} */
export function saveOf(sim) {
  const L = sim.loot, p = sim.pet.it;
  return {
    v: SAVE_V,
    lvl: sim.hero.lvl,
    xp: sim.hero.xp,
    cards: { ...L.cards },
    worn: L.worn.map(it => it && { slot: it.slot, tier: it.tier, lv: it.lv, v: it.v, af: it.af.map(a => ({ k: a.k, v: a.v })) }),
    pity: L.pity,
    pet: p ? { kind: p.kind, lvl: p.lvl, xp: p.xp } : null,
    cls: sim.hero.cls,
    quest: { i: sim.quests.i, got: sim.quests.got },
  };
}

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
  return { slot, tier: it.tier, lv: it.lv, v: it.v, af: it.af.map(a => ({ k: a.k, v: a.v })) };
}

/**
 * A record read: a clean copy of it if every word of it is what the game could have written, or null.
 * @param {any} data  what was kept, parsed @returns {Save | null}
 */
export function readSave(data) {
  if (!data || typeof data !== 'object' || data.v !== SAVE_V) return null;
  const { cards, worn, pity, pet } = data;
  const cls = data.cls === undefined ? 'blade' : data.cls; // (a record kept before there were classes: she was the blade)
  // (a record kept before there were tasks: a heroine who has played already knows the way to the town; her first kills are the wolves')
  const quest = data.quest === undefined ? { i: data.lvl > 1 || data.xp > 0 ? 1 : 0, got: 0 } : data.quest;
  if (!quest || typeof quest !== 'object' || !int(quest.i, 0, QUESTS.length) || !int(quest.got, 0, 1e6)) return null;
  if (!has(CLASSES, cls)) return null;
  // (a record kept before there were levels: she was of the first, with nothing towards the next)
  const level = data.lvl === undefined && data.xp === undefined ? { lvl: 1, xp: 0 } : readProgress(data);
  if (!level) return null;
  if (!cards || typeof cards !== 'object' || Array.isArray(cards) || !Object.keys(cards).every(k => has(SPECIES, k) && int(cards[k], 1, 1e9))) return null;
  if (!Array.isArray(worn) || worn.length !== SLOTS.length || !num(pity, 0, 1)) return null;
  const things = Array.from(worn, (it, slot) => (it === null ? null : readItem(it, slot))); // (Array.from: a hole in the list is looked at too)
  if (things.some((it, slot) => !it && worn[slot] !== null)) return null;
  if (pet !== null && !(pet && typeof pet === 'object' && has(SPECIES, pet.kind) && int(pet.lvl, 1, PET.maxLvl) && num(pet.xp, 0, 1e9))) return null;
  return { v: SAVE_V, lvl: level.lvl, xp: level.xp, cards: { ...cards }, worn: things, pity, pet: pet && { kind: pet.kind, lvl: pet.lvl, xp: pet.xp }, cls, quest: { i: quest.i, got: quest.got } };
}

/**
 * A record is taken into a game that has just begun: her things are on her, her cards are hers, her pet is by her,
 * whole. False: the record is not one, and nothing of the game was touched.
 * @param {import('./sim.js').Sim} sim @param {any} data
 */
export function loadSave(sim, data) {
  const s = readSave(data);
  if (!s) return false;
  const L = sim.loot, P = sim.pet;
  sim.hero.lvl = s.lvl;
  sim.hero.xp = s.xp;
  L.cards = s.cards;
  L.worn = s.worn;
  L.pity = s.pity;
  L.sum();
  sim.hero.hp = L.hpMax;
  sim.hero.mp = L.mpMax;
  setClass(sim, s.cls);
  sim.quests.i = s.quest.i;
  sim.quests.got = s.quest.got;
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
