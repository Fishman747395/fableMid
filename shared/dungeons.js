// The dungeons as they are played (where they lie: shared/world/dungeon.js; their numbers: config/dungeon.js).
//   - Their portals: on foot, she steps into a ring and comes out at its other end: the one in the row by МИД takes her to
//     the dungeon's entrance (from the first level of its range: a game without levels lets everyone in; online the
//     server's game decides, the page only foresees it), the one by the entrance takes her back beside it; the pads of
//     the Amber Labyrinth take her between its sectors. A ring fires as she steps into it, not while she stands in it.
//     A ring of the map marked `closed` (a way not open yet) takes her nowhere: she is told so.
//     A ring to the other map (`map`: shared/map-ways.js) keeps her here too and tells `mapWay`: the page loads that map;
//     one that says the level it lets in from (`need`: a deep dungeon's door) refuses her under it (`dunLocked`), and a
//     deep dungeon (its `need`) does not keep her under it: she goes out by its way back (come by the address alone).
//   - Their seals: while a warden of a seal lives, the way behind it is shut: she does not step from before a gate into it
//     (nor past it), the Labyrinth's last pad does not take her. `shut` holds them: alone it is worked out from her own
//     game's creatures every step; online it is the room's word (server/room.js; client/link.js), as the creatures are.
//   - Their creatures (monsters.js keeps them, each dungeon a `den`): stood in their places (the map's `spots`) only when
//     somebody first comes in, and stepped only while somebody is inside: thousands of them cost nothing to a world with
//     nobody below. Asleep, a dungeon only counts the time: its fallen are back when one comes in again as if it had not slept.
// The Sim decides and tells (sim.tell); the page draws the rings, the seals and the words.
import { MAP_WAYS } from './config/map-ways.js';
import { DEN } from './config/dungeon.js';
import { TICK } from './config/core.js';
import { beastOf } from './subs.js';
import { rng } from './noise.js';

const TOLD = 2; // s: a refusal she keeps pressing against is told again after a pause this long
const inside = (d, b) => b.x >= d.x0 && b.x < d.x1 && b.z >= d.z0 && b.z < d.z1;
/** Is a body inside a dungeon (its box past the world's edge)? @param {{x0:number, x1:number, z0:number, z1:number}} d @param {{x:number, z:number}} b */
export const inDungeon = inside;

/** A seal's bit in `shut`: dungeon i, seal g (four a dungeon). */
export const sealBit = (i, g) => 1 << (i * 4 + g);
/** What a seal's news says of it: its dungeon's name, and whether it is the vault its boss holds (the mine's: `vault`). */
export const sealWords = (d, g) => (d.vault === g ? { name: d.name, vault: true } : { name: d.name });

/**
 * A dungeon's creatures as a game keeps them (monsters.js `dens`): its number in W.dungeons, its packs (null until somebody
 * first comes in), the seconds it has slept since it was last stepped.
 * @typedef {{d:number, packs:import('./monsters.js').Pack[] | null, slept:number}} Den
 */
/** @param W  the map @returns {Den[]} */
export const densOf = W => (W.dungeons || []).map(d => ({ d: d.i, packs: null, slept: 0 }));

/**
 * The creatures of a dungeon stand in their places, the first time somebody comes in: a pack of one for each of the map's
 * spots (a patrol's: of its few). Their luck is a stream of their own (the same whoever comes in first, and when).
 * @param {import('./monsters.js').Monsters} M @param {Den} den
 */
export function openDen(M, den) {
  const W = M.sim.world, d = W.dungeons[den.d], luck = M.random;
  M.random = rng((W.seed ^ 0xd06e0 ^ Math.imul(d.i + 1, 0x9e3779b1)) >>> 0);
  let ward = 0;
  den.packs = d.spots.map((s, k) => {
    /** @type {import('./monsters.js').Pack} */
    const p = { x: s.x, z: s.z, out: 0, city: d.id, tier: beastOf(s.kind, s.sub).tier, kind: s.kind, ...(s.sub ? { sub: s.sub } : {}), size: s.n || 1, members: [], wait: 0, lv: s.lv, den: d.i, spot: k, grade: s.grade, band: true, ...(s.lead ? { lead: true } : {}),
      respawn: s.back || (s.boss ? DEN.respawn.boss : s.warden ? DEN.respawn.warden : DEN.respawn.mob) }; // (a spot may say its own: the mine's, config/mine.js)
    if (s.warden) p.ward = ward++;
    M.fill(p);
    return p;
  });
  M.random = luck;
}

/**
 * What a creature of a dungeon carries of its place (its `home`, besides where it is): how far it is led before it lets
 * her go, how near it notices her; one that stands, stands; a patrol's way, which point it walks to and which way.
 * @param {{warden?:boolean, boss?:boolean, still?:boolean, way?:number[][], loop?:boolean}} s  its spot @param {number} i  where on its way it begins
 */
export const denHome = (s, i) => ({
  leash: s.boss ? DEN.leash.boss : s.warden ? DEN.leash.warden : DEN.leash.mob, aggro: DEN.aggro,
  ...(s.still || s.warden || s.boss ? { still: true } : {}), ...(s.way ? { way: s.way, loop: !!s.loop, i, dir: 1 } : {}),
});

/**
 * Which seals are shut, by a game's own creatures (monsters.js): a seal of a dungeon nobody has come into yet is shut (its
 * wardens stand); else while one of its wardens stands. @param {import('./monsters.js').Monsters} M @returns {number}
 */
export function sealsOf(M) {
  const W = M.sim.world;
  let shut = 0;
  for (const den of M.dens) {
    const d = W.dungeons[den.d];
    for (let g = 0; g < d.gates; g++) {
      const alive = !den.packs || den.packs.some(p => p.ward !== undefined && d.gmb[g].includes(p.ward) && p.wait <= 0 && p.members.some(m => !m.dead));
      if (alive) shut |= sealBit(d.i, g);
    }
  }
  return shut;
}

/** A warden's or a final boss's own name (MID's), by where it stands: the named place of its dungeon nearest to it; or null. */
export function titleOf(W, m) {
  if (!(m.grade >= 3) || !W.dunAt) return null;
  const d = W.dunAt(m.x, m.z);
  if (!d) return W.bossName ? W.bossName(m) : null; // (a villa's boss: villas.js)
  let best = null, bd = Infinity;
  for (const s of d.chiefs) {
    const k = Math.hypot(s.x - m.x, s.z - m.z);
    if ((s.boss ? 4 : 3) === m.grade && k < bd) (bd = k), (best = s);
  }
  return best && best.name;
}

export class Dungeons {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** The seals shut now, a bit each (sealBit). */
    this.shut = -1 >>> 0;
    this.toldAt = -Infinity; // the step a refusal was last told (not every step she presses on against it)
    this.known = false; // (the seals have been worked out once: a change after that is news)
    /** The rings of the dungeons (not the real cities'), from the map; and a ring whose way is not open yet (`closed`: the island's portal to Warsaw). */
    this.rings = (sim.world.portals || []).filter(p => p.di !== undefined || p.closed || p.map);
  }

  // the ring a place is in, or null
  ringAt(x, z, y) {
    for (const p of this.rings) if (Math.abs(p.x - x) < p.r && Math.abs(p.z - z) < p.r && Math.hypot(p.x - x, p.z - z) < p.r && Math.abs(p.y - y) < 3) return p;
    return null;
  }

  /** Is seal g of dungeon i shut? */
  isShut(i, g) {
    return (this.shut & sealBit(i, g)) !== 0;
  }

  /**
   * After she has moved this step (from `was`): the seals hold her back, a ring she has stepped into takes her through.
   * @param {{x:number, y:number, z:number}} was  where she was before the step
   */
  step(was) {
    const sim = this.sim, h = sim.hero, W = sim.world, d = W.dunAt && W.dunAt(h.x, h.z);
    if (sim.monsters.dens) {
      // (alone: by her own game's creatures, a seal that opens or shuts again told while she is in its dungeon; online the
      // room's word is put here before the step, and the room tells)
      const was = this.shut;
      this.shut = sealsOf(sim.monsters);
      if (d && this.known && was !== this.shut)
        for (let g = 0; g < d.gates; g++) if ((was & sealBit(d.i, g)) !== (this.shut & sealBit(d.i, g))) sim.tell(this.isShut(d.i, g) ? 'sealBack' : 'sealOpen', sealWords(d, g));
      this.known = true;
    }
    // (in a dungeon under the level it lets in from: she was let in by nobody's door; she stays, and goes out by its way back)
    if (d && d.need && d.out && sim.levels && (h.lvl || 1) < d.need) return this.back(was, 'mapWay', { name: d.out.name, map: d.out.map, key: d.out.key });
    if (h.inCar || h.dead) return;
    if (d && d.gates) {
      // (deeper behind the seals than she was: every seal between the two must be open; she goes no further)
      const now = d.sealAt(h.x, h.z), then = d.sealAt(was.x, was.z);
      if (now > then && then >= 0) for (let g = 0; 2 * g + 1 <= now; g++) if (2 * g + 1 > then && this.isShut(d.i, g)) return this.back(was, 'sealShut', sealWords(d, g));
    }
    const p = this.rings.length ? this.ringAt(h.x, h.z, h.y) : null;
    if (!p || this.ringAt(was.x, was.z, was.y) === p) return;
    if (p.closed) return this.back(was, 'wayShut', { name: p.name }); // (a way that is not open yet: she is told so)
    // (a way to the other map: she stays, and is told where it leads: the page goes there, client/map-way.js)
    if (p.map) return this.back(was, ...this.wayOf(p));
    if (p.seal !== undefined && this.isShut(p.di, p.seal)) return this.back(was, 'sealShut', { name: W.dungeons[p.di].name });
    if (!p.inner && p.id.endsWith('_in') && sim.levels && (h.lvl || 1) < p.lv[0]) return this.back(was, 'dunLocked', { name: p.name, lv: p.lv[0] });
    this.through(p);
  }

  /** The ring to the other map she stands by on foot (within MAP_WAYS.use m), or null: F takes her through it (use). */
  wayNear() {
    const h = this.sim.hero;
    if (h.inCar || h.dead || h.air) return null;
    for (const p of this.rings) if (p.map && Math.abs(p.y - h.y) < 3 && Math.hypot(p.x - h.x, p.z - h.z) < MAP_WAYS.use) return p;
    return null;
  }

  /** F by a ring to the other map: told where it leads, as a step into it is (the page goes there). False: no ring by her. */
  use() {
    const p = this.wayNear();
    if (!p) return false;
    this.sim.tell(...this.wayOf(p));
    return true;
  }

  /** What a ring to the other map tells her: where it leads, or, from a level she has not, that it does not let her in yet. */
  wayOf(p) {
    const sim = this.sim;
    if (p.need && sim.levels && (sim.hero.lvl || 1) < p.need) return /** @type {[string, object]} */ (['dunLocked', { name: p.name, lv: p.need }]);
    return /** @type {[string, object]} */ (['mapWay', { name: p.name, map: p.map, key: p.key }]);
  }

  // she stays where she was; why is told (now and then: she may press on against it)
  back(was, kind, data) {
    const sim = this.sim, h = sim.hero;
    h.x = was.x;
    h.z = was.z;
    h.y = was.y;
    if (sim.tick - this.toldAt > TOLD / TICK) sim.tell(kind, data);
    this.toldAt = sim.tick;
  }

  // through a ring: she is at its other end, standing, looking the way it looks
  through(p) {
    const sim = this.sim, h = sim.hero, W = sim.world;
    h.x = p.to.x;
    h.z = p.to.z;
    h.y = W.surfaceAt(h.x, h.z);
    h.yaw = p.to.yaw;
    h.vx = h.vz = h.vy = 0;
    h.air = false;
    h.rush = null;
    const d = W.dungeons[p.di];
    if (p.inner) sim.tell('dunPad', { name: p.name });
    else if (p.id.endsWith('_in')) sim.tell('dunIn', { name: d.name, sub: d.sub });
    else sim.tell('dunOut', { name: d.name });
  }
}
