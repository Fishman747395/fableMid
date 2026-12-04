// What the server counts of its players' first minutes, so that the game's first hour is changed by numbers and not by
// guesses (the numbers: shared/config/stats.js; the owner's page: server/stats.html, its numbers sent to the developer
// only: serve.js `/auth/stats`). The public server is online only, so every player passes through here.
//   the funnel   the steps a new heroine passes (STEPS: came in, the trainee island and its lessons, the ship, the quay,
//                the Old Fisherman, the town of Hope, the elder, her first kill and things, her levels, her side tasks):
//                how many reached each, and in how many of her own seconds of play since she first came in that day.
//                Two of them a day: `fresh`, whose record was made in this visit (a new player), and `back`, who came
//                back on another day still under STATS.newbie (only the steps she had not reached before)
//   the feel     s between two kills under level STATS.kills.under (each player's, in her seconds of play), each
//                sitting's length (a stretch of play: her leaving and coming in again within STATS.merge s is one),
//                and how many came back on another day, by the days since her record was last written
// Every step is told by what her game on the server is (her level, her tasks, what she has, where she stands, her
// game's events), never by what her page says: a page cannot make the numbers. The auto-battle is her page's: the
// server sees only her keys, so it is not counted.
// What is kept, and where: one small JSON file a day, DATA/stats/<YYYY-MM-DD>.json (UTC; DATA: serve.js dataDir, a
// folder no deploy writes or removes), written every STATS.every s and as the server stops. It holds counts and lists
// of seconds only: no record, no wallet, no key, no name, no address, nothing a player says. Who she is (her record:
// server/players.js recordOf, itself a hash) is known only in this server's memory, for the day: so that she is
// counted once a day and her steps are hers. Her record is never opened here: only when it was last written is asked
// (server/players.js when), to tell a new player from one who came back.
// The game never waits for this or falls with it: every part is caught, and what failed is told once.
import fs from 'node:fs';
import path from 'node:path';
import { TICK } from '../shared/config/core.js';
import { NOOB, LESSONS } from '../shared/config/noob.js';
import { STATS, STEPS } from '../shared/config/stats.js';

const DAY = 86400e3; // ms
/** The day of a time, as its file is named: YYYY-MM-DD (UTC). @param {number} ms */
export const dayKey = ms => new Date(ms).toISOString().slice(0, 10);
const dayNum = ms => Math.floor(ms / DAY);
const secs = steps => Math.round(steps * TICK * 10) / 10; // (her steps of play as s, to a tenth)

/** The steps of the trainee island's lessons the game online has (config/noob.js LESSONS: no `solo`; its ship is `ship`). */
export const LESSON_STEPS = LESSONS.filter(l => !l.solo && !l.ship).map(l => 'noob:' + l.id);
/** The funnel's steps, in the order a new heroine meets them. */
export const STEP_KEYS = STEPS.flatMap(k => (k === 'noob:*' ? LESSON_STEPS : [k]));
const LEVELS = STEP_KEYS.filter(k => /^lv\d+$/.test(k)).map(k => [k, Number(k.slice(2))]);

/**
 * A day's numbers, as its file keeps them.
 * @typedef {{came:number, at:Record<string, number[]>}} Group  came: how many; at: a step → her seconds of play when she reached it, one each
 * @typedef {{v:1, day:string, players:number, fresh:Group, back:Group, kills:Record<string, number>, sit:{fresh:number[], all:number[]}, returns:Record<string, number>}} Day
 *   players: different players that day (by record, in memory); kills: whole s between two kills → how many;
 *   sit: the sittings' lengths, s (new players', everybody's); returns: came back on another day, by the bins of STATS.back
 */
/** @returns {Day} */
const blank = day => ({ v: 1, day, players: 0, fresh: { came: 0, at: {} }, back: { came: 0, at: {} }, kills: {}, sit: { fresh: [], all: [] }, returns: Object.fromEntries(Object.keys(STATS.back).map(k => [k, 0])) });

const count = v => (Number.isInteger(v) && v >= 0 ? v : null);
const times = a => (Array.isArray(a) && a.length <= STATS.most && a.every(v => typeof v === 'number' && Number.isFinite(v) && v >= 0) ? [...a] : null);
/**
 * A day's file read: a clean copy, or null (not what this server could have written). Only known words are taken.
 * @param {any} o @param {string} day @returns {Day | null}
 */
export function readDay(o, day) {
  if (!o || typeof o !== 'object' || o.v !== 1 || o.day !== day) return null;
  const d = blank(day);
  if ((d.players = count(o.players)) === null) return null;
  for (const g of /** @type {const} */ (['fresh', 'back'])) {
    const s = o[g];
    if (!s || typeof s !== 'object' || (d[g].came = count(s.came)) === null || !s.at || typeof s.at !== 'object') return null;
    for (const [k, a] of Object.entries(s.at)) if (!/^[a-z0-9:]{1,24}$/.test(k) || !(d[g].at[k] = times(a))) return null;
  }
  if (!o.kills || typeof o.kills !== 'object') return null;
  for (const [k, n] of Object.entries(o.kills)) if (!/^\d{1,4}$/.test(k) || (d.kills[k] = count(n)) === null) return null;
  if (!o.sit || !(d.sit.fresh = times(o.sit.fresh)) || !(d.sit.all = times(o.sit.all))) return null;
  for (const k of Object.keys(d.returns)) if ((d.returns[k] = count(o.returns && o.returns[k])) === null) return null;
  return d;
}

/**
 * A player as this server follows her today (in memory only).
 * @typedef {{data:Day, group:'fresh' | 'back' | null, got:Set<string>, played:number, sat:number, sitting:boolean, kill:number | null, in:object | null, left:number, seen:number}} Track
 *   data: the day she is counted in (the one she first came in); group: whose funnel she is in (null: only the feel
 *   numbers); got: the steps she has reached; played: the rooms' steps she has been in that day (her play, whole steps:
 *   a sum of TICKs would drift); sat: `played` as this sitting began; kill: `played` at her last kill; in: her player in
 *   a room now (null: gone); left: ms she left; seen: her game's last event looked at
 */

export class Stats {
  /**
   * @param {string} dir  the folder of the days' files (made if it is not there)
   * @param {() => number} [now]  the server's clock, ms (a test gives its own)
   */
  constructor(dir, now = () => Date.now()) {
    this.dir = dir;
    this.now = now;
    this.told = new Set(); // what has failed (told once each)
    /** Her record → how she is followed today. @type {Map<string, Track>} */
    this.who = new Map();
    /** Today's numbers. @type {Day | null} */
    this.data = null;
    this.wrote = now(); // ms of the last write
    /** The town of Hope's round on a map (W.hopeTown, or its place's), worked out once. @type {WeakMap<object, {x:number, z:number, r:number} | null>} */
    this.towns = new WeakMap();
    this.safe('dir', () => fs.mkdirSync(dir, { recursive: true }));
  }

  // what may fail (the disk, a map without a word): caught, told once, and the game goes on
  safe(what, fn) {
    try {
      return fn();
    } catch (e) {
      if (!this.told.has(what)) this.told.add(what), console.error(`The game's numbers (${what}) failed; the game goes on:`, e && (e.code || e.message));
    }
  }

  /** Today's numbers (read from its file as the day begins, or as the server starts: they go on adding up). */
  today() {
    const day = dayKey(this.now());
    if (!this.data || this.data.day !== day) {
      if (this.data) this.write(this.data); // (the day that has ended, as it stands)
      this.data = this.load(day);
    }
    return this.data;
  }

  // a day's file, or a new day; one that cannot be read is put aside (ours: no player's)
  load(day) {
    const file = path.join(this.dir, day + '.json');
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch {
      return blank(day);
    }
    let d = null;
    try {
      d = readDay(JSON.parse(text), day);
    } catch {}
    if (!d) this.safe('aside', () => fs.renameSync(file, `${file}.bad-${this.now()}`));
    return d || blank(day);
  }

  /**
   * A player came into a room (server/room.js join): a new player, one who came back, or one coming in again today.
   * @param {import('./room.js').Player} p @param {import('./room.js').Room} room  @param {string | null} [from]  the
   *   record she began with while hers has none (her browser's, the first time she comes in with her wallet)
   */
  join(p, room, from = null) {
    this.safe('join', () => {
      if (p.bot || !p.record) return; // (the stream's bot is no player; one with no record cannot be told from the next)
      const now = this.now(), data = this.today();
      let t = this.who.get(p.record);
      if (t && t.sitting && !t.in && now - t.left > STATS.merge * 1000) this.sat(t);
      if (t && !t.sitting && t.data !== data) (this.who.delete(p.record), (t = undefined)); // (counted on a day that has ended: today's anew)
      if (!t) t = this.first(p, room, from, data, now);
      t.in = p;
      t.sitting = true;
      t.seen = p.sim.told;
    });
  }

  // her first coming in today: new (no record of hers before this visit), or back on another day (by when her record
  // was last written), or back today after the server started again (followed for the feel numbers only)
  first(p, room, from, data, now) {
    const S = room.store, last = S ? (S.when(p.record) ?? (from ? S.when(from) : null)) : null;
    /** @type {Track} */
    const t = { data, group: null, got: new Set(), played: 0, sat: 0, sitting: false, kill: null, in: null, left: 0, seen: 0 };
    this.who.set(p.record, t);
    data.players++;
    if (last === null) t.group = 'fresh';
    else {
      const gap = dayNum(now) - dayNum(last), bin = Object.keys(STATS.back).find(k => gap >= STATS.back[k][0] && gap <= STATS.back[k][1]);
      if (bin) (data.returns[bin]++), p.sim.hero.lvl < STATS.newbie && (t.group = 'back');
      if (t.group) this.look(t, p, room, true); // (what she had reached before today is not today's)
    }
    if (t.group) (data[t.group].came++, this.mark(t, 'came'));
    return t;
  }

  /** She left a room (server/room.js leave): her sitting ends unless she comes in again soon. @param {import('./room.js').Player} p */
  leave(p) {
    this.safe('leave', () => {
      const t = p.record && this.who.get(p.record);
      if (t && t.in === p) (t.in = null), (t.left = this.now());
    });
  }

  /**
   * After a step of a room (server/room.js step): her seconds of play, and the steps her game has reached; the day's
   * numbers written every STATS.every s. @param {import('./room.js').Room} room @param {import('./room.js').Player[]} list
   */
  step(room, list) {
    this.safe('step', () => {
      for (const p of list) {
        const t = p.record && this.who.get(p.record);
        if (!t || t.in !== p) continue;
        t.played++;
        if (t.group) this.look(t, p, room, false);
      }
    });
    if (this.now() - this.wrote >= STATS.every * 1000) this.flush();
  }

  /** A creature of the room fell, and she struck it (server/room.js afterHerd): her kills' pace. @param {import('./room.js').Player} p */
  kill(p) {
    this.safe('kill', () => {
      const t = p.record && this.who.get(p.record);
      if (!t || t.in !== p) return;
      if (t.kill !== null && p.sim.hero.lvl < STATS.kills.under) {
        const s = String(Math.min(STATS.kills.most, Math.floor((t.played - t.kill) * TICK + 1e-9))), K = t.data.kills;
        K[s] = (K[s] || 0) + 1;
      }
      t.kill = t.played;
      this.mark(t, 'kill');
    });
  }

  // A step reached (once): her seconds of play since she first came in that day go into her funnel's list; quiet: she
  // had reached it before she came in today (not today's)
  mark(t, key, quiet = false) {
    if (t.got.has(key)) return;
    t.got.add(key);
    if (quiet || !t.group) return;
    const at = t.data[t.group].at, list = at[key] || (at[key] = []);
    if (list.length < STATS.most) list.push(secs(t.played));
  }

  // What her game is now: the steps it shows she has reached. Quiet (she has just come in on another day): also what
  // her level and her tasks show she did before, and her game's earlier events are not looked at.
  look(t, p, room, quiet) {
    const sim = p.sim, h = sim.hero, W = room.world, mark = k => this.mark(t, k, quiet), N = sim.noob;
    if (W.noob) {
      mark('noob');
      if (N.on()) {
        const i = N.i; // (the lesson she is on: those before it she has done; online has no lesson of `solo`)
        LESSONS.forEach((l, j) => j < i && !l.ship && (N.solo || !l.solo) && mark('noob:' + l.id));
      }
      if (N.gone) mark('ship');
    } else if (W.begin && h.lvl >= NOOB.done) mark('quay'); // (the big island at the lessons' level: she came by the ship to Тихая Гавань's quay)
    if (quiet && h.lvl >= NOOB.done) for (const k of ['noob', ...LESSON_STEPS, 'ship', 'quay']) mark(k);
    if (!quiet) {
      const E = sim.events;
      for (let i = E.length - 1; i >= 0 && E[i].n > t.seen; i--) {
        const e = E[i];
        if (e.by === STATS.fisher) mark('fisher');
        if (e.kind === 'sideNew') mark('side');
        if (e.kind === 'sideDone') mark('handed');
      }
      t.seen = sim.told;
    }
    const town = this.townOf(W);
    if (town && (h.x - town.x) ** 2 + (h.z - town.z) ** 2 <= town.r * town.r) mark('hope');
    if (sim.quests.on() && sim.quests.i >= 1) (mark('elder'), quiet && mark('hope'));
    let top = 0;
    for (const list of [sim.loot.worn, sim.loot.bag]) for (const it of list) if (it) top = Math.max(top, it.tier);
    if (top > 0) mark('item');
    if (top >= STATS.tiers.green) mark('green');
    if (top >= STATS.tiers.blue) mark('blue');
    for (const [k, lv] of LEVELS) if (h.lvl >= lv) mark(k);
    const S = sim.quests.side;
    if (S.on.length || S.done.length) mark('side');
    if (S.done.length) mark('handed');
    if (quiet && Object.values(sim.book.kinds).some(row => row[1] > 0)) mark('kill');
  }

  // the town of Hope's round on a map, or null (another map)
  townOf(W) {
    if (!this.towns.has(W)) {
      const s = W.hopeTown || (W.sites || []).find(q => q.key === 'hope');
      this.towns.set(W, s ? { x: s.x, z: s.z, r: s.r } : null);
    }
    return this.towns.get(W);
  }

  // her sitting has ended: its length is counted
  sat(t) {
    const s = secs(t.played - t.sat), S = t.data.sit;
    t.sat = t.played;
    t.sitting = false;
    if (S.all.length < STATS.most) S.all.push(s);
    if (t.group === 'fresh' && S.fresh.length < STATS.most) S.fresh.push(s);
  }

  /** The numbers to the disk: the sittings of those gone long enough are ended, those of a day that has ended forgotten. */
  flush() {
    this.safe('flush', () => {
      const now = this.now(), data = this.today(), days = new Set([data]);
      this.wrote = now;
      for (const [rec, t] of this.who) {
        if (t.sitting && !t.in && now - t.left > STATS.merge * 1000) this.sat(t);
        days.add(t.data);
        if (!t.sitting && t.data !== data) this.who.delete(rec); // (her day has ended, and so has her sitting: forgotten)
      }
      for (const d of days) this.write(d);
    });
  }

  /** The server stops: every sitting ends now, and the numbers are written. */
  close() {
    this.safe('close', () => {
      for (const t of this.who.values()) if (t.sitting) this.sat(t);
    });
    this.flush();
  }

  // a day's file written whole to a new name, then put in the old one's place (a rename is all or nothing)
  write(d) {
    this.safe('write', () => {
      fs.mkdirSync(this.dir, { recursive: true });
      const file = path.join(this.dir, d.day + '.json');
      fs.writeFileSync(file + '.tmp', JSON.stringify(d));
      fs.renameSync(file + '.tmp', file);
      this.told.delete('write'); // (written again after a failure: the next failure is told anew)
    });
  }
}

// ---- what the developer's page is sent (serve.js `/auth/stats`): sums only

/** How many, the median and the 75th of a list of numbers (nearest rank); none: [0, null, null]. @param {number[]} list */
export function spread(list) {
  if (!list.length) return [0, null, null];
  const s = [...list].sort((a, b) => a - b), q = f => s[Math.min(s.length - 1, Math.ceil(f * s.length) - 1)];
  return [s.length, q(0.5), q(0.75)];
}
/** The same of whole seconds kept as bins (s → how many). @param {Record<string, number>} bins */
export function spreadOf(bins) {
  const keys = Object.keys(bins).map(Number).sort((a, b) => a - b), n = keys.reduce((s, k) => s + bins[k], 0);
  const q = f => {
    let c = 0;
    for (const k of keys) if ((c += bins[k]) >= Math.ceil(f * n)) return k;
    return null;
  };
  return n ? [n, q(0.5), q(0.75)] : [0, null, null];
}

// several days as one
function sum(days) {
  const out = blank('');
  for (const d of days) {
    out.players += d.players;
    for (const g of /** @type {const} */ (['fresh', 'back'])) {
      out[g].came += d[g].came;
      for (const [k, a] of Object.entries(d[g].at)) (out[g].at[k] || (out[g].at[k] = [])).push(...a);
    }
    for (const [k, n] of Object.entries(d.kills)) out.kills[k] = (out.kills[k] || 0) + n;
    out.sit.fresh.push(...d.sit.fresh);
    out.sit.all.push(...d.sit.all);
    for (const k of Object.keys(out.returns)) out.returns[k] += d.returns[k];
  }
  return out;
}

// a day's (or days') numbers as the page shows them: each step's [how many, median s, 75th s]
function summary(d, days, keys) {
  const steps = g => Object.fromEntries(keys.map(k => [k, spread(d[g].at[k] || [])]));
  return { days, players: d.players, fresh: { came: d.fresh.came, steps: steps('fresh') }, back: { came: d.back.came, steps: steps('back') }, kills: spreadOf(d.kills), sit: { fresh: spread(d.sit.fresh), all: spread(d.sit.all) }, returns: { ...d.returns } };
}

/**
 * What the developer's page shows: each of the last STATS.days days that has a file, the last 7 together, and all of
 * them together. Counts and seconds only. @param {string} dir @param {number} [now]
 */
export function report(dir, now = Date.now()) {
  const days = [];
  for (let i = 0; i < STATS.days; i++) {
    const day = dayKey(now - i * DAY);
    let d = null;
    try {
      d = readDay(JSON.parse(fs.readFileSync(path.join(dir, day + '.json'), 'utf8')), day);
    } catch {}
    if (d) days.push(d);
  }
  // (a step of a lesson that is no more, still in an older file, is shown after the others)
  const keys = [...STEP_KEYS];
  for (const d of days) for (const g of /** @type {const} */ (['fresh', 'back'])) for (const k of Object.keys(d[g].at)) if (!keys.includes(k)) keys.push(k);
  const week = days.filter(d => dayNum(now) - dayNum(Date.parse(d.day)) < 7);
  return { today: dayKey(now), steps: keys, days: days.map(d => ({ day: d.day, ...summary(d, 1, keys) })), week: summary(sum(week), week.length, keys), all: summary(sum(days), days.length, keys) };
}
