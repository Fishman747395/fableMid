// The field bosses (config/field-boss.js FIELD_BOSS). In every land of the island that has creatures one boss roams:
// the land's most common creature (the kind, sort or form with the most creatures in the land's open packs, as the
// map has them: W.packs), 1.5 times its size, with a warden's blow and many times its health; and one super boss in
// the island's strongest land, twice the size. Each walks slowly a way of its own between its land's packs' homes,
// there and back, and never leaves its land; she comes near, and it fights as a creature does (a leader: its guard,
// its blow on a circle, its rage; never stunned, afraid or asleep: monsters.js `boss`); led too far, or out of its
// land, it lets her go, walks back to where it left its way and is whole again. Felled, it is back after a long while.
//   plansOf(W)     which bosses the map has, and each one's way: worked out once for a map, only read
//   sim.bosses.on  they are in the game (the page's game alone sets it, as drops.on). Online the creatures are the
//                  room's (herd.js): the bosses will be the room's too, not yet (PLAN.md)
//   sim.bosses.list  [{key, land, sup, kind, sub, tier, lv, m: the creature or null (fallen), up: it lives among the
//                  creatures now (monsters.loose), wait: s until it is back, at: the point of its way it is back at}]
// A boss far from her is no creature of the game (as a pack far from her is not stepped): it only goes on along its
// way, a few numbers a step. Near her (MON.wake) it is a loose creature, a dungeon patrol's walk on its way
// (monsters.js idle). A boss of a tier her level has not opened is never one of the creatures: it is not drawn, not
// stepped as one, goes for nobody (progress.js sees).
// Its luck is a stream of its own, and its creature's number is of a range of its own: with the bosses on, every
// other creature and every other system gets the numbers it got without them. No clock, no Math.random.
import { FIELD_BOSS as F } from './config/field-boss.js';
import { LANDS } from './config/worldgen.js';
import { ISLE } from './config/island.js';
import { MON, RAID } from './config/bestiary.js';
import { GRADES } from './config/dungeon.js';
import { beastOf, mixOf } from './subs.js';
import { sees, levelIn } from './progress.js';
import { stopFeat, firstWait } from './feats.js';
import { floorAt } from './map.js';
import { rng } from './noise.js';

/**
 * @typedef {{key:string, land:string, sup:boolean, kind:string, sub?:string, tier:'D'|'C'|'B'|'A'|'S', lv:number, way:number[][]}} Plan
 *   key: its land's, or 'super'; way: the points it walks by, [x, z], there and back
 * @typedef {Plan & {m: import('./monsters.js').Mon | null, up:boolean, wait:number, at:number, told:number}} Boss
 */

const PLANS = new WeakMap(); // (a map → its bosses: worked out once, only read; not the game's state)
const hypot = Math.hypot;
const ROOM = 1.5; // m each side of its way that is free of walls

// who stands in a pack as the map has it, [kind/sort, how many] (as monsters.js fill stands them: its shooters first,
// the sort mixed into a big one last)
function crowdOf(p) {
  const shots = p.shot && p.size >= MON.shooters.from ? MON.shooters.n[p.size >= MON.shooters.more ? 1 : 0] : 0;
  const mix = p.sub ? null : mixOf(p.kind, p.city, p.size), mixed = mix ? Math.min(mix.n, p.size - shots) : 0;
  const out = [[p.kind + (p.sub ? '/' + p.sub : ''), p.size - shots - mixed]];
  if (shots) out.push([p.shot, shots]);
  if (mixed) out.push([p.kind + '/' + mix.sub, mixed]);
  return out;
}

/** A land's kinds by how many creatures of each stand in its open packs, the most first: [['wolf/ice', 287], ...]. */
export function commonIn(W, land) {
  const n = new Map();
  for (const p of W.packs) if (p.city === land && F.layers.includes(p.layer || '') && p.size) for (const [k, c] of crowdOf(p)) n.set(k, (n.get(k) || 0) + c);
  return [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
}

/** The land a place is of (its key, config/worldgen.js LANDS); '': a map with no lands. */
export function landAt(W, x, z) {
  const G = W.island;
  if (!G || !G.land) return '';
  const g = G.g, at = v => Math.max(0, Math.min(g.n - 1, Math.round((v + g.half) / g.cell)));
  return LANDS[G.land[at(x) + at(z) * g.n]].key;
}

// May a boss of `land` walk here? Its land's own dry ground, not steep, no wall, out of every place by its leash (it
// never follows her into a town).
function groundOf(W, land) {
  const far = F.leash + 4, lots = [...W.sites.map(s => ({ x: s.x, z: s.z, r: s.r + ISLE.sites.zone })), ...(W.hopeTown ? [W.hopeTown] : []), ...(W.villas || [])];
  // (a wall of the map's own boxes within a boss's width: a rock, a house, a camp's thing. Not the plants': a trunk is no
  // wall to a creature, and asking for them would grow the forest along every way as the game is made)
  const wall = (x, z) => W.col.grid.near(x - ROOM, z - ROOM, x + ROOM, z + ROOM, c => !c.small && c.base === undefined && x + ROOM > c.minX && x - ROOM < c.maxX && z + ROOM > c.minZ && z - ROOM < c.maxZ);
  const steep = (x, z) => Math.max(Math.abs(W.heightAt(x + 2, z) - W.heightAt(x - 2, z)), Math.abs(W.heightAt(x, z + 2) - W.heightAt(x, z - 2))) / 4;
  return (x, z) =>
    landAt(W, x, z) === land && !['village', 'water'].includes(W.zoneAt(x, z)) && !W.seaAt(x, z) && W.waterAt(x, z) < W.heightAt(x, z) && steep(x, z) < ISLE.packs.steep &&
    lots.every(s => hypot(x - s.x, z - s.z) > s.r + far) && !wall(x, z);
}

/**
 * A boss's way through its land: `stops` of its packs' homes spread over the land (the first: `from`, each next the
 * furthest from those taken), gone through in the order of the nearest next, joined by hops from home to home, every
 * hop looked over (groundOf). A stop that no hop leads to is left out.
 * @param {{x:number, z:number}[]} homes  the land's packs' homes it may walk by @param {number} from  the first one's place in `homes`
 * @returns {number[][]}
 */
function wayOf(W, land, homes, from) {
  const R = F.route, ok = groundOf(W, land), d = (a, b) => hypot(a.x - b.x, a.z - b.z);
  const clear = (a, b) => {
    for (let n = Math.max(1, Math.ceil(d(a, b) / R.sample)), i = 0; i <= n; i++) if (!ok(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
    return true;
  };
  // the stops: each the furthest from those taken
  const stops = [homes[from]], near = homes.map(h => d(h, homes[from]));
  while (stops.length < Math.min(R.stops, homes.length)) {
    let best = 0;
    for (let i = 1; i < homes.length; i++) if (near[i] > near[best]) best = i;
    if (near[best] <= R.hop[0]) break;
    stops.push(homes[best]);
    homes.forEach((h, i) => (near[i] = Math.min(near[i], d(h, homes[best]))));
  }
  // their order: from the first, the nearest not yet gone to
  const order = [stops.shift()];
  while (stops.length) order.push(stops.splice(stops.reduce((b, s, i) => (d(s, order[order.length - 1]) < d(stops[b], order[order.length - 1]) ? i : b), 0), 1)[0]);
  // the hops: from where it is, the home that brings it nearest to the stop (a hop's length within R.hop, its line clear)
  const way = [order[0]], taken = new Set(way);
  let at = order[0];
  for (const stop of order.slice(1)) {
    for (let guard = 0; guard < R.most && way.length < R.most && at !== stop; guard++) {
      let next = d(at, stop) <= R.hop[1] && clear(at, stop) ? stop : null;
      if (!next) {
        const left = d(at, stop), by = homes.filter(h => !taken.has(h) && d(at, h) >= R.hop[0] && d(at, h) <= R.hop[1] && d(h, stop) < left - 10).sort((a, b) => d(a, stop) - d(b, stop));
        next = by.slice(0, R.tries).find(h => clear(at, h)) || null;
      }
      if (!next) break; // (no hop leads on: this stop is left out, the next one is tried from here)
      way.push(next);
      taken.add(next);
      at = next;
    }
  }
  return way.map(p => [p.x, p.z]);
}

/**
 * The bosses of a map and their ways (none: a map with no lands of creatures). One for each land with open packs:
 * its most common kind in its form there, of the land's last level; and the super boss in FIELD_BOSS.superLand.
 * @returns {Plan[]}
 */
export function plansOf(W) {
  let P = PLANS.get(W);
  if (P) return P;
  PLANS.set(W, (P = []));
  if (!W.island || !W.island.land || !W.packs || !W.sites || W.noob) return P; // (the island alone: not Росток, not a dungeon's map)
  const R = F.route, begin = [W.start, W.begin].filter(Boolean);
  const plan = (L, key, name, sup, turn) => {
    const [kind, sub] = name.split('/'), tier = beastOf(kind, sub).tier, ok = groundOf(W, L.key);
    const homes = W.packs.filter(p => p.city === L.key && F.layers.includes(p.layer || '') && !R.skip.includes(p.layer || '') && begin.every(b => hypot(p.x - b.x, p.z - b.z) > R.keep) && ok(p.x, p.z));
    if (!homes.length) return;
    // (its first stop: the home nearest the middle of them all; the super boss's: the furthest from it, so the two of a land walk apart)
    const mx = homes.reduce((a, p) => a + p.x, 0) / homes.length, mz = homes.reduce((a, p) => a + p.z, 0) / homes.length, far = p => hypot(p.x - mx, p.z - mz) * turn;
    const from = homes.reduce((b, p, i) => (far(p) < far(homes[b]) ? i : b), 0);
    P.push({ key, land: L.key, sup, kind, ...(sub ? { sub } : {}), tier, lv: levelIn(tier, L.lv[1]), way: wayOf(W, L.key, homes, from) });
  };
  for (const L of LANDS) {
    const common = L.lv ? commonIn(W, L.key) : [];
    if (!common.length) continue;
    plan(L, L.key, common[0][0], false, 1);
    if (L.key === F.superLand) plan(L, 'super', (common[1] || common[0])[0], true, -1);
  }
  return P;
}

export class FieldBosses {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    this.on = false;
    this.random = rng((sim.world.seed ^ F.seed) >>> 0);
    /** @type {Boss[] | null}  null: not begun (they begin in the first step they are on) */
    this.list = null;
    this.made = 0; // how many have been made (a boss's number: FIELD_BOSS.ids + this)
  }

  /** The boss a creature is, or null. @param {{id:number, field?:number}} m @returns {Boss | null} */
  of(m) {
    return (m.field && this.list && this.list.find(b => b.m === m)) || null;
  }

  // a boss stands on its way at the point `b.at`, whole; not yet one of the creatures (step wakes it)
  make(b) {
    const M = this.sim.monsters, S = F.sorts[b.sup ? 2 : 1], Q = GRADES[S.grade], [x, z] = b.way[b.at], luck = M.random, next = M.nextId, walks = b.way.length > 1;
    M.random = this.random; // (its own luck: the creatures' stream is not touched, nor their numbers)
    const m = M.make(b.kind, x, z, {
      sub: b.sub, lv: b.lv, grade: S.grade, boss: true, k: S.size / Q.k, hp: (S.hp || Q.hp) / Q.hp, open: true,
      home: { x, z }, den: { leash: F.leash, ...(walks ? { way: b.way, i: Math.min(b.at + 1, b.way.length - 1), dir: b.at + 1 < b.way.length ? 1 : -1, loop: false, pace: F.walk / beastOf(b.kind, b.sub).speed } : {}) },
    });
    M.random = luck;
    M.nextId = next;
    m.id = F.ids + this.made++;
    m.featCd = firstWait(beastOf(b.kind, b.sub).feat, m.id);
    m.field = b.sup ? 2 : 1;
    b.m = m;
    b.up = false;
    b.wait = 0;
  }

  /**
   * They are in the game from now on: each stands at a point of its way of its own luck. (The page calls it as the
   * game is made: a map's ways are worked out here, a quarter of a second, not in her first step.)
   */
  begin() {
    this.on = true;
    if (this.list) return;
    this.list = plansOf(this.sim.world).map(p => ({ ...p, m: null, up: false, wait: 0, at: 0, told: 0 }));
    for (const b of this.list) (b.at = Math.floor(this.random() * b.way.length)), this.make(b);
  }

  /** One step: a fallen one waits and is back; one near her lives among the creatures; the others walk on. */
  step(dt) {
    if (!this.on) return;
    if (!this.list) this.begin();
    const sim = this.sim, W = sim.world, h = sim.hero, M = sim.monsters;
    for (const b of this.list) {
      b.told = Math.max(0, b.told - dt);
      const m = b.m;
      if (!m || m.dead) {
        if (m && !b.wait) this.fell(b); // (it has just fallen)
        if (m && m.gone) b.m = null;
        // (back only out of her sight, as a pack: nothing appears before her eyes)
        if ((b.wait -= dt) <= 0) !b.m && hypot(b.way[b.at][0] - h.x, b.way[b.at][1] - h.z) > MON.far ? this.make(b) : (b.wait = dt);
        continue;
      }
      const near = Math.abs(m.x - h.x) <= MON.wake && Math.abs(m.z - h.z) <= MON.wake && sees(sim, b.tier);
      if (near && (!b.up || !M.loose.includes(m))) {
        // (it is one of the creatures from now on; and again, should the loose ones have been cleared under it)
        if (!b.up) m.y = floorAt(W, m.x, m.z, W.surfaceAt(m.x, m.z));
        M.loose.push(m);
        if (b.up) continue;
        b.up = true;
        if (b.told <= 0) (b.told = F.told), sim.tell('fieldBoss', { land: b.land, sup: b.sup, beast: b.kind, sort: b.sub || '' });
      } else if (!near && b.up) {
        // (she is far: it is no creature of the game again, calm and whole, and walks on from where it is)
        M.loose = M.loose.filter(o => o !== m);
        Object.assign(m, { foe: null, back: false, hp: m.max, swing: -1, slam: -1, taunt: 0, guard: RAID.guard.max, open: 0, stage: 0, knock: null, down: 0, moving: false });
        stopFeat(m);
        b.up = false;
      }
      if (b.up) {
        // (never out of its land: led over its border, it lets her go as at its leash's end)
        if (m.foe && landAt(W, m.x, m.z) !== b.land) (m.foe = null), (m.back = true);
      } else this.walk(m, dt);
    }
  }

  // far from her: on along its way, straight from point to point (nobody sees it: no wall is asked for)
  walk(m, dt) {
    const H = m.home;
    if (!H.way) return;
    const [tx, tz] = H.way[H.i], dx = tx - m.x, dz = tz - m.z, d = hypot(dx, dz), step = F.walk * dt;
    if (d <= step) {
      m.x = tx;
      m.z = tz;
      if (H.i + H.dir < 0 || H.i + H.dir >= H.way.length) H.dir = -H.dir;
      H.i += H.dir;
    } else (m.x += (dx / d) * step), (m.z += (dz / d) * step), (m.yaw = Math.atan2(dx, dz));
    H.x = m.x;
    H.z = m.z;
  }

  // a boss has fallen: it waits to be back, at a point of its way of its own luck
  fell(b) {
    b.wait = F.sorts[b.sup ? 2 : 1].respawn;
    b.at = Math.floor(this.random() * b.way.length);
    b.up = false;
    this.sim.tell('fieldBossFell', { land: b.land, sup: b.sup, beast: b.kind, sort: b.sub || '' });
  }
}
