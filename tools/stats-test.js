// What the game counts of its players' first minutes online (server/stats.js):  node tools/stats-test.js ["a part of a test's name"]
// Seeded players pass the funnel's steps in rooms of the trainee island and of the big island, as the server runs
// them (server/room.js with a store of records), and the day's file has the right counts and the right seconds; a
// player is counted once a day, one who comes back on another day apart, the stream's bot never; nothing personal is
// in the file; a broken folder of the numbers never stops a room; the numbers' page answers only the developer.
// Every folder is a new one of the system's temp: no player's data is touched. The server's clock is the test's.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { test, run, W as BIG } from './lib/isle.js';
import { buildNoob } from '../shared/noob-island.js';
import { Room } from '../server/room.js';
import { Players, recordOf } from '../server/players.js';
import { Stats, report, readDay, spread, spreadOf, dayKey, STEP_KEYS, LESSON_STEPS } from '../server/stats.js';
import { BotGuard } from '../server/bot-guard.js';
import { NO_INPUT } from '../shared/sim.js';
import { packInput } from '../shared/protocol.js';
import { LESSONS } from '../shared/config/noob.js';
import { STATS } from '../shared/config/stats.js';
import { need, setLevel } from '../shared/progress.js';
import { npcAt } from '../shared/quests.js';
import { floorAt } from '../shared/map.js';
import { answer, statsNow } from '../serve.js';

const NOOB_MAP = buildNoob(), DAY = 86400e3, STEP = 60; // (steps a second)
const DAY0 = Date.UTC(2026, 11, 3, 9); // the server's clock in these tests: a morning (UTC)
const keyOf = n => `statstestkey${n}`.padEnd(24, 'q'); // a browser's own key (client/dev.js playerKey's form)
const WALLET = 'So1anaWa11etAddressForTheTestOnly1111111111'; // (a stand-in, in the form of one: it must never be in a file)

/** A server as goOnline makes it: a store of records, the numbers, a room of each map, all in a new temp folder. */
function server() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stats-test-')), clock = { ms: DAY0 };
  const store = new Players(path.join(dir, 'players')), stats = new Stats(path.join(dir, 'stats'), () => clock.ms);
  const rooms = { noob: new Room(NOOB_MAP, store), island: new Room(BIG, store) };
  for (const r of Object.values(rooms)) r.stats = stats;
  const day = (ms = clock.ms) => {
    stats.flush();
    return JSON.parse(fs.readFileSync(path.join(dir, 'stats', dayKey(ms) + '.json'), 'utf8'));
  };
  return { dir, clock, store, stats, rooms, day };
}
const come = (room, n, o = {}) => room.join(() => {}, () => {}, recordOf({ key: keyOf(n) }), o);
/** `n` steps of the room, she pressing these keys (each step's own number, as a page sends them). */
function play(room, p, n, over = {}) {
  for (let i = 0; i < n; i++) {
    room.input(p, [packInput(p.seq + 1, { ...NO_INPUT, ...over })]);
    room.step();
  }
}
/** Her level and experience at a lesson's mark (where she is among the lessons IS that: shared/noob.js). */
const lift = (sim, [lv, share]) => Object.assign(sim.hero, { lvl: lv, xp: Math.floor(need(lv) * share) });
/** She stands at a place of the map, on foot, looking along +x. */
const stand = (W, h, x, z) => Object.assign(h, { x, z, y: floorAt(W, x, z, Infinity), vx: 0, vy: 0, vz: 0, yaw: Math.PI / 2, air: false, inCar: false });
/** One of the room's creatures falls, and she struck it (as the herd notes it: shared/herd.js fallen). */
const fell = (room, p) => room.herd.fallen.push({ who: p.id, kind: 'wolf', lv: p.sim.hero.lvl, tier: 'D', grade: 0, x: p.sim.hero.x + 3, y: p.sim.hero.y, z: p.sim.hero.z, r: 0.5, h: 1, all: [p.id] });
const near = (a, b) => Math.abs(a - b) <= 0.11; // (seconds kept to a tenth)

test('a new player is counted through every step, in her own seconds of play', () => {
  const S = server(), N = S.rooms.noob, I = S.rooms.island;
  const when = {}; // the step → the s of play the test made it happen at (seen in the step after it was made)
  let t = 0, room = N, me = come(N, 1); // (s of play so far; the room she is in, and she in it)
  const go = (n, over) => (play(room, me, n, over), (t += n / STEP));
  go(STEP); // 1 s on the island's beach
  for (const l of LESSONS.filter(l => !l.solo && !l.ship)) {
    lift(me.sim, l.to); // (her lesson's reward: lifted to its mark)
    when['noob:' + l.id] = t + 1 / STEP;
    go(STEP);
  }
  when.ship = t + 1 / STEP;
  me.sim.noob.gone = true; // (F on the pier: the ship takes her, shared/noob.js use)
  go(STEP);
  N.leave(me.id); // (her page loads the big island: client/map-way.js)
  room = I;
  me = come(I, 1, { at: 'ship' });
  when.quay = t + 1 / STEP;
  go(STEP);
  const man = npcAt(BIG, 'oldfisher');
  stand(BIG, me.sim.hero, man.x - 1.5, man.z);
  when.fisher = t + 1 / STEP;
  go(1, { use: true }); // (F by the Old Fisherman: he talks)
  go(STEP - 1);
  when.kill = t; // (a kill is dealt before the step's second is counted: server/room.js afterHerd)
  fell(I, me);
  go(2 * STEP);
  fell(I, me); // (two seconds after the first: her kills' pace)
  go(STEP);
  const town = BIG.hopeTown;
  stand(BIG, me.sim.hero, town.x, town.z);
  when.hope = t + 1 / STEP;
  go(STEP);
  const elder = npcAt(BIG, 'elder');
  stand(BIG, me.sim.hero, elder.x - 1, elder.z);
  when.elder = t + 1 / STEP;
  go(STEP);
  const L = me.sim.loot, thing = tier => L.roll(tier, me.sim.hero.lvl, () => 0.5); // (no luck: a fixed number)
  for (const [k, tier] of [['item', 1], ['green', 2], ['blue', 3]]) (L.bag.push(thing(tier)), (when[k] = t + 1 / STEP), go(STEP));
  const hunter = npcAt(BIG, 'hunter');
  stand(BIG, me.sim.hero, hunter.x - 1.5, hunter.z);
  when.side = t + 1 / STEP;
  go(1, { use: true }); // (F by the hunter: he gives her a task)
  go(STEP - 1);
  assert.ok(me.sim.quests.side.on.length === 1, 'the hunter gave her no task');
  const Q = me.sim.quests.side;
  Q.done.push(Q.on.shift().id); // (handed in)
  when.handed = t + 1 / STEP;
  go(STEP);
  for (const lv of [8, 10]) (setLevel(me.sim, lv), (when['lv' + lv] = t + 1 / STEP), go(STEP));
  when.lv5 = when['noob:boss']; // (the boss's reward is level 5)
  when.came = 0;
  when.noob = 1 / STEP;
  I.leave(me.id);
  S.clock.ms += (STATS.merge + 1) * 1000; // (gone long enough: her sitting has ended)
  const D = S.day(DAY0), F = D.fresh;
  assert.ok(D.players === 1 && F.came === 1 && D.back.came === 0, `one new player, counted once (players ${D.players}, new ${F.came}, back ${D.back.came})`);
  for (const k of STEP_KEYS) {
    const got = F.at[k];
    assert.ok(got && got.length === 1, `the step «${k}» is not counted once: ${JSON.stringify(got)}`);
    assert.ok(near(got[0], Math.round(when[k] * 10) / 10), `the step «${k}» was reached at ${when[k].toFixed(2)} s of play, counted at ${got[0]}`);
  }
  assert.deepEqual(D.kills, { 2: 1 }, 'the two kills two seconds apart are not counted so');
  assert.ok(D.sit.fresh.length === 1 && near(D.sit.fresh[0], t) && D.sit.all.length === 1, `her sitting (${t.toFixed(1)} s, the ship's way in it) is not counted as one: ${JSON.stringify(D.sit)}`);
  assert.ok(!('auto' in F.at), 'the auto-battle is counted, and the server cannot know it');
});

test('one who comes back on another day: counted apart, only the steps she had not reached', () => {
  const S = server(), N = S.rooms.noob, rec = recordOf({ key: keyOf(2) });
  S.store.write(rec, { lvl: 3, xp: 0, quest: { i: 0, got: 0 }, side: { on: [], done: [] } });
  const then = (DAY0 - 3 * DAY) / 1000;
  fs.utimesSync(S.store.file(rec), then, then); // (her record was last written three days ago)
  const p = come(N, 2);
  play(N, p, STEP);
  const drive = LESSONS.find(l => l.id === 'drive');
  lift(p.sim, drive.to);
  play(N, p, STEP);
  const D = S.day();
  assert.ok(D.fresh.came === 0 && D.back.came === 1 && D.players === 1, 'she is counted as new, or not at all');
  assert.deepEqual(D.returns, { '1': 0, '2-6': 1, '7+': 0 }, 'her coming back is not counted by the days since');
  assert.deepEqual(Object.keys(D.back.at).sort(), ['came', 'noob:drive'], `the steps she had reached before are counted today: ${Object.keys(D.back.at)}`);
  assert.ok(near(D.back.at['noob:drive'][0], 1 + 1 / STEP), 'her lesson is not counted in her seconds of play today');
  // (one of level 10 or more who comes back: counted as come back, followed no more)
  const old = recordOf({ key: keyOf(3) });
  S.store.write(old, { lvl: 30, xp: 0, quest: { i: 1, got: 0 }, side: { on: [], done: [] } });
  const long = (DAY0 - 10 * DAY) / 1000;
  fs.utimesSync(S.store.file(old), long, long);
  const q = come(S.rooms.island, 3);
  play(S.rooms.island, q, 10);
  const E = S.day();
  assert.ok(E.returns['7+'] === 1 && E.back.came === 1 && E.players === 2, 'one of level 30 is followed through the funnel, or not counted as come back');
});

test('a player is counted once a day; coming in again soon is one sitting', () => {
  const S = server(), N = S.rooms.noob;
  let p = come(N, 4);
  play(N, p, STEP);
  N.leave(p.id);
  S.clock.ms += 60e3; // (a minute away: a reload, a lost line)
  p = come(N, 4);
  play(N, p, STEP);
  N.leave(p.id);
  S.clock.ms += (STATS.merge + 1) * 1000;
  let D = S.day();
  assert.ok(D.players === 1 && D.fresh.came === 1 && D.fresh.at.came.length === 1, 'she is counted twice');
  assert.deepEqual(D.sit.fresh, [2], 'two minutes of one sitting are not one sitting of 2 s of play');
  p = come(N, 4); // (back long after: another sitting, the same player)
  play(N, p, 3 * STEP);
  N.leave(p.id);
  S.clock.ms += (STATS.merge + 1) * 1000;
  D = S.day();
  assert.ok(D.players === 1 && D.fresh.came === 1, 'coming back the same day counts her again');
  assert.deepEqual(D.sit.fresh, [2, 3], 'the second sitting is not counted apart');
  // (her page, open twice: the room lets the older go, she is the same one)
  const a = come(N, 5), b = come(N, 5);
  play(N, b, 10);
  assert.ok(S.day().players === 2 && a !== b, 'her second page is another player');
});

test('the stream\'s bot and a page with no record are not counted', () => {
  const S = server(), I = S.rooms.island, botRec = recordOf({ key: keyOf(6) });
  I.guard = new BotGuard([botRec]);
  const bot = come(I, 6), none = I.join(() => {}, () => {}, null);
  play(I, bot, 30);
  fell(I, bot), fell(I, none);
  play(I, none, 30);
  const D = S.day();
  assert.ok(bot.bot && D.players === 0 && D.fresh.came === 0 && !Object.keys(D.kills).length, 'the bot or a page with no record is counted');
});

test('a new day: yesterday\'s numbers stay yesterday\'s, today\'s begin anew', () => {
  const S = server(), N = S.rooms.noob;
  S.clock.ms = DAY0 + 14 * 3600e3; // (23:00 UTC)
  const p = come(N, 7);
  play(N, p, STEP);
  S.clock.ms += 2 * 3600e3; // (past midnight, still playing)
  lift(p.sim, LESSONS[0].to);
  play(N, p, STEP);
  N.leave(p.id);
  S.clock.ms += (STATS.merge + 1) * 1000;
  S.stats.flush();
  const was = S.day(DAY0), now = S.day();
  assert.ok(was.fresh.came === 1 && was.fresh.at['noob:walk'] && was.sit.fresh.length === 1, 'her steps past midnight left the day she came in');
  assert.ok(now.day === dayKey(DAY0 + DAY) && now.players === 0 && now.fresh.came === 0, 'the new day begins with yesterday\'s players');
  // (she comes back the next day: her record was written yesterday)
  const y = (S.clock.ms - DAY) / 1000;
  fs.utimesSync(S.store.file(p.record), y, y);
  const q = come(N, 7);
  play(N, q, 10);
  const D = S.day();
  assert.ok(D.players === 1 && D.returns['1'] === 1 && D.back.came === 1 && D.fresh.came === 0, 'coming back the next day is not counted so');
});

test('nothing personal is in the day\'s file', () => {
  const S = server(), I = S.rooms.island, N = S.rooms.noob;
  // (one signed in with her wallet, her browser's record her beginning: what the room is given by net.js)
  const browser = recordOf({ key: keyOf(8) }), wallet = recordOf({ wallet: WALLET, key: keyOf(8) });
  const a = I.join(() => {}, () => {}, wallet, { from: browser, by: 'wallet' }), b = come(N, 9);
  play(I, a, STEP);
  play(N, b, STEP);
  fell(I, a);
  I.leave(a.id), N.leave(b.id);
  S.clock.ms += (STATS.merge + 1) * 1000;
  S.stats.flush();
  const files = fs.readdirSync(path.join(S.dir, 'stats'));
  assert.deepEqual(files, [dayKey(DAY0) + '.json'], `the numbers' folder holds more than the day's file: ${files}`);
  const text = fs.readFileSync(path.join(S.dir, 'stats', files[0]), 'utf8'), o = JSON.parse(text);
  for (const secret of [WALLET, wallet, browser, keyOf(8), keyOf(9), b.record, a.name, b.name, 'Игрок', '127.0.0.1']) assert.ok(!text.includes(secret), 'the file holds a wallet, a record, a key, a name or an address');
  const words = [];
  const walk = v => v && typeof v === 'object' && Object.entries(v).forEach(([k, x]) => (words.push(k), walk(x)));
  walk(o);
  for (const bad of ['ip', 'id', 'sid', 'key', 'who', 'ws']) assert.ok(!words.includes(bad), `the file has a word «${bad}»`);
  for (const bad of ['wallet', 'record', 'addr', 'name', 'session', 'chat']) assert.ok(!words.some(w => w.toLowerCase().includes(bad)), `the file has a word of «${bad}»`);
  assert.ok(!/[0-9a-f]{32}|[1-9A-HJ-NP-Za-km-z]{32}/.test(text), 'the file holds something like a hash or an address');
  assert.ok(readDay(o, o.day), 'the file is not what its reader takes');
});

test('a broken folder of the numbers never stops a room', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stats-test-')), err = console.error, told = [], clock = { ms: DAY0 };
  fs.writeFileSync(path.join(dir, 'stats'), 'a file where the folder should be');
  console.error = (...a) => told.push(a.join(' '));
  try {
    const store = new Players(path.join(dir, 'players')), room = new Room(NOOB_MAP, store);
    room.stats = new Stats(path.join(dir, 'stats'), () => clock.ms);
    const p = come(room, 10);
    for (let i = 0; i < 5; i++) (play(room, p, STEP), (clock.ms += STATS.every * 1000)); // (a write tried every minute)
    fell(room, p);
    play(room, p, 2);
    room.leave(p.id);
    room.stats.close();
    assert.ok(room.tick === 5 * STEP + 2 && p.sim.tick > 0 && !room.players.size, 'the room did not go on');
    const kinds = told.map(t => t.split(':')[0]);
    assert.ok(told.length > 0 && kinds.length === new Set(kinds).size, `a failure is not told, or told again and again: ${told.length}`);
    assert.ok(told.every(t => !t.includes(p.record) && !t.includes(dir)), 'what is told names a player or a folder');
  } finally {
    console.error = err;
  }
  // (a day's file spoiled: put aside, and the day counted anew; the room goes on)
  const S = server(), file = path.join(S.dir, 'stats', dayKey(DAY0) + '.json');
  fs.writeFileSync(file, '{"v":1,"day":"' + dayKey(DAY0) + '","players":"many"');
  const p = come(S.rooms.noob, 11);
  play(S.rooms.noob, p, 10);
  const D = S.day();
  assert.ok(D.players === 1 && fs.readdirSync(path.join(S.dir, 'stats')).some(f => f.includes('.bad-')), 'a spoiled day\'s file is not put aside');
});

test('the days\' sums: how many, the median and the 75th', () => {
  assert.deepEqual(spread([]), [0, null, null]);
  assert.deepEqual(spread([5]), [1, 5, 5]);
  assert.deepEqual(spread([4, 1, 3, 2]), [4, 2, 3]);
  assert.deepEqual(spreadOf({}), [0, null, null]);
  assert.deepEqual(spreadOf({ 2: 2, 10: 2 }), [4, 2, 10], 'two of 2 s and two of 10 s: not a median of 2 s and a 75th of 10 s');
  const S = server(), N = S.rooms.noob;
  for (const [n, s] of [[12, 1], [13, 3]]) {
    const p = come(N, n);
    play(N, p, s * STEP);
    lift(p.sim, LESSONS[0].to);
    play(N, p, 1);
    N.leave(p.id);
  }
  S.clock.ms += DAY; // (the next day: one more)
  const p = come(N, 14);
  play(N, p, 2 * STEP);
  lift(p.sim, LESSONS[0].to);
  play(N, p, 1);
  S.stats.flush();
  const R = report(path.join(S.dir, 'stats'), S.clock.ms), walk = 'noob:walk';
  assert.deepEqual(R.steps.slice(0, 3), ['came', 'noob', LESSON_STEPS[0]], 'the steps are not in the funnel\'s order');
  assert.ok(R.days.length === 2 && R.days[0].day === dayKey(S.clock.ms) && R.week.days === 2 && R.all.days === 2, 'the days are not each there, newest first');
  assert.deepEqual(R.days[1].fresh.steps[walk], [2, 1, 3], 'the first day\'s lesson: not 2 players, median 1 s, 75th 3 s');
  assert.deepEqual(R.week.fresh.steps[walk], [3, 2, 3], 'the week\'s lesson: not 3 players, median 2 s, 75th 3 s');
  assert.ok(R.week.fresh.came === 3 && R.week.players === 3, 'the week does not sum the days');
  assert.ok(!JSON.stringify(R).includes(p.record), 'the page is sent a record');
});

test('the numbers\' page answers only the developer', async () => {
  const S = server(), N = S.rooms.noob, env = { ...process.env };
  S.clock.ms = Date.now(); // (the page asks for the days before the server's own today)
  const p = come(N, 15);
  play(N, p, 10);
  S.stats.flush();
  process.env.DATA = S.dir; // (serve.js dataDir: the numbers are its `stats`)
  const srv = http.createServer(answer);
  await new Promise(done => srv.listen(0, '127.0.0.1', done));
  const at = `http://127.0.0.1:${srv.address().port}`, ask = sid => fetch(at + '/auth/stats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sid }) });
  try {
    const shell = await fetch(at + '/stats'), html = await shell.text();
    assert.ok(shell.status === 200 && html.includes('Цифры игры') && shell.headers.get('cache-control') === 'no-store' && !/\b\d+ из \d+/.test(html), 'the page is not served, or holds numbers itself');
    process.env.PUBLIC = '1'; // (the public server: nobody is the developer but her wallet's session)
    for (const sid of ['local', 'nope', '']) assert.equal((await ask(sid)).status, 403, `a stranger (${sid || 'no session'}) is answered`);
    delete process.env.PUBLIC; // (the developer's own computer: whoever asks is the developer)
    const r = await ask('local'), o = await r.json();
    assert.ok(r.status === 200 && r.headers.get('cache-control') === 'no-store' && o.days.length === 1 && o.days[0].fresh.came === 1, 'the developer is not answered with the day\'s numbers');
    assert.deepEqual(statsNow(process.env, S.clock.ms).days[0].fresh.came, 1);
  } finally {
    srv.close();
    srv.closeAllConnections();
    for (const k of ['DATA', 'PUBLIC']) if (env[k] === undefined) delete process.env[k];
    else process.env[k] = env[k];
  }
});

run();
