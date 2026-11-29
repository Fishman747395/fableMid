// Her dash, her mana and her three spells: the lunge, the storm, the phantom rush. Each is her blade's blow, times
// the spell's own, dealt through the monsters' `damage` (so the cards, the pet's learning, a leader's guard and the
// page's sparks all follow as for a plain cut). Called once a step before she moves: a dash and the lunge carry her
// (hero.js `rush`), and while one does nothing hurts her (`dodge`).
// The dash and the mana are every class's; the three spells are the blade's. The archer's are archer.js, the
// assassin's assassin.js, the healer's healer.js, the warlock's warlock.js and Лерони's kinetic.js: a key of hers begins one there, and the one that lasts is
// stepped from here.
import { HERO, DASH, ROLL, MANA, SPELLS } from './config/core.js';
import { MON } from './config/bestiary.js';
import { floorAt, isFree } from './map.js';
import { castArcher, ARCHER_STEP } from './archer.js';
import { castAssassin } from './assassin.js';
import { castHealer, HEALER_STEP } from './healer.js';
import { castWarlock } from './warlock.js';
import { castKinetic, KINETIC_STEP } from './kinetic.js';
import { spellOpen, spellLevel } from './progress.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// the creatures she can strike within r m of her (of their edge), on her level
const within = (sim, r) => sim.monsters.near.filter(m => !m.dead && !m.gone && flat(m, sim.hero) < r + m.r && Math.abs(m.y - sim.hero.y) < MON.level * 2 * m.k);
// she is not carried, or only by her step into a cut (close-in.js): a dash, a roll, a spell may break it
const unheld = h => !h.rush || !!h.rush.step;
// one blow of a spell on a creature
function strike(sim, m, kind) {
  const blow = sim.loot.blow();
  return sim.monsters.damage(m, blow.dmg * SPELLS[kind].dmg * (1 + sim.loot.bonus.spK), 'hero', blow.crit, kind);
}

// a spell of the blade's begins, if it is ready, she has the mana, and (the phantom rush) there is somebody to rush at
function cast(sim, kind, aim) {
  const h = sim.hero, S = SPELLS[kind];
  if (!S || h.cds[kind] > 0) return;
  if (h.mp < S.mp) return void sim.tell('noMana');
  if (kind === 'phantom' && !within(sim, S.r).length) return void sim.tell('noFoe');
  h.mp -= S.mp;
  h.cds[kind] = S.cd;
  h.swing = -1;
  h.safe = 0; // (her own blow ends the peace she rose with)
  h.spell = { kind, t: 0, n: 0, hit: [] };
  if (kind === 'lunge') {
    h.yaw = aim;
    h.rush = { vx: (Math.sin(aim) * S.far) / S.time, vz: (Math.cos(aim) * S.far) / S.time, left: S.time };
    h.dodge = S.time + 0.1;
  }
  if (kind === 'phantom') h.dodge = S.hits * S.every + 0.3;
}

// what casts a spell, by her class
const CAST = { blade: cast, archer: castArcher, assassin: castAssassin, healer: castHealer, warlock: castWarlock, kinetic: castKinetic };

const STEP = {
  // the lunge: everything by her way is cut once as she flies past
  lunge(sim, h, sp) {
    for (const m of within(sim, SPELLS.lunge.wide)) if (!sp.hit.includes(m.id)) (sp.hit.push(m.id), sp.n++, strike(sim, m, 'lunge'));
    if (!h.rush) h.spell = null;
  },
  // the storm: a blow on everybody round her, again and again
  storm(sim, h, sp) {
    const S = SPELLS.storm;
    for (; sp.n * S.every <= sp.t && sp.n < Math.round(S.time / S.every); sp.n++) for (const m of within(sim, S.r)) strike(sim, m, 'storm');
    if (sp.t >= S.time) h.spell = null;
  },
  // the phantom rush: she is by a creature at once and strikes it; then by the next (not the same twice running, if there is another)
  phantom(sim, h, sp) {
    const S = SPELLS.phantom, W = sim.world;
    if (sp.n * S.every > sp.t) return;
    const all = within(sim, S.r).sort((a, b) => flat(a, h) - flat(b, h)), m = all.find(o => o.id !== sp.hit[0]) || all[0];
    if (!m || sp.n >= S.hits) return void (h.spell = null);
    const d = flat(m, h) || 1, ux = (h.x - m.x) / d, uz = (h.z - m.z) / d, x = m.x + ux * (m.r + 1), z = m.z + uz * (m.r + 1);
    if (isFree(W, x, z, HERO.r, m.y)) Object.assign(h, { x, z, y: floorAt(W, x, z, m.y), vx: 0, vz: 0, vy: 0, air: false });
    h.yaw = Math.atan2(m.x - h.x, m.z - h.z);
    sp.hit[0] = m.id;
    sp.n++;
    strike(sim, m, 'phantom');
  },
};

/**
 * One step of her dash and her spells, before she moves.
 * @param {import('./sim.js').Sim} sim @param {import('./sim.js').Input} inp
 */
export function stepSpells(sim, inp, dt) {
  const h = sim.hero;
  const B = sim.loot.bonus; // (her level and her pet give her more mana; her pet more of it a second)
  h.hold = 1; // (a spell that holds her says so anew every step)
  h.mp = Math.min(sim.loot.mpMax, h.mp + (MANA.regen + B.mpRegen) * dt);
  h.dashCd = Math.max(0, h.dashCd - dt);
  h.rollCd = Math.max(0, h.rollCd - dt);
  h.dodge = Math.max(0, h.dodge - dt);
  for (const k in h.cds) h.cds[k] = Math.max(0, h.cds[k] - dt);
  if (h.dead || h.inCar) return void (h.spell = h.rush = null);
  // the dash: the way she goes, or the way she looks if she stands
  if (inp.dash && h.dashCd === 0 && !h.spell && unheld(h)) {
    const len = Math.hypot(inp.mx, inp.mz), dx = len ? inp.mx / len : Math.sin(h.yaw), dz = len ? inp.mz / len : Math.cos(h.yaw);
    h.rush = { vx: dx * DASH.speed, vz: dz * DASH.speed, left: DASH.time };
    h.dashCd = DASH.cd;
    h.dodge = DASH.safe;
    h.swing = -1;
  }
  // the roll: to her left or her right, across where the camera looks (her left of an aim: +x of it, as the keys' A)
  if (inp.roll && h.rollCd === 0 && !h.spell && unheld(h)) {
    const side = Math.sign(inp.roll), v = (side * ROLL.far) / ROLL.time;
    h.rush = { vx: Math.cos(inp.aim) * v, vz: -Math.sin(inp.aim) * v, left: ROLL.time, roll: side };
    h.rollCd = ROLL.cd;
    h.dodge = ROLL.safe;
    h.swing = -1;
    sim.tell('roll', { side });
  }
  if (inp.spell && !h.spell && unheld(h)) {
    // (a spell of hers her level has not opened yet: she is told from which level it is hers; progress.js)
    if (spellOpen(sim, inp.spell)) CAST[h.cls](sim, inp.spell, inp.aim, inp.tilt || 0);
    else if (spellLevel(h, inp.spell) < Infinity) sim.tell('spellLocked', { spell: inp.spell, lvl: spellLevel(h, inp.spell) });
  }
  if (h.spell) (h.spell.t += dt), (STEP[h.spell.kind] || ARCHER_STEP[h.spell.kind] || HEALER_STEP[h.spell.kind] || KINETIC_STEP[h.spell.kind])(sim, h, h.spell, inp);
}
