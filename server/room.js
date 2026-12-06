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
// Her PvP is the room's word too (P: rivals.js stepPvp, stepped in her game by her keys): a blow between two players
// is dealt only if both have it on (deal); her page is told hers, and the others theirs, only when it changes.
// Her level is the room's word too (shared/progress.js): every player who struck a creature that falls gets its
// experience here, and a creature of a tier her level has not opened is not there for her at all (not sent, not in
// her game). Her level and experience are kept on the server's disk by who she is (server/players.js): read as she
// comes in, written every few seconds when they change and as she leaves. So is what she wears (a kill's or a chest's
// thing is hers on the server: her page is sent it as she comes in, `me.worn`).
// What a creature leaves is each striker's own (shared/loot.js drop, by her own luck: nobody takes another's): it
// lies on the ground of her game on the server (shared/drops.js), is picked up by her keys as alone (her page
// foresees it off the ground; the note of it is the room's, protocol.js TAKEN), and what she then carries, her cards, her cubes and the bestiary are kept with her level. Her page is
// sent each when it changes (`me.drops`, `me.bag`, `me.cards`, `me.cubes`, `me.book`). What is luck by her own key (a
// side task's gift, a try at the smith's anvil) her key only asks for: the room gives it, and tells her page as news.
// So are her tasks (shared/quests.js): begun in her game as she comes in (a new heroine stands out of the town, as
// alone), a creature that falls counted for each player who struck it (as its experience), kept with her level, and
// sent to her page when they change (her snapshot's `me.quest`). What her own keys do of them (she walks up to the
// elder) her page foresees; a kill comes to it as news. Her side tasks (shared/side-quests.js) the same way (`me.side`):
// her F by a person is her key, a creature felled for one is counted by the room.
// The chests are the room's too (shared/chests.js Pool: one world of them for everybody, each player's own to open,
// once): her F by one is a note of her game (`ask`) answered here: near enough, not opened by her, and what was in it
// (rolled for her alone, given in her game: experience, a thing to wear). She is sent the numbers of those in her
// sight she has not opened, when they change (`ch`, `chx`), and what she wears when it changes (`me.worn`).
// A snapshot carries only what has changed since the last one SHE was sent (protocol.js fresh; the creatures: `sent`),
// so one may be skipped and nothing is missed: a hidden page is sent none (it draws nothing), and a page behind (her
// line is slow: what was sent has not gone, or she has not had it) is sent the next only once it has caught up. So a
// slow line makes her game come in steps, never piles up on the server until she is shut out (server/net.js).
import { TICK, NET, RIDE, HERO } from '../shared/config/core.js';
import { KEEP } from '../shared/config/progress.js';
import { opens, killed, setLevel } from '../shared/progress.js';
import { outfit } from '../shared/noob.js';
import { FIGHT, MON, SPECIES } from '../shared/config/bestiary.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { rng } from '../shared/noise.js';
import { startOf, isFree } from '../shared/map.js';
import { comeAt } from '../shared/waystones.js';
import { arrivalOf } from '../shared/map-ways.js';

import { arena, bodyOf, deal, stepPvp, pvpOf } from '../shared/rivals.js';
import { Herd } from '../shared/herd.js';
import { sealsOf, sealBit, sealWords } from '../shared/dungeons.js';
import { PROTOCOL, PUBLIC, TAKEN, readInput, shotsOf, packMon, packShot, packRide, rideAt, keysOf, fresh, othersOf, milli, packPed } from '../shared/protocol.js';
import { RoomPeds } from '../shared/room-peds.js';
import { noSide, sideWire } from '../shared/side-quests.js';
import { Pool, give } from '../shared/chests.js';
import { CHESTS } from '../shared/config/chests.js';
import { copyItem } from '../shared/save.js';
import { dayOf, noDaily } from '../shared/daily.js';
import { DAILY } from '../shared/config/daily.js';
import { BotGuard } from './bot-guard.js';
import { pilot, orphan, playable, robotKeys, tooLong } from './away.js';

/**
 * A player in the room.
 * @typedef {Object} Player
 * @property {number} id
 * @property {string} name
 * @property {Sim} sim  her game
 * @property {(msg:object) => void} send
 * @property {() => void} close  her page is let go (the wire's end)
 * @property {number} active  the room's step of her last keys that did something (her place is given up after NET.idle)
 * @property {boolean} auto  her page's auto-battle is on (its word {t:'a'}): the room plays her while her page cannot (server/away.js)
 * @property {import('../shared/autobattle.js').AutoBattle | null} robot  the room's hand on her now (her page hidden or gone); null: her page's keys
 * @property {boolean} orphan  her page is gone and she stays, played by the room
 * @property {{at:number, lvl:number, kills:number} | null} away  since when (the room's step) the room has played her, her level then, its kills before this hand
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
 * @property {number} who  who she is to the chests (shared/chests.js Pool): by her record, so that coming in again opens none anew; with none, her number
 * @property {Set<number>} chests  the chests her page was sent and has not been told gone
 * @property {import('./players.js').Kept} kept  her level, experience and task as they were last read or written
 * @property {string} quest  her task as her page was last sent it (protocol.js QuestWire, joined; '': not yet)
 * @property {string} side  her side tasks as her page was last sent them (protocol.js SideWire, as JSON; '': not yet)
 * @property {() => boolean} busy  what was sent to her page has not gone yet (server/net.js: her socket's bytes waiting)
 * @property {boolean} hidden  her page says its tab is hidden: it is sent no snapshots
 * @property {number | null} has  the room's step of the newest snapshot her page says it has had (her keys' `c`); null: it has said nothing yet
 * @property {{k:number, alone:boolean}[]} flight  the snapshots she was sent and has not had yet, the oldest first: the room's step of each, and whether it was sent into an empty line
 * @property {number[]} probes  her line's time there and back, in steps, as the last NET.probes snapshots sent into an empty line took it (from sent to her keys saying she has had it)
 * @property {number} probed  the room's step the last of them was had
 * @property {boolean} drain  her line is let empty (nothing more is sent her until she has had all): the next shows how quick it is
 * @property {number[]} carried  the room's steps at which she said she had had one more snapshot, of the last NET.span
 * @property {{hero:Map<string, unknown>, archer:string, ride:string, pv:string, worn:string, bag:string, cubes:string, drops:string, found:string, cards:Map<string, unknown>, book:Map<string, unknown>, daily:string}} mine  her own game as her page was last sent it (protocol.js fresh)
 * @property {Map<number, {hero:Map<string, unknown>, archer:Map<string, unknown>, name:string, max:number, car:string, pv:0 | 1, bot?:1}>} theirs  each of the others in her sight (NET.peers) as her page was last sent her: these are bodies in her game
 * @property {number} n  how many played in the room as her page was last told (-1: not yet)
 * @property {{hits:object[], ev:{id:number, ev:object}[]}} owe  the blows near her and what the others did, of the snapshots she was not sent (behind, not hidden)
 * @property {Map<number, string | null>} peds  the people of the street in her sight as she was last sent each (protocol.js packPed: what must change for her to be sent again)
 * @property {boolean} bot  she is the bot of the stream (server/bot-guard.js: by her record, listed in the server's own environment)
 * @property {boolean} down  she lay fallen after the room's last step (the bot's falls are counted as they begin)
 */

const APART = 1e-3; // m: two players nearer than this are one place (walk)
// she stands, looking where she looked: her keys have not come for too long
const still = inp => ({ ...NO_INPUT, aim: inp.aim });
// keys that do something (a page on its start screen sends keys too, pressing nothing)
const busy = inp => inp.mx !== 0 || inp.mz !== 0 || inp.jump || inp.attack || inp.dash || !!inp.roll || !!inp.spell || inp.swap || inp.use || !!inp.throttle || !!inp.steer;
const RIDES = Math.ceil(1 / TICK / NET.snap);
const within = (a, b, d) => Math.abs(a.x - b.x) <= d && Math.abs(a.z - b.z) <= d; // (a square, as a creature's sight is: no root)
const last = (list, n) => (list.length > n && list.splice(0, list.length - n), list); // (the newest n of what waits for a page) // snapshots' cars kept: a second of them (the newest one a page has is older by the wire's time there and back)
// what of her game is kept on the server's disk (server/players.js): her level, her experience, her task, her side tasks, her way, what she wears and carries, her cards, her cubes, her drops' luck, the bestiary, her daily boss's record
const lootOf = sim => ({ worn: sim.loot.worn.map(it => it && copyItem(it)), bag: sim.loot.bag.map(copyItem), cards: { ...sim.loot.cards }, cubes: sim.loot.enchant.save(), pity: sim.loot.pity, book: Object.fromEntries(Object.entries(sim.book.kinds).map(([k, row]) => [k, [...row]])) });
const keptOf = sim => ({ lvl: sim.hero.lvl, xp: sim.hero.xp, quest: { i: sim.quests.i, got: sim.quests.got }, side: sim.quests.side.save(), spec: sim.hero.spec, ...lootOf(sim), daily: { ...sim.daily.rec }, at: sim.stones.place(), found: [...sim.stones.found] });
const WORDS = /** @type {const} */ (['side', 'worn', 'bag', 'cards', 'cubes', 'book', 'daily', 'at', 'found']);
const sameKept = (a, b) => a.lvl === b.lvl && a.xp === b.xp && a.spec === b.spec && a.quest.i === b.quest.i && a.quest.got === b.quest.got && a.pity === b.pity && WORDS.every(k => JSON.stringify(a[k]) === JSON.stringify(b[k]));
const LUCK = [0x9e3779b1, 0x85ebca6b]; // (a visit's own luck: who she is and the room's step she came in at, each stirred by one of these)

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
    this.peds = new RoomPeds(world); // the people of a real city's streets round the players (room-peds.js)
    this.seals = sealsOf(this.herd); // the dungeons' seals shut now (their wardens are the herd's): every player's game is told
    this.struck = 0; // the number of the herd's last blow taken into `hits`
    /** The server's clock, ms (the day of the daily boss is by it: shared/daily.js dayOf; a test gives its own). */
    this.now = () => Date.now();
    this.chests = new Pool(world); // the chests: which lie where, who has opened which
    /** The bot of the stream: who it is, its PvP, its falls and its shield (server/net.js gives the server's; a room of its own: nobody). */
    this.guard = new BotGuard();
    /** What the game counts of its players' first minutes (server/stats.js: one for every room, server/net.js; a room of its own: nothing). @type {import('./stats.js').Stats | null} */
    this.stats = null;
  }

  /**
   * A player comes in: her game is made (her level, experience and task as they were kept; her tasks begun) and she
   * is told her number.
   * The same player in the room already (another page of hers): that page is let go first. Null: the room is full.
   * @param {(msg:object) => void} send  how she is told something @param {() => void} [close]  how her page is let go
   * @param {string | null} [record]  whose record her progress is (server/players.js recordOf); none: kept nowhere
   * @param {{from?:string | null, by?:string, busy?:() => boolean, at?:string | null, was?:ReturnType<typeof import('./away.js').handOver> | null}} [o]  from: a record to begin with while hers has none yet (her
   *   browser's, the first time she comes in with her wallet: what she earned goes with her); by: what her record is
   *   kept by, for her page to say ('wallet', 'browser'); busy: has what was sent to her page not gone yet (her socket);
   *   at: the portal from the other map she came through (shared/map-ways.js): she comes in before its twin here;
   *   was: the room played her while her page was gone (server/away.js handOver): she comes in where she is, told what she did
   */
  join(send, close = () => {}, record = null, o = {}) {
    const twin = record && [...this.players.values()].find(o => o.record === record);
    if (twin) twin.send({ t: 'no', why: 'elsewhere' }), this.leave(twin.id), twin.close();
    if (this.players.size >= NET.players) return send({ t: 'no', why: 'full' }), null;
    const id = this.nextId++, sim = arena(new Sim(this.world)), bot = this.guard.is(record);
    sim.hero.safe = FIGHT.safe; // (she has just come into the world: nothing hurts her for a while, as after rising)
    const h = Object.assign(sim.hero, this.entry());
    const found = record && this.store && (this.store.read(record) || (o.from && this.store.read(o.from)));
    const kept = found || { lvl: 1, xp: 0, quest: { i: 0, got: 0 }, side: noSide() };
    h.lvl = kept.lvl;
    h.xp = kept.xp;
    h.spec = kept.spec || ''; // (her way, chosen at the change of class: shared/spec.js)
    const bare = JSON.stringify(sim.loot.worn); // (nothing on: what her page has as it begins; what she wears is sent if it is more)
    if (kept.worn) (sim.loot.worn = kept.worn.map(it => it && copyItem(it))), sim.loot.sum(); // (what she wears: what it gives her counts from her first step)
    if (record && !found) outfit(sim); // (a player with no record yet, while the trainee island is shut: white things, as her page dresses a new game alone)
    // (what she carries, her cards, her cubes, the bestiary, as they were kept; what a kill leaves her this visit by
    // this visit's own luck: from the map's seed alone every visit would begin with the same drops)
    const L = sim.loot, who = record ? parseInt(record.slice(0, 12), 16) : id, luck = n => rng((this.world.seed ^ Math.imul(who + n, LUCK[0]) ^ Math.imul(this.tick + n, LUCK[1])) | 0);
    if (kept.bag) L.bag = kept.bag.map(copyItem);
    if (kept.cards) L.cards = { ...kept.cards };
    if (kept.cubes) L.enchant.cubes = [...kept.cubes];
    if (kept.book) sim.book.kinds = Object.fromEntries(Object.entries(kept.book).map(([k, row]) => [k, [...row]]));
    L.pity = kept.pity || 0;
    [L.fate, L.deck, L.enchant.deck, sim.drops.random] = [1, 2, 3, 4].map(luck);
    h.hp = sim.loot.hpMax; // (whole, at her level and with what she wears)
    // the daily boss: her record; her arena, the first nobody of the room has; her boss is the room's (its herd's), after her
    const D = sim.daily, taken = new Set([...this.players.values()].map(o => o.sim.daily.slot));
    D.rec = kept.daily || noDaily();
    D.slot = [...Array(DAILY.arena.n).keys()].find(i => !taken.has(i)) ?? 0;
    D.day = dayOf(this.now());
    h.mp = sim.loot.mpMax;
    sim.garage.color = RIDE.colors[(id - 1) % RIDE.colors.length];
    // her tasks, where she was in them: a new heroine is put out of the town, facing it, as alone (quests.js begin);
    // with somebody there already, she comes in beside her (no two come into one spot). The task given is told to
    // her page in her first snapshot (news: `seen` is from before it)
    const told = sim.told, at = { x: h.x, z: h.z };
    sim.quests.side.load(kept.side || noSide());
    Object.assign(sim.quests, kept.quest).begin();
    if ((h.x !== at.x || h.z !== at.z) && !this.free(h)) Object.assign(h, this.entry(h));
    // (come through a portal from the other map: before its twin, looking away from it, whoever she is: as alone, client/map-way.js arrive)
    const came = arrivalOf(this.world, o.at);
    // (else in the place her record kept, the town she was by: waystones.js; none, or a land not open to her: where the game begins)
    const back = !came && !o.at && !sim.noob.on() ? comeAt(sim, kept.at || '') : null;
    sim.stones.load(kept.at || '', kept.found || [], false);
    if (came || back) Object.assign(h, this.entry(came || back), { yaw: (came || back).yaw });
    const was = o.was;
    if (was) Object.assign(h, this.entry(was), { yaw: was.yaw }), sim.tell('away', { secs: was.secs, up: was.up, lvl: was.lvl, kills: was.kills }); // (the room played her meanwhile: where she is, and what she did)
    /** @type {Player} */
    const p = { id, name: this.guard.name(bot, id), bot, down: false, sim, send, close, active: this.tick, keys: [], seq: 0, ack: 0, last: NO_INPUT, owed: 0, view: this.tick, trail: [{ k: this.tick, x: h.x, y: h.y, z: h.z }], rides: [{ k: this.tick, car: null }], seen: told, news: [], ev: [], sent: new Map(), record, who, chests: new Set(), kept: keptOf(sim), quest: '', side: '',
      busy: o.busy || (() => false), peds: new Map(), hidden: false, has: null, flight: [], probes: [], probed: 0, drain: false, carried: [], mine: { hero: new Map(), archer: '', ride: '', pv: '0,0', worn: bare, bag: '[]', cubes: '[0,0,0,0,0]', drops: '[1,[]]', found: '[]', cards: new Map(), book: new Map(), daily: '' }, theirs: new Map(), n: -1, auto: false, robot: null, orphan: false, away: null, owe: { hits: [], ev: [] } };
    D.spawn = (kind, x, z, o) => Object.assign(this.herd.add(kind, x, z, o), { foe: id });
    D.bossBy = n => this.herd.loose.find(m => m.id === n) || null;
    for (const o of this.players.values()) o.sim.tell('joined', { name: p.name });
    this.players.set(id, p);
    this.stats?.join(p, this, o.from || null); // (new, come back, or in again: before her record is next written)
    this.guard.before(p); // (the bot: its PvP on from its first snapshot)
    this.guard.after(p); // (and its shield, come in again after it fell too often of late)
    send({ t: 'hi', v: PROTOCOL, id, name: p.name, kept: record && this.store ? o.by || 'browser' : '', ...(bot && { bot: 1 }), ...(was && { auto: 1 }) });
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
    const F = p.sim.daily.fight, boss = F && p.sim.daily.bossBy(F.id);
    if (boss) boss.gone = true; // (her boss of the day leaves with her: the attempt was spent as the fight began)
    this.keep(p);
    this.stats?.leave(p);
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
    const said = Array.isArray(c) && c.length === 2 && c.every(Number.isFinite), [from, now] = said ? c.map(Math.round) : [this.tick, this.tick];
    if (said) this.had(p, Math.min(from, this.tick));
    const first = Math.max(0, list.length - NET.queue.most);
    list.slice(first).forEach((a, i) => {
      const k = readInput(a);
      if (!k || k.seq <= p.seq) return;
      p.seq = k.seq;
      p.keys.push({ ...k, at: view, from, now: now + first + i }); // (the others' cars: a step on with each of her steps)
    });
    if (p.keys.length > NET.queue.most) p.keys.splice(0, p.keys.length - NET.queue.most);
  }

  // Her page says it has had the snapshot of the step k (and those before): what her line carries, and how quickly
  had(p, k) {
    if (p.has !== null && k <= p.has) return;
    p.has = k;
    while (p.flight.length && p.flight[0].k <= k) {
      const f = p.flight.shift();
      p.carried.push(this.tick);
      if (f.alone) last(p.probes, NET.probes - 1).push(this.tick - f.k), (p.probed = this.tick);
    }
    this.lately(p);
  }

  // what her line has carried in the last NET.span steps (when she said she had each), the older let go
  lately(p) {
    const C = p.carried;
    while (C.length && C[0] <= this.tick - NET.span) C.shift();
    return C;
  }

  /** Her page's tab is hidden (true) or seen again: a hidden page is sent no snapshots. @param {Player} p @param {boolean} on */
  hide(p, on) {
    p.hidden = on;
    pilot(p, this.tick); // (her auto-battle on: the room plays her while her tab is hidden)
  }

  /** Her page's auto-battle is on (true) or off. @param {Player} p @param {boolean} on */
  auto(p, on) {
    p.auto = on;
    pilot(p, this.tick);
  }

  /** Her page's socket is closed: she leaves, or, her auto-battle on, stays and the room plays her (server/away.js). @param {number} id */
  gone(id) {
    const p = this.players.get(id);
    if (p && playable(p)) orphan(p, this.tick);
    else this.leave(id);
  }

  /**
   * Is she sent this snapshot? Not while her tab is hidden; not while what was sent her has not gone (her socket's
   * bytes wait); not while her line holds as many as it carries in her quickest there and back and NET.window steps
   * more (NET: a slow line, or her page behind: more would only wait in it). One is always let go when she has had
   * all that was sent. A page that has never said which it has (one that is loading the world: no keys yet) is sent
   * them all.
   * @param {Player} p
   */
  ready(p) {
    if (p.hidden || p.busy()) return false;
    if (!p.flight.length) {
      p.drain = false; // (her line is empty: this one shows how quick it is)
      return true;
    }
    if (p.has === null) return true; // (a page that says nothing of them yet: loading the world)
    if (p.drain) return false;
    if (!p.probes.length) {
      p.drain = true; // (how quick her line is is not known yet: it is let empty once)
      return false;
    }
    const C = this.lately(p), rate = C.length / Math.max(NET.snap, Math.min(NET.span, this.tick - (C[0] ?? this.tick) + NET.snap)); // (snapshots a step)
    if (p.flight.length < rate * (Math.min(...p.probes) + NET.window)) return true;
    // (her line is full; it is let empty again once in a while, and how quick it is seen anew: it may have changed)
    if (this.tick - p.probed > NET.reprobe) p.drain = true;
    return false;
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
    // (the room has played her NET.away s: gone, she leaves; her page hidden, it stops and she stands (her page's own
    // auto-battle plays her again when it is seen))
    for (const p of this.players.values()) if (tooLong(p, this.tick)) p.orphan ? this.leave(p.id) : ((p.auto = false), pilot(p, this.tick));
    const list = [...this.players.values()], today = dayOf(this.now());
    for (const p of list) {
      p.sim.daily.day = today; // (the day of the daily boss: the server's clock, never the Sim's)
      this.gather(p); // (what was told in her game between two steps: someone came or went)
      p.sim.dungeons.shut = this.seals; // (the room's word: her game holds her back by them as the game alone does)
      p.owed++;
      if (p.robot) {
        // (the room's hand: its keys, this step; what her hidden page sent meanwhile is taken as nothing, so that it
        // does not play it again over the room's word when it is seen)
        if (p.keys.length) p.ack = p.keys[p.keys.length - 1].seq;
        p.keys.length = p.owed = 0;
        p.last = robotKeys(p);
        p.active = p.view = this.tick;
        this.walk(p, p.last, list, this.tick, this.tick);
        continue;
      }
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
      if (p.sim.chests.ask) this.unlock(p);
    }
    this.chests.step(this.tick);
    this.herd.step(TICK, this.tick + 1, list);
    const blows = this.herd.hits.filter(b => b.n > this.struck); // (where her blows landed this step: they frighten the street)
    this.afterHerd(list);
    this.peds.stepRoom(list, blows, this.tick + 1);
    this.sealed(list);
    for (const p of list) this.guard.after(p); // (the bot: a fall counted, its shield)
    for (const p of list) this.gather(p);
    this.stats?.step(this, list); // (the steps her game has reached: server/stats.js)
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
    for (const p of list) {
      if (this.ready(p)) (p.send(this.snapshot(p, list, packed)), (p.news = []), last(p.flight, 2 * NET.span).push({ k: this.tick, alone: p.has !== null && !p.flight.length }));
      else this.owed(p, list);
    }
    for (const p of list) p.ev = [];
    this.hits = [];
  }

  // A snapshot she is not sent: what happened meanwhile waits for the next she is (NET.owe of each at most, the
  // newest). A hidden page draws nothing meanwhile: only what was done to her waits (her page tells it in her game).
  owed(p, list) {
    last(p.news, NET.owe);
    if (p.hidden) return;
    p.owe.hits.push(...this.hitsOf(p));
    for (const o of list) if (o !== p && p.theirs.has(o.id)) for (const ev of o.ev) p.owe.ev.push({ id: o.id, ev });
    last(p.owe.hits, NET.owe);
    last(p.owe.ev, NET.owe);
  }

  // the blows of this snapshot she is told of: hers, and those near her (on a creature of a tier her level has opened)
  hitsOf(p) {
    const h = p.sim.hero, near = a => Math.abs(a.x - h.x) <= NET.sight && Math.abs(a.z - h.z) <= NET.sight;
    return this.hits.filter(b => (b.who === p.id || near(b)) && (!b.tier || opens(h.lvl, b.tier))).map(b => ({ ...b, x: milli(b.x), y: milli(b.y), z: milli(b.z) })); // (where: drawn, to a millimetre)
  }

  /**
   * Her F by a chest (her game's note: chests.js `ask`): opened if it is the chest alive there, she stands by it on
   * her feet (where the room has her, CHESTS.slack m allowed: her page is a few steps ahead) and has not opened it;
   * what was in it is rolled for her and given in her game. True: it was. @param {Player} p
   */
  unlock(p) {
    const S = p.sim.chests, c = this.chests.byId(S.ask), h = p.sim.hero;
    S.ask = 0;
    if (!c || h.dead || h.inCar || Math.abs(c.y - h.y) > CHESTS.up || Math.hypot(c.x - h.x, c.z - h.z) > CHESTS.reach + CHESTS.slack) return false;
    if (!this.chests.open(c, p.who, this.tick)) return false;
    give(p.sim, c, p.who);
    return true;
  }

  // What the creatures' step has left: the blows that landed on them (each told to its striker's game, as a blow to a
  // player is, and to those near), whom they fell to (each who struck one gets its experience, by her own level,
  // counts it for her task: progress.js killed, and is left her own card or thing by it: loot.js drop), and what they did that is seen and heard, told to those near whose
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
        if (!p) continue;
        killed(p.sim, f);
        this.stats?.kill(p);
        p.sim.loot.drop(/** @type {any} */ ({ ...f })); // (what it leaves her: her own, by her own luck, on the ground of her game by the body)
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
        for (const p of list) if (this.world.dunAt(p.sim.hero.x, p.sim.hero.z) === d) p.sim.tell(this.seals & bit ? 'sealBack' : 'sealOpen', sealWords(d, g));
      }
  }

  // One step of her game. The others, and the creatures in her sight, are in it as bodies where her page drew them
  // (her view: NET.rewind), as they are now otherwise (fallen or not, their health); the others' cars as her page
  // had them: as the snapshot of the step `from` carried each, rolled on to the step `now` (protocol.js rideAt), and
  // one at the wheel where her car is. What she did by it the page has foreseen; what of that is seen and heard
  // goes to the others.
  walk(p, inp, list, from, now) {
    stepPvp(p.sim, inp); // (P: her PvP on, or off after a wait; the others' bodies are put as she has it now)
    this.guard.before(p); // (the bot's is always on)
    p.sim.trams.at = now; // (the trams where the room's step her keys are stepped at has them: trams.js)
    // (the others in her sight: NET.peers, and as far as one she has stays hers; one far is no body of her game, as she
    // is none of her page's. By where they are, not by what she was sent: one by her as she comes in is a body at once)
    const rides = new Map(), mine = pvpOf(p.sim).on, hers = o => o !== p && within(o.sim.hero, p.sim.hero, NET.peers + NET.keep);
    for (const o of list) {
      const r = hers(o) ? o.rides.findLast(q => q.k <= from) || o.rides[0] : null;
      if (r && r.car) rides.set(o.id, rideAt(o.id, r.car, now - r.k));
    }
    const near = (p.sim.monsters.near = /** @type {any[]} */ (this.herd.seen(p.sim.hero, p.view, p.sim.hero.lvl)));
    for (const o of list) {
      if (!hers(o)) continue;
      const at = o.trail.findLast(t => t.k <= p.view) || o.trail[0], h = p.sim.hero;
      // (two at one place to a hair, both just come in or just risen, would be pushed out of each other the same way
      // for ever, across the map: each has the other a hair aside, by their numbers, and they step apart)
      const aside = Math.abs(at.x - h.x) < APART && Math.abs(at.z - h.z) < APART ? (o.id > p.id ? APART : -APART) : 0;
      const c = o.sim.hero.inCar && rides.get(o.id);
      near.push(bodyOf(o.id, o.name, c ? { ...o.sim.hero, x: c.x, y: c.y, z: c.z } : { ...o.sim.hero, x: at.x + aside, y: at.y, z: at.z }, o.sim.loot.hpMax, pvpOf(o.sim).on, mine));
    }
    p.sim.garage.meet([...rides.values()]);
    p.sim.chests.list = this.chests.near(p.sim.hero.x, p.sim.hero.z, NET.sight, p.who); // (the chests by her that she has not opened: her F finds one among them)
    p.sim.step(inp);
    for (const e of p.sim.events) if (e.n > p.seen && PUBLIC.has(e.kind)) p.ev.push(milli({ ...e, x: p.sim.hero.x, y: p.sim.hero.y, z: p.sim.hero.z })); // (drawn: to a millimetre)
    for (const e of p.sim.events) if (e.n > p.seen && TAKEN.has(e.kind)) p.news.push(e); // (a drop taken: her own keys did it, and still the room's to tell, protocol.js)
    p.seen = p.sim.told;
    // (what her keys only asked for, luck the room's to try: a side task's gift, the smith's anvil; told after `seen`: news to her page)
    const S = p.sim.quests.side, E = p.sim.loot.enchant;
    for (const id of S.owed.splice(0)) S.give(id);
    if (E.ask) E.up(E.ask.at, E.ask.i, true), (E.ask = null);
  }

  // what has been told in her game since it was last looked at, and not by her keys: news for her
  gather(p) {
    for (const e of p.sim.events) if (e.n > p.seen) p.news.push(e);
    p.seen = p.sim.told;
  }

  /**
   * What she is sent: her game as it is after her last keys taken, the others as they are, the creatures in her sight,
   * the blows near her, the news; of each only what has changed since her last snapshot (protocol.js fresh: her page
   * keeps the rest). A creature of a tier her level has not opened is not sent, nor what it shoots, nor a blow that
   * lands on it. What she was not sent of the snapshots skipped (`owe`) comes with it.
   * @param {Player} p @param {Player[]} list @param {Map<object, any>} [packed]  the creatures and the players as
   *   they go on the wire, worked out once for all the players of this snapshot @returns {object}
   */
  snapshot(p, list, packed = new Map()) {
    const h = p.sim.hero, H = this.herd, near = a => Math.abs(a.x - h.x) <= NET.sight && Math.abs(a.z - h.z) <= NET.sight;
    const mons = [], gone = [], seen = new Set();
    for (const m of H.near) {
      if (!near(m) || !(m.dummy || opens(h.lvl, m.tier))) continue; // (a dummy of the drill line: seen by every level)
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
    // her own game: exactly as it is (her page foresees it), of her hero only the keys that changed, the rest when it has
    const M = p.mine, me = { tick: p.sim.tick, hero: fresh(keysOf(h), M.hero) }, archer = shotsOf(p.sim), ride = p.sim.garage.state(), as = JSON.stringify(archer), rs = JSON.stringify(ride);
    if (as !== M.archer) (M.archer = as), (me.archer = archer);
    if (rs !== M.ride) (M.ride = rs), (me.ride = ride);
    if (p.quest !== was) me.quest = quest;
    const side = sideWire(Q.side), wasSide = p.side;
    p.side = JSON.stringify(side);
    if (p.side !== wasSide) me.side = side;
    const P = pvpOf(p.sim), pv = /** @type {import('../shared/protocol.js').PvpWire} */ ([P.on ? 1 : 0, P.off]), ps = pv.join();
    if (ps !== M.pv) (M.pv = ps), (me.pv = pv);
    const ws = JSON.stringify(p.sim.loot.worn);
    if (ws !== M.worn) (M.worn = ws), (me.worn = p.sim.loot.worn); // (what she wears: as she comes in, from her record; then a thing put on)
    // what lies on the ground of her game, what she carries, her cubes: each whole when it has changed; of her cards and the bestiary, the kinds that have
    const L = p.sim.loot, D = p.sim.drops, own = { bag: L.bag, cubes: L.enchant.cubes, drops: [D.next, D.list], found: p.sim.stones.found };
    for (const k of /** @type {const} */ (['bag', 'cubes', 'drops', 'found'])) {
      const js = JSON.stringify(own[k]);
      if (js !== M[k]) (M[k] = js), (me[k] = own[k]);
    }
    const cards = fresh(keysOf(L.cards), M.cards), book = fresh(keysOf(p.sim.book.kinds), M.book);
    if (Object.keys(cards).length) me.cards = cards;
    if (Object.keys(book).length) me.book = book;
    const DF = p.sim.daily.fight, daily = { rec: p.sim.daily.rec, fight: DF && { key: DF.key, id: DF.id, left: Math.ceil(DF.left), won: DF.won >= 0 ? 0 : -1 } }, ds = JSON.stringify(daily);
    if (ds !== M.daily) (M.daily = ds), (me.daily = daily); // (her daily boss: her record, her fight; the seconds left whole)
    // the chests in her sight she has not opened: the numbers of those new to her page, and of those gone from it
    const ch = [], chx = [], lying = new Set();
    for (const c of this.chests.near(h.x, h.z, NET.sight, p.who)) (lying.add(c.id), p.chests.has(c.id) || (p.chests.add(c.id), ch.push(c.id)));
    for (const id of p.chests) if (!lying.has(id)) (chx.push(id), p.chests.delete(id));
    // the others in her sight (NET.peers; one she has stays hers `keep` m further): what is drawn of them (worked out
    // once a snapshot), of it what has changed since she was last sent them; one far is let go (her page lets her go
    // too), and sent whole when she comes back
    const them = [], ev = p.owe.ev;
    for (const o of list) {
      if (o === p) continue;
      if (!within(o.sim.hero, h, NET.peers + (p.theirs.has(o.id) ? NET.keep : 0))) {
        p.theirs.delete(o.id);
        continue;
      }
      let w = packed.get(o);
      if (!w) {
        const { hero, archer } = othersOf(o.sim), car = o.rides[o.rides.length - 1].car;
        packed.set(o, (w = { hero: keysOf(hero), archer: keysOf(archer), max: o.sim.loot.hpMax, car, cs: JSON.stringify(car) }));
      }
      let t = p.theirs.get(o.id);
      if (!t) p.theirs.set(o.id, (t = { hero: new Map(), archer: new Map(), name: '', max: 0, car: '', pv: 0 }));
      /** @type {import('../shared/protocol.js').Theirs} */
      const e = { id: o.id, hero: fresh(w.hero, t.hero), archer: fresh(w.archer, t.archer) };
      if (t.name !== o.name) e.name = t.name = o.name;
      if (o.bot && !t.bot) e.bot = t.bot = 1; // (the bot of the stream: once, with its name)
      if (t.max !== w.max) e.max = t.max = w.max;
      if (t.car !== w.cs) (t.car = w.cs), (e.car = w.car);
      const pv = pvpOf(o.sim).on ? 1 : 0;
      if (t.pv !== pv) e.pv = t.pv = pv;
      const did = [...ev.filter(x => x.id === o.id).map(x => x.ev), ...o.ev];
      if (did.length) e.ev = did;
      them.push(e);
    }
    for (const id of p.theirs.keys()) if (!this.players.has(id)) p.theirs.delete(id); // (gone: one who comes in is a new number)
    const hits = [...p.owe.hits, ...this.hitsOf(p)];
    p.owe = { hits: [], ev: [] };
    /** @type {any} */
    const snap = {
      t: 's', k: this.tick, a: p.ack, q: p.keys.length, me, them,
      mons, gone, shots: H.shots.filter(s => near(s) && opens(h.lvl, SPECIES[s.kind].tier)).map(packShot), hits, news: p.news, sh: this.seals,
    };
    if (ch.length) snap.ch = ch;
    if (chx.length) snap.chx = chx;
    if (p.n !== list.length) snap.n = p.n = list.length; // (how many play here: the others she is sent are only those near)
    // the people of the street in her sight: each when what she does has changed (a walker her page goes on itself), and
    // the numbers of those gone from it
    const pd = [], pg = [], here = new Set();
    for (const o of this.peds.list) {
      if (!near(o)) continue;
      here.add(o.id);
      const w = packPed(o, this.tick);
      if (w.sign !== null && p.peds.get(o.id) === w.sign) continue;
      p.peds.set(o.id, w.sign);
      pd.push(w.a);
    }
    for (const id of p.peds.keys()) if (!here.has(id)) (pg.push(id), p.peds.delete(id));
    if (pd.length) snap.pd = pd;
    if (pg.length) snap.pg = pg;
    return snap;
  }
}
