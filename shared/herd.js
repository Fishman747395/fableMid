// The creatures of the game online: one world of them for all the players, the room's (server/room.js). They are the
// creatures of the game alone (monsters.js: the same packs at the same places from the same seed, the same fight, the
// same tricks), with the players in her place: a creature goes for the nearest player it sees and keeps that one, by
// her number, until she falls, hides or leads it too far from home; whoever strikes it, it goes for.
// Why the same class and not a copy? A rule of the fight changed there is changed here: `Herd` only answers the few
// questions that were asked of «her» (who is near, whom to go for, whom a blow falls on) for many.
// Nothing of a player's is here: a creature's blow is dealt in the struck one's own game (life.js hurtHero: her
// armour, her dodge, the peace after her rising), a player's blow comes from her game as a note (rivals.js `out`).
// A player whose level has not opened a creature's tier is not there for it, nor it for her (progress.js): it does not
// live for her nearness, goes for her, strikes her or is sent to her. Every player who struck a creature that falls
// gets its experience (the room gives it: server/room.js).
// What a creature leaves is each striker's own, rolled in her game by the room (loot.js drop). Not online yet:
// invasions, pets and taming.
import { HERO, NET } from './config/core.js';
import { MON } from './config/bestiary.js';
import { Monsters, leashOf, aggroOf } from './monsters.js';
import { inDungeon } from './dungeons.js';
import { hurtHero } from './life.js';
import { opens } from './progress.js';
import { sameStorey } from './storeys.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const SEEN = []; // (seen()'s scratch: not the room's state)
const GRID = new WeakMap(); // (a herd → its creatures by cells, sightGrid(): not the room's state)
// what the Sim's systems are asked by the creatures of the game alone, and are not online (no pets, no drops, no invasions)
const NONE = { it: null, hidden: () => false, gain() {}, hurt() {}, drop() {}, fell() {} };

/**
 * A player, as the creatures see her: her number and her game.
 * @typedef {{id:number, sim:import('./sim.js').Sim}} Seen
 *
 * A creature as a body in a player's game (rivals.js): what her blows ask of what they strike, and what the page says
 * of it. Its number is the creature's with a minus (a player's is over 0: an arrow remembers whom it has met).
 * @typedef {{id:number, shared:true, kind:string, tier:string, lv:number, x:number, y:number, z:number, yaw:number, r:number, h:number, k:number, hp:number, max:number, dead:number, gone:boolean, boss:false, foe:any, ail:import('./monsters.js').Mon['ail'], grade:number}} Beast
 */

/** @param {import('./monsters.js').Mon} m @param {{x:number, y:number, z:number}} at  where it is put @returns {Beast} */
export const beastBody = (m, at) => ({ id: -m.id, shared: true, kind: m.kind, tier: m.tier, lv: m.lv, x: at.x, y: at.y, z: at.z, yaw: m.yaw, r: m.r, h: m.h, k: m.k, hp: m.hp, max: m.max, dead: m.dead, gone: m.gone, boss: false, foe: m.foe, ail: m.ail, grade: m.grade, ...(m.dummy ? { dummy: true } : {}) });

export class Herd extends Monsters {
  /** @param world  the map (island.js loadMap) */
  constructor(world) {
    // (in the Sim's place: the map, and nobody's pet, loot or invasion; `hero` is whoever strikes, while her blow is dealt)
    const host = { world, tick: 0, hero: { x: 0, y: 0, z: 0, safe: 0 }, pet: NONE, loot: NONE, raid: NONE, tell: (kind, data) => {} };
    super(/** @type {any} */ (host));
    this.host = host;
    host.tell = (kind, data) => this.tell(kind, data);
    /** The players, as the room has them this step. @type {Seen[]} */
    this.players = [];
    /** What the creatures did that is seen and heard (a trick wound up, a howl), with where and the creature's tier: the room tells those near whose level has opened it. @type {{kind:string, data:object, x:number, z:number, tier:string}[]} */
    this.told = [];
    /** Where each living creature was at the room's last steps, the newest last (NET.rewind), by its number. @type {Map<number, {k:number, x:number, y:number, z:number}[]>} */
    this.trails = new Map();
    /** The creatures felled since the room last looked: the number of who felled it, its kind, level, tier and grade, where it fell and its size (what it leaves falls by its body), a leader and one of a den marked, and every player who struck it. @type {{who:number, kind:string, lv:number, tier:string, grade:number, x:number, y:number, z:number, r:number, h:number, boss?:boolean, dun?:boolean, sub?:string, all:number[]}[]} */
    this.fallen = [];
    /** Who has struck each creature since it was last whole: its number → the players' numbers. @type {Map<number, Set<number>>} */
    this.strikers = new Map();
    /** The creature that is stepped now (what it tells is told from where it is). @type {import('./monsters.js').Mon | null} */
    this.now = null;
  }

  tell(kind, data = {}) {
    const m = this.now || { x: 0, z: 0, tier: 'D' };
    this.told.push({ kind, data, x: m.x, z: m.z, tier: m.tier });
  }

  /** A pack lives if any player whose level has opened its tier is near it; a fallen one is back only out of every player's sight. */
  wakes(p) {
    // (a plain loop: it is asked of every pack every step, and a function made for each ask is garbage the size of the island's packs a step)
    const far = p.wake || MON.wake;
    for (let i = 0; i < this.players.length; i++) {
      const h = this.players[i].sim.hero;
      if (Math.abs(p.x - h.x) <= far && Math.abs(p.z - h.z) <= far && (p.dummy || opens(h.lvl, p.tier))) return true;
    }
    return false;
  }

  /** Who wakes the packs: the players. */
  eyes() {
    return this.players.map(o => o.sim.hero);
  }

  watched(p) {
    for (let i = 0; i < this.players.length; i++) if (flat(p, this.players[i].sim.hero) <= (p.far || MON.far)) return true;
    return false;
  }

  /** A dungeon's creatures live while any player is in it. @param {import('./dungeons.js').Den} den */
  inDen(den) {
    const d = this.host.world.dungeons[den.d];
    return this.players.some(o => inDungeon(d, o.sim.hero));
  }

  bodies() {
    return this.players.filter(o => !o.sim.hero.dead).map(o => ({ who: o.id, b: o.sim.hero, tall: HERO.h, lvl: o.sim.hero.lvl }));
  }

  /** A creature's blow to a player: dealt in her own game. @param {any} who  her number */
  strike(who, dmg) {
    const p = this.players.find(o => o.id === who);
    if (p) hurtHero(p.sim, dmg);
  }

  /** (no cars online yet) */
  runOver() {}

  // The player a creature is after, or null: it keeps its foe while she can be fought and it is not led too far from
  // home; then, or calm, it goes for the nearest it sees (one just risen, or unseen, or under its tier's level, is no foe).
  foeOf(m) {
    const held = !m.home || flat(m, m.home) < leashOf(m), aggro = aggroOf(m);
    const fit = h => !h.dead && h.safe <= 0 && opens(h.lvl, m.tier);
    const mine = m.foe && this.players.find(o => o.id === m.foe);
    if (mine && held && fit(mine.sim.hero)) return mine.sim.hero;
    if ((m.foe && !held) || m.back || (!m.foe && m.stand !== null)) return (m.back = m.back || !!m.foe), (m.foe = null);
    let best = null, bd = aggro;
    for (const o of this.players) {
      const h = o.sim.hero;
      if (Math.abs(h.x - m.x) >= bd || Math.abs(h.z - m.z) >= bd) continue; // (further than the nearest yet on one axis: no nearer; asked of every creature of a room every step)
      const d = flat(m, h);
      if (fit(h) && h.unseen <= 0 && d < bd && Math.abs(h.y - m.y) < MON.level * 2 && sameStorey(this.host.world, m, h)) (bd = d), (best = o);
    }
    if (best) return (m.foe = best.id), best.sim.hero;
    if (m.foe) (m.foe = null), (m.back = !!m.home); // (its foe is gone, and nobody else is by: home)
    return null;
  }

  stepOne(m, dt) {
    this.now = m;
    super.stepOne(m, dt);
    this.now = null;
  }

  // (whole again at home: who struck it before has no part in its fall)
  idle(m, W, dt) {
    super.idle(m, W, dt);
    if (m.hp >= m.max && this.strikers.size) this.strikers.delete(m.id);
  }

  /**
   * One step of the room's creatures. @param {number} dt @param {number} k  the room's step that begins after it
   * @param {Seen[]} players
   */
  step(dt, k = 0, players = this.players) {
    this.players = players;
    this.host.tick = k;
    super.step(dt);
    for (const m of this.near) {
      let t = this.trails.get(m.id);
      if (!t) this.trails.set(m.id, (t = []));
      // (the oldest place let go is the newest's: a place a creature a step was garbage enough to be a tenth of the step)
      const at = t.length > NET.rewind ? /** @type {{k:number, x:number, y:number, z:number}} */ (t.shift()) : { k: 0, x: 0, y: 0, z: 0 };
      (at.k = k), (at.x = m.x), (at.y = m.y), (at.z = m.z);
      t.push(at);
    }
    // (the trails of those gone, and of the packs nobody is near any more: a creature with none is where it is; and
    // who struck those)
    if (this.trails.size > this.near.length || this.strikers.size > this.near.length) {
      const live = new Set(this.near.map(m => m.id));
      for (const id of this.trails.keys()) if (!live.has(id)) this.trails.delete(id);
      for (const id of this.strikers.keys()) if (!live.has(id)) this.strikers.delete(id);
    }
  }

  // The living creatures by cells of NET.sight m (their places in `near`): made once a list of them (after the herd's
  // step, or when it has changed), so that each player's game asks only the cells round her, not all of them
  // (sixteen players by four hundred creatures, every step). A creature thrown between two steps stays in its cell:
  // the cells round her are three of NET.sight wide.
  sightGrid() {
    const L = this.near;
    const was = GRID.get(this);
    if (was && was.of === L && was.n === L.length && was.k === this.host.tick) return was.cells;
    const cells = new Map();
    L.forEach((m, i) => {
      const key = Math.floor(m.x / NET.sight) * 65536 + Math.floor(m.z / NET.sight);
      (cells.get(key) || cells.set(key, []).get(key)).push(i);
    });
    GRID.set(this, { of: L, n: L.length, k: this.host.tick, cells });
    return cells;
  }

  /**
   * The creatures within NET.sight of a place, as bodies for a player's game: each where it was at the room's step
   * `k` (where her page drew it: the room's lag compensation, as for the players), as it is now otherwise. Only those
   * of the tiers her level `lvl` has opened: the others are not there for her.
   * @param {{x:number, z:number}} at @param {number} k @param {number} [lvl] @returns {Beast[]}
   */
  seen(at, k, lvl = Infinity) {
    const out = [], L = this.near, G = this.sightGrid(), cx = Math.floor(at.x / NET.sight), cz = Math.floor(at.z / NET.sight), I = SEEN;
    I.length = 0;
    for (let x = cx - 1; x <= cx + 1; x++) for (let z = cz - 1; z <= cz + 1; z++) for (const i of G.get(x * 65536 + z) || []) I.push(i);
    I.sort((a, b) => a - b); // (in the order of `near`, as every player's game had them)
    for (const n of I) {
      const m = L[n];
      if (Math.abs(m.x - at.x) > NET.sight || Math.abs(m.z - at.z) > NET.sight || !(m.dummy || opens(lvl, m.tier))) continue;
      const t = this.trails.get(m.id);
      let i = t ? t.length - 1 : -1;
      while (i > 0 && t[i].k > k) i--; // (the newest of its places not after that step; none so old: the oldest kept)
      out.push(beastBody(m, i < 0 ? m : t[i]));
    }
    return out;
  }

  /**
   * A blow to a creature by a player (`by`: her number, where the game alone has 'hero' or 'pet'): it goes for her, and
   * its pack with it; she is one of those who struck it; one felled is noted for the room (`fallen`).
   * @param {import('./monsters.js').Mon} m @param {any} by
   */
  damage(m, dmg, by, crit = false, kind = /** @type {any} */ ('slash')) {
    const p = this.players.find(o => o.id === by);
    if (p) this.host.hero = p.sim.hero; // (the blow is noted on the creature's side towards her)
    const foe = m.foe;
    const took = super.damage(m, dmg, by, crit, kind);
    // (a burn's bite is no blow: it does not take a creature off the one it is after, to and fro between two archers)
    if (kind === 'burn' && foe && !m.dead) m.foe = foe;
    if (took > 0) {
      const all = this.strikers.get(m.id) || new Set();
      this.strikers.set(m.id, all.add(by));
      if (m.dead && !m.dummy) this.fallen.push({ who: by, kind: m.kind, lv: m.lv, tier: m.tier, grade: m.grade, ...(m.worth === undefined ? {} : { worth: m.worth }), x: m.x, y: m.y, z: m.z, r: m.r, h: m.h, ...(m.boss && { boss: true }), ...(m.dun && { dun: true }), ...(m.sub && { sub: m.sub }), all: [...all] }), this.strikers.delete(m.id);
    }
    return took;
  }

  /**
   * What a player's game noted of her blows at a creature (rivals.js `out`) is done to the creature itself: the blow,
   * or what it lays on it (a burn, a slowing, a stun).
   * @param {Seen} p @param {import('./rivals.js').Blow} blow
   */
  take(p, blow) {
    const m = this.near.find(o => o.id === -blow.to);
    if (!m) return;
    if (blow.ail) this.afflict(m, /** @type {any} */ (blow.ail), blow.secs || 0, blow.dmg, /** @type {any} */ (p.id));
    else this.damage(m, blow.dmg, p.id, blow.crit, /** @type {any} */ (blow.kind));
  }
}
