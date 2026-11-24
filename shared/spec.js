// The change of class (as in Rappelz: the jobs change at levels 10, 50, 148; the first change only for now). At level
// SPEC_AT she walks up to the elder (SPEC_BY) and presses F: he offers her class's two ways (the talk and its two
// answers are the page's: client/spec-view.js); the answer is a key of hers (Input `spec`), so online it is the room's
// word as every key is (protocol.js packInput). Once chosen her way stays: kept with her level (save.js; online
// server/players.js), on her as `hero.spec` ('' none).
// A way gives passives (read where they act: pet.js grow and chance, archer.js loose and strike) and one spell, put
// after her class's on the next key (spellsOf), hers from SPEC_AT. The numbers: config/classes.js SPECS, SPEC_SPELLS.
// What happens is told: 'specReady' (progress.js: she has risen to it), 'specOffer' (F by the elder), 'spec' (chosen),
// 'noPet' (the call of the pack with no pet on its feet), 'rally' (the call cast).
import { CLASSES, SPECS, SPEC_AT, SPEC_BY, SPEC_SPELLS } from './config/classes.js';
import { SIDE } from './config/quests.js';
import { HERO } from './config/core.js';
import { npcAt } from './quest-places.js';

/** The numbers of her way, or null (none, or her class has no ways). @param {{cls:string, spec:string}} h */
export const specOf = h => (Object.hasOwn(SPECS, h.cls) && Object.hasOwn(SPECS[h.cls], h.spec) ? SPECS[h.cls][h.spec] : null);
/** A passive of her way (0: she has no such). @param {{cls:string, spec:string}} h @param {string} k */
export const specK = (h, k) => specOf(h)?.[k] || 0;
/** Her way's spell, or ''. @param {{cls:string, spec:string}} h */
export const specSpell = h => specOf(h)?.spell || '';
/** Her spells in the order of their keys: her class's, then her way's. @param {{cls:keyof typeof CLASSES, spec:string}} h */
export const spellsOf = h => (specOf(h) ? [...CLASSES[h.cls].spells, specSpell(h)] : CLASSES[h.cls].spells);
/** May she choose a way now: her class has ways, she has none yet, her level is there. @param {{cls:string, spec:string, lvl:number}} h */
export const mayChoose = h => Object.hasOwn(SPECS, h.cls) && !h.spec && h.lvl >= SPEC_AT;
/** Every way of every class (a record's word is one of these, or ''). */
export const WAYS = new Set(Object.values(SPECS).flatMap(c => Object.keys(c)));
/** A kept word of her way: a clean copy ('' none), or null (no word the game writes). @param {unknown} s */
export const readSpec = s => (s === undefined || s === '' ? '' : typeof s === 'string' && WAYS.has(s) ? s : null);

// is she by the one who gives the ways? (a map without him, an older test's: anywhere)
function byElder(sim) {
  const h = sim.hero, n = npcAt(sim.world, SPEC_BY);
  return !n || (Math.hypot(n.x - h.x, n.z - h.z) <= SIDE.talk && Math.abs(n.y - h.y) < HERO.h);
}

/**
 * F by the elder (quests.js use, before the side tasks): if she may choose, he offers the ways. True: he did (F did
 * that). A task of hers ready to be handed in to him is taken first (side-quests.js).
 * @param {import('./sim.js').Sim} sim @param {import('./side-quests.js').SideQuests} side
 */
export function offerWays(sim, side) {
  const h = sim.hero, n = side.reach().n;
  if (!n || n.key !== SPEC_BY || !mayChoose(h) || side.ready(SPEC_BY).length) return false;
  h.yaw = Math.atan2(n.x - h.x, n.z - h.z); // (she turns to him: the talk begins, client/talk-scene.js)
  h.vx = h.vz = 0;
  sim.tell('specOffer', { by: SPEC_BY, cls: h.cls });
  return true;
}

/**
 * Her answer (her key): she is of this way from now, if she may choose, it is one of her class's, and she stands by the
 * elder. Her way's spell is ready; her pet grows by it at once. @param {import('./sim.js').Sim} sim @param {string} way
 */
export function chooseWay(sim, way) {
  const h = sim.hero;
  if (!mayChoose(h) || !Object.hasOwn(SPECS[h.cls], way) || h.dead || h.inCar || !byElder(sim)) return false;
  h.spec = way;
  h.cds[specSpell(h)] = 0;
  if (sim.pet.it) sim.pet.grow(sim.pet.it);
  sim.tell('spec', { spec: way, spell: specSpell(h) });
  return true;
}

/** Her pet's blow now, × this (the call of the pack while it lasts). @param {import('./sim.js').Sim} sim */
export const rallyK = sim => (sim.hero.rally > 0 ? 1 + SPEC_SPELLS.pack.dmg : 1);

/** One step of her way: the call of the pack runs out. @param {import('./sim.js').Sim} sim */
export function stepSpec(sim, dt) {
  const h = sim.hero;
  if (h.rally > 0) h.rally = Math.max(0, h.rally - dt);
}

/** The spells of the ways as the archer's begin (archer.js castArcher): `can` (none: always), then `start`. */
export const SPEC_START = {
  pack: {
    can(sim) {
      const p = sim.pet.it;
      return p && !p.down ? true : (sim.tell('noPet'), false);
    },
    start(sim, h) {
      const p = sim.pet.it, S = SPEC_SPELLS.pack;
      p.hp = Math.min(p.max, p.hp + p.max * S.heal);
      h.rally = S.secs;
      sim.tell('rally', { secs: S.secs });
    },
  },
  heart: {
    can: null,
    start(sim, h, aim) {
      h.yaw = aim;
      h.swing = -1;
      h.spell = { kind: 'heart', t: 0, n: 0, hit: [] };
      sim.tell('aim');
    },
  },
};

/** The steps of the ways' spells that last (spells.js steps the one she is in). */
export const SPEC_STEP = {
  // the shot to the heart: she draws, turning with the camera, slow on her feet; then the arrow leaves
  heart(sim, h, sp, inp) {
    const S = SPEC_SPELLS.heart;
    h.yaw = inp.aim;
    h.tilt = inp.tilt || 0;
    h.hold = S.move;
    if (sp.t < S.time) return;
    h.spell = null;
    h.hold = 1;
    sim.archer.loose('heart');
  },
};

/** Is this spell a way's (cast only by her who walks it)? @param {string} kind */
export const isWaySpell = kind => Object.hasOwn(SPEC_SPELLS, kind);
export { SPEC_AT };
