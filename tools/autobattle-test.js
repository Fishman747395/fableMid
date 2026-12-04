// The auto-battle (shared/autobattle.js: every player's, played in her browser; the page's part client/autobattle.js),
// run in Node with no browser:
//   node tools/autobattle-test.js ["a part of a test's name"]   the tests (~3 minutes of the machine)
//   node tools/autobattle-test.js --soak [hours] [--class archer] [--vs]   a long run (4 h by default) of an ordinary
//       player: what she did each hour, her stalls, the machine's memory; --vs: the stream's bot the same hours, and
//       the experience a minute of each
// She plays the island as a heroine does on the page (her level counts, her tasks are given, what kills leave lies on
// the ground), by her keys only, each passed through the wire's words (protocol.js packInput, readInput) as online: a
// key the room would refuse is a failure here. Deterministic: the same island gives the same play.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { TICK } from '../shared/config/core.js';
import { ISLE } from '../shared/config/island.js';
import { LANDS } from '../shared/config/worldgen.js';
import { QUESTS } from '../shared/config/quests.js';
import { LESSONS, NOOB } from '../shared/config/noob.js';
import { AUTOPILOT } from '../shared/config/autopilot.js';
import { AUTOBATTLE as B } from '../shared/config/autobattle.js';
import { buildIsland } from '../shared/island.js';
import { buildNoob } from '../shared/noob-island.js';
import { buildMine } from '../shared/mine-map.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { setClass } from '../shared/classes.js';
import { need, sees, setLevel } from '../shared/progress.js';
import { packInput, readInput } from '../shared/protocol.js';
import { Autopilot } from '../shared/autopilot.js';
import { AutoBattle } from '../shared/autobattle.js';
import { SafeWays, guard, landGuard, handsOnly, bossPack, landOf, landOpen, ringNear, ringsOf, routeOpen, villaNear } from '../shared/autobattle-safe.js';
import { nearestRoad, route } from '../shared/autopilot-drive.js';
import { placeOf } from '../shared/quest-places.js';
import { Room } from '../server/room.js';
import { Players, recordOf } from '../server/players.js';
import { Link } from '../client/link.js';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? dflt : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true;
};
const W = buildIsland(ISLE.seed);
const tests = [], test = (name, fn) => tests.push({ name, fn });
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const RING = ringsOf(W);
const ringGap = b => Math.min(...RING.map(p => flat(p, b) - p.r)); // m from her to the nearest ring's round

/**
 * A heroine as the page begins her alone (client/game.js): her level counts, kills leave loot; her tasks given unless
 * `tasks` is false. Of level NOOB.done at least, as every heroine on the island is (under it, Росток keeps her: noob.js).
 */
function heroine(cls = 'blade', { tasks = true, lvl = NOOB.done, at = null } = {}) {
  const sim = new Sim(W);
  sim.levels = true;
  sim.drops.on = sim.roadEvents.on = true;
  setClass(sim, cls);
  if (tasks) sim.quests.begin();
  if (lvl > 1) setLevel(sim, lvl);
  if (at) Object.assign(sim.hero, { x: at.x, z: at.z, y: W.surfaceAt(at.x, at.z) + 0.05 });
  return sim;
}
/** Her keys for `secs` s, each step's through the wire's words; a key the room would refuse fails. */
function play(sim, bot, secs, each = () => {}) {
  const end = bot.n + Math.round(secs / TICK);
  while (bot.n < end) {
    const inp = bot.take();
    const keys = packInput(bot.n, inp), k = readInput(keys);
    assert.ok(k, `step ${bot.n}: the room would refuse her keys ${JSON.stringify(keys)}`);
    sim.step(k.inp);
    if (each(bot) === false) break;
  }
  return bot.report();
}
/** The experience she has earned in all (her level's way up, and what she has of the next). */
const xpOf = h => {
  let xp = h.xp;
  for (let l = 1; l < h.lvl; l++) xp += need(l);
  return xp;
};
const told = (sim, from, kinds) => sim.events.filter(e => e.n > from && kinds.includes(e.kind));
// a place of the map with the most packs of levels [lvl, lvl + 2] round it, for a stay
const packsOf = (t, lvl) => W.packs.filter(p => flat(p, t) < B.stay.near && p.lv >= lvl && p.lv <= lvl + 2 && p.y === undefined && !bossPack(p) && !p.dummy && !p.test).length;

// ---------------------------------------------------------------- the tests
test('F only for the one she came to: with another person nearer in reach she steps up to hers and presses nothing, then talks', () => {
  const sim = heroine('blade'), bot = new AutoBattle(sim), h = sim.hero, S = sim.quests.side;
  const at = { x: h.x + 1.5, z: h.z, y: h.y }, a = { step: { kind: 'talk', key: 'side:h-hay', who: 'farmer', at, near: 2, press: true } };
  bot.tasks.still = () => true;
  sim.quests.who = key => (key === 'farmer' ? at : null);
  S.reach = () => ({ thing: null, n: { key: 'child' } }); // (the child walking by, nearer to her than the farmer)
  bot.task(a);
  assert.ok(!bot.inp.use && Math.hypot(bot.inp.mx, bot.inp.mz) > 0.9, 'she pressed F with another person nearer: his chat, and she comes back again and again');
  S.reach = () => ({ thing: null, n: { key: 'farmer' } });
  bot.task(a);
  assert.ok(bot.inp.use, 'by the farmer she does not press F');
});

test('a stay: she hunts round a place of her level 15 game minutes, then moves on to another place of her level, 600 m off or more', () => {
  const lvl = 16, bot0 = new AutoBattle(new Sim(W)), best = bot0.places.reduce((b, t) => (packsOf(t, lvl) > packsOf(b, lvl) ? t : b));
  const sim = heroine('blade', { tasks: false, lvl, at: W.roadNear(best.x, best.z, 200) || best }), bot = new AutoBattle(sim);
  play(sim, bot, 25 * 60, b => !(b.stays.length >= 2 && b.stays[0].secs >= 0 && b.act && b.act.kind === 'hunt'));
  const [s0, s1] = bot.stays;
  assert.ok(s0 && s0.why === 'time' && s0.secs >= B.stay.secs && s0.secs < B.stay.secs + AUTOPILOT.hunt.secs + AUTOPILOT.loot.secs, `her first stay, at ${best.name} (${packsOf(best, lvl)} packs of her level): ${JSON.stringify(s0)}`);
  assert.ok(s1 && s1.name !== s0.name && Math.hypot(s1.x - s0.x, s1.z - s0.z) >= B.move.min, `her next stay: ${JSON.stringify(s1)}`);
  const at = bot.places.find(t => t.name === s1.name);
  assert.ok(at && at.packs.filter(p => p.lv >= sim.hero.lvl - 3 && p.lv <= sim.hero.lvl + 2).length >= B.move.packs, `the next place is not of her level: ${s1.name}`);
  console.log(`      (level ${lvl}: ${s0.secs} s at ${s0.name}, ${s0.why}; then ${Math.round(Math.hypot(s1.x - s0.x, s1.z - s0.z))} m on to ${s1.name}, ${at.packs.length} packs round it; ${bot.kills} kills)`);
});

test('the rings that take her elsewhere (the mine\'s door, the portals to the old world, the dungeons\' doors): her ways go round them, her keys never take her in, F never by one; ten minutes from by the portals: none stepped into', () => {
  const door = RING.find(p => p.map === 'mine'), portal = RING.find(p => p.map === 'world');
  // (the dungeons' six doors are ways to the map `deep`, a ring each with its dungeon's key: map-ways.js deepWays)
  const doors = RING.filter(p => p.map === 'deep' && p.dun);
  assert.ok(door && portal && doors.length >= 6 && doors.every(p => ringNear(W, p.x, p.z) === p), `the island's rings are not what they are taken for: ${JSON.stringify(RING.map(p => p.map || p.di))}`);
  // (her way from one side of the mine's door to the other goes round it)
  const a = { x: door.x - 14 * Math.sin(door.yaw + 1.2), z: door.z - 14 * Math.cos(door.yaw + 1.2) }, b = { x: door.x + 14 * Math.sin(door.yaw + 1.2), z: door.z + 14 * Math.cos(door.yaw + 1.2) };
  const way = new SafeWays(W).find(a, b);
  assert.ok(way && way.every(p => flat(p, door) > door.r + B.rings.keep - 1.5), `her way by the door: ${JSON.stringify(way)}`);
  // (her keys: straight at a ring from 2.5 m, turned straight out; along it from within its keep, never nearer; F by a way to another map: none; no blow, no spell, no dash by one)
  const sim = heroine(), h = sim.hero;
  Object.assign(h, { x: portal.x + portal.r + 0.6, z: portal.z, y: portal.y });
  let k = guard(sim, { ...NO_INPUT, mx: -1, mz: 0, use: true, attack: true, spell: 'lunge', dash: true });
  assert.ok(k.mx > 0.9 && !k.use && !k.attack && !k.spell && !k.dash, `her keys by the portal: ${JSON.stringify(k)}`);
  Object.assign(h, { x: portal.x + portal.r + 4, z: portal.z });
  k = guard(sim, { ...NO_INPUT, mx: -0.6, mz: 0.8 });
  assert.ok(k.mx >= -1e-9 && k.mz > 0.7, `her walk along the portal's keep: ${JSON.stringify(k)}`);
  assert.ok(!guard(sim, { ...NO_INPUT, use: true }).use === (portal.r + 4 < B.rings.use), 'F by a portal');
  // (her car stopped by a ring at a drive's end: on a little first, never out by it; clear of it: out)
  const s3 = heroine(), c = s3.car, b3 = new AutoBattle(s3);
  Object.assign(c, { x: door.x + door.r + 2, z: door.z, vx: 0, vz: 0 });
  Object.assign(s3.hero, { inCar: true, x: c.x, z: c.z });
  b3.act = { kind: 'drive', from: 0, until: Infinity, done: false, arrived: true };
  const roll = b3.stop({ ...NO_INPUT });
  Object.assign(c, { x: door.x + door.r + B.rings.keep + 3 });
  b3.n = 0;
  const out = b3.stop({ ...NO_INPUT });
  assert.ok(roll.throttle > 0 && !roll.use && out.use, `her car by the door: ${JSON.stringify(roll)}; clear of it: ${JSON.stringify(out)}`);
  // (a play from by the portals to the old world: they and the first dungeon's door stand by Город Надежды, where her
  // first tasks take her; where the game begins, on Тихая Гавань's quay, has no ring within a kilometre)
  // (30 m out where one coming back from the old world stands)
  const back = Math.atan2(portal.to.x - portal.x, portal.to.z - portal.z), by = { x: portal.x + 30 * Math.sin(back), z: portal.z + 30 * Math.cos(back) };
  const s2 = heroine('blade', { at: by }), bot = new AutoBattle(s2), from = s2.told;
  assert.ok(ringGap(by) > B.rings.keep && ringGap(by) < 40, `her start by the portals: ${ringGap(by).toFixed(1)} m from a ring's round`);
  let near = Infinity;
  play(s2, bot, 10 * 60, () => void (near = Math.min(near, s2.hero.inCar ? Infinity : ringGap(s2.hero))));
  const went = told(s2, from, ['mapWay', 'dunIn', 'dunLocked', 'wayShut']);
  assert.ok(!went.length && !s2.dungeons.wayNear(), `she stepped into a ring: ${JSON.stringify(went)}`);
  assert.ok(near > 1, `she came ${near.toFixed(1)} m from a ring's round`);
  console.log(`      (ten minutes from by the portals: the nearest she came to a ring's round ${near.toFixed(1)} m; ${bot.kills} kills, level ${s2.hero.lvl})`);
});

test('a land whose tier her level has not opened: no place in it is chosen, no road through it, and she never sets foot in it', () => {
  const lvl = 10, C = LANDS.filter(L => L.tier && !sees({ levels: true, hero: { lvl } }, L.tier)).map(L => L.key);
  const probe = new AutoBattle(heroine('blade', { lvl, tasks: false }));
  const locked = probe.places.filter(t => C.includes(landOf(W, t.x, t.z).key)), open = probe.places.filter(t => !C.includes(landOf(W, t.x, t.z).key));
  assert.ok(locked.length >= 2 && open.length >= 10, `the places: ${locked.length} in lands not open at level ${lvl}`);
  // (the open place of her level nearest a locked land: she starts there)
  let start = null, gap = Infinity;
  for (const t of open.filter(o => o.packs.filter(p => p.lv >= lvl - 3 && p.lv <= lvl + 2).length >= B.move.packs && nearestRoad(W, o.x, o.z, 300))) for (const L of locked) if (flat(t, L) < gap) (gap = flat(t, L)), (start = t);
  // (a road's end in a land not open to her: the way there is no open one)
  const pt = r => W.roads[r[0]].pts[r[1]], end = locked.map(t => nearestRoad(W, t.x, t.z, 300)).find(r => r && !landOpen(probe.sim, pt(r)[0], pt(r)[1]));
  const here = nearestRoad(W, start.x, start.z, 300), way = here && end && route(W, here, end);
  assert.ok(way && !routeOpen(probe.sim, here, end, way), `a road into a land not open to her (${end && landOf(W, pt(end)[0], pt(end)[1]).key}) is taken for open`);
  // (her keys a metre short of a locked land's edge, straight at it with a dash: never over it)
  const L0 = locked.reduce((b, t) => (flat(t, start) < flat(b, start) ? t : b)), d = flat(L0, start), ux = (L0.x - start.x) / d, uz = (L0.z - start.z) / d;
  let e = 0;
  while (e < d && landOpen(probe.sim, start.x + ux * e, start.z + uz * e)) e += 0.25;
  Object.assign(probe.sim.hero, { x: start.x + ux * (e - 1), z: start.z + uz * (e - 1) });
  const k = landGuard(probe.sim, { ...NO_INPUT, mx: ux, mz: uz, dash: true }), kl = Math.hypot(k.mx, k.mz);
  assert.ok(e < d && !k.dash && (!kl || landOpen(probe.sim, probe.sim.hero.x + (k.mx / kl) * B.land.look, probe.sim.hero.z + (k.mz / kl) * B.land.look)), `her keys at a locked land's edge: ${JSON.stringify(k)}`);
  const sim = heroine('blade', { lvl, tasks: false, at: W.roadNear(start.x, start.z, 200) || start }), bot = new AutoBattle(sim);
  let bad = null, shut = 0; // (and the s she played with those lands shut to her)
  play(sim, bot, 20 * 60, b => {
    if (b.n % 60 === 0 && !landOpen(sim, sim.hero.x, sim.hero.z)) bad = bad || { x: Math.round(sim.hero.x), z: Math.round(sim.hero.z), land: landOf(W, sim.hero.x, sim.hero.z).key, lvl: sim.hero.lvl };
    const a = b.act;
    if (a && a.kind === 'drive' && a.to && !landOpen(sim, a.to.x, a.to.z)) bad = bad || { to: a.to.name };
    if (!sees(sim, 'C')) shut += TICK;
  });
  assert.ok(!bad, `she went into a land not open to her: ${JSON.stringify(bad)} (level ${sim.hero.lvl})`);
  assert.ok(shut > 10 * 60, `the lands were shut to her only ${shut.toFixed(0)} s`);
  console.log(`      (level ${lvl} from ${start.name}, ${Math.round(gap)} m from ${locked.length} places of lands not open (${C.join(', ')}): ${(shut / 60).toFixed(0)} min with them shut, in open lands only; ${bot.counts.moves} moves, ${bot.kills} kills, level ${sim.hero.lvl})`);
});

test('a boss, an invasion, a villa, the road\'s happening: never sought; a boss after her: she goes away and never strikes it; after a fall she hunts away from where she fell, daring no pack over her level', () => {
  const sim = heroine('blade', { lvl: 8, tasks: false }), h = sim.hero, M = sim.monsters;
  const at = W.packs.find(p => ['zone', 'field', undefined].includes(p.layer) && p.lv >= 6 && p.lv <= 10 && !villaNear(W, p.x, p.z, 300) && ringGap(p) > 200);
  Object.assign(h, { x: at.x + 30, z: at.z, y: W.surfaceAt(at.x + 30, at.z) });
  const home = (x, z) => ({ home: { x, z }, lv: 8 });
  const boss = M.add('yeti', h.x + 12, h.z, { ...home(h.x + 12, h.z), boss: true, k: 2, hp: 30 }), warden = M.add('wolf', h.x - 12, h.z, { ...home(h.x - 12, h.z), grade: 3 }), raid = M.add('orc', h.x, h.z + 12, { ...home(h.x, h.z + 12), raid: true });
  for (const m of [boss, warden, raid]) assert.equal(handsOnly(sim, m), 'boss', `${m.kind} is not taken for one only a hand fights`);
  const plain = M.add('wolf', h.x, h.z - 30, home(h.x, h.z - 30));
  assert.equal(handsOnly(sim, plain), '', 'a plain wolf is taken for a boss');

  assert.ok(W.packs.filter(p => p.layer === 'villa').every(bossPack) && W.packs.filter(p => p.name).every(bossPack), 'a villa\'s or a boss\'s pack is taken for one to hunt');
  const bot = new AutoBattle(sim);
  sim.step(NO_INPUT);
  boss.foe = 'hero';
  const struck = () => M.hits.filter(b => b.by === 'hero' && [boss, warden, raid].some(m => Math.abs(b.x - m.x) < 3 && Math.abs(b.z - m.z) < 3)).length;
  let blows = 0, far = 0;
  play(sim, bot, 25, () => void ((blows += struck()), (far = Math.max(far, flat(h, boss)))));
  assert.ok(!bot.foes().some(m => handsOnly(sim, m)) && blows === 0 && far > 30, `by a boss after her: ${blows} blows at the bosses, she went ${far.toFixed(0)} m from it`);
  assert.ok(bot.notes.some(o => o.kind === 'away'), 'she did not say she goes away from the boss');
  // (the road's happening's creature: never sought, but fought off when it has come at her)
  const road = M.add('wolf', h.x + 16, h.z, home(h.x + 16, h.z));
  sim.roadEvents.it = /** @type {any} */ ({ n: 1, kind: 'wounded', x: road.x, y: road.y, z: road.z, won: -1, mobs: [road], left: 100 });
  assert.equal(handsOnly(sim, road), 'event', 'the road\'s happening\'s creature is not known for one');
  bot.act = { kind: 'hunt', from: bot.n, until: Infinity, done: false, spot: { x: road.x, z: road.z, i: -1 } }; // (a hunt round its very place)
  sim.step(NO_INPUT);
  road.foe = null;
  const sought = bot.foes().includes(road);
  road.foe = 'hero';
  assert.ok(!sought && bot.foes().includes(road), `the road's happening's creature: sought ${sought}, fought off when after her ${bot.foes().includes(road)}`);
  sim.roadEvents.it = null;
  // (no pack of a villa or a boss in her hunts, from beside each villa)
  for (const v of W.villas) {
    const near = heroine('blade', { lvl: v.lv || 10, tasks: false, at: { x: v.x + v.r + 20, z: v.z } }), b = new AutoBattle(near);
    b.settle({ x: near.hero.x, z: near.hero.z });
    const spot = b.pickSpot();
    assert.ok(!spot || !bossPack(W.packs[spot.i]), `by ${v.name} she would hunt its pack`);
  }
  // (after a fall: the place she fell at shunned, no pack over her level)
  const s2 = heroine('blade', { lvl: 10, tasks: false, at: at }), b2 = new AutoBattle(s2);
  b2.settle({ x: at.x, z: at.z });
  b2.fell = { x: at.x, z: at.z, until: Infinity };
  const spot = b2.pickSpot();
  assert.ok(!spot || (flat(spot, at) >= B.fell.r && W.packs[spot.i].lv <= s2.hero.lvl), `after a fall she would hunt ${JSON.stringify(spot && W.packs[spot.i])}`);
});

test('her tasks by herself: the elder\'s chain, the people\'s side tasks and the stops\' hosts\' (taken, done, handed in), from a new heroine\'s start', () => {
  const sim = heroine('blade'), bot = new AutoBattle(sim, { talks: true });
  // (handed in: counted as she hands them in; a task of the town that comes back is never kept as done, side-quests.js)
  let taken = 0, seen = sim.told;
  const handed = [];
  const R = play(sim, bot, 25 * 60, () => void ((taken += sim.events.filter(e => e.n > seen && e.kind === 'sideNew').length), handed.push(...sim.events.filter(e => e.n > seen && e.kind === 'sideDone').map(e => e.q)), (seen = sim.told)));
  const stops = [...sim.quests.side.done, ...sim.quests.side.on.map(t => t.id)].filter(id => id.startsWith('st-'));
  assert.ok(sim.quests.i >= 2, `her main tasks: ${sim.quests.i} of ${QUESTS.length} done`);
  assert.ok(handed.length >= 3 && stops.length >= 1, `side tasks handed in: ${handed.join(', ')}; the stops': ${stops.join(', ')}`);
  console.log(`      (25 min: main ${sim.quests.i} of ${QUESTS.length}, side taken ${taken}, handed in ${handed.length} (${handed.join(', ')}), on ${sim.quests.side.on.length}; ${R.counts.steps} steps of tasks, given up: ${R.skipped.map(s => s.join(' ')).join(', ') || 'none'}; level ${R.lvl}, ${R.kills} kills)`);
});

test('an hour of a new heroine: mostly hunting (the owner: she hits creatures more than she runs to town); her errands within their share of each stay; a bounty never a drive of its own; a drive begun at the wheel', () => {
  const sim = heroine('blade'), bot = new AutoBattle(sim, { talks: true }), S = sim.quests.side, trips = new Set();
  const R = play(sim, bot, 60 * 60, b => void (b.act && b.act.kind === 'drive' && b.act.step && (/** @type {any} */ (S.task(b.act.step.task)) || {}).again && trips.add(b.act.step.task)));
  const hunting = ((R.t.hunt || 0) + (R.t.loot || 0)) / R.secs, kpm = R.kills / 60, most = B.errands.share * B.stay.secs + B.task.secs;
  // (four starts 2 m apart: hunts and loot 73-76 % of the hour, 4.5-4.9 kills a minute, 183-207 experience a minute;
  // before her errands had a share, 29-57 %, 1.3-2.6 kills and 102-168 experience a minute: 5-12 bounties handed in
  // an hour, errands of 5 to 29 minutes in a row)
  assert.ok(hunting >= 0.65 && kpm >= 3.5, `the hour: hunts and loot ${(100 * hunting).toFixed(0)} %, ${kpm.toFixed(1)} kills a minute`);
  // (a stay's errands: its share, and a step begun in its last seconds runs on: 92-153 s measured)
  const over = R.stays.filter(r => r.secs >= 0 && /** @type {number} */ (r.errand) > most);
  assert.ok(R.stays.length >= 3 && !over.length, `her stays' errands over ${most} s: ${JSON.stringify(over)}`);
  assert.ok(!trips.size, `a bounty driven to: ${[...trips].join(', ')}`);
  console.log(`      (an hour: hunts and loot ${(100 * hunting).toFixed(0)} %, ${R.kills} kills, level ${R.lvl}; her stays' errands ${R.stays.filter(r => r.secs >= 0).map(r => r.errand + ' s').join(', ')}; side tasks handed in ${R.side})`);
  // (a drive begun as her car came in, she still at the wheel: its place picked there, or she gets out)
  const s2 = heroine('blade'), b2 = new AutoBattle(s2);
  Object.assign(s2.hero, { inCar: true, x: s2.car.x, z: s2.car.z });
  b2.begin('drive', {});
  b2.take();
  assert.ok(b2.act.to || b2.act.done, 'a drive begun at the wheel has no place');
});

test('the town\'s bounties: taken only in a stay whose packs of her level are their creatures, and only by their giver; handed in by him, or within a walk as her stay ends; no time left for errands: none', () => {
  const sim = heroine('blade'), bot = new AutoBattle(sim), S = sim.quests.side, T = bot.tasks, sq = placeOf(W, 'hope-square'), far = { x: sq.x + 3000, z: sq.z };
  sim.quests.i = 1; // (past the elder)
  const w = sim.quests.who('warden'), by = d => Object.assign(sim.hero, { x: w.x + d, z: w.z }), key = o => (T.step(null, o) || { key: '' }).key;
  by(3);
  assert.ok(S.offers('warden').some(q => q.id === 'h-wolves') && T.hunted(S.task('h-wolves'), sq) && !T.hunted(S.task('h-wolves'), far), 'the warden\'s wolves are not what they are taken for');
  assert.notEqual(key({ over: true, left: 90, at: null }), 'side:h-wolves', 'a bounty taken before her first stay');
  assert.notEqual(key({ over: false, left: 90, at: far }), 'side:h-wolves', 'a bounty taken while she stays where its creatures are not');
  assert.equal(key({ over: false, left: 90, at: sq }), 'side:h-wolves', 'a bounty not taken by its giver in her stay\'s town');
  assert.equal(key({ over: false, left: 0, at: sq }), '', 'an errand with no time left for one');
  // (its wolves felled; and her hands full (SIDE.most): no offer nearer than him, the rest kills she hunts for)
  S.on.length = 0;
  S.on.push({ id: 'h-wolves', got: S.task('h-wolves').n }, ...['h-kraken', 'h-glow', 'h-ember', 'h-hay'].map(id => ({ id, got: 0 })));
  assert.equal(key({ over: false, left: 90, at: sq }), 'side:h-wolves', 'a bounty not handed in by its giver');
  by(B.errands.pass + 250);
  assert.notEqual(key({ over: false, left: 90, at: sq }), 'side:h-wolves', 'a bounty handed in by a walk in the middle of her stay');
  assert.equal(key({ over: true, left: 90, at: sq }), 'side:h-wolves', 'a bounty not handed in within a walk as her stay ends');
  by(B.task.walk + 100);
  assert.notEqual(key({ over: true, left: 90, at: sq }), 'side:h-wolves', 'a bounty handed in by a trip of its own');
});

test('her focus (a task pressed in the journal, as MID\'s): that task only, until it is handed in, then the usual auto-battle; pressed again: let go; one she cannot do: said; a fall on it: dropped', () => {
  const sim = heroine('blade', { tasks: true }), bot = new AutoBattle(sim, { talks: true }), S = sim.quests.side;
  sim.quests.i = 1; // (past the elder)
  S.on.push({ id: 'goat', got: 0 }); // (taken)
  assert.equal(bot.press({ kind: 'side', id: 'goat' }), '');
  const keys = new Set();
  play(sim, bot, 8 * 60, b => (b.act && b.act.step && keys.add(b.act.step.key), !S.done.includes('goat') || b.focus ? undefined : false));
  assert.ok(S.done.includes('goat') && !bot.focus && [...keys].every(k => k === 'side:goat'), `the goat: done ${S.done.includes('goat')}, her steps meanwhile ${[...keys].join(', ')}`);
  assert.ok(bot.notes.some(o => o.kind === 'focusDone' && o.task === 'side:goat'), 'she did not say the task is done');
  // (pressed twice: let go; the change of class: a choice only she makes)
  S.on.push({ id: 'wisps', got: 0 });
  bot.press({ kind: 'side', id: 'wisps' });
  bot.press({ kind: 'side', id: 'wisps' });
  assert.ok(!bot.focus && bot.notes.some(o => o.kind === 'focusOff'), 'pressed again, the task is still her focus');
  assert.equal(bot.press({ kind: 'spec', id: 'way' }), 'window');
  // (a kill task: its creatures only; she falls on it: dropped)
  assert.equal(bot.press({ kind: 'side', id: 'wisps' }), '');
  play(sim, bot, 20, () => {});
  assert.ok(bot.want && bot.want.kinds.includes('wispBlue') && bot.foes().every(m => bot.after(m) || bot.want.kinds.includes(m.kind)), 'her focus on the wisps: other creatures hunted');
  sim.hero.hp = 0.01;
  sim.hero.dead = 0;
  sim.tell('died');
  bot.read();
  assert.ok(!bot.focus && bot.notes.some(o => o.kind === 'focusDied' && o.task === 'side:wisps'), 'a fall on her focus did not drop it');
});

test('the trainee island: its lessons by the lessons\' player, but those only a hand does (the bag, the boss, the ship: said), and never the ship', () => {
  const sim = new Sim(buildNoob());
  sim.levels = true;
  sim.drops.on = true;
  setClass(sim, 'archer');
  const bot = new AutoBattle(sim, { talks: true }), done = new Set();
  play(sim, bot, 20 * 60, () => void sim.events.forEach(e => e.kind === 'noobDone' && done.add(e.q)));
  const said = bot.notes.filter(o => o.kind === 'cant').map(o => o.task);
  assert.ok(['walk', 'strike', 'spell', 'dash', 'hunt', 'chest'].every(id => done.has(id)), `lessons done: ${[...done].join(', ')}`);
  assert.ok(said.includes('lesson:wear') && !sim.events.some(e => e.kind === 'mapWay') && !sim.noob.gone, `said: ${said.join(', ')}; the ship: ${sim.noob.gone}`);
  console.log(`      (20 min: lessons ${LESSONS.filter(l => done.has(l.id)).map(l => l.id).join(', ')}; left to her: ${said.join(', ')}; level ${sim.hero.lvl}, ${bot.kills} kills, now on «${sim.noob.now && sim.noob.now.id}»)`);
});

test('online: the auto-battle plays a page\'s game against the room (the island, its creatures, a perfect line): every key taken, she hunts the room\'s creatures and does her tasks there; her page and the room agree', () => {
  // (her record as the trainee island leaves her: of level NOOB.done; under it the page plays the island of Росток's
  // lessons, not this one: client/which-game.js rightMap)
  const id = recordOf({ key: 'the-autobattle-test-key-000001' }), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'autobattle-'));
  fs.writeFileSync(path.join(dir, id + '.json'), JSON.stringify({ v: 1, lvl: NOOB.done, xp: 0, quest: { i: 0, got: 0 }, side: { on: [], done: [] } }));
  const room = new Room(W, new Players(dir)), toPage = [], toRoom = [];
  const link = new Link(new Sim(W), m => toRoom.push(m)), p = room.join(m => toPage.push(JSON.stringify(m)), () => {}, id);
  const bot = new AutoBattle(link.sim), from = { x: p.sim.hero.x, z: p.sim.hero.z };
  // (8 minutes: her first tasks take the first five, as alone: the elder 1.8 km up the Tract from the quay (driven in
  // 100 s), then the goatwife's, whose kit lies 500 m out of town and back (handed in at ~290 s); her first kill came at
  // 321 s online, 347 s alone)
  const secs = 8 * 60;
  let refused = 0;
  for (let n = 0; n < secs / TICK; n++) {
    for (const m of toPage.splice(0)) link.take(m);
    link.step(link.id && !link.why ? bot.take() : { ...NO_INPUT });
    link.flush();
    for (const m of toRoom.splice(0)) {
      const o = JSON.parse(m);
      if (o.t === 'i') (o.k.some(k => !readInput(k)) && refused++, room.input(p, o.k, o.at, o.c));
    }
    room.step();
    link.draw(TICK);
  }
  const R = bot.report(), far = Math.hypot(p.sim.hero.x - from.x, p.sim.hero.z - from.z);
  assert.ok(!refused && p.ack > 0.9 * (secs / TICK), `her keys: ${refused} refused, ${p.ack} taken`);
  assert.ok(R.kills >= 3 && p.sim.hero.lvl > NOOB.done && far > 30 && p.sim.quests.side.done.length >= 1, `online in 8 minutes: ${R.kills} kills, level ${p.sim.hero.lvl}, side tasks ${p.sim.quests.side.done.join(', ')}, ${far.toFixed(0)} m from where she came in`);
  assert.ok(p.sim.quests.i >= 1 && link.sim.quests.i === p.sim.quests.i, `her main task online: the room's ${p.sim.quests.i}, her page's ${link.sim.quests.i}`);
  assert.ok(Math.hypot(link.sim.hero.x - p.sim.hero.x, link.sim.hero.z - p.sim.hero.z) < 1, 'her page and the room have her in two places');
  console.log(`      (online, 8 min: ${R.kills} kills, level ${p.sim.hero.lvl}, main task ${p.sim.quests.i}, side handed in ${p.sim.quests.side.done.length}; ${far.toFixed(0)} m from where she came in)`);
});

test('the same game every time: the same keys, the same report', () => {
  const run = () => {
    const sim = heroine(), bot = new AutoBattle(sim, { talks: true }), keys = [];
    play(sim, bot, 300, b => void (b.n % 60 === 0 && keys.push(sim.hero.x.toFixed(4) + sim.hero.z.toFixed(4))));
    return { R: bot.report(), keys };
  };
  assert.deepEqual(run(), run());
});

test('the page: B turns it on (its play fetched only then), any key, click, the stick or Esc takes the hero back at once; the map, the bag, the camera leave it on; the bag\'s ask goes through; a task pressed in the journal turns it on, on it; never on the stream bot\'s page', async () => {
  const listeners = [], quiet = { addEventListener() {} };
  const element = () => ({ ...quiet, hidden: true, textContent: '', classList: { toggle() {}, add() {}, remove() {} }, append() {} });
  const tab = new Map([['gtamidfable.chosen', '1'], ['gtamid.lang', 'ru']]), storage = { getItem: k => tab.get(k) ?? null, setItem: (k, v) => void tab.set(k, v), removeItem: k => void tab.delete(k) };
  Object.assign(globalThis, { addEventListener: (type, fn) => listeners.push({ type, fn }), location: { search: '' }, sessionStorage: storage, localStorage: storage, window: globalThis, document: { ...quiet, pointerLockElement: null, hasFocus: () => true, createElement: element, getElementById: element, body: { classList: { add() {}, remove() {}, toggle() {} } } } });
  const { Input } = await import('../client/input.js');
  const { AutoView } = await import('../client/autobattle.js');
  const sim = heroine(), input = new Input(/** @type {any} */ (quiet)), notes = [], journal = { onDo: null, doing: null };
  const view = new AutoView({ sim, net: null, input, cam: /** @type {any} */ ({ yaw: 0 }), hud: { note: t => notes.push(t) }, journal: /** @type {any} */ (journal), touch: null });
  const key = code => listeners.filter(l => l.type === 'keydown').forEach(l => l.fn({ code, repeat: false, ctrlKey: false, altKey: false, preventDefault() {} }));
  input.locked = true;
  key('KeyB');
  await view.coming;
  await new Promise(done => setTimeout(done, 0));
  assert.ok(view.on && view.bot && input.playing, 'B did not turn it on');
  for (let n = 0; n < 120; n++) sim.step(input.take(0));
  assert.ok(view.on && view.bot.n === 120, 'her keys are not the auto-battle\'s');
  // (the camera, the map, the bag: still on; what she asks of her bag goes with its keys)
  input.dx = 40;
  input.look();
  input.map = input.onMap = true;
  input.ask = { do: 'wear', i: 0 };
  const k = input.take(0);
  assert.ok(view.on && k.bag && k.bag.do === 'wear' && !input.ask, 'the camera, the map or the bag took the hero back, or her bag\'s ask was lost');
  input.map = input.onMap = false;
  // (a key of the game: the hero is hers at once, the key does its own)
  input.pressed.add('Space');
  input.held.add('Space');
  const mine = input.take(0);
  assert.ok(!view.on && mine.jump && notes.at(-1).startsWith('Управление у тебя'), 'a key did not take the hero back');
  input.held.clear();
  // (a click, the stick, Esc: the same)
  for (const hand of [() => input.pressed.add('Mouse0'), () => (input.stick = { ahead: 1, left: 0, run: false, gas: 0, turn: 0 }), () => (input.paused = true)]) {
    await view.start();
    assert.ok(view.on && input.take(0) && view.on, 'it does not play');
    hand();
    input.take(0);
    assert.ok(!view.on, 'the hand did not take the hero back');
    input.pressed.clear();
    input.stick = null;
    input.paused = false;
  }
  // (a task pressed in the journal: on, on it)
  sim.quests.i = 1;
  sim.quests.side.on.push({ id: 'goat', got: 0 });
  await journal.onDo({ kind: 'side', id: 'goat' });
  assert.ok(view.on && journal.doing() === 'side:goat', 'a task pressed in the journal is not done');
  // (in a dungeon, the mine: it does not turn on, and says so)
  const under = new Sim(buildMine()), there = new AutoView({ sim: under, net: null, input: new Input(/** @type {any} */ (quiet)), cam: /** @type {any} */ ({ yaw: 0 }), hud: { note: t => notes.push(t) }, journal: /** @type {any} */ ({}), touch: null });
  assert.ok(!(await there.start()) && !there.on && notes.at(-1).startsWith('В подземелье'), 'the auto-battle turned on in the mine');
  // (B again: off; the stream bot's page has none: game.js)
  key('KeyB');
  assert.ok(!view.on && !input.bot.on, 'B did not turn it off');
  assert.ok(fs.readFileSync(new URL('../client/game.js', import.meta.url), 'utf8').includes('const auto = pilot ? null : new AutoView('), 'the stream bot\'s page (?bot) gets the auto-battle too');
});

// ---------------------------------------------------------------- the soak
if (process.argv.includes('--soak')) {
  const hours = +(process.argv[process.argv.indexOf('--soak') + 1] || 4) || 4, cls = arg('class', 'blade'), vs = process.argv.includes('--vs');
  const line = (R, h) => `level ${R.lvl}, ${R.kills} kills, ${R.deaths} falls, ${xpOf(h)} xp (${(xpOf(h) / (R.secs / 60)).toFixed(1)} a min); ran ${(R.ran / 1000).toFixed(1)} km, drove ${(R.drove / 1000).toFixed(1)} km; stalls ${R.stalls.n} (the longest ${R.stalls.longest.toFixed(0)} s, not got out of ${R.stalls.lost})`;
  for (const [who, Bot] of /** @type {[string, any][]} */ ([['the auto-battle', AutoBattle], ...(vs ? [['the stream\'s bot', Autopilot]] : [])])) {
    const sim = heroine(cls), bot = new Bot(sim, { talks: true }), t0 = performance.now(), mem = [];
    console.log(`${who}'s soak: ${hours} h of the game as the ${cls} on island ${W.seed}, from a new heroine`);
    for (let hr = 1; hr <= hours; hr++) {
      const R = play(sim, bot, 3600);
      globalThis.gc?.();
      mem.push(process.memoryUsage().heapUsed / 1e6);
      const T = Object.entries(R.t).filter(([, s]) => s >= 1).map(([k, s]) => `${k} ${((100 * s) / R.secs).toFixed(0)} %`).join(', ');
      console.log(`  hour ${hr} (${((performance.now() - t0) / 1000).toFixed(0)} s of the machine, heap ${mem.at(-1).toFixed(0)} MB): ${line(R, sim.hero)}\n        ${T}${R.counts ? `; stays ${R.counts.stays}, moves ${R.counts.moves}, tasks: main ${R.main} of ${QUESTS.length}, side ${R.side}, given up ${R.skipped.length}` : ''}`);
    }
    const R = bot.report();
    if (R.stays) console.log(`  her stays: ${R.stays.map(s => `${s.name || '-'} ${s.secs} s (${s.why || 'on'})`).join(' · ')}`);
    assert.ok(R.stalls.lost === 0, `stalls she did not get out of: ${R.stalls.lost}`);
    assert.ok(mem.at(-1) < mem[0] * 1.5 + 50, `memory grew: ${mem.map(m => m.toFixed(0)).join(' → ')} MB`);
  }
  console.log('  ok  no exception, every stall got out of, memory steady');
  process.exit(0);
}

const only = process.argv[2];
let failed = 0, ran = 0;
for (const { name, fn } of tests) {
  if (only && !name.includes(only)) continue;
  ran++;
  const t0 = performance.now();
  try {
    await fn();
    console.log(`  ok  ${name} (${((performance.now() - t0) / 1000).toFixed(0)} s)`);
  } catch (e) {
    failed++;
    console.log(`  FAIL  ${name}\n        ${e && e.message}${e instanceof assert.AssertionError ? '' : '\n' + String(e && e.stack).split('\n').slice(1, 4).join('\n')}`);
  }
}
console.log(failed ? `\n${failed} of ${ran} failed` : `\nall ${ran} passed`);
if (failed) process.exit(1);
