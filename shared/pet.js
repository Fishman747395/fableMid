// The taming and the pet. A creature beaten down to a third of its health can be tamed (E, once a creature): the
// rarer its tier, the smaller the chance and the stronger the pet. She has one pet: a new one takes the old one's place.
// The pet walks at her heel and fights by itself what fights her or it. An order (Ctrl + click) is a ray from the
// camera: on a creature, the pet goes for that one; on the ground, it goes there and holds the place.
// It grows by the kills made near it, level 1 to 100; its skills are its kind's own and open with its levels
// (config/pets.js has them, pet-skills.js does them), and while it is on its feet it gives her its bond and its auras.
// A fallen pet is not lost: it stands up by her after a while.
import { rng } from './noise.js';
import { PET, SPECIES, TIER, MON } from './config/bestiary.js';
import { floorAt, freeSpot } from './map.js';
import { turnTo } from './hero.js';
import { goTo } from './monsters.js';
import { KITS, PETS } from './config/pets.js';
import { giftsOf, ownOf, readyOf, attackOf, cast, plain, tick } from './pet-skills.js';

/** The experience a level takes. */
export const xpFor = lvl => Math.round(PET.xp.base * Math.pow(lvl, PET.xp.pow));

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * @typedef {Object} PetBody
 * @property {string} kind
 * @property {number} x
 * @property {number} y
 * @property {number} z
 * @property {number} yaw
 * @property {number} r
 * @property {number} h
 * @property {number} k  its size × (1: a pet is as big as its kind)
 * @property {number} lvl
 * @property {number} xp  towards the next level
 * @property {number} hp
 * @property {number} max
 * @property {number} dmg
 * @property {number} swing  s into the wind-up of its blow, -1: none
 * @property {number} cd  s until its next blow
 * @property {number} hit  s it still shows a blow
 * @property {number} down  s it still lies, fallen (0: it is up)
 * @property {boolean} riding  she drives: it is with her in the car
 * @property {import('./monsters.js').Mon | null} sent  the creature she ordered it at
 * @property {{x:number, z:number} | null} post  the place she ordered it to
 * @property {boolean} dash  it dashes at its foe (a leap)
 * @property {number} strong  its next blow, × this
 * @property {number} leapt  the leap it is in (the skill's number in its kit: its next blow is that leap's), -1: none
 * @property {Record<string, number>} cds  s until each skill is ready again, by the skill's number in its kit (under 0: ready for so long)
 * @property {number} gap  s until it may use a skill again (two skills are PETS.gap apart)
 * @property {ReturnType<typeof ownOf>} own  what its passive skills give it (pet-skills.js ownOf), as of its level
 * @property {{kind:string, r:number, tick:number} | null} fx  the last skill it used, for the page to show: its type, how wide, the step
 * @property {boolean} moving
 * @property {number} stuck  its way round a wall (monsters.js goTo): stuck, gain, detour, side
 * @property {number} gain
 * @property {number} detour
 * @property {number} side
 */

export class Pet {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    this.random = rng(sim.world.seed ^ 0x7e7a);
    /** The luck of its skills (their chances) and of a blow missing her: a stream of its own, so that the taming's luck is what it was. */
    this.luck = rng(sim.world.seed ^ 0x51c11);
    /** Her pet, or null. @type {PetBody | null} */
    this.it = null;
  }

  /** What her pet gives her now (loot.js sums it with what she wears): nothing while it lies. */
  gifts() {
    return this.it && !this.it.down ? giftsOf(this.it) : null;
  }

  /** Her pet hides behind her: what it strikes goes for her, not for it. */
  hidden() {
    return !!this.it && !this.it.down && this.it.own.hide;
  }

  /** A blow would fell her: a pet with the skill for it leaves her on her feet. @returns {boolean} it did */
  saves() {
    const p = this.it, sim = this.sim, i = p && !p.down ? readyOf(p, 'revive') : -1;
    if (i < 0) return false;
    const s = KITS[p.kind].skills[i];
    sim.hero.hp = sim.loot.hpMax * s.hp;
    p.cds[i] = s.cd;
    p.fx = { kind: 'rise', r: 2, tick: sim.tick };
    sim.tell('petSaved', { name: s.name });
    return true;
  }

  /** The chance that taming this creature works: its tier's, likelier with its cards and with what she wears. */
  chance(m) {
    const L = this.sim.loot, cards = Math.min(PET.cardMax, (L.cards[m.kind] || 0) * PET.cardK);
    return Math.min(1, TIER[m.tier].tame * (1 + cards) * (1 + L.bonus.tame));
  }

  /** The creature she could try to tame now: beaten down, by her, never tried; or null. */
  tameable() {
    const h = this.sim.hero;
    let best = null, bd = PET.tameR;
    if (h.dead || h.inCar) return null;
    for (const m of this.sim.monsters.near) {
      if (m.dead || m.gone || m.boss || m.tried || m.shared || m.hp > m.max * PET.tameAt) continue; // (shared: the room's creature online, nobody's to tame yet)
      const d = flat(m, h) - m.r;
      if (d < bd) (bd = d), (best = m);
    }
    return best;
  }

  // E: one try at the creature by her
  tame() {
    const sim = this.sim, m = this.tameable();
    if (!m) return void sim.tell('tameNone');
    m.tried = true;
    if (this.random() >= this.chance(m)) return void sim.tell('tameFail', { name: SPECIES[m.kind].name });
    m.gone = true; // (hers now: out of the monsters, with no loot)
    this.it = this.make(m.kind, m);
    sim.loot.sum(); // (its bond is hers from now)
    sim.tell('tamed', { name: SPECIES[m.kind].name });
  }

  /** A new pet of a kind, of the first level, where `at` is. @returns {PetBody} */
  make(kind, at) {
    const S = SPECIES[kind];
    /** @type {PetBody} */
    const p = {
      kind, x: at.x, y: at.y, z: at.z, yaw: at.yaw || 0, r: S.r, h: S.h, k: 1, lvl: 1, xp: 0, hp: 1, max: 1, dmg: 0, swing: -1, cd: 0, hit: 0, down: 0,
      riding: false, sent: null, post: null, dash: false, strong: 1, leapt: -1, cds: {}, gap: 0, own: ownOf({ kind, lvl: 1 }), fx: null, moving: false, stuck: 0, gain: Infinity, detour: 0, side: 1,
    };
    this.grow(p);
    p.hp = p.max;
    return p;
  }

  // its health and its blow by its level and its passive skills (its health keeps its share); what it gives her follows
  grow(p) {
    const S = SPECIES[p.kind], k = 1 + PET.perLvl * (p.lvl - 1), share = p.hp / p.max;
    p.own = ownOf(p);
    p.max = Math.round(S.hp * PET.hp * k * (1 + p.own.hpK));
    p.hp = p.max * share;
    p.dmg = S.dmg * PET.dmg * k * (1 + p.own.dmK);
    if (this.it === p) this.sim.loot.sum();
  }

  /** A kill near the pet (hers or its own): it learns, and may grow a level, and with a level may come a skill. */
  gain(m) {
    const p = this.it, sim = this.sim;
    if (!p || p.down || p.lvl >= PET.maxLvl || flat(p, m) > PET.xp.share) return;
    p.xp += TIER[m.tier].xp * (m.boss ? PET.xp.boss : 1);
    while (p.lvl < PET.maxLvl && p.xp >= xpFor(p.lvl)) {
      p.xp -= xpFor(p.lvl);
      p.lvl++;
      this.grow(p);
      sim.tell('petLvl', { lvl: p.lvl });
      for (const s of KITS[p.kind].skills) if (s.lvl === p.lvl) sim.tell('petSkill', { name: s.name });
      if (p.lvl === PETS.belt) sim.tell('petBelt');
    }
    if (p.lvl >= PET.maxLvl) p.xp = 0;
  }

  /** A blow to the pet: it may miss it or be taken in part (its passive skills); one that would fell it may leave it standing (a skill). */
  hurt(dmg) {
    const p = this.it;
    if (!p || p.down || p.riding) return;
    if (p.own.dodge > 0 && this.luck() < p.own.dodge) return;
    p.hp -= this.sim.healer.ward('pet', dmg * (1 - p.own.armor)); // (the healer's shield takes its part first)
    p.hit = MON.flash;
    if (p.hp > 0 || this.sim.healer.keeps('pet')) return; // (in her sanctuary it does not fall)
    const i = readyOf(p, 'rise');
    if (i >= 0) {
      const s = KITS[p.kind].skills[i];
      p.hp = p.max * s.hp;
      p.cds[i] = s.cd;
      p.fx = { kind: 'rise', r: 2, tick: this.sim.tick };
      return;
    }
    Object.assign(p, { hp: 0, down: PET.down, swing: -1, sent: null, post: null, dash: false, strong: 1, leapt: -1 });
    this.sim.loot.sum(); // (lying, it gives her nothing)
    this.sim.tell('petDown');
  }

  /** A fallen pet stands up by her, with this share of its health (its time has come: whole; the healer's raising: a part). */
  rise(share = 1) {
    const p = this.it;
    Object.assign(p, { down: 0, hp: p.max * share });
    this.beside(p);
    this.sim.loot.sum(); // (on its feet, it gives her its gifts again)
  }

  // by her side, on its feet
  beside(p) {
    const h = this.sim.hero, W = this.sim.world;
    const at = freeSpot(W, h.x - Math.sin(h.yaw) * 2, h.z - Math.cos(h.yaw) * 2, p.r, h.y) || h;
    Object.assign(p, { x: at.x, z: at.z, y: floorAt(W, at.x, at.z, h.y), sent: null, post: null, dash: false, swing: -1 });
  }

  /**
   * Her order: the ray from the camera is followed until it meets a creature (go for it) or the ground (go there).
   * @param {{x:number, y:number, z:number, dx:number, dy:number, dz:number}} ray  from where, and its way (a unit)
   */
  command(ray) {
    const p = this.it, sim = this.sim, W = sim.world;
    if (!p || p.down || p.riding) return;
    for (let t = 0; t <= PET.order.far; t += PET.order.step) {
      const x = ray.x + ray.dx * t, y = ray.y + ray.dy * t, z = ray.z + ray.dz * t;
      const m = sim.monsters.near.find(o => !o.dead && !o.gone && Math.hypot(o.x - x, o.z - z) < o.r + 0.6 && y > o.y - 0.5 && y < o.y + o.h + 0.5);
      if (m) return void (((p.sent = m), (p.post = null)), sim.tell('petAttack', { name: SPECIES[m.kind].name }));
      if (y <= W.groundAt(x, z)) return void (((p.post = { x, z }), (p.sent = null)), sim.tell('petGo'));
    }
  }

  // whom it fights now: the one she ordered it at; else, of those that are in a fight near its post (her, or the
  // place she sent it to), the nearest to it
  pick(p) {
    const post = p.post || this.sim.hero;
    if (p.sent && (p.sent.dead || p.sent.gone)) p.sent = null;
    if (p.sent) return p.sent;
    let best = null, bd = Infinity;
    for (const m of this.sim.monsters.near) {
      if (m.dead || m.gone || !m.foe || m.ail.sleep > 0 || flat(m, post) > PET.guard * p.own.guard) continue; // (it leaves a sleeper alone: its blow would wake it)
      const d = flat(m, p);
      if (d < bd) (bd = d), (best = m);
    }
    return best;
  }

  /** One step: her keys for it (E, an order), then the pet itself. @param {import('./sim.js').Input} inp */
  step(inp, dt) {
    if (inp.tame) this.tame();
    if (inp.order) this.command(inp.order);
    const p = this.it, sim = this.sim, h = sim.hero;
    if (!p) return;
    p.hit = Math.max(0, p.hit - dt);
    p.cd = Math.max(0, p.cd - dt);
    for (const k in p.cds) p.cds[k] -= dt; // (under 0: how long the skill has been ready: pet-skills.js longest)
    p.gap = Math.max(0, p.gap - dt);
    p.moving = false;
    if (p.down) {
      if ((p.down -= dt) <= 0) this.rise();
      return;
    }
    // she drives: it rides with her, and gets out with her
    if (h.inCar) return void Object.assign(p, { riding: true, x: h.x, y: h.y, z: h.z, swing: -1, dash: false });
    if (p.riding || flat(p, h) > PET.far) (p.riding = false), this.beside(p);
    if (p.post && flat(p.post, h) > PET.leash) p.post = null;

    const S = SPECIES[p.kind], foe = this.pick(p), turn = MON.turn * dt, speed = Math.max(S.speed, PET.run);
    if (!foe) {
      Object.assign(p, { swing: -1, dash: false, strong: 1, leapt: -1 });
      p.hp = Math.min(p.max, p.hp + p.max * 0.05 * dt); // (out of a fight it mends)
      tick(sim, p, null, 0, 0, false); // (and heals her, if it can and she needs it)
      const to = p.post || h, near = p.post ? 0.5 : PET.heel;
      if (flat(p, to) > near) goTo(sim.world, p, to.x, to.z, Math.min(speed, (flat(p, to) - near) / dt), dt);
      return;
    }
    const dx = foe.x - p.x, dz = foe.z - p.z, d = Math.hypot(dx, dz) || 1e-6, reach = S.range + (S.shot ? 0 : foe.r);
    const level = Math.abs(foe.y - p.y) < MON.level * foe.k;
    const open = sim.world.col.ray(p.x, p.z, dx / d, dz / d, d) >= d, clear = !S.shot || open;
    // what it does besides its blows: it heals, it cries, it casts from afar, it leaps (in the middle of a blow's
    // wind-up too: a pet that is slow to strike would never find the moment otherwise)
    tick(sim, p, foe, d, reach, open && level);
    // its blow, wound up: it lands on its foe as a skill of its kit, if one is ready, or as a plain blow
    if (p.swing >= 0) {
      p.yaw += clamp(turnTo(p.yaw, Math.atan2(dx, dz)), -turn, turn);
      if ((p.swing += dt) < S.wind) return;
      p.swing = -1;
      p.cd = S.bat * p.own.bat;
      if (d > reach + MON.reach || !level) return;
      const i = attackOf(p, foe);
      if (i >= 0) cast(sim, p, i, foe);
      else plain(sim, p, foe);
      return;
    }
    if (d <= reach && level && clear) {
      p.dash = false;
      p.yaw += clamp(turnTo(p.yaw, Math.atan2(dx, dz)), -turn, turn);
      if (p.cd <= 0) p.swing = 0;
      return;
    }
    goTo(sim.world, p, foe.x, foe.z, speed * (p.dash ? PETS.dash : 1), dt);
  }
}
