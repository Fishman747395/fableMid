// The autopilot: the game playing itself, for the 24/7 stream (the page's ?bot: client/autopilot.js; online on the
// public server as a player of the room). It is a player and nothing more: it reads her game as the page has it
// (alone, or online as the room last said it: client/link.js) and gives the keys of each step, the very keys a hand
// would (they go on the wire as a player's: protocol.js packInput). The Sim and the server know nothing of it.
// What it does is chosen to be watched, not to be the quickest: a director keeps a loop of activities, each with a
// time of its own, so that the picture changes: a hunt at a pack of her level near her, her loot (what the kills left,
// a chest), then her car called (C) and driven along the roads to another place (shared/autopilot-drive.js), a stroll
// through a town she came to, the elder when her task sends her to him. How she runs and fights is the pace-bot's
// (shared/bot-player.js). A watchdog sees when she gets nowhere and gets her out (a jump aside, her car backed up,
// what she was at given up, then her car called and a drive away), and counts it (tools/autopilot-test.js).
// What it knows is what a player sees: the map (the packs' places, the roads, the towns), what is round her, her
// health and her task. No luck and no clock: the same game gives the same keys, step for step.
import { NO_INPUT } from './sim.js';
import { TICK, HERO, SEAT } from './config/core.js';
import { CHESTS } from './config/chests.js';
import { DROPS } from './config/bestiary.js';
import { BOT } from './config/bot.js';
import { AUTOPILOT as A } from './config/autopilot.js';
import { Player } from './bot-player.js';
import { Drive, Keys, nearestRoad, route } from './autopilot-drive.js';
import { killXp, sees } from './progress.js';
import { npcAt } from './quests.js';
import { forwardSpeed } from './car.js';
import { isFree } from './map.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ONCE = /** @type {const} */ (['spell', 'roll', 'dash', 'jump', 'use', 'swap']); // (keys of one press: a step takes them)
const steps = s => Math.round(s / TICK);
const OUT = { cell: 0.5, far: 30, from: 6, still: 1.5 }; // her way out of a stall: m a square of its finer search; m it looks round; m from where she stands it leads at least, to a square her ways see; s without coming nearer to its next point: that point is passed by
const MARKS = 4; // the watchdog's last marks: she gets on only by going where none of them is
const BLADE_WAY = 6; // m: a creature further than this the blade runs to along a way found round what stands between

/**
 * A place she may go to: a town, a village or a stop of the map, with what she needs to choose it.
 * @typedef {{name:string, x:number, z:number, r:number, town:boolean, lvs:number[]}} Area  lvs: the levels of the packs round it
 *
 * What she is at now: 'hunt', 'loot', 'drive', 'stroll', 'quest' (and a player made of this one, its own: the
 * auto-battle's, shared/autobattle.js).
 * @typedef {{kind:string, from:number, until:number, done:boolean, [more:string]:any}} Act
 */

/** The places of a map she may go to. @returns {Area[]} */
export function areasOf(W) {
  const D = A.drive, out = [];
  const add = (name, x, z, r, town) => {
    const lvs = W.packs.filter(p => Math.hypot(p.x - x, p.z - z) < D.packs && p.y === undefined).map(p => p.lv);
    out.push({ name, x, z, r, town, lvs });
  };
  for (const s of W.sites || []) add(s.name, s.x, s.z, s.r || 40, true);
  if (W.town) add(W.town.name, W.town.x, W.town.z, W.town.r, true);
  for (const s of W.stops || []) add(s.name, s.x, s.z, s.r || 20, false);
  return out;
}

export class Autopilot extends Player {
  /**
   * @param {import('./sim.js').Sim} sim  her game (her class set, her level counting)
   * @param {{log?:(s:string) => void, talks?:boolean}} [o]  talks: she waits out the talk with the elder herself (a
   *   game with no page: the page plays the talk, and holds her keys meanwhile)
   */
  constructor(sim, o = {}) {
    super(sim);
    this.log = o.log || (() => {});
    this.talks = !!o.talks;
    /** @type {Act | null} */
    this.act = null;
    this.last = ''; // what she was at before
    this.hunts = 0; // hunts since her last drive
    /** @type {string[]} the places she came to last, the newest last */
    this.recent = [];
    this.areas = areasOf(sim.world);
    this.picks = new Map(); // a drop's key → her tries at it on her hunts (A.loot.tries: let be)
    /** @type {{key: string, best: number, since: number} | null} her last metres to a drop or a chest (reach) */
    this.closing = null;
    this.empty = new Map(); // a pack's place (its place in W.packs) → the step until which it is not chosen again
    this.ignore = new Map(); // a creature's number → the step until which it is let be (out of her reach)
    this.letBe = new Map(); // a creature's number → how many times it was let be (each time for longer)
    this.dry = { struck: 0, n: 0 }; // her blows landed and the step when the fight she is in began or her last blow landed
    this.seen = sim.told; // the events read
    this.hitN = sim.monsters.struck; // the blows read (hers: progress, and the kills)
    this.talkLeft = 0;
    /** @type {Drive | null} */
    this.drive = null;
    this.keys = new Keys();
    /** @type {{from:number, k:number, a0:number, a:number, at:{x:number, z:number}, best:{a:number, d:number}} | null} the watchdog's sweep: each way round her in turn, then the one that took her furthest */
    this.sweep = null;
    this.blind = false; // no way was found to where she goes (Player.toward runs straight at it)
    /** @type {{pts:{x:number, z:number}[], k:number, until:number, best:number, since:number} | null} her way out (the watchdog's): its points, the one she goes to, until when; how near she came to it, and when */
    this.out = null;
    // the watchdog: where she was and what she had when she last got on
    this.mark = this.now();
    this.marks = [this.mark]; // (and the marks before: back and forth between two places is no getting on)
    /** @type {{from:number, level:number} | null} */
    this.stall = null;
    // what is counted (report)
    /** @type {Record<string, number>} */
    this.t = {}; // s by activity
    /** @type {Record<string, number>} */
    this.m = {}; // s by what she did (go, fight, rest, flee, dead, talk, drive)
    this.stalls = { n: 0, by: [0, 0, 0], longest: 0, lost: 0 };
    this.kills = 0;
    this.struck = 0;
    this.deaths = 0;
    this.levels = { [sim.hero.lvl]: 0 };
    this.ran = 0; // m on foot
    this.drove = 0; // m at the wheel
    this.trips = 0; // drives that came where they went
    /** @type {string[]} */
    this.came = []; // the places she drove to, in turn
    this.pos = { x: sim.hero.x, z: sim.hero.z };
    this.wheelShare = 0; // the share of her time of late at the wheel (a mean over A.plan.over s)
    /** @type {{x:number, z:number, n:number} | null} */
    this.held = null; // where her keys began to walk her without getting her on (hop)
    this.hops = 0; // her jumps to get on (hop)
    this.hopping = false; // she jumps when held (hop): the auto-battle's (the stream's bot plays on as it was tuned)
  }

  get secs() {
    return this.n * TICK;
  }

  /** Her keys for this step (call once a step, before the game steps). @returns {import('./sim.js').Input} */
  take() {
    const h = this.sim.hero;
    this.count();
    this.watch();
    let out;
    if (this.sweep && !h.inCar && !h.dead) out = this.sweepKeys();
    else if (this.out && this.n < this.out.until && !h.inCar && !h.dead) out = this.outKeys();
    else if (h.inCar && !h.dead) out = this.wheel();
    else {
      if (this.n % BOT.every === 0) this.decide();
      out = this.inp;
      if (ONCE.some(k => this.inp[k])) this.inp = { ...this.inp, spell: null, roll: 0, dash: false, jump: false, use: false, swap: false };
    }
    if (this.hopping && !h.inCar && !h.dead) out = this.hop(out);
    this.n++;
    // (as a hand's keys are: a walk's way of a unit's length at most, protocol.js readInput refuses a longer one; and
    // a new object each step, as Input.take gives: the page writes the step's answers into it)
    const len = Math.hypot(out.mx, out.mz);
    return len > 1 ? { ...out, mx: out.mx / len, mz: out.mz / len } : { ...out };
  }

  /**
   * A jump where she is going when her keys walk her and she does not get on (A.hop): a pit's bank, a rock's lip, a
   * prop's edge hold a walk, not a jump; again each A.hop.secs while she stays. Only on her way somewhere (`go`): in a
   * fight her walk is held by the creatures she is at, and a jump there is a blow not struck (an hour with it: hunts 61
   * % of her time, from 65). @param {import('./sim.js').Input} out
   */
  hop(out) {
    const h = this.sim.hero, H = A.hop;
    if (this.mode !== 'go' || Math.hypot(out.mx, out.mz) < 0.5 || h.air) return (this.held = null), out;
    if (!this.held || flat(h, this.held) > H.moved) return (this.held = { x: h.x, z: h.z, n: this.n }), out;
    if ((this.n - this.held.n) * TICK < H.secs) return out;
    this.held.n = this.n;
    this.hops++;
    return { ...out, jump: true };
  }

  // ---------------------------------------------------------------- what she does
  decide() {
    const sim = this.sim, h = sim.hero;
    this.read();
    if (h.dead) return void ((this.mode = 'dead'), (this.inp = NO_INPUT), (this.way = null));
    if (this.talkLeft > 0) return void ((this.talkLeft -= BOT.every * TICK), (this.mode = 'talk'), (this.inp = NO_INPUT));
    if (!this.act || this.act.done || this.n >= this.act.until) this.next();
    const foes = this.foes(), max = sim.loot.hpMax;
    // (she runs while she is hurt and they are on her heels; healed enough, or away, she rests or turns on them)
    if (this.mode === 'flee') {
      if (h.hp < max * BOT.rest[0] && foes.some(m => this.after(m) && flat(m, h) < BOT.shoot)) return this.flee(foes);
      this.mode = 'rest';
    }
    if (foes.length) {
      const after = foes.filter(m => this.after(m)).length, run = after >= BOT.crowd.n ? BOT.crowd.flee : BOT.flee;
      if (h.hp < max * run && after) return this.flee(foes);
      // (a fight in which no blow of hers lands for A.watch.dry s is no fight: a wall between her and them, and she
      // walked up and down by it, which the watchdog takes for getting on; they are let be)
      if (this.mode !== 'fight' || this.struck !== this.dry.struck) this.dry = { struck: this.struck, n: this.n };
      else if ((this.n - this.dry.n) * TICK > A.watch.dry) return void (this.leave(foes), (this.dry.n = this.n), (this.mode = 'go'), (this.way = null), (this.inp = { ...NO_INPUT, aim: h.yaw }));
      this.mode = 'fight';
      return this.fight(foes);
    }
    const act = /** @type {Act} */ (this.act);
    // (hurt, nobody near: she heals as she goes — the game gives health back out of a fight whether she walks or
    // stands — so she picks up what lies ripe and, from half her health up (BOT.walk), walks on to her next pack, and
    // stands only near it; the owner saw her stand five seconds and more between two fights. Under half she stands:
    // walking on, a pack passed on the way felled her)
    if ((this.mode === 'rest' || h.hp < max * BOT.rest[0]) && h.hp < max * BOT.rest[1]) {
      this.mode = 'rest';
      const ripe = this.ripe();
      if (ripe) return this.reach(ripe, this.picks);
      if (act.kind === 'hunt' && h.hp >= max * BOT.walk && (!act.spot || flat(h, act.spot) > A.hunt.near + BOT.shoot)) return this.hunt(act);
      return void (this.inp = { ...NO_INPUT, aim: h.yaw });
    }
    this.mode = 'go';
    const ripe = (act.kind === 'hunt' || act.kind === 'task') && this.ripe();
    if (ripe) return this.reach(ripe, this.picks);
    if (act.kind === 'hunt') this.hunt(act);
    else if (act.kind === 'loot') this.loot(act);
    else if (act.kind === 'drive') this.toCar(act);
    else if (act.kind === 'stroll') this.stroll(act);
    else this.quest(act);
  }

  // what has happened since the last look: her falls, her tasks done, her blows (her kills among them)
  read() {
    const sim = this.sim;
    for (const e of sim.events) {
      if (e.n <= this.seen) continue;
      if (e.kind === 'died') (this.deaths++, this.log(`${this.clock} fell (lvl ${sim.hero.lvl})`));
      if (e.kind === 'questDone' && e.q === 'hope' && this.talks) this.talkLeft = BOT.talk;
    }
    this.seen = sim.told;
  }

  // the creatures she fights: those after her, and on a hunt those of its place in her reach; never what her level
  // has not opened, a player (her blows reach one only if both chose PvP: she does not seek it), a dummy, or one let be
  foes() {
    const sim = this.sim, h = sim.hero, a = this.act, spot = a && a.kind === 'hunt' && a.spot;
    return sim.monsters.near.filter(m => {
      if (m.dead || m.gone || /** @type {any} */ (m).player || /** @type {any} */ (m).dummy || !sees(sim, m.tier) || (this.ignore.get(m.id) || 0) > this.n) return false;
      if (this.after(m)) return Math.abs(m.y - h.y) < 12 && flat(m, h) < 2 * BOT.shoot; // (one after her from afar: she meets it when it comes)
      return !!spot && flat(m, spot) < A.hunt.near && flat(m, h) < BOT.shoot + 6 && m.lv <= h.lvl + BOT.dare;
    });
  }

  /** The next activity: her task first, then the director's loop. */
  next() {
    const was = this.act ? this.act.kind : '', q = this.sim.quests.now;
    if (this.act && this.act.none) this.hunts = A.plan.hunts; // (no pack near her that she dares: she drives on)
    /** @type {Act['kind']} */
    let kind;
    if (q && q.go && was !== 'quest') kind = 'quest';
    else if (was === 'hunt') kind = 'loot';
    else if (was === 'drive') kind = this.act && this.act.arrived && this.act.to.town ? 'stroll' : 'hunt';
    else if (was === 'loot' || was === 'quest') kind = this.hunts >= A.plan.hunts ? 'drive' : 'hunt';
    else kind = 'hunt';
    if (kind === 'drive' && this.act && this.act.kind === 'drive' && !this.act.arrived) kind = 'hunt'; // (a drive that came to nothing: a hunt where she is)
    this.begin(kind);
  }

  /** @param {Act['kind']} kind */
  begin(kind) {
    const S = { hunt: A.hunt.secs, loot: A.loot.secs, drive: A.drive.secs, stroll: A.stroll.secs, quest: A.quest.secs };
    this.last = this.act ? this.act.kind : '';
    this.act = { kind, from: this.n, until: this.n + steps(S[kind]), done: false, k0: this.kills };
    this.way = this.goal = null;
    if (kind === 'hunt') this.hunts++;
    if (kind === 'drive') this.hunts = 0;
    this.log(`${this.clock} ${kind} (lvl ${this.sim.hero.lvl}, ${Math.round(this.sim.hero.x)}, ${Math.round(this.sim.hero.z)})`);
  }

  // ---- the hunt: a pack's place of her level near her; its creatures fought as they come
  hunt(a) {
    const h = this.sim.hero;
    if (this.kills - a.k0 >= A.hunt.kills) return void (a.done = true);
    if (!a.spot) {
      // (none near: further on foot if she has driven much of late, the picture should not be all road)
      a.spot = this.pickSpot(A.hunt.far) || (this.wheelShare > A.plan.wheel ? this.pickSpot(A.hunt.roam) : null);
      a.idle = 0;
      if (!a.spot) return void ((a.done = true), (a.none = true), (this.inp = NO_INPUT));
    }
    // (come in sight of it and nobody alive stands there: fallen, not back yet; another, at the next look)
    if (flat(h, a.spot) < A.hunt.seen && !this.sim.monsters.near.some(m => !m.dead && !m.gone && flat(m, a.spot) < A.hunt.near)) return void (this.empty.set(a.spot.i, this.n + steps(A.hunt.rest)), (a.spot = null), (this.inp = { ...NO_INPUT, aim: h.yaw }));
    if (flat(h, a.spot) > A.hunt.near * 0.6) {
      this.toward(a.spot, A.hunt.near * 0.5);
      if (this.blind) this.empty.set(a.spot.i, this.n + steps(A.hunt.rest)), (a.spot = null); // (no way to it: another)
      return;
    }
    // (at the place, nobody to fight: she looks round a while, then gives it up)
    a.idle += BOT.every * TICK;
    this.inp = { ...NO_INPUT, aim: h.yaw + 0.02 };
    if (a.idle > A.hunt.empty) this.empty.set(a.spot.i, this.n + steps(A.hunt.rest)), (a.spot = null);
  }

  // the pack's place worth the most to her: its experience for the way there; her task's kinds the more; none
  // stronger than she dares, none given up of late, none in a villa's rooms or a dungeon's boss
  pickSpot(far) {
    const sim = this.sim, h = sim.hero, q = sim.quests.now, P = sim.world.packs;
    const fit = p => p.y === undefined && !(p.grade >= 3) && !p.dummy && sees(sim, p.tier) && p.lv <= h.lvl + BOT.dare && flat(p, h) < far;
    const low = P.some(p => fit(p) && p.lv >= h.lvl - BOT.low) ? h.lvl - BOT.low : 0;
    // (a place in her sight with nobody alive by it: its pack has fallen and is not back yet; a hand sees that from afar
    // and does not run there to wait)
    const alive = sim.monsters.near.filter(m => !m.dead && !m.gone), bare = p => flat(p, h) < A.hunt.seen && !alive.some(m => flat(m, p) < A.hunt.near);
    let best = null, bs = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], task = !!(q && q.kill && q.kill.includes(p.kind));
      if (!fit(p) || (p.lv < low && !task) || (this.empty.get(i) || 0) > this.n || bare(p)) continue;
      const score = (killXp(h.lvl, p) * (task ? BOT.quest : 1)) / ((flat(p, h) * 1.2) / HERO.run + 25);
      if (score > bs) (bs = score), (best = { x: p.x, z: p.z, i });
    }
    return best;
  }

  // ---- her loot: what the kills left (a card, a cube: walked over; a thing: F), a chest of her sight (F)
  loot(a) {
    const sim = this.sim, h = sim.hero;
    a.tried = a.tried || new Map();
    const list = [
      ...sim.drops.list.filter(d => !sim.drops.flying(d) && Math.abs(d.y - h.y) < DROPS.up && this.lain(d)).map(d => ({ x: d.x, z: d.z, key: 'd' + d.id, reach: d.what === 'item' ? DROPS.reach : DROPS.walk, far: A.loot.far })),
      ...sim.chests.list.filter(c => Math.abs(c.y - h.y) < CHESTS.up).map(c => ({ x: c.x, z: c.z, key: 'c' + c.id, reach: CHESTS.reach, far: A.loot.chest })),
    ].filter(t => flat(t, h) < t.far && (a.tried.get(t.key) || 0) < A.loot.tries);
    if (!list.length) return void ((a.done = true), (this.inp = NO_INPUT));
    this.reach(list.reduce((b, o) => (flat(o, h) < flat(b, h) ? o : b)), a.tried);
  }
  // to a drop or a chest `t`, and F by it (`tried`: its key → her tries at it)
  reach(t, tried) {
    const sim = this.sim, h = sim.hero, by = !!(sim.drops.near() || sim.chests.near()), d = flat(t, h);
    if (!by && d > t.reach * 0.5) {
      // (her last metres straight: her ways' squares are coarser than that, and their end beside a thing 3 m off
      // read as «she cannot come there», so she let the thing be at her feet; not nearer for a while: let be)
      if (d < A.loot.close) {
        const c = this.closing;
        if (!c || c.key !== t.key || d < c.best - 0.1) this.closing = { key: t.key, best: d, since: this.n };
        else if ((this.n - c.since) * TICK > A.loot.stuck) return void (tried.set(t.key, A.loot.tries), (this.inp = NO_INPUT));
        const aim = Math.atan2(t.x - h.x, t.z - h.z);
        return void (this.inp = { ...NO_INPUT, mx: Math.sin(aim), mz: Math.cos(aim), aim });
      }
      this.toward(t, t.reach * 0.4);
      if (this.blind) tried.set(t.key, A.loot.tries); // (where she cannot come: let be)
      return;
    }
    tried.set(t.key, (tried.get(t.key) || 0) + 1);
    // (F only when there is a thing or a chest to take: else F would get her into her car, if it stands by)
    this.inp = { ...NO_INPUT, aim: h.yaw, use: by };
  }
  // has drop `d` lain its while (A.loot.ripe: its own whole seconds, by its number)? (a hand does not grab it as it falls)
  lain(d) {
    const [r0, r1] = A.loot.ripe;
    return (this.sim.tick - d.at) * TICK >= r0 + (d.id % (r1 - r0 + 1));
  }
  // the nearest drop that has lain its while (A.loot.ripe) within A.loot.back m and is not let be, or null
  ripe() {
    const sim = this.sim, h = sim.hero;
    let best = null;
    for (const d of sim.drops.list) {
      const key = 'd' + d.id;
      if (!this.lain(d) || Math.abs(d.y - h.y) >= DROPS.up || (this.picks.get(key) || 0) >= A.loot.tries) continue;
      const t = { x: d.x, z: d.z, key, reach: d.what === 'item' ? DROPS.reach : DROPS.walk };
      if (flat(t, h) < A.loot.back && (!best || flat(t, h) < flat(best, h))) best = t;
    }
    return best;
  }

  // ---- a stroll: through a town's streets, walking
  stroll(a) {
    const h = this.sim.hero;
    if (!a.pts) {
      const town = this.townNear();
      if (!town) return void (a.done = true);
      a.pts = this.streets(town);
      a.k = 0;
      this.log(`${this.clock} strolls through ${town.name}`);
    }
    const k0 = a.k;
    while (a.k < a.pts.length && flat(h, a.pts[a.k]) < 3) a.k++;
    if (a.k >= a.pts.length) return void ((a.done = true), (this.inp = NO_INPUT));
    // (to the next point her way is found anew: Player.toward keeps a way until she gets nowhere, and the way to the
    // point she has come to ends where she stands, so every point after it was taken for one out of her reach)
    if (a.k !== k0) this.way = null;
    this.toward(a.pts[a.k], 2.5, a.k === 0 && flat(h, a.pts[0]) > 30);
    if (this.blind) (a.k++), (this.way = null);
  }
  townNear() {
    const h = this.sim.hero;
    return this.areas.filter(t => t.town && flat(t, h) < 600).reduce((b, t) => (!b || flat(t, h) < flat(b, h) ? t : b), null);
  }
  // places of a town's streets to walk through: round its middle, each where she can stand
  streets(town) {
    const out = [], C = BOT.cell;
    for (let k = 0; k < A.stroll.points; k++) {
      const ang = k * 2.4 + town.x * 0.001, r = town.r * (0.25 + 0.2 * (k % 3));
      const x = town.x + Math.sin(ang) * r, z = town.z + Math.cos(ang) * r;
      if (this.ways.free(Math.round(x / C), Math.round(z / C))) out.push({ x, z });
    }
    if (!out.length) out.push({ x: town.x, z: town.z });
    return out;
  }

  // ---- her task: to whom it sends her (the elder)
  quest(a) {
    const sim = this.sim, q = sim.quests.now;
    const goal = q && q.go ? npcAt(sim.world, q.who) || sim.quests.target() : null;
    if (!goal) return void ((a.done = true), (this.inp = NO_INPUT));
    if (goal !== this.goal) (this.goal = goal), (this.way = null);
    this.toward(goal, q.r * 0.5);
  }

  // (her way is found from a square she can stand on: in a wall's square, pushed there by a blow, she first steps out
  // to the nearest free one)
  toward(goal, near, run = true) {
    const h = this.sim.hero, C = BOT.cell;
    if (!this.ways.free(Math.round(h.x / C), Math.round(h.z / C)) && !this.out && this.goOut()) return void ((this.way = null), (this.inp = this.outKeys()));
    super.toward(goal, near, run);
    // (no way found to it, and Player.toward runs straight at its very point; or her way's end is the free square
    // nearest to it, and she is there but not by it: a place she cannot reach)
    const w = this.way, end = w && w[w.length - 1], d = flat(h, goal);
    this.blind = !!end && ((w.length === 1 && end.x === goal.x && end.z === goal.z && d > A.hunt.near) || (flat(h, end) < 2.5 && d > near + 1.5));
  }

  // the blade closes in along her way, not straight at a wall between (the pace-bot's runs straight: its fields are open)
  blade(inp, t, d, foes, after, close) {
    super.blade(inp, t, d, foes, after, close);
    if (d <= BLADE_WAY) return;
    this.toward({ x: t.x, z: t.z }, 3);
    Object.assign(inp, { mx: this.inp.mx, mz: this.inp.mz, run: true, jump: this.inp.jump });
  }
  // ---------------------------------------------------------------- the drive
  // A place to drive to: by the roads `min`..`max` m off, not one she came to of late; the more packs of her level
  // round it the better; now and then a town. None such (far lands, where her level has outgrown the places near):
  // the place whose packs are nearest to her level, however far; at the last, any place
  pickArea() {
    const sim = this.sim, h = sim.hero, W = sim.world, D = A.drive, here = this.roadNear();
    const wantTown = this.trips % D.town === D.town - 1, fitOf = t => t.lvs.filter(lv => lv <= h.lvl + BOT.dare && lv >= h.lvl - BOT.low).length;
    const gap = t => Math.min(99, ...t.lvs.filter(lv => lv <= h.lvl + BOT.dare).map(lv => h.lvl - lv));
    const tries = [
      { far: D.max, score: t => (fitOf(t) || t.town ? Math.min(fitOf(t), 6) + (t.town && wantTown ? 8 : 0) - flat(t, h) / D.km : -Infinity) },
      { far: Infinity, score: t => -gap(t) - flat(t, h) / 5000 },
      { far: Infinity, score: t => -flat(t, h) },
    ];
    for (const [k, T] of tries.entries()) {
      const list = this.areas.filter(t => flat(t, h) >= D.min && flat(t, h) <= T.far && (k === 2 || !this.recent.includes(t.name))).map(t => ({ t, score: T.score(t) })).filter(o => o.score > -Infinity);
      list.sort((p, q) => q.score - p.score);
      // (by the roads: a place whose road goes far round is no place to drive to now, unless nothing nearer will do)
      for (const { t } of list.slice(0, 6)) {
        const end = nearestRoad(W, t.x, t.z, D.road), way = here && end && route(W, here, end);
        if (way && (k > 0 || way.len <= D.max * 1.6)) return t;
      }
    }
    return null;
  }
  // the road she walks to for her car: the nearest, or one further off if none is near
  roadNear() {
    const h = this.sim.hero, W = this.sim.world;
    return nearestRoad(W, h.x, h.z, A.drive.road) || nearestRoad(W, h.x, h.z, A.drive.road * 10);
  }

  // on foot: to the road, her car called, into it
  toCar(a) {
    const sim = this.sim, h = sim.hero, W = sim.world, D = A.drive;
    if (!a.to) {
      a.to = this.pickArea();
      if (!a.to) return void ((a.done = true), (a.none = true), (this.inp = NO_INPUT));
      const r = a.here ? null : this.roadNear();
      a.road = r ? { x: W.roads[r[0]].pts[r[1]][0], z: W.roads[r[0]].pts[r[1]][1], yaw: Math.atan2(W.roads[r[0]].tan[r[1]][0], W.roads[r[0]].tan[r[1]][1]) } : { x: h.x, z: h.z, yaw: h.yaw };
      a.calls = 0;
      a.until = this.n + steps(D.secs + (flat(h, a.to) / 1000) * D.perKm * 1.5);
      this.log(`${this.clock} drives to ${a.to.name} (${Math.round(flat(h, a.to))} m)`);
    }
    const c = sim.car, near = c && flat(c, h) < 30 && Math.abs(c.y - h.y) < 3 && Math.hypot(c.vx, c.vz) < 1;
    if (!near && flat(h, a.road) > 8) {
      this.toward(a.road, 6);
      if (this.blind) a.road = { x: h.x, z: h.z, yaw: h.yaw }; // (a road she cannot come to: the car is called here)
      return;
    }
    if (!near) {
      // (C: her car by her side, its nose along the road; once it may be called again)
      if (sim.tick < sim.garage.ready) return void (this.inp = { ...NO_INPUT, aim: a.road.yaw });
      if (++a.calls > D.calls) return void (a.done = true);
      return void (this.inp = { ...NO_INPUT, aim: a.road.yaw, swap: true });
    }
    if (flat(c, h) > SEAT.enterR * 0.7) return this.toward(c, SEAT.enterR * 0.5, false);
    this.inp = { ...NO_INPUT, aim: h.yaw, use: true };
  }

  // at the wheel, every step: along her way; there, she stops and gets out. A wheel she did not mean to hold (she rose
  // in no car, the act is another): she stops and gets out
  wheel() {
    const sim = this.sim, c = sim.car, a = this.act;
    this.mode = 'drive';
    const out = { ...NO_INPUT, aim: c.yaw };
    if (a && a.kind === 'drive' && !a.done && !a.arrived) {
      if (!this.drive || this.drive.to !== a.to) {
        this.drive = new Drive(sim, a.to);
        if (!this.drive.plan()) {
          a.done = true;
          return this.stop(out);
        }
        a.until = Math.max(a.until, this.n + steps(A.drive.secs + (this.drive.len / 1000) * A.drive.perKm));
      }
      const p = this.drive.pedals(TICK);
      if (!this.drive.arrived) return { ...out, throttle: this.keys.key('throttle', p.throttle), steer: this.keys.key('steer', p.steer), handbrake: p.handbrake };
      a.arrived = true;
      this.trips++;
      this.came.push(a.to.name);
      this.recent.push(a.to.name);
      if (this.recent.length > A.drive.recent) this.recent.shift();
      this.log(`${this.clock} came to ${a.to.name}`);
    }
    return this.stop(out);
  }
  // her car stopped, then out of it (F once it is slow enough)
  stop(out) {
    const c = this.sim.car, v = forwardSpeed(c);
    if (this.act && this.act.kind === 'drive') this.act.done = true;
    this.drive = null;
    if (Math.abs(v) > SEAT.exitSpeed * 0.6) return { ...out, throttle: v > 0 ? -1 : 1, handbrake: true };
    return { ...out, handbrake: true, use: this.n % 10 === 0 };
  }

  // Her way out of where her ways do not see her a way (the watchdog's; a wall's square a blow put her in, a house she
  // ran into after a creature, whose door is narrower than her ways' squares): over squares of OUT.cell m, each free
  // for her body, to the nearest square her ways see as free OUT.from m off or more. Null: none within OUT.far m.
  /** @returns {{x:number, z:number}[] | null} */
  wayOut() {
    const h = this.sim.hero, W = this.sim.world, F = OUT.cell, C = BOT.cell, R = Math.round(OUT.far / F);
    const i0 = Math.round(h.x / F), k0 = Math.round(h.z / F), key = (i, k) => (i - i0 + R) * (2 * R + 1) + (k - k0 + R);
    const known = new Map(), ok = (i, k) => {
      if (Math.abs(i - i0) > R || Math.abs(k - k0) > R) return false;
      const q = key(i, k);
      if (!known.has(q)) known.set(q, isFree(W, i * F, k * F, HERO.r + 0.05, h.y));
      return known.get(q);
    };
    const came = new Map(), queue = [];
    for (let r = 0; r <= 3 && !queue.length; r++) for (let di = -r; di <= r; di++) for (let dk = -r; dk <= r; dk++) if (!queue.length && ok(i0 + di, k0 + dk)) (queue.push([i0 + di, k0 + dk]), came.set(key(i0 + di, k0 + dk), null));
    for (let q = 0; q < queue.length; q++) {
      const [i, k] = queue[q];
      if (Math.hypot(i - i0, k - k0) * F >= OUT.from && this.ways.free(Math.round((i * F) / C), Math.round((k * F) / C))) {
        const pts = [];
        for (let at = [i, k]; at; at = came.get(key(at[0], at[1]))) pts.unshift({ x: at[0] * F, z: at[1] * F });
        return pts.filter((p, j) => j % 3 === 2 || j === pts.length - 1);
      }
      for (let di = -1; di <= 1; di++)
        for (let dk = -1; dk <= 1; dk++) {
          const ni = i + di, nk = k + dk;
          if ((!di && !dk) || came.has(key(ni, nk)) || !ok(ni, nk) || (di && dk && (!ok(i + di, k) || !ok(i, k + dk)))) continue;
          came.set(key(ni, nk), [i, k]);
          queue.push([ni, nk]);
        }
    }
    return null;
  }
  // along her way out, point by point; a point she comes no nearer to is passed by
  outKeys() {
    const h = this.sim.hero, O = /** @type {NonNullable<Autopilot['out']>} */ (this.out);
    while (O.k < O.pts.length && flat(h, O.pts[O.k]) < 0.6) (O.k++, (O.best = Infinity), (O.since = this.n));
    if (O.k >= O.pts.length) return (this.out = null), NO_INPUT;
    const p = O.pts[O.k], d = flat(h, p);
    if (d < O.best - 0.05) (O.best = d), (O.since = this.n);
    else if ((this.n - O.since) * TICK > OUT.still) (O.k++, (O.best = Infinity), (O.since = this.n));
    const a = Math.atan2(p.x - h.x, p.z - h.z);
    return { ...NO_INPUT, mx: Math.sin(a), mz: Math.cos(a), run: true, aim: a };
  }
  /** She goes out of here (the watchdog's first try). False: no way out was found. */
  goOut() {
    const pts = this.wayOut();
    if (pts) this.out = { pts, k: 0, until: this.n + steps(A.watch.back), best: Infinity, since: this.n };
    return !!pts;
  }

  // The watchdog's last way on foot: she tries each of the eight ways round her in turn (where her ways and her way out
  // see no wall, a thing of the map may still hold her: a prop's boxes, a ditch's bank), then goes on the one that took
  // her furthest. Its first way turns each time, so a sweep that failed is not the same the next time.
  beginSweep() {
    const h = this.sim.hero;
    this.out = null;
    this.sweep = { from: this.n, k: -1, a0: h.yaw + this.stalls.n * 1.1, a: 0, at: { x: h.x, z: h.z }, best: { a: h.yaw, d: 0 } };
  }
  sweepKeys() {
    const S = /** @type {NonNullable<Autopilot['sweep']>} */ (this.sweep), h = this.sim.hero, [each, go] = A.watch.sweep, t = (this.n - S.from) * TICK, k = Math.floor(t / each);
    if (k < 8) {
      if (k !== S.k) {
        if (S.k >= 0 && flat(h, S.at) > S.best.d) S.best = { a: S.a, d: flat(h, S.at) };
        S.k = k;
        S.at = { x: h.x, z: h.z };
        S.a = S.a0 + (k * Math.PI) / 4;
      }
      return { ...NO_INPUT, mx: Math.sin(S.a), mz: Math.cos(S.a), run: true, jump: k % 2 === 1 && t - k * each < 2 * TICK, aim: S.a };
    }
    if (t >= 8 * each + go) return (this.sweep = null), NO_INPUT;
    return { ...NO_INPUT, mx: Math.sin(S.best.a), mz: Math.cos(S.best.a), run: true, aim: S.best.a };
  }

  // ---------------------------------------------------------------- the watchdog
  now() {
    const h = this.sim.hero;
    return { x: h.x, z: h.z, n: this.n, kills: this.kills, struck: this.struck, xp: h.xp, lvl: h.lvl, hp: h.hp };
  }
  // Has she got on since the last mark: moved, struck, felled, earned, healed resting, or lies fallen, or listens to a
  // talk? No: the longer, the more is done to get her out (`unstick`); each stall is counted and timed.
  watch() {
    const h = this.sim.hero, M = this.mark, K = A.watch;
    const on = this.marks.every(p => flat(h, p) > K.moved) || this.struck !== M.struck || this.kills !== M.kills || h.xp !== M.xp || h.lvl !== M.lvl || h.dead > 0 || this.talkLeft > 0 || (this.mode === 'rest' && h.hp > M.hp + 1);
    if (on) {
      if (this.stall) this.stalls.longest = Math.max(this.stalls.longest, (this.n - this.stall.from) * TICK), (this.stall = null);
      this.mark = this.now();
      this.marks.push(this.mark);
      if (this.marks.length > MARKS) this.marks.shift();
      return;
    }
    const s = (this.n - M.n) * TICK;
    if (s < K.after) return;
    if (!this.stall) (this.stall = { from: M.n, level: 0 }), this.stalls.n++;
    const level = s >= K.most ? 4 : s >= K.away ? 3 : s >= K.abandon ? 2 : 1;
    if (level <= this.stall.level) return;
    this.stall.level = level;
    // (all of it done and she is still where she was: counted, and it begins again)
    if (level === 4) return void (this.stalls.lost++, (this.stall.level = 0), (this.mark = this.now()));
    this.stalls.by[level - 1]++;
    this.log(`${this.clock} stuck ${Math.round(s)} s (${this.act ? this.act.kind : '-'}, ${this.mode}): level ${level}`);
    this.unstick(level);
  }
  // creatures she could not reach are let be a while (her fights go round them)
  leave(foes) {
    const K = A.watch;
    for (const m of foes) {
      const times = this.letBe.get(m.id) || 0;
      this.letBe.set(m.id, times + 1);
      this.ignore.set(m.id, this.n + steps(Math.min(K.ignoreMost, K.ignore * 2 ** times)));
    }
  }
  /** @param {number} level  1: her way out, her car backed up; 2: what she is at given up, a sweep; 3: her car, and a drive away */
  unstick(level) {
    const h = this.sim.hero;
    this.way = null;
    this.side = -this.side;
    if (level === 1) {
      if (h.inCar && this.drive) return void this.drive.back();
      // (out of here by a finer search than her ways'; then on to where she was going, her way found anew; no such
      // way: each way round her in turn)
      if (!this.goOut()) this.beginSweep();
      return;
    }
    // (2: the creatures she fights are let be a while, the hunt's place given up; 3: a drive away from here)
    // (one let be before and still not reached: twice as long each time, K.ignoreMost s at most: a creature behind a
    // wall keeps her as its foe for good, and she came back to it every K.ignore s for hours)
    this.leave(this.foes());
    const a = this.act;
    if (a && a.kind === 'hunt' && a.spot) this.empty.set(a.spot.i, this.n + steps(A.hunt.rest));
    if (level === 2) return void (a && (a.done = true), h.inCar || this.beginSweep());
    this.mode = 'go';
    this.begin('drive');
    /** @type {Act} */ (this.act).here = true; // (her car called where she stands: no walk to a road she cannot reach)
  }

  // ---------------------------------------------------------------- what is counted
  count() {
    const sim = this.sim, h = sim.hero, R = sim.monsters, k = this.act ? this.act.kind : 'idle';
    this.t[k] = (this.t[k] || 0) + TICK;
    const mode = h.inCar ? 'drive' : this.mode, k1 = TICK / A.plan.over;
    this.wheelShare += ((h.inCar ? 1 : 0) - this.wheelShare) * k1;
    this.m[mode] = (this.m[mode] || 0) + TICK;
    const d = flat(h, this.pos);
    if (d < 50) h.inCar ? (this.drove += d) : h.dead ? 0 : (this.ran += d); // (a rise is no run)
    this.pos = { x: h.x, z: h.z };
    // her blows that landed since the last look (online: the room's word of them), the kills among them
    if (R.struck < this.hitN) this.hitN = R.struck; // (the page's count began anew)
    for (const b of R.hits) if (b.n > this.hitN && b.by === 'hero') (this.struck++, b.fell && this.kills++);
    this.hitN = R.struck;
    if (this.levels[h.lvl] === undefined) (this.levels[h.lvl] = Math.round(this.secs)), this.log(`${this.clock} level ${h.lvl}`);
    for (const [id, until] of this.ignore) if (until <= this.n) this.ignore.delete(id);
  }

  get clock() {
    const s = Math.round(this.secs);
    return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  /** What the play came to: the time by activity and by what she did, the kills, the levels, the ways, the stalls. */
  report() {
    const h = this.sim.hero;
    return { secs: this.secs, lvl: h.lvl, levels: this.levels, kills: this.kills, struck: this.struck, deaths: this.deaths, t: this.t, m: this.m, ran: Math.round(this.ran), drove: Math.round(this.drove), trips: this.trips, came: [...this.came], stalls: { ...this.stalls, by: [...this.stalls.by] } };
  }
}
