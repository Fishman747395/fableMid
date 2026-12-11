// The waystones, and the place her record keeps (numbers: config/waystones.js). Every session used to begin on the
// quay, six to nine minutes' drive from the lands of level 30 and over; now
//   - her record keeps the KEY of the place of W.sites she would rise at where she stands (`place`: W.riseAt's own
//     rule, her side of the mountains), never her x and z: a key is looked up on the map, so a spoiled or an old one
//     can put her nowhere but in a town's middle or, unknown, where the game begins (`comeBack`);
//   - a town she has stood in is found (`found`: its key, kept in her record), and the stone of any town takes her
//     to the rise of any other she has found (`go`: asked through her input's bag word, {do: 'way', i: the stone's
//     place in `stonesOf`}; F by a stone tells 'wayBoard' and the page lists them: client/way-board.js).
// The stones are worked out from the map alone, once (stonesOf: nothing is written to the map, as a person's spot is
// not: quest-places.js), so the page and its server have them in the same places. No luck in any of it: online her
// page foresees her step through a stone as the room does it; what she has found is the room's word (`me.found`).
// Only the island has places: on another map (Росток, the mine, a dungeon, the old world) there is no stone, nothing
// is found, and the place kept is carried as it was read. Never into a land her level has not opened.
import { WAYSTONES as C } from './config/waystones.js';
import { ISLE } from './config/island.js';
import { LANDS } from './config/worldgen.js';
import { FIGHT } from './config/bestiary.js';
import { HERO, DUMMY } from './config/core.js';
import { floorAt, freeSpot, isFree, startOf, carStartOf } from './map.js';
import { SMITH_KEYS } from './config/quests.js';
import { npcAt } from './quest-places.js';
import { sees } from './progress.js';

const KEY = /^[a-z][a-z0-9-]{0,23}$/; // what a place's key looks like (config/worldgen.js, config/settlements.js)
const STONES = new WeakMap();

/**
 * The stones of a map: one by where she rises in each of its towns, [{key, name, x, y, z, yaw, site}] in the order of
 * W.sites (a stone's place in this list is its number on the wire). A map with no places: none.
 * @returns {{key:string, name:string, x:number, y:number, z:number, yaw:number, site:any}[]}
 */
export function stonesOf(W) {
  let list = STONES.get(W);
  if (list) return list;
  list = [];
  const B = startOf(W), bx = -Math.cos(B.yaw), bz = Math.sin(B.yaw), fx0 = Math.sin(B.yaw), fz0 = Math.cos(B.yaw);
  const taken = [B, W.start, carStartOf(W), ...(W.portals || []), ...((W.kits && W.kits.list) || []), ...(/** @type {any} */ (B).dummies === false ? [] : (/** @type {any} */ (B).dummies || DUMMY.at).map(([r, a]) => ({ x: B.x + bx * r + fx0 * a, z: B.z + bz * r + fz0 * a })))];
  for (const s of W.sites || []) if (s.car) taken.push(s.car);
  for (const k of SMITH_KEYS) taken.push(npcAt(W, k) || { x: Infinity, z: Infinity });
  for (const s of W.sites || []) {
    if ((!C.kinds.includes(s.kind) && !C.also.includes(s.key)) || !s.rise) continue;
    const R = s.rise, fx = Math.sin(R.yaw), fz = Math.cos(R.yaw), x = R.x - fz * C.side + fx * C.ahead, z = R.z + fx * C.side + fz * C.ahead;
    if (s.stone) {
      // (a town whose stone has a place of its own: the port's, on its platform: island-harbour.js)
      list.push({ key: s.key, name: s.name, x: s.stone.x, y: floorAt(W, s.stone.x, s.stone.z, W.groundAt(s.stone.x, s.stone.z) + 1), z: s.stone.z, yaw: Math.atan2(R.x - s.stone.x, R.z - s.stone.z), site: s, great: !!s.stone.great });
      continue;
    }
    // (clear of the roads and the water, and `keep` m from where she rises and all that stands or waits there: where a game begins and its
    // car, the drill line's dummies, the place's own car, the portals, the kits' things, every smith)
    const open = p => W.roadClear(p.x, p.z, C.room) && !(W.waterAt(p.x, p.z) > W.groundAt(p.x, p.z)) && Math.hypot(R.x - p.x, R.z - p.z) >= C.keep && taken.every(q => Math.hypot(q.x - p.x, q.z - p.z) >= C.keep);
    let at = null;
    // (off the roads first: rings round the place wanted; none: any free ground there)
    for (let d = 0; d <= C.far && !at; d += 2 * C.room)
      for (let a = 0; a < (d ? 8 : 1) && !at; a++) {
        const p = { x: x + Math.cos((a * Math.PI) / 4) * d, z: z + Math.sin((a * Math.PI) / 4) * d };
        if (isFree(W, p.x, p.z, C.room, W.groundAt(p.x, p.z)) && open(p)) at = p;
      }
    at = at || freeSpot(W, x, z, C.room, W.groundAt(x, z), C.far);
    if (!at) continue;
    list.push({ key: s.key, name: s.name, x: at.x, y: floorAt(W, at.x, at.z, W.groundAt(at.x, at.z) + 1), z: at.z, yaw: Math.atan2(R.x - at.x, R.z - at.z), site: s });
  }
  STONES.set(W, list);
  return list;
}

/** A place's key as a record may hold it ('' none); null: no key. */
export const readPlace = k => (k === undefined || k === '' ? '' : typeof k === 'string' && KEY.test(k) ? k : null);
/** The towns found as a record may hold them: a clean copy, or null (a record without them has found none). @returns {string[] | null} */
export function readFound(f) {
  if (f === undefined) return [];
  return Array.isArray(f) && f.length <= 64 && f.every(k => typeof k === 'string' && KEY.test(k)) && new Set(f).size === f.length ? [...f] : null;
}

// is the land of a place open to her: its creatures' tier one her level has opened (a land of none: open)
function open(sim, s) {
  const G = sim.world.island;
  if (!G || !G.land) return true;
  const g = G.g, at = v => Math.max(0, Math.min(g.n - 1, Math.round((v + g.half) / g.cell))), L = LANDS[G.land[at(s.x) + at(s.z) * g.n]];
  return !L || !L.tier || sees(sim, L.tier);
}
// she stands where a place has her rise (as one risen there: life.js), with nothing of her game changed but where she is
function put(sim, R) {
  const h = sim.hero, W = sim.world, spot = freeSpot(W, R.x, R.z, h.r, W.surfaceAt(R.x, R.z)) || R;
  Object.assign(h, { x: spot.x, z: spot.z, yaw: R.yaw, vx: 0, vz: 0, vy: 0, air: false });
  h.y = floorAt(W, h.x, h.z, W.surfaceAt(h.x, h.z));
}

/**
 * Where a record's place has her come in ({x, z, yaw}: the place's rise), or null: no such place on this map, the
 * trainee's port (a game begins on its quay, as it did), or a land not open to her. @param {import('./sim.js').Sim} sim @param {string} key
 */
export function comeAt(sim, key) {
  const s = key && key !== ISLE.start.place ? (sim.world.sites || []).find(q => q.key === key) : null;
  return s && s.rise && open(sim, s) ? s.rise : null;
}

export class Waystones {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** The towns she has stood in, by key, in the order she found them. @type {string[]} */
    this.found = [];
    this.kept = ''; // the place her record held as it was read (kept as it is on a map with no places)
  }

  /** Every step: a town she stands in is found. */
  step() {
    const sim = this.sim, h = sim.hero, W = sim.world;
    if (sim.tick % C.every || h.dead) return;
    for (const st of stonesOf(W)) {
      const s = st.site, town = s.town && W.hopeTown, at = town || s;
      // (in its lot, or by its stone: the port's stands on the quay, out of its lot)
      if (this.found.includes(st.key) || (Math.hypot(h.x - at.x, h.z - at.z) > (town ? town.r : s.r + C.more) && Math.hypot(h.x - st.x, h.z - st.z) > C.more)) continue;
      this.found.push(st.key);
      if (this.found.length > 1) sim.tell('wayFound', { name: st.name }); // (her first is where she begins: no news)
    }
  }

  /** The stone she stands by, on foot ({i: its number, ...the stone}), or null. */
  near() {
    const h = this.sim.hero, list = stonesOf(this.sim.world);
    if (h.inCar || h.dead) return null;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (Math.hypot(h.x - s.x, h.z - s.z) < C.r + C.reach + HERO.r && Math.abs(h.y - s.y) < HERO.h) return { i, ...s };
    }
    return null;
  }

  /** F by a stone: its board is shown (the page's). True: F was this. */
  use() {
    const s = this.near();
    if (!s || this.sim.daily.fight) return false;
    this.sim.tell('wayBoard', { at: s.i });
    return true;
  }

  /**
   * Why the stone number `i` will not take her now ('' it will): 'far' (she stands by no stone), 'here' (it is this
   * one), 'unknown' (no such stone, or a town she has not stood in), 'closed' (its land is not open to her level).
   */
  barOf(i) {
    const here = this.near(), to = stonesOf(this.sim.world)[i];
    if (!here || this.sim.daily.fight) return 'far';
    if (!to || !this.found.includes(to.key)) return 'unknown';
    return to.key === here.key ? 'here' : open(this.sim, to.site) ? '' : 'closed';
  }

  /** She asks the stone she stands by for the town of the stone number `i`: she stands where that town has her rise. */
  go(i) {
    if (!Number.isInteger(i) || this.barOf(i)) return;
    const sim = this.sim, to = stonesOf(sim.world)[i];
    put(sim, to.site.rise);
    sim.hero.safe = Math.max(sim.hero.safe, FIGHT.safe); // (just come: nothing goes for her at once, as one risen)
    sim.tell('wayTook', { name: to.name });
  }

  /** The key of the place she would come back to from where she stands (a map with no places: as her record had it). */
  place() {
    const W = this.sim.world, h = this.sim.hero;
    if (!W.sites || !W.sites.length || !W.riseAt) return this.kept;
    const R = W.riseAt(h.x, h.z), s = W.sites.find(q => q.rise === R);
    return s ? s.key : '';
  }

  /** A record's place and towns are taken; with `come`, she stands at the place (none on this map: where she is). */
  load(at, found, come = true) {
    this.kept = at;
    this.found = [...found];
    const R = come ? comeAt(this.sim, at) : null;
    if (R) put(this.sim, R);
    return !!R;
  }
}
