// Her tasks as the auto-battle does them (shared/autobattle.js): the step of a task she goes to now, and the tasks she
// cannot do, each with why (the page says so: client/autobattle.js). It reads the tasks only as every page does: her
// main ones (shared/quests.js: the elder's chain) and her side ones (shared/side-quests.js: the people's, the stops'
// hosts', the town's walking people's; config/quests.js NPCS, SIDES), by their sorts (kill, bring, find, deliver),
// their places (quest-places.js) and where a person is now (quests.js who), so a
// person or a task of a new settlement is done the same way with no word here. A sort it does not know it says so.
// A step:
//   go     to a place on foot (her main task's person: walking up to him is the task)
//   talk   to a person, F by him: he takes back a task that is ready, or gives her one he offers
//   pick   to a task's thing, F by it
//   find   to a task's place, within its round
//   kill   the task's creatures round its place, or at the pack of its kinds nearest her (her focus only: else her
//          hunts merely prefer them: `kinds`)
// Her focus (a task pressed in the journal, as MID's): only its steps, until it is handed in.
// No luck, no clock: her tasks and the map.
import { AUTOBATTLE } from './config/autobattle.js';
import { NPCS, SIDE } from './config/quests.js';
import { SPEC_BY } from './config/classes.js';
import { placeOf, thingAt } from './quest-places.js';
import { handTo, isReady, sortOf } from './side-quests.js';
import { mayChoose } from './spec.js';
import { BOT } from './config/bot.js';
import { sees } from './progress.js';
import { bossPack, landOpen, ringNear } from './autobattle-safe.js';

const T = AUTOBATTLE.task;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const SORTS = new Set(['kill', 'bring', 'find', 'deliver']); // (the sorts of side task she knows how to do)

/**
 * @typedef {{kind:'go'|'talk'|'pick'|'find'|'kill', key:string, task:string, at:{x:number, y?:number, z:number}, near:number, press:boolean, name:string, who?:string, offer?:string, kinds?:string[], r?:number}} Step
 *   key: the task's ('main:wolves', 'side:goat'), task: its id; at, near: where she goes and how near; press: F there;
 *   name: what the place is (a person's key, a task's place); kinds, r: a kill's creatures and how far round `at`
 * @typedef {{kind:'main'|'side'|'spec', id:string}} Focus  a task pressed in the journal
 */
export const keyOf = f => `${f.kind}:${f.id}`;

export class Tasks {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** The tasks given up for this run, and why ('way', 'land', 'ring', 'window', 'none', 'sort'). @type {Map<string, string>} */
    this.skip = new Map();
    /** Her level as each was given up (a main task is tried again at her next level: mainStep). @type {Map<string, number>} */
    this.skipAt = new Map();
    /** What she has found she cannot do, for the page, in turn. @type {{key:string, why:string}[]} */
    this.cant = [];
  }
  /** A task she cannot do: given up for this run, said once. */
  giveUp(key, why) {
    if (this.skip.has(key)) return;
    this.skip.set(key, why);
    this.skipAt.set(key, this.sim.hero.lvl);
    this.cant.push({ key, why });
  }

  /**
   * The step to do now: her focus's, else the nearest of what is to be done (a task to hand in, her main task's
   * person, a task's thing or place, a person who offers a task) within her reach now: within AUTOBATTLE.task `walk`
   * m while her stay is on, `far` m when it is over; but her errands only while she has time for them (`left` s:
   * AUTOBATTLE.errands), and a task that comes back (a bounty) only by her (`pass` m; the stay over: `walk` m), taken
   * only where its creatures are those she hunts anyway (round `at`, where she stays: with no stay, none); null: none.
   * @param {Focus | null} focus
   * @param {{over?:boolean, left?:number, at?:{x:number, z:number} | null}} [o]
   */
  step(focus, { over = true, left = Infinity, at = null } = {}) {
    if (focus) return this.focusStep(focus);
    const sim = this.sim, Q = sim.quests, S = Q.side, h = sim.hero, out = [], E = AUTOBATTLE.errands;
    if (!Q.on()) return null;
    const q = Q.now;
    if (q && q.go) out.push(this.mainStep(q));
    // (her main thread's chapter of kills, when its creatures round its town are of her level: hunted there, so her
    // thread leads her on from town to town; out of her level (over it, or AUTOBATTLE.chapter.low under), it waits for
    // the hand, or her focus)
    if (q && q.kill && q.near && this.hunted(q, placeOf(sim.world, q.near), AUTOBATTLE.chapter.low)) out.push(this.mainStep(q));
    if (left > 0) {
      if (S.open()) for (const t of S.on) out.push(this.sideStep(t, false));
      // (the people who offer her a task, while she has room for one more)
      if (S.open() && S.on.length < SIDE.most)
        for (const key in NPCS) {
          const offer = S.offers(key).find(o => SORTS.has(sortOf(o)) && !this.skip.has('side:' + o.id) && (!o.again || (!!at && this.hunted(o, at)))), n = offer && Q.who(key);
          if (n && flat(n, h) < T.offer) out.push(this.check({ kind: 'talk', key: 'side:' + offer.id, task: offer.id, at: n, near: SIDE.talk * 0.8, press: true, name: key, who: key, offer: offer.id }));
        }
    }
    const again = s => !s.key.startsWith('main:') && !!(/** @type {{again?: boolean}} */ (S.task(s.task) || {}).again);
    const reach = s => (again(s) ? (over ? T.walk : E.pass) : over ? T.far : T.walk);
    let best = null;
    const mine = s => s.kind !== 'kill' || s.key.startsWith('main:'); // (a side task's kills are her focus's only: a bounty is taken by its stay)
    for (const s of out) if (s && mine(s) && flat(s.at, h) <= reach(s) && (!best || flat(s.at, h) < flat(best.at, h))) best = s;
    return best;
  }

  /**
   * Are a task's creatures those she hunts anyway round a place: a pack of its kinds of her level (as her hunts choose
   * them: not under AUTOBATTLE.stay.low levels, not over BOT.dare), within AUTOBATTLE.stay.near m of it and within the
   * task's round? @param {any} q @param {{x:number, z:number}} at
   */
  hunted(q, at, low = AUTOBATTLE.stay.low) {
    const sim = this.sim, W = sim.world, h = sim.hero, place = q.near && placeOf(W, q.near);
    if (!q.kill) return true;
    return (W.packs || []).some(p => q.kill.includes(p.kind) && p.y === undefined && !p.dummy && !p.test && !bossPack(p) && sees(sim, p.tier) && p.lv >= h.lvl - low && p.lv <= h.lvl + BOT.dare && flat(p, at) < AUTOBATTLE.stay.near && (!place || flat(p, place) < q.r) && landOpen(sim, p.x, p.z));
  }

  /** Her focus's step; null: it is done or gone (the director ends it), or she cannot do it (given up, said). @param {Focus} f */
  focusStep(f) {
    const sim = this.sim, Q = sim.quests, S = Q.side, key = keyOf(f);
    if (this.skip.has(key)) return null;
    if (f.kind === 'spec') return void this.giveUp(key, 'window'), null; // (her way is a choice only she makes, at the elder)
    if (f.kind === 'main') {
      const q = Q.now;
      return q && q.id === f.id ? this.mainStep(q) : null;
    }
    const t = S.on.find(o => o.id === f.id);
    return t ? this.sideStep(t, true) : null;
  }

  // her main task's step: to its person (or place); its creatures (a kill: her focus only)
  mainStep(q) {
    const sim = this.sim, key = 'main:' + q.id;
    // (given up, as a side task is: else she chose it, gave it up and chose it again, without end; but only until her
    // next level: the way there may go through a land her level opens then, and her main thread must go on)
    if (this.skip.has(key)) {
      if (this.skipAt.get(key) === sim.hero.lvl) return null;
      this.skip.delete(key);
    }
    if (q.go) {
      const at = (q.who && sim.quests.who(q.who)) || sim.quests.target();
      return at ? this.check({ kind: 'go', key, task: q.id, at, near: q.r * 0.6, press: false, name: q.who || q.go, who: q.who }) : (this.giveUp(key, 'way'), null);
    }
    const p = sim.quests.target();
    return p ? this.check({ kind: 'kill', key, task: q.id, at: p, near: 0, press: false, name: p.kind, kinds: q.kill, r: AUTOBATTLE.stay.near }) : (this.giveUp(key, 'none'), null);
  }

  // a side task's step: hand it in, or its thing, its place, its creatures (a kill: only when it is her focus)
  sideStep(t, focus) {
    const sim = this.sim, W = sim.world, S = sim.quests.side, q = S.task(t.id), key = 'side:' + t.id;
    if (!q || this.skip.has(key)) return null;
    if (!SORTS.has(sortOf(q))) return void this.giveUp(key, 'sort'), null;
    if (isReady(q, t.got)) {
      const who = handTo(q), n = sim.quests.who(who);
      if (!n) return void this.giveUp(key, 'way'), null;
      // (the elder, when he would first offer her the ways: a task ready for him is taken first, spec.js offerWays)
      if (who === SPEC_BY && mayChoose(sim.hero) && !S.ready(SPEC_BY).length) return void this.giveUp(key, 'window'), null;
      return this.check({ kind: 'talk', key, task: q.id, at: n, near: SIDE.talk * 0.8, press: true, name: who, who });
    }
    if (q.bring) {
      const at = thingAt(W, q.bring);
      return at ? this.check({ kind: 'pick', key, task: q.id, at, near: SIDE.pick * 0.7, press: true, name: q.bring }) : (this.giveUp(key, 'way'), null);
    }
    if (q.find) {
      const at = placeOf(W, q.find);
      return at ? this.check({ kind: 'find', key, task: q.id, at, near: q.r * 0.6, press: false, name: q.find }) : (this.giveUp(key, 'way'), null);
    }
    if (!focus) return null;
    // (her focus's creatures: round its place, or at the pack of its kinds nearest her)
    const place = q.near && placeOf(W, q.near), h = sim.hero;
    let at = place, r = place ? q.r : AUTOBATTLE.stay.near;
    if (!at) for (const p of W.packs || []) if (q.kill.includes(p.kind) && !p.dummy && (!at || flat(p, h) < flat(at, h))) at = p;
    return at ? this.check({ kind: 'kill', key, task: q.id, at, near: 0, press: false, name: q.near || q.kill[0], kinds: q.kill, r }) : (this.giveUp(key, 'none'), null);
  }

  // a step she may go to: its place in a land open to her and clear of the rings' keep (else it is given up, said)
  check(s) {
    const W = this.sim.world;
    if (!landOpen(this.sim, s.at.x, s.at.z)) return void this.giveUp(s.key, 'land'), null;
    if (s.kind !== 'kill' && ringNear(W, s.at.x, s.at.z, s.press ? 1 : -s.near)) return void this.giveUp(s.key, 'ring'), null;
    return s;
  }

  /** Is a step still to be done? (F taken, a thing picked up, a place reached, a task handed in: no) @param {Step} s */
  still(s) {
    const sim = this.sim, Q = sim.quests, S = Q.side;
    if (s.key.startsWith('main:')) return !!Q.now && Q.now.id === s.task;
    if (s.offer) return S.on.length < SIDE.most && S.offers(s.who).some(q => q.id === s.offer);
    const t = S.on.find(o => o.id === s.task), q = t && S.task(t.id);
    if (!t) return false;
    if (s.kind === 'talk') return true;
    return s.kind === 'kill' ? !isReady(q, t.got) : !t.got;
  }

  /**
   * Has her focus ended: 'done' (handed in, her main task past it), 'gone' (not hers any more), or '' (still on)?
   * @param {Focus} f
   */
  ended(f) {
    const Q = this.sim.quests, S = Q.side;
    if (f.kind === 'main') return !Q.now || Q.now.id !== f.id ? 'done' : '';
    if (f.kind === 'side') return S.on.some(t => t.id === f.id) ? '' : S.done.includes(f.id) || /** @type {{again?: boolean}} */ (S.task(f.id) || {}).again ? 'done' : 'gone'; // (a task that comes back is never kept as done: handed in, it is no more hers)
    return '';
  }

  /**
   * The creatures her tasks want felled now, for her hunts' choice: her main task's kinds anywhere, a side task's kinds
   * round its place (or anywhere). @returns {{kinds:string[], x?:number, z?:number, r?:number}[]}
   */
  kinds() {
    const sim = this.sim, Q = sim.quests, S = Q.side, out = [];
    if (!Q.on()) return out;
    const q = Q.now;
    if (q && q.kill) out.push({ kinds: q.kill });
    if (S.open())
      for (const t of S.on) {
        const s = S.task(t.id), place = s && s.kill && !isReady(s, t.got) && s.near ? placeOf(sim.world, s.near) : null;
        if (s && s.kill && !isReady(s, t.got)) out.push(place ? { kinds: s.kill, x: place.x, z: place.z, r: s.r } : { kinds: s.kill });
      }
    return out;
  }
}
