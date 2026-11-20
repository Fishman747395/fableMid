// The healer: her bolt of light, and her seven spells of healing and keeping (the numbers: config/classes.js HEALER).
// She hurts with one thing: the bolt on the left button, which flies at the creature in her aim and turns as it
// moves, so it does not miss; its blow goes through the monsters' `damage`, as the blade's do (the cards, the pet's
// learning, a leader's guard and the page's sparks follow by themselves). The rest is for her friends.
// A friend is named by a word that goes into JSON as it is (`Who`): 'hero' is herself, 'pet' her pet. Alone these
// are all she has; with online an ally is one more word, and only `body`, `full` and `friends` learn of it: every
// heal and every shield is given «to whom» by that word.
// What she laid (the renewals, the shields, the sanctuary) and what flies (the bolts) is the state the page draws;
// what she does is told (`bolt`, `heal`, `grace`, `renew`, `ward`, `wardEnd`, `purge`, `raised`, `haven`, `kept`),
// and the page makes its sounds, its flashes and, for some, its words by them.
import { HERO, DUMMY } from './config/core.js';
import { MON, SPECIES } from './config/bestiary.js';
import { HEALER } from './config/classes.js';
import { floorAt } from './map.js';
import { turnTo } from './hero.js';
import { healHero } from './life.js';
import { stopFeat } from './feats.js';

/**
 * @typedef {'hero' | 'pet'} Who  a friend of hers
 * @typedef {Object} Bolt
 * @property {number} x
 * @property {number} y  the floor it flies over
 * @property {number} z
 * @property {number} dx  its way, a unit
 * @property {number} dz
 * @property {number} to  the number of the creature it flies at (0: nobody, it flies straight)
 * @property {number} left  m it still flies
 * @property {number} flown  m it has flown
 * @property {number} dmg
 * @property {boolean} crit
 *
 * @typedef {{who:Who, left:number}} Renew  a renewal: on whom, s left
 * @typedef {{who:Who, hp:number, max:number, left:number}} Ward  a shield: on whom, what it still takes and took at first, s left
 * @typedef {{x:number, y:number, z:number, t:number, kept:Who[]}} Haven  the sanctuary: where, s it has lain, whom it has kept from falling
 */

/** @type {Who[]} */
const WHO = ['hero', 'pet'];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const alive = m => !m.dead && !m.gone;
// is a creature where her light can reach it, by height?
const level = (m, h) => Math.abs(m.y - h.y) < MON.level * 2 * m.k;
// how far along the stretch from (x0, z0), `len` m along the unit (dx, dz), the point p is nearest, and how near
function along(p, x0, z0, dx, dz, len) {
  const t = Math.min(len, Math.max(0, (p.x - x0) * dx + (p.z - z0) * dz));
  return { t, d: Math.hypot(p.x - (x0 + dx * t), p.z - (z0 + dz * t)) };
}

export class Healer {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** @type {Bolt[]} */
    this.bolts = [];
    /** @type {Renew[]} */
    this.renews = [];
    /** @type {Ward[]} */
    this.wards = [];
    /** @type {Haven | null} */
    this.haven = null;
  }

  /** A friend's body, if it can be healed now (she is not fallen; her pet is on its feet and not in the car); or null. */
  body(who) {
    const h = this.sim.hero, p = this.sim.pet.it;
    if (who === 'hero') return h.dead ? null : h;
    return p && !p.down && !p.riding ? p : null;
  }

  /** A friend's whole health. @param {Who} who */
  full(who) {
    return who === 'hero' ? this.sim.loot.hpMax : this.sim.pet.it.max;
  }

  /** Her friends that her spells reach now, herself first. @returns {Who[]} */
  friends() {
    const h = this.sim.hero;
    return WHO.filter(who => {
      const b = this.body(who);
      return !!b && flat(b, h) <= HEALER.whom.far;
    });
  }

  /** The share of its health a friend has lost. @param {Who} who */
  lost(who) {
    return 1 - this.body(who).hp / this.full(who);
  }

  /** Whom a heal is for: the friend in reach that has lost the greatest share of its health; nobody is hurt: herself. @returns {Who} */
  whom() {
    /** @type {Who} */
    let best = 'hero';
    let most = HEALER.whom.whole;
    for (const who of this.friends()) if (this.lost(who) > most) (most = this.lost(who)), (best = who);
    return best;
  }

  /**
   * Health to a friend: the share `share` of its whole health (more with what makes her spells harder), no more
   * than it lacks. `told`: a spell's own heal, which the page shows; false: a second's drop of a renewal. Returns
   * what it got.
   * @param {Who} who @param {number} share @param {{great?:boolean} | false} [told]
   */
  heal(who, share, told = {}) {
    const sim = this.sim, b = this.body(who);
    if (!b) return 0;
    const full = this.full(who), hp = Math.max(0, Math.min(full - b.hp, full * share * (1 + sim.loot.bonus.spK)));
    b.hp += hp;
    if (told) sim.tell('heal', { who, hp: Math.round(hp), great: !!told.great, x: b.x, y: b.y, z: b.z });
    return hp;
  }

  /**
   * A blow to a friend meets its shield first. Returns what of the blow is left for the friend.
   * @param {Who} who @param {number} dmg
   */
  ward(who, dmg) {
    const w = this.wards.find(o => o.who === who), b = this.body(who);
    if (!w || !b) return dmg;
    const took = Math.min(w.hp, dmg);
    w.hp -= took;
    if (w.hp <= 0) {
      this.wards = this.wards.filter(o => o !== w);
      this.sim.tell('wardEnd', { who, broke: true, x: b.x, y: b.y, z: b.z });
    }
    return dmg - took;
  }

  /**
   * A blow would fell a friend: in her sanctuary it does not, a little health is left to it.
   * @param {Who} who @returns {boolean} it was kept
   */
  keeps(who) {
    const H = this.haven, b = this.body(who);
    if (!H || !b || flat(b, H) > HEALER.haven.r || Math.abs(b.y - H.y) > MON.level) return false;
    b.hp = HEALER.haven.least;
    // (told once a friend: a crowd may strike it many times a second)
    if (!H.kept.includes(who)) (H.kept.push(who), this.sim.tell('kept', { who, x: b.x, y: b.y, z: b.z }));
    return true;
  }

  /** The creature nearest to her within `far` m and ±`arc` rad of her aim, on her level, no wall between; or null. */
  aimed(aim) {
    const sim = this.sim, h = sim.hero, B = HEALER.bolt;
    let best = null, bd = B.far;
    for (const m of sim.monsters.near) {
      const d = flat(m, h);
      if (!alive(m) || d - m.r >= bd || !level(m, h) || Math.abs(turnTo(aim, Math.atan2(m.x - h.x, m.z - h.z))) > B.arc) continue;
      if (d > 1e-6 && sim.world.col.ray(h.x, h.z, (m.x - h.x) / d, (m.z - h.z) / d, d, true, h.y + 1) < d) continue;
      (bd = d - m.r), (best = m);
    }
    return best;
  }

  /** A bolt of light leaves her hand the way she looks: at the creature in her aim, or straight as far as a wall. */
  bolt() {
    const sim = this.sim, h = sim.hero, B = HEALER.bolt, blow = sim.loot.blow(), m = this.aimed(h.yaw);
    const dx = Math.sin(h.yaw), dz = Math.cos(h.yaw);
    const left = m ? B.far : Math.min(B.far, sim.world.col.ray(h.x, h.z, dx, dz, B.far, true, h.y + 1));
    this.bolts.push({ x: h.x, y: h.y, z: h.z, dx, dz, to: m ? m.id : 0, left, flown: 0, dmg: blow.dmg * B.dmg, crit: blow.crit });
    sim.tell('bolt');
  }

  // one bolt's step: it turns to its creature, flies on, and the first that stood by the stretch it flew takes it.
  // False: it is gone
  fly(b, dt) {
    const sim = this.sim, B = HEALER.bolt, near = sim.monsters.near, aim = b.to ? near.find(m => m.id === b.to && alive(m)) : null;
    if (aim) {
      const d = flat(aim, b) || 1e-6;
      (b.dx = (aim.x - b.x) / d), (b.dz = (aim.z - b.z) / d);
    } else b.to = 0; // (its creature fell before it came: it flies on as it flew)
    const go = Math.min(b.left, B.speed * dt), x0 = b.x, z0 = b.z;
    b.x += b.dx * go;
    b.z += b.dz * go;
    b.left -= go;
    // (the floor it flies over now; land that has risen too much in one step is a wall to it)
    const floor = floorAt(sim.world, b.x, b.z, b.y + B.rise - HERO.step), stuck = floor > b.y + B.rise;
    /** @type {{t:number, m?:import('./monsters.js').Mon, d?:import('./sim.js').Dummy}} */
    let met = { t: Infinity };
    for (const m of near) {
      if (!alive(m) || Math.abs(m.y - b.y) > MON.level * 2 * m.k) continue;
      const p = along(m, x0, z0, b.dx, b.dz, go);
      if (p.d <= m.r + B.r && p.t < met.t) met = { t: p.t, m };
    }
    for (const d of sim.dummies) {
      const p = along(d, x0, z0, b.dx, b.dz, go);
      if (!d.down && Math.abs(d.y - b.y) < MON.level && p.d <= DUMMY.r + B.r && p.t < met.t) met = { t: p.t, d };
    }
    if (met.m) healHero(sim, sim.monsters.damage(met.m, b.dmg, 'hero', b.crit, 'bolt') * sim.loot.bonus.ls); // (her bolt has her blade's thirst)
    if (met.d) {
      met.d.hit = DUMMY.flash;
      if ((met.d.hp -= b.dmg) <= 0) sim.fell(met.d, Math.atan2(b.dx, b.dz));
    }
    if (met.m || met.d) return false;
    b.flown += go;
    if (!stuck) b.y = floor;
    return !stuck && b.left > 0;
  }

  /** One step: the bolts fly; the renewals heal, the shields run out, the sanctuary heals who stands in it. */
  step(dt) {
    const sim = this.sim, h = sim.hero, R = HEALER.renew, S = HEALER.haven;
    this.bolts = this.bolts.filter(b => this.fly(b, dt));
    // (what she laid as the healer does not outlast her fall, nor her being the healer)
    if (h.dead || h.cls !== 'healer') return void ((this.renews = []), (this.wards = []), (this.haven = null));
    this.renews = this.renews.filter(r => this.body(r.who) && (this.heal(r.who, R.heal * dt, false), (r.left -= dt) > 0));
    this.wards = this.wards.filter(w => {
      const b = this.body(w.who);
      if (b && (w.left -= dt) > 0) return true;
      if (b) sim.tell('wardEnd', { who: w.who, broke: false, x: b.x, y: b.y, z: b.z });
      return false;
    });
    const H = this.haven;
    if (!H) return;
    for (const who of this.friends()) {
      const b = this.body(who);
      if (flat(b, H) <= S.r && Math.abs(b.y - H.y) <= MON.level) this.heal(who, S.heal * dt, false);
    }
    if ((H.t += dt) >= S.life) this.haven = null;
  }
}

// What begins when a spell of hers is cast. False: it cannot be cast now (why is told), and nothing is paid.
const START = {
  // the quick heal: at once, to the one who needs it most
  mend(sim) {
    const H = sim.healer, who = H.whom();
    if (H.lost(who) <= HEALER.whom.whole) return sim.tell('whole'), false;
    H.heal(who, HEALER.mend.heal);
  },
  // the great heal: she gathers light first (HEALER_STEP.grace); it lands when that is done
  grace(sim, h) {
    const H = sim.healer;
    if (H.lost(H.whom()) <= HEALER.whom.whole) return sim.tell('whole'), false;
    h.swing = -1;
    h.spell = { kind: 'grace', t: 0, n: 0, hit: [] };
    sim.tell('grace');
  },
  // the renewal: a new one takes the place of the old one on the same friend
  renew(sim) {
    const H = sim.healer, who = H.whom();
    H.renews = H.renews.filter(r => r.who !== who);
    H.renews.push({ who, left: HEALER.renew.secs });
    sim.tell('renew', { who });
  },
  ward(sim) {
    const H = sim.healer, who = H.whom(), max = H.full(who) * HEALER.ward.takes * (1 + sim.loot.bonus.spK);
    H.wards = H.wards.filter(w => w.who !== who);
    H.wards.push({ who, hp: max, max, left: HEALER.ward.secs });
    sim.tell('ward', { who });
  },
  // the cleansing: the creatures round her lose what they were winding up and their fury, and strike weakly a while.
  // (What lies on a friend would be taken off here too: nothing lays a thing on her or her pet in this game yet.)
  purge(sim, h) {
    const P = HEALER.purge;
    let foes = 0; // (how many it cleansed: told for the page's words)
    for (const m of sim.monsters.near) {
      if (!alive(m) || flat(m, h) > P.r + m.r || !level(m, h)) continue;
      sim.monsters.afflict(m, 'weak', P.weak);
      m.fury = 0;
      if (!m.boss) (m.swing = m.slam = -1), stopFeat(m); // (a leader stands: its blow goes on)
      foes++;
    }
    sim.tell('purge', { foes, x: h.x, y: floorAt(sim.world, h.x, h.z, h.y), z: h.z });
  },
  // the raising: her fallen pet is on its feet at once
  raise(sim) {
    const P = sim.pet, p = P.it;
    if (!p || !p.down) return sim.tell('noFallen'), false;
    P.rise(HEALER.raise.hp);
    sim.tell('raised', { name: SPECIES[p.kind].name, x: p.x, y: p.y, z: p.z });
  },
  // the sanctuary: a new one takes the place of the old
  haven(sim, h) {
    const at = { x: h.x, y: floorAt(sim.world, h.x, h.z, h.y), z: h.z };
    sim.healer.haven = { ...at, t: 0, kept: [] };
    sim.tell('haven', at);
  },
};

/**
 * A spell of the healer's begins, if it is ready, she has the mana and there is whom to cast it on.
 * @param {import('./sim.js').Sim} sim @param {string} kind
 */
export function castHealer(sim, kind) {
  const h = sim.hero, S = HEALER[kind];
  if (!START[kind] || h.cds[kind] > 0) return;
  if (h.mp < S.mp) return void sim.tell('noMana');
  if (START[kind](sim, h) === false) return;
  h.mp -= S.mp;
  h.cds[kind] = S.cd;
}

/** The steps of the healer's spells that last (spells.js steps the one she is in). */
export const HEALER_STEP = {
  // the great heal: she gathers light, slow on her feet; then it lands on the one who needs it most by then, and a
  // part of it on her other friends
  grace(sim, h, sp) {
    const G = HEALER.grace, H = sim.healer;
    h.hold = G.move;
    if (sp.t < G.time) return;
    h.spell = null;
    h.hold = 1;
    const who = H.whom();
    H.heal(who, G.heal, { great: true });
    for (const o of H.friends()) if (o !== who) H.heal(o, G.rest);
  },
};
