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
import { TICK, SPELLS, NET } from '../shared/config/core.js';
import { ISLE } from '../shared/config/island.js';
import { LANDS } from '../shared/config/worldgen.js';
import { QUESTS } from '../shared/config/quests.js';
import { LESSONS, NOOB } from '../shared/config/noob.js';
import { AUTOPILOT } from '../shared/config/autopilot.js';
import { AUTOBATTLE as B } from '../shared/config/autobattle.js';
import { DROPS } from '../shared/config/bestiary.js';
import { buildIsland } from '../shared/island.js';
import { buildNoob } from '../shared/noob-island.js';
import { buildMine } from '../shared/mine-map.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { setClass } from '../shared/classes.js';
import { need, sees, setLevel } from '../shared/progress.js';
import { packInput, readInput } from '../shared/protocol.js';
import { Autopilot } from '../shared/autopilot.js';
import { AutoBattle } from '../shared/autobattle.js';
import { bagAsk } from '../shared/autobattle-bag.js';
import { itemDiff } from '../shared/loot.js';
import { Zone, stamp, erase, readZone, packZone } from '../shared/farm-zone.js';
import { SafeWays, guard, landGuard, handsOnly, bossPack, landOf, landOpen, ringNear, ringsOf, routeOpen, villaNear } from '../shared/autobattle-safe.js';
import { nearestRoad, route } from '../shared/autopilot-drive.js';
import { placeOf } from '../shared/quest-places.js';
import { Player } from '../shared/bot-player.js';
import { Room } from '../server/room.js';
import { Players, recordOf } from '../server/players.js';
import { Link } from '../client/link.js';
import { handOver } from '../server/away.js';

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
test('her bow and the ground: a creature behind a brow of earth is hidden as behind a wall (she goes to it along her way, never shoots the slope), one in plain sight is not', () => {
  // (the owner: the auto-battle looped, missing creatures below her; every arrow went into the ground between)
  const brow = (x) => (x > 4 && x < 6 ? 3 : 0);
  const world = { col: { floor: (x, z, reach, stand) => stand, blocked: () => false }, standAt: (x) => brow(x) };
  const flatWorld = { col: { floor: (x, z, reach, stand) => stand, blocked: () => false }, standAt: () => 0 };
  const me = { x: 0, y: 0, z: 0 }, it = { x: 10, y: -1, z: 0, h: 1.6, r: 0.5 };
  const P = Object.create(Player.prototype);
  P.sim = { world };
  assert.ok(P.hidden(me, it, 10), 'the brow of earth between them did not hide it');
  P.sim = { world: flatWorld };
  assert.ok(!P.hidden(me, it, 10), 'in plain sight it was hidden');
});

test('hurt and alone she heals on the go: walks on to her next pack, picks up what lies ripe, and never stands idle for long', () => {
  // (the owner: she stood five seconds and more between two fights; the game gives health back out of a fight whether
  // she walks or stands: FIGHT.calm, FIGHT.regen)
  const sim = heroine('archer', { lvl: 8 }), bot = new AutoBattle(sim), h = sim.hero;
  let still = 0, most = 0, rest = 0;
  play(sim, bot, 10 * 60, () => {
    const idle = bot.mode === 'rest' && Math.hypot(h.vx, h.vz) < 0.3 && !h.dead;
    if (bot.mode === 'rest') rest++;
    still = idle ? still + 1 : 0;
    most = Math.max(most, still);
  });
  const s = most * TICK;
  console.log(`      (10 minutes: ${(rest * TICK).toFixed(0)} s hurt and alone, the longest stand ${s.toFixed(1)} s)`);
  assert.ok(s <= 4, `she stood idle ${s.toFixed(1)} s healing`);
});

test('a main task given up (no road there worth driving, too far on foot) is not chosen again until her next level: she hunts on (it looped choosing it, given up, over and over, till the stack ran out)', () => {
  const sim = heroine('archer', { lvl: 20, at: placeOf(W, 'hope') }), bot = new AutoBattle(sim), Q = sim.quests;
  Q.i = QUESTS.findIndex(q => q.id === 'go-sands');
  assert.ok(Q.now && Q.now.go, 'no main task to go to');
  const s = bot.tasks.mainStep(Q.now);
  assert.ok(s && s.key === 'main:' + Q.now.id, 'her main task has no step');
  bot.tasks.giveUp(s.key, 'way');
  assert.equal(bot.tasks.mainStep(Q.now), null, 'the main task given up is her step again');
  for (let i = 0; i < 20; i++) assert.notEqual((bot.tasks.step(null) || {}).key, s.key, 'the main task given up is chosen again');
  // (at her next level it is tried again: the way there may go through a land her level has just opened)
  sim.hero.lvl++;
  assert.ok(bot.tasks.mainStep(Q.now), 'at her next level her main task given up is not tried again');
  assert.doesNotThrow(() => play(sim, bot, 2), 'given up, her next choice throws');
});

test('her main thread\'s chapter of kills (a far town\'s land) is her step while its creatures are of her level or under it: she hunts them there and her thread goes on (she outgrows a land faster than her thread leads her)', () => {
  const i = QUESTS.findIndex(q => q.id === 'land-cove'), q = QUESTS[i], town = placeOf(W, q.near);
  const at = (lvl) => {
    const sim = heroine('archer', { lvl, at: town }), bot = new AutoBattle(sim);
    Object.assign(sim.quests, { i, got: 0 });
    sim.quests.side.on.length = 0;
    return (bot.tasks.step(null, { left: 0 }) || {}).key; // (no time for errands: her main thread alone)
  };
  assert.equal(at(24), 'main:land-cove', 'at level 24, by the woods\' town, her chapter there is not her step');
  assert.equal(at(45), 'main:land-cove', 'at level 45 the woods\' chapter (its creatures far under her: she outgrew the land) is not her step: her story stops');
});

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
  // (before the ring, as it looks: the portals stand in a line in their court, hope-town.js, a keep's width apart, so
  // out of one sideways is into the next one's keep; `t`: along the line, away from the others)
  const fx = Math.sin(portal.yaw), fz = Math.cos(portal.yaw), next = RING.find(p => p !== portal && p.map && flat(p, portal) < 12), tx = next ? (portal.x - next.x) / flat(next, portal) : -fz, tz = next ? (portal.z - next.z) / flat(next, portal) : fx;
  Object.assign(h, { x: portal.x + fx * (portal.r + 0.6), z: portal.z + fz * (portal.r + 0.6), y: portal.y });
  let k = guard(sim, { ...NO_INPUT, mx: -fx, mz: -fz, use: true, attack: true, spell: 'lunge', dash: true });
  assert.ok(k.mx * fx + k.mz * fz > 0.9 && !k.use && !k.attack && !k.spell && !k.dash, `her keys by the portal: ${JSON.stringify(k)}`);
  Object.assign(h, { x: portal.x + fx * (portal.r + 4), z: portal.z + fz * (portal.r + 4) });
  k = guard(sim, { ...NO_INPUT, mx: -0.6 * fx + 0.8 * tx, mz: -0.6 * fz + 0.8 * tz });
  assert.ok(k.mx * fx + k.mz * fz >= -1e-9 && k.mx * tx + k.mz * tz > 0.7, `her walk along the portal's keep: ${JSON.stringify(k)}`);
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

test('a person who offers a task is gone to only within AUTOBATTLE.task.offer m: she takes new tasks as she passes, never a long run for one (the owner: «пробежав 600 метров нашёл задание, которое ещё взять»)', () => {
  const sim = heroine('archer'), bot = new AutoBattle(sim, { talks: true }), h = sim.hero, far = [];
  let step = null;
  play(sim, bot, 15 * 60, b => {
    const s = b.act && b.act.step;
    if (!s || s === step) return;
    step = s;
    if (s.offer && flat(h, s.at) > B.task.offer + 1) far.push(`${s.key} ${flat(h, s.at).toFixed(0)} m`);
  });
  assert.ok(sim.quests.i >= 2 && !far.length, `her main tasks ${sim.quests.i}; offers run to from afar: ${far.join(', ')}`);
  console.log(`      (15 min: main ${sim.quests.i}, side taken ${sim.quests.side.on.length + sim.quests.side.done.length})`);
});

test('an hour of a new heroine: mostly hunting (the owner: she hits creatures more than she runs to town); her errands within their share of each stay; a bounty never a drive of its own; a drive begun at the wheel', () => {
  const sim = heroine('blade'), bot = new AutoBattle(sim, { talks: true }), S = sim.quests.side, trips = new Set();
  const R = play(sim, bot, 60 * 60, b => void (b.act && b.act.kind === 'drive' && b.act.step && (/** @type {any} */ (S.task(b.act.step.task)) || {}).again && trips.add(b.act.step.task)));
  // (the hunt's share and the kills a minute, a mean of four starts 2 m apart (the owner's choice): one hour is one way
  // of a game whose smallest change (one jump where she was held, a task's step) sends it another way: one start gave
  // 61 % with a single jump in the hour, 67 % without. Four starts: 66-72 %, 9-12 kills a minute, the same with her
  // jumps (autopilot.js hop) or without. Before her errands had a share, 29-57 %, 1.3-2.6 kills: 5-12 bounties handed
  // in an hour, errands of 5 to 29 minutes in a row)
  const more = [2, 4, 6].map(dx => {
    const s1 = heroine('blade'), b1 = new AutoBattle(s1, { talks: true });
    s1.hero.x += dx;
    return play(s1, b1, 60 * 60);
  });
  const all = [R, ...more], share = r => ((r.t.hunt || 0) + (r.t.loot || 0)) / r.secs;
  const hunting = all.reduce((a, r) => a + share(r), 0) / all.length, kpm = all.reduce((a, r) => a + r.kills, 0) / (60 * all.length), most = B.errands.share * B.stay.secs + B.task.secs + (B.task.walk / 1000) * B.task.perKm;
  assert.ok(hunting >= 0.65 && kpm >= 3.5, `the hour, four starts: hunts and loot ${all.map(r => (100 * share(r)).toFixed(0)).join(', ')} %, ${kpm.toFixed(1)} kills a minute`);
  // (a stay's errands: its share, and a step begun in its last seconds runs on to its own time: B.task.secs and
  // perKm s a km of its way, a stay's within B.task.walk m (autobattle.js); 92-182 s measured)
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

test('what her kills leave: let lie its 5-10 s, then picked up, gone back for if she has run on; none left at her feet', () => {
  // (the owner: in 7 levels not one thing picked up; a drop lies DROPS.life s and a hunt as long, and her ways' end beside
  // a drop 2-3 m off read as «she cannot come there»: 15 minutes measured, 0 things picked up before, 90-96 % of drops after)
  const sim = heroine('archer', { lvl: 8 }), bot = new AutoBattle(sim), seen = new Map(), [r0] = AUTOPILOT.loot.ripe;
  let gone = 0, taken = 0;
  const early = [], ages = [];
  play(sim, bot, 15 * 60, () => {
    const now = new Set(sim.drops.list.map(d => d.id));
    for (const d of sim.drops.list) if (!seen.has(d.id)) seen.set(d.id, { at: d.at, what: d.what });
    for (const [id, s] of seen) {
      if (now.has(id) || s.out) continue;
      s.out = true;
      gone++;
      const lain = (sim.tick - s.at) * TICK;
      if (lain < DROPS.life - 1) taken++;
      if (s.what !== 'item' || lain >= DROPS.life - 1) continue;
      ages.push(lain);
      // (a thing lying beside a ripe one goes with it at the one F: 4.8 s measured; never as it falls)
      if (lain < r0 / 2) early.push(lain.toFixed(1));
    }
  });
  assert.ok(gone >= 10 && taken / gone >= 0.8, `of ${gone} drops gone, ${taken} picked up`);
  const mid = ages.sort((a, b) => a - b)[ages.length >> 1];
  assert.ok(!early.length && mid >= r0, `things picked up as they fell: ${early.join(', ')} s; half sooner than ${mid.toFixed(1)} s`);
  console.log(`      (15 minutes: ${taken} of ${gone} drops picked up; things ${ages.length}, half within ${mid.toFixed(1)} s)`);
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

test('the room plays her while her page is away (the owner: «нажал автобой, ушёл на 24 часа, вернулся, а герой всё ещё играет», «не на главной вкладке»): her auto-battle on and her tab hidden, the room\'s hand; seen again, her page\'s; her page gone, she stays and plays on; back with her record, where she is, told what she did, her auto-battle on; NET.away, let go', () => {
  const id = recordOf({ key: 'the-autobattle-away-key-000001' }), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'autobattle-'));
  fs.writeFileSync(path.join(dir, id + '.json'), JSON.stringify({ v: 1, lvl: NOOB.done, xp: 0, quest: { i: 1, got: 0 }, side: { on: [], done: [] } }));
  const room = new Room(W, new Players(dir)), got = [], town = placeOf(W, 'hope');
  const p = /** @type {import('../server/room.js').Player} */ (room.join(m => got.push(m), () => {}, id)), h = p.sim.hero;
  Object.assign(h, { x: town.x, z: town.z, y: W.surfaceAt(town.x, town.z) + 0.05 }); // (by Город Надежды, past the elder: its wolves round her)
  const from = { x: h.x, z: h.z };
  const run = secs => { const t0 = performance.now(), n = Math.round(secs / TICK); for (let i = 0; i < n; i++) room.step(); return (performance.now() - t0) / n; };
  // (hidden, her auto-battle off: she stands; on: the room plays her, and what her hidden page still sends is taken as nothing)
  room.hide(p, true);
  run(5);
  assert.ok(!p.robot && Math.hypot(h.x - from.x, h.z - from.z) < 1, 'the room played her with her auto-battle off');
  room.auto(p, true);
  room.input(p, [packInput(1, { ...NO_INPUT, mx: 1 })]);
  const ms = run(4 * 60);
  assert.ok(p.robot && p.ack === 1 && !p.keys.length, 'the room did not take her over, or played her hidden page\'s keys');
  assert.ok(Math.hypot(h.x - from.x, h.z - from.z) > 50 && h.lvl > NOOB.done && p.robot.kills >= 3, `4 minutes of the room's hand: ${Math.hypot(h.x - from.x, h.z - from.z).toFixed(0)} m, level ${h.lvl}, ${p.robot && p.robot.kills} kills`);
  // (seen again: her page's keys; nothing to tell)
  room.hide(p, false);
  assert.ok(!p.robot && !p.away, 'her page seen again, the room still plays her');
  // (her page gone, her auto-battle on: she stays, nobody's socket; the room plays her; NET.idle does not let her go)
  const sent = got.length;
  room.gone(p.id);
  const at0 = { x: h.x, z: h.z }, lvl0 = h.lvl;
  run(3 * 60);
  assert.ok(room.players.get(p.id) === p && p.orphan && p.robot && got.length === sent && Math.hypot(h.x - at0.x, h.z - at0.z) > 20, 'her page gone, she did not stay and play on (or was sent to)');
  // (back with her record: the page takes her over where she is (as server/net.js does), told what she did, her auto-battle on)
  const was = handOver(p, room.tick), back = [];
  room.leave(p.id);
  const q = /** @type {import('../server/room.js').Player} */ (room.join(m => back.push(JSON.parse(JSON.stringify(m))), () => {}, id, { was }));
  run(NET.snap * TICK * 2);
  const hi = back.find(m => m.t === 'hi'), told = back.filter(m => m.t === 's').flatMap(m => m.news).find(e => e.kind === 'away');
  assert.ok(hi && hi.auto === 1 && Math.hypot(q.sim.hero.x - was.x, q.sim.hero.z - was.z) < 3 && q.sim.hero.lvl === was.lvl, 'back, she is not where the room played her, or her auto-battle is not said to be on');
  assert.ok(told && told.secs >= 3 * 60 && told.kills === was.kills && told.lvl === was.lvl, `what she did is not told: ${JSON.stringify(told)}`);
  const link = new Link(new Sim(W), () => {});
  link.take(hi);
  assert.ok(link.handed, 'her page does not take the word that her auto-battle goes on');
  // (her page gone with her auto-battle off: she leaves at once; the room's hand NET.away s at most)
  room.gone(q.id);
  assert.ok(!room.players.has(q.id), 'gone with her auto-battle off, she stayed');
  const r = /** @type {import('../server/room.js').Player} */ (room.join(() => {}, () => {}, id));
  room.auto(r, true);
  room.gone(r.id);
  /** @type {any} */ (r.away).at = room.tick - NET.away / TICK;
  run(TICK * 2);
  assert.ok(!room.players.has(r.id), `the room played her past NET.away (${NET.away} s)`);
  console.log(`      (the room's hand: ${ms.toFixed(2)} ms a room's step with her; 4 minutes hidden, then 3 gone: level ${lvl0} → ${was.lvl}, ${was.kills} kills)`);
});

// ---------------------------------------------------------------- the farm zone (shared/farm-zone.js, autobattle-zone.js)
// ---- her bag and the smith (shared/autobattle-bag.js) ----
test('her hand on her bag: a better thing is worn, the rest under the colour chosen broken into cubes, a locked one never; all but full, the weakest goes too; with «не разбирать» only worn; nothing asked until she has picked a thing up', () => {
  const sim = heroine('archer', { tasks: false }), L = sim.loot, T = (slot, tier, v, more = {}) => ({ slot, tier, lv: 10, v, af: [], ...more });
  L.worn[0] = T(0, 2, 5);
  L.bag = [T(0, 1, 2), T(0, 3, 9), T(1, 1, 1, { lk: 1 }), T(2, 4, 1), T(0, 2, 4)];
  const did = [];
  for (let a; (a = bagAsk(sim, 3)) && did.length < 10; ) (did.push(a.do), L.act(a));
  assert.deepEqual(did, ['wear', 'wear', 'wear', 'salvageUnder'], 'not the three better things worn, then the white and the green ones broken');
  assert.ok(L.bag.length === 0 && L.worn[0].tier === 3 && L.worn[1].lk === 1 && L.worn[2].tier === 4 && L.enchant.cubes.join() === '1,2,0,0,0', `her bag is not in order after it: ${L.bag.length} things, cubes ${L.enchant.cubes}`);
  // (all but full of things over the colour, none better: the weakest go until there is room; a locked one never)
  L.bag = Array.from({ length: DROPS.bag }, (_, i) => T(0, 3, 1 + i * 0.01, i < 2 ? { lk: 1 } : {}));
  for (let k = 0, a; (a = bagAsk(sim, 3)); k++) (assert.ok(a.do === 'salvage' && !L.bag[a.i].lk && k < 10, 'not the weakest free thing, or no end to it'), L.act(a));
  assert.ok(L.bag.length === DROPS.bag - B.bag.room && L.bag[0].lk && L.bag[1].lk && L.bag[2].v > 1.05, `a full bag was left with ${L.bag.length} things, or the locked or the better ones went`);
  L.bag = [T(0, 1, 2), T(0, 5, 30)];
  assert.deepEqual(bagAsk(sim, 0), { do: 'wear', i: 1 }, '«не разбирать»: a better thing is not worn');
  L.act(bagAsk(sim, 0));
  assert.equal(bagAsk(sim, 0), null, '«не разбирать»: something is broken all the same');
  // (her keys: nothing of her bag is asked until she has picked a thing up; the player's own choice in the window stands)
  const bot = new AutoBattle(sim);
  L.bag = [T(0, 1, 2)];
  let asked = 0;
  play(sim, bot, 5, () => void (asked += L.bag.length ? 0 : 1));
  assert.equal(asked, 0, 'her hand broke a thing of her bag before she picked anything up');
});

test('run A of the analysis in short (a new heroine, 65 game minutes, nobody at the bag): the bag never full, every thing taken worn, kept or broken into cubes, nothing better left in the bag, cubes spent at a smith', () => {
  const sim = heroine('archer', { lvl: NOOB.done }), bot = new AutoBattle(sim), L = sim.loot, count = {};
  let seen = 0, most = 0, salvaged = 0;
  play(sim, bot, 65 * 60, () => {
    for (const e of sim.events) if (e.n > seen) ((count[e.kind] = (count[e.kind] || 0) + 1), e.kind === 'salvaged' && (salvaged += e.things));
    seen = sim.told;
    most = Math.max(most, L.bag.length);
  });
  const worn = L.worn.filter(Boolean).length, tries = (count.enchanted || 0) + (count.enchantFail || 0);
  console.log(`      (65 minutes: level ${sim.hero.lvl}; things taken ${count.got || 0}: worn ${worn}, in the bag ${L.bag.length}, broken ${salvaged}; the bag ${most} at most; tries at a smith ${tries}, levels won ${count.enchanted || 0}; cubes left ${L.enchant.cubes})`);
  assert.ok(!count.bagFull && most <= DROPS.bag - 1, `«bag full» ${count.bagFull || 0} times; her bag held ${most}`);
  assert.ok((count.got || 0) >= 25, `only ${count.got || 0} things taken in 65 minutes`);
  assert.equal(worn + L.bag.length + salvaged, count.got, 'a thing taken is neither worn, nor kept, nor broken');
  assert.ok(L.bag.every(it => it.tier >= bot.salvage && itemDiff(it, L.worn[it.slot]).better <= 0), 'a thing under the colour chosen, or a better one, is left in her bag');
  assert.ok(tries > 0 && count.enchanted > 0 && L.worn.some(it => it && it.en), 'no cube was spent at a smith in 65 minutes');
});

test('cubes for a try and a smith near: she walks to him, tries the things she wears while her cubes last, and hunts on; no smith within reach, or no cubes for what she wears: no trip', () => {
  const smith = placeOf(W, 'hope-smithy'), sim = heroine('archer', { lvl: 12, at: { x: smith.x + 60, z: smith.z - 150 } }), bot = new AutoBattle(sim), L = sim.loot;
  L.worn[0] = { slot: 0, tier: 2, lv: 10, v: 6, af: [] };
  L.worn[1] = { slot: 1, tier: 1, lv: 10, v: 3, af: [] };
  L.sum();
  // (the very things she wore: as she hunts on she may put on a better thing she finds, and the slot is then another's)
  const blade = L.worn[0], helm = L.worn[1];
  L.enchant.cubes = [3, 4, 0, 9, 0]; // (white and green for what she wears; red for nothing of hers)
  L.enchant.random = () => 0; // (luck made sure: the test is of her walk to the smith and her tries, not of the anvil's luck)
  let at = 0, tries = 0, seen = sim.told;
  play(sim, bot, 5 * 60, () => {
    if (bot.act && bot.act.kind === 'forge' && L.enchant.atSmith()) at++;
    for (const e of sim.events) if (e.n > seen && (e.kind === 'enchanted' || e.kind === 'enchantFail')) tries++;
    seen = sim.told;
  });
  assert.ok(at > 0 && tries >= 5 && (blade.en || 0) >= 2 && (helm.en || 0) >= 2 && L.enchant.cubes[3] === 9, `she stood at the anvil ${at} steps, ${tries} tries; her things +${blade.en || 0}, +${helm.en || 0}; cubes ${L.enchant.cubes}`);
  assert.ok(bot.act.kind !== 'forge' && bot.counts.stays + bot.kills > 0, `after the smith she does not hunt on (${bot.act.kind})`); // (her cubes are not counted: she finds and breaks more meanwhile)
  // (far from every smith, or with cubes of no colour she wears: she does not go)
  const far = heroine('archer', { lvl: 12, at: { x: smith.x + 60, z: smith.z - 150 } }), fb = new AutoBattle(far);
  far.loot.worn[0] = { slot: 0, tier: 2, lv: 10, v: 6, af: [] };
  far.loot.enchant.cubes = [0, 0, 5, 9, 9];
  let went = 0;
  play(far, fb, 60, () => void (went += fb.act && fb.act.kind === 'forge' ? 1 : 0));
  assert.equal(went, 0, 'she went to a smith with no cubes for what she wears');
});

const K = B.zone;
// m a place is out of a zone (0: in it)
const outOf = (Z, b) => Math.max(0, Math.min(...Z.c.map(c => flat(c, b) - c.r)));
// the place with the most packs she may fight (levels lvl - 3 .. lvl + 1) within `r` m of it, 300..2500 m from her
function farmAt(sim, r) {
  const h = sim.hero, ok = p => p.y === undefined && !bossPack(p) && !p.dummy && !p.test && sees(sim, p.tier) && p.lv <= h.lvl + 1 && p.lv >= h.lvl - 3;
  let best = null, bn = 0;
  for (const p of sim.world.packs) {
    if (!ok(p) || flat(p, h) > 2500 || flat(p, h) < 300) continue;
    const n = sim.world.packs.filter(q => ok(q) && flat(p, q) < r).length;
    if (n > bn) (bn = n), (best = p);
  }
  return { x: Math.round(best.x), z: Math.round(best.z), r, packs: bn };
}
/**
 * A play with a zone, watched: from her first step in it, where every step of hers is and where every creature is as
 * her blow lands on it. A step out of the zone is hers to make only as she runs for her life or lies fallen, and until
 * she is back in after that (`free`); any other is counted (`out`, the furthest `far` m).
 */
function farm(sim, bot, secs) {
  const Z = bot.zone.Z, h = sim.hero, M = sim.monsters, deal = M.damage.bind(M);
  const got = { at: -1, in: 0, out: 0, far: 0, free: 0, blows: 0, wide: 0, reach: 0, kinds: {} };
  let ev = sim.told, free = false;
  M.damage = (m, dmg, by, ...more) => {
    if (by === 'hero' && got.at >= 0 && !free) {
      const d = Math.max(0, outOf(Z, m) - m.r);
      got.blows++;
      if (d > K.reach) got.wide++;
      got.reach = Math.max(got.reach, d);
    }
    return deal(m, dmg, by, ...more);
  };
  play(sim, bot, secs, () => {
    const d = outOf(Z, h);
    if (got.at < 0 && !d) got.at = bot.secs;
    if (h.dead || bot.mode === 'flee') free = true;
    else if (!d) free = false;
    if (got.at >= 0) d ? (free ? got.free++ : (got.out++, (got.far = Math.max(got.far, d)))) : got.in++;
    for (const e of sim.events) if (e.n > ev) got.kinds[e.kind] = (got.kinds[e.kind] || 0) + 1;
    ev = sim.told;
  });
  M.damage = deal;
  return got;
}
const TASKS = ['sideNew', 'sideDone', 'questDone', 'questNew', 'ride', 'mapWay'];

test('the farm zone\'s rounds: the brush lays few (a stroke over itself adds none), the eraser rubs out what it reaches, a spoiled record gives no zone, rounds apart are patches', () => {
  const list = [];
  for (let x = 0; x <= 400; x += 3) stamp(list, x, 0, 30);
  const n = list.length;
  for (let x = 400; x >= 0; x -= 3) stamp(list, x, 2, 30); // (back along the same stroke)
  assert.ok(n >= 400 / (30 * K.thin) - 1 && n <= 400 / (30 * K.thin) + 2 && list.length === n, `a stroke of 400 m with a brush of 30 m: ${n} rounds, ${list.length} after it was gone over again`);
  const tiny = [], huge = [];
  assert.ok(stamp(tiny, 0, 0, 1) && tiny[0].r === K.r[0] && stamp(huge, 0, 0, 9999) && huge[0].r === K.r[1] && readZone([[0, 0, 1]])[0].r === K.r[0] && readZone([[0, 0, 9999]])[0].r === K.r[1], 'a round is not kept within its sizes');
  const full = [];
  for (let i = 0; i < K.most + 50; i++) stamp(full, i * 1000, 0, 20);
  assert.equal(full.length, K.most, 'a zone of more rounds than a map may have');
  // (the eraser across the stroke's middle: a gap, two patches)
  const Z0 = new Zone(list);
  assert.ok(Z0.patches === 1 && Z0.has(200, 20) && !Z0.has(200, 40) && Z0.has(200, 34, 5) && !Z0.has(200, 28, -5) && Z0.patchAt(-100, 0) === -1, 'a stroke is not one patch, or a place is taken for in or out of it wrongly');
  assert.ok(erase(list, 200, 0, 30) >= 3, 'the eraser rubbed nothing out');
  const Z1 = new Zone(list);
  assert.ok(Z1.patches === 2 && !Z1.has(200, 0) && Z1.patchAt(20, 0) !== Z1.patchAt(380, 0) && Z1.near(0, 500, Z1.patchAt(380, 0))[0].x > 200, `rubbed through, the stroke is ${Z1.patches} patches`);
  // (kept and read back: the same; anything else: no zone, never an error)
  assert.deepEqual(readZone(JSON.parse(JSON.stringify(packZone(list)))), list);
  for (const bad of [null, 5, 'x', {}, [[1, 2]], [[1, 2, 'a']], [[1, 2, NaN]], [[1, 2, -3]], [null], [[Infinity, 0, 5]]]) assert.deepEqual(readZone(bad), [], `a spoiled record gave a zone: ${JSON.stringify(bad)}`);
  assert.equal(readZone(Array.from({ length: K.most * 2 }, (_, i) => [i, i, 20])).length, K.most);
});

test('a farm zone round packs of her level: she comes to it and, 22 game minutes on, has not left it, has struck only creatures in it, has taken and handed in no task, made no stay and no drive from it; her loot picked up', () => {
  const said = [];
  for (const cls of ['blade', 'archer']) {
    const sim = heroine(cls, { lvl: 8 }), bot = new AutoBattle(sim), at = farmAt(sim, 150), i0 = sim.quests.i, h = sim.hero;
    // (she begins 70 m out of it, east: between the harbour and it lies the developer's test field, whose
    // dragons no heroine of level 8 walks through; config/test-packs.js: off before players come)
    const ways = new SafeWays(W), from = [0, 1, 2, 3, 4, 5, 6, 7].map(k => ({ x: at.x + 220 * Math.cos(k * Math.PI / 4), z: at.z + 220 * Math.sin(k * Math.PI / 4) })).find(p => ways.free(Math.round(p.x / 2), Math.round(p.z / 2)) && !W.packs.some(q => q.test && flat(q, p) < 250));
    Object.assign(h, { x: from.x, z: from.z, y: W.surfaceAt(from.x, from.z) + 0.05 });
    assert.ok(at.packs >= 5 && flat(h, at) > at.r + 30, `the place taken for a farm has ${at.packs} packs of her level; she begins ${flat(h, at).toFixed(0)} m from its middle`);
    bot.setZone([at]);
    const got = farm(sim, bot, 22 * 60), R = bot.report(), mins = (bot.secs - got.at) / 60, steps = got.in + got.out + got.free;
    assert.ok(got.at >= 0 && got.at < 3 * 60, `the ${cls} did not come to her zone in three minutes`);
    // (out of it only by a creature's throw or a spell's last step, a metre or two, and straight back)
    assert.ok(got.out / steps < 0.005 && got.far <= K.back, `the ${cls} left her zone: ${got.out} steps of ${steps}, ${got.far.toFixed(1)} m at the most`);
    // (a creature struck out of it: by what strikes round her, standing at its edge; never one she went out for)
    assert.ok(got.blows >= 100 && got.wide / got.blows < 0.03 && got.reach <= K.reach + SPELLS.storm.r + 2, `the ${cls} struck creatures out of her zone: ${got.wide} blows of ${got.blows}, the furthest ${got.reach.toFixed(1)} m out`);
    assert.ok(!TASKS.some(k => got.kinds[k]) && sim.quests.i === i0 && !sim.quests.side.on.length, `the ${cls} took a task, a drive or a way with a zone set: ${JSON.stringify(got.kinds)}`);
    assert.ok(R.stays.length === 0 && R.counts.moves <= 1 && !R.t.task && !R.t.lesson && R.kills >= 40 * (mins / 20), `the ${cls} in her zone: ${R.kills} kills in ${mins.toFixed(0)} min, stays ${R.stays.length}, drives ${R.counts.moves}, s by activity ${JSON.stringify(R.t)}`);
    assert.ok((got.kinds.got || 0) + (got.kinds.card || 0) + (got.kinds.cube || 0) >= 10 && R.stalls.lost === 0, `the ${cls} picked up ${JSON.stringify(got.kinds)}; stalls she did not get out of: ${R.stalls.lost}`);
    assert.deepEqual(bot.notes.map(o => o.kind).filter(k => k !== 'fell'), ['zone']);
    said.push(`the ${cls}: in it after ${got.at.toFixed(0)} s, then ${mins.toFixed(1)} min: ${(100 * got.in / steps).toFixed(2)} % of her steps in it (out ${got.out}, ${got.far.toFixed(1)} m at the most; running for her life or fallen ${got.free}), ${got.blows} blows, ${got.wide} on a creature over ${K.reach} m out (the furthest ${got.reach.toFixed(1)} m), ${R.kills} kills, level 8 → ${R.lvl}, ${R.deaths} falls`);
  }
  console.log(`      (a round of 150 m; ${said.join('; ')})`);
});

test('a farm zone with nothing she can fight: she says so once, stays in it and strikes nothing; a task pressed in the journal is refused while a zone is set; the zone cleared: her usual life again (a stay, her tasks)', () => {
  // (the square of Город Надежды: no pack within 100 m)
  const sq = placeOf(W, 'hope-square'), sim = heroine('blade', { at: sq }), bot = new AutoBattle(sim, { talks: true }), h = sim.hero;
  assert.ok(!W.packs.some(p => flat(p, sq) < 100), 'the town\'s square is not what it is taken for');
  for (let n = 0; n < 10; n++) sim.step(NO_INPUT); // (come to the square, her first task is done by that: the Sim's, before the zone)
  bot.setZone([{ x: Math.round(sq.x), z: Math.round(sq.z), r: 40 }]);
  const got = farm(sim, bot, 6 * 60), none = bot.notes.filter(o => o.kind === 'zoneNone').length;
  assert.ok(got.at >= 0 && got.out === 0 && got.blows === 0 && none === 1 && !TASKS.some(k => got.kinds[k]), `an empty zone: in it after ${got.at} s, ${got.out} steps out of it, ${got.blows} blows, said ${none} times, ${JSON.stringify(got.kinds)}`);
  assert.equal(bot.status().zone, true);
  assert.ok(bot.press({ kind: 'main', id: 'hope' }) === 'zone' && !bot.focus, 'a task pressed with a zone set is taken');
  // (cleared: said, and she lives as ever)
  bot.setZone([]);
  assert.ok(!bot.zone && bot.notes.at(-1).kind === 'zoneOff' && !bot.status().zone, 'the zone cleared is still hers');
  let tasks = 0, seen = sim.told;
  play(sim, bot, 8 * 60, () => void ((tasks += told(sim, seen, ['sideNew', 'questDone']).length), (seen = sim.told)));
  assert.ok(tasks >= 1 && bot.stays.length >= 1 && bot.ways === bot.safe && outOf(new Zone([{ x: sq.x, z: sq.z, r: 40 }]), h) > 0, `the zone cleared, 8 minutes: ${tasks} tasks taken or done, ${bot.stays.length} stays, she is ${flat(h, sq).toFixed(0)} m from the square`);
  bot.setZone(null);
  assert.equal(bot.notes.at(-1).kind, 'zoneOff', 'no zone cleared again is said again');
  console.log(`      (the town's square, 6 min: said once, ${got.in} steps in it, none out; cleared: ${tasks} tasks taken or done and ${bot.stays.length} stays in 8 min)`);
});

test('a farm zone on the trainee island: the meadow\'s wisps hunted, never out of it, no lesson played by her, never the ship; they come back while she waits out of their sight', () => {
  const sim = new Sim(buildNoob()), P = sim.world.packs.filter(p => p.layer === 'meadow');
  sim.levels = true;
  sim.drops.on = true;
  setClass(sim, 'archer');
  const mid = { x: Math.round(P.reduce((s, p) => s + p.x, 0) / P.length), z: Math.round(P.reduce((s, p) => s + p.z, 0) / P.length), r: 110 };
  assert.ok(P.length >= 3 && P.every(p => flat(p, mid) < 50), 'the meadow\'s packs are not what they are taken for');
  const bot = new AutoBattle(sim, { talks: true });
  bot.setZone([mid]);
  const got = farm(sim, bot, 12 * 60), R = bot.report(), most = P.reduce((n, p) => n + p.size, 0);
  assert.ok(got.at >= 0 && got.out === 0 && got.wide === 0 && !R.t.lesson && !got.kinds.mapWay && !sim.noob.gone, `the trainee island: in it after ${got.at} s, ${got.out} steps out, ${got.wide} blows out, s by activity ${JSON.stringify(R.t)}`);
  assert.ok(R.kills > most * 2, `the meadow's ${most} wisps did not come back: ${R.kills} kills in 12 minutes`);
  assert.ok(!bot.notes.some(o => o.kind === 'cant' || o.kind === 'zoneNone' || o.kind === 'zoneSmall'), `she said: ${bot.notes.map(o => o.kind).join(', ')}`);
  // (a zone too small for that, 45 m round one pack: its fallen are never out of her sight; she says so, once, and waits in it)
  const s2 = new Sim(sim.world);
  s2.levels = true;
  setClass(s2, 'archer');
  const b2 = new AutoBattle(s2);
  b2.setZone([{ x: Math.round(P[0].x), z: Math.round(P[0].z), r: 45 }]);
  const g2 = farm(s2, b2, 8 * 60), small = b2.notes.filter(o => o.kind === 'zoneSmall').length;
  assert.ok(g2.at >= 0 && g2.out === 0 && b2.kills >= P[0].size && small === 1 && b2.act.kind === 'idle', `a zone of 45 m: ${b2.kills} kills, ${g2.out} steps out, «too small» said ${small} times, she is at «${b2.act.kind}»`);
  console.log(`      (Росток, a round of 110 m on the meadow, 12 min: ${R.kills} kills (${most} wisps stand there at a time), level ${R.lvl}; ${got.in} steps in it, none out; a round of 45 m: ${b2.kills} kills, then «the zone is small», once)`);
});

test('the same game every time: the same keys, the same report', () => {
  const run = () => {
    const sim = heroine(), bot = new AutoBattle(sim, { talks: true }), keys = [];
    play(sim, bot, 300, b => void (b.n % 60 === 0 && keys.push(sim.hero.x.toFixed(4) + sim.hero.z.toFixed(4))));
    return { R: bot.report(), keys };
  };
  assert.deepEqual(run(), run());
});

test('the page: B turns it on (its play fetched only then), any key, click or the stick takes the hero back at once, a pause does not (she has gone to another window); the map, the bag, the camera leave it on; the bag\'s ask goes through; a task pressed in the journal turns it on, on it; never on the stream bot\'s page', async () => {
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
  // (a pause is no hand: the mouse let go as she goes to another window; it plays on (the owner: off at each pause, B
  // began a new plan each time and she ran past the wolves three times))
  await view.start();
  input.paused = true;
  assert.ok(input.take(0) && view.on, 'a pause took the hero back');
  input.paused = false;
  // (a click, the stick: the same as a key)
  for (const hand of [() => input.pressed.add('Mouse0'), () => (input.stick = { ahead: 1, left: 0, run: false, gas: 0, turn: 0 })]) {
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
