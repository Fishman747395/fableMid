// The auto-battle: every player's own, played in her browser while the tab is open (the page's part, the key B and a
// phone's button, the line on the screen: client/autobattle.js), as MID's was. It is a player and nothing more: it reads
// her game as the page has it (alone, or online as the room last said it: client/link.js) and gives the keys of each
// step, the very keys a hand would; the Sim, the server and the wire know nothing of it. How she runs, fights, loots
// and drives is the stream's autopilot's (shared/autopilot.js, which this is); what she does is her own plan:
//   - a stay: she hunts round one place (the packs of her level within AUTOBATTLE.stay.near m of it) for
//     AUTOBATTLE.stay.secs s (the owner's 15 minutes), her loot after each hunt; then a move to another place of her
//     level, by car (or on foot, when no car comes and it is near), and a stay there;
//   - her tasks (shared/autobattle-tasks.js): a task to hand in, her main task's person, a task's thing or place, a
//     person who offers one; near ones at once, far ones when the stay is over, all of them (her main task's but) in
//     a share of the stay's time (AUTOBATTLE.errands); the town's bounties only where she hunts anyway, never a trip
//     of their own; a kill task's creatures preferred in her hunts. A task pressed in the journal (her focus) is the only one done until it is handed in; a fall on it
//     drops it; a task she cannot do she gives up and says why;
//   - on the trainee island, its lessons (shared/noob-player.js), but those only a hand does (the bag, the boss, the
//     ship);
//   - never what only a hand does (shared/autobattle-safe.js): no dungeon, no boss (one after her: she goes away from
//     it), no villa, no event (the road's happenings: fought off only when they come at her), no ring that takes her
//     elsewhere, no land whose tier her level has not opened; after a fall she hunts elsewhere, and dares no stronger
//     pack for a while;
//   - her bag and the smith (shared/autobattle-bag.js): a thing picked up that is better than what she wears is put
//     on, the rest under the colour the player chose is broken into cubes, and with cubes for a try she walks to a
//     smith near her and tries the things she wears;
//   - with a farm zone painted on the map (`setZone`; shared/autobattle-zone.js): only the hunt in it, and her loot; no
//     stay, no move, no task, no lesson, and never out of it.
// What it says (`notes`) and what it is at (`status`) the page words. No luck and no clock: the same game gives the
// same keys, step for step.
import { NO_INPUT } from './sim.js';
import { TICK, HERO } from './config/core.js';
import { MON } from './config/bestiary.js';
import { BOT } from './config/bot.js';
import { AUTOPILOT as A } from './config/autopilot.js';
import { AUTOBATTLE as B } from './config/autobattle.js';
import { Autopilot, areasOf } from './autopilot.js';
import { nearestRoad, route } from './autopilot-drive.js';
import { NoobPlayer } from './noob-player.js';
import { killXp, sees } from './progress.js';
import { SafeWays, guard, landGuard, handsOnly, bossPack, landOf, landOpen, ringNear, routeOpen, villaNear } from './autobattle-safe.js';
import { Tasks, keyOf } from './autobattle-tasks.js';
import { ENCHANT } from './config/enchant.js';
import { forge, newHand, smithFor, tidy } from './autobattle-bag.js';
import { farmOf, zoneFoe, zoneIn, zoneKeys, zoneLure, zoneNext, zoneWays } from './autobattle-zone.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const steps = s => Math.round(s / TICK);
// the lessons of the trainee island only a hand does: why (the page says it)
const BY_HAND = { wear: 'window', boss: 'boss', ship: 'map' };

/**
 * A place she may stay at: a town, a village or a stop of the map, and the packs round it she may hunt.
 * @typedef {{name:string, label?:string, x:number, z:number, packs:{lv:number, kind:string}[], walk?:boolean, wide?:boolean}} Place
 *   name: its own (label: the one the screen says, a land's); walk: to be walked to (move); wide: few packs of hers
 *   round it, her stay's hunts reach further (Stay)
 * @typedef {{x:number, z:number, name:string, label?:string, from:number, until:number, wide?:boolean, rec?:any}} Stay  wide: no pack of hers round it: the hunts' further round; rec: its note in `stays`
 */

const PLACES = new WeakMap();
/**
 * The places of a map she may stay at, and the packs round each she may hunt: its towns, villages and stops
 * (autopilot.js areasOf), and out in the lands far from those (the lands past the first zone have none) the
 * generator's packs, each a place named by its land. The developer's test field is no place to hunt
 * (config/test-packs.js: off before players come). Worked out once for a map. @returns {Place[]}
 */
export function placesOf(W) {
  let list = PLACES.get(W);
  if (list) return list;
  const P = A.drive.packs, ok = p => p.y === undefined && !p.dummy && !p.test && !bossPack(p);
  const packsBy = t => W.packs.filter(p => ok(p) && flat(p, t) < P).map(p => ({ lv: p.lv, kind: p.kind }));
  list = areasOf(W).map(t => ({ name: t.name, x: t.x, z: t.z, packs: packsBy(t) }));
  const n = {}; // (a land's places in turn: each its own name, «Красные каньоны · 3»; the screen says the land's: `label`)
  for (const p of W.packs) {
    if (p.layer || !ok(p) || list.some(t => flat(t, p) < B.move.min)) continue;
    const L = landOf(W, p.x, p.z), label = L ? L.name : '';
    list.push({ name: `${label} · ${(n[label] = (n[label] || 0) + 1)}`, label, x: p.x, z: p.z, packs: packsBy(p) });
  }
  PLACES.set(W, list);
  return list;
}

export class AutoBattle extends Autopilot {
  /**
   * @param {import('./sim.js').Sim} sim  her game (her class set, her level counting)
   * @param {{log?:(s:string) => void, talks?:boolean}} [o]  talks: she waits out the elder's talk herself (a game with no
   *   page: the page plays the talk and holds her keys meanwhile)
   */
  constructor(sim, o = {}) {
    super(sim, o);
    this.hopping = true; // (held where she is going: a jump, autopilot.js hop; the owner: «застревает — пусть прыгает»)
    this.ways = new SafeWays(sim.world, (x, z) => landOpen(sim, x, z));
    this.safe = this.ways; // her ways over the whole map (with a farm zone, inside it, `ways` are the zone's)
    /** @type {import('./autobattle-zone.js').Farm | null} the farm zone painted on the map: she hunts only in it */
    this.zone = null;
    this.tasks = new Tasks(sim);
    /** @type {Place[]} */
    this.places = placesOf(sim.world);
    /** @type {Stay | null} the place she hunts round, and the step its time is up */
    this.stay = null;
    this.outgrown = new Map(); // a place's name → the step until which it is not chosen again (a stay there had nothing of hers)
    /** Her stays, the newest last: where, from when (s) and her level, how long (s; -1: on), why it ended, s of her errands in it. @type {{name:string, x:number, z:number, at:number, lvl:number, secs:number, why:string, errand?:number}[]} */
    this.stays = [];
    /** @type {{x:number, z:number, until:number} | null} where she fell of late, and until when it is shunned */
    this.fell = null;
    /** @type {import('./autobattle-tasks.js').Focus | null} the task pressed in the journal */
    this.focus = null;
    /** @type {import('./autobattle-tasks.js').Step | null} her focus's creatures: her stay's hunts are of them only */
    this.want = null;
    this.lessons = sim.world.noob ? new NoobPlayer(sim, { keyed: true, read: B.lesson.read }) : null;
    /** What she says, for the page to word: {n, kind, ...}. @type {{n:number, kind:string, [more:string]:any}[]} */
    this.notes = [];
    this.said = 0; // how many notes there have been
    this.cantN = 0; // the tasks' «cannot» read into the notes
    this.away = new Set(); // the creatures she has said she goes away from
    this.counts = { stays: 0, moves: 0, walks: 0, steps: 0, focus: 0 }; // (the report)
    this.errand = 0; // s of her errands since her last stay began (AUTOBATTLE.errands)
    /** The colour (a tier 2..5) under which her hand breaks the things of her bag into cubes; 0: none (the player's choice: client/autobattle.js). */
    this.salvage = ENCHANT.under;
    this.hand = newHand(); // her hand on her bag and at the smith (autobattle-bag.js)
  }

  // the time of her errands (a step of a task but her main task's and her focus's) is counted against her stay's
  count() {
    super.count();
    const a = this.act;
    if (a && a.step && !this.focus && !a.step.key.startsWith('main:')) this.errand += TICK;
  }

  /** She says something (the page words it: client/autobattle.js). */
  say(kind, more = {}) {
    this.notes.push({ n: ++this.said, kind, ...more });
    if (this.notes.length > 20) this.notes.shift();
  }

  /**
   * The farm zone the player painted on the map (the brush's rounds, m; none or null: no zone, her usual life): from
   * now she hunts only in it. What she was at is left. @param {import('./farm-zone.js').Stamp[] | null} stamps
   */
  setZone(stamps) {
    const had = !!this.zone;
    this.zone = farmOf(this.sim, stamps);
    if (!had && !this.zone) return;
    this.endStay('zone');
    this.focus = this.want = this.act = null;
    if (had !== !!this.zone) this.say(had ? 'zoneOff' : 'zone'); // (painted on: not said again at every stroke)
  }

  /** Her keys for this step (once a step, before the game steps), made safe. @returns {import('./sim.js').Input} */
  take() {
    const l = this.zone ? null : this.lesson();
    if (this.zone) zoneWays(this);
    else if (this.ways !== this.safe) (this.ways = this.safe), (this.way = null);
    if (!l) {
      // (back from the lessons: the watchdog's marks anew, she has not been standing all that while)
      if (this.act && this.act.kind === 'lesson') (this.act.done = true), (this.mark = this.now()), (this.marks = [this.mark]);
      return tidy(this, zoneKeys(this, landGuard(this.sim, guard(this.sim, super.take()))));
    }
    if (!this.act || this.act.kind !== 'lesson') this.begin('lesson', { secs: Infinity, lesson: l.id });
    this.act.lesson = l.id;
    this.count();
    this.n++;
    // (a walk's way of a unit's length at most, as a hand's keys are: protocol.js readInput refuses a longer one)
    const out = this.lessons.take(), len = Math.hypot(out.mx, out.mz);
    return landGuard(this.sim, guard(this.sim, len > 1 ? { ...out, mx: out.mx / len, mz: out.mz / len } : { ...out }));
  }

  /** The trainee island's lesson she plays now (one a hand need not do), or null. */
  lesson() {
    const noob = this.sim.noob, l = this.lessons && noob.on() ? noob.now : null;
    if (!l) return null;
    if (BY_HAND[l.id]) return void this.tasks.giveUp('lesson:' + l.id, BY_HAND[l.id]), this.heard(), null;
    return l;
  }

  /** A task pressed in the journal: she does it (pressed again: she stops). Returns why she cannot ('' she will). */
  press(f) {
    if (this.zone) return 'zone'; // (only the farm while a zone is painted)
    if (this.focus && keyOf(this.focus) === keyOf(f)) return (this.focus = this.want = null), this.say('focusOff', { task: keyOf(f) }), '';
    this.tasks.skip.delete(keyOf(f)); // (pressed: tried anew, whatever this run gave up)
    this.focus = f;
    this.want = null;
    const s = this.tasks.step(f), why = s ? '' : this.tasks.skip.get(keyOf(f)) || 'gone';
    if (!s) this.focus = null;
    this.heard();
    if (s) this.counts.focus++, this.say('focus', { task: keyOf(f) }), (this.act = null); // (at once: what she was at is left, her loot too)
    return why;
  }

  // ---------------------------------------------------------------- what she does
  decide() {
    const sim = this.sim, h = sim.hero, W = sim.world;
    if (W.dunAt && W.dunAt(h.x, h.z)) return void (this.inDungeon || ((this.inDungeon = true), this.say('dungeon')), (this.inp = NO_INPUT));
    // (a task's step is timed by her way there: the time she fights, flees, rests or lies fallen is not counted)
    if (this.act && this.act.kind === 'task' && this.mode !== 'go') this.act.until += BOT.every;
    if (!h.dead && !h.inCar) {
      // (one only a hand fights after her: away from it; a fight by a ring: away from the ring first, her blows are kept off near it)
      const t = this.threats();
      if (t.length) {
        this.read();
        for (const m of t) if (!this.away.has(m.id)) this.away.add(m.id), this.say('away', { what: m.kind });
        return this.flee(t);
      }
      const ring = ringNear(W, h.x, h.z, B.rings.spells - B.rings.keep);
      if (ring && this.foes().length) {
        this.read();
        const a = yawTo(ring, h), d = ring.r + B.rings.spells + 4;
        this.goal = { x: ring.x + Math.sin(a) * d, z: ring.z + Math.cos(a) * d };
        return this.toward(this.goal, 2);
      }
      if (this.zone && zoneLure(this)) return;
    }
    super.decide();
  }

  // a boss after her, near (she goes away from it: shared/autobattle-safe.js handsOnly)
  threats() {
    const sim = this.sim, h = sim.hero;
    return sim.monsters.near.filter(m => !m.dead && !m.gone && !(/** @type {any} */ (m).player) && !m.dummy && this.after(m) && flat(m, h) < B.away && handsOnly(sim, m) === 'boss');
  }
  // the creatures she fights: the autopilot's, but none only a hand fights (the road's happening's: only one that has
  // come at her); with her focus on a kill, its kinds only (and those after her)
  foes() {
    const sim = this.sim, w = this.want;
    return super.foes().filter(m => {
      if (this.zone && !zoneFoe(this, m)) return false;
      const hand = handsOnly(sim, m);
      if (hand && !(hand === 'event' && this.after(m))) return false;
      return !w || this.after(m) || (/** @type {string[]} */ (w.kinds).includes(m.kind) && flat(m, w.at) < /** @type {number} */ (w.r) + A.hunt.near);
    });
  }

  // what has happened since the last look: her fall (her focus dropped, the place shunned), her focus ended
  read() {
    const sim = this.sim, h = sim.hero;
    for (const e of sim.events) {
      if (e.n > this.seen && e.kind === 'lvlUp' && e.tier) this.safe.chunks.clear(), this.zone && this.zone.ways.chunks.clear(); // (a tier opened: its lands are no walls to her now)
      if (e.n <= this.seen || e.kind !== 'died') continue;
      this.fell = { x: h.x, z: h.z, until: this.n + steps(B.fell.rest) };
      if (this.focus) this.say('focusDied', { task: keyOf(this.focus) }), (this.focus = this.want = null);
      if (this.zone) this.fell = null; // (her zone is where she hunts, fallen there or not)
      if (this.stay && flat(this.stay, h) < B.fell.r) this.endStay('fell');
      if (this.act) this.act.done = true;
      this.say('fell');
    }
    super.read();
    this.heard();
  }
  // the tasks' «cannot» into her notes; her focus ended
  heard() {
    const C = this.tasks.cant;
    for (; this.cantN < C.length; this.cantN++) this.say('cant', { task: C[this.cantN].key, why: C[this.cantN].why });
    const end = this.focus && this.tasks.ended(this.focus);
    if (end) this.say(end === 'done' ? 'focusDone' : 'focusGone', { task: keyOf(/** @type {any} */ (this.focus)) }), (this.focus = this.want = null);
  }

  /** The next activity: her loot after a hunt, her focus, a task, her stay's hunts, a move. */
  next() {
    const sim = this.sim, h = sim.hero, a = this.act, was = a ? a.kind : '';
    if (this.zone) return zoneNext(this);
    this.heard();
    if (a && a.step && (was === 'drive' || was === 'walk')) {
      // (a drive to a task's place, come there or not: the rest on foot, if it is near enough; else given up)
      const d = flat(h, a.step.at);
      if (d <= B.move.walk) return this.begin('task', { step: a.step, secs: B.task.secs + (d / 1000) * B.task.perKm });
      this.tasks.giveUp(a.step.key, 'way');
    } else if (was === 'drive' || was === 'walk') {
      // (a move that came there: a stay begins; a drive that came to nothing: on foot, if it is near)
      if (a.arrived) this.settle(a.to);
      else if (was === 'drive' && !h.inCar && a.to && !a.none && flat(h, a.to) <= B.move.walk) return this.begin('walk', { to: a.to, near: 25, secs: 30 + (flat(h, a.to) / HERO.walk) * 2 });
    }
    if (was === 'task' && !a.done) this.tasks.giveUp(a.step.key, 'way'); // (its time is up: given up)
    if (was === 'hunt' && a.none && this.want) this.tasks.giveUp(this.want.key, 'none');
    if (was === 'hunt' && !a.none) return this.begin('loot');
    this.heard();
    // (cubes for a try, a smith near: to his anvil, between two hunts; not with her focus on a task)
    const smith = was !== 'forge' && !this.focus && !h.inCar ? smithFor(this) : null;
    if (smith) return (this.hand.forgeAt = this.n + steps(B.forge.again)), this.begin('forge', { to: smith, secs: B.forge.secs });
    const over = !this.stay || this.n >= this.stay.until, s = this.tasks.step(this.focus, { over, left: B.errands.share * B.stay.secs - this.errand, at: this.stay });
    if (s && s.kind === 'kill') return this.huntFor(s);
    this.want = null;
    if (s) return this.go(s);
    if (was === 'drive' && a.none) return this.settleHere(true); // (no other place to go to: here, whatever is here)
    if (this.stay && !over && was === 'hunt' && a.none && this.stay.name) this.outgrown.set(this.stay.name, this.n + steps(B.move.again));
    if (over || (was === 'hunt' && a.none)) return this.stay ? (this.endStay(over ? 'time' : 'outgrown'), this.move()) : this.settleHere(false);
    this.begin('hunt', { secs: Math.min(A.hunt.secs, Math.max(5, (this.stay.until - this.n) * TICK)) });
  }

  /** @param {string} kind @param {Record<string, any>} [more] */
  begin(kind, more = {}) {
    const S = { hunt: A.hunt.secs, loot: A.loot.secs, drive: A.drive.secs, quest: A.quest.secs, walk: 60, task: B.task.secs, lesson: Infinity };
    this.last = this.act ? this.act.kind : '';
    this.act = { kind, from: this.n, until: this.n + steps(more.secs ?? S[kind] ?? 60), done: false, k0: this.kills, ...more };
    this.way = this.goal = null;
    if (this.zone) zoneWays(this); // (a walk over to another patch of her zone: her ways are the whole map's)
    if (kind === 'drive') this.counts.moves++;
    this.log(`${this.clock} ${kind}${more.step ? ' ' + more.step.key : ''} (lvl ${this.sim.hero.lvl}, ${Math.round(this.sim.hero.x)}, ${Math.round(this.sim.hero.z)})`);
  }

  // a stay begins here: if packs of her level stand round her; else she moves on at once (`last`: there is nowhere
  // else to go: the packs further round her, or she waits a while)
  settleHere(last) {
    const h = this.sim.hero, near = this.places.find(t => flat(t, h) < B.move.min);
    this.stay = { x: h.x, z: h.z, name: near ? near.name : '', from: this.n, until: this.n + steps(B.stay.secs) };
    if (!this.pickSpot() && !last) return (this.stay = null), this.move();
    if (!this.pickSpot()) this.stay.wide = true;
    if (!this.pickSpot()) return this.begin('idle', { secs: B.idle });
    this.settle(this.stay);
    this.begin('hunt');
  }
  /** A stay begins at a place (noted: `stays`). @param {{x:number, z:number, name?:string}} at */
  settle(at) {
    const h = this.sim.hero, rec = { name: at.name || '', x: Math.round(at.x), z: Math.round(at.z), at: Math.round(this.secs), lvl: h.lvl, secs: -1, why: '' };
    this.stay = { x: at.x, z: at.z, name: rec.name, label: /** @type {any} */ (at).label, from: this.n, until: this.n + steps(B.stay.secs), wide: !!(/** @type {any} */ (at).wide), rec };
    this.stays.push(rec);
    if (this.stays.length > 500) this.stays.shift();
    this.errand = 0;
    this.counts.stays++;
    this.log(`${this.clock} stays at ${rec.name || rec.x + ', ' + rec.z}`);
  }
  /** Her stay is over (`why`: 'time', 'outgrown', 'fell', 'task'): noted. */
  endStay(why) {
    const S = this.stay;
    if (!S) return;
    if (S.rec) Object.assign(S.rec, { secs: Math.round((this.n - S.from) * TICK), why, errand: Math.round(this.errand) });
    this.log(`${this.clock} leaves ${S.name || 'her place'} after ${Math.round((this.n - S.from) * TICK)} s: ${why}`);
    this.stay = null;
  }
  // on to another place: by car (its road through open lands only), or on foot (her ways through open lands); none:
  // a stay where she is (the drive comes to nothing: next())
  move() {
    const t = this.pickArea(true);
    if (t && t.walk) return this.begin('walk', { to: t, near: 25, secs: 30 + (flat(this.sim.hero, t) / HERO.walk) * 2 });
    this.begin('drive', t ? { dest: t } : {});
  }

  // a task's step: on foot, or a drive first when it is far
  go(s) {
    const h = this.sim.hero, d = flat(h, s.at);
    this.counts.steps++;
    if (d > B.task.walk && !h.inCar) {
      if (this.roadTo(s.at, d)) return this.begin('drive', { dest: { name: s.name, x: s.at.x, z: s.at.z }, step: s });
      if (d > B.move.walk) return this.tasks.giveUp(s.key, 'way'), this.next(); // (no road there worth driving, and too far on foot)
    }
    this.begin('task', { step: s, secs: B.task.secs + (d / 1000) * B.task.perKm });
  }
  // Is there a road to a place worth driving: through open lands, and no more than B.task.road times the way straight?
  roadTo(at, d) {
    const W = this.sim.world, here = this.roadNear(), end = nearestRoad(W, at.x, at.z, A.drive.road * 2), way = here && end && route(W, here, end);
    return !!way && way.len <= Math.max(A.drive.min, d) * B.task.road && routeOpen(this.sim, here, end, way);
  }
  // her focus's creatures: a stay at their place, her hunts of them only (the place far: a drive there first)
  huntFor(s) {
    const h = this.sim.hero;
    this.want = s;
    if (!this.stay || flat(this.stay, s.at) > /** @type {number} */ (s.r) + B.stay.near) {
      if (flat(h, s.at) > B.task.walk && !h.inCar && this.roadTo(s.at, flat(h, s.at))) return this.begin('drive', { dest: { name: s.name, x: s.at.x, z: s.at.z } });
      this.endStay('task');
      this.settle({ x: s.at.x, z: s.at.z, name: s.name });
    }
    this.stay.until = Math.max(this.stay.until, this.n + steps(A.hunt.secs)); // (no move while her focus is on)
    this.begin('hunt');
  }

  // her way is found anew when where she goes has moved (another pack's place, another drop, a creature that ran on):
  // the way kept for the last goal would take her to its end, where the new goal is no nearer, and the new one would
  // be given up as out of her reach (Player.toward keeps a way found until she gets nowhere)
  toward(goal, near, run = true) {
    const w = this.wayTo;
    if (!w || flat(w, goal) > Math.max(2, 0.15 * flat(this.sim.hero, goal))) (this.way = null), (this.wayTo = { x: goal.x, z: goal.z });
    super.toward(goal, near, run);
  }

  /** @param {any} a */
  quest(a) {
    if (a.kind === 'task') return this.task(a);
    if (a.kind === 'walk') return this.walkTo(a);
    if (a.kind === 'forge') return forge(this, a);
    if (a.kind === 'idle') return void (this.inp = { ...NO_INPUT, aim: this.sim.hero.yaw });
    super.quest(a);
  }
  // what a kill left out of her zone is let lie (she would not come to it)
  lain(d) {
    return super.lain(d) && (!this.zone || !this.zone.Z.has(this.sim.hero.x, this.sim.hero.z) || this.zone.Z.has(d.x, d.z, B.zone.reach));
  }
  // (with a zone she never drives away from a stall: she sweeps again)
  unstick(level) {
    super.unstick(this.zone ? Math.min(level, 2) : level);
  }
  // the watchdog: standing with nothing to do (no pack round her, nowhere to go) is no stall
  watch() {
    if (this.act && this.act.kind === 'idle') return void ((this.mark = this.now()), (this.marks = [this.mark]), (this.stall = null));
    super.watch();
  }
  // a task's step: to its place (its last metres straight: a thing by a wall, a person, nearer than her ways' squares
  // see); there F (a few times, a little apart), or nothing (a place reached is the Sim's)
  task(a) {
    const s = a.step, h = this.sim.hero, T = B.task;
    if (!this.tasks.still(s)) return void ((a.done = true), (this.inp = NO_INPUT));
    // (a person where he is now: the town's people walk their rounds, quests.js who)
    const p = s.who && this.sim.quests.who(s.who);
    if (p) s.at = p;
    const d = flat(h, s.at), high = s.at.y !== undefined && Math.abs(s.at.y - h.y) > HERO.h, aim = yawTo(h, s.at);
    if (d > s.near || high) {
      if (d < T.close && !high) {
        if (a.best === undefined || d < a.best - 0.1) (a.best = d), (a.since = this.n);
        else if ((this.n - a.since) * TICK > T.stuck) return void (this.tasks.giveUp(s.key, 'way'), (a.done = true));
        return void (this.inp = { ...NO_INPUT, mx: Math.sin(aim), mz: Math.cos(aim), aim });
      }
      this.toward(s.at, s.near * 0.7);
      if (this.blind && flat(h, s.at) >= T.close) this.tasks.giveUp(s.key, 'way'), (a.done = true);
      return;
    }
    if (!s.press) return void ((a.done = true), (this.inp = NO_INPUT));
    if (a.pressed !== undefined && (this.n - a.pressed) * TICK < T.again) return void (this.inp = { ...NO_INPUT, aim });
    // (F talks to whoever is nearest in reach: with another of the town's people walking by nearer, she steps up to hers
    // first, or F gives her his chat and she comes back to talk again, and again; a thing in reach F picks up first; for
    // `stuck` s at most: the people stop where she stands, and one may keep nearer)
    const reach = s.who && this.sim.quests.side.reach(), other = reach && !reach.thing && (!reach.n || reach.n.key !== s.who);
    if (!other) a.crowd = undefined;
    else if (a.crowd === undefined) a.crowd = this.n;
    if (other && (this.n - a.crowd) * TICK < T.stuck) return void (this.inp = { ...NO_INPUT, mx: Math.sin(aim), mz: Math.cos(aim), aim });
    if ((a.tries = (a.tries || 0) + 1) > T.tries) return void (this.tasks.giveUp(s.key, 'way'), (a.done = true));
    a.pressed = this.n;
    this.inp = { ...NO_INPUT, aim, use: true };
  }
  // on foot to a place
  walkTo(a) {
    const h = this.sim.hero;
    if (flat(h, a.to) <= a.near || (this.zone && zoneIn(this, a))) return void ((a.arrived = true), (a.done = true), this.counts.walks++, (this.inp = NO_INPUT));
    this.toward(a.to, a.near * 0.8);
    if (this.blind) a.done = true;
  }
  // a drive begun at the wheel (a stay over as her car came to its place, she still in it): where to, now, as on foot
  // (autopilot.js toCar); nowhere: she gets out
  wheel() {
    const a = this.act;
    if (a && a.kind === 'drive' && !a.done && !a.to) (a.to = this.pickArea()) || ((a.done = true), (a.none = true));
    return super.wheel();
  }
  // her car stopped and out of it, never by a ring (the step out would take her through): on a little first
  stop(out) {
    const c = this.sim.car;
    this.rolled = ringNear(this.sim.world, c.x, c.z) ? (this.rolled || 0) + 1 : 0;
    if (this.rolled && this.rolled < steps(B.roll)) return (this.drive = null), { ...out, throttle: 0.5, handbrake: false, use: false };
    return super.stop(out);
  }

  // ---------------------------------------------------------------- where she hunts, where she goes
  // May a pack's place be hunted: of her level's tiers, no stronger than she dares, round her stay's place (with a farm
  // zone: in it, wherever), and none of what she never does (pickSpot's words)
  /** @returns {(p:any) => boolean} */
  fitOf() {
    const sim = this.sim, h = sim.hero, W = sim.world, S = this.stay || h, w = this.want, ev = sim.roadEvents.it, Z = this.zone;
    const fell = this.fell && this.n < this.fell.until ? this.fell : null, dare = fell ? 0 : BOT.dare;
    const near = Z ? Infinity : /** @type {any} */ (S).wide ? A.hunt.roam : B.stay.near;
    return p => p.y === undefined && !bossPack(p) && !p.dummy && !p.test && sees(sim, p.tier) && p.lv <= h.lvl + dare && flat(p, S) < near && landOpen(sim, p.x, p.z) && !ringNear(W, p.x, p.z, 2) && !villaNear(W, p.x, p.z, A.hunt.near) &&
      !(fell && flat(p, fell) < B.fell.r) && !(ev && ev.won < 0 && flat(p, ev) < 120) && (!w || (/** @type {string[]} */ (w.kinds).includes(p.kind) && flat(p, w.at) < /** @type {number} */ (w.r)));
  }
  // the pack's place worth the most to her round her stay's place: its experience for the way there, her tasks' kinds
  // the more; none only a hand fights, none in a land not open to her, by a ring, by where she fell of late, at the
  // road's happening, none stronger than she dares (after a fall: than her own level)
  /** @returns {{x:number, z:number, i:number} | null} */
  pickSpot() {
    const h = this.sim.hero, P = this.sim.world.packs, S = this.stay || h, w = this.want, Z = this.zone, fit = this.fitOf(), wants = Z ? [] : this.tasks.kinds();
    const task = p => wants.some(k => k.kinds.includes(p.kind) && (k.r === undefined || flat(p, /** @type {any} */ (k)) < k.r));
    // (a place with no pack of her level is outgrown: only her tasks' there, or she moves on; nowhere else to go: any)
    const band = P.some(p => fit(p) && p.lv >= h.lvl - B.stay.low), low = band ? h.lvl - B.stay.low : 0, any = !!w || !!(/** @type {any} */ (S).wide) || !!Z;
    // (every pack of hers round the place given up of late: one she is out of the sight of, its fallen are back by then:
    // a fallen pack stands again only out of her sight, monsters.js live)
    // (and never to a place in her sight with nobody alive by it: its pack is not back yet, a hand sees that from afar)
    const alive = this.sim.monsters.near.filter(m => !m.dead && !m.gone), bare = p => flat(p, h) < A.hunt.seen && !alive.some(m => flat(m, p) < A.hunt.near);
    for (const again of [false, true]) {
      let best = null, bs = 0;
      for (let i = 0; i < P.length; i++) {
        const p = P[i];
        if ((Z && !Z.mine.has(i)) || !fit(p) || bare(p) || ((this.empty.get(i) || 0) > this.n && !(again && flat(p, h) > MON.far + 10))) continue;
        const t = task(p);
        if ((p.lv < low || !band) && !t && !any) continue;
        const score = (killXp(h.lvl, p) * (t ? BOT.quest : 1)) / ((flat(p, h) * 1.2) / HERO.run + 25);
        if (score > bs) (bs = score), (best = { x: p.x, z: p.z, i });
      }
      if (best) return best;
    }
    return null;
  }

  // Another place to stay at: `min` m off and more, by the roads (through open lands only), of her level (its packs of
  // her level and over count whole, those under her less: B.move.packs at least; the more the better, her tasks' kinds
  // the more), not where she fell of late, not where she was. None: the place whose packs are nearest to
  // her level (open lands, however far); at the last, none (she stays where she is).
  /** @param {boolean} [walk]  a place with no open road there may be walked to (within B.move.walk m): `walk` on it */
  pickArea(walk = false) {
    if (this.act && this.act.dest) return this.act.dest; // (a drive to a task's place, or to her focus's creatures)
    const sim = this.sim, h = sim.hero, W = sim.world, D = A.drive, M = B.move, here = this.roadNear(), from = this.stay || h;
    const fell = this.fell && this.n < this.fell.until ? this.fell : null, hi = h.lvl + (fell ? 0 : BOT.dare), lo = h.lvl - BOT.low, wants = this.tasks.kinds();
    const worth = t => t.packs.reduce((n, p) => n + (p.lv > hi || p.lv < lo ? 0 : p.lv >= h.lvl ? 1 : p.lv >= h.lvl - 1 ? M.one : M.under), 0);
    const gap = t => Math.min(99, ...t.packs.filter(p => p.lv <= hi).map(p => h.lvl - p.lv));
    const task = t => (wants.some(k => t.packs.some(p => k.kinds.includes(p.kind) && p.lv <= hi) && (k.r === undefined || flat(t, /** @type {any} */ (k)) < k.r + D.packs)) ? M.task : 0);
    const ok = t => flat(t, h) >= M.min && flat(t, from) >= M.min && t.name !== (this.stay && this.stay.name) && landOpen(sim, t.x, t.z) && !(fell && flat(t, fell) < B.fell.r + D.packs) && !this.recent.includes(t.name) && !((this.outgrown.get(t.name) || 0) > this.n);
    // (none with packs enough of hers: the one with a pack of hers whose packs are nearest her level; her stay there reaches further)
    const band = t => t.packs.some(p => p.lv >= h.lvl - B.stay.low && p.lv <= hi);
    const tries = /** @type {[number, (t:Place) => number][]} */ ([[0, t => (worth(t) >= M.packs ? Math.min(worth(t), M.most) / 2 + task(t) - flat(t, h) / D.km : -Infinity)], [1, t => (band(t) ? -gap(t) - flat(t, h) / 5000 : -Infinity)]]);
    for (const [k, score] of tries) {
      const list = this.places.filter(t => ok(t) && (k > 0 || flat(t, h) <= D.max)).map(t => ({ t, s: score(t) })).filter(o => o.s > -Infinity).sort((p, q) => q.s - p.s);
      for (const { t } of list.slice(0, 8)) {
        const end = nearestRoad(W, t.x, t.z, D.road), way = here && end && route(W, here, end);
        const wide = worth(t) < M.packs;
        if (way && (k > 0 || way.len <= D.max * 1.6) && routeOpen(sim, here, end, way)) return wide ? { ...t, wide } : t;
        if (walk && flat(t, h) <= M.walk) return { ...t, walk: true, wide }; // (no open road there: on foot)
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- what the page shows
  /**
   * What she is at, for the page's line: her activity and what she does in it, s left of her stay, where she goes,
   * her task's step, the lesson, her focus.
   */
  status() {
    const a = this.act, h = this.sim.hero;
    return {
      act: a ? a.kind : '', mode: h.dead ? 'dead' : h.inCar ? 'drive' : this.mode, left: this.stay ? Math.max(0, (this.stay.until - this.n) * TICK) : 0, place: this.stay ? this.stay.label || this.stay.name : '',
      to: a && a.to ? a.to.label || a.to.name : '', step: a && a.step ? { kind: a.step.kind, key: a.step.key, task: a.step.task, offer: !!a.step.offer, hand: a.step.kind === 'talk' && !a.step.offer } : this.want ? { kind: 'kill', key: this.want.key, task: this.want.task, offer: false, hand: false } : null,
      lesson: a && a.kind === 'lesson' ? a.lesson : '', focus: this.focus ? keyOf(this.focus) : '', zone: !!this.zone,
    };
  }

  /** What the play came to: the autopilot's report, and her stays, moves, tasks and what she gave up. */
  report() {
    const S = this.sim.quests.side;
    return { ...super.report(), counts: { ...this.counts }, stays: this.stays.map(r => ({ ...r })), main: this.sim.quests.i, side: S.done.length, skipped: [...this.tasks.skip.entries()] };
  }
}
