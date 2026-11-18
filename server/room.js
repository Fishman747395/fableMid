// The game online, on the server: the room of the players, their games, the steps, what each of them is sent.
// Nothing here knows of sockets (server/net.js is the wire): a test plays the room as it is (tools/online-test.js).
//
// The server is the only one who decides. Every player's game (an arena's Sim: shared/rivals.js) steps here once a
// TICK, by her keys in the order she pressed them: the page sends them, numbered, as she presses them, and steps her
// own copy of the game by them at once (it does not wait for the server: it predicts). 20 times a second the server
// tells her what her game is after which of her keys (`a`); the page takes that as the truth and steps the keys sent
// since over it again (reconciliation). The others it draws from these snapshots, a little in the past.
// The creatures are the room's own, one world of them for everybody (shared/herd.js): they step here once a TICK,
// go for the players and strike them in their games; a player's blow at one is noted in her game and dealt here.
// A player's car (C: shared/garage.js) is a car of her own game, stepped by her keys as she is. The others' cars are
// put into her game for every step as her page had them (`rides`: where they should be by now, client/link.js): each
// game moves its own car in a crash, so the room has nothing to deal between two cars; who is run over is hurt by a
// blow, as by an arrow.
// Her level is the room's word too (shared/progress.js): every player who struck a creature that falls gets its
// experience here, and a creature of a tier her level has not opened is not there for her at all (not sent, not in
// her game). Her level and experience are kept on the server's disk by who she is (server/players.js): read as she
// comes in, written every few seconds when they change and as she leaves.
// So are her tasks (shared/quests.js): begun in her game as she comes in (a new heroine stands out of the town, as
// alone), a creature that falls counted for each player who struck it (as its experience), kept with her level, and
// sent to her page when they change (her snapshot's `me.quest`). What her own keys do of them (she walks up to the
// elder) her page foresees; a kill comes to it as news.
import { TICK, NET, RIDE, HERO } from '../shared/config/core.js';
import { KEEP } from '../shared/config/progress.js';
import { opens, killed, setLevel } from '../shared/progress.js';
import { FIGHT, MON, SPECIES } from '../shared/config/bestiary.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { startOf, isFree } from '../shared/map.js';

import { arena, bodyOf, deal } from '../shared/rivals.js';
import { Herd } from '../shared/herd.js';
import { sealsOf, sealBit } from '../shared/dungeons.js';
import { PROTOCOL, PUBLIC, readInput, shotsOf, packMon, packShot, packRide, rideAt } from '../shared/protocol.js';

/**
 * A player in the room.
 * @typedef {Object} Player
 * @property {number} id
 * @property {string} name
 * @property {Sim} sim  her game
 * @property {(msg:object) => void} send
 * @property {() => void} close  her page is let go (the wire's end)
 * @property {number} active  the room's step of her last keys that did something (her place is given up after NET.idle)
 * @property {{seq:number, inp:import('../shared/sim.js').Input, at:number, from:number, now:number}[]} keys  her keys, waiting for their steps (at: the room's
 *   step her page drew the others at; from, now: what it put the others' cars into her game by: the step of the
 *   snapshot it had them from, and the step it rolled them on to)
 * @property {number} seq  the number of the last keys taken into `keys` (one that comes again, or late, is dropped)
 * @property {number} ack  the number of the last keys her game was stepped by
 * @property {import('../shared/sim.js').Input} last  those keys
 * @property {number} owed  steps her game is behind the room's time (it waits for her keys, then catches up)
 * @property {number} view  the room's step the others are put back to for her steps (where her page drew them)
 * @property {{k:number, x:number, y:number, z:number}[]} trail  where she was at the room's last steps, the newest last (NET.rewind)
 * @property {{k:number, car:import('../shared/protocol.js').RideWire | null}[]} rides  her car as the last snapshots carried it
 *   (null: she had none), the newest last: the others' games are given it from these (as their pages have it)
 * @property {number} seen  the number of the last event of her game that is either sent or hers (her keys did it)
 * @property {{kind:string, [more:string]:any}[]} news  what was done to her since the last snapshot
 * @property {{kind:string, [more:string]:any}[]} ev  what she did that the others see and hear, since the last snapshot
 * @property {Map<number, string>} sent  the creatures she has been sent and that are in her sight, each as it was sent last (a snapshot carries only what has changed)
 * @property {string | null} record  whose record her progress is kept in (server/players.js recordOf); null: kept nowhere
 * @property {import('./players.js').Kept} kept  her level, experience and task as they were last read or written
 * @property {string} quest  her task as her page was last sent it (protocol.js QuestWire, joined; '': not yet)
 */

const APART = 1e-3; // m: two players nearer than this are one place (walk)
// she stands, looking where she looked: her keys have not come for too long
const still = inp => ({ ...NO_INPUT, aim: inp.aim });
// keys that do something (a page on its start screen sends keys too, pressing nothing)
const busy = inp => inp.mx !== 0 || inp.mz !== 0 || inp.jump || inp.attack || inp.dash || !!inp.roll || !!inp.spell || inp.swap || inp.use || !!inp.throttle || !!inp.steer;
const RIDES = Math.ceil(1 / TICK / NET.snap); // snapshots' cars kept: a second of them (the newest one a page has is older by the wire's time there and back)
// what of her game is kept on the server's disk (server/players.js): her level, her experience, her task
const keptOf = sim => ({ lvl: sim.hero.lvl, xp: sim.hero.xp, quest: { i: sim.quests.i, got: sim.quests.got } });
const sameKept = (a, b) => a.lvl === b.lvl && a.xp === b.xp && a.quest.i === b.quest.i && a.quest.got === b.quest.got;

export class Room {
  /**
   * @param world  the map (map.js buildMap): every player's game is on it
   * @param {import('./players.js').Players | null} [store]  where the players' progress is kept (none: nowhere, a test's room)
   */
  constructor(world, store = null) {
    this.world = world;
    this.store = store;
    /** Is the session `sid` the developer's? (server/net.js says; a room of its own: nobody is) @type {(sid:unknown) => boolean} */
    this.dev = () => false;
    /** @type {Map<number, Player>} */
    this.players = new Map();
    this.tick = 0; // the room's steps
    this.nextId = 1;
    /** The blows that landed since the last snapshot, each with its striker's number. @type {object[]} */
    this.hits = [];
    this.herd = new Herd(world); // the creatures: the packs round the cities, as in the game alone
    this.seals = sealsOf(this.herd); // the dungeons' seals shut now (their wardens are the herd's): every player's game is told
    this.struck = 0; // the number of the herd's last blow taken into `hits`
  }

  /**
   * A player comes in: her game is made (her level, experience and task as they were kept; her tasks begun) and she
   * is told her number.
   * The same player in the room already (another page of hers): that page is let go first. Null: the room is full.
   * @param {(msg:object) => void} send  how she is told something @param {() => void} [close]  how her page is let go
   * @param {string | null} [record]  whose record her progress is (server/players.js recordOf); none: kept nowhere
   * @param {{from?:string | null, by?:string}} [o]  from: a record to begin with while hers has none yet (her
   *   browser's, the first time she comes in with her wallet: what she earned goes with her); by: what her record is
   *   kept by, for her page to say ('wallet', 'browser')
   */
  join(send, close = () => {}, record = null, o = {}) {
    const twin = record && [...this.players.values()].find(o => o.record === record);
    if (twin) twin.send({ t: 'no', why: 'elsewhere' }), this.leave(twin.id), twin.close();
    if (this.players.size >= NET.players) return send({ t: 'no', why: 'full' }), null;
    const id = this.nextId++, sim = arena(new Sim(this.world));
    sim.hero.safe = FIGHT.safe; // (she has just come into the world: nothing hurts her for a while, as after rising)
    const h = Object.assign(sim.hero, this.entry());
    const kept = (record && this.store && (this.store.read(record) || (o.from && this.store.read(o.from)))) || { lvl: 1, xp: 0, quest: { i: 0, got: 0 } };
    h.lvl = kept.lvl;
    h.xp = kept.xp;
    h.hp = sim.loot.hpMax; // (whole, at her level)
    h.mp = sim.loot.mpMax;
    sim.garage.color = RIDE.colors[(id - 1) % RIDE.colors.length];
    // her tasks, where she was in them: a new heroine is put out of the town, facing it, as alone (quests.js begin);
    // with somebody there already, she comes in beside her (no two come into one spot). The task given is told to
    // her page in her first snapshot (news: `seen` is from before it)
    const told = sim.told, at = { x: h.x, z: h.z };
    Object.assign(sim.quests, kept.quest).begin();
    if ((h.x !== at.x || h.z !== at.z) && !this.free(h)) Object.assign(h, this.entry(h));
    /** @type {Player} */
    const p = { id, name: `Игрок ${id}`, sim, send, close, active: this.tick, keys: [], seq: 0, ack: 0, last: NO_INPUT, owed: 0, view: this.tick, trail: [{ k: this.tick, x: h.x, y: h.y, z: h.z }], rides: [{ k: this.tick, car: null }], seen: told, news: [], ev: [], sent: new Map(), record, kept: keptOf(sim), quest: '' };
    for (const o of this.players.values()) o.sim.tell('joined', { name: p.name });
    this.players.set(id, p);
    send({ t: 'hi', v: PROTOCOL, id, name: p.name, kept: record && this.store ? o.by || 'browser' : '' });
    return p;
  }

  // Where a player comes in: where the game begins (map.js startOf), or another place `at` (a new heroine's, out of
  // the town: quests.js begin), or, with somebody standing there, the free place nearest to it where she stands in
  // nobody: rings of NET.entry m round it, six places more in each. No two come into one spot.
  entry(at = startOf(this.world)) {
    const W = this.world;
    for (let k = 0; k <= NET.players; k++)
      for (let i = 0; i < Math.max(1, 6 * k); i++) {
        const a = at.yaw + (i * Math.PI) / (3 * k || 1), x = at.x + Math.sin(a) * k * NET.entry, z = at.z + Math.cos(a) * k * NET.entry, y = W.surfaceAt(x, z);
        if (isFree(W, x, z, HERO.r, y) && this.free({ x, z })) return { x, y, z };
      }
    return { x: at.x, y: W.surfaceAt(at.x, at.z), z: at.z };
  }

  // nobody of the room stands at the place (two bodies' radii from it)
  free(at) {
    for (const p of this.players.values()) if (Math.hypot(p.sim.hero.x - at.x, p.sim.hero.z - at.z) < 2 * HERO.r) return false;
    return true;
  }

  /** She is gone (her page was closed, or said nothing too long): her progress is written. */
  leave(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.keep(p);
    this.players.delete(id);
    for (const o of this.players.values()) o.sim.tell('left', { name: p.name });
  }

  /** Her level, experience and task are written, if they have changed since they were last. @param {Player} p */
  keep(p) {
    const now = keptOf(p.sim);
    if (!this.store || !p.record || sameKept(p.kept, now)) return;
    if (this.store.write(p.record, now)) p.kept = now;
  }

  /**
   * The developer sets her level (client/progress-hud.js: her keys); the word of anyone else is not taken. Returns
   * whether it was. @param {Player} p @param {unknown} lv @param {unknown} sid  her session (dev-gate.js)
   */
  levelTo(p, lv, sid) {
    if (typeof lv !== 'number' || !Number.isFinite(lv) || !this.dev(sid)) return false;
    setLevel(p.sim, lv);
    return true;
  }

  /**
   * Her keys of the steps of one frame, the room's step her page drew the others at as she pressed them, and what it
   * put the others' cars into her game by (protocol.js: `c`; none said: as the room has them now). What is
   * not keys, or comes again, or comes late (a later step has been taken already), is dropped; so are the oldest when
   * too many wait (she would fall further and further behind her hands).
   * @param {Player} p @param {unknown} list @param {unknown} [at] @param {unknown} [c]
   */
  input(p, list, at, c) {
    if (!Array.isArray(list)) return;
    const view = Number.isFinite(at) ? Math.round(/** @type {number} */ (at)) : this.tick;
    const [from, now] = Array.isArray(c) && c.length === 2 && c.every(Number.isFinite) ? c.map(Math.round) : [this.tick, this.tick];
    const first = Math.max(0, list.length - NET.queue.most);
    list.slice(first).forEach((a, i) => {
      const k = readInput(a);
      if (!k || k.seq <= p.seq) return;
      p.seq = k.seq;
      p.keys.push({ ...k, at: view, from, now: now + first + i }); // (the others' cars: a step on with each of her steps)
    });
    if (p.keys.length > NET.queue.most) p.keys.splice(0, p.keys.length - NET.queue.most);
  }

  /**
   * One step of the room: every player's game, then the blows they dealt each other; a snapshot every NET.snap steps.
   * Her game is stepped by her keys only, as many as have come and the room's time allows: her keys late, it waits
   * (and catches up), so that it never takes a step she did not press and the page foresaw (NET.hold). Never more
   * steps than the room's time: a page that sends keys too fast does not make her quicker.
   */
  step() {
    // (who has pressed nothing for NET.idle s gives her place up: a tab left open must not hold one of the few)
    for (const p of this.players.values()) if (this.tick - p.active > NET.idle / TICK) p.send({ t: 'no', why: 'idle' }), this.leave(p.id), p.close();
    const list = [...this.players.values()];
    for (const p of list) {
      this.gather(p); // (what was told in her game between two steps: someone came or went)
      p.sim.dungeons.shut = this.seals; // (the room's word: her game holds her back by them as the game alone does)
      p.owed++;
      for (let n = 0; p.owed > 0 && p.keys.length && n <= NET.catchUp; n++, p.owed--) {
        const k = p.keys.shift();
        p.last = k.inp;
        p.ack = k.seq;
        if (busy(k.inp)) p.active = this.tick;
        p.view = Math.max(this.tick - NET.rewind, Math.min(this.tick, k.at));
        this.walk(p, k.inp, list, k.from, k.now);
      }
      if (p.owed > NET.hold) (this.walk(p, still(p.last), list, this.tick, this.tick), p.owed--);
    }
    // the blows: each dealt in the struck one's game, or to the room's creature
    for (const p of list) {
      const R = /** @type {import('../shared/rivals.js').Rivals} */ (/** @type {any} */ (p.sim.monsters));
      for (const b of R.out) {
        if (b.to < 0) {
          this.herd.take(p, b);
          continue;
        }
        const q = this.players.get(b.to), hit = q && deal(p.sim, q.sim, b, { from: p.name, to: q.name });
        if (hit) this.hits.push({ ...hit, who: p.id });
      }
      R.out.length = 0;
    }
    this.herd.step(TICK, this.tick + 1, list);
    this.afterHerd(list);
    this.sealed(list);
    for (const p of list) this.gather(p);
    this.tick++;
    if (this.store && this.tick % Math.round(KEEP.every / TICK) === 0) for (const p of list) this.keep(p);
    for (const p of list) {
      const h = p.sim.hero;
      p.trail.push({ k: this.tick, x: h.x, y: h.y, z: h.z });
      if (p.trail.length > NET.rewind + 1) p.trail.shift();
    }
    if (this.tick % NET.snap) return;
    for (const p of list) {
      p.rides.push({ k: this.tick, car: p.sim.car ? packRide(p.sim.car, p.sim.hero.inCar ? p.last : null) : null });
      if (p.rides.length > RIDES) p.rides.shift();
    }
    const packed = new Map();
    for (const p of list) p.send(this.snapshot(p, list, packed));
    for (const p of list) (p.news = []), (p.ev = []);
    this.hits = [];
  }

  // What the creatures' step has left: the blows that landed on them (each told to its striker's game, as a blow to a
  // player is, and to those near), whom they fell to (each who struck one gets its experience, by her own level, and
  // counts it for her task: progress.js killed), and what they did that is seen and heard, told to those near whose
  // level has opened its tier.
  afterHerd(list) {
    const H = this.herd, near = (a, h) => Math.abs(a.x - h.x) <= NET.sight && Math.abs(a.z - h.z) <= NET.sight;
    for (const b of H.hits) {
      if (b.n <= this.struck) continue;
      const who = /** @type {number} */ (/** @type {any} */ (b.by)), hit = { ...b, by: 'hero' }, p = this.players.get(who);
      this.hits.push({ ...hit, who });
      if (!p) continue;
      const R = p.sim.monsters;
      R.hits.push({ ...hit, n: ++R.struck, tick: p.sim.tick });
      if (R.hits.length > MON.hits) R.hits.shift();
    }
    this.struck = H.struck;
    for (const f of H.fallen) {
      this.players.get(f.who)?.sim.tell('felled', { name: SPECIES[f.kind].name });
      for (const id of f.all) {
        const p = this.players.get(id);
        if (p) killed(p.sim, f);
      }
    }
    for (const t of H.told) for (const p of list) if (near(t, p.sim.hero) && opens(p.sim.hero.lvl, t.tier)) p.sim.tell(t.kind, t.data);
    H.fallen.length = H.told.length = 0;
  }

  // The dungeons' seals as the herd holds them now: one that opens (its last warden fell) is told to the players in its
  // dungeon; one that shuts again (a warden stood again) too.
  sealed(list) {
    const was = this.seals;
    this.seals = sealsOf(this.herd);
    if (was === this.seals) return;
    for (const d of this.world.dungeons)
      for (let g = 0; g < d.gates; g++) {
        const bit = sealBit(d.i, g);
        if ((was & bit) === (this.seals & bit)) continue;
        for (const p of list) if (this.world.dunAt(p.sim.hero.x, p.sim.hero.z) === d) p.sim.tell(this.seals & bit ? 'sealBack' : 'sealOpen', { name: d.name });
      }
  }

  // One step of her game. The others, and the creatures in her sight, are in it as bodies where her page drew them
  // (her view: NET.rewind), as they are now otherwise (fallen or not, their health); the others' cars as her page
  // had them: as the snapshot of the step `from` carried each, rolled on to the step `now` (protocol.js rideAt), and
  // one at the wheel where her car is. What she did by it the page has foreseen; what of that is seen and heard
  // goes to the others.
  walk(p, inp, list, from, now) {
    const rides = new Map();
    for (const o of list) {
      const r = o === p ? null : o.rides.findLast(q => q.k <= from) || o.rides[0];
      if (r && r.car) rides.set(o.id, rideAt(o.id, r.car, now - r.k));
    }
    const near = (p.sim.monsters.near = /** @type {any[]} */ (this.herd.seen(p.sim.hero, p.view, p.sim.hero.lvl)));
    for (const o of list) {
      if (o === p) continue;
      const at = o.trail.findLast(t => t.k <= p.view) || o.trail[0], h = p.sim.hero;
      // (two at one place to a hair, both just come in or just risen, would be pushed out of each other the same way
      // for ever, across the map: each has the other a hair aside, by their numbers, and they step apart)
      const aside = Math.abs(at.x - h.x) < APART && Math.abs(at.z - h.z) < APART ? (o.id > p.id ? APART : -APART) : 0;
      const c = o.sim.hero.inCar && rides.get(o.id);
      near.push(bodyOf(o.id, o.name, c ? { ...o.sim.hero, x: c.x, y: c.y, z: c.z } : { ...o.sim.hero, x: at.x + aside, y: at.y, z: at.z }, o.sim.loot.hpMax));
    }
    p.sim.garage.meet([...rides.values()]);
    p.sim.step(inp);
    for (const e of p.sim.events) if (e.n > p.seen && PUBLIC.has(e.kind)) p.ev.push({ ...e, x: p.sim.hero.x, y: p.sim.hero.y, z: p.sim.hero.z });
    p.seen = p.sim.told;
  }

  // what has been told in her game since it was last looked at, and not by her keys: news for her
  gather(p) {
    for (const e of p.sim.events) if (e.n > p.seen) p.news.push(e);
    p.seen = p.sim.told;
  }

  /**
   * What she is sent: her game as it is after her last keys taken (her task only when it has changed), the others as
   * they are, the creatures in her sight that have changed, the blows near her, the news. A creature of a tier her
   * level has not opened is not sent, nor what it shoots, nor a blow that lands on it.
   * @param {Player} p @param {Player[]} list @param {Map<object, {a:number[], s:string}>} [packed]  the creatures
   *   as they go on the wire, worked out once for all the players of this snapshot @returns {object}
   */
  snapshot(p, list, packed = new Map()) {
    const h = p.sim.hero, H = this.herd, near = a => Math.abs(a.x - h.x) <= NET.sight && Math.abs(a.z - h.z) <= NET.sight;
    const mons = [], gone = [], seen = new Set();
    for (const m of H.near) {
      if (!near(m) || !opens(h.lvl, m.tier)) continue;
      let w = packed.get(m);
      if (!w) packed.set(m, (w = { a: packMon(m), s: '' })), (w.s = w.a.join());
      seen.add(-m.id);
      if (p.sent.get(-m.id) === w.s) continue;
      p.sent.set(-m.id, w.s);
      mons.push(w.a);
    }
    for (const id of p.sent.keys()) if (!seen.has(id)) (gone.push(id), p.sent.delete(id));
    const Q = p.sim.quests, quest = /** @type {import('../shared/protocol.js').QuestWire} */ ([Q.i, Q.got]), was = p.quest;
    p.quest = quest.join();
    return {
      t: 's', k: this.tick, a: p.ack, q: p.keys.length,
      me: { tick: p.sim.tick, hero: p.sim.hero, archer: shotsOf(p.sim), ride: p.sim.garage.state(), ...(p.quest !== was && { quest }) },
      them: list.filter(o => o !== p).map(o => ({ id: o.id, name: o.name, max: o.sim.loot.hpMax, hero: o.sim.hero, archer: shotsOf(o.sim), car: o.rides[o.rides.length - 1].car, ev: o.ev })),
      mons, gone, shots: H.shots.filter(s => near(s) && opens(h.lvl, SPECIES[s.kind].tier)).map(packShot),
      hits: this.hits.filter(b => (b.who === p.id || near(b)) && (!b.tier || opens(h.lvl, b.tier))), news: p.news, sh: this.seals,
    };
  }
}
