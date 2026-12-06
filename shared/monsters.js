// The monsters. Packs of them stand in the parks of the city the game is played in (home.js), the weak round where
// she starts and the strong far from it, and round every city of the old world: eighteen kinds in five tiers
// (config/bestiary.js). A creature at home walks about; she comes near, and it goes for her: it runs at her,
// winds up a blow she can step out of (or shoots what she can sidestep), and strikes. Led too far from home it lets
// her go, walks back and is whole again. A fallen pack is back after a while.
// Like the cars of the map, a pack far from her is not stepped at all. A creature goes straight at its foe, round a
// wall by sliding along it (no path is searched). The creatures of an invasion (raid.js) are `loose`: no pack, no home.
// Their luck is their own seeded stream, not the Sim's: with it the street's traffic, for the same inputs, is the same
// as it was without them.
// A creature has a level in its tier's band (progress.js): a pack's by how far out it stands, its health and blow grow
// with it. In a game with levels a pack of a tier her level has not opened is not there for her: it is not stepped,
// so it is not drawn, never goes for her, never stands in her way; online the room asks it of every player (herd.js).
import { rng } from './noise.js';
import { HERO, SLASH } from './config/core.js';
import { CAR_SHAPE } from './config/vehicles.js';
import { MON, SPECIES, TIER, TIERS, FIGHT, RAID, AIL, FEATS } from './config/bestiary.js';
import { floorAt, footWall, freeSpot } from './map.js';
import { turnTo } from './hero.js';
import { carCircles } from './car.js';
import { hurtHero, healHero } from './life.js';
import { stepFeat, stopFeat, firstWait } from './feats.js';
import { opens, sees, monGrow, bandLevel, killed } from './progress.js';
import { BANDS } from './config/progress.js';
import { GRADES, DEN, LEAD as GRADE_LEAD } from './config/dungeon.js';
import { densOf, openDen, denHome, inDungeon } from './dungeons.js';
import { knock, knocked } from './knock.js';
import { sameStorey } from './storeys.js';
import { beastOf, mixOf } from './subs.js';

/**
 * @typedef {Object} Mon  a creature
 * @property {number} id
 * @property {string} kind  its key in SPECIES
 * @property {string} [sub]  its sort, SUBS (it fights by beastOf: a skeleton pirate is a skeleton otherwise)
 * @property {'D'|'C'|'B'|'A'|'S'} tier
 * @property {number} lv  its level, in its tier's band (config/progress.js BANDS): its health and blow grow with it
 * @property {number} x
 * @property {number} y  the height of the ground under it
 * @property {number} z
 * @property {number} yaw
 * @property {number} k  its size, times its kind's (a leader is huge)
 * @property {number} r  its body's radius, m
 * @property {number} h  its height, m
 * @property {number} hp
 * @property {number} max
 * @property {number} dmg  of its blow
 * @property {number} range  of its blow, m
 * @property {number} speed
 * @property {{x:number, z:number} | null} home  its pack's place (a loose one has none)
 * @property {'hero' | 'pet' | null} foe  whom it is after
 * @property {boolean} back  it walks home, done with her
 * @property {number | null} stand  the way it looks, standing in the show (MON.show): it strolls nowhere and goes for nobody until it is struck; null: it is not of the show
 * @property {number} taunt  s it must go for the pet (the pet's roar)
 * @property {number} swing  s into the wind-up of its blow, -1: none
 * @property {number} cd  s until its next blow
 * @property {number} slam  s into the wind-up of a leader's blow on a circle, -1: none
 * @property {number} slamCd
 * @property {number} feat  s into the wind-up of its own trick (feats.js), -1: none
 * @property {number} featCd  s of a fight until its trick can be tried again
 * @property {{x:number, z:number} | null} featAt  where its trick is aimed: where its foe stood when it began
 * @property {{vx:number, vz:number, t:number, left:number, hit?:any[]} | null} dash  its leap or its charge under way: m/s, s into it, s left
 * @property {number} lift  m over the ground it is, in a leap, or thrown up by her blow
 * @property {string} act  a boss's own move under way (boss-moves.js; config/daily.js MOVES), '': none
 * @property {number} chain  which part of that move
 * @property {number} after  s since the move's last part ended (its wave rolls, the boss gathers itself), -1: not yet
 * @property {any[] | null} waved  whom the wave of its crash has struck (each once)
 * @property {number} turn  how many tricks and moves it has begun (a boss's take turns)
 * @property {string[]} [moves]  a daily boss's own moves, the keys of MOVES
 * @property {import('./knock.js').Knock | null} knock  her blow throws it (knock.js): it slides or flies; null: it stands
 * @property {number} down  s it still lies where it landed, thrown (knock.js)
 * @property {number} fury  s it still goes quicker, called by a howl
 * @property {number} hit  s it still shows a blow
 * @property {number} dead  s it still lies, fallen (0: it lives)
 * @property {boolean} gone  out of the game (the lists drop it)
 * @property {{x:number, z:number} | null} to  where it strolls to
 * @property {number} stroll  s until its next stroll
 * @property {number} stuck  s it has got no nearer to where it goes
 * @property {number} gain  m: the nearest it has been to where it goes
 * @property {number} detour  s it still goes round what stands in its way
 * @property {number} side  which way round: 1 or -1
 * @property {boolean} boss  a leader of an invasion
 * @property {number} guard  a leader's guard: what is left of it (RAID.guard)
 * @property {number} open  s a leader still stands stunned, its guard worn through
 * @property {number} stage  a leader's rage: how many of RAID.stages its health is under
 * @property {boolean} raid  of an invasion
 * @property {boolean} tried  taming it was tried (once a creature)
 * @property {number} ranOver  s until her car can hurt it again
 * @property {boolean} moving
 * @property {{stun:number, fear:number, blind:number, soft:number, weak:number, burn:number, seed:number, slow:number, sleep:number}} ail  s each thing a skill of her pet's, or a spell of hers, laid on it still holds (config AIL)
 * @property {number} burn  what it loses a second while it burns
 * @property {'hero' | 'pet'} burnBy  who set it on fire (the burn's bites are that one's blows)
 * @property {number} bite  s until the burn's next bite
 * @property {number} marks  the assassin's marks on it (assassin.js): 0 to ASSASSIN.mark.most; her finisher spends them
 * @property {number} markT  s the marks still hold
 * @property {true} [seen]  the bestiary has counted it as seen (book.js)
 * @property {number} [worth]  one of a crowd (a villa's): the share of a kill's experience it gives
 * @property {boolean} [dun]  one of a den (a dungeon's: the mine's, the deep dungeons'): its things drop oftener, rarer (config/dungeon.js DEN.pay)
 * @property {boolean} [dummy]  a dummy of the drill line (island-drill.js): it stands, strikes nobody, gives nothing, is seen by every level
 * @property {true} [shared]  online only: it is the room's creature, in her game as a body (herd.js Beast)
 * @property {number} grade  how strong it is for its kind and level (config/dungeon.js GRADES): 0 the open world's, 1-2 a
 *   dungeon's (2 seasoned), 3 a warden, 4 a dungeon's final boss. A dungeon's creature's `home` carries its leash, how near
 *   it notices her, whether it stands, a patrol's way (dungeons.js denHome)
 *
 * @typedef {{x:number, z:number, out:number, city:string, tier:'D'|'C'|'B'|'A'|'S', kind:string, sub?:string, size:number, members:Mon[], wait:number, stand?:number, lv?:number, den?:number, spot?:number, grade?:number, respawn?:number, ward?:number, band?:boolean, lead?:boolean, test?:boolean, far?:number, wake?:number, y?:number, keep?:object, spread?:number, hp?:number, dmg?:number, worth?:number, layer?:string, shot?:string, open?:boolean}} Pack
 *   out: m from its city's edge (in the city the game is played in: from where she starts); city: its city's id
 *   ('portals': the pack among the airfield's portals; 'start': the one by where she starts; 'show': one of a show,
 *   a pack of one that looks along `stand`); wait: s until it is back (0: it is there); lv: its creatures' level;
 *   a dungeon's (dungeons.js openDen): den, its dungeon's number; spot, its place's in the map's spots; grade, its
 *   creatures'; respawn: s it waits after it fell (else its tier's); ward: a warden's number (which seal it holds);
 *   band: its creatures notice as one (rally); lead: its first is seasoned (its first after its shooters: an elite); a villa's (villas.js villaPacks): far, wake,
 *   y, keep, spread, hp, dmg, worth; shot: the kind that shoots among them (MON.shooters), if its land has one
 * @typedef {{x:number, y:number, z:number, vx:number, vy:number, vz:number, left:number, dmg:number, kind:string}} Shot
 */

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const tierIndex = tier => TIERS.indexOf(tier);
/** How far from its middle a leader's blow on a circle reaches: the circle's width from its body's edge. */
export const slamR = m => RAID.slam.r + m.r;
/** The kinds of a tier. */
export const kindsOf = tier => Object.keys(SPECIES).filter(k => SPECIES[k].tier === tier);
/** How far from its place a creature is led before it lets its foe go (a dungeon's own: dungeons.js denHome). */
export const leashOf = m => (m.home && m.home.leash) || MON.leash;
/** How near it notices whom it goes for (a dungeon's creature: no further than DEN.aggro, so one is pulled at a time). */
export const aggroOf = m => Math.min(beastOf(m.kind, m.sub).aggro, (m.home && m.home.aggro) || Infinity);

// Each pack's level, in its tier's band: by how far out it stands among the packs of its tier round its city (the
// further out, the higher: in Warsaw the way from where she starts is the way up); one of the show, the pack by
// where she starts and the portals' stand at their tier's first level.
function levelPacks(packs) {
  const groups = new Map();
  for (const p of packs) {
    if (p.city === 'show' || p.city === 'start' || p.city === 'portals') p.lv = BANDS[p.tier][0];
    else (groups.get(p.city + p.tier) || groups.set(p.city + p.tier, []).get(p.city + p.tier)).push(p);
  }
  for (const g of groups.values()) {
    const lo = Math.min(...g.map(p => p.out)), hi = Math.max(...g.map(p => p.out));
    for (const p of g) p.lv = bandLevel(p.tier, hi > lo ? (p.out - lo) / (hi - lo) : 0);
  }
}

// A creature out of the walls. What is small (a post, a lamp, a trunk) is no wall to it: it goes through. With them
// as walls a crowd wedges itself in the gap between a lamp and a house's corner and stands there for good.
function outOfWalls(W, m) {
  W.col.resolve(m, m.r, m.y + HERO.step, true);
  W.clampEdge(m);
}

/**
 * One step of a body's walk along (dx, dz) (a unit way), `step` m: stopped by a wall of the land (it slides along it
 * if it can), pushed out of the walls (outOfWalls), its feet on the floor. Returns how far it got.
 * @param W  the map @param {{x:number, y:number, z:number, r:number, yaw:number}} m
 */
export function walk(W, m, dx, dz, step, turn) {
  const ox = m.x, oz = m.z;
  m.yaw += clamp(turnTo(m.yaw, Math.atan2(dx, dz)), -turn, turn);
  m.x += dx * step;
  m.z += dz * step;
  const wall = (x, z) => footWall(W, ox, oz, x, z, m.y, false);
  if (wall(m.x, m.z)) {
    if (!wall(m.x, oz)) m.z = oz;
    else if (!wall(ox, m.z)) m.x = ox;
    else (m.x = ox), (m.z = oz);
  }
  outOfWalls(W, m);
  if (wall(m.x, m.z)) (m.x = ox), (m.z = oz);
  m.y = floorAt(W, m.x, m.z, m.y);
  return Math.hypot(m.x - ox, m.z - oz);
}

// is a creature's way along (dx, dz) free of walls for `far` m? (What is small, or low enough to step onto, is no wall to it.)
function clearWay(W, m, dx, dz, far) {
  for (let s = 0.5; s <= far; s += 0.5) if (W.col.blocked(m.x + dx * s, m.z + dz * s, true, m.y + HERO.step)) return false;
  return true;
}

/**
 * A body goes towards a place at v m/s. Getting no nearer to it for a moment (a wall in its way, a crowd wedged in a
 * gap), it goes round: aside of its way, one way round, sliding along the wall, until the way to the place is clear
 * for a few metres; that way round not doing in `detour` s, the other way.
 * @param W  the map @param {{x:number, y:number, z:number, r:number, yaw:number, stuck:number, gain:number, detour:number, side:number, moving:boolean}} m
 */
export function goTo(W, m, tx, tz, v, dt) {
  let dx = tx - m.x, dz = tz - m.z;
  const d = Math.hypot(dx, dz) || 1e-6, step = Math.min(d, v * dt), look = Math.min(d, MON.look);
  dx /= d;
  dz /= d;
  if (m.detour > 0) {
    m.gain = Infinity;
    if ((m.detour -= dt) <= 0) m.side = -m.side;
    else if (clearWay(W, m, dx, dz, look)) m.detour = 0;
    else {
      const c = Math.cos(MON.round * m.side), s = Math.sin(MON.round * m.side);
      [dx, dz] = [dx * c - dz * s, dx * s + dz * c];
    }
  } else if (d < m.gain - 0.1) (m.gain = d), (m.stuck = 0);
  else if ((m.stuck += dt) > MON.stuck) (m.detour = MON.detour), (m.stuck = 0);
  walk(W, m, dx, dz, step, MON.turn * dt);
  m.moving = true;
}

export class Monsters {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    this.random = rng(sim.world.seed ^ 0x51ed5);
    this.nextId = 1;
    /** The packs round the cities. @type {Pack[]} */
    this.packs = this.place();
    /** The creatures of the dungeons, each dungeon's apart: stood when somebody first comes in, stepped while somebody is in (dungeons.js). @type {import('./dungeons.js').Den[]} */
    this.dens = densOf(this.sim.world);
    /** The dens stepped this step (awake). @type {import('./dungeons.js').Den[]} */
    this.densUp = [];
    /** The creatures of no pack (an invasion's). @type {Mon[]} */
    this.loose = [];
    /** The creatures that live in this step: of the packs near her, and the loose ones. @type {Mon[]} */
    this.near = [];
    /** What flies: the shots of the creatures. @type {Shot[]} */
    this.shots = [];
    /**
     * The blows that have landed on creatures of late (the last MON.hits), for the page to show: its number, the step,
     * where (the creature's side towards the striker, at its chest), what it took, by whom, whether it was a critical one, whether it felled.
     * @type {{n:number, tick:number, x:number, y:number, z:number, dmg:number, crit:boolean, by:'hero'|'pet', kind:string, fell:boolean, boss:boolean, tier:string}[]}
     */
    this.hits = [];
    this.struck = 0; // how many blows have landed in all
    /** The packs that live this step and notice as one (rally). @type {Pack[]} */
    this.banded = [];
  }

  // a number between two
  between(r) {
    return r[0] + this.random() * (r[1] - r[0]);
  }

  // Where the packs stand: round every city, on open land `ring` m out of its edge, apart from each other. The
  // strong stand furthest out: by the share of each tier, counted from the far end (every tier has a pack).
  place() {
    const W = this.sim.world, packs = [], turn = {}; // turn: how many packs of a tier there are (its kinds are taken in turn: every kind is somewhere)
    if (W.packs) return this.own(W.packs); // (a map that says where its packs stand: the island, island-packs.js)
    const open = (x, z) =>
      Math.abs(x) < W.edge - 60 && Math.abs(z) < W.edge - 60 && !W.cityAt(x, z) && !['city', 'village', 'arena'].includes(W.zoneAt(x, z)) && !W.seaAt(x, z) &&
      W.groundAt(x, z) > W.sea - 0.2 && W.slopeAt(x, z).s < 0.3 && !W.col.blocked(x, z) && !W.safeSpots.some(s => Math.hypot(s.x - x, s.z - z) < s.r) &&
      !W.portals.some(p => p.di !== undefined && Math.hypot(p.x - x, p.z - z) < MON.apart); // (none among the dungeons' portals by МИД)
    for (const c of W.cities) {
      const want = Math.max(MON.least, Math.round((4 * (c.Rx + c.Rz)) / MON.per)), sites = [];
      for (let tries = want * 12; tries > 0 && sites.length < want; tries--) {
        const a = this.random() * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
        const out = this.between(MON.ring), d = Math.min(c.Rx / Math.abs(cs || 1e-9), c.Rz / Math.abs(sn || 1e-9)) + out;
        const x = c.x + cs * d, z = c.z + sn * d;
        if (open(x, z) && sites.concat(packs).every(p => Math.hypot(p.x - x, p.z - z) > MON.apart)) sites.push({ x, z, out });
      }
      sites.sort((p, q) => q.out - p.out);
      let i = 0;
      for (const tier of [...TIERS].reverse()) {
        const n = tier === 'D' ? sites.length - i : Math.max(1, Math.round(sites.length * TIER[tier].share));
        for (const s of sites.slice(i, i + n)) {
          const kinds = kindsOf(tier), kind = kinds[(turn[tier] = (turn[tier] || 0) + 1) % kinds.length];
          /** @type {Pack} */
          const p = { ...s, city: c.id, tier, kind, size: Math.round(this.between(TIER[tier].pack)), members: [], wait: 0 };
          this.fill(p);
          packs.push(p);
        }
        i += n;
      }
    }
    // one pack more among the airfield's portals, near where she comes into the world: a fight from the first minute
    const A = W.decor.airfield, by = W.portals.filter(p => Math.hypot(p.x - A.safe.x, p.z - A.safe.z) < A.safe.r);
    if (by.length) {
      const x = by.reduce((a, p) => a + p.x, 0) / by.length, z = by.reduce((a, p) => a + p.z, 0) / by.length, { kind, size } = MON.portals;
      /** @type {Pack} */
      const p = { x, z, out: 0, city: 'portals', tier: SPECIES[kind].tier, kind, size, members: [], wait: 0 };
      this.fill(p);
      packs.push(p);
    }
    // the show: one of every kind in a row along the runway's far edge (the hangar and the pad are on the near one),
    // looking at the runway. Each is a pack of its own: one struck fights alone, one fallen comes back alone
    const kinds = Object.keys(SPECIES), z = A.z - A.w / 2 - MON.show.off;
    kinds.forEach((kind, i) => {
      /** @type {Pack} */
      const p = { x: A.x + (i - (kinds.length - 1) / 2) * MON.show.gap, z, out: 0, city: 'show', tier: SPECIES[kind].tier, kind, size: 1, members: [], wait: 0, stand: 0 };
      this.fill(p);
      packs.push(p);
    });
    // the city the game is played in (home.js): its packs, the pack by where she starts, the show there. Their luck
    // is a stream of their own: the old world's packs, and every creature after them, get the numbers they got before
    const luck = this.random;
    this.random = rng(W.seed ^ 0x3c17e);
    for (const s of W.home.packs) {
      /** @type {Pack} */
      const p = { ...s, members: [], wait: 0 };
      this.fill(p);
      packs.push(p);
    }
    this.random = luck;
    // (the levels last: the packs were filled as they were placed, and their luck must stay what it was)
    levelPacks(packs);
    for (const p of packs) for (const m of p.members) this.level(m, p.lv);
    return packs;
  }

  // The packs of a map that lays them itself (the island: W.packs, each with its kind, tier and level): stood at
  // their places. Their luck (how many, where round the place) is a stream of their own, as the home city's is.
  own(list) {
    const luck = this.random;
    this.random = rng(this.sim.world.seed ^ 0x15_1e);
    const packs = list.map(s => {
      /** @type {Pack} */
      const p = { ...s, size: s.size || Math.round(this.between(TIER[s.tier].pack)), members: [], wait: 0 }; // (a map's pack may say its size: the island's young ones)
      this.fill(p);
      return p;
    });
    this.random = luck;
    return packs;
  }

  // a pack stands at its place, whole
  fill(p) {
    p.members = [];
    if (p.den !== undefined) {
      // (a dungeon's: where its spot is, a patrol each a point further along its way)
      const s = this.sim.world.dungeons[p.den].spots[p.spot];
      for (let k = 0; k < p.size; k++) {
        // (a pack that stands: round its spot, DEN.spread m from it, each its own place; its leader, if it has one, is seasoned)
        const i = s.way ? Math.min(k, s.way.length - 1) : 0, a = (k / p.size) * Math.PI * 2, off = s.way || p.size < 2 ? 0 : DEN.spread;
        const x = (s.way ? s.way[i][0] : p.x) + Math.cos(a) * off, z = (s.way ? s.way[i][1] : p.z) + Math.sin(a) * off;
        // (a spot may say its own health and blow ×, the share of a kill's experience it gives, and that it is a leader: the mine's
        // boss, config/mine.js; and its kind's sort: a deep dungeon's, config/deep.js)
        p.members.push(this.make(p.kind, x, z, { sub: s.sub, home: { x, z }, lv: p.lv, grade: p.lead && k === 0 ? GRADE_LEAD : p.grade, den: denHome(s, i), hp: s.hp, dmg: s.dmg, boss: s.leader, worth: s.worth, dun: true }));
      }
      return;
    }
    if (p.stand !== undefined) return void p.members.push(this.make(p.kind, p.x, p.z, { home: p, stand: p.stand, lv: p.lv, k: p.k, hp: p.hp, dummy: p.dummy })); // (of the show, or a dummy of the drill line: where its place is, looking its way)
    // (a pack of a land that has a kind that shoots: its first one or two are of that kind, MON.shooters; island-packs.js says which)
    const shots = p.shot && p.size >= MON.shooters.from ? MON.shooters.n[p.size >= MON.shooters.more ? 1 : 0] : 0;
    // (its sort: a pack of one sort is all of it; in a land where a sort mixes in, the last of a big pack are of it, SUBS mix)
    const mix = p.sub ? null : mixOf(p.kind, p.city, p.size), subOf = i => (i < shots ? undefined : p.sub || (mix && i >= p.size - mix.n ? mix.sub : undefined));
    for (let i = 0; i < p.size; i++) {
      const a = this.random() * Math.PI * 2, d = this.random() * (p.spread || MON.spread);
      // (a pack of a house with storeys says the floor it stands on, how strong, how its creatures keep their place: villas.js)
      p.members.push(this.make(i < shots ? p.shot : p.kind, p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, { sub: subOf(i), home: p, lv: p.lv, grade: p.lead && i === shots ? GRADE_LEAD : p.grade, y: p.y, den: p.keep, hp: p.hp, dmg: p.dmg, worth: p.worth, open: p.open, ...(p.test ? { tier: p.tier } : {}) })); // (of the test field: it counts as its pack's tier, island-test-packs.js)
    }
  }

  /**
   * A new creature at a place (or the free place nearest to it).
   * @param {string} kind
   * @param {{sub?:string, home?:{x:number, z:number}, raid?:boolean, boss?:boolean, moves?:string[], k?:number, hp?:number, dmg?:number, stand?:number, lv?:number, grade?:number, den?:object, y?:number, worth?:number, dummy?:boolean, dun?:boolean, open?:boolean, tier?:'D'|'C'|'B'|'A'|'S'}} [o]  open: its home is stood without a look for walls (a layer of thousands: config/island.js ISLE.packs); tier: the tier it counts as (the test field's: island-test-packs.js; else its kind's); k: its size ×; hp, dmg: its health and blow ×; stand: of the show, looking this way; lv: its level (none: its tier's first); grade: how strong (GRADES); den: what a dungeon's creature carries of its place (dungeons.js denHome)
   * @returns {Mon}
   */
  make(kind, x, z, o = {}) {
    const grade = o.grade || 0, Q = GRADES[grade], W = this.sim.world, S = beastOf(kind, o.sub), k = (o.k || 1) * Q.k * (S.size || 1), r = S.r * k, id = this.nextId++, tier = o.tier || S.tier, lv = o.lv || BANDS[tier][0], G = monGrow(tier, lv);
    const y0 = o.y === undefined ? W.surfaceAt(x, z) : o.y; // (about where its feet are: the ground, or a floor it is said to stand on)
    // (a pack whose home is known to be open ground, `open`: where it is put, on the land; no wall is looked for,
    // which on the island's thousands of packs would grow every square of the forest as the game is made)
    const at = o.open ? { x, z } : freeSpot(W, x, z, r, y0, MON.room) || { x, z }, max = Math.round(S.hp * (o.hp || 1) * G.hp * Q.hp);
    // (one of the show takes nothing from the creatures' luck: with the show the others get the numbers they got without it)
    const show = o.stand !== undefined;
    return {
      id, kind, tier, lv, x: at.x, z: at.z, y: o.open ? y0 : floorAt(W, at.x, at.z, o.y === undefined ? W.surfaceAt(at.x, at.z) : o.y), yaw: show ? o.stand : this.random() * Math.PI * 2,
      k, r, h: S.h * k, hp: max, max, dmg: S.dmg * (o.dmg || 1) * G.dmg * Q.dmg, range: S.shot ? S.range : S.range * k, speed: S.speed, grade,
      home: o.home ? { x: o.home.x, z: o.home.z, ...(o.y === undefined ? {} : { y: o.y }), ...o.den } : null, foe: null, back: false, stand: show ? o.stand : null, taunt: 0, swing: -1, cd: 0,
      slam: -1, slamCd: RAID.slam.cd / 2, feat: -1, featCd: firstWait(S.feat, id), featAt: null, dash: null, lift: 0, act: '', chain: 0, after: -1, waved: null, turn: 0, knock: null, down: 0, fury: 0, hit: 0, dead: 0, gone: false, to: null, stroll: show ? 0 : this.between(MON.wander.every), stuck: 0, gain: Infinity, detour: 0,
      side: show || this.random() < 0.5 ? 1 : -1, boss: !!o.boss, guard: o.boss ? RAID.guard.max : 0, open: 0, stage: 0, raid: !!o.raid, tried: false, ranOver: 0, moving: false,
      ail: { stun: 0, fear: 0, blind: 0, soft: 0, weak: 0, burn: 0, seed: 0, slow: 0, sleep: 0 }, burn: 0, burnBy: 'pet', bite: 0, marks: 0, markT: 0,
      ...(o.worth === undefined ? {} : { worth: o.worth }), // (one of a crowd: the share of a kill's experience it gives, progress.js killXp)
      ...(o.dun ? { dun: true } : {}), // (one of a den: a dungeon's things drop oftener, rarer, config/dungeon.js DEN.pay)
      ...(o.sub ? { sub: o.sub } : {}),
      ...(o.moves ? { moves: o.moves } : {}), // (a daily boss's own moves: boss-moves.js)
      ...(o.dummy ? { dummy: true } : {}), // (of the drill line, island-drill.js: it stands, strikes nobody, gives nothing, is seen by every level)
    };
  }

  /**
   * A skill of her pet's, or a spell of hers, lays a thing on a creature for `secs` s (config AIL; 'taunt': it must
   * go for the pet). What is there already is not made shorter. A leader is never stunned, afraid nor asleep.
   * Returns whether it took.
   * @param {Mon} m @param {'stun'|'fear'|'blind'|'soft'|'weak'|'burn'|'seed'|'slow'|'sleep'|'taunt'} kind
   * @param {number} [dps]  of a burn: health a second @param {'hero' | 'pet'} [by]  of a burn: whose fire it is
   */
  afflict(m, kind, secs, dps = 0, by = 'pet') {
    if (m.dead || m.gone) return false;
    if (kind === 'taunt') return (m.taunt = Math.max(m.taunt, secs)), (m.foe = 'pet'), (m.back = false), true;
    if (m.boss && (kind === 'stun' || kind === 'fear' || kind === 'sleep')) return false;
    m.ail[kind] = Math.max(m.ail[kind], secs * (m.boss ? AIL.boss : 1));
    if (kind === 'burn') (m.burn = Math.max(m.burn, dps)), (m.burnBy = by);
    if (kind === 'stun' || kind === 'fear' || kind === 'sleep') (m.swing = m.slam = -1), stopFeat(m);
    return true;
  }

  /** A creature of a pack made before its pack's level was known is of that level, whole. @param {Mon} m @param {number} lv */
  level(m, lv) {
    const S = beastOf(m.kind, m.sub), G = monGrow(m.tier, lv), Q = GRADES[m.grade || 0];
    Object.assign(m, { lv, max: Math.round(S.hp * G.hp * Q.hp), dmg: S.dmg * G.dmg * Q.dmg });
    m.hp = m.max;
  }

  /** A loose creature (an invasion's) comes into the game. @returns {Mon} */
  add(kind, x, z, o) {
    const m = this.make(kind, x, z, o);
    this.loose.push(m);
    return m;
  }

  /** One step: the packs near her live, the shots fly, the fallen are gone and a pack whose time has come is back. */
  step(dt) {
    const near = this.near, dens = this.awake(dt);
    near.length = 0;
    for (const p of this.packs) this.live(p, dt, near);
    for (const den of dens) for (const p of den.packs) this.live(p, dt, near);
    for (const m of this.loose) near.push(m);
    for (const m of near) this.stepOne(m, dt);
    this.rally();
    this.apart();
    this.runOver();
    this.stepShots(dt);
    if (near.some(m => m.gone)) {
      this.loose = this.loose.filter(m => !m.gone);
      for (const p of this.packs) this.sweep(p);
      for (const den of dens) for (const p of den.packs) this.sweep(p);
      this.near = near.filter(m => !m.gone);
    }
  }

  // A pack that notices as one (`band`: a villa's, a dungeon's): one of it is after somebody, and the others that are
  // after nobody go for that one too (a blow already calls the whole pack: damage)
  rally() {
    for (const p of this.banded) {
      let foe = null;
      for (const m of p.members) if (m.foe && !m.dead) foe = m.foe;
      if (foe) for (const m of p.members) if (!m.foe && !m.back && !m.dead && m.stand === null && m.taunt <= 0) m.foe = foe;
    }
    this.banded.length = 0;
  }

  // a pack's step: back if its time has come; near her, its creatures live this step
  live(p, dt, near) {
    if (p.wait > 0) {
      // (back only out of her sight: nothing appears before her eyes; but one of the show, which she stands before to look at)
      if ((p.wait -= dt) <= 0) p.city === 'show' || p.dummy || !this.watched(p) ? this.fill(p) : (p.wait = dt);
      return;
    }
    if (!this.wakes(p)) return;
    for (const m of p.members) near.push(m);
    if (p.band) this.banded.push(p);
  }

  // the gone are out of their pack; a pack all gone waits to be back
  sweep(p) {
    if (p.wait > 0 || !p.members.some(m => m.gone)) return;
    p.members = p.members.filter(m => !m.gone);
    if (!p.members.length) p.wait = p.respawn || TIER[p.tier].respawn;
  }

  // The dungeons somebody is in, this step: stood the first time, their sleep made up (their fallen wait as if they had been
  // stepped all along). The others are not looked at: only the time they sleep is counted.
  awake(dt) {
    const out = this.densUp;
    out.length = 0;
    for (const den of this.dens) {
      if (!this.inDen(den)) {
        den.slept += dt;
        continue;
      }
      if (!den.packs) openDen(this, den);
      else if (den.slept) for (const p of den.packs) if (p.wait > 0) p.wait = Math.max(dt, p.wait - den.slept);
      den.slept = 0;
      out.push(den);
    }
    return out;
  }

  /** Is she in a dungeon (online: any player; herd.js)? @param {import('./dungeons.js').Den} den */
  inDen(den) {
    return inDungeon(this.sim.world.dungeons[den.d], this.sim.hero);
  }

  /** The pack a creature is of, or null (a loose one). @param {Mon} m @returns {Pack | null} */
  packOf(m) {
    if (!m.grade) return this.packs.find(p => p.members.includes(m)) || null;
    for (const den of this.dens) if (den.packs) for (const p of den.packs) if (p.members.includes(m)) return p;
    return this.packs.find(p => p.grade && p.members.includes(m)) || null; // (a villa's: of the map's packs, and strong)
  }

  // Does a pack live this step (she is near, and her level has opened its tier), and is its place in her sight (a
  // fallen pack is not back before her eyes)? Online the room's creatures ask it of every player (herd.js).
  wakes(p) {
    const h = this.sim.hero;
    const far = p.wake || MON.wake; // (a pack inside a house lives only while somebody is by the house)
    return Math.abs(p.x - h.x) <= far && Math.abs(p.z - h.z) <= far && (p.dummy || sees(this.sim, p.tier));
  }

  watched(p) {
    return flat(p, this.sim.hero) <= (p.far || MON.far);
  }

  /**
   * Whom a creature's shot or trick can strike: her and her pet, standing (online: the players, herd.js). `who` is
   * what `strike` takes, `tall` the body's height, `lvl` (online) her level: a creature of a tier it has not opened
   * does not reach her.
   * @returns {{who:any, b:any, tall:number, lvl?:number}[]}
   */
  bodies() {
    const h = this.sim.hero, p = this.sim.pet.it, out = [];
    if (!h.dead) out.push({ who: 'hero', b: h, tall: HERO.h });
    if (p && !p.down && !p.riding) out.push({ who: 'pet', b: p, tall: p.h });
    return out;
  }

  // The body a creature is after, or null. In a fight it keeps its foe while that one can be fought and it is not
  // led too far from home; calm, it goes for her (or her pet) when one comes near.
  foeOf(m) {
    const sim = this.sim, h = sim.hero, p = sim.pet.it;
    const her = !h.dead && h.safe <= 0 ? h : null, pet = p && !p.down && !p.riding ? p : null;
    const seen = h.unseen > 0 ? null : her; // (unseen, the assassin is noticed by nobody; one that is after her already keeps her)
    const body = who => (who === 'hero' ? her : who === 'pet' ? pet : null);
    if (m.taunt > 0 && pet) return (m.foe = 'pet'), pet;
    if (m.foe) {
      const held = m.raid || flat(m, m.home) < leashOf(m);
      if (held && body(m.foe)) return body(m.foe);
      // (its foe is gone or fallen: the other one, if that one is by)
      const other = m.foe === 'hero' ? 'pet' : 'hero';
      const next = other === 'hero' ? seen : pet;
      if (held && next && flat(m, next) < aggroOf(m)) return (m.foe = other), next;
      m.foe = null;
      m.back = !m.raid;
      return null;
    }
    if (m.back || m.stand !== null) return null; // (one of the show goes for nobody: only a blow gives it a foe, damage())
    const aggro = m.raid ? RAID.aggro : aggroOf(m), sees = b => b && flat(m, b) < aggro && Math.abs(b.y - m.y) < MON.level * 2 && sameStorey(this.sim.world, m, b);
    if (sees(seen)) return (m.foe = 'hero'), seen;
    if (sees(pet)) return (m.foe = 'pet'), pet;
    return null;
  }

  /** @param {Mon} m */
  stepOne(m, dt) {
    const S = beastOf(m.kind, m.sub), W = this.sim.world;
    m.hit = Math.max(0, m.hit - dt);
    m.cd = Math.max(0, m.cd - dt);
    m.slamCd = Math.max(0, m.slamCd - dt);
    m.taunt = Math.max(0, m.taunt - dt);
    m.ranOver = Math.max(0, m.ranOver - dt);
    m.fury = Math.max(0, m.fury - dt);
    m.moving = false;
    const thrown = knocked(W, m, dt); // (her blow has thrown it: it slides or flies, then lies a moment: knock.js)
    if (m.dead) {
      if ((m.dead -= dt) <= 0) m.gone = true;
      return;
    }
    // what a pet's skill laid on it: the time runs out; burning, it loses health in bites
    for (const k in m.ail) m.ail[k] = Math.max(0, m.ail[k] - dt);
    if (m.ail.burn > 0 && (m.bite -= dt) <= 0) {
      m.bite = AIL.tick;
      this.damage(m, m.burn * AIL.tick, m.burnBy, false, 'burn');
      if (m.dead) return;
    }
    if (thrown) return;
    if (m.dummy) return void (m.swing = m.slam = -1); // (a dummy stands where it is: no blow, no trick, no running from fear)
    // (a leader whose guard is worn through stands stunned)
    if (m.open > 0) return void (m.open = Math.max(0, m.open - dt));
    if (m.ail.stun > 0 || m.ail.sleep > 0) return void ((m.swing = m.slam = -1), stopFeat(m));
    if (m.ail.fear > 0) {
      // afraid, it runs from her pet (from her, if the pet is gone)
      const from = this.sim.pet.it || this.sim.hero, ax = m.x - from.x, az = m.z - from.z, ad = Math.hypot(ax, az) || 1;
      return void goTo(W, m, m.x + (ax / ad) * 6, m.z + (az / ad) * 6, m.speed * AIL.flee, dt);
    }
    const foe = this.foeOf(m);
    if (!foe) {
      m.swing = m.slam = -1;
      stopFeat(m);
      return this.idle(m, W, dt);
    }
    const dx = foe.x - m.x, dz = foe.z - m.z, d = Math.hypot(dx, dz) || 1e-6;
    const level = Math.abs(foe.y - m.y) < MON.level * m.k && sameStorey(W, m, foe), reach = m.range + (S.shot ? 0 : foe.r);
    const face = () => (m.yaw += clamp(turnTo(m.yaw, Math.atan2(dx, dz)), -MON.turn * dt, MON.turn * dt));
    if (stepFeat(this, m, foe, dt)) return; // (its own trick, wound up or under way: feats.js)
    // a leader's blow on a circle: seen coming, it falls on everybody within it
    if (m.slam >= 0) {
      if ((m.slam += dt) < RAID.slam.wind) return;
      m.slam = -1;
      m.slamCd = RAID.slam.cd * RAID.rage ** m.stage;
      for (const who of /** @type {const} */ (['hero', 'pet'])) {
        const b = who === 'hero' ? this.sim.hero : this.sim.pet.it;
        if (b && flat(m, b) < slamR(m) + b.r && Math.abs(b.y - m.y) < MON.level * m.k) this.strike(who, m.dmg * RAID.slam.dmg);
      }
      return;
    }
    // its blow: wound up where it stands, it lands if the foe is still within its reach (a shot flies where she was)
    // (after somebody it is no slower than she runs: MON.chase; one that cannot walk at all stands)
    const fast = (m.speed > 0 ? Math.max(m.speed, HERO.run * MON.chase) : 0) * (m.ail.slow > 0 ? AIL.slow : 1) * (m.fury > 0 ? FEATS.howl.fast : 1);
    if (m.swing >= 0) {
      face();
      if (!S.shot && d > reach) goTo(W, m, foe.x, foe.z, fast, dt); // (its foe runs from the blow: it is wound up on the run)
      if ((m.swing += dt) < S.wind) return;
      m.swing = -1;
      m.cd = S.bat * RAID.rage ** m.stage;
      if (m.ail.blind > 0) return; // (blinded, it strikes the air)
      const dmg = m.dmg * (m.ail.weak > 0 ? AIL.weak : 1);
      if (S.shot) this.shoot(m, foe, dmg);
      else if (d <= reach + MON.reach && level) this.strike(m.foe, dmg);
      return;
    }
    if (m.boss && m.slamCd <= 0 && level && (d < slamR(m) * 0.8 || (!S.shot && d <= reach))) return void (m.slam = 0); // (she is well inside the circle, or within its plain blow)
    const clear = !S.shot || W.col.ray(m.x, m.z, dx / d, dz / d, d, true, m.y + m.h * 0.6) >= d;
    if (d <= reach && level && clear) {
      face();
      if (m.cd <= 0) m.swing = 0;
      return;
    }
    const to = W.wayTo ? W.wayTo(m, foe) : foe; // (a foe on another storey of a house: by the stairs, villas.js)
    goTo(W, m, to.x, to.z, fast, dt);
  }

  // at home: back to its place and whole again if it was led away; else a stroll round it now and then
  idle(m, W, dt) {
    if (!m.home) return;
    if (m.back) {
      const to = W.wayTo && m.home.y !== undefined ? W.wayTo(m, m.home) : m.home; // (its place on another storey: by the stairs)
      if (flat(m, m.home) > 1.5 || to !== m.home) return goTo(W, m, to.x, to.z, m.speed, dt);
      m.back = false;
      m.hp = m.max;
      return;
    }
    if (m.stand !== null) return void (m.yaw += clamp(turnTo(m.yaw, m.stand), -MON.turn * dt, MON.turn * dt)); // (of the show: it stands, looking its way)
    const H = m.home;
    if (H.way) {
      // a dungeon's patrol walks its way, round or there and back; its place goes with it (where it is led from, and back to)
      const [tx, tz] = H.way[H.i];
      if (Math.hypot(m.x - tx, m.z - tz) < 0.8 || m.detour > 0) {
        m.detour = 0;
        if (H.loop) H.i = (H.i + 1) % H.way.length;
        else {
          if (H.i + H.dir < 0 || H.i + H.dir >= H.way.length) H.dir = -H.dir;
          H.i += H.dir;
        }
      } else goTo(W, m, tx, tz, m.speed * DEN.patrol, dt);
      H.x = m.x;
      H.z = m.z;
      return;
    }
    if (H.still) return; // (one of a dungeon that stands: it keeps its place)
    if (m.to) {
      if (flat(m, m.to) < 0.4 || m.detour > 0) (m.to = null), (m.detour = 0); // (there, or a wall in its way: the stroll is over)
      else goTo(W, m, m.to.x, m.to.z, m.speed * MON.wander.speed, dt);
    } else if ((m.stroll -= dt) <= 0) {
      const a = this.random() * Math.PI * 2, d = this.random() * (m.home.roam || MON.wander.r);
      m.to = { x: m.home.x + Math.cos(a) * d, z: m.home.z + Math.sin(a) * d };
      m.stroll = this.between(MON.wander.every);
      m.stuck = 0;
      m.gain = Infinity;
    }
  }

  /** A blow of a creature to her or to her pet. @param {'hero' | 'pet'} who */
  strike(who, dmg) {
    if (who === 'hero') hurtHero(this.sim, dmg);
    else this.sim.pet.hurt(dmg);
  }

  // what a creature shoots: from its chest to where its foe's chest is now, straight, as far as a wall
  shoot(m, foe, dmg) {
    const S = beastOf(m.kind, m.sub), W = this.sim.world, y0 = m.y + m.h * 0.6;
    const dx = foe.x - m.x, dy = foe.y + HERO.h / 2 - y0, dz = foe.z - m.z, flatD = Math.hypot(dx, dz) || 1e-6, d = Math.hypot(flatD, dy);
    const far = Math.min(m.range * MON.shot.far, W.col.ray(m.x, m.z, dx / flatD, dz / flatD, m.range * MON.shot.far, true, y0));
    this.shots.push({ x: m.x, y: y0, z: m.z, vx: (dx / d) * S.shot, vy: (dy / d) * S.shot, vz: (dz / d) * S.shot, left: far / ((flatD / d) * S.shot), dmg, kind: m.kind });
  }

  // the shots fly; one that meets her or her pet hurts it and is gone
  stepShots(dt) {
    const bodies = this.bodies().filter(({ b }) => !(b.safe > 0) && !(b.dodge > 0)); // (safe, or in a dash, she is flown through; a pet has neither)
    this.shots = this.shots.filter(s => {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      for (const { who, b, tall, lvl } of bodies) {
        if (lvl !== undefined && !opens(lvl, SPECIES[s.kind].tier)) continue; // (online: a player under its tier's level is not there for it)
        if (Math.hypot(b.x - s.x, b.z - s.z) > b.r + MON.shot.r || s.y < b.y - 0.3 || s.y > b.y + tall + 0.3) continue;
        this.strike(who, s.dmg);
        return false;
      }
      return (s.left -= dt) > 0;
    });
  }

  // no two creatures stand in one place: those that overlap move apart
  apart() {
    const L = this.near, W = this.sim.world;
    for (let i = 0; i < L.length; i++)
      for (let j = i + 1; j < L.length; j++) {
        const a = L[i], b = L[j], reach = (a.r + b.r) * 0.8;
        if (a.dead || b.dead || Math.abs(a.x - b.x) > reach || Math.abs(a.z - b.z) > reach) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
        if (d >= reach || d < 1e-6) continue;
        const push = (reach - d) / 2 / d;
        a.x -= dx * push;
        a.z -= dz * push;
        b.x += dx * push;
        b.z += dz * push;
        outOfWalls(W, a); // (never into a wall)
        outOfWalls(W, b);
      }
  }

  // her car, going, hurts what is in its way (the harder the faster)
  runOver() {
    const sim = this.sim, c = sim.car, v = Math.hypot(c.vx, c.vz);
    if (!sim.hero.inCar || v < FIGHT.runOver.from) return;
    const circles = carCircles(c);
    for (const m of this.near) {
      if (m.dead || m.ranOver > 0 || m.y > c.y + CAR_SHAPE.roof || m.y + m.h < c.y) continue;
      if (!circles.some(k => Math.hypot(k.x - m.x, k.z - m.z) < k.r + m.r)) continue;
      m.ranOver = FIGHT.runOver.every;
      this.damage(m, v * FIGHT.runOver.dmg, 'hero', false, 'car');
    }
  }

  /**
   * Her blade has landed: every creature within its reach and its arc, on her level (one thrown up: where it flies; in
   * a jump, what is level with her), takes the blow (and she heals by her blade's thirst). The third cut of a chain is
   * a heavy one: it throws the struck up (knock.js) and keeps them from striking a while.
   */
  cut() {
    const sim = this.sim, h = sim.hero, c = h.combo;
    for (const m of this.near) {
      if (m.dead) continue;
      const dx = m.x - h.x, dz = m.z - h.z, d = Math.hypot(dx, dz) || 1e-6;
      if (d > SLASH.range * SLASH.reach[c] + m.r || Math.abs(turnTo(h.yaw, Math.atan2(dx, dz))) > SLASH.arc || Math.abs(m.y + (m.lift || 0) - h.y) > MON.level * m.k) continue;
      const blow = sim.loot.blow();
      healHero(sim, this.damage(m, blow.dmg * SLASH.dmgK[c], 'hero', blow.crit, c === 2 ? 'heavy' : 'slash') * sim.loot.bonus.ls);
      // (the heavy cut has thrown it, if it is not too heavy: damage, knock.js)
      if (SLASH.stun[c] && !m.boss && !m.dead) (m.swing = -1), (m.cd = Math.max(m.cd, SLASH.stun[c]));
    }
  }

  /**
   * A blow to a creature, by her or by her pet. It goes for whoever struck it, and its pack with it. Her blow throws
   * it (knock.js; her pet's does not). The blow is noted for the page to show (`hits`). Returns what it took.
   * @param {Mon} m @param {'hero' | 'pet'} by @param {boolean} [crit]  a critical blow of her blade
   * @param {'slash' | 'heavy' | 'lunge' | 'storm' | 'phantom' | 'car' | 'burn' | 'arrow' | 'aimed' | 'rain' | 'pierce' | 'trap' | 'stab' | 'finisher' | 'doom' | 'bolt' | 'shade' | 'curse' | 'leech' | 'rune' | 'reap' | 'plunge' | 'surge' | 'push'} [kind]  what kind of blow of hers ('burn': a bite of a burn; then the archer's five; then the assassin's three; the healer's; then five of the warlock's, 'curse' a bite of a curse; the plunge; the last two: Лерони's)
   */
  damage(m, dmg, by, crit = false, kind = 'slash') {
    if (m.dead) return 0;
    if (kind !== 'burn' && kind !== 'curse') m.ail.sleep = 0; // (any blow wakes a sleeper; a bite of what burns or curses by the second is no blow)
    if (m.ail.soft > 0) dmg *= AIL.soft;
    if (by === 'hero') this.sim.hero.safe = 0; // (her own blow ends the peace she rose with)
    // a leader's guard: while it holds a blow takes less and wears it; worn through, the leader stands open a while
    if (m.boss) {
      const G = RAID.guard;
      if (m.open > 0) dmg *= G.openK;
      else {
        dmg *= G.shut;
        // (a burn's bite wears no guard; nor does a curse's: its wear is 0)
        if ((m.guard -= kind === 'burn' ? 0 : G.wear[by === 'pet' ? 'pet' : kind]) <= 0) (m.guard = G.max), (m.open = G.open), (m.swing = m.slam = -1), stopFeat(m), this.sim.tell('raidOpen'); // (its trick or its move is lost with its guard: it does not hang in a leap, stunned)
      }
    }
    const took = Math.min(m.hp, dmg);
    m.hp -= took;
    m.hit = MON.flash;
    const pack = m.dummy ? null : this.packOf(m);
    for (const o of pack ? pack.members : m.dummy ? [] : [m])
      if (o === m || !o.foe) {
        // (a pet that hides behind her: what it strikes goes for her all the same)
        if (o.taunt <= 0) o.foe = by === 'pet' && this.sim.pet.hidden() ? 'hero' : by;
        o.back = false;
      }
    // (where it landed: the creature's side that faces whoever struck it, at the height of its chest)
    const from = (by === 'pet' && this.sim.pet.it) || this.sim.hero, k = Math.min(1, m.r / (Math.hypot(m.x - from.x, m.z - from.z) || 1));
    this.hits.push({ n: ++this.struck, tick: this.sim.tick, x: m.x + (from.x - m.x) * k, y: m.y + (m.lift || 0) + m.h * 0.6, z: m.z + (from.z - m.z) * k, dmg: took, crit, by, kind: by === 'pet' ? 'pet' : kind, fell: m.hp <= 0, boss: m.boss, tier: m.dummy ? '' : m.tier }); // (a dummy's blow is seen by every level: no tier)
    if (this.hits.length > MON.hits) this.hits.shift();
    if (by !== 'pet' && !m.dummy) knock(m, from, kind, crit); // (a dummy is not thrown: it stands in its line)
    // a leader's rage: under each mark of its health it strikes the oftener
    const stage = m.boss ? RAID.stages.filter(share => m.hp <= m.max * share).length : 0;
    if (stage > m.stage && m.hp > 0) (m.stage = stage), this.sim.tell('raidStage', { stage });
    if (m.hp <= 0) {
      m.dead = MON.corpse;
      m.swing = m.slam = -1;
      if (!m.dummy) {
        // (a dummy gives nothing: no thing, no card, no experience, no task's kill)
        this.sim.loot.drop(m);
        this.sim.pet.gain(m);
        this.sim.raid.fell(m);
        killed(this.sim, m); // (her experience: progress.js)
      }
    }
    return took;
  }
}
