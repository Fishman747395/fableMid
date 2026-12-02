// What the auto-battle (shared/autobattle.js) never does, as rules of the map and of the creatures:
//   - into a villa's lot (its boss's place: villas.js): her ways go round it, its packs are not hunted;
//   - into a ring of W.portals that takes her elsewhere (a dungeon's way in: dungeons.js; a way to another map: the
//     portals to the old world and the mine's door, map-ways.js; a way not open yet): her ways go round each
//     (`SafeWays`: the squares within its round and AUTOBATTLE.rings.keep m more are walls to her) and her keys are
//     turned off it (`guard`: never nearer, and nothing that carries her near one: a cut's step, a lunge, a dash);
//     F never by a way to another map, nor by the challenge stone (its board is a window), nor by the elder when he
//     would offer her the ways (a question only she answers);
//   - at a creature only a hand fights (`handsOnly`): a boss (an invasion's leader and its crowd, the mine's boss, the
//     day's: `boss`, `raid`, online `lead`; a dungeon's warden or final boss: grade 3 and up; one with a name of its own:
//     W.bossName, a villa's boss, Росток's), the road's happening's creatures, a dungeon's (W.dunAt);
//   - into a land whose tier her level has not opened (`landOpen`; the island's lands by the generator's grid): her
//     ways on foot go round it, her keys never take her over its edge (`landGuard`), no road through one is driven
//     (`routeOpen`).
// Plain functions of the map and the game: no DOM, no luck, no clock.
import { AUTOBATTLE } from './config/autobattle.js';
import { LANDS } from './config/worldgen.js';
import { SIDE } from './config/quests.js';
import { DAILY } from './config/daily.js';
import { HERO } from './config/core.js';
import { SPEC_BY } from './config/classes.js';
import { sees } from './progress.js';
import { mayChoose } from './spec.js';
import { npcAt } from './quest-places.js';
import { Ways } from './bot-ways.js';

const K = AUTOBATTLE.rings;
const RINGS = new WeakMap();
/** The rings of a map that take her elsewhere (as dungeons.js steps them). @returns {any[]} */
export function ringsOf(W) {
  let list = RINGS.get(W);
  if (!list) RINGS.set(W, (list = (W.portals || []).filter(p => p.di !== undefined || p.closed || p.map)));
  return list;
}
/** The ring within whose round, its keep and `more` m a place lies; or null. */
export function ringNear(W, x, z, more = 0) {
  for (const p of ringsOf(W)) {
    const R = p.r + K.keep + more;
    if (Math.abs(p.x - x) < R && Math.abs(p.z - z) < R && Math.hypot(p.x - x, p.z - z) < R) return p;
  }
  return null;
}

/** The villa whose lot (and `more` m) a place is on, or null: a villa is its boss's (villas.js: its crowd wakes its rooms). */
export function villaNear(W, x, z, more = 0) {
  for (const v of W.villas || []) if (Math.abs(v.x - x) < v.r + more && Math.abs(v.z - z) < v.r + more && Math.hypot(v.x - x, v.z - z) < v.r + more) return v;
  return null;
}

/**
 * Her ways on foot (bot-ways.js), with the rings and their keep, the villas' lots and the lands not open to her (`open`:
 * a place's land open; her level opens a tier: `chunks.clear()`, the squares asked anew) as walls.
 */
export class SafeWays extends Ways {
  /** @param W  the map @param {(x:number, z:number) => boolean} [open] */
  constructor(W, open = () => true) {
    super(W);
    this.open = open;
  }
  ask(x, z) {
    const m = AUTOBATTLE.land.keep, open = this.open; // (and `keep` m off a closed land's edge: her body is wider than a point)
    return !ringNear(this.W, x, z) && !villaNear(this.W, x, z, K.keep) && open(x - m, z - m) && open(x + m, z - m) && open(x - m, z + m) && open(x + m, z + m) && super.ask(x, z);
  }
}

/**
 * Her keys of a step made safe: near a ring nothing carries her (no blow that steps her to a creature, no spell, no
 * dash, roll or jump), within its keep she never goes nearer (along its edge; too near already: straight out); F only
 * where it does what she means (mayUse). @param {import('./sim.js').Sim} sim @param {import('./sim.js').Input} inp
 */
export function guard(sim, inp) {
  const h = sim.hero;
  if (h.dead || h.inCar) return inp; // (in a car no ring takes her: dungeons.js; she gets out only clear of one: autobattle.js)
  let out = inp;
  for (const p of ringsOf(sim.world)) {
    const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz);
    if (d > p.r + K.spells) continue;
    if (out.attack || out.spell || out.dash || out.roll || out.jump) out = { ...out, attack: false, spell: null, dash: false, roll: 0, jump: false };
    if (d > p.r + K.keep) continue;
    const ux = d ? dx / d : 1, uz = d ? dz / d : 0, into = out.mx * ux + out.mz * uz;
    if (d < p.r + 1.5) out = { ...out, mx: ux, mz: uz, aim: Math.atan2(ux, uz) };
    else if (into < 0) out = { ...out, mx: out.mx - into * ux, mz: out.mz - into * uz };
  }
  return out.use && !mayUse(sim) ? { ...out, use: false } : out;
}

/**
 * Her keys of a step kept out of a land not open to her: where her walk would take her over its edge (AUTOBATTLE.land
 * `look` m on), along the edge if a part of the walk keeps out, else she stands; nothing that carries her on (a dash,
 * a roll, a jump, a spell). Standing in one already (put there: a start, a rising), her keys are let be: her ways lead
 * out. @param {import('./sim.js').Sim} sim @param {import('./sim.js').Input} inp
 */
export function landGuard(sim, inp) {
  const h = sim.hero, look = AUTOBATTLE.land.look;
  if (h.dead || h.inCar || (!inp.mx && !inp.mz) || !landOpen(sim, h.x, h.z)) return inp;
  const keeps = (mx, mz) => {
    const l = Math.hypot(mx, mz);
    return l > 1e-6 && landOpen(sim, h.x + (mx / l) * look, h.z + (mz / l) * look);
  };
  if (keeps(inp.mx, inp.mz)) return inp;
  const still = { dash: false, roll: 0, jump: false, spell: null };
  if (keeps(inp.mx, 0)) return { ...inp, ...still, mz: 0 };
  if (keeps(0, inp.mz)) return { ...inp, ...still, mx: 0 };
  return { ...inp, ...still, mx: 0, mz: 0 };
}

/** Does F here do only what she may mean (a drop, a chest, a person's task, her car)? */
export function mayUse(sim) {
  const h = sim.hero, W = sim.world, s = W.dailyStone;
  for (const p of ringsOf(W)) if (p.map && Math.hypot(p.x - h.x, p.z - h.z) < K.use) return false;
  if (s && Math.hypot(s.x - h.x, s.z - h.z) < DAILY.stone.reach + DAILY.stone.r + HERO.r + 1) return false;
  const e = mayChoose(h) && npcAt(W, SPEC_BY);
  return !(e && Math.hypot(e.x - h.x, e.z - h.z) < SIDE.talk + 1 && !sim.quests.side.ready(SPEC_BY).length);
}

/**
 * Why a creature is one only a hand fights: 'boss' (a boss, an invasion's crowd: she goes away from it), 'event' (the
 * road's happening's: never sought; one that comes at her she fights off, as a hand would), 'dungeon'; '' none.
 * @param {import('./sim.js').Sim} sim @param {any} m @returns {'boss' | 'event' | 'dungeon' | ''}
 */
export function handsOnly(sim, m) {
  const W = sim.world, ev = sim.roadEvents.it;
  if (m.boss || m.lead || m.raid || (m.grade || 0) >= 3 || (W.bossName && W.bossName(m))) return 'boss';
  if (W.dunAt && W.dunAt(m.x, m.z)) return 'dungeon';
  return ev && ev.won < 0 && ev.mobs.includes(m) ? 'event' : '';
}
/**
 * A pack of the map only a hand fights: a boss's (Росток's), a warden's, a villa's (its crowd, its rooms and its boss
 * are one place round the boss: villas.js). @param {{name?:string, grade?:number, layer?:string}} p
 */
export const bossPack = p => !!(p.name || (p.grade || 0) >= 3 || p.layer === 'boss' || p.layer === 'villa');

/** The island's land at a place (config/worldgen.js LANDS), or null: a map with no lands. */
export function landOf(W, x, z) {
  const G = W.island;
  if (!G || !G.land) return null;
  const g = G.g, at = v => Math.max(0, Math.min(g.n - 1, Math.round((v + g.half) / g.cell)));
  return LANDS[G.land[at(x) + at(z) * g.n]] || null;
}
/** Is the land at a place open to her: its tier one her level has opened (a land of no creatures: what lies behind it)? */
export function landOpen(sim, x, z) {
  const L = landOf(sim.world, x, z), tier = L && (L.tier || AUTOBATTLE.behind[L.key]);
  return !tier || sees(sim, tier);
}

/**
 * Do the roads of a way (autopilot-drive.js route: from a road's point to another's) go only through lands open to
 * her? Their points looked at every AUTOBATTLE.move.every m. @param {[number, number]} from @param {[number, number]} to
 * @param {{turns:{ri:number, i:number, to:[number, number, number]}[], dir:number}} r
 */
export function routeOpen(sim, from, to, r) {
  const W = sim.world, every = AUTOBATTLE.move.every;
  let [ri, i] = from, dir = r.dir, walked = every, n = 0;
  for (const t of [...r.turns, { ri: to[0], i: to[1], to: null }]) {
    const pts = W.roads[ri].pts;
    for (let k = i; k >= 0 && k < pts.length && n < 1e5; k += dir, n++) {
      if (k !== i) walked += Math.hypot(pts[k][0] - pts[k - dir][0], pts[k][1] - pts[k - dir][1]);
      if (walked >= every) {
        if (!landOpen(sim, pts[k][0], pts[k][1])) return false;
        walked = 0;
      }
      if (k === t.i) break;
    }
    if (!t.to) return true;
    [ri, i, dir] = t.to;
  }
  return true;
}
