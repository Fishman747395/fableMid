// Лерони: a blade of light and the mind's push (the numbers: config/classes.js KINETIC). Her blow on the left button
// is the blade's chain (hero.js stepSwing, monsters.js cut): only its picture is her own (client/kinetic-fx.js).
// Her spells: the surge, a flight at the creature in her aim that ends in a blow, and the push, a blow of the mind
// that flings what stands before her away. Every blow goes through the monsters' `damage`, as the blade's do: the
// cards, the pet's learning, a leader's guard, the throw (knock.js) and the page's sparks follow by themselves.
// What she does is told (`surge`, `push`): the page makes its streaks, its wave and its sounds by them.
import { TICK, HERO, SLASH } from './config/core.js';
import { MON } from './config/bestiary.js';
import { KINETIC } from './config/classes.js';
import { turnTo } from './hero.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const alive = m => !m.dead && !m.gone;
// is a creature where she can reach it, by height?
const level = (m, h) => Math.abs(m.y - h.y) < MON.level * 2 * m.k;
// how far off her way of looking (`aim`) a creature is, rad
const off = (h, m, aim) => Math.abs(turnTo(aim, Math.atan2(m.x - h.x, m.z - h.z)));

/**
 * The creatures within `far` m (of their edge) and ±`arc` rad of her aim, on her level, with no wall between: the
 * nearest first. @param {import('./sim.js').Sim} sim
 */
export function inAim(sim, aim, far, arc) {
  const h = sim.hero, W = sim.world, out = [];
  for (const m of sim.monsters.near) {
    const d = flat(m, h);
    if (!alive(m) || d - m.r > far || !level(m, h) || off(h, m, aim) > arc) continue;
    if (d > m.r && W.col.ray(h.x, h.z, (m.x - h.x) / d, (m.z - h.z) / d, d - m.r, true, h.y + 1) < d - m.r) continue; // (a wall between)
    out.push(m);
  }
  return out.sort((a, b) => flat(a, h) - flat(b, h));
}

// one blow of a spell of hers: her blade's blow, times `k`
function strike(sim, m, k, kind) {
  const blow = sim.loot.blow();
  return sim.monsters.damage(m, blow.dmg * k * (1 + sim.loot.bonus.spK), 'hero', blow.crit, kind);
}

// What begins when a spell of hers is cast. False: it cannot be cast now (why is told), and nothing is paid.
const START = {
  // the surge: she flies at the creature in her aim, to `stop` m short of its edge; the blow is struck as she gets there
  surge(sim, h, aim) {
    const S = KINETIC.surge, m = inAim(sim, aim, S.far, S.arc)[0];
    if (!m) return sim.tell('noAim'), false;
    const d = flat(m, h), ux = d > 1e-6 ? (m.x - h.x) / d : Math.sin(aim), uz = d > 1e-6 ? (m.z - h.z) / d : Math.cos(aim);
    // (a rush moves her in the steps before the one its time runs out in: `n` whole steps, at the speed that makes
    // them `go` m, so that she stops where she should, not a step short)
    const go = Math.max(0, d - m.r - HERO.r - S.stop), n = Math.ceil(go / (S.speed * TICK)), v = n ? go / (n * TICK) : 0;
    h.yaw = Math.atan2(ux, uz);
    h.swing = -1;
    if (n) h.rush = { vx: ux * v, vz: uz * v, left: (n + 0.5) * TICK };
    h.dodge = Math.max(h.dodge, (n + 1) * TICK + S.safe);
    h.spell = { kind: 'surge', t: 0, n: 0, hit: [m.id] };
    sim.tell('surge', { x0: h.x, y0: h.y, z0: h.z, x: h.x + ux * go, y: h.y, z: h.z + uz * go });
  },
  // the push: everything before her takes a blow and is flung away (KNOCK.fling)
  push(sim, h, aim) {
    const S = KINETIC.push, all = inAim(sim, aim, S.far, S.arc);
    h.yaw = aim;
    h.swing = -1;
    sim.tell('push', { x: h.x, y: h.y, z: h.z, yaw: aim, count: all.length });
    for (const m of all) strike(sim, m, S.dmg, 'push');
  },
};

/** Her spells that last: stepped by spells.js stepSpells while she is in one. */
export const KINETIC_STEP = {
  // the surge: her flight is over (she is there, or a wall stopped her): the creature, if it is in her blade's reach, takes the blow
  surge(sim, h, sp) {
    if (h.rush) return;
    h.spell = null;
    const m = sim.monsters.near.find(o => o.id === sp.hit[0]);
    if (!m || !alive(m) || flat(m, h) - m.r > SLASH.range || !level(m, h)) return;
    h.yaw = Math.atan2(m.x - h.x, m.z - h.z);
    sp.n = 1;
    strike(sim, m, KINETIC.surge.dmg, 'surge');
  },
};

/**
 * A spell of hers begins, if it is ready, she has the mana and there is whom to cast it on.
 * @param {import('./sim.js').Sim} sim @param {string} kind @param {number} aim  the yaw the camera looks along
 */
export function castKinetic(sim, kind, aim) {
  const h = sim.hero, S = KINETIC[kind];
  if (!START[kind] || h.cds[kind] > 0) return;
  if (h.mp < S.mp) return void sim.tell('noMana');
  if (START[kind](sim, h, aim) === false) return;
  h.mp -= S.mp;
  h.cds[kind] = S.cd;
}
