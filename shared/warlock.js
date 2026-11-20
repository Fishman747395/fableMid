// The warlock: her bolt of shadow, her curses, and her seven spells (the numbers: config/classes.js WARLOCK).
// She hurts by the second. A curse lies on a creature and bites it every half a second: the agony, and the plague,
// which passes to a creature near when the one that bears it falls; both may lie on one creature at once, and her
// bolt takes the more of a creature the more curses lie on it. The leech is a thread between her and a creature
// that gives her what it takes; the blood toll pays her health for mana; the sleep takes one foe out of the fight
// until a blow wakes it; the rune under her feet stuns those that come to her; the reaping ends every curse at
// once, in one blow each. Every blow goes through the monsters' `damage`, as the blade's do (the cards, the pet's
// learning, a leader's guard and the page's sparks follow by themselves); a bite of a curse is the kind `curse`,
// which wakes nobody and wears no guard.
// What flies (the bolts), what lies on the creatures (the curses, by the creature's number), the thread and the
// rune are the state the page draws; what she does is told (`shade`, `agony`, `plague`, `plagueOn`, `leech`,
// `drain`, `rune`, `runeBurst`, `sleep`, `tap`, `reap`), and the page makes its sounds, its flashes and, for some,
// its words by them.
import { HERO, DUMMY } from './config/core.js';
import { MON, FIGHT, SPECIES } from './config/bestiary.js';
import { WARLOCK } from './config/classes.js';
import { floorAt } from './map.js';
import { turnTo } from './hero.js';
import { healHero } from './life.js';

/**
 * @typedef {Object} Shade  a bolt of shadow in flight
 * @property {number} x
 * @property {number} y  the floor it flies over
 * @property {number} z
 * @property {number} dx  its way, a unit
 * @property {number} dz
 * @property {number} left  m it still flies
 * @property {number} dmg
 * @property {boolean} crit
 *
 * @typedef {'agony' | 'plague'} Sort  a curse's sort
 * @typedef {Object} Curse
 * @property {number} id  the number of the creature it lies on
 * @property {Sort} sort
 * @property {number} bites  how many bites it still has
 * @property {number} bite  s until the next one
 * @property {number} dps  what it takes a second
 * @property {number} jumps  how many times it can still pass to another creature (the plague)
 *
 * @typedef {{id:number, bites:number, bite:number, dmg:number}} Leech  the thread: on which creature, the bites left, s until the next, what a bite takes
 * @typedef {{x:number, y:number, z:number, t:number, dmg:number, crit:boolean}} Rune  where it lies, s it has lain, its blow
 */

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const alive = m => !m.dead && !m.gone;
// is a creature where her spells can reach it, by height?
const level = (m, h) => Math.abs(m.y - h.y) < MON.level * 2 * m.k;
// how far off her way of looking (`aim`) a creature is, rad
const off = (h, m, aim) => Math.abs(turnTo(aim, Math.atan2(m.x - h.x, m.z - h.z)));
// is a wall between her and a creature d m away?
const walled = (sim, h, m, d) => d > 1e-6 && sim.world.col.ray(h.x, h.z, (m.x - h.x) / d, (m.z - h.z) / d, d, true, h.y + 1) < d;
// how far along the stretch from (x0, z0), `len` m along the unit (dx, dz), the point p is nearest, and how near
function along(p, x0, z0, dx, dz, len) {
  const t = Math.min(len, Math.max(0, (p.x - x0) * dx + (p.z - z0) * dz));
  return { t, d: Math.hypot(p.x - (x0 + dx * t), p.z - (z0 + dz * t)) };
}
// how many bites a curse of a sort has, whole
const bitesOf = sort => Math.round(WARLOCK[sort].secs / WARLOCK.curse.every);

export class Warlock {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** @type {Shade[]} */
    this.shades = [];
    /** Her curses, each on a creature. @type {Curse[]} */
    this.curses = [];
    /** @type {Leech | null} */
    this.leech = null;
    /** @type {Rune | null} */
    this.rune = null;
  }

  /** Her blade's blow with the luck taken out of it: a curse and the leech are counted from it, and are never critical. */
  plain() {
    const blow = this.sim.loot.blow();
    return (blow.dmg / (blow.crit ? FIGHT.crit : 1)) * (1 + this.sim.loot.bonus.spK);
  }

  /** The curses of hers that lie on a creature. @param {{id:number}} m */
  on(m) {
    return this.curses.filter(c => c.id === m.id);
  }

  /** s a curse still lies. @param {Curse} c */
  left(c) {
    return (c.bites - 1) * WARLOCK.curse.every + c.bite;
  }

  /**
   * Whom a spell of hers is for: of the creatures within `far` m of her and ±arc rad of her aim, on her level, no
   * wall between, the one nearest to the line of her aim (she chooses a foe by looking at it; of two as near to it,
   * the nearer to her); those that `has` says have the spell on them already come after all the others (pressed
   * again and again, a curse goes round a pack).
   * @param {number} aim @param {number} far @param {(m:import('./monsters.js').Mon) => boolean} [has]
   */
  aimed(aim, far, has = () => false) {
    const sim = this.sim, h = sim.hero;
    let best = null, least = Infinity, bd = Infinity;
    for (const m of sim.monsters.near) {
      const d = flat(m, h), a = off(h, m, aim);
      if (!alive(m) || d - m.r >= far || !level(m, h) || a > WARLOCK.aim.arc || walled(sim, h, m, d)) continue;
      const rank = a + (has(m) ? Math.PI : 0);
      if (rank < least - 1e-9 || (rank <= least + 1e-9 && d < bd)) (least = rank), (bd = d), (best = m);
    }
    return best;
  }

  /**
   * A curse is laid on a creature: one of a sort lies on it at a time, the new one whole in the old one's place.
   * @param {{id:number}} m @param {Sort} sort @param {number} dps @param {number} [jumps]
   */
  lay(m, sort, dps, jumps = 0) {
    this.curses = this.curses.filter(c => c.id !== m.id || c.sort !== sort);
    this.curses.push({ id: m.id, sort, bites: bitesOf(sort), bite: WARLOCK.curse.every, dps, jumps });
  }

  /** A bolt of shadow leaves her staff the way she looks: straight, as far as a wall. */
  shade() {
    const sim = this.sim, h = sim.hero, S = WARLOCK.shade, blow = sim.loot.blow(), dx = Math.sin(h.yaw), dz = Math.cos(h.yaw);
    this.shades.push({ x: h.x, y: h.y, z: h.z, dx, dz, left: Math.min(S.far, sim.world.col.ray(h.x, h.z, dx, dz, S.far, true, h.y + 1)), dmg: blow.dmg * S.dmg, crit: blow.crit });
    sim.tell('shade');
  }

  // one bolt's step: it flies on, and the first that stood by the stretch it flew takes it, the more for every
  // curse of hers on it. False: it is gone
  fly(b, dt) {
    const sim = this.sim, S = WARLOCK.shade, go = Math.min(b.left, S.speed * dt), x0 = b.x, z0 = b.z;
    b.x += b.dx * go;
    b.z += b.dz * go;
    b.left -= go;
    // (the floor it flies over now; land that has risen too much in one step is a wall to it)
    const floor = floorAt(sim.world, b.x, b.z, b.y + S.rise - HERO.step), stuck = floor > b.y + S.rise;
    /** @type {{t:number, m?:import('./monsters.js').Mon, d?:import('./sim.js').Dummy}} */
    let met = { t: Infinity };
    for (const m of sim.monsters.near) {
      if (!alive(m) || Math.abs(m.y - b.y) > MON.level * 2 * m.k) continue;
      const p = along(m, x0, z0, b.dx, b.dz, go);
      if (p.d <= m.r + S.r && p.t < met.t) met = { t: p.t, m };
    }
    for (const d of sim.dummies) {
      const p = along(d, x0, z0, b.dx, b.dz, go);
      if (!d.down && Math.abs(d.y - b.y) < MON.level && p.d <= DUMMY.r + S.r && p.t < met.t) met = { t: p.t, d };
    }
    if (met.m) healHero(sim, sim.monsters.damage(met.m, b.dmg * (1 + S.feed * this.on(met.m).length), 'hero', b.crit, 'shade') * sim.loot.bonus.ls); // (her bolt has her blade's thirst)
    if (met.d) {
      met.d.hit = DUMMY.flash;
      if ((met.d.hp -= b.dmg) <= 0) sim.fell(met.d, Math.atan2(b.dx, b.dz));
    }
    if (met.m || met.d) return false;
    if (!stuck) b.y = floor;
    return !stuck && b.left > 0;
  }

  // the curses bite; the plague of one that has fallen passes to a creature near it
  bite(dt) {
    const sim = this.sim, E = WARLOCK.curse.every, P = WARLOCK.plague, near = sim.monsters.near;
    /** @type {Curse[]} */
    const next = [];
    for (const c of this.curses) {
      const m = near.find(o => o.id === c.id);
      if (!m || m.gone) continue; // (she left it far behind: the curse is gone with it)
      if (!m.dead && (c.bite -= dt) <= 0) {
        c.bite += E;
        c.bites--;
        sim.monsters.damage(m, c.dps * E, 'hero', false, 'curse');
      }
      if (!m.dead) {
        if (c.bites > 0) next.push(c);
        continue;
      }
      if (c.sort !== 'plague' || c.jumps <= 0) continue;
      // (it has fallen, by this bite or by anything else: its plague goes to the nearest that has none)
      let to = null, bd = P.spread;
      for (const o of near) {
        const d = flat(o, m) - o.r;
        if (alive(o) && d < bd && Math.abs(o.y - m.y) < MON.level * 2 * o.k && ![...this.curses, ...next].some(q => q.id === o.id && q.sort === 'plague')) (bd = d), (to = o);
      }
      if (!to) continue;
      next.push({ id: to.id, sort: 'plague', bites: bitesOf('plague'), bite: E, dps: c.dps, jumps: c.jumps - 1 });
      sim.tell('plagueOn', { name: SPECIES[to.kind].name, x0: m.x, y0: m.y + m.h * 0.5, z0: m.z, x: to.x, y: to.y + to.h * 0.6, z: to.z });
    }
    this.curses = next;
  }

  // the thread of the leech: it takes from its creature and gives to her; it snaps when the creature is too far or
  // behind a wall, and ends with its last bite or with the creature
  drink(dt) {
    const sim = this.sim, h = sim.hero, L = WARLOCK.leech, T = this.leech;
    if (!T) return;
    const m = sim.monsters.near.find(o => o.id === T.id && alive(o)), d = m ? flat(m, h) : 0;
    if (!m || d - m.r > L.snap || walled(sim, h, m, d)) return void (this.leech = null);
    if ((T.bite -= dt) > 0) return;
    T.bite += L.every;
    const had = h.hp;
    healHero(sim, sim.monsters.damage(m, T.dmg, 'hero', false, 'leech') * L.heal);
    sim.tell('drain', { hp: Math.round(h.hp - had), x: m.x, y: m.y + m.h * 0.6, z: m.z });
    if (--T.bites <= 0 || m.dead) this.leech = null;
  }

  // the rune waits for a creature to come to its heart; then everybody in its circle takes its blow and is stunned
  wait(dt) {
    const sim = this.sim, S = WARLOCK.rune, R = this.rune;
    if (!R) return;
    if ((R.t += dt) >= S.life) return void (this.rune = null);
    const inIt = r => sim.monsters.near.filter(m => alive(m) && flat(m, R) <= r + m.r && Math.abs(m.y - R.y) < MON.level * 2 * m.k);
    if (R.t < S.arm || !inIt(S.trip).length) return;
    const foes = inIt(S.r);
    this.rune = null;
    for (const m of foes) {
      sim.monsters.damage(m, R.dmg, 'hero', R.crit, 'rune');
      sim.monsters.afflict(m, 'stun', S.hold); // (a leader stands: it takes the blow only)
    }
    sim.tell('runeBurst', { foes: foes.length, x: R.x, y: R.y, z: R.z });
  }

  /** One step: the bolts fly, the curses bite, the leech drinks, the rune waits. */
  step(dt) {
    const h = this.sim.hero;
    this.shades = this.shades.filter(b => this.fly(b, dt));
    // (what she laid as the warlock does not outlast her fall, nor her being the warlock)
    if (h.dead || h.cls !== 'warlock') return void ((this.curses = []), (this.leech = null), (this.rune = null));
    this.bite(dt);
    this.drink(dt);
    this.wait(dt);
  }
}

// a curse of a sort on the creature in her aim (one that has none of that sort first)
function curse(sim, sort, aim, jumps = 0) {
  const W = sim.warlock, C = WARLOCK[sort], m = W.aimed(aim, C.far, o => W.on(o).some(c => c.sort === sort));
  if (!m) return sim.tell('noAim'), false;
  W.lay(m, sort, W.plain() * C.dmg, jumps);
  sim.tell(sort, { name: SPECIES[m.kind].name, x: m.x, y: m.y + m.h * 0.6, z: m.z });
}

// What begins when a spell of hers is cast. False: it cannot be cast now (why is told), and nothing is paid.
const START = {
  agony: (sim, h, aim) => curse(sim, 'agony', aim),
  plague: (sim, h, aim) => curse(sim, 'plague', aim, WARLOCK.plague.jumps),
  // the leech: a new thread takes the place of the old
  leech(sim, h, aim) {
    const W = sim.warlock, L = WARLOCK.leech, m = W.aimed(aim, L.far);
    if (!m) return sim.tell('noAim'), false;
    W.leech = { id: m.id, bites: Math.round(L.secs / L.every), bite: L.every, dmg: W.plain() * L.dmg };
    sim.tell('leech', { name: SPECIES[m.kind].name });
  },
  // the rune: under her feet; a new one takes the place of the old
  rune(sim, h) {
    const blow = sim.loot.blow(), at = { x: h.x, y: floorAt(sim.world, h.x, h.z, h.y), z: h.z };
    sim.warlock.rune = { ...at, t: 0, dmg: blow.dmg * WARLOCK.rune.dmg * (1 + sim.loot.bonus.spK), crit: blow.crit };
    sim.tell('rune', at);
  },
  // the sleep: the creature in her aim stands and does nothing until a blow wakes it (a leader does not sleep)
  sleep(sim, h, aim) {
    const S = WARLOCK.sleep, m = sim.warlock.aimed(aim, S.far, o => o.boss || o.ail.sleep > 0);
    if (!m) return sim.tell('noAim'), false;
    if (!sim.monsters.afflict(m, 'sleep', S.secs)) return sim.tell('stands'), false;
    sim.tell('sleep', { name: SPECIES[m.kind].name, x: m.x, y: m.y + m.h, z: m.z });
  },
  // the blood toll: her health for mana (not her last health, and not with her mana full)
  tap(sim, h) {
    const T = WARLOCK.tap, hp = sim.loot.hpMax * T.hp, max = sim.loot.mpMax;
    if (h.hp < hp + T.least) return sim.tell('noBlood'), false;
    if (h.mp >= max) return sim.tell('fullMana'), false;
    h.hp -= hp;
    h.mp = Math.min(max, h.mp + T.mana);
    sim.tell('tap', { hp: Math.round(hp), mana: T.mana });
  },
  // the reaping: what every curse near her had still to bite falls on its creature at once (one blow a creature)
  reap(sim, h) {
    const W = sim.warlock, R = WARLOCK.reap, had = h.hp;
    const foes = sim.monsters.near.filter(m => alive(m) && flat(m, h) <= R.far + m.r && W.on(m).length);
    if (!foes.length) return sim.tell('noCurse'), false;
    let took = 0;
    for (const m of foes) took += sim.monsters.damage(m, W.on(m).reduce((sum, c) => sum + c.dps * WARLOCK.curse.every * c.bites, 0) * R.k, 'hero', false, 'reap');
    W.curses = W.curses.filter(c => !foes.some(m => m.id === c.id));
    healHero(sim, took * R.heal);
    sim.tell('reap', { foes: foes.length, dmg: Math.round(took), hp: Math.round(h.hp - had) });
  },
};

/**
 * A spell of the warlock's begins, if it is ready, she has the mana and there is whom to cast it on.
 * @param {import('./sim.js').Sim} sim @param {string} kind @param {number} aim  the yaw the camera looks along
 */
export function castWarlock(sim, kind, aim) {
  const h = sim.hero, S = WARLOCK[kind];
  if (!START[kind] || h.cds[kind] > 0) return;
  const mp = S.mp || 0; // (the blood toll costs no mana)
  if (h.mp < mp) return void sim.tell('noMana');
  if (START[kind](sim, h, aim) === false) return;
  h.mp -= mp;
  h.cds[kind] = S.cd;
}
