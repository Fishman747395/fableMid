// The archer: her arrows and her spells (the numbers: config/classes.js ARCHER).
// An arrow is a point that flies straight along her aim, over the floor: up a hill and down it, as she would walk
// (her aim is the camera's yaw alone, so the land's rise is taken for her; a rise too steep for one step of its
// flight, a ledge or a cliff's foot, stops it, and so does a wall). It hits the first creature by its way; the
// piercing one hits everybody by it. Every blow goes through the monsters' `damage`, as the blade's do: the cards,
// the pet's learning, a leader's guard and the page's sparks follow by themselves.
// What lies or falls (the traps, the rains) and what flies (the arrows) is the state the page draws. What she does
// with her bow is told too (`loose`, `aim`, `rain`, `trapSet`, `leap`): the page has no words for these, it makes
// their sounds and their flashes by them.
import { HERO, DUMMY } from './config/core.js';
import { MON } from './config/bestiary.js';
import { ARCHER, SPEC_SPELLS } from './config/classes.js';
import { floorAt } from './map.js';
import { turnTo } from './hero.js';
import { healHero } from './life.js';
import { specK, specSpell, stepSpec, SPEC_START, SPEC_STEP } from './spec.js';

/**
 * @typedef {Object} Arrow
 * @property {number} x
 * @property {number} y  the floor it flies over
 * @property {number} z
 * @property {number} dx  its way, a unit
 * @property {number} dz
 * @property {number} v  m/s
 * @property {number} left  m it still flies
 * @property {number} flown  m it has flown
 * @property {number} dmg  its blow, before the eagle's eye
 * @property {boolean} crit
 * @property {'arrow' | 'aimed' | 'pierce' | 'heart'} kind  the plain one of her bow, the aimed one, the piercing one, the sniper's to the heart (spec.js)
 * @property {'fire' | 'ice' | 'venom'} el  its element (her quiver's when it left)
 * @property {number[]} hit  the creatures a piercing one has gone through
 *
 * @typedef {{x:number, y:number, z:number, t:number, dmg:number, crit:boolean}} Trap  t: s it has lain
 * @typedef {{x:number, y:number, z:number, t:number, n:number, dmg:number, crit:boolean}} Rain  t: s since it was called; n: volleys fallen
 */

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
// how far along the stretch from (x0, z0), `len` m along the unit (dx, dz), the point p is nearest, and how near
function along(p, x0, z0, dx, dz, len) {
  const t = Math.min(len, Math.max(0, (p.x - x0) * dx + (p.z - z0) * dz));
  return { t, d: Math.hypot(p.x - (x0 + dx * t), p.z - (z0 + dz * t)) };
}

export class Archer {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** @type {Arrow[]} */
    this.arrows = [];
    /** @type {Trap[]} */
    this.traps = [];
    /** @type {Rain[]} */
    this.rains = [];
  }

  // one blow of hers for a spell: her blade's, times the spell's own (and what makes her spells harder)
  blow(k) {
    const blow = this.sim.loot.blow();
    return { dmg: blow.dmg * k * (1 + this.sim.loot.bonus.spK), crit: blow.crit };
  }

  /**
   * An arrow leaves her bow the way she looks. A wall in its way is as far as it flies. (The sniper's arrows fly
   * further and strike harder: config/classes.js SPECS.)
   * @param {'arrow' | 'aimed' | 'pierce' | 'heart'} kind
   */
  loose(kind) {
    const sim = this.sim, h = sim.hero, S = kind === 'arrow' ? ARCHER.shot : ARCHER[kind] || SPEC_SPELLS[kind];
    const dx = Math.sin(h.yaw), dz = Math.cos(h.yaw), plain = sim.loot.blow(), far = S.far * (1 + specK(h, 'far'));
    const { dmg, crit } = kind === 'arrow' ? { dmg: plain.dmg * S.dmg, crit: plain.crit } : this.blow(S.dmg);
    const left = Math.min(far, sim.world.col.ray(h.x, h.z, dx, dz, far, true, h.y + 1));
    this.arrows.push({ x: h.x, y: h.y, z: h.z, dx, dz, v: S.speed, left, flown: 0, dmg: dmg * (1 + specK(h, 'dmg')), crit, kind, el: ARCHER.quiver.kinds[h.quiver], hit: [] });
    sim.tell('loose', { arrow: kind });
  }

  /** The rain of arrows is called down on the creature nearest to her within her aim; nobody there: before her. */
  rain(aim) {
    const sim = this.sim, h = sim.hero, S = ARCHER.rain, W = sim.world;
    let at = null, best = S.far;
    for (const m of sim.monsters.near) {
      const d = flat(m, h);
      if (m.dead || m.gone || d >= best || Math.abs(m.y - h.y) > MON.level * 2 * m.k) continue;
      if (Math.abs(turnTo(aim, Math.atan2(m.x - h.x, m.z - h.z))) <= S.arc) (best = d), (at = m);
    }
    const dx = Math.sin(aim), dz = Math.cos(aim), far = Math.min(S.ahead, W.col.ray(h.x, h.z, dx, dz, S.ahead, true, h.y + 1));
    const x = at ? at.x : h.x + dx * far, z = at ? at.z : h.z + dz * far;
    this.rains.push({ x, y: at ? at.y : floorAt(W, x, z, h.y), z, t: 0, n: 0, ...this.blow(S.dmg) });
    sim.tell('rain');
  }

  /** A trap is laid at her feet; one more than there may be: the oldest is gone. */
  lay() {
    const h = this.sim.hero;
    this.traps.push({ x: h.x, y: floorAt(this.sim.world, h.x, h.z, h.y), z: h.z, t: 0, ...this.blow(ARCHER.trap.dmg) });
    if (this.traps.length > ARCHER.trap.most) this.traps.shift();
    this.sim.tell('trapSet');
  }

  // an arrow has met a creature: its blow, the harder the further it flew (the eagle's eye: the sniper's sees more),
  // and its element; the shot to the heart stuns it
  strike(a, m, flown) {
    const sim = this.sim, E = ARCHER.eye, Q = ARCHER.quiver, eye = E.k + specK(sim.hero, 'eye');
    const took = sim.monsters.damage(m, a.dmg * (1 + eye * clamp01((flown - E.from) / (E.full - E.from))), 'hero', a.crit, a.kind);
    if (a.kind === 'arrow') healHero(sim, took * sim.loot.bonus.ls); // (her bow has her blade's thirst)
    if (a.kind === 'heart') sim.monsters.afflict(m, 'stun', SPEC_SPELLS.heart.hold); // (a leader takes the blow and stands)
    if (a.el === 'fire') sim.monsters.afflict(m, 'burn', Q.fire.secs, a.dmg * Q.fire.k, 'hero');
    else if (a.el === 'ice') sim.monsters.afflict(m, 'slow', Q.ice.secs);
    else sim.monsters.afflict(m, 'soft', Q.venom.secs);
  }

  // one arrow's step: it flies on, and what stood by the stretch it flew takes it. False: it is gone
  fly(a, dt) {
    const sim = this.sim, A = ARCHER.arrow, go = Math.min(a.left, a.v * dt), x0 = a.x, z0 = a.z, wide = a.kind === 'pierce' ? ARCHER.pierce.wide : A.r;
    a.x += a.dx * go;
    a.z += a.dz * go;
    a.left -= go;
    // (the floor it flies over now; land that has risen too much in one step is a wall to it: it sticks there)
    const floor = floorAt(sim.world, a.x, a.z, a.y + A.rise - HERO.step), stuck = floor > a.y + A.rise;
    /** @type {{t:number, m?:import('./monsters.js').Mon, d?:import('./sim.js').Dummy}[]} */
    const met = [];
    for (const m of sim.monsters.near) {
      if (m.dead || m.gone || a.hit.includes(m.id) || Math.abs(m.y - a.y) > MON.level * 2 * m.k) continue;
      const p = along(m, x0, z0, a.dx, a.dz, go);
      if (p.d <= m.r + wide) met.push({ t: p.t, m });
    }
    for (const d of sim.dummies) {
      const p = along(d, x0, z0, a.dx, a.dz, go);
      if (!d.down && Math.abs(d.y - a.y) < MON.level && p.d <= DUMMY.r + wide) met.push({ t: p.t, d });
    }
    met.sort((p, q) => p.t - q.t);
    for (const { t, m, d } of met) {
      if (m) (a.hit.push(m.id), this.strike(a, m, a.flown + t));
      else if (d && (d.hp -= a.dmg) <= 0) sim.fell(d, Math.atan2(a.dx, a.dz));
      if (d) d.hit = DUMMY.flash;
      if (a.kind !== 'pierce') return false; // (it stops in the first it meets)
    }
    a.flown += go;
    if (!stuck) a.y = floor;
    return !stuck && a.left > 0;
  }

  /** One step: the arrows fly, the rains fall, the traps wait for a creature. */
  step(dt) {
    const sim = this.sim, R = ARCHER.rain, T = ARCHER.trap, near = sim.monsters.near;
    const level = (m, y, k) => Math.abs(m.y - y) < MON.level * k * m.k;
    stepSpec(sim, dt); // (her way's: the call of the pack runs out)
    this.arrows = this.arrows.filter(a => this.fly(a, dt));
    this.rains = this.rains.filter(r => {
      r.t += dt;
      for (; r.n < R.hits && (r.n + 1) * R.every <= r.t; r.n++)
        for (const m of near) if (!m.dead && !m.gone && flat(m, r) < R.r + m.r && level(m, r.y, 2)) sim.monsters.damage(m, r.dmg, 'hero', r.crit, 'rain');
      return r.n < R.hits;
    });
    this.traps = this.traps.filter(t => {
      if ((t.t += dt) > T.life) return false;
      const m = t.t >= T.arm && near.find(o => !o.dead && !o.gone && flat(o, t) < T.r + o.r && level(o, t.y, 1));
      if (!m) return true;
      sim.monsters.damage(m, t.dmg, 'hero', t.crit, 'trap');
      sim.monsters.afflict(m, 'stun', T.hold); // (a leader takes the blow and stands)
      return false;
    });
  }
}

// what begins when a spell of hers is cast
const START = {
  aimed(sim, h, aim) {
    h.yaw = aim;
    h.swing = -1;
    h.spell = { kind: 'aimed', t: 0, n: 0, hit: [] };
    sim.tell('aim');
  },
  rain(sim, h, aim) {
    h.yaw = aim;
    h.swing = -1;
    sim.archer.rain(aim);
  },
  pierce(sim, h, aim) {
    h.yaw = aim;
    h.swing = -1;
    sim.archer.loose('pierce');
  },
  trap: sim => sim.archer.lay(),
  // away from her aim, unhurt; those who stood by her are slow
  leap(sim, h, aim) {
    const S = ARCHER.leap;
    for (const m of sim.monsters.near) if (flat(m, h) < S.r + m.r && Math.abs(m.y - h.y) < MON.level * 2 * m.k) sim.monsters.afflict(m, 'slow', S.slow);
    h.yaw = aim;
    h.swing = -1;
    h.rush = { vx: (-Math.sin(aim) * S.far) / S.time, vz: (-Math.cos(aim) * S.far) / S.time, left: S.time };
    h.dodge = S.time + 0.1;
    sim.tell('leap');
  },
  quiver(sim, h) {
    h.quiver = (h.quiver + 1) % ARCHER.quiver.kinds.length;
    sim.tell('quiver', { el: ARCHER.quiver.kinds[h.quiver] });
  },
};

/**
 * A spell of the archer's begins, if it is ready and she has the mana.
 * @param {import('./sim.js').Sim} sim @param {string} kind @param {number} aim  the yaw the camera looks along
 */
export function castArcher(sim, kind, aim) {
  const h = sim.hero, way = SPEC_START[kind], S = way ? SPEC_SPELLS[kind] : ARCHER[kind];
  if (!(START[kind] || way) || h.cds[kind] > 0) return;
  if (way && specSpell(h) !== kind) return; // (a way's spell is hers only on that way: spec.js)
  if (h.mp < (S.mp || 0)) return void sim.tell('noMana');
  if (way && way.can && !way.can(sim)) return;
  h.mp -= S.mp || 0;
  h.cds[kind] = S.cd;
  (way ? way.start : START[kind])(sim, h, aim);
}

/** The steps of the archer's spells that last (spells.js steps the one she is in). */
export const ARCHER_STEP = {
  ...SPEC_STEP,
  // the aimed shot: she draws, turning with the camera, slow on her feet; then the arrow leaves
  aimed(sim, h, sp, inp) {
    h.yaw = inp.aim;
    h.hold = ARCHER.aimed.move;
    if (sp.t < ARCHER.aimed.time) return;
    h.spell = null;
    h.hold = 1;
    sim.archer.loose('aimed');
  },
};
