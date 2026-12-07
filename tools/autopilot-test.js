// The autopilot (shared/autopilot.js: the game playing itself for the stream), run in Node with no browser:
//   node tools/autopilot-test.js ["a part of a test's name"]      the tests (an hour of the game, ~1 minute)
//   node tools/autopilot-test.js --soak [hours] [--class archer]  a long run (8 h by default): what she did each hour,
//                                                                 her stalls, the machine's memory; no exception
// She plays the island as a new heroine does on the page (her level counts, her tasks are given, what kills leave
// lies on the ground), by her keys only, each passed through the wire's words (protocol.js packInput, readInput) as
// online: a key the room would refuse is a failure here. Deterministic: the same island gives the same play.
import assert from 'node:assert/strict';
import { TICK } from '../shared/config/core.js';
import { ISLE } from '../shared/config/island.js';
import { AUTOPILOT } from '../shared/config/autopilot.js';
import { buildIsland } from '../shared/island.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { setClass } from '../shared/classes.js';
import { packInput, readInput } from '../shared/protocol.js';
import { Autopilot } from '../shared/autopilot.js';
import { Drive, Keys, nearestRoad, route } from '../shared/autopilot-drive.js';
import { Room } from '../server/room.js';
import { BotGuard } from '../server/bot-guard.js';
import { recordOf } from '../server/players.js';
import { Link } from '../client/link.js';
import { setLevel } from '../shared/progress.js';
import { NOOB } from '../shared/config/noob.js';
import { pvpOf } from '../shared/rivals.js';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? dflt : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true;
};
const W = buildIsland(ISLE.seed);
const tests = [], test = (name, fn) => tests.push({ name, fn });

/** A new heroine of a class, as the page begins her alone on the big island (client/game.js): of level NOOB.done, her level counts, her tasks are given, kills leave loot. */
function newcomer(cls = AUTOPILOT.cls) {
  const sim = new Sim(W);
  sim.levels = true;
  sim.drops.on = sim.roadEvents.on = true;
  setClass(sim, cls);
  setLevel(sim, NOOB.done); // (as the ship from the trainee island lands her: the page begins nobody under this level here, client/which-game.js)
  sim.quests.begin();
  return sim;
}
/** Her keys for `secs` s, each step's through the wire's words; a key the room would refuse fails. */
function play(sim, bot, secs, each = () => {}) {
  const end = bot.n + Math.round(secs / TICK);
  while (bot.n < end) {
    const inp = bot.take();
    inp.spec = inp.daily = null; // (the page writes its talks' answers into the step's keys: client/game.js)
    const keys = packInput(bot.n, inp), k = readInput(keys);
    assert.ok(k, `step ${bot.n}: the room would refuse her keys ${JSON.stringify(keys)}`);
    sim.step(k.inp);
    each(bot);
  }
  return bot.report();
}
const share = R => Object.entries(R.t).filter(([, s]) => s >= 1).map(([k, s]) => `${k} ${((100 * s) / R.secs).toFixed(0)} %`).join(', ');
const modes = R => Object.entries(R.m).filter(([, s]) => s >= 1).map(([k, s]) => `${k} ${((100 * s) / R.secs).toFixed(0)} %`).join(', ');
const line = (R, cls) =>
  `${cls}, ${(R.secs / 60).toFixed(0)} min: level ${R.lvl}, ${R.kills} kills, ${R.deaths} falls, ran ${(R.ran / 1000).toFixed(1)} km, drove ${(R.drove / 1000).toFixed(1)} km in ${R.trips} drives (to ${[...new Set(R.came)].length} places); ` +
  `stalls ${R.stalls.n} (got out by ${R.stalls.by.join('/')} at levels 1/2/3, the longest ${R.stalls.longest.toFixed(0)} s, not got out of ${R.stalls.lost})\n        activities: ${share(R)}\n        what she did: ${modes(R)}`;

// ---------------------------------------------------------------- the tests
test('her way by car: over the roads from where the game begins to a village 2 km off, with its turns; her driver (the drivers\' rule) takes her there on keys of -1, 0 and 1 only, at the speed of a road', () => {
  const sim = new Sim(W), h = sim.hero, c = sim.car, to = W.sites.find(s => s.key === 'woodcut');
  Object.assign(h, { x: c.x + 2, z: c.z, y: c.y });
  sim.step({ ...NO_INPUT, use: true });
  assert.ok(h.inCar, 'she is not at the wheel');
  const a = nearestRoad(W, c.x, c.z, AUTOPILOT.drive.road), b = nearestRoad(W, to.x, to.z, AUTOPILOT.drive.road), r = route(W, a, b);
  assert.ok(r && r.turns.length >= 1 && r.len > 1500 && r.len < 4000, `the way: ${r && r.len} m, ${r && r.turns.length} turns`);
  const D = new Drive(sim, to), K = new Keys();
  assert.ok(D.plan());
  let n = 0, top = 0;
  for (; n < 400 / TICK && !(D.arrived && Math.hypot(c.vx, c.vz) < 0.5); n++) {
    const p = D.pedals(TICK), inp = { ...NO_INPUT, throttle: K.key('throttle', p.throttle), steer: K.key('steer', p.steer), handbrake: p.handbrake };
    assert.ok([-1, 0, 1].includes(inp.throttle) && [-1, 0, 1].includes(inp.steer));
    sim.step(readInput(packInput(n + 1, inp)).inp);
    top = Math.max(top, Math.hypot(c.vx, c.vz));
  }
  assert.ok(D.arrived && Math.hypot(c.x - D.end.x, c.z - D.end.z) < AUTOPILOT.drive.arrive + 10, `not there: ${Math.round(Math.hypot(c.x - to.x, c.z - to.z))} m off after ${Math.round(n * TICK)} s`);
  assert.ok(top > AUTOPILOT.drive.speed * 0.8 && top < AUTOPILOT.drive.speed * 1.15, `her top speed ${(top * 3.6).toFixed(0)} km/h`);
  console.log(`      (${(r.len / 1000).toFixed(1)} km, ${r.turns.length} turns, ${Math.round(n * TICK)} s, at most ${(top * 3.6).toFixed(0)} km/h)`);
});

test('an hour of the game, the blade: she levels, fells, loots, drives the roads to other places and walks their streets; every stall she gets out of within the watchdog\'s seconds', () => {
  const sim = newcomer('blade'), bot = new Autopilot(sim, { talks: true }), R = play(sim, bot, 3600);
  assert.ok(R.lvl >= 10, `level ${R.lvl} after an hour`);
  assert.ok(R.kills >= 150, `${R.kills} kills`);
  // (5 km: the places of her level by Город Надежды lie 0.4–1.35 km apart, and a drive takes the nearest that is
  // worth it; four starts 2 m apart drove 5274, 5830, 6091 and 7012 m in 5 to 7 drives. The 8 km of before were
  // reached on this map only by roads five times the straight way: 3.4 km to Старый город 659 m off, 2.7 km to Город
  // Надежды 469 m off)
  assert.ok(R.drove >= 5000 && R.trips >= 4, `drove ${R.drove} m in ${R.trips} drives`);
  assert.ok(new Set(R.came).size >= 3, `came to ${R.came.join(', ')}`);
  assert.ok(R.t.stroll > 20 && R.t.loot > 10, `she strolled ${R.t.stroll} s, looted ${R.t.loot} s`);
  assert.ok(R.stalls.lost === 0 && R.stalls.longest < AUTOPILOT.watch.most, `a stall she did not get out of: ${JSON.stringify(R.stalls)}`);
  // (no activity takes the whole hour: the picture changes. The hunt up to 85 %: five hunts a drive (AUTOPILOT.plan),
  // and this map's drives are short (above): the same four starts hunted 74 to 79 % of the hour, drove 12 to 16 %)
  for (const [k, s] of Object.entries(R.t)) assert.ok(s < (k === 'hunt' ? 0.85 : 0.7) * R.secs, `${k} is ${((100 * s) / R.secs).toFixed(0)} % of the hour`);
  console.log(`      (${line(R, 'the blade')})`);
});

test('twenty minutes of the archer (the class of the game online): she levels, fells and drives as well', () => {
  const sim = newcomer('archer'), bot = new Autopilot(sim, { talks: true }), R = play(sim, bot, 1200);
  // (her first three minutes are the run from the quay to the elder, and her tasks send her by car from place to place: half of the twenty minutes at the wheel.
  // Her kills in these twenty minutes are luck's more than her play's: from five starts 2 m apart 16, 19, 25, 32 and 36
  // kills, all at levels 7 to 9; so the bar is under the fewest, and her level is the measure)
  assert.ok(R.lvl >= NOOB.done + 2 && R.kills >= 15 && R.trips >= 1 && R.stalls.lost === 0, line(R, 'the archer'));
  console.log(`      (${line(R, 'the archer')})`);
});

test('the same game every time: the same keys, the same report', () => {
  const run = () => {
    const sim = newcomer(), bot = new Autopilot(sim, { talks: true }), keys = [];
    play(sim, bot, 300, b => b.n % 60 === 0 && keys.push(JSON.stringify(b.sim.hero.x.toFixed(4) + b.sim.hero.z.toFixed(4))));
    return { R: bot.report(), keys };
  };
  assert.deepEqual(run(), run());
});

test('a stall: walled in where a blow put her, she gets out (her way out by a finer search; else each way round her in turn)', () => {
  const sim = newcomer(), bot = new Autopilot(sim, { talks: true }), h = sim.hero;
  // (a house's wall of the old town: she stands in it, half in its square)
  const house = W.town.houses[0], x = house.x0, z = (house.z0 + house.z1) / 2;
  Object.assign(h, { x, z, y: W.surfaceAt(x, z) + 0.01 });
  sim.quests.i = 1; // (past the elder: she hunts)
  const R = play(sim, bot, 90);
  assert.ok(Math.hypot(h.x - x, h.z - z) > 10, `she is still in the house: ${Math.hypot(h.x - x, h.z - z).toFixed(1)} m off`);
  assert.ok(R.stalls.lost === 0, JSON.stringify(R.stalls));
});

test('held where she is going (the owner: «застревает — пусть прыгает»): her keys walk her and she gets no further than AUTOPILOT.hop.moved m, a jump each AUTOPILOT.hop.secs; walking free, none', () => {
  const H = AUTOPILOT.hop, x = ISLE.spire.x, z = ISLE.spire.z - ISLE.spire.r - 2;
  const run = (at, a) => {
    const sim = newcomer(), bot = new Autopilot(sim, { talks: true }), h = sim.hero;
    Object.assign(h, { x: at.x, z: at.z, y: W.surfaceAt(at.x, at.z) + 0.01, yaw: a });
    bot.hopping = true; // (the auto-battle's: shared/autobattle.js)
    bot.decide = () => {}; // (her keys: only this walk)
    bot.inp = { ...NO_INPUT, mx: Math.sin(a), mz: Math.cos(a), run: true, aim: a };
    let jumps = 0;
    for (let i = 0; i < 6 / TICK; i++) {
      const k = bot.take();
      if (k.jump) jumps++;
      sim.step(k);
    }
    return { jumps, moved: Math.hypot(h.x - at.x, h.z - at.z) };
  };
  const held = run({ x, z }, 0); // (into the spire's wall, along +z: tools/lib/isle.js WALL)
  assert.ok(held.moved < 3 && held.jumps >= Math.floor(6 / H.secs) - 2, `held by the wall: ${held.jumps} jumps in 6 s, ${held.moved.toFixed(1)} m on`);
  const free = run({ x: W.start.x, z: W.start.z }, Math.atan2(1, 0)); // (the quay: open ground)
  assert.ok(free.jumps === 0 && free.moved > 15, `walking free: ${free.jumps} jumps, ${free.moved.toFixed(1)} m`);
});

test('online: the autopilot plays a page\'s game against the room (the island, its creatures, a perfect line): her keys are taken, she hunts and fells the room\'s creatures, the room knows her as the bot, her PvP on', () => {
  const id = recordOf({ key: 'the-autopilot-test-key-00001' }), room = new Room(W), toPage = [], toRoom = [];
  room.guard = new BotGuard([id]);
  const link = new Link(new Sim(W), m => toRoom.push(m)), p = room.join(m => toPage.push(JSON.stringify(m)), () => {}, id);
  const bot = new Autopilot(link.sim), h = link.sim.hero, from = { x: p.sim.hero.x, z: p.sim.hero.z };
  let refused = 0, far = 0; // (the furthest she got from where she came in: she plays about the land, not on one spot)
  for (let n = 0; n < 240 / TICK; n++) {
    far = Math.max(far, Math.hypot(p.sim.hero.x - from.x, p.sim.hero.z - from.z));
    for (const m of toPage.splice(0)) link.take(m);
    link.step(bot.take());
    link.flush();
    for (const m of toRoom.splice(0)) {
      const o = JSON.parse(m);
      if (o.t === 'i') (o.k.some(k => !readInput(k)) && refused++, room.input(p, o.k, o.at, o.c));
    }
    room.step();
    link.draw(TICK);
  }
  const R = bot.report();
  assert.ok(link.bot && p.bot && p.name === AUTOPILOT.name && pvpOf(p.sim).on, 'the room does not know her as the bot, or her PvP is off');
  assert.ok(!refused && p.ack > 0.9 * (240 / TICK), `her keys: ${refused} refused, ${p.ack} taken`);
  assert.ok(R.kills >= 3 && p.sim.hero.lvl >= 2 && far > 100, `online in 4 minutes: ${R.kills} kills, level ${p.sim.hero.lvl}, at most ${far.toFixed(0)} m from where she came in`);
  assert.ok(Math.hypot(h.x - p.sim.hero.x, h.z - p.sim.hero.z) < 1, 'her page and the room have her in two places');
  console.log(`      (online, 4 min: ${R.kills} kills, level ${p.sim.hero.lvl}, at most ${far.toFixed(0)} m from where she came in; ${share(R)})`);
});

// ---------------------------------------------------------------- the soak
if (process.argv.includes('--soak')) {
  const hours = +(process.argv[process.argv.indexOf('--soak') + 1] || 8) || 8, cls = arg('class', AUTOPILOT.cls);
  const sim = newcomer(cls), bot = new Autopilot(sim, { talks: true }), t0 = performance.now(), mem = [];
  console.log(`The autopilot's soak: ${hours} h of the game as the ${cls} on island ${W.seed}`);
  for (let hr = 1; hr <= hours; hr++) {
    const R = play(sim, bot, 3600);
    globalThis.gc?.();
    mem.push(process.memoryUsage().heapUsed / 1e6);
    console.log(`  hour ${hr} (${((performance.now() - t0) / 1000).toFixed(0)} s of the machine, heap ${mem.at(-1).toFixed(0)} MB): ${line(R, cls)}`);
  }
  const R = bot.report();
  console.log(`  the places she drove to: ${[...new Set(R.came)].join(', ')}`);
  assert.ok(R.stalls.lost === 0, `stalls she did not get out of: ${R.stalls.lost}`);
  assert.ok(mem.at(-1) < mem[0] * 1.5 + 50, `memory grew: ${mem.map(m => m.toFixed(0)).join(' → ')} MB`);
  console.log('  ok  no exception, every stall got out of, memory steady');
  process.exit(0);
}

const only = process.argv[2];
let failed = 0, ran = 0;
for (const { name, fn } of tests) {
  if (only && !name.includes(only)) continue;
  ran++;
  try {
    await fn();
    console.log(`  ok  ${name}`);
  } catch (e) {
    failed++;
    console.log(`  FAIL  ${name}\n        ${e && e.message}`);
  }
}
console.log(failed ? `\n${failed} of ${ran} failed` : `\nall ${ran} passed`);
if (failed) process.exit(1);
