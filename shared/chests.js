// The chests of the island (numbers: config/chests.js). Three parts:
//   spotsOf   the hidden places of a square of the map: by a rock or a ruin, under a big tree, by the water, off the
//             roads and the stops, never in a wall. A plain function of the map and its seed, found once a square when
//             first asked for (a map is only read: the places are kept here, by the map, not in it).
//   Pool      the chests of a world: which chest of each square is alive (its `g`-th: its place and rarity come from the
//             seed, the square and g alone, so a page needs only a chest's number to know all of it), who has opened it,
//             when it moves on. The game alone has one; online the room has one for everybody (server/room.js).
//   Chests    a game's own: the chests near her that she has not opened (`list`: alone looked up in its pool, online
//             given by the room, on the page by its snapshots), and F. Alone F opens the chest; online it is a note
//             (`ask`) the room answers: whether she is near enough, whether she has opened it, and what was in it are
//             the server's to say (`give` is called there, in her game on the server).
// What is in a chest is rolled by a stream of the chest's own (the seed, its number, who opens it): no other luck is
// shifted, and two players' chests do not depend on who came first. No clock, no Math.random: steps and seeds.
import { rng, hash2 } from './noise.js';
import { TICK } from './config/core.js';
import { CHESTS } from './config/chests.js';
import { ISLE } from './config/island.js';
import { LANDS } from './config/worldgen.js';
import { TIERS, SPECIES } from './config/bestiary.js';
import { isFree, floorAt, startOf } from './map.js';
import { killXp, gainXp, sees } from './progress.js';
import { itemName } from './loot.js';
import { levelsOf } from './island-packs.js';
import { kindsOf } from './monsters.js';
import { townSpots } from './town.js';

/**
 * A place for a chest. by: what hides it ('rock': a thing of the land, 'ruin': a thing of a kit, 'tree', 'water',
 * 'camp': a camp's fire, guarded by its pack (a camp's square has no other place), 'town': a house of the town's outer
 * blocks (the town's squares have no other place), 'vault': a map's own, the mine's behind its boss (mine-map.js),
 * or 'open': nothing); lv, tier: the level and the creatures' tier of its land there; rare, wait: a map's own chest
 * says its rarity and the s it lies opened (else by the seed, and CHESTS.wait).
 * @typedef {{x:number, y:number, z:number, yaw:number, by:string, lv:number, tier:'D' | 'C' | 'B' | 'A' | 'S', rare?:number, wait?:number[]}} Spot
 * A chest alive. id: its number (its square's, times GENS, and which of the square's chests it is); rare: 0..3.
 * @typedef {Spot & {id:number, key:number, g:number, rare:number}} Chest
 * What was in a chest, for the page to show: experience, a thing, a cube of enchanting, a card.
 * @typedef {{what:'xp', v:number} | {what:'item', name:string, tier:number} | {what:'cube', tier:number} | {what:'card', name:string, tier:number}} Got
 */

const C = CHESTS, S = C.spot, B = C.by, CAMP = ISLE.packs.camp;
const SIDE = 128, HALF = 64; // (a square's number: its column and row, each from -HALF, in a row of SIDE)
const GENS = 1024; // (a chest's number keeps which of its square's chests it is under this)
const SALT = 0xc4e5;
/** The square of a place. */
export const keyAt = (x, z) => (Math.floor(x / C.cell) + HALF) * SIDE + Math.floor(z / C.cell) + HALF;
const pick = (shares, r) => {
  let i = 0;
  for (r *= shares.reduce((a, b) => a + b, 0); i < shares.length - 1 && (r -= shares[i]) >= 0; i++);
  return i;
};

/** What a map knows of its chests' places: the squares found so far, and the land's levels. @type {WeakMap<object, {cells:Map<number, Spot[]>, levelOf:Function}>} */
const MAPS = new WeakMap();
const NONE = Object.freeze([]);

/** The places of a square of a map (the island's: another map has none). @param W @param {number} key @returns {readonly Spot[]} */
export function spotsOf(W, key) {
  if (W.chestSpots) return W.chestSpots((Math.floor(key / SIDE) - HALF) * C.cell, ((key % SIDE) - HALF) * C.cell, C.cell); // (a map that lays its own: the mine's vault)
  const G = W.island;
  if (!G || !G.packs) return NONE;
  let M = MAPS.get(W);
  if (!M) MAPS.set(W, (M = { cells: new Map(), levelOf: levelsOf(W, G) }));
  let list = M.cells.get(key);
  if (!list) M.cells.set(key, (list = find(W, G, key, M.levelOf)));
  return list;
}

function find(W, G, key, levelOf) {
  const x0 = (Math.floor(key / SIDE) - HALF) * C.cell, z0 = ((key % SIDE) - HALF) * C.cell, R = rng((W.seed ^ SALT) + Math.imul(key, 2654435761));
  const { g } = G, last = g.n - 1, at = v => Math.max(0, Math.min(last, Math.round((v + g.half) / g.cell)));
  const start = startOf(W), wet = (x, z) => W.seaAt(x, z) || W.waterAt(x, z) > W.groundAt(x, z);
  /** @type {Spot[]} */
  const out = [];
  // a place, if a chest may lie there: on dry open ground of a land with levels, off the roads, the stops, the
  // places of the plan and the start, not on a steep slope, not in a wall, not by another place of the square
  const put = (x, z, yaw, by) => {
    if (x < x0 || x >= x0 + C.cell || z < z0 || z >= z0 + C.cell || Math.abs(x) > W.edge - S.edge || Math.abs(z) > W.edge - S.edge) return false;
    const land = G.land[at(x) + at(z) * g.n], L = LANDS[land];
    if (!L || !L.lv || wet(x, z) || W.placeBy(x, z) < S.stop || W.slopeAt(x, z).s > S.slope || !W.roadClear(x, z, S.road)) return false;
    if (Math.hypot(x - start.x, z - start.z) < S.start || out.some(o => Math.hypot(o.x - x, o.z - z) < S.apart)) return false;
    for (const s of W.stops || NONE) if (Math.hypot(s.x - x, s.z - z) < s.r + S.stop) return false;
    const y = floorAt(W, x, z, W.surfaceAt(x, z));
    if (!isFree(W, x, z, C.r, y)) return false;
    out.push({ x, y, z, yaw, by, lv: levelOf(land, x, z, L.tier), tier: /** @type {Spot['tier']} */ (L.tier) });
    return true;
  };
  // by a thing: out from its middle a random way, the first free ground (the chest's back to the thing)
  const hug = (p, by) => {
    const a = R() * Math.PI * 2, sx = Math.sin(a), cz = Math.cos(a);
    for (let d = B.from; d <= B.to; d += B.step) if (isFree(W, p.x + sx * d, p.z + cz * d, C.r, W.surfaceAt(p.x, p.z))) return put(p.x + sx * (d + 0.25), p.z + cz * (d + 0.25), a, by);
    return false;
  };
  // (some of a list, in the stream's order: each tried once)
  const some = (list, n, by) => {
    for (let got = 0, tries = 0, l = list; l.length && got < n && tries < S.tries; tries++) if (hug(l.splice(Math.floor(R() * l.length), 1)[0], by)) got++;
  };
  const around = (cell, of) => {
    const l = [];
    for (let ix = Math.floor(x0 / cell); ix <= Math.floor((x0 + C.cell - 1) / cell); ix++)
      for (let iz = Math.floor(z0 / cell); iz <= Math.floor((z0 + C.cell - 1) / cell); iz++) for (const p of of(ix, iz)) if (p.x >= x0 && p.x < x0 + C.cell && p.z >= z0 && p.z < z0 + C.cell) l.push(p);
    return l;
  };
  // in the town (town.js): a square that holds a part of its outer blocks has its chests in their houses, and only there
  const town = townSpots(W, x0, z0, C.cell);
  if (town.length) {
    const land = G.land[at(W.town.x) + at(W.town.z) * g.n], L = LANDS[land];
    for (const s of town) if (out.length < C.pool && out.every(o => Math.hypot(o.x - s.x, o.z - s.z) >= S.apart)) out.push({ ...s, by: 'town', lv: levelOf(land, s.x, s.z, L.tier), tier: /** @type {Spot['tier']} */ (L.tier) });
    return out;
  }
  // in a camp (island-packs.js elites: a pack at its kit's middle): the square's chest lies by its fire, and only there
  for (const p of W.packs) {
    if (!p.camp || p.x < x0 || p.x >= x0 + C.cell || p.z < z0 || p.z >= z0 + C.cell) continue;
    for (let tries = 0; tries < S.tries; tries++) {
      const a = R() * Math.PI * 2, d = CAMP.r[0] + R() * (CAMP.r[1] - CAMP.r[0]);
      if (put(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, a + Math.PI, 'camp')) return out; // (it looks at the fire)
    }
  }
  const things = around(192, W.props.cell), ruins = around(192, W.kits.cell).filter(p => W.placeBy(p.x, p.z) >= S.stop), trees = around(64, (ix, iz) => W.trees.cell(ix, iz).trees).filter(t => t.h >= B.tree);
  some(things, B.each, 'rock');
  some(ruins, B.each, 'ruin');
  some(trees, B.each, 'tree');
  // by the water: dry ground with water a few metres off (the chest looks away from it)
  for (let got = 0, tries = 0; got < B.each && tries < S.tries; tries++) {
    const x = x0 + R() * C.cell, z = z0 + R() * C.cell, a = R() * Math.PI * 2;
    if (!wet(x, z) && wet(x + Math.sin(a) * B.water, z + Math.cos(a) * B.water) && put(x, z, a + Math.PI, 'water')) got++;
  }
  // (the rest of the square's places: by more of its things and trees; in the open only where it has too few of those)
  some(things, C.pool - out.length, 'rock');
  some(trees, C.pool - out.length, 'tree');
  for (let tries = 0; out.length < B.least && tries < S.tries; tries++) put(x0 + R() * C.cell, z0 + R() * C.cell, R() * Math.PI * 2, 'open');
  return out.slice(0, C.pool);
}

/**
 * The g-th chest of a square: its place among the square's (each next one in another place), its rarity by its
 * land's tier. Null: the square has no place. @param W @param {number} key @param {number} g @returns {Chest | null}
 */
export function chestAt(W, key, g) {
  const spots = spotsOf(W, key), n = spots.length;
  if (!n) return null;
  const seed = W.seed ^ SALT, stride = n > 1 ? 1 + Math.floor(hash2(key, 1, seed) * (n - 1)) : 0;
  const spot = spots[0].by === 'camp' ? spots[0] : spots[(Math.floor(hash2(key, 0, seed) * n) + g * stride) % n]; // (a camp's square: always in the camp)
  return { ...spot, id: key * GENS + (g % GENS), key, g, rare: spot.rare ?? pick(C.rare[TIERS.indexOf(spot.tier)], hash2(key, 2 + g, seed)) };
}
/** A chest by its number (the page's, of a snapshot). */
export const chestOf = (W, id) => chestAt(W, Math.floor(id / GENS), id % GENS);

/** The chests of a world: which of each square's is alive, who has opened it, when it moves on. */
export class Pool {
  /** @param world  the map */
  constructor(world) {
    this.world = world;
    /** The squares whose chest has been opened: a square's number → which of its chests is alive (g), who has opened it, the step it moves on (a square not here: its first chest, opened by nobody). @type {Record<number, {g:number, by:number[], at:number}>} */
    this.moved = {};
    /** The squares whose chest waits to move on. @type {number[]} */
    this.due = [];
    /** The chests alive, as they were last asked for. @type {Map<number, Chest | null>} */
    this.live = new Map();
  }

  /** The chest alive in a square, or null. @param {number} key @returns {Chest | null} */
  chest(key) {
    let c = this.live.get(key);
    if (c === undefined) this.live.set(key, (c = chestAt(this.world, key, this.moved[key] ? this.moved[key].g : 0)));
    return c;
  }

  /** The chest of a number, if it is the one alive in its square. @param {number} id */
  byId(id) {
    const c = Number.isSafeInteger(id) && id >= 0 ? this.chest(Math.floor(id / GENS)) : null;
    return c && c.id === id ? c : null;
  }

  /** Has `who` opened the chest? @param {Chest} c @param {number} who */
  opened(c, who) {
    const m = this.moved[c.key];
    return !!m && m.by.includes(who);
  }

  /** The chests within `far` m of a place (a square round it) that `who` has not opened. @returns {Chest[]} */
  near(x, z, far, who) {
    const out = [];
    for (let ix = Math.floor((x - far) / C.cell); ix <= Math.floor((x + far) / C.cell); ix++)
      for (let iz = Math.floor((z - far) / C.cell); iz <= Math.floor((z + far) / C.cell); iz++) {
        const c = this.chest((ix + HALF) * SIDE + iz + HALF);
        if (c && Math.abs(c.x - x) <= far && Math.abs(c.z - z) <= far && !this.opened(c, who)) out.push(c);
      }
    return out;
  }

  /** `who` opens a chest at a step: noted (she opens it once); its first opening sets when it moves on. False: she had opened it. */
  open(c, who, tick) {
    let m = this.moved[c.key];
    if (m && m.by.includes(who)) return false;
    if (!m) m = this.moved[c.key] = { g: 0, by: [], at: 0 };
    if (!m.by.length) {
      const k = hash2(c.key, -1 - c.g, this.world.seed ^ SALT), wait = c.wait || C.wait;
      m.at = tick + Math.round((wait[0] + (wait[1] - wait[0]) * k) / TICK);
      this.due.push(c.key);
    }
    m.by.push(who);
    return true;
  }

  /** One step: a chest whose time has come is gone, and its square's next lies in another place, opened by nobody. */
  step(tick) {
    const D = this.due;
    for (let i = D.length - 1; i >= 0; i--) {
      const m = this.moved[D[i]];
      if (tick < m.at) continue;
      m.g++;
      m.by = [];
      m.at = 0;
      this.live.delete(D[i]);
      D.splice(i, 1);
    }
  }
}

// how many of a thing a chest holds: the whole part surely, the rest as a chance of one more
const count = (v, R) => Math.floor(v) + (R() < v % 1 ? 1 : 0);

/**
 * What is in a chest is hers: rolled by the chest's own stream for `who` opens it, given in her game, and told
 * (`chest`: the page's opening, burst and loot feed read it). In the game alone (the drops on the ground: drops.js
 * `on`) things go into her bag (her bag full: to the ground by the chest), with cubes of enchanting and now and then
 * a card (online too: the room gives it in her game on the server); otherwise (a bare Sim) she wears a thing if it is better, as a kill's thing there.
 * @param {import('./sim.js').Sim} sim @param {Chest} c @param {number} who @returns {Got[]}
 */
export function give(sim, c, who) {
  const R = rng(Math.floor(hash2(c.id, who, sim.world.seed ^ SALT) * 4294967296)), L = sim.loot, alone = sim.drops.on, colors = C.colors[c.rare];
  /** @type {Got[]} */
  const got = [];
  const xp = sim.levels ? gainXp(sim, Math.round(killXp(sim.hero.lvl, c) * C.xp[c.rare])) : 0;
  if (xp) got.push({ what: 'xp', v: xp });
  for (let n = count(C.things[c.rare], R); n > 0; n--) {
    const it = L.roll(pick(colors, R()) + 1, c.lv, R);
    got.push({ what: 'item', name: itemName(it), tier: it.tier });
    if (!alone) L.take(it);
    else if (!L.pick(it)) sim.drops.item(it, { x: c.x, y: c.y, z: c.z, r: C.r });
  }
  if (alone) {
    for (let n = count(C.cubes[c.rare], R); n > 0; n--) {
      const tier = pick(colors, R()) + 1;
      L.enchant.take(tier);
      got.push({ what: 'cube', tier });
    }
    const kinds = kindsOf(c.tier);
    if (R() < C.card[c.rare] && kinds.length && sees(sim, c.tier)) {
      const kind = kinds[Math.floor(R() * kinds.length)];
      L.card(kind);
      got.push({ what: 'card', name: SPECIES[kind].name, tier: TIERS.indexOf(c.tier) + 1 });
    }
  }
  sim.tell('chest', { id: c.id, rare: c.rare, x: c.x, y: c.y, z: c.z, got });
  return got;
}

/** A game's chests: those near her that she has not opened, and F. */
export class Chests {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** The chests of the world (the game alone); null: they are the room's (`shared`). @type {Pool | null} */
    this.pool = new Pool(sim.world);
    /** The chests near her that she has not opened. @type {Chest[]} */
    this.list = [];
    /** Online: the number of the chest her F asks the room to open (0: none); the room answers and clears it. */
    this.ask = 0;
  }

  /** Online: the chests are the room's (its word fills `list`; her F is a note). */
  share() {
    this.pool = null;
  }

  /** The chest F would open now: the nearest within reach, on foot. @returns {Chest | null} */
  near() {
    const h = this.sim.hero;
    if (h.dead || h.inCar || !this.list.length) return null;
    let best = null, bd = C.reach;
    for (const c of this.list) {
      const d = Math.abs(c.y - h.y) > C.up ? Infinity : Math.hypot(c.x - h.x, c.z - h.z);
      if (d <= bd) (bd = d), (best = c);
    }
    return best;
  }

  /** F: the chest by her is opened (alone), or asked of the room (online). True: F did that. */
  use() {
    const c = this.near();
    if (!c) return false;
    if (!this.pool) return (this.ask = c.id), true;
    this.pool.open(c, 0, this.sim.tick);
    this.list.splice(this.list.indexOf(c), 1);
    give(this.sim, c, 0);
    return true;
  }

  /** One step (alone): the chests that are due move on; now and then, those near her are looked up. */
  step() {
    const P = this.pool, t = this.sim.tick;
    if (!P) return;
    const due = P.due.length;
    P.step(t);
    if (t % C.look === 0 || due !== P.due.length) this.list = P.near(this.sim.hero.x, this.sim.hero.z, C.sight, 0);
  }
}
