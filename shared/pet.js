// The taming and the pet. She tames with a card of the creature's kind (loot.js drops them): T by it casts the taming,
// `PET.tame.cast` s standing (a creature at full health too); cast, the creature bears her mark; felled by her or her
// pet while it bears it, the card is spent and luck by the card's tier decides (CARDS.tame: the rarer, the smaller the
// chance): tamed, it rises as her pet where it fell; not, it lies as any other. One card, one try.
// She has one pet: a new one takes the old one's place.
// The pet walks at her heel and fights by itself what fights her or it. An order (Ctrl + click) is a ray from the
// camera: on a creature, the pet goes for that one; on the ground, it goes there and holds the place.
// It grows by the kills made near it, level 1 to 100; its skills are its kind's own and open with its levels
// A pet is tamed small, whatever its creature was in the wild, and grows up with its level: grown at 50, huge at 100
// (config/forms.js FORMS.pet; its `form`, and its `sub` as a creature's: the page draws its size and its tint by them).
// (config/pets.js has them, pet-skills.js does them), and while it is on its feet it gives her its bond and its auras.
// A fallen pet is not lost: it stands up by her after a while.
import { rng } from './noise.js';
import { PET, SPECIES, TIER, MON, CARDS } from './config/bestiary.js';
import { floorAt, freeSpot } from './map.js';
import { turnTo } from './hero.js';
import { tierIndex } from './monsters.js';
import { goTo } from './monster-walk.js';
import { KITS, PETS } from './config/pets.js';
import { giftsOf, ownOf, readyOf, attackOf, cast, plain, tick } from './pet-skills.js';
import { specK } from './spec.js';
import { FORMS } from './config/forms.js';
import { beastOf, formAt, formSub, formSize, formName } from './subs.js';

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
 * @property {number} k  its size ×: its form's (1: as big as its kind is known; a cub of a kind known huge is smaller)
 * @property {1|2|3} form  small, grown or huge, by its level (config/forms.js FORMS.pet.at)
 * @property {string} [sub]  its form as a creature's sort ('f1'..'f3'; none: its kind's native form), as the page draws a creature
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
 * @property {number} stuck  its way round a wall (monster-walk.js goTo): stuck, gain, detour, side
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
    /** The taming she casts: at which creature, s into it; null: none. @type {{m:import('./monsters.js').Mon, t:number} | null} */
    this.cast = null;
    /** The creature that bears her mark (one at a time), or null. @type {import('./monsters.js').Mon | null} */
    this.mark = null;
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

  /** The chance that a card of this kind tames: its tier's (CARDS.tame), likelier with what she wears. */
  chance(kind) {
    return Math.min(1, CARDS.tame[tierIndex(SPECIES[kind].tier)] * (1 + this.sim.loot.bonus.tame + specK(this.sim.hero, 'tame'))); // (and the tracker's way: spec.js)
  }

  /** A creature she could cast the taming at now: of a kind she holds a card of, near her, in her sight, not hers already; or null. */
  tameable() {
    const h = this.sim.hero, cards = this.sim.loot.cards;
    let best = null, bd = PET.tame.r;
    if (h.dead || h.inCar) return null;
    for (const m of this.sim.monsters.near) {
      if (!this.mayTame(m) || !cards[m.kind] || m === this.mark) continue;
      const d = flat(m, h) - m.r;
      if (d < bd && this.sees(m)) (bd = d), (best = m);
    }
    return best;
  }

  // a creature that may be tamed at all: alive and not walking home (done with her: whole there), not a leader nor a
  // dungeon's warden or master (they keep their posts), not the room's (online: shared, nobody's to tame yet)
  mayTame(m) {
    return !m.dead && !m.gone && !m.back && !m.boss && !m.shared && !m.dummy && (m.grade || 0) < 3; // (a dummy of the drill line is no creature to tame)
  }

  // nothing stands between her and it
  sees(m) {
    const h = this.sim.hero, d = flat(m, h) || 1e-6;
    return this.sim.world.col.ray(h.x, h.z, (m.x - h.x) / d, (m.z - h.z) / d, d - m.r, true, h.y + 1) >= d - m.r;
  }

  // T: the taming begins at the creature by her she holds a card of; none, she is told why
  begin() {
    const sim = this.sim, h = sim.hero, m = this.tameable();
    if (m) return (this.cast = { m, t: 0 }), void sim.tell('tameCast', { name: beastOf(m.kind, m.sub).name, s: PET.tame.cast });
    // (why not: the creature by her bears her mark already, or she holds no card of its kind; or nobody is by her, in her sight)
    let near = null, bd = PET.tame.r;
    for (const o of h.dead || h.inCar ? [] : sim.monsters.near) if (this.mayTame(o) && flat(o, h) - o.r < bd) (bd = flat(o, h) - o.r), (near = o);
    // (online the creatures by her are the room's: nobody's to tame yet)
    if (!near && sim.monsters.near.some(o => o.shared && !o.dead && flat(o, h) - o.r < PET.tame.r)) return void sim.tell('tameOnline');
    const why = !near ? 'tameNone' : near === this.mark ? 'tameMarked' : !sim.loot.cards[near.kind] ? 'tameNoCard' : 'tameNone';
    sim.tell(why, near ? { name: beastOf(near.kind, near.sub).name } : {});
  }

  /** The cast goes on while she stands and the creature is near; done, the creature bears her mark. @param {import('./sim.js').Input} inp */
  casting(inp, dt) {
    const c = this.cast, sim = this.sim, h = sim.hero, m = c.m, name = beastOf(m.kind, m.sub).name;
    const moved = inp.mx || inp.mz || inp.jump || inp.attack || inp.dash || inp.roll || inp.spell || inp.use || inp.swap;
    if (moved || h.dead || h.inCar || !this.mayTame(m) || !sim.loot.cards[m.kind] || flat(m, h) - m.r > PET.tame.far) {
      this.cast = null;
      return void sim.tell('tameBroke', { name });
    }
    if ((c.t += dt) < PET.tame.cast) return;
    this.cast = null;
    this.mark = m; // (one at a time: the one marked before is let go, its card kept)
    sim.tell('tameMark', { name, chance: this.chance(m.kind) });
  }

  /**
   * A creature fell (loot.js drop, from monsters.js damage): if it bore her mark, its card is spent and luck decides.
   * Tamed, it is out of the monsters, her pet of the first level where it fell. @returns {boolean} tamed
   * @param {import('./monsters.js').Mon} m
   */
  tames(m) {
    if (m !== this.mark) return false;
    const sim = this.sim, name = beastOf(m.kind, m.sub).name;
    this.mark = null;
    sim.loot.spend(m.kind);
    if (this.random() >= this.chance(m.kind)) {
      sim.tell('tameFail', { name, left: sim.loot.cards[m.kind] || 0 });
      return false;
    }
    m.gone = true; // (hers now: no corpse, no loot)
    this.it = this.make(m.kind, m);
    sim.loot.sum(); // (its bond is hers from now)
    sim.tell('tamed', { name, pet: beastOf(this.it.kind, this.it.sub).name }); // (pet: what she has now: its kind small, whatever fell)
    return true;
  }

  // her mark fades from a creature that let her go (it walks home, whole there), is gone unfelled, or is no longer
  // where she is (MON.wake): the card is still hers
  fade() {
    const m = this.mark;
    if (!m || !(m.gone || m.back || flat(m, this.sim.hero) > MON.wake)) return;
    this.mark = null;
    this.sim.tell('tameLost', { name: beastOf(m.kind, m.sub).name });
  }

  /** A new pet of a kind, of the first level and so small (whatever form the creature it was had), where `at` is. @returns {PetBody} */
  make(kind, at) {
    const S = SPECIES[kind];
    /** @type {PetBody} */
    const p = {
      kind, x: at.x, y: at.y, z: at.z, yaw: at.yaw || 0, r: S.r, h: S.h, k: 1, form: 1, lvl: 1, xp: 0, hp: 1, max: 1, dmg: 0, swing: -1, cd: 0, hit: 0, down: 0,
      riding: false, sent: null, post: null, dash: false, strong: 1, leapt: -1, cds: {}, gap: 0, own: ownOf({ kind, lvl: 1 }), fx: null, moving: false, stuck: 0, gain: Infinity, detour: 0, side: 1,
    };
    this.grow(p);
    p.hp = p.max;
    return p;
  }

  // its form, its health and its blow by its level and its passive skills (its health keeps its share); what it gives her follows
  grow(p) {
    const S = SPECIES[p.kind], k = 1 + PET.perLvl * (p.lvl - 1), share = p.hp / p.max, form = formAt(p.lvl), sub = formSub(p.kind, form), F = FORMS.pet;
    Object.assign(p, { form, k: formSize(p.kind, form), r: S.r * formSize(p.kind, form), h: S.h * formSize(p.kind, form) });
    if (sub) p.sub = sub;
    else delete p.sub;
    p.own = ownOf(p);
    const h = this.sim.hero; // (the tracker's pet is stronger: spec.js)
    p.max = Math.round(S.hp * PET.hp * k * F.hp[form - 1] * (1 + p.own.hpK) * (1 + specK(h, 'petHp')));
    p.hp = p.max * share;
    p.dmg = S.dmg * PET.dmg * k * F.dmg[form - 1] * (1 + p.own.dmK) * (1 + specK(h, 'petDmg'));
    if (this.it === p) this.sim.loot.sum();
  }

  /** A kill near the pet (hers or its own): it learns, and may grow a level, and with a level may come a skill. */
  gain(m) {
    const p = this.it, sim = this.sim;
    if (!p || p.down || p.lvl >= PET.maxLvl || m.gone || flat(p, m) > PET.xp.share) return; // (gone as it fell: it was tamed, it is this pet)
    p.xp += TIER[m.tier].xp * (m.boss ? PET.xp.boss : 1);
    while (p.lvl < PET.maxLvl && p.xp >= xpFor(p.lvl)) {
      p.xp -= xpFor(p.lvl);
      p.lvl++;
      const was = p.form;
      this.grow(p);
      sim.tell('petLvl', { lvl: p.lvl });
      if (p.form !== was) sim.tell('petGrew', { name: formName(p.kind, p.form), form: p.form }); // (it has grown up: bigger, stronger, another tint)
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
      if (m) return void (((p.sent = m), (p.post = null)), sim.tell('petAttack', { name: beastOf(m.kind, m.sub).name }));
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

  /** One step: the taming (T), her order, then the pet itself. @param {import('./sim.js').Input} inp */
  step(inp, dt) {
    if (inp.tame && !this.cast) this.begin();
    else if (this.cast) this.casting(inp, dt); // (T again goes on with it)
    this.fade();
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
      // (a hair's breadth is at her heel: far from the map's middle the sum of its steps ends 1e-13 m short, and it would walk on the spot for good)
      if (flat(p, to) > near + 1e-6) goTo(sim.world, p, to.x, to.z, Math.min(speed, (flat(p, to) - near) / dt), dt);
      return;
    }
    const dx = foe.x - p.x, dz = foe.z - p.z, d = Math.hypot(dx, dz) || 1e-6, reach = (S.shot ? S.range : S.range * p.k + foe.r); // (a blow's reach grows with its body, as a creature's: monsters.js make)
    const level = Math.abs(foe.y - p.y) < MON.level * foe.k;
    const open = sim.world.col.ray(p.x, p.z, dx / d, dz / d, d, true, p.y + 0.6) >= d, clear = !S.shot || open;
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
