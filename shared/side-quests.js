// Her side tasks (config/quests.js SIDES), beside her main ones (quests.js): offered by the people of the places
// (NPCS), several at once. She walks up to a person and presses F (Sim.step: before her car): he takes back a task
// that is ready, or offers her one, or tells her how hers goes, or just talks. Four sorts: fell so many creatures of
// some kinds (near a place, or anywhere), bring a thing that lies at a place (F picks it up), take a thing to another
// person, reach a place. Only in a game where her tasks are given (quests.js on: her level counts, the map has the
// places), and only once she has done the first of her main tasks (SIDE.main).
// What happens is told (`sim.tell`): 'sideNew' (taken), 'sideGot' (one more felled, a thing picked up), 'sideReady'
// (to be handed in), 'sideDone' (handed in; then 'xp' and what she is given), 'sideWait' (asked how it goes),
// 'sideChat' (a person with nothing to give), 'sideFull' (she has SIDE.most already). The words, the talks and the
// marks over the people's heads are the page's (client/side-words.js, quest-view.js, npc-view.js); the Sim says which
// task and which person (`q`, `by`). Kept between visits with her main task (save.js; online server/players.js).
// Online the room steps her game as it does alone: her F is her key (her page foresees it), a creature felled for a
// task is counted by the room for every player who struck it (progress.js killed), and her page takes where she is
// in them from its snapshots (`side`, sent when it changes: client/link.js). A task's card and thing are given online
// by the room (`late`: her key's step only notes the task, `owed`; the room gives, so her page hears of the gift as
// news and never rolls a thing of its own).
import { SIDES, SIDE, NPCS } from './config/quests.js';
import { HERO } from './config/core.js';
import { MAX_LEVEL } from './config/progress.js';
import { SPECIES } from './config/bestiary.js';
import { placeOf, thingAt } from './quest-places.js';
import { need, gainXp } from './progress.js';
import { rng } from './noise.js';

const GOT = 1e6; // the most a record may say she has of a task (more is no record the game wrote)
const lives = new WeakMap(); // the map → whether a task's creatures live within its reach, by its id (the map never changes)
/** Does a pack of a kill task's kinds live within its reach (its `near` place, r m)? Worked out once for a map. */
function livesNear(W, q) {
  let all = lives.get(W);
  if (!all) lives.set(W, (all = new Map()));
  if (!all.has(q.id)) {
    const p = q.near && placeOf(W, q.near);
    all.set(q.id, !q.kill || (!!p && (W.packs || []).some(k => q.kill.includes(k.kind) && !k.dummy && (k.x - p.x) ** 2 + (k.z - p.z) ** 2 <= q.r * q.r)));
  }
  return all.get(q.id);
}
const BY_ID = new Map(SIDES.map((q, i) => [q.id, i]));
/** What a side task asks: 'kill', 'bring', 'find' or 'deliver'. @param {typeof SIDES[number]} q */
export const sortOf = q => (q.kill ? 'kill' : q.bring ? 'bring' : q.find ? 'find' : 'deliver');
/** Whom it is handed in to. */
export const handTo = q => q.to || q.by;
/** Is it done, to be handed in? @param {typeof SIDES[number]} q @param {number} got */
export const isReady = (q, got) => (q.kill ? got >= q.n : q.bring || q.find ? got >= 1 : true);

/**
 * Where she is in her side tasks as a record keeps it ({on: [[id, got]...], done: [id...]}: the browser's, save.js;
 * the server's, players.js): a clean copy, or null (its shape is not what the game could have written). A task the
 * game no longer has is left out, not the record refused: her other tasks and all the rest of her record stay hers.
 * @param {unknown} o @returns {{on:[string, number][], done:string[]} | null}
 */
export function readSide(o) {
  const s = /** @type {any} */ (o);
  if (!s || typeof s !== 'object' || !Array.isArray(s.on) || !Array.isArray(s.done) || s.on.length > SIDES.length || s.done.length > SIDES.length) return null;
  if (!s.on.every(e => Array.isArray(e) && e.length === 2 && typeof e[0] === 'string' && Number.isInteger(e[1]) && e[1] >= 0 && e[1] <= GOT)) return null;
  if (!s.done.every(id => typeof id === 'string')) return null;
  const done = [...new Set(s.done.filter(id => BY_ID.has(id)))];
  const on = s.on.filter(([id], i) => BY_ID.has(id) && !done.includes(id) && s.on.findIndex(e => e[0] === id) === i).slice(0, SIDE.most);
  return { on: on.map(([id, got]) => /** @type {[string, number]} */ ([id, got])), done };
}
/** No side task taken, none done. */
export const noSide = () => ({ on: /** @type {[string, number][]} */ ([]), done: /** @type {string[]} */ ([]) });

/**
 * Her side tasks as they go on the wire (protocol.js SideWire): the ones she has, each its place in SIDES and how far
 * she is in it, flat; and the ones handed in, by their place. @param {{on:{id:string, got:number}[], done:string[]}} S
 * @returns {[number[], number[]]}
 */
export const sideWire = S => [S.on.flatMap(t => [BY_ID.get(t.id), t.got]), S.done.map(id => BY_ID.get(id))];

export class SideQuests {
  /** @param {import('./sim.js').Sim} sim @param {import('./quests.js').Quests} main  her main tasks */
  constructor(sim, main) {
    this.sim = sim;
    this.main = main;
    /** The side tasks she has, in the order she took them, and how far she is in each. @type {{id:string, got:number}[]} */
    this.on = [];
    /** The ones she has handed in. @type {string[]} */
    this.done = [];
    this.late = false; // online: a task's card and thing are given by the room, not in her key's step (rivals.js arena)
    /** The tasks handed in whose card and thing the room is to give. @type {string[]} */
    this.owed = [];
    this.luck = rng(sim.world.seed ^ SIDE.luck); // (the things they give: a stream of their own, so no other system's luck shifts)
  }

  /** The record of them (save.js, players.js). */
  save() {
    return { on: this.on.map(t => /** @type {[string, number]} */ ([t.id, t.got])), done: [...this.done] };
  }
  /** A record taken back (readSide's clean copy). @param {{on:[string, number][], done:string[]}} s */
  load(s) {
    this.on = s.on.map(([id, got]) => ({ id, got }));
    this.done = [...s.done];
  }
  /** The wire's word taken (client/link.js): the server's, before her keys are played again. @param {[number[], number[]]} w */
  fromWire(w) {
    this.on = [];
    for (let i = 0; i + 1 < w[0].length; i += 2) if (SIDES[w[0][i]]) this.on.push({ id: SIDES[w[0][i]].id, got: w[0][i + 1] });
    this.done = w[1].filter(i => SIDES[i]).map(i => SIDES[i].id);
  }

  /** Are side tasks given in this game now? */
  open() {
    return this.main.on() && this.main.i >= SIDE.main;
  }
  /** A task by its id. */
  task(id) {
    return SIDES[BY_ID.get(id)];
  }
  /** Can this task be had on this map: its people are somewhere, its places are there, and its creatures live within its reach. */
  can(q) {
    const W = this.sim.world, M = this.main, p = q.near || q.bring || q.find;
    return !!M.who(q.by) && (!q.to || !!M.who(q.to)) && (!p || !!placeOf(W, p)) && (!q.bring || !!thingAt(W, q.bring)) && (!q.again || livesNear(W, q));
  }
  /** The tasks a person offers her now, in their order (none while she has SIDE.most). @param {string} key */
  offers(key) {
    const h = this.sim.hero;
    if (!this.open()) return [];
    return SIDES.filter(q => q.by === key && h.lvl >= q.lv[0] && h.lvl <= q.lv[1] && !this.done.includes(q.id) && !this.on.some(t => t.id === q.id) && (q.after || []).every(id => this.done.includes(id)) && this.can(q));
  }
  /** The tasks she may hand in to a person now. @param {string} key */
  ready(key) {
    return this.on.filter(t => {
      const q = this.task(t.id);
      return handTo(q) === key && isReady(q, t.got);
    });
  }
  /**
   * What a person has for her, for the mark over his head: '?' a task to hand in to him, '!' a task to offer, '' none.
   * @param {string} key
   */
  mark(key) {
    if (!this.open()) return '';
    return this.ready(key).length ? '?' : this.offers(key).length && this.on.length < SIDE.most ? '!' : '';
  }

  /**
   * Where each of her side tasks leads her now: the thing to pick up, the place to reach, the place (or the nearest
   * pack of the kinds) to fell them at, or the person to hand it in to. @returns {{id:string, x:number, z:number}[]}
   */
  targets() {
    if (!this.open()) return [];
    const W = this.sim.world, h = this.sim.hero, out = [];
    for (const t of this.on) {
      const q = this.task(t.id);
      let g = null;
      if (isReady(q, t.got)) g = this.main.who(handTo(q));
      else if (q.bring) g = thingAt(W, q.bring);
      else if (q.find) g = placeOf(W, q.find);
      else if (q.near) g = placeOf(W, q.near);
      else {
        let bd = Infinity;
        for (const p of W.packs || []) {
          const d = (p.x - h.x) ** 2 + (p.z - h.z) ** 2;
          if (q.kill.includes(p.kind) && !p.dummy && d < bd) (g = p), (bd = d); // (a dummy of the drill line is felled for nothing)
        }
      }
      if (g) out.push({ id: q.id, x: g.x, z: g.z });
    }
    return out;
  }

  /** Every step: a place of a task to reach, reached (on foot or in her car). */
  step() {
    if (!this.open()) return;
    const h = this.sim.hero, W = this.sim.world;
    if (h.dead) return;
    for (const t of this.on) {
      const q = this.task(t.id);
      if (!q.find || t.got) continue;
      const p = placeOf(W, q.find);
      if (p && (p.x - h.x) ** 2 + (p.z - h.z) ** 2 <= q.r * q.r) (t.got = 1), this.sim.tell('sideReady', { q: q.id });
    }
  }

  /** A creature fell to her or to her pet (progress.js killed; online, one of the room's she struck). @param {{kind:string, x?:number, z?:number}} m */
  felled(m) {
    if (!this.open()) return;
    const W = this.sim.world, h = this.sim.hero;
    for (const t of this.on) {
      const q = this.task(t.id);
      if (!q.kill || !q.kill.includes(m.kind) || t.got >= q.n) continue;
      if (q.near) {
        const p = placeOf(W, q.near), x = m.x ?? h.x, z = m.z ?? h.z; // (where it fell; a creature with no place: where she is)
        if (!p || (p.x - x) ** 2 + (p.z - z) ** 2 > q.r * q.r) continue;
      }
      t.got++;
      this.sim.tell(t.got >= q.n ? 'sideReady' : 'sideGot', { q: q.id, got: t.got, of: q.n });
    }
  }

  /**
   * F, on foot: a thing of a task within reach is picked up, or the person within reach is talked to. True: F did
   * that (her car is not asked); false: nobody and nothing here.
   */
  use() {
    const h = this.sim.hero, { thing, n } = this.reach();
    if (thing) {
      thing.got = 1;
      this.sim.tell('sideGot', { q: thing.id, got: 1, of: 1 });
      this.sim.tell('sideReady', { q: thing.id });
      return true;
    }
    if (!n) return false;
    h.yaw = Math.atan2(n.x - h.x, n.z - h.z); // (she turns to him: the talk begins, client/talk-scene.js)
    h.vx = h.vz = 0;
    if (!this.open()) return this.sim.tell('sideChat', { by: n.key, early: 1 }), true; // (she has not spoken with the elder yet)
    const back = this.ready(n.key)[0];
    if (back) return this.hand(back, n.key), true;
    const offer = this.offers(n.key)[0];
    if (offer && this.on.length >= SIDE.most) return this.sim.tell('sideFull', { by: n.key }), true;
    if (offer) {
      this.on.push({ id: offer.id, got: 0 });
      this.sim.tell('sideNew', { q: offer.id, by: n.key });
      return true;
    }
    const mine = this.on.find(t => this.task(t.id).by === n.key);
    this.sim.tell(mine ? 'sideWait' : 'sideChat', mine ? { q: mine.id, by: n.key } : { by: n.key });
    return true;
  }

  /**
   * What F would do now, on foot: a task's thing within reach (picked up first), or the person nearest within reach.
   * @returns {{thing:{id:string, got:number} | null, n:{key:string, x:number, y:number, z:number} | null}}
   */
  reach() {
    const h = this.sim.hero, W = this.sim.world, none = { thing: null, n: null };
    if (!this.main.on() || h.inCar || h.air || h.dead) return none;
    if (this.open())
      for (const t of this.on) {
        const q = this.task(t.id), at = q.bring && !t.got && thingAt(W, q.bring);
        if (at && Math.hypot(at.x - h.x, at.z - h.z) <= SIDE.pick && Math.abs(at.y - h.y) < HERO.h) return { thing: t, n: null };
      }
    let n = null, nd = SIDE.talk;
    for (const key in NPCS) {
      const p = this.main.who(key), d = p ? Math.hypot(p.x - h.x, p.z - h.z) : Infinity;
      if (d < nd && Math.abs(p.y - h.y) < HERO.h) (n = p), (nd = d);
    }
    return { thing: null, n };
  }
  /** May F talk or pick up now? The page shows the hint by it. @returns {'talk' | 'pick' | null} */
  canUse() {
    const r = this.reach();
    return r.thing ? 'pick' : r.n ? 'talk' : null;
  }

  // a task handed in: it is done, and she is given her reward
  hand(t, key) {
    const q = this.task(t.id), h = this.sim.hero;
    this.on.splice(this.on.indexOf(t), 1);
    if (!q.again) this.done.push(q.id); // (a task that comes back is never kept as done: it is offered again)
    this.sim.tell('sideDone', { q: q.id, by: key });
    const lvl = Math.min(Math.max(h.lvl, q.lv[0]), q.lv[1]);
    if (q.xp && h.lvl < MAX_LEVEL) gainXp(this.sim, Math.round(need(lvl) * q.xp));
    if (this.late) this.owed.push(q.id);
    else this.give(q.id);
  }

  /** The card and the thing of a task handed in are hers. @param {string} id */
  give(id) {
    const q = this.task(id), h = this.sim.hero, L = this.sim.loot;
    if (!q) return;
    if (q.card && SPECIES[q.card]) L.card(q.card);
    if (q.thing) {
      const own = L.random;
      L.random = this.luck; // (the thing is rolled by the tasks' own luck: the drops' stream is not shifted)
      try {
        L.take(L.roll(q.thing, h.lvl));
      } finally {
        L.random = own;
      }
    }
  }
}
