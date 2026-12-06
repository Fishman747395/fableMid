// The page's end of the game online (the server's: server/room.js). Her keys are sent, numbered, and her game is stepped
// by them at once, not when the server has them: so she moves the moment a key is pressed (prediction). 20 times a
// second the server says what her game is after which of her keys; that is the truth, and the keys sent since are
// played over it again (reconciliation): if the page foresaw right, nothing moves; if not (a blow she could not
// foresee, a push), she is put where she is. The others are drawn NET.behind steps in the past, between the two
// snapshots round that moment (interpolation): a little late, but smooth, and a late snapshot is no jerk. So are the
// room's creatures (shared/herd.js): nothing of them is foreseen here, they are drawn as the server had them.
// Her tasks (shared/quests.js) are the room's word as her level is: each snapshot puts them where the server has them
// (`quest`: sent when they change), and her keys played over it again foresee what they do (she walks up to the
// elder: the talk begins at once, not a snapshot later); a creature felled for a task comes as news.
// What a kill left her is the room's word the same way (`drops`: what lies on the ground of her game; `worn`, `bag`,
// `cards`, `cubes`: what she has): put back at each snapshot, and her keys since foresee what they do of it (a card
// walked over, a thing picked up with F, put on, thrown down). That a drop was taken is told by the room all the
// same (protocol.js TAKEN): her page takes it off the ground at once, and its note comes as news, once, whatever
// her page foresaw. What is luck (a side task's gift, a try at the
// anvil) is not foreseen: her key asks, the room's answer comes as news.
// Her car (C: shared/garage.js) is of her own game: foreseen and put right as she is. The others' cars are cars of
// her game too, given to it before every step (`rides`): not in the past as the others on foot are, but where each
// should be by now, rolled on by its speed from the newest snapshot to the room's step her keys will be stepped at
// (two cars that close at 50 m/s, each a fifth of a second in the other's past, would be through each other before
// either game saw them touch). The server gives her game the same cars by the same rule and the numbers her keys are
// sent with: her car's crash with one of them comes out the same at both ends.
// A snapshot carries only what has changed since the one before (protocol.js fresh): the page keeps the last word of
// each (`base`: her own game as the server has it; `theirs`: the others) and builds the whole of each snapshot again.
// The ping is the time a ping takes there and back, measured as it comes back (online.js takes it at once, not at the
// next frame); one sent or come back while her tab was hidden is not counted (a hidden tab sleeps: its frames, its
// timers), and the server is told the tab is hidden: it sends no snapshots meanwhile.
// No DOM, no three.js here (client/online.js draws): tools/online-test.js plays two of these against the room over a
// bad network.
import { TICK, NET, RIDE } from '../shared/config/core.js';
import { turnTo } from '../shared/hero.js';
import { arena, bodyOf, stepPvp, pvpOf } from '../shared/rivals.js';
import { PROTOCOL, TAKEN, packInput, readInput, readMon, readShot, readArrow, rideAt, pedAt } from '../shared/protocol.js';
import { chestOf } from '../shared/chests.js';

const KEEP = 8; // snapshots kept for the others' past (NET.behind is two of them)
const TOLD = 40; // events kept for each of the others (as sim.tell keeps hers)
const CATCH = 30; // steps: further than this from where the others should be drawn, the clock of their past is put right at once
const DRIFT = 0.02; // otherwise it follows by this share of the gap a frame (a snapshot comes every 3 steps: a staircase, followed smoothly)
const FIX = 0.01; // m: a reconciliation that moved her more than this is counted as a correction
const DUE = 2; // steps: her count of the room's step her keys are stepped at is put right when it is off by more (a step of jitter in her keys' queue is not followed: the others' cars would jerk)

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const mix = (a, b, t) => a + (b - a) * t;

/**
 * The others as they are drawn at a moment between two snapshots: where they are and turn by both, what they do by
 * the nearer (a swing, a spell: their time goes on between the two).
 * @param {import('../shared/hero.js').Hero} a @param {import('../shared/hero.js').Hero} b @param {number} f  0: a, 1: b
 */
export function blendHero(a, b, f) {
  const h = { ...(f < 0.5 ? a : b) };
  // (one who rose, or leapt far, is where she is now: not dragged across the map)
  if (Math.hypot(b.x - a.x, b.z - a.z) > 8) return h;
  h.x = mix(a.x, b.x, f);
  h.y = mix(a.y, b.y, f);
  h.z = mix(a.z, b.z, f);
  h.yaw = a.yaw + turnTo(a.yaw, b.yaw) * f;
  h.vx = mix(a.vx, b.vx, f);
  h.vz = mix(a.vz, b.vz, f);
  if (a.swing >= 0 && b.swing >= a.swing) h.swing = mix(a.swing, b.swing, f);
  if (a.spell && b.spell && a.spell.kind === b.spell.kind && b.spell.t >= a.spell.t) h.spell = { ...b.spell, t: mix(a.spell.t, b.spell.t, f) };
  return h;
}

/**
 * A creature as it is drawn between two snapshots: where it is and turns by both, the wind-up of its blow or trick
 * too; the rest by the nearer. One that blinked is where it is now.
 * @param {ReturnType<typeof readMon>} a @param {ReturnType<typeof readMon>} b @param {number} f  0: a, 1: b
 */
export function blendMon(a, b, f) {
  const m = { ...(f < 0.5 ? a : b) };
  if (a === b || Math.hypot(b.x - a.x, b.z - a.z) > 8) return m;
  m.x = mix(a.x, b.x, f);
  m.y = mix(a.y, b.y, f);
  m.z = mix(a.z, b.z, f);
  m.yaw = a.yaw + turnTo(a.yaw, b.yaw) * f;
  m.lift = mix(a.lift, b.lift, f);
  if (a.swing >= 0 && b.swing >= a.swing) m.swing = mix(a.swing, b.swing, f);
  if (a.feat >= 0 && b.feat >= a.feat) m.feat = mix(a.feat, b.feat, f);
  if (a.slam >= 0 && b.slam >= a.slam) m.slam = mix(a.slam, b.slam, f);
  if (a.after >= 0 && b.after >= a.after) m.after = mix(a.after, b.after, f);
  return m;
}

// what she shot, as it is `s` seconds after a snapshot: an arrow flies on along its way, a trap and a rain go on lying
function later(shots, s) {
  return {
    arrows: shots.arrows.filter(a => a.left > a.v * s).map(a => ({ ...a, x: a.x + a.dx * a.v * s, z: a.z + a.dz * a.v * s, flown: a.flown + a.v * s, left: a.left - a.v * s })),
    traps: shots.traps.map(t => ({ ...t, t: t.t + s })),
    rains: shots.rains.map(r => ({ ...r, t: r.t + s })),
  };
}

// Is it the same thing (an arrow, a trap, a rain) as one before? Its picture is then the same (an arrow's trail goes on)
const sameShot = (a, b) =>
  a.kind === b.kind && a.el === b.el && Math.abs(a.dx - b.dx) < 1e-6 && Math.abs(a.dz - b.dz) < 1e-6 && Math.abs(a.x - a.dx * a.flown - (b.x - b.dx * b.flown)) < 0.5 && Math.abs(a.z - a.dz * a.flown - (b.z - b.dz * b.flown)) < 0.5;
const samePlace = (a, b) => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.z - b.z) < 0.01;
/** The new list, with the old things in it where they are the same (their new state put into them). */
function keep(old, now, same) {
  const used = new Set();
  return now.map(o => {
    const was = old.find(w => !used.has(w) && same(w, o));
    if (!was) return o;
    used.add(was);
    return Object.assign(was, o);
  });
}

/**
 * Another player as the page draws her: a game's face for the pictures of a game (views.js, archer-fx.js, the sounds),
 * with only her in it.
 * @typedef {Object} Other
 * @property {number} id
 * @property {string} name
 * @property {number} max  her whole health
 * @property {boolean} pv  her PvP is on (the room's word: a red name over her, a red dot on the map)
 * @property {boolean} bot  the stream's bot
 * @property {{hero:import('../shared/hero.js').Hero, archer:import('../shared/protocol.js').Shots, events:any[], told:number, monsters:{hits:any[], struck:number}}} view
 * @property {{x:number, y:number, z:number, yaw:number}} at  where she is drawn
 */

export class Link {
  /**
   * @param {import('../shared/sim.js').Sim} sim  her game: made the arena's here
   * @param {(msg:object) => void} send  how the server is told something
   * @param {() => number} [now]  ms of the page's clock (a test gives its own)
   */
  constructor(sim, send, now = () => performance.now()) {
    this.sim = arena(sim);
    sim.daily.off = true; // (her daily boss is the room's to begin and end: `me.daily`)
    sim.daily.bossBy = id => /** @type {any} */ (sim.monsters.near.find(b => b.id === -id)) || null; // (her boss is a creature of the room's herd: a body of her game)
    this.send = send;
    this.now = now;
    this.id = 0; // her number in the room; 0: not in yet
    this.name = '';
    this.kept = ''; // what her progress is kept by on the server ('wallet', 'browser'; '': nowhere): protocol.js 'hi'
    this.bot = false; // she is the stream's bot ('hi')
    this.auto = false; // her auto-battle is on (the room is told: it plays her while this page cannot, server/away.js)
    this.handed = false; // the room played her while her page was gone, and this page takes her over ('hi' auto): her auto-battle goes on
    /** Her tasks as the server last said them (null: not yet): each snapshot's word is put back before her keys are played again. @type {import('../shared/protocol.js').QuestWire | null} */
    this.quest = null;
    /** Her side tasks as the server last said them (null: not yet). @type {import('../shared/protocol.js').SideWire | null} */
    this.side = null;
    /** The chests in her sight she has not opened, as the room has said them: a chest's number → the chest. @type {Map<number, import('../shared/chests.js').Chest | null>} */
    this.chests = new Map();
    /** The people of the street in her sight as the room last said each (protocol.js packPed): her number → her wire. @type {Map<number, number[]>} */
    this.peds = new Map();
    this.why = ''; // why she was not let in ('full', 'protocol'), or why she is out ('closed')
    this.seq = 0; // the number of her last keys
    /** Her keys sent and not yet stepped by the server, each with the others' bodies and cars as her game had them then. @type {{seq:number, inp:import('../shared/sim.js').Input, near:any[], rides:import('../shared/garage.js').Ride[]}[]} */
    this.pending = [];
    /** Her keys of this frame, not sent yet. @type {import('../shared/protocol.js').Keys[]} */
    this.out = [];
    /** The last snapshots, oldest first. @type {any[]} */
    this.snaps = [];
    this.at = -1; // the room's step the others are drawn at, a fraction; -1: none yet
    // the room's step her last keys will be stepped at, as she counts it: by the newest snapshot (the room's step
    // then, and which of her keys it had stepped), a step on with every step of hers. The others' cars are in her
    // game where they should be at that step
    this.due = -1;
    /** What the frame's keys are sent with: the newest snapshot's step, and `due` at the first of them. @type {[number, number]} */
    this.sent = [-1, -1];
    /** What the others did and the blows they dealt, waiting for the moment they are drawn at. @type {{k:number, id:number, ev?:any, hit?:any}[]} */
    this.later = [];
    this.pace = 1; // her steps go this many times as fast as the clock (the server keeps a few of her keys: NET.queue)
    /** @type {Map<number, Other>} */
    this.others = new Map();
    this.pinged = -Infinity;
    this.hidden = false; // her tab is hidden (online.js): no ping is counted, the server sends no snapshots
    this.woke = -Infinity; // when her tab was last seen again (ms of the page's clock): a ping sent before is not counted
    /** Her game as the server last said it, whole (a snapshot carries what has changed): put back before her keys are played again. */
    this.base = { hero: {}, archer: { arrows: [], traps: [], rains: [] }, ride: { car: null, ready: 0, loose: [] }, pv: /** @type {import('../shared/protocol.js').PvpWire} */ ([0, 0]),
      worn: sim.loot.worn, bag: /** @type {import('../shared/loot.js').Item[]} */ ([]), cards: /** @type {Record<string, number>} */ ({}), cubes: [0, 0, 0, 0, 0], drops: /** @type {[number, import('../shared/drops.js').Drop[]]} */ ([1, []]), found: /** @type {string[]} */ ([]) };
    /** The others as the server last said them, whole, by their number. @type {Map<number, any>} */
    this.theirs = new Map();
    /** How many play in her room, she too, as the room last said (0: not yet): the others she is sent are only those near her (NET.peers). */
    this.n = 0;
    // what the developer sees of the wire (online.js): the time there and back (smoothed: rtt; the last: ping), the
    // snapshots, the corrections and the biggest, her keys waiting on the server, the bytes come and gone
    this.stats = { rtt: 0, ping: 0, snaps: 0, fixes: 0, fixMax: 0, q: 0, inB: 0, outB: 0 };
  }

  /** A message from the server (a string as it came, or an object). */
  take(msg) {
    const m = typeof msg === 'string' ? ((this.stats.inB += msg.length), JSON.parse(msg)) : msg;
    if (m.t === 's') this.snap(m);
    else if (m.t === 'hi') m.v === PROTOCOL ? ((this.id = m.id), (this.name = m.name), (this.kept = m.kept || ''), (this.bot = m.bot === 1), (this.sim.garage.color = RIDE.colors[(m.id - 1) % RIDE.colors.length]), (this.handed = m.auto === 1), this.hidden && this.say({ t: 'h', h: 1 }), this.auto && this.say({ t: 'a', a: 1 })) : (this.why = 'protocol');
    else if (m.t === 'p') this.pong(m.c);
    else if (m.t === 'no') this.why = m.why;
  }

  // A ping back: the time there and back, unless her tab was hidden meanwhile (its sleep is no time of the line)
  pong(c) {
    if (this.hidden || !Number.isFinite(c) || c < this.woke) return;
    const S = this.stats;
    S.ping = this.now() - c;
    S.rtt = S.rtt ? S.rtt + (S.ping - S.rtt) * NET.pingEase : S.ping;
  }

  /** Her tab is hidden (true) or seen again: the server is told (it sends a hidden page no snapshots). @param {boolean} on */
  hide(on) {
    if (on === this.hidden) return;
    this.hidden = on;
    if (!on) this.woke = this.now();
    if (this.id && !this.why) this.say({ t: 'h', h: on ? 1 : 0 });
  }

  /** Her auto-battle is on (true) or off: the room is told (it plays her while this page cannot: hidden, or gone). @param {boolean} on */
  setAuto(on) {
    if (on === this.auto) return;
    this.auto = on;
    if (this.id && !this.why) this.say({ t: 'a', a: on ? 1 : 0 });
  }

  /** One step of her game by her keys (sent with the frame's others: flush). Before she is in, she stands. @param {import('../shared/sim.js').Input} inp */
  step(inp) {
    if (!this.id || this.why) return; // (not in yet, or out: nothing would take her keys)
    const keys = packInput(++this.seq, inp), k = readInput(keys); // (stepped by what the server will take: the same numbers)
    const last = this.snaps[this.snaps.length - 1];
    this.due++;
    if (!this.out.length && last) {
      const by = last.k + this.seq - last.a - 1; // (her keys are stepped one a step of the room, in their order)
      if (Math.abs(this.due - by) > DUE) this.due = by;
      this.sent = [last.k, this.due];
    }
    const rides = last ? last.them.filter(o => o.car).map(o => rideAt(o.id, o.car, this.due - last.k)) : [];
    this.out.push(keys);
    this.pending.push({ ...k, near: this.sim.monsters.near, rides, due: this.due });
    stepPvp(this.sim, k.inp); // (P: as the room steps it, before her step)
    this.sim.trams.at = this.due; // (the trams where the room's step her keys will be stepped at has them, as the room does: trams.js)
    this.sim.garage.meet(rides);
    const sim = this.sim, heard = sim.told;
    sim.step(k.inp);
    // (a drop taken is told by the room, TAKEN: her page takes it off the ground at once, and what its own step told of it is not kept)
    if (sim.told > heard && sim.events.some(e => e.n > heard && TAKEN.has(e.kind))) sim.events = sim.events.filter(e => e.n <= heard || !TAKEN.has(e.kind));
    this.asked();
  }

  // what her step only asked for is the server's to do: her blows to deal, a side task's gift to give, the anvil's luck to try
  asked() {
    const sim = this.sim;
    sim.monsters.out.length = 0;
    sim.quests.side.owed.length = 0;
    sim.loot.enchant.ask = null;
  }

  /**
   * The people of the street in her sight as the room has them at its step `now` (fractions too: a walker goes on along
   * her pavement between the room's words of her, protocol.js pedAt). Her own game has none (rivals.js arena): her page
   * draws these. @param {number} now
   */
  pedsAt(now) {
    const W = this.sim.world, out = [];
    for (const a of this.peds.values()) {
      const p = pedAt(W, a, now);
      if (p) out.push(p);
    }
    return out;
  }

  /** The frame's keys go; once a second, a ping. */
  flush() {
    const t = this.now();
    if (this.id && t - this.pinged > NET.ping * 1000) (this.pinged = t), this.say({ t: 'p', c: t });
    // (and where her page drew the others as she pressed them: the server tests her blows against them there; and
    // what the others' cars were put into her game by: `sent`)
    if (this.out.length) this.say({ t: 'i', k: this.out, at: Math.round(this.at), c: this.sent }), (this.out = []);
  }

  say(msg) {
    const s = JSON.stringify(msg);
    this.stats.outB += s.length;
    this.send(s);
  }

  // The snapshot made whole: what it does not carry is as the one before had it (protocol.js fresh). A copy: the
  // message as it came stays as it came
  whole(s) {
    const B = this.base, T = this.theirs;
    Object.assign(B.hero, s.me.hero);
    if (s.me.archer) B.archer = s.me.archer;
    if (s.me.ride) B.ride = s.me.ride;
    if (s.me.pv) B.pv = s.me.pv;
    for (const k of /** @type {const} */ (['worn', 'bag', 'cubes', 'drops', 'found'])) if (s.me[k]) /** @type {any} */ (B)[k] = s.me[k];
    for (const k in s.me.cards || {}) s.me.cards[k] === null ? delete B.cards[k] : (B.cards[k] = s.me.cards[k]); // (her cards: the kinds that changed; null: none of it left)
    const them = s.them.map(w => {
      const o = T.get(w.id) || { id: w.id, name: '', max: 1, hero: {}, archer: {}, car: null, pv: 0, bot: 0, wr: [0, 0] };
      const e = { id: w.id, name: w.name ?? o.name, max: w.max ?? o.max, hero: { ...o.hero, ...w.hero }, archer: { ...o.archer, ...w.archer }, car: 'car' in w ? w.car : o.car, pv: w.pv ?? o.pv, bot: w.bot ?? o.bot, wr: w.wr || o.wr, ev: w.ev || [] };
      if (w.archer.arrows) e.archer.arrows = w.archer.arrows.map(readArrow);
      T.set(w.id, e);
      return e;
    });
    for (const id of T.keys()) if (!them.some(o => o.id === id)) T.delete(id); // (gone)
    return { ...s, them };
  }

  /** @param msg  a snapshot (protocol.js Snapshot), as it came */
  snap(msg) {
    const sim = this.sim, h = sim.hero, A = sim.archer, s = this.whole(msg);
    this.stats.snaps++;
    this.stats.q = s.q;
    if (s.n !== undefined) this.n = s.n;
    // the creatures in her sight as of this snapshot: those of the one before, but what has changed and what is gone
    // (a WebSocket loses nothing: every snapshot stands on the one before it)
    const before = this.snaps.length ? this.snaps[this.snaps.length - 1].all : null;
    s.all = new Map(before);
    for (const a of s.mons) s.all.set(a[0], readMon(a));
    for (const id of s.gone) s.all.delete(id);
    for (const a of s.pd || []) this.peds.set(a[0], a); // (the people of the street: what changed, and who is gone)
    for (const id of s.pg || []) this.peds.delete(id);
    this.snaps.push(s); // (a WebSocket keeps the order: none comes after a later one)
    if (this.snaps.length > KEEP) this.snaps.shift();

    // Her game is the server's after her keys number `a`; the keys sent since are played over it again. What they
    // do was told as they were first played: told again, it would be heard twice (the tells are muted meanwhile).
    while (this.pending.length && this.pending[0].seq <= s.a) this.pending.shift();
    const was = { x: h.x, y: h.y, z: h.z }, old = { arrows: A.arrows, traps: A.traps, rains: A.rains };
    const car = sim.car && { x: sim.car.x, y: sim.car.y, z: sim.car.z };
    // (copies: her game steps them on, the server's word must stay as it came)
    const B = structuredClone(this.base);
    if (s.me.daily) (sim.daily.rec = s.me.daily.rec), (sim.daily.fight = s.me.daily.fight); // (her daily boss: the room's word)
    // (what she wears and has, what lies on the ground of her game: the room's word, her keys since played over it
    // again; before her hero's, which is as the room has her with what she wears)
    const L = sim.loot, D = sim.drops;
    Object.assign(L, { worn: B.worn, bag: B.bag, cards: B.cards });
    L.enchant.cubes = B.cubes;
    sim.stones.found = B.found; // (the towns she has stood in: the room's word, her steps since find on)
    [D.next, D.list] = B.drops;
    L.sum();
    for (const k in s.me.book || {}) s.me.book[k] ? (sim.book.kinds[k] = s.me.book[k]) : delete sim.book.kinds[k]; // (the bestiary: the kinds that changed; nothing of it is foreseen)
    Object.assign(h, B.hero);
    sim.garage.load(B.ride);
    A.arrows = B.archer.arrows;
    A.traps = B.archer.traps;
    A.rains = B.archer.rains;
    sim.tick = s.me.tick;
    Object.assign(pvpOf(sim), { on: B.pv[0] === 1, off: B.pv[1] }); // (her PvP: the room's word, her P since played again over it)
    if (s.sh !== undefined) sim.dungeons.shut = s.sh; // (the dungeons' seals: the room's word, as its creatures are)
    // (the chests in her sight she has not opened: the room's word, by their numbers; her F by one is foreseen as a key, opened by the room)
    for (const id of s.ch || []) this.chests.set(id, chestOf(sim.world, id));
    for (const id of s.chx || []) this.chests.delete(id);
    if (s.ch || s.chx) sim.chests.list = /** @type {import('../shared/chests.js').Chest[]} */ ([...this.chests.values()].filter(Boolean));
    // (her tasks: given by the server as she came in; where she is in them, the server's last word)
    if (s.me.quest) this.quest = s.me.quest;
    if (this.quest) Object.assign(sim.quests, { given: true, i: this.quest[0], got: this.quest[1] });
    if (s.me.side) this.side = s.me.side; // (her side tasks: the same, side-quests.js)
    if (this.side) sim.quests.side.fromWire(this.side);
    // (each step with the others as they were in it the first time: as the server has them for it, NET.rewind)
    const near = sim.monsters.near;
    sim.tell = () => {};
    try {
      for (const k of this.pending) {
        sim.monsters.near = k.near;
        stepPvp(sim, k.inp);
        sim.garage.meet(k.rides);
        sim.trams.at = k.due;
        sim.step(k.inp);
        this.asked();
      }
    } finally {
      delete sim.tell; // (her game tells again: Sim.prototype.tell)
      sim.monsters.near = near;
    }
    A.arrows = keep(old.arrows, A.arrows, sameShot);
    A.traps = keep(old.traps, A.traps, samePlace);
    A.rains = keep(old.rains, A.rains, samePlace);
    // (the first snapshot is her game as it is: no correction; her car, standing without her, may be put right too)
    const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    const off = this.snaps.length > 1 ? Math.max(far(h, was), car && sim.car ? far(sim.car, car) : 0) : 0;
    if (off > FIX) (this.stats.fixes++, (this.stats.fixMax = Math.max(this.stats.fixMax, off)));

    // her blows that landed (the server's word: her pictures and sounds of a blow follow them); the others' wait for
    // the moment they are drawn at; what was done to her is told in her game now
    const R = sim.monsters;
    for (const b of s.hits) {
      const { who, ...hit } = b;
      if (who !== this.id) {
        this.later.push({ k: s.k, id: who, hit });
        continue;
      }
      R.hits.push({ ...hit, n: ++R.struck, tick: sim.tick });
      if (R.hits.length > TOLD) R.hits.shift();
    }
    for (const e of s.news) {
      const { kind, n: _n, tick: _tick, ...more } = e; // (her game numbers its own events)
      sim.tell(kind, more);
    }
    for (const o of s.them) for (const e of o.ev) this.later.push({ k: s.k, id: o.id, ev: e });

    // her pace: a few of her keys should wait on the server, not more (she would lag), not none (it would walk her on by the last ones)
    const want = 1 + clamp((NET.queue.aim - s.q) * NET.pace.k, -NET.pace.most, NET.pace.most);
    this.pace += (want - this.pace) * NET.pace.ease;
  }

  /**
   * Once a frame: the others as they are drawn now, NET.behind steps in the past, and as bodies in her game (her
   * arrows stop at them as she sees them). @param {number} dt  s of the frame
   */
  draw(dt) {
    const S = this.snaps;
    if (!S.length) return;
    const want = S[S.length - 1].k - NET.behind;
    this.at = this.at < 0 || Math.abs(want - this.at) > CATCH ? want : this.at + dt / TICK + (want - this.at) * DRIFT;
    // the two snapshots round that moment (before the first: the first; after the last: the last, standing)
    let i = S.length - 1;
    while (i > 0 && S[i].k > this.at) i--;
    const a = S[i], b = S[Math.min(i + 1, S.length - 1)], f = b.k > a.k ? clamp((this.at - a.k) / (b.k - a.k), 0, 1) : 0;
    const A = new Map(a.them.map(o => [o.id, o])), B = new Map(b.them.map(o => [o.id, o])), last = S[S.length - 1];
    const s = Math.max(0, this.at - a.k) * TICK; // (s since the older one: what she shot flies on by so much)
    for (const o of last.them) {
      const ta = A.get(o.id) || B.get(o.id), tb = B.get(o.id) || ta;
      if (!ta) continue; // (she has just come: drawn once her moment is reached)
      let v = this.others.get(o.id);
      if (!v) this.others.set(o.id, (v = { id: o.id, name: o.name, max: o.max, pv: false, bot: false, view: { hero: null, archer: null, events: [], told: 0, monsters: { hits: [], struck: 0 } }, at: { x: 0, y: 0, z: 0, yaw: 0 } }));
      v.max = o.max;
      v.pv = o.pv === 1;
      v.bot = o.bot === 1;
      v.wr = o.wr; // (her armour's and weapon's tiers: what shows on her, client/hero-wear.js)
      v.view.hero = blendHero(ta.hero, tb.hero, f);
      const shots = later(ta.archer, s), V = v.view.archer;
      v.view.archer = V ? { arrows: keep(V.arrows, shots.arrows, sameShot), traps: keep(V.traps, shots.traps, samePlace), rains: keep(V.rains, shots.rains, samePlace) } : shots;
      Object.assign(v.at, { x: v.view.hero.x, y: v.view.hero.y, z: v.view.hero.z, yaw: v.view.hero.yaw });
    }
    for (const id of this.others.keys()) if (!last.them.some(o => o.id === id)) this.others.delete(id); // (gone)
    // what they did and the blows they dealt, now that they are drawn at that moment
    this.later = this.later.filter(l => {
      if (l.k > this.at) return true;
      const v = this.others.get(l.id);
      if (!v) return false;
      const V = v.view;
      if (l.ev) (V.events.push({ ...l.ev, n: ++V.told }), V.events.length > TOLD && V.events.shift());
      else (V.monsters.hits.push({ ...l.hit, n: ++V.monsters.struck }), V.monsters.hits.length > TOLD && V.monsters.hits.shift());
      return false;
    });
    // the bodies in her game: the others, and the creatures as they are drawn (her arrows stop at them as she sees them)
    // (one at the wheel is where her car is in this game: not in the past)
    for (const o of this.others.values()) {
      const c = o.view.hero.inCar && this.sim.cars.find(q => q.theirs === o.id);
      if (c) Object.assign(o.view.hero, { x: c.x, y: c.y, z: c.z }), Object.assign(o.at, { x: c.x, y: c.y, z: c.z });
    }
    const near = (this.sim.monsters.near = /** @type {any[]} */ ([...this.others.values()].map(o => bodyOf(o.id, o.name, o.view.hero, o.max, o.pv, pvpOf(this.sim).on))));
    for (const [id, tb] of b.all) near.push(blendMon(a.all.get(id) || tb, tb, f));
    // what the creatures shot is drawn as near to the server's now as the page knows it (she steps out of it with her
    // own feet, which are not in the past): flown on from the last snapshot
    const on = Math.max(0, this.at + NET.behind - last.k) * TICK;
    this.sim.monsters.shots = last.shots.map(readShot).filter(o => o.left > on).map(o => ({ ...o, x: o.x + o.vx * on, y: o.y + o.vy * on, z: o.z + o.vz * on }));
  }
}
