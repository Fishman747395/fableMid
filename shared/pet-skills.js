// What a pet does with its skills (config/pets.js KITS has what they are, kind by kind). Plain functions of the
// Sim and the pet's body, called by shared/pet.js: the pet uses its skills by itself, of those it could use now
// the one that has waited the longest (so that none is starved by the others), no two of them nearer than PETS.gap s
// to each other; its plain blows fall in between.
import { PET, MON } from './config/bestiary.js';
import { KITS, PETS } from './config/pets.js';
import { healHero } from './life.js';
import { rallyK } from './spec.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const mend = (p, hp) => (p.hp = Math.min(p.max, p.hp + hp));
const add = (sum, o, k = 1) => {
  for (const key in o) sum[key] = (sum[key] || 0) + o[key] * k;
  return sum;
};

/** The skills a pet has at its level, in the order they opened. */
export const skillsOf = p => KITS[p.kind].skills.filter(s => p.lvl >= s.lvl);
/** Its bond: what it gives her from the first level, grown with its own. */
export const bondOf = p => add({}, KITS[p.kind].bond, 1 + ((PETS.bondTop - 1) * (p.lvl - 1)) / (PET.maxLvl - 1));

/** All a pet gives her while it is on its feet: its bond, its belt's gift, its auras (as a thing she wears gives: loot.js Bonus). */
export function giftsOf(p) {
  const G = bondOf(p);
  if (p.lvl >= PETS.belt) add(G, KITS[p.kind].belt);
  for (const s of skillsOf(p)) if (s.gifts) add(G, s.gifts);
  return G;
}

/**
 * What its passive skills give the pet itself, summed (config/pets.js «passive»).
 * @returns {{dmK:number, hpK:number, armor:number, bat:number, twice:number, stun:number, crit:number, burn:number, dodge:number, guard:number, hide:boolean}}
 */
export function ownOf(p) {
  const O = { dmK: 0, hpK: 0, armor: 0, bat: 1, twice: 0, stun: 0, crit: 0, burn: 0, dodge: 0, guard: 1, hide: false };
  for (const s of skillsOf(p)) {
    for (const k in s.own || {}) {
      if (k === 'hide') O.hide = true;
      else if (k === 'bat' || k === 'guard') O[k] *= s.own[k];
      else O[k] += s.own[k];
    }
  }
  return O;
}

/** The first skill of a type the pet has that is ready: its number in the kit, or -1. */
export function readyOf(p, type) {
  const all = KITS[p.kind].skills;
  for (let i = 0; i < all.length; i++) if (all[i].type === type && p.lvl >= all[i].lvl && !(p.cds[i] > 0)) return i;
  return -1;
}

// what a skill lays on a creature it has struck (dmg: the blow a burn is a share of)
function lay(sim, m, s, dmg) {
  if (m.dead) return;
  if (s.fx && sim.pet.luck() < s.fx[1]) sim.monsters.afflict(m, s.fx[0], s.fx[2]);
  if (s.burn) sim.monsters.afflict(m, 'burn', s.burn[1], dmg * s.burn[0]);
}

// a creature left with a breath of health falls to a pet that has the skill for it (no leader)
function finish(sim, p, m) {
  const i = readyOf(p, 'finish');
  if (i >= 0 && !m.dead && !m.boss && m.hp < m.max * KITS[p.kind].skills[i].under) sim.monsters.damage(m, m.max, 'pet');
}

// one creature takes a skill's blows, and what the skill lays; returns what they took
function strike(sim, p, m, s, dmg) {
  let took = 0;
  for (let i = 0; i < (s.n || 1) && !m.dead; i++) took += sim.monsters.damage(m, dmg * (s.crit ? PETS.crit : 1), 'pet', !!s.crit);
  lay(sim, m, s, dmg);
  finish(sim, p, m);
  return took;
}

/** Whom a skill on an area reaches: within r of its middle; one that only lays a thing reaches those in a fight (on: 'her': after her). */
export function reached(sim, p, s, foe) {
  const mid = s.at === 'self' || !foe ? p : foe;
  const hit = sim.monsters.near.filter(m => !m.dead && !m.gone && flat(m, mid) < s.r + m.r && (s.k > 0 || (s.on === 'her' ? m.foe === 'hero' : !!m.foe)));
  return s.most ? hit.sort((a, b) => flat(a, mid) - flat(b, mid)).slice(0, s.most) : hit;
}

/** The pet uses a skill of its kit (its number there) on its foe: the skill waits again, and so do the others a moment. */
export function cast(sim, p, i, foe) {
  const s = KITS[p.kind].skills[i], h = sim.hero, base = p.dmg * (1 + sim.loot.bonus.pet) * rallyK(sim) * (s.k || 0);
  p.cds[i] = s.cd;
  p.gap = PETS.gap;
  p.fx = { kind: s.type, r: s.r || 2, tick: sim.tick }; // (for the page: a ring where it was cast)
  let took = 0;
  if (s.type === 'hit') {
    took = strike(sim, p, foe, s, base);
    if (s.need) foe.ail[s.need] = 0; // (the mark is set off)
  } else if (s.type === 'area') {
    for (const m of reached(sim, p, s, foe)) s.k > 0 ? (took += strike(sim, p, m, s, base)) : lay(sim, m, s, 0);
    if (s.heal) healHero(sim, sim.loot.hpMax * s.heal), mend(p, p.max * s.heal);
  } else if (s.type === 'heal') {
    const max = sim.loot.hpMax;
    healHero(sim, max * s.share);
    if (s.slow) (h.mend = (max * s.slow) / s.over), (h.mendT = s.over);
    if (s.both) mend(p, p.max * s.share);
  }
  if (s.leech) mend(p, took * s.leech);
  if (s.mana) h.mp = Math.min(sim.loot.mpMax, h.mp + s.mana);
  if (s.cost) p.hp = Math.max(1, p.hp - p.max * s.cost);
}

/** A plain blow of the pet on its foe, with what its passive skills give its blows; after a leap, the leap's. Returns what it took. */
export function plain(sim, p, foe) {
  const O = p.own, M = sim.monsters, luck = chance => chance > 0 && sim.pet.luck() < chance, crit = luck(O.crit);
  const dmg = p.dmg * (1 + sim.loot.bonus.pet) * rallyK(sim) * p.strong * (crit ? PETS.crit : 1);
  p.strong = 1;
  let took = M.damage(foe, dmg, 'pet', crit);
  if (luck(O.twice)) took += M.damage(foe, dmg, 'pet', crit);
  if (luck(O.stun)) M.afflict(foe, 'stun', PETS.stun);
  if (O.burn > 0) M.afflict(foe, 'burn', PETS.burn, dmg * O.burn);
  if (p.leapt >= 0) lay(sim, foe, KITS[p.kind].skills[p.leapt], dmg), (p.leapt = -1);
  finish(sim, p, foe);
  return took;
}

// Of the skills of its kit that are open and ready and that `fits` says could be used now: the one that has waited the
// longest (p.cds runs on under 0: how long it has been ready; one never used has waited for ever; of two such, the higher). -1: none.
function longest(p, fits) {
  const all = KITS[p.kind].skills, waited = i => p.cds[i] ?? -Infinity;
  let best = -1;
  for (let i = all.length - 1; i >= 0; i--) if (p.lvl >= all[i].lvl && !(p.cds[i] > 0) && fits(all[i]) && (best < 0 || waited(i) < waited(best))) best = i;
  return best;
}

/** The skill for the blow that lands now on its foe, or -1 (a plain blow). */
export function attackOf(p, foe) {
  if (p.gap > 0 || p.leapt >= 0) return -1; // (the blow after a leap is the leap's own)
  return longest(p, s => (s.type === 'hit' && (!s.need || foe.ail[s.need] > 0)) || (s.type === 'area' && s.k > 0));
}

/**
 * What the pet does besides its blows, once the moment between two skills is over: it heals, it lays a thing on
 * those about it, it casts from afar, it leaps at a foe out of its reach. One thing a step.
 * @param foe  its foe, or null  @param d  m to it  @param reach  of its plain blow, m  @param clear  no wall between them
 */
export function tick(sim, p, foe, d, reach, clear) {
  if (p.gap > 0) return;
  const h = sim.hero, afar = !!foe && d > reach + MON.reach && d < PETS.far && clear;
  const i = longest(p, s => {
    if (s.type === 'heal') return (!h.dead && h.hp < sim.loot.hpMax * s.under) || (!!s.both && p.hp < p.max * s.under);
    if (!foe) return false;
    if (s.type === 'area' && s.k === 0) return reached(sim, p, s, foe).length > 0;
    if (s.type === 'leap') return !p.dash && d < s.r && d > reach + 1;
    return !!s.far && afar && (s.type === 'hit' || s.type === 'area');
  });
  if (i < 0) return;
  const s = KITS[p.kind].skills[i];
  if (s.type !== 'leap') return void cast(sim, p, i, foe);
  p.cds[i] = s.cd;
  Object.assign(p, { dash: true, strong: s.k, leapt: i });
}
