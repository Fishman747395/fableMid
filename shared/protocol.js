// What goes between the page and the server online (server/room.js, server/net.js; client/link.js, client/online.js):
// the number of this tongue, her keys of a step, what a snapshot carries. One file for both ends: a change here is a
// change of the protocol (PROTOCOL grows, and a page of another protocol is turned away).
// Messages are JSON objects; `t` says which:
//   page → server   {t:'in', v, key, sid, map, at}   first, the tongue she speaks (PROTOCOL: a page of another, an old page
//                                        the browser kept, is turned away with 'protocol' before she is let into
//                                        the room, and asked to load the page again), and who she is: her browser's
//                                        own key (a random word it keeps: client/dev.js playerKey), and the session
//                                        of her wallet if she signed in with it (dev-gate.js); the server keeps her
//                                        level, experience and task by the wallet if there is one, else by the key
//                                        (server/players.js), and lets her in; map: the map her page is on (a
//                                        room a map, server/net.js; none: the server's own), at: the portal she came
//                                        through from the other map (shared/map-ways.js: she comes in before its twin)
//                   {t:'lv', by, sid}             the developer's level up or down by `by` (refused unless the session is hers)
//                   {t:'i', k: Keys[], at, c}   her keys of the steps of one frame; the room's step her page drew the
//                                        others at as she pressed them (the server puts them back there for her
//                                        blows); c: [the step of the newest snapshot she has, the room's step she
//                                        counts the first of these keys to be stepped at]: what the others' cars
//                                        were put into her game by (rideAt)
//                   {t:'p', c}           a ping: c is the page's own clock, sent back as it came
//                   {t:'h', h}           her tab is hidden (h: 1) or seen again (0): a hidden page is sent no snapshots
//                                        (it draws nothing, and what piles up for it would get her shut out on a slow
//                                        line); seen again, the next snapshot brings her all that changed meanwhile
//                   {t:'a', a}           her auto-battle is on (a: 1) or off (0): while it is on and her page is hidden
//                                        or gone, the room plays her by it (server/away.js)
//   server → page   {t:'hi', v, id, name, kept, bot, auto}   she is in: the protocol, her number, her name, what her
//                                           progress is kept by ('wallet', 'browser'; '': nowhere); bot: 1, the stream's
//                                           bot; auto: 1, the room played her while her page was gone (her auto-battle
//                                           goes on: this page takes her over where she is)
//                   {t:'s', ...Snapshot}    20 a second, unless her page is hidden or behind (server/room.js ready):
//                                           a snapshot carries only what has changed since the last she was SENT, so a
//                                           skipped one is never missed
//                   {t:'p', c}              the ping back
//                   {t:'no', why}           she is not let in ('full', 'protocol'), or is out ('idle'; 'elsewhere': the
//                                           same player came in from another page); the server closes
import { NO_INPUT } from './sim.js';
import { CLASSES, SPEC_SPELLS } from './config/classes.js';
import { WAYS } from './spec.js';
import { SPECIES } from './config/bestiary.js';
import { beastOf, SUB_KEYS } from './subs.js';
import { GRADES } from './config/dungeon.js';
import { TICK, RIDE } from './config/core.js';
import { monGrow } from './progress.js';
import { CARS } from './config/vehicles.js';
import { specOf } from './car.js';
import { walkOn } from './peds.js';
import { bossOf } from './daily.js';
import { MOVES } from './config/daily.js';

export const PROTOCOL = 28; // (28: another's armour and weapon tiers go in `them` (`wr`, when they change: client/hero-wear.js on her): a page of 27 would never draw them. 27: 27: the others are hers within NET.peers only (one gone from `them` is far, or gone: her page lets her go), and how many are in the room goes as `n`: a page of 26 would count only those near her as the room's; her auto-battle's word {t:'a'} and `hi`.auto, the event `away` (server/away.js): a page of 26 would never say it and the room would let her hero stand. 26: salvage and the waystones: her bag's word has four askings more (BAG_DO: salvage, salvageUnder, lock, way: a page of 25 would send none of them and a room of 25 refuse them as no keys), a thing may carry its lock (`lk`), and what she has found goes in `me.found`; and a creature's whole health is worked out by the page from its level (readMon), and a level gives it MON_GROW.worn more: a page of 25 would draw its health over the whole. 25: loot online: what a kill leaves her lies in her game on the server and her page is sent it (`me.drops`), with what she carries and has (`me.bag`, `me.cards`, `me.cubes`, `me.book`); what she asks of her bag goes with her keys as a number: a page of 24 would send none and be sent words it does not know. 24: the creatures' forms, config/forms.js: a form is a sort, so SUB_KEYS has 39 places and a creature's sort takes six bits, the leader's bit after them; a creature's size is its form's too: a page of 23 would read a form as nothing and a leader's bit as a sort. 23: the world of plan v8: two sorts more on the wire (wolf/ice, yeti/snow: a creature's sort is its place in SUB_KEYS), the maps `mine` and `deep` and their rooms, the town of Hope's side tasks at the end of SIDES: a page of 22 would read a sort or a task wrong. 22: the stream's bot, server/bot-guard.js: `bot` in 'hi' and `them`, its shield `aegis`. 21: her step into a cut (close-in.js: her `rush` marked `step`), the town's map, the road events: a page of 20 would foresee her cut without the step. 20: a leader on the wire, the boss of the day: its own size and health, its guard, its blow on a circle, its own move (boss-moves.js). 19: the boss of the day she chose goes with her keys, and her challenge's state to her page: `me.daily`. 18: the people of a real city's streets, the room's: `pd`, `pg`, packPed. 17: her aim's slope goes with her keys, and an arrow's rise with it: her arrows fly up and down. 16: a creature's sort goes with it, the skeleton pirate's. 15: a room a map: her first word says which, and the portal she came through; a page of 14 would come to the island's room from Minsk. And a dummy of the drill line carries its own size and health)

/**
 * Her keys of one step on the wire: [their number, mx, mz, aim, tilt, the pressed ones as bits (BITS), the spell or 0],
 * and in the one step she answers the elder at the change of class: [..., the way she chooses] (spec.js), or chooses
 * the boss of the day at the stone: [..., its key] (daily-fight.js), or asks something of her bag: [..., a number:
 * what she asks (its place in BAG_DO) × BAG_AT + the cell or the slot] (loot.js act).
 * @typedef {[number, number, number, number, number, number, string | 0] | [number, number, number, number, number, number, string | 0, string | number]} Keys
 *
 * What the server sends a player 20 times a second.
 * @typedef {Object} Snapshot
 * @property {number} k  the room's step
 * @property {number} a  the number of her last keys the server has stepped her game by (`ack`)
 * @property {number} q  how many of her keys wait on the server (the page keeps a few there: NET.queue.aim)
 * @property {Mine} me  her own game, as the server has it after those keys: of her hero only what has changed since
 *   the last snapshot she was sent (her page keeps the rest: client/link.js), the rest only when it has changed
 * @property {Theirs[]} them  the other players in her sight (NET.peers), as they are now: each, of what has changed
 *   since her last snapshot (one who has come into her sight: whole); one not in it is far, or gone
 * @property {number} [n]  how many play in her room, she too: in her first snapshot and whenever it changes
 * @property {MonWire[]} mons  the room's creatures in her sight (NET.sight) that have changed since her last snapshot
 *   (or have come into her sight): one she was sent and is not sent again is as it was
 * @property {number[]} gone  the creatures she was sent that are in her sight no more (gone, or far)
 * @property {ShotWire[]} shots  what the creatures in her sight have shot, as it flies now
 * @property {(Hit & {who:number})[]} hits  the blows that landed near her since the last snapshot: `who` the striker's number
 * @property {{kind:string, [more:string]:any}[]} news  what was done to her since the last snapshot (told in her game,
 *   but not by her own keys: a blow, a fall, a player come or gone): the page cannot foresee it
 * @property {number[]} [ch]  the chests in her sight she has not opened that are new to her page: their numbers (shared/chests.js
 *   chestOf: a chest's place and rarity come from the map and its number); none new: no word
 * @property {number[]} [chx]  the chests her page has that are in her sight no more (opened by her, moved on, or far); none: no word
 * @property {number} sh  the dungeons' seals that are shut now, a bit each (shared/dungeons.js sealBit): the room's
 *   creatures hold them, so her game is told (her page's foresees her held back by them)
 *
 * @typedef {{tick:number, hero:Partial<import('./hero.js').Hero>, archer?:Shots, ride?:import('./garage.js').Parked, quest?:QuestWire, side?:SideWire, pv?:PvpWire, worn?:(import('./loot.js').Item | null)[], bag?:import('./loot.js').Item[], cards?:Record<string, number | null>, cubes?:number[], book?:Record<string, [number, number, number] | null>, drops?:[number, import('./drops.js').Drop[]], found?:string[], daily?:{rec:import('./daily.js').Daily, fight:{key:string, id:number, left:number, won:number} | null}}} Mine
 *   hero: her keys that have changed (exact: the page foresees her from them); archer: what she shot, and ride: the
 *   cars of her game (her own, whole: the page foresees it), each when it has changed; quest: her tasks (quests.js),
 *   in the first snapshot and whenever they have changed (a page keeps the last word of each: a WebSocket loses none);
 *   worn: what she wears, by slot (loot.js), when it has changed; bag: what she carries, cubes: her cubes of
 *   enchanting by colour, drops: [the next drop's number, what lies on the ground of her game] (drops.js), each whole
 *   when it has changed; found: the towns she has stood in, by key (waystones.js), whole when it has changed; cards: her cards and book: the bestiary, of each only the kinds that have changed (a kind she
 *   has no card of any more: null). The room's word: her page foresees what her own keys do of them (a thing picked
 *   up, put on, thrown down) and is put right by these;
 *   daily: her daily boss (daily-fight.js): her record and her fight (its boss's number in the room's herd, its seconds
 *   left, whole; won 0 once it is felled), when it has changed: the room's word, her page begins and ends nothing
 * @typedef {[number, number]} QuestWire  [the task she is on (QUESTS: its place), the creatures of it she has felled]
 * @typedef {[number, number]} PvpWire  her PvP (rivals.js stepPvp): [1 on, 0 off; the step of her game it goes off at, 0: not
 *   going], when it has changed (none in the first snapshot: off, as she comes in)
 * @typedef {[number[], number[]]} SideWire  [the side tasks she has: each its place in SIDES and how far she is in it,
 *   flat; the ones she has handed in, by their place] (side-quests.js sideWire); `side` as `quest`: when it has changed
 * @typedef {{id:number, name?:string, max?:number, hero:Partial<import('./hero.js').Hero>, archer:Partial<Shots>, car?:RideWire | null, pv?:0 | 1, bot?:1, ev?:{kind:string, [more:string]:any}[], wr?:[number, number]}} Theirs
 *   name, max (her whole health), car (her car, or null: she has called none), pv (her PvP is on: 1; none sent: off): when they have changed;
 *   bot: 1, once: the stream's bot; hero, archer:
 *   their keys that have changed, to a millimetre (OTHERS: what is drawn of her, not what only her own page needs);
 *   ev: what she did that is seen and heard (PUBLIC), since the last snapshot (none: no word)
 * @typedef {{arrows:import('./archer.js').Arrow[], traps:import('./archer.js').Trap[], rains:import('./archer.js').Rain[]}} Shots
 * @typedef {import('./rivals.js').Rivals['hits'][number]} Hit
 *
 * A creature on the wire: [its body's number (under 0: herd.js), its kind's place in SPECIES, its level, x, y, z, yaw, health,
 * bits (MON_BITS, then what is laid on it: AILS, then its grade: config/dungeon.js GRADES, then THROWN)], and while it winds a blow or a trick up, or leaps,
 * or flies thrown: [..., swing, feat, the trick's aim x, z, its lift]. Short on purpose: twenty a second to every player.
 * A leader (LEADER: the boss of the day) always: [..., its size, its whole health, its guard, s it is open, swing, feat,
 * the aim x, z, its lift, slam, s after its move's last part, its move (its place in MOVES + 1, none 0) + 8 × the move's part].
 * @typedef {number[]} MonWire
 * What a creature shot: [x, y, z, vx, vy, vz, s left, its kind's place in SPECIES]
 * @typedef {number[]} ShotWire
 * A player's car on the wire: [its kind's place in CARS, its paint, x, y, z, yaw], and when it moves or somebody is
 * in it: [..., vx, vy, vz, spin, its wheels' angle, bits (RIDE_BITS: in the air, somebody at the wheel and her pedals)]
 * @typedef {number[]} RideWire
 */

// the keys that are pressed or held, in the order of their bits
const BITS = /** @type {const} */ (['run', 'jump', 'attack', 'use', 'handbrake', 'dash', 'swap', 'tame', 'pvp']);
const BAG_DO = /** @type {const} */ (['wear', 'off', 'drop', 'dropWorn', 'enchant', 'enchantWorn', 'salvage', 'salvageUnder', 'lock', 'way']), BAG_AT = 64; // (what she asks of her bag: loot.js act; of a waystone, 'way': waystones.js; a cell, a slot, a colour or a stone's number is under BAG_AT)
const ROLL = { left: 1 << BITS.length, right: 2 << BITS.length }; // (her roll's side: the two bits after the keys')
// (at the wheel: the gas or the brake, the wheel to the left or to the right: the four bits after those; a key is
// down or not, so a pedal is -1, 0 or 1)
const PEDAL = { gas: 4 << BITS.length, back: 8 << BITS.length, left: 16 << BITS.length, right: 32 << BITS.length };
const ALL = 64 << BITS.length; // (over every bit there is)
const SPELLS = new Set([...Object.values(CLASSES).flatMap(c => c.spells), ...Object.keys(SPEC_SPELLS)]); // (and the ways' spells: spec.js)
const MOST = 1.5; // a walk's way is a unit's length (√2 for two keys at once): longer is no way of keys
const round = v => Math.round(v * 1e4) / 1e4; // (the same number at both ends: the page steps by what it sent)

/** What a player does that the others see and hear (the flash at her bow, the sound of her leap). */
export const PUBLIC = new Set(['loose', 'aim', 'rain', 'trapSet', 'leap', 'quiver', 'roll']);

/**
 * What her game tells as she takes a drop from the ground (drops.js, loot.js pick). Her own keys do it, and yet the
 * room tells her page (news): a page put right meanwhile (a slow line) may never have taken the drop before her eyes,
 * or taken another, and «a card is yours» must be said once and be true. Her page's own steps tell none of these.
 */
export const TAKEN = new Set(['card', 'cube', 'got', 'bagFull']);

/** Her keys of a step, for the wire. @param {number} seq @param {import('./sim.js').Input} inp @returns {Keys} */
export function packInput(seq, inp) {
  let bits = 0;
  BITS.forEach((k, i) => inp[k] && (bits |= 1 << i));
  if (inp.roll) bits |= inp.roll > 0 ? ROLL.left : ROLL.right;
  if (inp.throttle) bits |= inp.throttle > 0 ? PEDAL.gas : PEDAL.back;
  if (inp.steer) bits |= inp.steer > 0 ? PEDAL.left : PEDAL.right;
  /** @type {Keys} */
  const keys = [seq, round(inp.mx), round(inp.mz), round(Math.atan2(Math.sin(inp.aim), Math.cos(inp.aim))), round(inp.tilt || 0), bits, inp.spell || 0];
  if (inp.bag) keys.push(BAG_DO.indexOf(inp.bag.do) * BAG_AT + inp.bag.i); // (her bag's window is open: no talk is answered in that step)
  else if (inp.spec || inp.daily) keys.push(inp.spec || inp.daily); // (one of the two: a way and a boss are answers of two talks)
  return keys;
}

/**
 * Her keys as the Sim takes them, from the wire; null: these are not keys. The server takes nothing on trust: a page
 * may send anything, and what is not as it should be is refused (a number that is no number would make her walk to
 * NaN, and the room's game with her).
 * @param {unknown} a @returns {{seq:number, inp:import('./sim.js').Input} | null}
 */
export function readInput(a) {
  if (!Array.isArray(a) || (a.length !== 7 && a.length !== 8)) return null;
  const [seq, mx, mz, aim, tilt, bits, spell, word] = a;
  const asks = typeof word === 'number'; // (a number: what she asks of her bag; a word: a way or a boss)
  if (asks && !(Number.isInteger(word) && word >= 0 && word < BAG_DO.length * BAG_AT)) return null;
  if (a.length === 8 && !asks && !WAYS.has(word) && !bossOf(word)) return null;
  const spec = !asks && WAYS.has(word) ? word : null, daily = a.length === 8 && !asks && bossOf(word) ? word : null;
  const bag = asks ? { do: BAG_DO[Math.floor(word / BAG_AT)], i: word % BAG_AT } : null;
  if (!Number.isSafeInteger(seq) || seq < 1 || ![mx, mz, aim, tilt].every(Number.isFinite) || !Number.isInteger(bits) || bits < 0 || bits >= ALL) return null;
  if (spell !== 0 && !SPELLS.has(spell)) return null;
  if (Math.abs(mx) > MOST || Math.abs(mz) > MOST || Math.abs(aim) > Math.PI + 1e-3 || Math.abs(tilt) > Math.PI / 2 + 1e-3) return null;
  /** @type {import('./sim.js').Input} */
  const inp = { ...NO_INPUT, mx, mz, aim, tilt, spell: spell || null, spec, daily, bag, roll: bits & ROLL.left ? 1 : bits & ROLL.right ? -1 : 0,
    throttle: bits & PEDAL.gas ? 1 : bits & PEDAL.back ? -1 : 0, steer: bits & PEDAL.left ? 1 : bits & PEDAL.right ? -1 : 0 };
  BITS.forEach((k, i) => (inp[k] = (bits & (1 << i)) !== 0));
  return { seq, inp };
}

/** What of a game's archer is sent: what flies, lies and falls. @param {import('./sim.js').Sim} sim @returns {Shots} */
export const shotsOf = sim => ({ arrows: sim.archer.arrows, traps: sim.archer.traps, rains: sim.archer.rains });

// ---- only what has changed ----
// A snapshot is the most of the wire: 20 a second to every player, and in it every other player. Most of a hero does
// not change from one snapshot to the next (her class, level, size, her spells' waits when none is cooling), so each
// object goes as its keys, and a key goes only when it is not what the page was last sent (each key's JSON is kept
// per page: `was`). A WebSocket loses nothing and keeps the order, so the page builds the whole of it again.

// (a key's value as it is compared with what was sent: a number, a word, a yes or no as it is; an object by its JSON)
const sealOf = v => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v);

/** An object's keys for the wire, each with what it is compared by (worked out once a snapshot, for every page it goes to). @param {object} o @returns {[string, any, unknown][]} */
export const keysOf = o => Object.keys(o).map(k => [k, o[k], sealOf(o[k])]);

/**
 * Of an object's keys (keysOf), those that are not what a page was last sent: they go, and are noted as sent (a key
 * the object has no more goes as null).
 * @param {[string, any, unknown][]} keys @param {Map<string, unknown>} was  each key as it was last sent to the page
 */
export function fresh(keys, was) {
  const out = {};
  for (const [k, v, s] of keys) if (was.get(k) !== s || !was.has(k)) (was.set(k, s), (out[k] = v === undefined ? null : v));
  if (was.size > keys.length) for (const k of was.keys()) if (!keys.some(o => o[0] === k)) (was.delete(k), (out[k] = null));
  return out;
}

// what of another player's hero her page never shows (her waits, her mana, her experience: her own page's numbers,
// shown on her own screen; her aim's slope: her arrows carry their own): it is not sent to the others (a wait that counts down would go every snapshot)
const HIDDEN = new Set(['tilt', 'swingCd', 'jumpCd', 'calm', 'chainT', 'mp', 'cds', 'dashCd', 'rollCd', 'xp', 'mendT', 'fast', 'quick', 'dodge', 'rally']);
// (what is only drawn needs no more than a millimetre, a millisecond, a thousandth of a radian: a double's seventeen
// digits are bytes for nothing; her own game is sent as it is, exactly: her page foresees it)
export const milli = v => (typeof v === 'number' ? (Number.isInteger(v) ? v : Math.round(v * 1000) / 1000) : Array.isArray(v) ? v.map(milli) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, milli(x)])) : v);

/** Another player as the others are sent her: what is drawn of her hero and her shots, to a millimetre. @param {import('./sim.js').Sim} sim */
/**
 * What another wears that shows on her (client/hero-wear.js): [her armour's tier, her weapon's tier], 0: none.
 * @param {(import('./loot.js').Item | null)[]} worn @returns {[number, number]}
 */
export const wearWire = worn => [worn[2] ? worn[2].tier : 0, worn[0] ? worn[0].tier : 0];

export function othersOf(sim) {
  const hero = {}, A = sim.archer;
  for (const k in sim.hero) if (!HIDDEN.has(k)) hero[k] = milli(sim.hero[k]);
  return { hero, archer: { arrows: A.arrows.map(packArrow), traps: milli(A.traps), rains: milli(A.rains) } };
}

// Another's arrow on the wire, as it is drawn: [x, y, z, dx, dz, dy, v, m left, m flown, its kind and element (their
// places in ARROWS and ELEMENTS), crit]; its blow and whom it went through are her own game's
const ARROWS = /** @type {const} */ (['arrow', 'aimed', 'pierce', 'heart']), ELEMENTS = /** @type {const} */ (['fire', 'ice', 'venom']);
/** @param {import('./archer.js').Arrow} a @returns {number[]} */
const packArrow = a => [...milli([a.x, a.y, a.z, a.dx, a.dz, a.dy, a.v, a.left, a.flown]), ARROWS.indexOf(a.kind), ELEMENTS.indexOf(a.el), a.crit ? 1 : 0];
/** @param {number[]} w @returns {import('./archer.js').Arrow} */
export const readArrow = ([x, y, z, dx, dz, dy, v, left, flown, kind, el, crit]) => ({ x, y, z, dx, dz, dy, v, left, flown, dmg: 0, crit: crit === 1, kind: ARROWS[kind], el: ELEMENTS[el], hit: [] });

// ---- the room's creatures ----
const KINDS = Object.keys(SPECIES);
const MON_BITS = { foe: 1, hit: 2, dash: 4, dead: 8 };
const AILS = /** @type {const} */ (['stun', 'fear', 'blind', 'soft', 'weak', 'burn', 'seed', 'slow', 'sleep']); // (their bits follow MON_BITS')
const GRADE_AT = 16 << AILS.length; // (a creature's grade, times this, after them: three bits)
const THROWN = { fly: GRADE_AT << 3, down: GRADE_AT << 4 }; // (thrown by her blow: in the air, lying where it landed; knock.js)
const DUMMY = GRADE_AT << 5; // (a dummy of the drill line, island-drill.js: its size and whole health follow, its own, not its kind's)
const SUB_BITS = 6, SUB_AT = GRADE_AT << 6; // (its sort or its form, config/bestiary.js SUBS, config/forms.js: its place in SUB_KEYS + 1, none 0; six bits)
const LEADER = SUB_AT * (1 << SUB_BITS); // (a leader, the boss of the day: its own words follow)
const MOVE_KEYS = Object.keys(MOVES);
const cm = v => Math.round(v * 100) / 100;

/** A creature for the wire. @param {import('./monsters.js').Mon} m @returns {MonWire} */
export function packMon(m) {
  let bits = (m.foe ? MON_BITS.foe : 0) | (m.hit > 0 ? MON_BITS.hit : 0) | (m.dash ? MON_BITS.dash : 0) | (m.dead > 0 ? MON_BITS.dead : 0);
  AILS.forEach((k, i) => m.ail[k] > 0 && (bits |= 16 << i));
  bits += (m.grade || 0) * GRADE_AT + (m.knock && m.knock.air ? THROWN.fly : 0) + (m.down > 0 ? THROWN.down : 0) + (m.dummy ? DUMMY : 0) + (m.sub ? (SUB_KEYS.indexOf(m.kind + '/' + m.sub) + 1) * SUB_AT : 0) + (m.boss ? LEADER : 0);
  const a = [-m.id, KINDS.indexOf(m.kind), m.lv, cm(m.x), cm(m.y), cm(m.z), cm(m.yaw), Math.round(m.hp * 10) / 10, bits];
  if (m.dummy) return a.push(m.k, m.max), a; // (a dummy never strikes, never is thrown: no blow's words follow)
  if (m.boss) return a.push(Math.round(m.k * 1e4) / 1e4, m.max, cm(m.guard), cm(m.open), cm(m.swing), cm(m.feat), cm(m.featAt ? m.featAt.x : 0), cm(m.featAt ? m.featAt.z : 0), cm(m.lift), cm(m.slam), cm(m.after), MOVE_KEYS.indexOf(m.act) + 1 + 8 * m.chain), a;
  if (m.swing >= 0 || m.feat >= 0 || m.dash || m.lift > 0) a.push(cm(m.swing), cm(m.feat), cm(m.featAt ? m.featAt.x : 0), cm(m.featAt ? m.featAt.z : 0), cm(m.lift));
  return a;
}

/**
 * A creature from the wire, as a body in her game and for the page's pictures of a creature (monster-views.js, hud.js):
 * what is not sent is its kind's (its size and whole health, by its level and grade). A leader (the boss of the day) is
 * `lead` here, not `boss`: in her game it is a body like the others (her blows ask a body's words: rivals.js), its
 * guard is the room's; the page draws it and words it as a leader by `lead`.
 * @param {MonWire} a
 */
export function readMon(a) {
  const [id, kind, lv, x, y, z, yaw, hp, bits] = a, name = KINDS[kind], subAt = Math.floor(bits / SUB_AT) & ((1 << SUB_BITS) - 1), sub = subAt ? SUB_KEYS[subAt - 1].split('/')[1] : undefined;
  const S = beastOf(name, sub), dummy = !!(bits & DUMMY), lead = !!(bits & LEADER);
  const [swing = -1, feat = -1, ax = 0, az = 0, lift = 0, slam = -1, after = -1, move = 0] = dummy ? [] : a.slice(lead ? 13 : 9);
  const grade = Math.floor(bits / GRADE_AT) & 7, G = GRADES[grade] || GRADES[0], Q = dummy || lead ? { ...GRADES[0], k: a[9] } : { ...G, k: G.k * (S.size || 1) }; // (its size: its own on the wire, or its grade's times its form's)
  const ail = /** @type {import('./monsters.js').Mon['ail']} */ (Object.fromEntries(AILS.map((k, i) => [k, bits & (16 << i) ? 1 : 0])));
  return {
    id, shared: /** @type {true} */ (true), kind: name, tier: S.tier, lv, x, y, z, yaw, k: Q.k, r: S.r * Q.k, h: S.h * Q.k, hp, max: dummy || lead ? a[10] : Math.round(S.hp * monGrow(S.tier, lv).hp * Q.hp), grade, ...(sub ? { sub } : {}), ...(dummy ? { dummy: true } : {}), dead: bits & MON_BITS.dead ? 1 : 0, gone: false, boss: /** @type {false} */ (false),
    foe: bits & MON_BITS.foe ? 1 : null, hit: bits & MON_BITS.hit ? 1 : 0, swing, feat, featAt: feat >= 0 || bits & MON_BITS.dash ? { x: ax, z: az } : null, dash: bits & MON_BITS.dash ? {} : null, lift,
    slam, open: lead ? a[12] : 0, ...(lead ? { lead: /** @type {true} */ (true), guard: a[11] } : {}), after, act: move & 7 ? MOVE_KEYS[(move & 7) - 1] : '', chain: move >> 3, ail, tried: false, marks: 0, knock: bits & THROWN.fly ? { air: true } : null, down: bits & THROWN.down ? 1 : 0,
  };
}

/** A creature's shot for the wire, and from it. @param {import('./monsters.js').Shot} s @returns {ShotWire} */
export const packShot = s => [cm(s.x), cm(s.y), cm(s.z), cm(s.vx), cm(s.vy), cm(s.vz), cm(s.left), KINDS.indexOf(s.kind)];
/** @param {ShotWire} a @returns {import('./monsters.js').Shot} */
export const readShot = ([x, y, z, vx, vy, vz, left, kind]) => ({ x, y, z, vx, vy, vz, left, dmg: 0, kind: KINDS[kind] });

// ---- the players' cars ----
const CAR_KINDS = Object.keys(CARS);
const RIDE_BITS = { air: 1, driven: 2, gas: 4, back: 8, left: 16, right: 32, handbrake: 64 };
const mm = v => Math.round(v * 1000) / 1000;

/**
 * A player's car for the wire. @param {import('./car.js').Car} c
 * @param {import('./sim.js').Input | null} keys  what its owner presses at the wheel; null: nobody is in it
 * @returns {RideWire}
 */
export function packRide(c, keys) {
  const a = [CAR_KINDS.indexOf(c.type), c.color, cm(c.x), cm(c.y), cm(c.z), mm(c.yaw)];
  if (!keys && !c.vx && !c.vz && !c.vy && !c.spin && !c.air) return a;
  let bits = c.air ? RIDE_BITS.air : 0;
  if (keys) bits |= RIDE_BITS.driven | (keys.throttle > 0 ? RIDE_BITS.gas : keys.throttle < 0 ? RIDE_BITS.back : 0) | (keys.steer > 0 ? RIDE_BITS.left : keys.steer < 0 ? RIDE_BITS.right : 0) | (keys.handbrake ? RIDE_BITS.handbrake : 0);
  a.push(cm(c.vx), cm(c.vy), cm(c.vz), cm(c.spin), mm(c.steer), bits);
  return a;
}

/**
 * A player's car from the wire, as her game is given it (garage.js meet): as it was in that snapshot, rolled on by
 * its speed for `steps` steps (RIDE.lead at most), round the bend its wheels are turned to, to where it should be
 * when her keys are stepped. The same numbers at both ends: the server gives her game the car by this very rule, so a crash comes out the same on her page and
 * in the room.
 * @param {number} id  its owner's number @param {RideWire} a @param {number} steps @returns {import('./garage.js').Ride}
 */
export function rideAt(id, a, steps) {
  const [kind, color, x0, y, z0, yaw0, vx0 = 0, vy = 0, vz0 = 0, spin = 0, steer = 0, bits = 0] = a, type = CAR_KINDS[kind];
  let x = x0, z = z0, yaw = yaw0, vx = vx0, vz = vz0;
  if (vx || vz) {
    // (it turns as the engine turns it: core/car.js stepCar, 2)
    const turn = (((vx * Math.sin(yaw) + vz * Math.cos(yaw)) / specOf({ type }).wheelbase) * Math.tan(steer) + spin) * TICK, sn = Math.sin(turn), cs = Math.cos(turn);
    for (let n = Math.max(0, Math.min(RIDE.lead, steps)); n > 0; n--) {
      [vx, vz] = [vx * cs + vz * sn, vz * cs - vx * sn];
      yaw += turn;
      x += vx * TICK;
      z += vz * TICK;
    }
  }
  const pedals = bits & RIDE_BITS.driven ? { throttle: bits & RIDE_BITS.gas ? 1 : bits & RIDE_BITS.back ? -1 : 0, steer: bits & RIDE_BITS.left ? 1 : bits & RIDE_BITS.right ? -1 : 0, handbrake: (bits & RIDE_BITS.handbrake) !== 0 } : null;
  return { id, type, color, x, y, z, yaw, vx, vy, vz, spin, steer, air: (bits & RIDE_BITS.air) !== 0, pedals };
}

// ---- the people of a real city's streets (room-peds.js) ----
// A person goes on the wire only when what she does changes: a walker's way her page goes on itself (peds.js walkOn).
//   walking her pavement: [id, look, 0, her walk, its point, cm along the stretch, cm/s, the room's step]
//   going straight (to a door, out of it, back to her pavement): [id, look, 1, x, z, to x, to z, cm/s, the room's step] (cm)
//   inside a house: [id, look, 2]; running, knocked down (sent every snapshot): [id, look, 3 | 4, x, y, z, yaw] (cm, mrad)
const PED = { walk: 0, go: 1, in: 2, flee: 3, down: 4 };
const GO = new Set(['door', 'out', 'back']);
const cmOf = v => Math.round(v * 100);
/**
 * A person for the wire, and what of her must change for her to be sent again (null: she is sent every snapshot).
 * @param {import('./peds.js').Ped} p @param {number} step the room's @returns {{a:number[], sign:string | null}}
 */
export function packPed(p, step) {
  if (p.state === 'walk') return { a: [p.id, p.look, PED.walk, p.loop, p.k, cmOf(p.s), cmOf(p.v), step], sign: `w${p.loop},${p.k},${p.v}` };
  if (GO.has(p.state) && p.to) return { a: [p.id, p.look, PED.go, cmOf(p.x), cmOf(p.z), cmOf(p.to.x), cmOf(p.to.z), cmOf(p.v), step], sign: `g${p.state},${p.to.x},${p.to.z}` };
  if (p.state === 'in') return { a: [p.id, p.look, PED.in], sign: 'i' };
  return { a: [p.id, p.look, p.state === 'down' ? PED.down : PED.flee, cmOf(p.x), cmOf(p.y), cmOf(p.z), Math.round(p.yaw * 1000)], sign: null };
}
/**
 * A person as the page draws her at the room's step `now` (fractions too), from her wire; null: no person.
 * @param {any} W @param {unknown} a @param {number} now @returns {{id:number, look:number, state:string, x:number, y:number, z:number, yaw:number, v:number} | null}
 */
export function pedAt(W, a, now) {
  if (!Array.isArray(a) || !a.slice(0, 3).every(Number.isInteger)) return null;
  const [id, look, code] = a;
  if (code === PED.walk) {
    const [, , , loop, k, s, v, step] = a, L = W.pedLoops && W.pedLoops[loop];
    if (!L || !L.pts[k]) return null;
    const at = walkOn(W, loop, k, s / 100, (v / 100) * Math.max(0, now - step) * TICK);
    return { id, look, state: 'walk', x: at.x, y: W.groundAt(at.x, at.z), z: at.z, yaw: at.yaw, v: v / 100 };
  }
  if (code === PED.go) {
    const [, , , x0, z0, tx, tz, v, step] = a.map((n, i) => (i >= 3 && i <= 7 ? n / 100 : n)), dx = tx - x0, dz = tz - z0, d = Math.hypot(dx, dz) || 1e-6;
    const gone = Math.min(d, v * Math.max(0, now - step) * TICK), x = x0 + (dx / d) * gone, z = z0 + (dz / d) * gone;
    return { id, look, state: 'out', x, y: W.groundAt(x, z), z, yaw: Math.atan2(dx, dz), v: gone < d ? v : 0 };
  }
  if (code === PED.in) return { id, look, state: 'in', x: 0, y: 0, z: 0, yaw: 0, v: 0 };
  const [, , , x, y, z, yaw] = a;
  return { id, look, state: code === PED.down ? 'down' : 'flee', x: x / 100, y: y / 100, z: z / 100, yaw: yaw / 1000, v: 0 };
}
