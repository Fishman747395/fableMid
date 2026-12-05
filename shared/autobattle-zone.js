// The auto-battle with a farm zone (the player painted it on the map of the world: client/map-zone.js; its rounds:
// shared/farm-zone.js): «only the farm, no tasks». While a zone is set she
//   - comes to it by her usual ways (a drive first when it is far and a road leads there), and once in never leaves:
//     her keys never take her over its edge (`zoneKeys`), her ways see what is outside as walls (`zoneWays`);
//   - hunts only the packs whose places are in it, fights only a creature in it (a blow's reach round it: `zoneFoe`);
//     from one after her that stands outside she steps back, deeper in, and it comes (`zoneLure`);
//   - picks up her loot as ever, rests as ever; no task, no errand, no bounty, no lesson, no stay elsewhere, no drive away;
//   - nothing in it her level may fight: she says so once and waits in it; all of hers fallen: she waits where their
//     places are out of her sight (a fallen pack is back only then: monsters.js live), or says the zone is too small;
//   - several patches: she hunts the one she is in, and walks over to another only when hers has nothing for her now.
// What it never does stays (autobattle-safe.js): a boss after her she goes away from, the zone or not, and a fight
// she is losing she runs from (her life before the zone); then she comes back in. A creature's trick may throw her
// over the edge, a spell's last step end there: she steps straight back in.
// Plain functions of the auto-battle's state (shared/autobattle.js calls them): no luck, no clock.
import { HERO } from './config/core.js';
import { MON } from './config/bestiary.js';
import { BOT } from './config/bot.js';
import { AUTOPILOT as A } from './config/autopilot.js';
import { AUTOBATTLE as B } from './config/autobattle.js';
import { Zone } from './farm-zone.js';
import { sees } from './progress.js';
import { SafeWays, landOpen, routeOpen } from './autobattle-safe.js';
import { nearestRoad, route } from './autopilot-drive.js';

const K = B.zone;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// m: a place she walks to is never the very middle of a square of her ways (a round's middle is whole metres, and so
// are the squares'): a way whose one point is the place itself reads as «no way found» (autopilot.js toward)
const OFF = 0.5;

/**
 * A zone as the auto-battle holds it: the zone, the packs of the map in each patch of it (their places in W.packs),
 * those she may hunt now (`mine`: her patch's), her ways inside it, what she has said of it.
 * @typedef {{Z:Zone, packs:number[][], mine:Set<number>, ways:SafeWays, said:Set<string>, tries:number}} Farm
 * @typedef {import('./autobattle.js').AutoBattle} Bot
 */

/** @param {import('./sim.js').Sim} sim @param {import('./farm-zone.js').Stamp[] | null} stamps @returns {Farm | null} null: no zone */
export function farmOf(sim, stamps) {
  const Z = new Zone(stamps || []), W = sim.world;
  if (!Z.c.length) return null;
  const packs = Array.from({ length: Z.patches }, () => /** @type {number[]} */ ([]));
  W.packs.forEach((p, i) => {
    const k = Z.patchAt(p.x, p.z);
    if (k >= 0) packs[k].push(i);
  });
  return { Z, packs, mine: new Set(packs.flat()), ways: new SafeWays(W, (x, z) => landOpen(sim, x, z) && Z.has(x, z, K.ways)), said: new Set(), tries: 0 };
}

/** Is she held in the zone now: in it, on her feet, not running for her life, not on her way over to another patch? @param {Bot} bot */
export function bound(bot) {
  const F = bot.zone, h = bot.sim.hero;
  return !!F && !h.dead && !h.inCar && bot.mode !== 'flee' && !(bot.act && bot.act.cross) && F.Z.has(h.x, h.z);
}

/** Her ways for this step: inside the zone what is outside is a wall. @param {Bot} bot */
export function zoneWays(bot) {
  const w = bound(bot) ? /** @type {Farm} */ (bot.zone).ways : bot.safe;
  if (bot.ways !== w) (bot.ways = w), (bot.way = null);
}

/**
 * Her keys of a step kept in the zone: where her walk would take her over its edge, along it if a part of the walk
 * keeps in, else she stands; near the edge nothing carries her. @param {Bot} bot @param {import('./sim.js').Input} inp
 */
export function zoneKeys(bot, inp) {
  if (!bot.zone) return inp;
  const Z = bot.zone.Z, h = bot.sim.hero, a = bot.act;
  if (!bound(bot)) {
    // (put just out of it by a blow or a spell's last step, at a hunt: straight back in, before anything else)
    const free = !h.dead && !h.inCar && bot.mode !== 'flee' && !bot.out && !bot.sweep && !!a && a.kind !== 'walk' && a.kind !== 'drive';
    const back = free ? Z.find(h.x, h.z, K.back) : -1;
    if (back < 0) return inp;
    const c = Z.c[back], d = Math.hypot(c.x - h.x, c.z - h.z) || 1;
    return { ...inp, mx: (c.x - h.x) / d, mz: (c.z - h.z) / d, run: true, dash: false, roll: 0, jump: false, spell: null };
  }
  let out = inp;
  const carried = K.carried.includes(/** @type {string} */ (out.spell));
  if (!Z.has(h.x, h.z, -K.carry) && (out.dash || out.roll || out.jump || carried)) out = { ...out, dash: false, roll: 0, jump: false, spell: carried ? null : out.spell };
  if (!out.mx && !out.mz) return out;
  // (looked at where she would stop if her keys were let go there: her run does not end in a step)
  const v = Math.hypot(h.vx, h.vz), look = K.look + (v * v) / (2 * (h.air ? HERO.airAcc : HERO.acc));
  const keeps = (mx, mz) => {
    const l = Math.hypot(mx, mz);
    return l > 1e-6 && Z.has(h.x + (mx / l) * look, h.z + (mz / l) * look);
  };
  if (keeps(out.mx, out.mz)) return out;
  const still = { dash: false, roll: 0, jump: false };
  if (keeps(out.mx, 0)) return { ...out, ...still, mz: 0 };
  if (keeps(0, out.mz)) return { ...out, ...still, mx: 0 };
  return { ...out, ...still, mx: 0, mz: 0 };
}

/**
 * May she fight this creature, with a zone set? Held in the zone: one in it (a blow's reach round it); one after her
 * outside only when she is about to run for her life. Not held (on her way in): one after her, as on any walk.
 * @param {Bot} bot @param {any} m
 */
export function zoneFoe(bot, m) {
  const Z = /** @type {Farm} */ (bot.zone).Z, sim = bot.sim;
  if (!bound(bot)) return bot.after(m);
  return Z.has(m.x, m.z, K.reach + m.r) || (bot.after(m) && sim.hero.hp < sim.loot.hpMax * BOT.flee);
}

/**
 * A creature after her that stands outside the zone, nobody in it to fight: she steps back from it, deeper in (it
 * comes after her, into the zone). True: her keys of this decision are that. @param {Bot} bot
 */
export function zoneLure(bot) {
  if (!bound(bot)) return false;
  const sim = bot.sim, h = sim.hero, Z = /** @type {Farm} */ (bot.zone).Z;
  if (h.hp < sim.loot.hpMax * BOT.flee) return false;
  const out = sim.monsters.near.filter(m => !m.dead && !m.gone && !(/** @type {any} */ (m).player) && !m.dummy && sees(sim, m.tier) && bot.after(m) && flat(m, h) < 2 * BOT.shoot && !Z.has(m.x, m.z, K.reach + m.r));
  if (!out.length || bot.foes().length) return false;
  let dx = 0, dz = 0;
  for (const m of out) (dx += h.x - m.x), (dz += h.z - m.z);
  const d = Math.hypot(dx, dz) || 1;
  bot.toward({ x: h.x + (dx / d) * K.lure, z: h.z + (dz / d) * K.lure }, 2);
  return true;
}

/** The next activity with a zone set: her loot after a hunt; outside, the way in; inside, a hunt, or the wait. @param {Bot} bot */
export function zoneNext(bot) {
  const F = /** @type {Farm} */ (bot.zone), Z = F.Z, sim = bot.sim, h = sim.hero, P = sim.world.packs, a = bot.act, was = a ? a.kind : '';
  if (was === 'hunt' && !a.none) return bot.begin('loot');
  if (was === 'walk' && a.wait) return bot.begin('idle', { secs: K.wait }); // (come where her packs are out of her sight: they are given the time to be back)
  const patch = Z.patchAt(h.x, h.z);
  if (patch < 0) {
    // (a walk in that found no way: said once, a while waited, then another of its rounds tried)
    if (was === 'walk' && a.zone !== undefined && !a.arrived && a.falls === bot.deaths) return F.tries++, once(bot, 'zoneWay'), bot.begin('idle', { secs: K.wait });
    const near = Z.near(h.x, h.z);
    return comeIn(bot, near[(F.tries >> 1) % near.length], was);
  }
  F.tries = 0;
  F.mine = new Set(F.packs[patch]);
  if (bot.pickSpot()) return bot.begin('hunt');
  // (nothing of hers in this patch now: another patch that has; her own again on the way back)
  for (let k = 0; k < Z.patches; k++) {
    if (k === patch) continue;
    F.mine = new Set(F.packs[k]);
    if (bot.pickSpot()) return comeIn(bot, Z.near(h.x, h.z, k)[0], was);
  }
  F.mine = new Set(F.packs[patch]);
  const fit = bot.fitOf(), fits = F.packs.flat().filter(i => fit(P[i]));
  if (!fits.length) return once(bot, 'zoneNone'), bot.begin('idle', { secs: K.wait });
  // (her packs have fallen, or stand given up: where they are out of her sight they are back)
  const at = waitAt(bot, fits);
  if (!at) once(bot, 'zoneSmall');
  if (at && flat(at, h) > 4) return bot.begin('walk', { wait: true, to: { x: at.x + OFF, z: at.z + OFF, name: 'zone' }, near: 3, secs: 30 + (flat(h, at) / HERO.walk) * 2, cross: at.patch !== patch });
  bot.begin('idle', { secs: K.wait });
}

// said once for a zone
function once(bot, kind) {
  const F = /** @type {Farm} */ (bot.zone);
  if (!F.said.has(kind)) F.said.add(kind), bot.say(kind);
}

// To a round of the zone (from outside, or over from another patch of it: her keys are free on that walk): on foot
// when it is near, to the place in it nearest her (found no way: to its middle the next time); far, a drive to the
// road's point nearest it (within a walk of it, by roads through open lands), the rest on foot; far and no road there:
// said, and she waits (her ways on foot do not reach that far). She is there when `in` m inside its patch.
function comeIn(bot, c, was) {
  const F = /** @type {Farm} */ (bot.zone), sim = bot.sim, W = sim.world, h = sim.hero, d = flat(h, c);
  if (d > B.task.walk && !h.inCar && was !== 'drive') {
    const here = bot.roadNear(), end = nearestRoad(W, c.x, c.z, B.move.walk), way = here && end && route(W, here, end);
    const at = end && { name: 'zone', x: W.roads[end[0]].pts[end[1]][0], z: W.roads[end[0]].pts[end[1]][1] };
    if (way && flat(at, c) < d - A.drive.min && routeOpen(sim, here, end, way)) return bot.begin('drive', { dest: at });
  }
  if (d > B.move.walk) return once(bot, 'zoneWay'), bot.begin('idle', { secs: B.idle });
  const k = F.tries % 2 ? 0 : Math.max(0, c.r - 2 * K.in) / (d || 1), to = { name: 'zone', x: c.x + (h.x - c.x) * k + OFF, z: c.z + (h.z - c.z) * k + OFF };
  bot.begin('walk', { to, near: 2, secs: 30 + (d / HERO.walk) * 2, zone: F.Z.patch[F.Z.c.indexOf(c)], cross: true, falls: bot.deaths });
}

/** Has a walk into the zone come there: `in` m inside the patch it goes to? @param {Bot} bot @param {{zone?:number}} a */
export function zoneIn(bot, a) {
  const Z = /** @type {Farm} */ (bot.zone).Z, h = bot.sim.hero, i = Z.find(h.x, h.z, -K.in);
  return a.zone !== undefined && i >= 0 && Z.patch[i] === a.zone;
}

// Where in the zone the most of her packs' places are out of her sight (the rounds' middles and eight places round
// each, where she can stand); the nearest such to her; null: nowhere in it is any out of her sight.
function waitAt(bot, fits) {
  const F = /** @type {Farm} */ (bot.zone), Z = F.Z, h = bot.sim.hero, P = bot.sim.world.packs, C = BOT.cell;
  let best = null, bn = 0, bd = Infinity;
  Z.c.forEach((c, i) => {
    for (let j = 0; j < 9; j++) {
      const r = j < 8 ? c.r * 0.7 : 0, x = c.x + Math.sin((j * Math.PI) / 4) * r, z = c.z + Math.cos((j * Math.PI) / 4) * r;
      if (!F.ways.free(Math.round(x / C), Math.round(z / C))) continue;
      let n = 0;
      for (const k of fits) if (Math.hypot(P[k].x - x, P[k].z - z) > (P[k].far || MON.far) + K.off) n++;
      const d = Math.hypot(x - h.x, z - h.z);
      if (n > bn || (n === bn && n && d < bd)) (best = { x, z, patch: Z.patch[i] }), (bn = n), (bd = d);
    }
  });
  return best;
}
