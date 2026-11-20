// The assassin: her daggers, the marks they lay, and her spells (the numbers: config/classes.js ASSASSIN).
// She is quick and near. Unseen (the stealth, the smoke), she is noticed by no creature that is not after her
// already (monsters.js foeOf asks `hero.unseen`), and her first blow out of it is a sure critical one. Every stab
// that lands lays a mark on the creature (`Mon.marks`); the finisher spends them. A blow from behind a creature
// takes more, and the shadow step puts her there. Every blow goes through the monsters' `damage`, as the blade's
// do: the cards, the pet's learning, a leader's guard and the page's sparks follow by themselves.
// What hangs in the world (the smoke, the mark of death) is the state the page draws; what she does is told
// (`stealth`, `shadow`, `smoke`, `finisher`, `venom`, `doom`, `doomEnd`), and the page makes its sounds, its
// flashes and, for some, its words by them.
import { HERO, DUMMY } from './config/core.js';
import { MON, FIGHT, SPECIES } from './config/bestiary.js';
import { ASSASSIN } from './config/classes.js';
import { floorAt, freeSpot } from './map.js';
import { turnTo } from './hero.js';
import { healHero } from './life.js';

/**
 * @typedef {{x:number, y:number, z:number, t:number}} Smoke  a cloud: where, and s it has hung
 * @typedef {{id:number, left:number, hp:number}} Doom  the mark of death: on which creature, s left, its health when it was laid
 */

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const alive = m => !m.dead && !m.gone;
// is a creature where she can reach it, by height?
const level = (m, h) => Math.abs(m.y - h.y) < MON.level * 2 * m.k;
// how far off her way of looking (`aim`) a creature is, rad
const off = (h, m, aim) => Math.abs(turnTo(aim, Math.atan2(m.x - h.x, m.z - h.z)));
// does she stand behind a creature: within the back's arc of where its back looks?
const behind = (h, m) => Math.abs(turnTo(m.yaw, Math.atan2(h.x - m.x, h.z - m.z))) > Math.PI - ASSASSIN.back.arc;

export class Assassin {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** The clouds of her smoke bombs. @type {Smoke[]} */
    this.smokes = [];
    /** Her mark of death, while it is on a creature. @type {Doom | null} */
    this.doom = null;
  }

  /** The creature nearest to her within `far` m and ±`arc` rad of her aim, on her level; or null. */
  aimed(aim, far, arc) {
    const h = this.sim.hero;
    let best = null, bd = Infinity;
    for (const m of this.sim.monsters.near) {
      const d = flat(m, h) - m.r;
      if (alive(m) && d < Math.min(bd, far) && level(m, h) && off(h, m, aim) <= arc) (bd = d), (best = m);
    }
    return best;
  }

  /**
   * One blow of hers on a creature: her blade's blow, times `k`. Out of the shadow it is a sure critical one, and
   * she is seen from then on; in the creature's back it takes more. Returns what it took.
   * @param {import('./monsters.js').Mon} m @param {number} k @param {'stab' | 'finisher'} kind
   */
  strike(m, k, kind) {
    const sim = this.sim, h = sim.hero, blow = sim.loot.blow(), ambush = h.unseen > 0;
    const dmg = blow.dmg * k * (ambush && !blow.crit ? FIGHT.crit : 1) * (behind(h, m) ? ASSASSIN.back.k : 1);
    h.unseen = 0;
    return sim.monsters.damage(m, dmg, 'hero', blow.crit || ambush, kind);
  }

  /**
   * A dagger has landed: the nearest creature within its reach and its arc takes it and is marked once more;
   * poisoned daggers poison it. Nobody there: a standing dummy by her takes it.
   */
  stab() {
    const sim = this.sim, h = sim.hero, S = ASSASSIN.stab, M = ASSASSIN.mark, P = ASSASSIN.poison;
    const m = this.aimed(h.yaw, S.range, S.arc);
    if (m) {
      const took = this.strike(m, S.dmg, 'stab');
      healHero(sim, took * sim.loot.bonus.ls); // (her daggers have her blade's thirst)
      if (m.dead) return;
      m.marks = Math.min(M.most, m.marks + 1);
      m.markT = M.secs;
      if (h.venom > 0) sim.monsters.afflict(m, 'burn', P.burn, took * P.k, 'hero');
      return;
    }
    const d = sim.dummies.find(o => !o.down && Math.abs(o.y - h.y) < MON.level && flat(o, h) < S.range + DUMMY.r && off(h, o, h.yaw) <= S.arc);
    if (!d) return;
    d.hit = DUMMY.flash;
    if ((d.hp -= sim.loot.blow().dmg * S.dmg) <= 0) sim.fell(d, h.yaw);
  }

  /** One step: her stealth and her poison run out, the marks fade, the smoke blinds, the mark of death comes due. */
  step(dt) {
    const sim = this.sim, h = sim.hero, S = ASSASSIN.smoke, near = sim.monsters.near;
    h.venom = Math.max(0, h.venom - dt);
    h.unseen = h.dead || h.inCar ? 0 : Math.max(0, h.unseen - dt); // (at the wheel she is seen)
    for (const m of near) if (m.marks > 0 && (m.markT -= dt) <= 0) m.marks = 0;
    this.smokes = this.smokes.filter(c => {
      for (const m of near) if (alive(m) && flat(m, c) < S.r + m.r && Math.abs(m.y - c.y) < MON.level * 2 * m.k) sim.monsters.afflict(m, 'blind', S.blind);
      return (c.t += dt) < S.life;
    });
    const D = this.doom;
    if (!D) return;
    const m = near.find(o => o.id === D.id);
    if (!m || !alive(m)) return void (this.doom = null); // (it fell, or she left it far behind: the mark is gone with it)
    if ((D.left -= dt) > 0) return;
    this.doom = null;
    const lost = (D.hp - m.hp) * ASSASSIN.doom.share;
    if (lost <= 0) return;
    const took = sim.monsters.damage(m, lost, 'hero', false, 'doom');
    sim.tell('doomEnd', { x: m.x, y: m.y + m.h * 0.6, z: m.z, dmg: Math.round(took) });
  }
}

// What begins when a spell of hers is cast. False: it cannot be cast now (why is told), and nothing is paid.
const START = {
  // the shadow step: behind the creature in her aim, looking at its back
  shadow(sim, h, aim) {
    const S = ASSASSIN.shadow, W = sim.world, m = sim.assassin.aimed(aim, S.far, S.arc);
    const d = m ? flat(m, h) || 1e-6 : 0;
    if (!m || W.col.ray(h.x, h.z, (m.x - h.x) / d, (m.z - h.z) / d, d, true, h.y + 1) < d) return sim.tell('noAim'), false; // (nobody, or a wall between)
    const far = m.r + S.behind + HERO.r;
    const at = freeSpot(W, m.x - Math.sin(m.yaw) * far, m.z - Math.cos(m.yaw) * far, HERO.r, m.y, 4);
    if (!at) return sim.tell('noAim'), false;
    const from = { x0: h.x, y0: h.y, z0: h.z };
    Object.assign(h, { x: at.x, z: at.z, y: floorAt(W, at.x, at.z, m.y + HERO.step), vx: 0, vz: 0, vy: 0, air: false, swing: -1 });
    h.yaw = Math.atan2(m.x - h.x, m.z - h.z);
    h.dodge = Math.max(h.dodge, S.safe);
    m.swing = -1; // (the blow it was winding up falls where she stood)
    sim.tell('shadow', { ...from, x: h.x, y: h.y, z: h.z });
  },
  // the finisher: the marks of the creature before her are spent in one blow
  finisher(sim, h, aim) {
    const S = ASSASSIN.finisher, A = sim.assassin;
    let m = null;
    for (const o of sim.monsters.near) {
      if (!alive(o) || !o.marks || flat(o, h) > S.range + o.r || !level(o, h) || off(h, o, aim) > S.arc) continue;
      if (!m || o.marks > m.marks || (o.marks === m.marks && flat(o, h) < flat(m, h))) m = o;
    }
    if (!m) return sim.tell('noMarks'), false;
    const marks = m.marks;
    h.yaw = aim;
    h.swing = -1;
    m.marks = 0;
    sim.tell('finisher', { marks, x: m.x, y: m.y + m.h * 0.6, z: m.z });
    A.strike(m, (S.dmg + S.per * marks) * (1 + sim.loot.bonus.spK), 'finisher');
  },
  // the smoke bomb: those in it that were after her let her go, and she is unseen
  smoke(sim, h) {
    const S = ASSASSIN.smoke, A = sim.assassin, c = { x: h.x, y: floorAt(sim.world, h.x, h.z, h.y), z: h.z, t: 0 };
    for (const m of sim.monsters.near) {
      if (!alive(m) || flat(m, c) > S.r + m.r || Math.abs(m.y - c.y) > MON.level * 2 * m.k) continue;
      sim.monsters.afflict(m, 'blind', S.blind);
      if (!m.boss && m.foe === 'hero') (m.foe = null), (m.swing = -1); // (a leader is not fooled)
    }
    A.smokes.push(c);
    if (A.smokes.length > S.most) A.smokes.shift();
    h.unseen = Math.max(h.unseen, S.hide);
    sim.tell('smoke', { x: c.x, y: c.y, z: c.z });
  },
  stealth(sim, h) {
    const S = ASSASSIN.stealth;
    if (h.calm < S.calm) return sim.tell('noCalm', { secs: Math.ceil(S.calm - h.calm) }), false; // (struck a moment ago: no hiding)
    h.unseen = S.secs;
    h.swing = -1;
    sim.tell('stealth');
  },
  poison(sim, h) {
    h.venom = ASSASSIN.poison.secs;
    sim.tell('venom');
  },
  // the mark of death: on the creature in her aim; a new one takes the place of the old
  doom(sim, h, aim) {
    const S = ASSASSIN.doom, m = sim.assassin.aimed(aim, S.far, S.arc);
    if (!m) return sim.tell('noAim'), false;
    sim.monsters.afflict(m, 'soft', S.secs);
    sim.assassin.doom = { id: m.id, left: S.secs, hp: m.hp };
    sim.tell('doom', { name: SPECIES[m.kind].name });
  },
};

/**
 * A spell of the assassin's begins, if it is ready, she has the mana and there is whom to cast it on.
 * @param {import('./sim.js').Sim} sim @param {string} kind @param {number} aim  the yaw the camera looks along
 */
export function castAssassin(sim, kind, aim) {
  const h = sim.hero, S = ASSASSIN[kind];
  if (!START[kind] || h.cds[kind] > 0) return;
  if (h.mp < S.mp) return void sim.tell('noMana');
  if (START[kind](sim, h, aim) === false) return;
  h.mp -= S.mp;
  h.cds[kind] = S.cd;
}
