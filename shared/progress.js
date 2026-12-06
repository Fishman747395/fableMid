// Her progress: her level from 1 to 100 and the experience (XP) towards the next, her rank by her level, what a kill
// gives and a fall costs, the spells and the tiers of creatures her level opens. The numbers: config/progress.js.
// Her level and XP are on her (`hero.lvl`, `hero.xp`): the page keeps them between visits (save.js), online the server
// does (server/players.js) and sends them with the rest of her (a page cannot raise her level: it only sends keys).
// What a level gives her (health, blow, mana) is always counted (loot.js); the rest of these rules hold in a game
// whose `levels` is on (the page's game alone, and every game online: rivals.js arena). A bare Sim, as the older tests
// make it, has every spell and every tier and earns nothing: what they test stays as it was.
// No luck here, no clock: plain numbers of the Sim.
import { MAX_LEVEL, NEED, KILL, DEATH, GROW, RANKS, BANDS, MON_GROW } from './config/progress.js';
import { CLASSES, SPELL_AT, SPECS, SPEC_AT } from './config/classes.js';
import { specSpell } from './spec.js';
import { GRADES } from './config/dungeon.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const TIER_KEYS = /** @type {('D'|'C'|'B'|'A'|'S')[]} */ (Object.keys(BANDS));

// The experience of each level, worked out once by plain multiplication (the same numbers on every machine: a page
// and the server must agree on when she rises)
const NEEDS = [0];
const huntK = lvl => 1 + (NEED.hunt.k - 1) * Math.min(1, Math.max(0, (lvl - NEED.hunt.from + 1) / (NEED.hunt.full - NEED.hunt.from + 1)));
for (let lvl = 1, g = 1; lvl <= MAX_LEVEL; lvl++) (g *= NEED.grow), (NEEDS[lvl] = lvl < MAX_LEVEL ? Math.round(NEED.base * lvl * g * huntK(lvl)) : 0);

/** The experience from this level to the next (0 at the last level). @param {number} lvl */
export const need = lvl => NEEDS[lvl] || 0;

/** Her rank by her level: D, C, B, A or S. @param {number} lvl @returns {keyof typeof RANKS} */
export const rankOf = lvl => /** @type {keyof typeof RANKS} */ (Object.keys(RANKS).filter(r => lvl >= RANKS[r]).pop() || 'D');

/** Is a tier of creatures there for a hero of this level? @param {number} lvl @param {string} tier */
export const opens = (lvl, tier) => (lvl || 1) >= BANDS[tier][0];

/** Is a tier of creatures there for her in this game? (A game without levels: every one.) @param {{levels?:boolean, hero:{lvl:number}}} sim */
export const sees = (sim, tier) => !sim.levels || opens(sim.hero.lvl, tier);

/** The tiers open at a level. @param {number} lvl */
export const tiersAt = lvl => TIER_KEYS.filter(t => opens(lvl, t));

/** Her health, blow or mana, times this at her level. @param {number} lvl @param {'hp' | 'dmg' | 'mp'} k */
export const grow = (lvl, k) => 1 + ((lvl || 1) - 1) * GROW[k];

/** A creature's health and blow at its level, times its kind's. @param {string} tier @param {number} lv */
export const monGrow = (tier, lv) => {
  const at = lv || BANDS[tier][0], over = Math.max(0, at - BANDS[tier][0]);
  return { hp: (1 + over * MON_GROW.hp) * (1 + (at - 1) * MON_GROW.worn), dmg: (1 + over * MON_GROW.dmg) * (1 + Math.max(0, at - MON_GROW.late.from) * MON_GROW.late.dmg) };
};

/** A level in a tier's band, the share `f` of the way up it (0: its first). @param {string} tier @param {number} f */
export const bandLevel = (tier, f) => Math.round(BANDS[tier][0] + (BANDS[tier][1] - BANDS[tier][0]) * clamp(f, 0, 1));

/** A tier's band clamped round a level: an invasion's creature is of her level, as far as its tier allows. */
export const levelIn = (tier, lvl) => clamp(lvl || 1, BANDS[tier][0], BANDS[tier][1]);

/**
 * The experience a kill gives a hero of level `lvl`; a dungeon's creature gives as many times more as it is stronger
 * (config/dungeon.js GRADES); one of a crowd (a villa's grounds: `worth`) its share of that.
 * @param {number} lvl @param {{lv:number, tier:string, grade?:number, worth?:number}} m  the creature
 */
export function killXp(lvl, m) {
  const d = (m.lv || BANDS[m.tier][0]) - lvl;
  const k = d >= 0 ? 1 + Math.min(d, KILL.over) * KILL.up : -d >= KILL.gray ? KILL.least : Math.max(KILL.least, 1 + d * KILL.under);
  return Math.max(1, Math.round((KILL.base + KILL.per * (m.lv || 1)) * KILL.tier[m.tier] * k * GRADES[m.grade || 0].xp * (m.worth || 1)));
}

/** The level a spell of a class is hers from (her blow, her right button and her strongest spell: from the first). */
export function spellAt(cls, kind) {
  const C = CLASSES[cls], i = C.spells.indexOf(kind);
  return i < 0 ? Infinity : kind === C.ult ? 1 : SPELL_AT[i];
}

/** The level a spell of hers is hers from: her class's (spellAt), or her way's (spec.js: from the change of class). */
export const spellLevel = (h, kind) => (kind && kind === specSpell(h) ? SPEC_AT : spellAt(h.cls, kind));

/** May she cast this spell at her level? @param {import('./sim.js').Sim} sim @param {string} kind */
export const spellOpen = (sim, kind) => !sim.levels || sim.hero.lvl >= spellLevel(sim.hero, kind);

// she has risen a level (or several): health and mana whole, and what it opened is told
function rose(sim, from) {
  const h = sim.hero, lvl = h.lvl, C = CLASSES[h.cls];
  if (!h.dead) (h.hp = sim.loot.hpMax), (h.mp = sim.loot.mpMax);
  const rank = rankOf(lvl) !== rankOf(from) ? rankOf(lvl) : '';
  const tier = TIER_KEYS.find(t => opens(lvl, t) && !opens(from, t)) || '';
  const spells = C.spells.filter(k => spellAt(h.cls, k) > from && spellAt(h.cls, k) <= lvl);
  sim.tell('lvlUp', { lvl, rank, tier, spells });
  if (from < SPEC_AT && lvl >= SPEC_AT && Object.hasOwn(SPECS, h.cls) && !h.spec) sim.tell('specReady', { cls: h.cls }); // (the elder will offer her the ways: spec.js)
}

/**
 * Experience to her: she rises as many levels as it makes (at the last level it is no more counted). Returns what
 * she got. @param {import('./sim.js').Sim} sim @param {number} xp
 */
export function gainXp(sim, xp) {
  const h = sim.hero;
  if (!(xp > 0) || h.lvl >= MAX_LEVEL) return 0;
  h.xp += xp;
  sim.tell('xp', { xp });
  while (h.lvl < MAX_LEVEL && h.xp >= need(h.lvl)) {
    h.xp -= need(h.lvl);
    h.lvl++;
    rose(sim, h.lvl - 1);
  }
  if (h.lvl >= MAX_LEVEL) h.xp = 0;
  return xp;
}

/** A creature fell to her or to her pet: its experience is hers (in a game with levels). @param {{lv:number, tier:string, kind:string}} m */
export function killed(sim, m) {
  if (!sim.levels) return;
  gainXp(sim, killXp(sim.hero.lvl, m));
  sim.quests.felled(m); // (her tasks count it: quests.js)
  sim.noob.felled(m); // (and the trainee island's lessons: noob.js)
}

/** She has fallen: the share DEATH.share of her level's experience is lost, never more than she has in it. */
export function fallCost(sim) {
  const h = sim.hero;
  if (!sim.levels || sim.world.noob) return 0; // (the trainee island: a fall costs nothing, and her level there is her place among its lessons, noob.js)
  const lost = Math.min(h.xp, Math.round(need(h.lvl) * DEATH.share));
  if (lost > 0) (h.xp -= lost), sim.tell('xpLost', { xp: lost });
  return lost;
}

/** Her level is set (the developer's keys; a test): no experience in it, health and mana whole. */
export function setLevel(sim, lvl) {
  const h = sim.hero, was = h.lvl;
  h.lvl = clamp(Math.round(lvl) || 1, 1, MAX_LEVEL);
  h.xp = 0;
  if (!h.dead) (h.hp = sim.loot.hpMax), (h.mp = sim.loot.mpMax);
  sim.tell('lvlSet', { lvl: h.lvl, was });
}

/**
 * Her level and experience as they were kept (by the page or the server): a clean copy if they are what the game could
 * have written, or null. @param {any} o @returns {{lvl:number, xp:number} | null}
 */
export function readProgress(o) {
  if (!o || typeof o !== 'object' || !Number.isInteger(o.lvl) || o.lvl < 1 || o.lvl > MAX_LEVEL) return null;
  if (typeof o.xp !== 'number' || !Number.isFinite(o.xp) || o.xp < 0 || o.xp > Math.max(0, need(o.lvl))) return null;
  return { lvl: o.lvl, xp: o.lvl >= MAX_LEVEL ? 0 : o.xp };
}
