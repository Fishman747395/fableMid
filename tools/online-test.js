// The checks of the game online, run in Node with no browser and no socket:  node tools/online-test.js
// The room of the server (server/room.js) is played as it is; the pages' ends (client/link.js) are played against it
// over a made-up network: a delay, its jitter, and now and then a long stall (a lost packet sent again: a WebSocket
// never loses nor reorders a message, it only makes it late). Every number of the network comes from a seeded
// stream: a run is the same every time.
import assert from 'node:assert/strict';
import { TICK, NET, PVP, SLASH, HERO, RIDE } from '../shared/config/core.js';
import { CORE_CAR } from '../shared/config/vehicles.js';
import { carCircles } from '../shared/car.js';
import { FIGHT, MON, SPECIES, TIER, SLOTS, DROPS } from '../shared/config/bestiary.js';
import { ARCHER, SPELL_AT, SPEC_AT } from '../shared/config/classes.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { startOf } from '../shared/map.js';
import { packInput, readInput, readMon, shotsOf, PROTOCOL } from '../shared/protocol.js';
import { need, killXp, gainXp, setLevel, opens } from '../shared/progress.js';
import { BANDS, KEEP } from '../shared/config/progress.js';
import { Room } from '../server/room.js';
import { Players } from '../server/players.js';
import { Link } from '../client/link.js';
import { pvpOf } from '../shared/rivals.js';
import { BotGuard } from '../server/bot-guard.js';
import { recordOf } from '../server/players.js';
import { AUTOPILOT, BOT_GUARD } from '../shared/config/autopilot.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { W, test, input, run, X0, Z0 } from './lib/creatures.js';
import { EAST, put, bare, roomOf, steps, duel, levelled, heroSent } from './lib/online.js';
import './lib/three.js'; // ('three' as the page names it: her page's drawing of what lies, below)

const THREE = await import('three');
const { DropsView } = await import('../client/drops-view.js');
const { HEAT } = await import('../client/fx-parts.js');

const rngOf = i => { let k = i; return () => ((k = (k * 7 + 3) % 11) / 11); }; // (a made-up luck for a thing's numbers: the same at each call)
const shoot = (h, at) => input({ attack: true, aim: Math.atan2(at.x - h.x, at.z - h.z) });
// (a fight between players needs both to have PvP on: rivals.js stepPvp; off as they come in)
const pvpOn = ps => ps.forEach(p => (pvpOf(p.sim).on = true));
const both = (A, B, pages) => pvpOn(pages.map(c => c.p)); // (a duel's start: duel() in tools/lib/online.js)

// ---- the room ----
test('a player comes in: her number, her name, the protocol; her game is the arena (no street, no creatures of its own) on the shared map, she is safe a while, and the room takes no more than NET.players', () => {
  const { room, ps, got } = roomOf(NET.players);
  assert.deepEqual(got[0][0], { t: 'hi', v: PROTOCOL, id: 1, name: 'Игрок 1', kept: '' });
  const sim = ps[0].sim;
  assert.ok(sim.world === W && !sim.cars.length && !sim.car && !sim.dummies.length && !sim.monsters.packs.length && sim.life === Infinity, 'her game is not the arena');
  assert.ok(sim.hero.cls === 'archer' && sim.hero.safe === FIGHT.safe, 'she does not come as an archer, safe');
  const no = [];
  assert.equal(room.join(m => no.push(m)), null, 'the room took one more than it may');
  assert.deepEqual(no, [{ t: 'no', why: 'full' }]);
  // (a game alone is still the game alone: the map is shared, nothing of the arena's leaks into it)
  const alone = new Sim(W);
  assert.ok(alone.cars.length > 100 && alone.monsters.packs.length > 10 && alone.hero.cls === 'blade', 'the game alone has changed');
});

test('her keys from the wire: what is not keys is refused (no number, a way too long, an unknown spell), and the same numbers come out at both ends', () => {
  const ok = packInput(7, input({ mx: 0.6, mz: -0.8, aim: 7.5, attack: true, run: true, spell: 'rain' }));
  const k = readInput(ok);
  assert.ok(k && k.seq === 7 && k.inp.attack && k.inp.run && !k.inp.jump && k.inp.spell === 'rain' && Math.abs(k.inp.aim - Math.atan2(Math.sin(7.5), Math.cos(7.5))) < 1e-4, 'good keys are not read back');
  assert.deepEqual(readInput(packInput(7, k.inp)), k, 'keys read and sent again are other keys');
  // (her pedals: a key is down or not)
  const drive = readInput(packInput(9, input({ throttle: -1, steer: 1, handbrake: true }))).inp, coast = readInput(packInput(9, input({ throttle: 1, steer: -1 }))).inp;
  assert.ok(drive.throttle === -1 && drive.steer === 1 && drive.handbrake && coast.throttle === 1 && coast.steer === -1 && !coast.handbrake && k.inp.throttle === 0 && k.inp.steer === 0, 'her pedals do not come through the wire');
  assert.ok(readInput(packInput(8, input({ roll: 1 }))).inp.roll === 1 && readInput(packInput(8, input({ roll: -1 }))).inp.roll === -1 && k.inp.roll === 0, 'her roll\'s side does not come through the wire');
  // (her aim's slope: the same number at both ends; up or down, never more than straight up)
  const up = readInput(packInput(9, input({ tilt: 0.42 }))).inp;
  assert.ok(Math.abs(up.tilt - 0.42) < 1e-4 && k.inp.tilt === 0, 'her aim\'s slope does not come through the wire');
  const bad = [null, 'x', [], [7, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [7.5, 0, 0, 0, 0, 0, 0], [7, NaN, 0, 0, 0, 0, 0], [7, 0, Infinity, 0, 0, 0, 0], [7, 9, 0, 0, 0, 0, 0], [7, 0, 0, 99, 0, 0, 0],
    [7, 0, 0, 0, 2, 0, 0], [7, 0, 0, 0, NaN, 0, 0], [7, 0, 0, 0, 0, 32768, 0], [7, 0, 0, 0, 0, -1, 0], [7, 0, 0, 0, 0, 0, 'fly'], [7, 0, 0, 0, 0, 0, '__proto__'], [7, '1', 0, 0, 0, 0, 0]];
  for (const a of bad) assert.equal(readInput(a), null, `refused not: ${JSON.stringify(a)}`);
  // (what she asks of her bag: a number after her keys; one that asks nothing the game knows is refused)
  for (const ask of [{ do: 'wear', i: 0 }, { do: 'off', i: 5 }, { do: 'drop', i: 29 }, { do: 'dropWorn', i: 2 }, { do: 'enchant', i: 7 }, { do: 'enchantWorn', i: 1 }, { do: 'salvage', i: 29 }, { do: 'salvageUnder', i: 3 }, { do: 'lock', i: 0 }, { do: 'way', i: 8 }]) assert.deepEqual(readInput(packInput(3, input({ bag: ask }))).inp.bag, ask, `her bag's ${ask.do} does not come through the wire`);
  assert.equal(k.inp.bag, null);
  for (const word of [-1, 1.5, 10 * 64, NaN, Infinity]) assert.equal(readInput([7, 0, 0, 0, 0, 0, 0, word]), null, `refused not: her bag asked ${word}`);
});

test('the room steps her by her keys in their order: keys that come again are dropped, too many waiting are cut to the newest; late, her game waits for them and catches up; never more steps than the room\'s time; none come at all: she stands', () => {
  const { room, ps } = roomOf(1), p = ps[0], h = p.sim.hero;
  put(h, X0, Z0);
  room.input(p, [packInput(1, input({ mx: 1 })), packInput(2, input({ mx: 1 })), packInput(2, input({ mz: 1 })), packInput(1, input({ mz: 1 }))]);
  assert.deepEqual(p.keys.map(k => k.seq), [1, 2], 'keys that came again were taken');
  room.step();
  assert.ok(p.ack === 1 && p.sim.tick === 1 && h.vx > 0 && h.vz === 0, 'she was not stepped by her first keys, once');
  room.step();
  // (her keys late: she waits, then catches up one step more a step, never past the room's time)
  const tick = p.sim.tick;
  steps(room, [], NET.hold - 1);
  assert.equal(p.sim.tick, tick, 'her game was stepped by keys she did not press');
  room.input(p, Array.from({ length: 50 }, (_, i) => packInput(3 + i, input({ mx: 1 }))));
  assert.ok(p.keys.length === NET.queue.most && p.keys.at(-1).seq === 52, 'too many keys wait, or the newest were dropped');
  room.step();
  assert.equal(p.sim.tick, tick + 1 + NET.catchUp, 'her game did not catch up');
  steps(room, [], 20);
  assert.equal(p.sim.tick, room.tick, 'her game is not at the room\'s time');
  // (a page that sends keys too fast: one step a step all the same)
  for (let i = 0; i < 5; i++) room.input(p, [packInput(p.seq + 1, input({ mx: 1 })), packInput(p.seq + 2, input({ mx: 1 }))]), room.step();
  assert.equal(p.sim.tick, room.tick, 'more steps than the room\'s time');
  // (no keys come at all: after NET.hold steps she stands, and her time goes on)
  steps(room, [], 60);
  assert.ok(Math.abs(h.vx) < 0.01 && p.sim.tick >= room.tick - NET.hold, 'with no keys she did not stop, or her time stopped');
});

test('who presses nothing for NET.idle s gives her place up (a tab left open must not hold it): told why, let go, out of the room; who plays stays', () => {
  const { room, ps, got } = roomOf(2), closed = [], idle = NET.idle;
  NET.idle = 300; // (the rule, played in fewer steps than the real hour)
  ps.forEach((p, j) => (p.close = () => closed.push(j)));
  steps(room, ps, Math.ceil(NET.idle / TICK) + 2, (j, i) => (j === 1 && i % 600 === 0 ? input({ jump: true }) : NO_INPUT));
  NET.idle = idle;
  assert.deepEqual(closed, [0], 'not the idle one was let go');
  assert.ok(!room.players.has(ps[0].id) && room.players.has(ps[1].id), 'the idle one is still in the room, or the other is not');
  assert.deepEqual(got[0].at(-1), { t: 'no', why: 'idle' }, 'she was not told why');
});

test('an arrow of one player hits another: her share of its blow (PVP.dmg), dealt in the struck one\'s game; the striker and everyone are told where it landed', () => {
  const { room, ps, got } = roomOf(3), [a, b] = ps, A = a.sim.hero, B = b.sim.hero;
  pvpOn(ps);
  put(A, X0, Z0);
  put(B, X0 + 15, Z0);
  put(ps[2].sim.hero, X0, Z0 + 30);
  steps(room, ps, 60, (j, i) => (j === 0 && i === 0 ? shoot(A, B) : NO_INPUT));
  const full = a.sim.loot.hpMax, eye = 1 + ARCHER.eye.k * Math.max(0, Math.min(1, (15 - B.r - ARCHER.eye.from) / (ARCHER.eye.full - ARCHER.eye.from)));
  const took = full - B.hp, want = SLASH.dmg * ARCHER.shot.dmg * PVP.dmg; // (her bow's blow with nothing on her)
  assert.ok(took > want * 0.99 && took < want * eye * 1.01, `she took ${took.toFixed(1)}, not ~${want.toFixed(1)}`);
  assert.ok(a.sim.monsters.hits.length === 1 && a.sim.monsters.hits[0].kind === 'arrow' && !a.sim.archer.arrows.length, 'the striker was not told, or the arrow flew on');
  const seen = got.map(list => list.flatMap(m => m.hits || []));
  assert.ok(seen.every(h => h.length === 1 && h[0].who === a.id && Math.abs(h[0].dmg - took) < 1e-9), 'not everyone was told of the blow, or told wrong');
});

test('a roll takes her out of another player\'s arrow: she rolls aside as it is loosed, and it flies by', () => {
  const { room, ps } = roomOf(2), [a, b] = ps, A = a.sim.hero, B = b.sim.hero;
  put(A, X0, Z0);
  put(B, X0 + 15, Z0);
  steps(room, ps, 60, (j, i) => (i > 0 ? NO_INPUT : j === 0 ? shoot(A, B) : input({ roll: 1, aim: EAST })));
  assert.ok(B.hp === b.sim.loot.hpMax && Math.abs(B.z - Z0) > 4 && !a.sim.monsters.hits.length, 'she rolled and was hit all the same, or did not roll');
});

test('one player fells another: the fall is told to both, by name; she rises at the portals after FIGHT.down s, whole and safe; nothing hurts her meanwhile', () => {
  const { room, ps, got } = roomOf(2), [a, b] = ps, A = a.sim.hero, B = b.sim.hero;
  pvpOn(ps);
  put(A, X0, Z0);
  put(B, X0 + 10, Z0);
  B.hp = 20;
  steps(room, ps, 40, (j, i) => (j === 0 && i === 0 ? shoot(A, B) : NO_INPUT));
  assert.ok(B.dead > 0 && B.hp === 0, 'she did not fall');
  const news = k => got[k].flatMap(m => m.news || []).map(e => e.kind);
  assert.ok(news(1).includes('died') && news(1).includes('slainBy') && news(0).includes('slew'), `the fall was not told: ${news(1)} / ${news(0)}`);
  assert.equal(got[1].flatMap(m => m.news || []).find(e => e.kind === 'slainBy').name, 'Игрок 1');
  // (fallen, nothing hurts her: a second arrow flies through her)
  steps(room, ps, 40, (j, i) => (j === 0 && i === 0 ? shoot(A, B) : NO_INPUT));
  assert.ok(B.hp === 0 && a.sim.monsters.hits.length === 1, 'a fallen one was struck');
  steps(room, ps, Math.ceil(FIGHT.down / TICK));
  const at = startOf(W);
  assert.ok(!B.dead && B.hp === b.sim.loot.hpMax && B.safe > 0 && Math.hypot(B.x - at.x, B.z - at.z) < 5, 'she did not rise at the portals, whole and safe');
});

test('who has just come, or just risen, is safe until her own blow; two players cannot stand in one place', () => {
  const { room, ps } = roomOf(2), [a, b] = ps, A = a.sim.hero, B = b.sim.hero;
  pvpOn(ps);
  put(A, X0, Z0);
  put(B, X0 + 12, Z0);
  B.safe = FIGHT.safe;
  steps(room, ps, 40, (j, i) => (j === 0 && i === 0 ? shoot(A, B) : NO_INPUT));
  assert.ok(B.hp === b.sim.loot.hpMax && B.safe > 0, 'a safe one was hurt');
  steps(room, ps, 40, (j, i) => (j === 1 && i === 0 ? shoot(B, A) : NO_INPUT));
  assert.ok(B.safe === 0 && A.hp < a.sim.loot.hpMax, 'her own blow did not end her peace, or did not land');
  // (both walk into each other)
  put(A, X0, Z0);
  put(B, X0 + 3, Z0);
  steps(room, ps, 90, j => input({ mx: j ? -1 : 1 }));
  assert.ok(Math.hypot(A.x - B.x, A.z - B.z) > (A.r + B.r) * 0.9, 'two players stand in each other');
  // (two who come in at one moment come in a step apart, and stand where they came)
  const two = roomOf(2), [C, D] = two.ps.map(q => q.sim.hero), at = { ...C }, by = { ...D };
  assert.ok(Math.abs(Math.hypot(C.x - D.x, C.z - D.z) - NET.entry) < 1e-9, 'two who came in together did not come in a step apart');
  steps(two.room, two.ps, 120);
  assert.ok(Math.hypot(C.x - at.x, C.z - at.z) < 1e-9 && Math.hypot(D.x - by.x, D.z - by.z) < 1e-9, 'two who came in together were moved');
  // (two at one place to a hair, as two who rise at one moment are: they step apart, and are not pushed across the map together)
  put(D, C.x, C.z);
  steps(two.room, two.ps, 120);
  assert.ok(Math.hypot(C.x - D.x, C.z - D.z) > C.r && Math.hypot(C.x - at.x, C.z - at.z) < 2 && Math.hypot(D.x - at.x, D.z - at.z) < 2, 'two at one place did not step apart, or slid away');
});

// ---- the pages against the room, over a network (tools/lib/online.js) ----
// where to shoot at another: ahead of where she is seen, by her run (the draw and the arrow's flight take time)
function ahead(me, other) {
  if (!other) return 0;
  const o = other.at, h = other.view.hero, lead = ARCHER.shot.cast * ARCHER.shot.at + Math.hypot(o.x - me.x, o.z - me.z) / ARCHER.shot.speed;
  return Math.atan2(o.x + h.vx * lead - me.x, o.z + h.vz * lead - me.z);
}
// keys: both run to and fro across the runway and shoot at the other; the first page also leaps and jumps
const fight = (me, other, t, first) => {
  const turn = Math.floor(t / 1700) % 2 ? 1 : -1, act = Math.floor(t / 16.7);
  return input({ mz: turn, mx: first ? 0.3 : -0.3, run: true, attack: !!other && act % 20 === 0, aim: ahead(me, other), jump: first && act % 97 === 0, spell: first && act % 400 === 200 ? 'leap' : null });
};
// keys: in turns of 3 s one stands and shoots while the other runs across her aim, one way the whole turn (the next
// time the other way)
const strafe = (me, other, t, first) => {
  const turn = Math.floor(t / 3000), shoots = (turn % 2 === 0) === first;
  if (shoots) return input({ attack: !!other && t % 3000 > 300 && t % 600 < 40, aim: ahead(me, other) });
  return input({ mz: Math.floor(turn / 2) % 2 ? 1 : -1, run: true });
};

test('over a fair network (40 ms, 10 ms of jitter) each page foresees her own game exactly: not one correction in 20 s of a running, jumping, shooting fight; and the other is drawn where the room had her', () => {
  const { pages, A, B } = duel(20, { base: 40, jitter: 10 }, fight, 7, () => {}, bare(), both);
  const [a, b] = pages;
  assert.ok(a.link.id && b.link.id && a.link.stats.snaps > 350, 'the pages were not let in, or got few snapshots');
  assert.equal(a.link.stats.fixes + b.link.stats.fixes, 0, `the server put a page right ${a.link.stats.fixes + b.link.stats.fixes} times (by ${Math.max(a.link.stats.fixMax, b.link.stats.fixMax).toFixed(2)} m at most)`);
  assert.ok(A.hp < a.p.sim.loot.hpMax && B.hp < b.p.sim.loot.hpMax && a.link.sim.monsters.hits.length > 0, 'nobody was hit, or the striker was not told');
  // (her page's health is the room's)
  assert.ok(Math.abs(a.link.sim.hero.hp - A.hp) < 5, 'her page does not know her health');
  const worst = Math.max(...a.drawn), mean = a.drawn.reduce((s, d) => s + d, 0) / a.drawn.length;
  assert.ok(a.drawn.length > 1000 && mean < 0.3 && worst < 1.5, `the other is drawn off where the room had her: ${mean.toFixed(2)} m on the mean, ${worst.toFixed(2)} m at worst`);
  assert.ok(Math.abs(a.link.stats.q - NET.queue.aim) <= 2, `her keys waiting on the server: ${a.link.stats.q}`);
});

test('over a bad network (120 ms, 60 ms of jitter, a stall of 250 ms in 2% of messages) the pages are put right only after the stalls, by little, and come back to the room\'s game: no drift', () => {
  const { pages, A, B } = duel(20, { base: 120, jitter: 60, stall: 0.02 }, fight, 7, () => {}, bare(), both);
  const [a, b] = pages;
  assert.ok(a.link.stats.snaps > 300, 'the pages got few snapshots');
  for (const c of pages) assert.ok(c.link.stats.fixes < 40 && c.link.stats.fixMax < 2, `a page was put right ${c.link.stats.fixes} times in 20 s, by ${c.link.stats.fixMax.toFixed(2)} m at most`);
  // (the end: nobody presses anything for 2 s; then a page's game is the room's)
  const rest = duel(22, { base: 120, jitter: 60, stall: 0.02 }, (me, other, t, first) => (t < 20000 ? fight(me, other, t, first) : input({ aim: 0 })), 7, () => {}, bare(), both);
  for (const [c, h] of [[rest.pages[0], rest.A], [rest.pages[1], rest.B]]) {
    const off = Math.hypot(c.link.sim.hero.x - h.x, c.link.sim.hero.z - h.z);
    assert.ok(off < 0.01, `a page stays ${off.toFixed(2)} m off the room's game`);
  }
  assert.ok(A.hp < a.p.sim.loot.hpMax || B.hp < b.p.sim.loot.hpMax, 'nobody was hit');
});

test('her blows meet the others where her page drew them (the server puts them back there, NET.rewind): of what her page saw her arrows strike, running across her aim, the server agrees on nearly all', () => {
  // (her page's own arrows that met another as she played: not as her keys were played again over the server's word)
  const seen = new Map();
  const count = c => {
    const R = c.link.sim.monsters, damage = R.damage.bind(R);
    R.damage = (m, ...more) => (Object.hasOwn(c.link.sim, 'tell') || seen.set(c, (seen.get(c) || 0) + 1), damage(m, ...more));
  };
  const { pages, room } = duel(20, { base: 60, jitter: 15 }, strafe, 5, count, bare(), both);
  for (const c of pages) {
    const mine = c.link.sim.monsters.struck, saw = seen.get(c) || 0;
    assert.ok(saw > 10 && mine >= saw * 0.85 && mine <= saw * 1.1, `her page saw ${saw} arrows strike, the server dealt ${mine}`);
  }
  assert.ok(room.players.size === 2);
});

test('the same keys over the same network give the same game (what a test of the wire needs: seeded, no clock)', () => {
  const game = () => {
    const { A, B, pages } = duel(6, { base: 80, jitter: 40, stall: 0.03 }, fight, 11);
    return JSON.stringify([A, B, pages.map(c => [c.link.sim.hero, c.link.stats])]);
  };
  assert.equal(game(), game());
});

// ---- a hidden tab, a slow line: skipped, never shut out ----
test('a hidden tab is sent no snapshots and is not shut out; its pings are not counted (a ping is the line\'s time, taken as it comes back); seen again, her page has the room\'s game at once', () => {
  const sleep = [6000, 16000], at = [];
  const room = bare(), watch = c => {
    if (at.length) return; // (the first page's)
    const send = c.p.send;
    c.p.send = m => (m.t === 's' && at.push(room.tick), send(m));
    at.push(-1);
  };
  const { pages, A } = duel(20, { base: 40, jitter: 10, sleep }, fight, 7, watch, room);
  const [a] = pages, step = ms => ms / 1000 / TICK, heard = step(sleep[0]) + 6; // (the server hears she is hidden by then: 50 ms and a frame)
  const asleep = at.filter(k => k > heard && k < step(sleep[1]));
  assert.ok(!asleep.length && at.filter(k => k > step(sleep[0]) && k <= heard).length <= 3, `a hidden page was sent ${asleep.length} snapshots`);
  assert.ok(room.players.has(a.p.id) && !a.link.why && at.filter(k => k > step(sleep[1])).length > 70, 'a hidden page was shut out, or not sent snapshots once seen again');
  // (seen again: the newest snapshot her page has is the room's of a moment ago, and she is where the room has her)
  assert.ok(Math.max(...a.behind.slice(-60)) <= 12 && Math.hypot(a.link.sim.hero.x - A.x, a.link.sim.hero.z - A.z) < 2, `seen again, her page is ${Math.max(...a.behind.slice(-60))} steps behind the room`);
  const most = Math.max(...a.pings);
  assert.ok(a.pings.length > 8 && most <= 2 * (40 + 10) + 2 && a.link.stats.rtt > 70 && a.link.stats.rtt <= 2 * (40 + 10) + 2, `her ping: ${a.link.stats.rtt.toFixed(0)} ms shown, ${most} ms at most (the line: 80..100 ms)`);
});

test('over a slow line (it carries less than the snapshots) the server skips her snapshots and never piles them up: she stays in, her game comes in steps, never much more than a second behind (sent all, she would fall further and further behind)', () => {
  const run = () => duel(20, { base: 40, jitter: 10, down: { rate: 4 } }, fight); // (4 kB a second to the pages)
  const { pages, room } = run(), [a, b] = pages, was = NET.window;
  // (who has the line can hold up to what it carries in its time there and back and NET.window: no more)
  for (const c of pages) {
    const late = Math.max(...c.behind.slice(c.behind.length / 4));
    assert.ok(room.players.has(c.p.id) && !c.link.why && c.link.stats.snaps > 40 && late < 1.25 / TICK, `a page is ${late} steps behind the room over a slow line, with ${c.link.stats.snaps} snapshots`);
    assert.ok(c.p.ack >= c.link.seq - 60, `her keys are not taken: ${c.p.ack} of ${c.link.seq}`);
  }
  NET.window = Infinity; // (sent every snapshot, as before)
  try {
    const all = run().pages[0].behind;
    assert.ok(all.at(-1) > 5 / TICK && all.at(-1) > all[all.length >> 1], `sent every snapshot, a page over a slow line is only ${all.at(-1)} steps behind: the test proves nothing`);
    console.log(`      (over a line of 4 kB/s: ${Math.max(...a.behind.slice(a.behind.length / 4))} and ${Math.max(...b.behind.slice(b.behind.length / 4))} steps behind at worst; sent every snapshot: ${all.at(-1)} at the end)`);
  } finally {
    NET.window = was;
  }
});

test('a page skipped (what was sent her has not gone, or her line holds what it carries) is sent, once ready, one that brings all that changed meanwhile: her game, the other, a creature, the blows near her and the news; her page fed what she was sent has the room\'s game', () => {
  const room = bare(), got = [];
  let busy = false;
  const p = room.join(m => got.push(JSON.parse(JSON.stringify(m))), () => {}, null, { busy: () => busy }), q = room.join(() => {}), ps = [p, q];
  pvpOn(ps);
  put(p.sim.hero, X0, Z0);
  put(q.sim.hero, X0 + 12, Z0, -EAST);
  const wolf = room.herd.add('wolf', X0 + 6, Z0 + 20, home(X0 + 6, Z0 + 20));
  steps(room, ps, 30);
  const n = got.length;
  busy = true;
  room.join(() => {}); // (one comes in meanwhile: she is told)
  steps(room, ps, 90, (j, i) => (j === 1 ? (i === 0 ? shoot(q.sim.hero, p.sim.hero) : input({ mz: 1 })) : input({ mx: 1 })));
  assert.equal(got.length, n, 'a busy page was sent snapshots');
  busy = false;
  steps(room, ps, NET.snap);
  const s = got.at(-1);
  assert.ok(got.length === n + 1 && s.hits.some(b => b.who === q.id) && s.news.some(e => e.kind === 'joined'), 'once ready she was not told the blow that landed on her meanwhile, or who came in');
  // (her keys say which she has had, as they come: how quick her line is, and how many it carries, is seen; then they
  // say she has had none newer: she is sent no more than her line carries in its time there and back and NET.window)
  const say = (n, k) => {
    for (let i = 0; i < n; i++) {
      room.input(p, [packInput(p.seq + 1, NO_INPUT)], room.tick, [k ?? got.at(-1).k, room.tick]);
      room.input(q, [packInput(q.seq + 1, NO_INPUT)]);
      room.step();
    }
  };
  say(60);
  const k0 = got.at(-1).k, line = Math.min(...p.probes) + NET.window;
  say(90, k0);
  const more = got.filter(m => m.t === 's' && m.k > k0).length;
  assert.ok(p.probes.length && more >= 1 && more <= line / NET.snap + 1, `a page behind was sent ${more} snapshots`);
  const k1 = got.at(-1).k;
  say(NET.snap);
  assert.ok(got.at(-1).k > k1, 'a page that caught up was not sent the next');
  const page = new Link(new Sim(W), () => {});
  page.take({ t: 'hi', v: PROTOCOL, id: p.id, name: p.name, kept: '' });
  for (const m of got.filter(m => m.t === 's')) page.take(m);
  const other = page.theirs.get(q.id).hero, beast = page.snaps.at(-1).all.get(-wolf.id);
  assert.equal(JSON.stringify(page.base.hero), JSON.stringify(p.sim.hero), 'her page does not have her game exactly as the room has it');
  assert.ok(Math.abs(other.x - q.sim.hero.x) < 1e-3 && Math.abs(other.z - q.sim.hero.z) < 1e-3 && Math.abs(beast.x - wolf.x) < 0.01 && Math.abs(beast.z - wolf.z) < 0.01, 'her page does not have the other, or the wolf, where the room has them');
});

test('a snapshot is light: in a fight of NET.players by a pack, of each player only what has changed and is drawn (to a millimetre), of her own game what has changed (exactly): ~3 times lighter than the whole; her page builds the whole again', () => {
  const { room, ps, got } = roomOf(NET.players, true), [p] = ps, sites = room.herd.packs.filter(o => o.city !== 'show'), before = [];
  levelled(ps);
  ps.forEach((o, i) => (put(o.sim.hero, sites[0].x + 6 + (i % 4) * 3, sites[0].z + Math.floor(i / 4) * 3), (o.sim.hero.safe = 0)));
  // (what the snapshot would have been, whole, as it was sent before: every hero whole, as it is)
  const send = p.send;
  p.send = m => {
    if (m.t === 's') {
      const list = [...room.players.values()];
      const me = { tick: p.sim.tick, hero: p.sim.hero, archer: shotsOf(p.sim), ride: p.sim.garage.state() };
      const them = list.filter(o => o !== p).map(o => ({ id: o.id, name: o.name, max: o.sim.loot.hpMax, hero: o.sim.hero, archer: shotsOf(o.sim), car: o.rides.at(-1).car, ev: o.ev }));
      before.push(JSON.stringify({ ...m, me, them }));
    }
    send(m);
  };
  const keys = (j, i) => input({ mx: Math.sin(i / 30 + j), mz: Math.cos(i / 30 + j), attack: i % 10 === j % 10, aim: (i + j) * 0.7, spell: i % 300 === j ? 'rain' : null });
  steps(room, ps, 600, keys);
  const after = got[0].filter(m => m.t === 's').map(m => JSON.stringify(m)).slice(20), whole = before.slice(20);
  const mean = (list, f = m => m.length) => list.reduce((s, m) => s + f(m), 0) / list.length, zip = m => zlib.deflateRawSync(m).length;
  const now = mean(after), was = mean(whole);
  console.log(`      (a snapshot in a fight of ${NET.players}: ${now.toFixed(0)} bytes, ${mean(after, zip).toFixed(0)} deflated; whole, as it was sent before: ${was.toFixed(0)}, ${mean(whole, zip).toFixed(0)} deflated)`);
  assert.ok(now * 2.5 < was && now < 6000, `a snapshot in a fight: ${now.toFixed(0)} bytes, whole ${was.toFixed(0)}`);
  const page = new Link(new Sim(W), () => {});
  page.take({ t: 'hi', v: PROTOCOL, id: p.id, name: p.name, kept: '' });
  for (const m of got[0]) if (m.t === 's') page.take(m);
  assert.equal(JSON.stringify(page.base.hero), JSON.stringify(p.sim.hero), 'her page does not have her game exactly');
  for (const o of ps.slice(1)) {
    const h = page.theirs.get(o.id).hero, H = o.sim.hero;
    const off = ['x', 'y', 'z', 'yaw', 'hp', 'swing', 'dead'].filter(k => !(Math.abs(h[k] - H[k]) <= 5e-4));
    assert.ok(!off.length && h.cls === H.cls && h.lvl === H.lvl, `her page has player ${o.id} not as the room has her: ${off.map(k => `${k} ${h[k]} for ${H[k]}`).join(', ')}`);
  }
});

// ---- the room's creatures ----
const home = (x, z) => ({ home: { x, z } });
// the creature of a number, as a page was last sent it (the room's word of it), or undefined: never sent, or gone
function sentOf(list, id) {
  let m;
  for (const s of list) {
    if (s.t !== 's') continue;
    for (const a of s.mons) if (a[0] === -id) m = readMon(a);
    if (s.gone.includes(-id)) m = undefined;
  }
  return m;
}

test('the room\'s creatures are the game alone\'s: the same packs of the same kinds at the same places; only the packs near a player live; a player\'s game holds those in her sight as bodies, never to be tamed', () => {
  const { room, ps } = roomOf(2, true), solo = new Sim(W).monsters.packs, H = room.herd;
  levelled(ps); // (every tier is there for them, as in a game alone with no levels)
  ps.forEach((p, i) => put(p.sim.hero, W.home.start.x + 3 * i, W.home.start.z, W.home.start.yaw)); // (on Warsaw's square, where the show and a pack stand: the game came in there before МИД)
  const face = packs => packs.map(p => [p.city, p.kind, p.size, p.x, p.z, p.members.map(m => [m.x, m.z])]);
  assert.deepEqual(face(H.packs), face(solo), 'the room\'s packs are not the game alone\'s');
  const far = H.packs.find(p => Math.hypot(p.x - X0, p.z - Z0) > 1500), was = JSON.stringify(far.members);
  steps(room, ps, 120);
  const h = ps[0].sim.hero, bodies = ps[0].sim.monsters.near.filter(m => m.id < 0);
  // (those of the packs within MON.wake of a player: on the square, the show, the pack that waits there, the nearest of the parks')
  const by = p => ps.some(q => Math.abs(p.x - q.sim.hero.x) <= MON.wake && Math.abs(p.z - q.sim.hero.z) <= MON.wake), awake = H.packs.filter(by).reduce((n, p) => n + p.members.length, 0);
  assert.ok(H.near.length === awake && awake >= 22 && H.near.every(m => Math.abs(m.x - h.x) < MON.wake + 60 && Math.abs(m.z - h.z) < MON.wake + 60), `the creatures that live: ${H.near.length} of ${awake}`);
  assert.equal(JSON.stringify(far.members), was, 'a pack far from everybody was stepped');
  assert.ok(bodies.length >= 18 && bodies.every(m => m.shared && Math.abs(m.x - h.x) <= NET.sight && Math.abs(m.z - h.z) <= NET.sight), `her game holds ${bodies.length} creatures`);
  bodies[0].hp = 1;
  ps[0].sim.loot.cards[bodies[0].kind] = 1; // (a card of its kind: no other reason keeps her from it)
  assert.equal(ps[0].sim.pet.tameable(), null, 'a creature of the room can be tamed');
  // (a player comes near the far pack: it lives)
  put(ps[1].sim.hero, far.x + 30, far.z);
  steps(room, ps, 2);
  assert.ok(far.members.every(m => H.near.includes(m)), 'a pack with a player by it does not live');
});

test('two players strike one wolf: it is one wolf, with one health for the room and both pages; it goes for whoever struck it last; who fells it is told', () => {
  const { room, ps, got } = roomOf(2), [a, b] = ps, A = a.sim.hero, B = b.sim.hero, H = room.herd;
  put(A, X0, Z0);
  put(B, X0 + 40, Z0, -EAST);
  const wolf = H.add('wolf', X0 + 20, Z0, home(X0 + 20, Z0));
  steps(room, ps, 30);
  assert.ok(wolf.foe === null && wolf.hp === wolf.max, 'a wolf with nobody within its sight is after somebody');
  steps(room, ps, 60, (j, i) => (j === 1 && i === 0 ? shoot(B, wolf) : NO_INPUT));
  const first = wolf.max - wolf.hp;
  assert.ok(first > 0 && wolf.foe === b.id && wolf.x > X0 + 21, `struck by the second player, it took ${first} and goes for ${wolf.foe}`);
  steps(room, ps, 80, (j, i) => (j === 0 && i === 0 ? shoot(A, wolf) : NO_INPUT));
  assert.ok(wolf.max - wolf.hp > first * 1.5 && wolf.foe === a.id, `the first player's arrow did not strike the same wolf (it has ${wolf.hp}), or it does not go for her now (${wolf.foe})`);
  for (const list of got) assert.equal(sentOf(list, wolf.id).hp, Math.round(wolf.hp * 10) / 10, 'a page was sent another health');
  // (each striker's game is told where her blow landed, and what it took: no player's share)
  const full = SLASH.dmg * ARCHER.shot.dmg, mine = a.sim.monsters.hits.filter(x => x.kind === 'arrow');
  assert.ok(mine.length === 1 && mine[0].dmg > full * 0.99 && mine[0].by === 'hero' && b.sim.monsters.hits.some(x => x.kind === 'arrow'), 'a striker was not told of her blow, or it was a player\'s share');
  wolf.hp = 1;
  steps(room, ps, 40, (j, i) => (j === 0 && i === 0 ? shoot(A, wolf) : NO_INPUT));
  const news = k => got[k].flatMap(m => m.news || []).filter(e => e.kind === 'felled');
  assert.ok(wolf.dead > 0 && news(0).length === 1 && news(0)[0].name === SPECIES.wolf.name && !news(1).length, 'the wolf did not fall, or not the one who felled it was told');
  assert.ok(sentOf(got[1], wolf.id).dead, 'the other page does not know it lies');
});

test('a creature thrown by a player\'s blow is thrown in the room (her plunge, every class\'s): it flies, lands and lies there; both pages are sent its flight, and the same place it lands at', () => {
  const { room, ps, got } = roomOf(2), [a] = ps, A = a.sim.hero, H = room.herd;
  put(A, X0, Z0);
  put(ps[1].sim.hero, X0 + 30, Z0, -EAST);
  const wolf = H.add('wolf', X0 + 2.5, Z0, { ...home(X0 + 2.5, Z0), hp: 100 });
  wolf.dmg = 0;
  steps(room, ps, 10);
  // (she jumps, and strikes as she falls: a plunge; the steps one by one, until the wolf has come down)
  let pressed = false, flew = false, landed = null;
  for (let i = 0; i < 240 && !landed; i++) {
    steps(room, ps, 1, j => (j !== 0 ? NO_INPUT : i === 0 ? input({ jump: true, aim: EAST }) : !pressed && A.air && A.vy <= 0 ? ((pressed = true), input({ attack: true, aim: EAST })) : NO_INPUT));
    if (wolf.knock && wolf.knock.air && wolf.lift > 0.5) flew = true;
    if (flew && !wolf.knock) landed = { x: wolf.x, z: wolf.z };
  }
  assert.ok(pressed && flew && landed && wolf.down > 0 && landed.x > X0 + 4, `her plunge did not throw the wolf in the room (it flew: ${flew}, it is at ${wolf.x.toFixed(2)})`);
  steps(room, ps, 2 * NET.snap); // (lying, it is sent as it lies)
  const flight = list => list.some(m => m.t === 's' && m.mons.some(w => w[0] === -wolf.id && readMon(w).knock && readMon(w).lift > 0.5));
  assert.ok(got.every(flight), 'a page was not sent the wolf in the air');
  const seen = got.map(list => sentOf(list, wolf.id));
  assert.ok(seen.every(m => m && m.down && Math.abs(m.x - landed.x) < 0.006 && Math.abs(m.z - landed.z) < 0.006 && !m.knock), `the pages were sent other places it lies at: ${seen.map(m => m && [m.x, m.z])}, the room's ${landed.x.toFixed(2)}, ${landed.z.toFixed(2)}`);
});

test('a creature goes for the nearest player it sees, not for one just risen; its blow is dealt in her own game (she falls, and rises at the portals); then it goes for the next, and led too far it walks home and is whole', () => {
  const { room, ps, got } = roomOf(2), [a, b] = ps, A = a.sim.hero, B = b.sim.hero, H = room.herd;
  put(A, X0 + 3, Z0);
  put(B, X0 + 9, Z0);
  A.safe = FIGHT.safe; // (the nearer one has just risen)
  const orc = H.add('orc', X0, Z0, home(X0, Z0));
  steps(room, ps, 150);
  assert.ok(orc.foe === b.id && B.hp < b.sim.loot.hpMax && A.hp === a.sim.loot.hpMax, `the orc goes for ${orc.foe}; the safe one has ${A.hp}`);
  assert.ok(sentOf(got[0], orc.id).foe && Math.abs(heroSent(got[1]).hp - B.hp) < 1e-9, 'the pages do not know the fight');
  B.hp = 5;
  A.safe = 0;
  steps(room, ps, 120);
  assert.ok(B.dead > 0 && got[1].flatMap(m => m.news || []).some(e => e.kind === 'died'), 'she did not fall to the orc, or was not told');
  assert.equal(orc.foe, a.id, 'her foe fallen, the orc does not go for the other one by it');
  // (the other one runs away along the runway: past its leash the orc lets her go, walks home and is whole)
  orc.hp = 50;
  steps(room, ps, 900, j => (j === 0 ? input({ mx: 1, run: true, aim: EAST }) : NO_INPUT));
  assert.ok(orc.foe === null && !orc.back && orc.hp === orc.max && Math.hypot(orc.x - X0, orc.z - Z0) < 8, `the orc is ${Math.hypot(orc.x - X0, orc.z - Z0).toFixed(0)} m from home with ${orc.hp}`);
  assert.ok(!B.dead && B.hp === b.sim.loot.hpMax, 'the fallen one did not rise');
});

test('a creature that shoots hits a player with what flies (the page is sent it); a fire arrow burns a creature in bites that are its striker\'s; a trap holds it', () => {
  const { room, ps, got } = roomOf(1), a = ps[0], A = a.sim.hero, H = room.herd;
  levelled(ps, SPELL_AT[3]); // (her trap, the key 1, is hers from this level)
  put(A, X0, Z0);
  H.add('wispBlue', X0 + 10, Z0, home(X0 + 10, Z0));
  steps(room, ps, 150);
  assert.ok(A.hp < a.sim.loot.hpMax && got[0].some(m => m.t === 's' && m.shots.length), 'the wisp\'s shot did not hit her, or her page was never sent it');
  // (her fire arrow: the burn goes on biting after the arrow)
  const orc = H.add('orc', X0 - 20, Z0, home(X0 - 20, Z0));
  assert.equal(ARCHER.quiver.kinds[A.quiver], 'fire');
  A.hp = a.sim.loot.hpMax;
  steps(room, ps, 1, () => shoot(A, orc));
  steps(room, ps, 90);
  const bites = a.sim.monsters.hits.filter(x => x.kind === 'burn');
  assert.ok(orc.burnBy === a.id && bites.length >= 2 && orc.foe === a.id, `the orc does not burn by her arrow: ${bites.length} bites`);
  // (a trap at her feet: the orc that comes for her is struck and stands)
  steps(room, ps, 1, () => input({ spell: 'trap', aim: -EAST }));
  const laid = a.sim.archer.traps.length;
  steps(room, ps, 200);
  assert.ok(laid === 1 && !a.sim.archer.traps.length && a.sim.monsters.hits.some(x => x.kind === 'trap'), 'the trap did not take the orc');
});

// ---- her level online (shared/progress.js): the room's word ----
test('the room gives the experience: every player who struck a creature that falls gets it, by her own level, and is told on her page; a page cannot raise her level', () => {
  const { room, ps, got } = roomOf(2), [a, b] = ps, A = a.sim.hero, B = b.sim.hero, H = room.herd;
  setLevel(b.sim, 9);
  put(A, X0, Z0);
  put(B, X0 + 40, Z0, -EAST);
  const wolf = H.add('wolf', X0 + 20, Z0, { ...home(X0 + 20, Z0), lv: 6 });
  steps(room, ps, 40, (j, i) => (i === 0 ? shoot(j ? B : A, wolf) : NO_INPUT));
  assert.ok(wolf.hp < wolf.max && !wolf.dead, 'the two arrows did not both strike the wolf');
  wolf.hp = 1;
  steps(room, ps, 40, (j, i) => (j === 0 && i === 0 ? shoot(A, wolf) : NO_INPUT));
  assert.ok(wolf.dead, 'the wolf did not fall');
  const xpA = killXp(1, wolf), xpB = killXp(9, wolf), told = k => got[k].flatMap(m => m.news || []).filter(e => e.kind === 'xp');
  assert.ok(xpA > xpB && (A.lvl - 1 ? need(1) : 0) + A.xp === xpA && B.xp === xpB, `the experience is not each one's by her level: ${A.lvl}/${A.xp}, ${B.lvl}/${B.xp}`);
  assert.ok(told(0).length === 1 && told(0)[0].xp === xpA && told(1)[0].xp === xpB, 'a striker was not told her experience');
  const last = heroSent(got[0]);
  assert.ok(last.lvl === A.lvl && last.xp === A.xp, 'her page is not sent her level');
  // (a page that puts her level up itself: its own game is put back by the next word of the server; the server
  // never takes a level from a page, only keys: a word that sets a level is the developer's only)
  const page = new Link(new Sim(W), () => {});
  page.take({ t: 'hi', v: PROTOCOL, id: a.id, name: a.name, kept: '' });
  page.sim.hero.lvl = 90;
  page.step(NO_INPUT);
  for (const m of got[0].filter(m => m.t === 's')) page.take(m); // (each snapshot carries what has changed since the one before)
  assert.ok(page.sim.hero.lvl === A.lvl && A.lvl < 90, 'a page raised her own level');
  assert.ok(!room.levelTo(a, 90, 'local') && A.lvl < 90, 'the room took a level from a player who is not the developer');
  room.dev = sid => sid === 'the-developer';
  assert.ok(room.levelTo(a, 60, 'the-developer') && A.lvl === 60 && A.hp === a.sim.loot.hpMax, 'the developer\'s level was not taken');
});

test('a creature of a tier her level has not opened is not there for her online: not sent to her, not in her game, never after her, its shots and tricks never reach her; the player of its level beside her fights it', () => {
  const { room, ps, got } = roomOf(2), [low, high] = ps, L = low.sim.hero, Hh = high.sim.hero, H = room.herd;
  setLevel(high.sim, BANDS.S[0]);
  put(L, X0, Z0);
  put(Hh, X0 + 4, Z0 + 3);
  // (a dragon, which shoots, and a wolf: the wolf is there for both)
  const dragon = H.add('dragon', X0 + 14, Z0, home(X0 + 14, Z0)), wolf = H.add('wolf', X0 - 30, Z0, home(X0 - 30, Z0));
  assert.ok(!opens(L.lvl, 'S') && opens(Hh.lvl, 'S'));
  const lowHp = L.hp;
  steps(room, ps, 240);
  assert.equal(sentOf(got[0], dragon.id), undefined, 'the low player was sent the dragon');
  assert.ok(sentOf(got[1], dragon.id) && sentOf(got[0], wolf.id) && sentOf(got[1], wolf.id), 'the high player was not sent the dragon, or a wolf is not sent to both');
  assert.ok(!low.sim.monsters.near.some(m => m.id === -dragon.id) && high.sim.monsters.near.some(m => m.id === -dragon.id), 'the dragon is a body in the low player\'s game');
  assert.ok(dragon.foe === high.id && Hh.hp < high.sim.loot.hpMax && L.hp === lowHp, `the dragon went for ${dragon.foe}, or its fire reached the low player (${L.hp} of ${lowHp})`);
  assert.ok(!got[0].some(m => m.t === 's' && m.shots.length) && got[1].some(m => m.t === 's' && m.shots.length), 'the low player was sent what the dragon shot');
  // (a pack of dragons with only her near it: it does not even live; she stands where one of them stands)
  const pack = { x: X0 + 100, z: Z0, out: 0, city: 'test', tier: /** @type {const} */ ('S'), kind: 'dragon', size: 1, members: [], wait: 0, lv: BANDS.S[0] };
  H.packs.push(pack);
  H.fill(pack);
  const d = pack.members[0], at = { x: d.x, z: d.z };
  put(Hh, X0 - 300, Z0);
  put(L, at.x, at.z);
  steps(room, ps, 30);
  assert.ok(!H.near.includes(d) && d.x === at.x && d.z === at.z && Math.hypot(L.x - at.x, L.z - at.z) < 0.05 && !sentOf(got[0], d.id), 'a pack of dragons lives for a player under 60, or stands in her way');
});

test('her level is kept on the server: back with the same key she has it; another key begins at the first; the same player on a second page lets the first go; her wallet\'s record begins with her browser\'s', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'room-')), room = new Room(W, new Players(dir)), saw = [];
  room.herd.packs = [];
  const p = room.join(m => saw.push(m), () => {}, 'k1', { by: 'browser' });
  assert.equal(saw[0].kept, 'browser');
  gainXp(p.sim, need(1) + need(2) + 5);
  steps(room, [p], Math.round(KEEP.every / TICK));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'k1.json'), 'utf8')), { v: 1, lvl: 3, xp: 5, quest: { i: 0, got: 0 }, side: { on: [], done: [] } }, 'her progress was not written within KEEP.every s'); // (her task and side tasks too: this map gives none, they stay as they were: tools/quests-test.js)
  gainXp(p.sim, 2);
  room.leave(p.id);
  const q = room.join(() => {}, () => {}, 'k1');
  assert.ok(q.sim.hero.lvl === 3 && q.sim.hero.xp === 7 && q.sim.hero.hp === q.sim.loot.hpMax, 'back with the same key, she is not of her level (what she earned last was not written as she left)');
  assert.ok(room.join(() => {}, () => {}, 'k2').sim.hero.lvl === 1, 'another key does not begin at the first level');
  // (the same player again from another page: the first is told and let go, her progress written; the second has it)
  gainXp(q.sim, 1);
  const first = [];
  let shut = false;
  room.players.get(q.id).send = m => first.push(m);
  room.players.get(q.id).close = () => (shut = true);
  const r = room.join(() => {}, () => {}, 'k1');
  assert.ok(first.some(m => m.t === 'no' && m.why === 'elsewhere') && shut && !room.players.has(q.id) && r.sim.hero.xp === 8, 'the first page of the same player was not let go, or her progress did not pass to the second');
  // (her wallet's record, new: it begins with what her browser's had)
  const w = room.join(() => {}, () => {}, 'w1', { from: 'k1', by: 'wallet' });
  assert.ok(w.sim.hero.lvl === 3 && w.sim.hero.xp === 8, 'her wallet\'s new record does not begin with her browser\'s');
  fs.rmSync(dir, { recursive: true });
});

test('a page of another protocol is asked to load the page again: the server\'s word of another tongue is not taken, she is not let in, her keys do not go', () => {
  const sent = [], page = new Link(new Sim(W), s => sent.push(s));
  page.take({ t: 'hi', v: PROTOCOL - 1, id: 1, name: 'Игрок 1', kept: '' });
  page.step(input({ mx: 1 }));
  page.flush();
  assert.ok(page.why === 'protocol' && !page.id && !sent.length, 'a page took the word of a server of another tongue, or sent it her keys');
  // (and turned away at the door: server/net.js, tools/serve-test.js)
  const door = new Link(new Sim(W), () => {});
  door.take({ t: 'no', why: 'protocol' });
  assert.equal(door.why, 'protocol');
});

test('a pack felled is gone from the pages, and back whole after its tier\'s wait, but not before a player\'s eyes', () => {
  const { room, ps, got } = roomOf(2), [a, b] = ps, A = a.sim.hero, H = room.herd;
  const pack = { x: X0 + 20, z: Z0, out: 0, city: 'test', tier: /** @type {const} */ ('D'), kind: 'wolf', size: 2, members: [], wait: 0 };
  H.packs.push(pack);
  H.fill(pack);
  put(A, X0, Z0);
  put(b.sim.hero, X0 - 5, Z0 + 5);
  const ids = pack.members.map(m => m.id);
  for (const m of pack.members) m.hp = 1;
  steps(room, ps, 300, (j, i) => (j === 0 && i % 40 === 0 && pack.members.some(m => !m.dead) ? shoot(A, pack.members.find(m => !m.dead)) : NO_INPUT));
  assert.ok(!pack.members.length && pack.wait > 0, 'the pack did not fall');
  for (const list of got) for (const id of ids) assert.equal(sentOf(list, id), undefined, 'a page still has a creature that is gone');
  steps(room, ps, Math.ceil(TIER.D.respawn / TICK) + 5);
  assert.equal(pack.members.length, 0, 'the pack came back before a player\'s eyes');
  for (const p of ps) put(p.sim.hero, X0 + 20 + MON.far + 10, Z0);
  steps(room, ps, 5);
  assert.ok(pack.members.length === 2 && pack.members.every(m => m.hp === m.max && !ids.includes(m.id)), 'the pack is not back, whole');
  assert.ok(sentOf(got[0], pack.members[0].id), 'the pages were not sent the new ones');
});

// keys: the second runs to and fro across the first one's aim with a wolf at her heels; the first shoots at the wolf
// where her page draws it, ahead of it by its run
const hunt = wolf => (me, other, t, first, link) => {
  if (!first) return input({ mz: Math.floor(t / 2500) % 2 ? 1 : -1, run: true });
  const m = link.sim.monsters.near.find(o => o.id === -wolf.id), was = link.wasAt;
  link.wasAt = m && { x: m.x, z: m.z, t };
  if (!m || !was || t === was.t) return input({});
  const lead = ARCHER.shot.cast * ARCHER.shot.at + Math.hypot(m.x - me.x, m.z - me.z) / ARCHER.shot.speed, k = (lead * 1000) / (t - was.t);
  return input({ attack: t % 600 < 40, aim: Math.atan2(m.x + (m.x - was.x) * k - me.x, m.z + (m.z - was.z) * k - me.z) });
};

test('over a network a creature is drawn where the room had it, NET.behind in the past; her arrows meet it where her page drew it (of those her page saw strike a running wolf the server agrees on nearly all); both pages end with the room\'s health of it', () => {
  const room = bare(), wolf = room.herd.add('wolf', X0 + 25, Z0 + 10, { hp: 100, dmg: 0.01 });
  Object.assign(wolf, { foe: 2, taunt: Infinity }); // (the test's own: it is held on the second player whoever strikes it, as by a roar with no end)
  let dealt = 0;
  const damage = room.herd.damage.bind(room.herd);
  room.herd.damage = (m, dmg, by, crit, kind) => ((dealt += kind === 'arrow' ? 1 : 0), damage(m, dmg, by, crit, kind));
  let saw = 0;
  const count = c => {
    const R = c.link.sim.monsters, was = R.damage.bind(R);
    R.damage = (m, ...more) => (Object.hasOwn(c.link.sim, 'tell') || m.id > 0 || saw++, was(m, ...more));
  };
  const { pages } = duel(24, { base: 60, jitter: 15 }, (me, other, t, first, link) => (t < 22000 ? hunt(wolf)(me, other, t, first, link) : input({})), 5, count, room);
  const [a, b] = pages;
  assert.ok(wolf.foe === b.p.id && wolf.hp < wolf.max, `the wolf is after ${wolf.foe}`);
  assert.ok(saw > 12 && dealt >= saw * 0.85 && dealt <= saw * 1.1, `her page saw ${saw} arrows strike the wolf, the server dealt ${dealt}`);
  const mean = a.beasts.reduce((s, d) => s + d, 0) / a.beasts.length, worst = Math.max(...a.beasts);
  assert.ok(a.beasts.length > 1000 && mean < 0.15 && worst < 1.5, `the wolf is drawn off where the room had it: ${mean.toFixed(2)} m on the mean, ${worst.toFixed(2)} m at worst`);
  for (const c of pages) assert.equal(c.link.sim.monsters.near.find(m => m.id === -wolf.id).hp, Math.round(wolf.hp * 10) / 10, 'a page shows another health of the wolf');
  // (the one it bites cannot foresee its blows, and is put right by them: by little)
  assert.ok(a.link.stats.fixes < 5 && b.link.stats.fixMax < 1.5, `the pages were put right ${a.link.stats.fixes} and ${b.link.stats.fixes} times (by ${b.link.stats.fixMax.toFixed(2)} m at most)`);
});

test('what a player is sent of the creatures is little: all of those in her sight once, then only what has changed (standing among the show and the portals\' pack: next to nothing; in a fight: well under a kilobyte a snapshot)', () => {
  const { room, ps, got } = roomOf(NET.players, true), size = m => JSON.stringify([m.mons, m.gone, m.shots]).length;
  // (each stands before one of the show, 14 m from it; the portals' pack is by)
  const show = room.herd.packs.filter(p => p.city === 'show');
  ps.forEach((p, j) => put(p.sim.hero, show[j].x, show[j].z + 14, Math.PI));
  steps(room, ps, 3);
  const first = got[0].find(m => m.t === 's');
  assert.ok(first.mons.length >= 10 && size(first) < 60 * first.mons.length, `the first snapshot: ${first.mons.length} creatures in ${size(first)} bytes`);
  // (nobody moves: the show stands, the portals' pack strolls at home)
  got.forEach(list => (list.length = 0));
  steps(room, ps, 600);
  const calm = got.flat().filter(m => m.t === 's'), calmB = calm.reduce((s, m) => s + size(m), 0) / calm.length;
  // (everybody shoots at the one before her, and walks to and fro: sixteen fights side by side)
  got.forEach(list => (list.length = 0));
  let fought = false; // (whether a creature was after somebody at any time of it: who still fights at its end is luck)
  for (let k = 0; k < 600; k += 20) {
    steps(room, ps, 20, (j, i) => input({ attack: (i + k) % 40 === j, aim: Math.PI, mx: Math.sin((i + k) / 40 + j) }));
    fought = fought || room.herd.near.some(m => m.foe);
  }
  const hot = got.flat().filter(m => m.t === 's'), hotB = hot.reduce((s, m) => s + size(m), 0) / hot.length, worst = Math.max(...hot.map(size));
  const all = hot.reduce((s, m) => s + JSON.stringify(m).length, 0) / hot.length;
  console.log(`      (creatures in a snapshot, bytes: ${calmB.toFixed(0)} calm, ${hotB.toFixed(0)} in a fight of ${NET.players}, ${worst} at worst; a whole snapshot then: ${all.toFixed(0)})`);
  assert.ok(fought && calmB < 150 && hotB < 900 && worst < 2500, `creatures in a snapshot: ${calmB.toFixed(0)} bytes calm, ${hotB.toFixed(0)} in a fight, ${worst} at worst`);
});

test('the others are hers only near her (NET.peers): one far is not sent, nor a body in her game (so a room spread over the island costs little); come near, she is sent whole; one sent stays hers NET.keep m further; how many play goes as `n`, only when it changes', () => {
  const { room, ps, got } = roomOf(2), [A, B] = ps;
  const snaps = i => got[i].filter(m => m.t === 's'), body = () => A.sim.monsters.near.some(b => b.player && b.id === B.id);
  const where = d => (put(A.sim.hero, X0, Z0), put(B.sim.hero, X0 + d, Z0, -EAST));
  where(NET.peers + NET.keep + 50);
  steps(room, ps, NET.snap * 3);
  assert.equal(snaps(0)[0].n, 2, 'her first snapshot does not say how many play');
  assert.ok(snaps(0).slice(1).every(m => m.n === undefined), 'the count was sent again, unchanged');
  assert.ok(snaps(0).every(m => !m.them.length) && snaps(1).every(m => !m.them.length), 'a player far away was sent');
  assert.ok(!body(), 'a player far away is a body in her game');
  // she comes near: sent whole (her name, her health's whole, where she is), and a body in her game from the next step
  where(NET.peers - 10);
  steps(room, ps, NET.snap);
  const near = snaps(0).at(-1).them;
  assert.ok(near.length === 1 && near[0].id === B.id && near[0].name === B.name && near[0].max > 0, 'one come near is not sent with her name and health');
  assert.ok(Math.abs(near[0].hero.x - B.sim.hero.x) < 0.01 && near[0].hero.hp > 0 && near[0].hero.cls === 'archer', 'one come near is not sent whole');
  steps(room, ps, 1);
  assert.ok(body(), 'one near is not a body in her game');
  // past NET.peers, within NET.keep more: still hers (no sending whole again at the edge); further: let go
  where(NET.peers + NET.keep / 2);
  steps(room, ps, NET.snap);
  assert.equal(snaps(0).at(-1).them.length, 1, 'one just past the edge was let go');
  where(NET.peers + NET.keep + 10);
  steps(room, ps, NET.snap + 1);
  assert.ok(!snaps(0).at(-1).them.length && !body(), 'one gone far stays hers');
  // a third comes in: the count, once
  const C = [];
  room.join(m => C.push(m));
  steps(room, [...ps, ...room.players.values()].filter((p, i, a) => a.indexOf(p) === i), NET.snap * 2);
  const counts = snaps(0).map(m => m.n).filter(n => n !== undefined);
  assert.deepEqual(counts, [2, 3], `how many play was told ${JSON.stringify(counts)}`);
});

test('the room is quick with its creatures too: a step of a full room (NET.players) among the packs, everybody shooting at them, takes well under a step\'s time', () => {
  const { room, ps } = roomOf(NET.players, true), sites = room.herd.packs.filter(p => p.city !== 'show').slice(0, NET.players);
  levelled(ps); // (every tier of creatures is there for them)
  ps.forEach((p, i) => (put(p.sim.hero, sites[i].x + 6, sites[i].z), (p.sim.hero.safe = 0)));
  const keys = (j, i) => input({ mx: Math.sin(i / 30 + j), mz: Math.cos(i / 30 + j), attack: i % 10 === j % 10, aim: (i + j) * 0.7, spell: i % 300 === j ? 'rain' : null });
  steps(room, ps, 60, keys);
  const t0 = performance.now();
  steps(room, ps, 600, keys);
  const ms = (performance.now() - t0) / 600;
  console.log(`      (a step of ${NET.players} players and ${room.herd.near.length} living creatures: ${ms.toFixed(2)} ms)`);
  assert.ok(room.herd.near.length > 30 && room.herd.near.some(m => m.foe) && ms < 4, `a step takes ${ms.toFixed(2)} ms with ${room.herd.near.length} creatures`);
});

test('the room is quick: a step of a full room (NET.players) fighting takes well under a step\'s time (16.7 ms)', () => {
  const { room, ps } = roomOf(NET.players);
  ps.forEach((p, i) => put(p.sim.hero, X0 + (i % 4) * 8, Z0 + Math.floor(i / 4) * 8));
  const keys = (j, i) => input({ mx: Math.sin(i / 30 + j), mz: Math.cos(i / 30 + j), attack: i % 10 === j, aim: (i + j) * 0.7 });
  steps(room, ps, 60, keys);
  const t0 = performance.now();
  steps(room, ps, 600, keys);
  const ms = (performance.now() - t0) / 600;
  assert.ok(ms < 4, `a step takes ${ms.toFixed(2)} ms`);
});


test('her way at the change of class online: her key in the room\'s game chooses it (the elder\'s map: by him), it is kept with her level and comes back with her', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'room-')), room = new Room(W, new Players(dir));
  room.herd.packs = [];
  const p = room.join(() => {}, () => {}, 'k-spec');
  assert.equal(p.sim.hero.cls, 'archer', 'online she is not the archer, whose ways these are');
  steps(room, [p], 2, () => input({ spec: 'sniper' }));
  assert.equal(p.sim.hero.spec, '', 'she chose a way online before level 10');
  setLevel(p.sim, SPEC_AT);
  steps(room, [p], 2, (j, i) => input({ spec: i === 0 ? 'sniper' : 'tracker' }));
  assert.equal(p.sim.hero.spec, 'sniper', 'her key did not choose her way in the room\'s game, or a second answer changed it');
  steps(room, [p], Math.round(KEEP.every / TICK));
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'k-spec.json'), 'utf8')).spec, 'sniper', 'her way was not kept on the server');
  room.leave(p.id);
  const q = room.join(() => {}, () => {}, 'k-spec');
  assert.ok(q.sim.hero.spec === 'sniper' && q.sim.hero.lvl === SPEC_AT, 'back, she is not of her way');
  fs.writeFileSync(path.join(dir, 'k-bad.json'), JSON.stringify({ v: 1, lvl: 12, xp: 0, spec: 'wizard' }));
  const r = room.join(() => {}, () => {}, 'k-bad');
  assert.ok(r.sim.hero.lvl === 12 && r.sim.hero.spec === '', 'a record with a way that is none lost her level, or gave her the way');
  fs.rmSync(dir, { recursive: true });
});

test('what she wears is kept on the server: back, she wears it and it counts at once (her page is sent it as she comes in); a record without it, or with a thing the game never made, wears nothing and keeps her level', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'room-')), room = new Room(W, new Players(dir));
  room.herd.packs = [];
  const p = room.join(() => {}, () => {}, 'k-worn'), bare = p.sim.loot.hpMax;
  setLevel(p.sim, 7);
  for (let slot = 0; slot < SLOTS.length; slot++) p.sim.loot.take({ slot, tier: 2 + (slot % 3), lv: 7, v: SLOTS[slot].v[2 + (slot % 3)] * 0.5, af: [] });
  const worn = JSON.parse(JSON.stringify(p.sim.loot.worn)), hp = p.sim.loot.hpMax;
  assert.ok(worn.every(Boolean) && hp > bare, 'the test gave her nothing to wear');
  steps(room, [p], Math.round(KEEP.every / TICK));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'k-worn.json'), 'utf8')).worn, worn, 'what she wears was not written within KEEP.every s');
  room.leave(p.id);
  const got = [], q = room.join(m => got.push(m), () => {}, 'k-worn');
  assert.deepEqual(JSON.parse(JSON.stringify(q.sim.loot.worn)), worn, 'back, she does not wear what she wore');
  assert.ok(q.sim.loot.hpMax === hp && q.sim.hero.hp === hp, 'what she wears does not count as she comes in (her health)');
  steps(room, [q], 3);
  const first = got.find(m => m.t === 's' && m.me && m.me.worn);
  assert.ok(first && JSON.stringify(first.me.worn) === JSON.stringify(worn), 'her page was not sent what she wears as she came in');
  // (a new player: nothing on, nothing sent of it, no word of it written)
  const seen = [], n = room.join(m => seen.push(m), () => {}, 'k-none');
  gainXp(n.sim, 3); // (something to write)
  steps(room, [n], Math.round(KEEP.every / TICK) + 1, () => input({ mx: 1 }));
  assert.ok(!seen.some(m => m.t === 's' && m.me && m.me.worn), 'what a new player wears (nothing) was sent');
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'k-none.json'), 'utf8')).worn, undefined, 'a word of what she wears was written with nothing on');
  // (a record of before, and one whose thing the game never made: her level kept, nothing on)
  fs.writeFileSync(path.join(dir, 'k-old.json'), JSON.stringify({ v: 1, lvl: 9, xp: 3 }));
  fs.writeFileSync(path.join(dir, 'k-forged.json'), JSON.stringify({ v: 1, lvl: 9, xp: 3, worn: worn.map((it, i) => (i ? it : { ...it, v: 1e6 })) }));
  for (const key of ['k-old', 'k-forged']) {
    const r = room.join(() => {}, () => {}, key);
    assert.ok(r.sim.hero.lvl === 9 && r.sim.loot.worn.every(it => it === null), `${key}: her level was lost, or she wears something`);
  }
  fs.rmSync(dir, { recursive: true });
});

// ---- what a kill leaves (loot.js drop, drops.js), online ----
const sure = p => Object.assign(p.sim.loot, { fate: () => 0, deck: () => 0 }) && (p.sim.loot.enchant.deck = () => 0); // (luck made sure: a card, a cube and a gold thing from every kill)
const lootOf = sim => JSON.parse(JSON.stringify({ worn: sim.loot.worn, bag: sim.loot.bag, cards: sim.loot.cards, cubes: sim.loot.enchant.cubes, drops: sim.drops.list, book: sim.book.kinds }));
const pageOf = got => {
  const page = new Link(new Sim(W), () => {});
  for (const m of got) page.take(m);
  return page;
};
const snapsOf = got => got.filter(m => m.t === 's'), newsOf = (got, kind) => snapsOf(got).flatMap(m => m.news).filter(e => e.kind === kind);
const FLY = Math.round(DROPS.fly / TICK) + 1;

test('online a kill leaves loot: each who struck the creature her own (a card, a cube, a thing on the ground of her game, by the body), sent to her page alone; a card is hers when she walks over it, a thing with F, put on from her bag by her key; what she took is told to her page by the room, once; all of it is kept with her level and comes back with her', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'room-')), room = new Room(W, new Players(dir)), got = [[], []];
  room.herd.packs = [];
  const ps = ['k-loot', null].map((key, i) => room.join(m => got[i].push(JSON.parse(JSON.stringify(m))), () => {}, key)), [a, b] = ps, A = a.sim.hero, B = b.sim.hero, H = room.herd;
  assert.ok(a.sim.drops.on && a.sim.loot.fate && a.sim.quests.side.late && a.sim.loot.enchant.late, 'her game online has no drops on the ground, or no luck of its own, or tries its luck by her key');
  ps.forEach(sure);
  put(A, X0, Z0);
  put(B, X0 + 40, Z0, -EAST);
  const wolf = H.add('wolf', X0 + 20, Z0, { ...home(X0 + 20, Z0), lv: 6 });
  steps(room, ps, 40, (j, i) => (i === 0 ? shoot(j ? B : A, wolf) : NO_INPUT));
  wolf.hp = 1;
  steps(room, ps, 40, (j, i) => (j === 0 && i === 0 ? shoot(A, wolf) : NO_INPUT));
  assert.ok(wolf.dead, 'the wolf did not fall');
  for (const p of ps) {
    const L = p.sim.drops.list;
    assert.deepEqual(L.map(d => d.what).sort(), ['card', 'cube', 'item'], `what the wolf left player ${p.id}: ${L.map(d => d.what)}`);
    assert.ok(L.every(d => Math.hypot(d.x - wolf.x, d.z - wolf.z) < wolf.r + DROPS.near[1] + 0.5), 'a drop does not lie by the body');
    assert.deepEqual(p.sim.book.kinds.wolf, [1, 1, 0], 'the bestiary did not count the wolf');
  }
  assert.ok(a.sim.drops.list[0] !== b.sim.drops.list[0] && !a.sim.loot.bag.length && !Object.keys(a.sim.loot.cards).length, 'the two share a drop, or it was hers at once');
  // (sent to each her own, once: when it changed)
  for (const i of [0, 1]) {
    const sent = snapsOf(got[i]).filter(m => m.me.drops);
    assert.ok(sent.length === 1 && JSON.stringify(sent[0].me.drops[1]) === JSON.stringify(ps[i].sim.drops.list), `player ${i + 1}: what lies was sent in ${sent.length} snapshots`);
    assert.ok(newsOf(got[i], 'lies').length === 1, 'her page was not told the gold thing lies there');
    assert.deepEqual(lootOf(pageOf(got[i]).sim), lootOf(ps[i].sim), 'her page does not have what lies in her game');
  }
  console.log(`      (what a wolf left, on the wire: ${JSON.stringify(snapsOf(got[0]).find(m => m.me.drops).me.drops).length} bytes, once)`);
  // (still in its arc: not hers; then she walks over the card and the cube: hers; the thing: with F)
  const [card, cube, thing] = ['card', 'cube', 'item'].map(what => a.sim.drops.list.find(d => d.what === what));
  put(A, card.x, card.z);
  steps(room, ps, FLY);
  put(A, card.x, card.z);
  steps(room, ps, 2);
  put(A, cube.x, cube.z);
  steps(room, ps, 2);
  assert.deepEqual([a.sim.loot.cards, a.sim.loot.enchant.cubes], [{ [card.kind]: 1 }, [0, 0, 0, 0, 1].map((n, i) => (i === cube.tier - 1 ? 1 : 0))], 'the card and the cube she walked over are not hers');
  a.sim.loot.worn[thing.item.slot] = { ...thing.item, tier: 1, v: 1, af: [] }; // (something on in its slot: the thing goes into her bag)
  put(A, thing.x, thing.z);
  steps(room, ps, 2, (j, i) => (j === 0 && i === 0 ? input({ use: true }) : NO_INPUT));
  assert.ok(a.sim.loot.bag.length === 1 && a.sim.loot.bag[0] === thing.item && !a.sim.drops.list.length, 'F did not pick the thing up into her bag');
  const hp = a.sim.loot.hpMax, blow = a.sim.loot.bonus.dmg;
  steps(room, ps, 2, (j, i) => (j === 0 && i === 0 ? input({ bag: { do: 'wear', i: 0 } }) : NO_INPUT));
  assert.ok(a.sim.loot.worn[thing.item.slot] === thing.item && a.sim.loot.bag[0].tier === 1, 'her key did not put the thing on from her bag');
  assert.ok(a.sim.loot.hpMax > hp || a.sim.loot.bonus.dmg > blow || thing.item.slot > 1, 'the gold thing counts for nothing in the server\'s game');
  steps(room, ps, NET.snap);
  // (a drop taken is the room's to tell, once each; what her bag's window did is her own key's, foreseen)
  assert.deepEqual(['card', 'cube', 'got', 'wore'].map(k => newsOf(got[0], k).length), [1, 1, 1, 0], 'her page was not told each drop she took once, or was told what her bag\'s key did');
  const page = pageOf(got[0]), heard = page.sim.events.length;
  Object.assign(page.sim.drops, { next: 9, list: [{ id: 8, what: 'card', kind: 'wolf', tier: 1, x: A.x, y: A.y, z: A.z, ox: A.x, oy: A.y, oz: A.z, at: page.sim.tick - 2 * FLY }] });
  page.step(NO_INPUT);
  assert.ok(page.sim.loot.cards.wolf && !page.sim.drops.list.length && page.sim.events.length === heard, 'her page did not take the card off the ground at once, or said so itself (the room says it)');
  assert.deepEqual(lootOf(pageOf(got[0]).sim), lootOf(a.sim), 'her page does not have her bag, her cards, her cubes as the room has them');
  assert.ok(!snapsOf(got[1]).some(m => m.me.bag || m.me.cards || m.me.cubes) && b.sim.drops.list.length === 3, 'the other was sent her things, or lost her own drops');
  // (kept: written within KEEP.every s, back with her, sent to her page as she comes in)
  steps(room, ps, Math.round(KEEP.every / TICK));
  const rec = JSON.parse(fs.readFileSync(path.join(dir, 'k-loot.json'), 'utf8')), had = lootOf(a.sim);
  assert.deepEqual({ bag: rec.bag, cards: rec.cards, cubes: rec.cubes, worn: rec.worn, book: rec.book }, { bag: had.bag, cards: had.cards, cubes: had.cubes, worn: had.worn, book: had.book }, 'her record does not hold what she has');
  assert.ok(rec.pity === undefined || (rec.pity >= 0 && rec.pity <= 1));
  room.leave(a.id);
  const back = [], q = room.join(m => back.push(JSON.parse(JSON.stringify(m))), () => {}, 'k-loot');
  assert.deepEqual(lootOf(q.sim), { ...had, drops: [] }, 'back, she does not have what she had (what lay on the ground is gone)');
  steps(room, [q, b], NET.snap);
  assert.deepEqual(lootOf(pageOf(back).sim), lootOf(q.sim), 'her page was not sent what she has as she came in');
  fs.rmSync(dir, { recursive: true });
});

test('online what lies in her game is drawn on her page by its rarity (client/drops-view.js), and a drop she takes there flies to her and has its moment, once, as the room says it is gone', () => {
  const room = bare(), got = [], a = room.join(m => got.push(JSON.parse(JSON.stringify(m))), () => {}), A = a.sim.hero;
  sure(a);
  put(A, X0, Z0);
  const wolf = room.herd.add('wolf', X0 + 6, Z0, { ...home(X0 + 6, Z0), lv: 6 });
  wolf.hp = 1;
  steps(room, [a], 40, (j, i) => (i === 0 ? shoot(A, wolf) : NO_INPUT));
  assert.ok(wolf.dead, 'the wolf did not fall');
  put(A, wolf.x - 15, wolf.z); // (off what it left: nothing walked over yet)
  steps(room, [a], FLY + NET.snap);
  // her page: the room's messages as they came, and what lies drawn after each (the heat first, as the page begins)
  const page = new Link(new Sim(W), () => {}), view = new DropsView(new THREE.Group(), new THREE.Scene()), took = [];
  let seen = 0;
  const feed = () => {
    for (; seen < got.length; seen++) {
      page.take(got[seen]);
      view.update(page.sim, 0);
      took.push(...view.took.map(o => o.d.id));
    }
  };
  for (let i = 0; i < HEAT.frames; i++) view.update(page.sim, 0);
  feed();
  const lies = a.sim.drops.list, [card, cube, thing] = ['card', 'cube', 'item'].map(what => lies.find(d => d.what === what));
  assert.ok(lies.length === 3 && view.of.size === 3 && lies.every(d => { const v = view.of.get(d.id); return v && v.lit.visible && v.core.visible && v.core.material === view.mats[d.tier - 1].core && v.ring.material === view.mats[d.tier - 1].ring; }), `what lies in her game is not drawn on her page by its rarity (${view.of.size} of ${lies.length})`);
  // she picks the thing up with F, then walks over the card and the cube: each, as the room's word of it comes, flies
  // to her on her page and is hers there, once
  a.sim.loot.worn[thing.item.slot] = null;
  put(A, thing.x, thing.z);
  steps(room, [a], 2, () => input({ use: true }));
  steps(room, [a], NET.snap);
  feed();
  assert.ok(took.length === 1 && took[0] === thing.id && view.of.size === 2 && [card, cube].every(d => view.of.get(d.id).lit.visible), `the thing she took did not come to her on her page, or what she left is not drawn (${took})`);
  for (const d of [card, cube]) put(A, d.x, d.z), steps(room, [a], 2);
  steps(room, [a], NET.snap * 3);
  feed();
  assert.deepEqual([...took].sort(), [card.id, cube.id, thing.id].sort(), `her page did not have each drop she took come to her once (${took})`);
  assert.ok(!view.of.size && !view.pulls.length && !a.sim.drops.list.length, 'a drop taken is still drawn');
});

test('her record on the server: one written before loot was kept loads with nothing of it; a word of it that is not what the game could have written is read as none, and her level and the other words are kept', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'room-')), room = new Room(W, new Players(dir)), err = console.error, told = [];
  room.herd.packs = [];
  const thing = { slot: 1, tier: 3, lv: 9, v: SLOTS[1].v[3] * 0.5, af: [] }, good = { v: 1, lvl: 9, xp: 3, bag: [thing], cards: { wolf: 2 }, cubes: [1, 0, 2, 0, 0], pity: 0.05, book: { wolf: [3, 2, 0] } };
  const write = (key, rec) => fs.writeFileSync(path.join(dir, key + '.json'), JSON.stringify(rec));
  write('k-old', { v: 1, lvl: 9, xp: 3, quest: { i: 1, got: 0 } });
  write('k-good', good);
  const old = room.join(() => {}, () => {}, 'k-old'), kept = room.join(() => {}, () => {}, 'k-good');
  assert.deepEqual([old.sim.hero.lvl, lootOf(old.sim)], [9, { worn: SLOTS.map(() => null), bag: [], cards: {}, cubes: [0, 0, 0, 0, 0], drops: [], book: {} }], 'a record of before did not load, bare');
  assert.deepEqual([kept.sim.hero.lvl, kept.sim.loot.pity, lootOf(kept.sim)], [9, 0.05, { worn: SLOTS.map(() => null), bag: [thing], cards: { wolf: 2 }, cubes: [1, 0, 2, 0, 0], drops: [], book: { wolf: [3, 2, 0] } }], 'a good record did not load whole');
  const spoiled = { bag: [{ ...thing, v: 1e6 }], cards: { wolf: 0 }, cubes: [1, 2], book: { wolf: [1, -1, 0] }, pity: 7 };
  console.error = (...a) => told.push(a.join(' ')); // (each is told on the server; the test's own output stays clean)
  try {
    for (const k of Object.keys(spoiled)) {
      write('k-' + k, { ...good, [k]: spoiled[k] });
      const p = room.join(() => {}, () => {}, 'k-' + k), has = { ...lootOf(p.sim), pity: p.sim.loot.pity }, bare = { bag: [], cards: {}, cubes: [0, 0, 0, 0, 0], book: {}, pity: 0 };
      assert.equal(p.sim.hero.lvl, 9, `a spoiled ${k}: her level was lost`);
      for (const w of Object.keys(spoiled)) assert.deepEqual(has[w], w === k ? bare[w] : good[w], `a spoiled ${k}: her ${w} is ${JSON.stringify(has[w])}`);
      assert.ok(fs.existsSync(path.join(dir, 'k-' + k + '.json')), 'the record was put aside');
    }
  } finally {
    console.error = err;
  }
  assert.equal(told.length, 4, `each spoiled word but her luck is told once: ${told}`);
  // (a new player: no word of what she does not have is written)
  const n = room.join(() => {}, () => {}, 'k-new');
  gainXp(n.sim, 3);
  room.keep(n);
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(dir, 'k-new.json'), 'utf8'))).sort(), ['lvl', 'quest', 'side', 'v', 'xp'], 'a word of nothing was written');
  fs.rmSync(dir, { recursive: true });
});

test('over a network her page foresees what her keys do of her loot: she walks over the card, picks the thing up with F and is told each once; her page ends with the room\'s bag and cards, not one correction of where she stands', () => {
  const room = bare(), fell = [];
  const { pages } = duel(14, { base: 40, jitter: 10 }, (me, other, t, first, link) => {
    if (!first) return NO_INPUT;
    const wolf = link.sim.monsters.near.find(m => m.id < 0 && !m.dead), D = link.sim.drops, d = D.list.find(o => !D.flying(o));
    if (wolf) return shoot(me, wolf);
    if (!d) return NO_INPUT;
    const far = Math.hypot(d.x - me.x, d.z - me.z), aim = Math.atan2(d.x - me.x, d.z - me.z);
    return input({ aim, mx: far > 0.4 ? Math.sin(aim) : 0, mz: far > 0.4 ? Math.cos(aim) : 0, use: d.what === 'item' && far < 1 });
  }, 7, c => sure(c.p), room, (A, B, cs) => {
    put(B, X0 + 60, Z0 + 30);
    fell.push(Object.assign(room.herd.add('wolf', X0 + 12, Z0, { ...home(X0 + 12, Z0), lv: 1 }), { hp: 1, featCd: 600 }));
  });
  const [c] = pages, sim = c.link.sim, told = kind => sim.events.filter(e => e.kind === kind).length;
  assert.ok(fell[0].dead, 'the wolf did not fall');
  assert.deepEqual(lootOf(sim), lootOf(c.p.sim), 'her page does not end with the room\'s loot');
  assert.ok(Object.keys(sim.loot.cards).length === 1 && sim.loot.enchant.cubes.some(Boolean) && sim.loot.worn.some(Boolean) && !sim.drops.list.length, `she did not pick up all the wolf left: ${JSON.stringify(lootOf(sim))}`);
  assert.deepEqual([told('card'), told('cube'), told('got'), told('lies')], [1, 1, 1, 1], 'her page told a thing of her loot twice, or not at all');
  assert.equal(c.link.stats.fixes, 0, `her page was put right ${c.link.stats.fixes} times (the most: ${c.link.stats.fixMax.toFixed(3)} m)`);
});

// ---- PvP (P: rivals.js stepPvp; PVP in config/core.js) ----
const P_KEY = input({ pvp: true });
const shots = (a, b) => (j, i) => (i !== 0 ? NO_INPUT : j === 0 ? shoot(a, b) : shoot(b, a)); // (each shoots the other once)
const duelOf = () => {
  const { room, ps, got } = roomOf(2), [a, b] = ps, A = a.sim.hero, B = b.sim.hero;
  put(A, X0, Z0);
  put(B, X0 + 15, Z0, -EAST);
  return { room, ps, got, a, b, A, B };
};

test('PvP is off as a player comes in: nobody hurts her and she hurts nobody (her arrow flies through the other), nothing of PvP goes on the wire', () => {
  const { room, ps, got, a, b, A, B } = duelOf();
  steps(room, ps, 60, shots(A, B));
  assert.ok(!pvpOf(a.sim).on && !pvpOf(b.sim).on, 'PvP is on as she comes in');
  assert.ok(A.hp === a.sim.loot.hpMax && B.hp === b.sim.loot.hpMax && !a.sim.monsters.hits.length && !b.sim.monsters.hits.length, 'a blow landed with PvP off');
  assert.ok(a.sim.monsters.near.every(m => m.gone), 'the other is not gone to her blows');
  const sent = got.flat().filter(m => m.t === 's');
  assert.ok(sent.length && sent.every(m => !('pv' in m.me) && m.them.every(o => !('pv' in o))), 'PvP went on the wire though nothing changed');
  assert.ok(sent.every(m => !m.hits.length), 'a blow was told');
});

test('PvP on for one of the two (her P, at once): still no blow lands, either way; on for both: each takes the other\'s arrow (PVP.dmg of it)', () => {
  const { room, ps, a, b, A, B } = duelOf();
  steps(room, ps, 2, (j, i) => (j === 0 && i === 0 ? P_KEY : NO_INPUT));
  assert.ok(pvpOf(a.sim).on && !pvpOf(b.sim).on && !pvpOf(a.sim).off, 'her P did not turn her PvP on at once');
  assert.ok(a.sim.events.some(e => e.kind === 'pvpOn'), 'she was not told');
  steps(room, ps, 60, shots(A, B));
  assert.ok(A.hp === a.sim.loot.hpMax && B.hp === b.sim.loot.hpMax, 'a blow landed with PvP on for one only');
  steps(room, ps, 2, (j, i) => (j === 1 && i === 0 ? P_KEY : NO_INPUT));
  assert.ok(pvpOf(b.sim).on, 'his P did not turn his PvP on');
  steps(room, ps, 60, shots(A, B));
  const want = SLASH.dmg * ARCHER.shot.dmg * PVP.dmg;
  for (const [h, sim] of [[A, a.sim], [B, b.sim]]) {
    const took = sim.loot.hpMax - h.hp;
    assert.ok(took > want * 0.99 && took < want * (1 + ARCHER.eye.k) * 1.01, `with PvP on for both one took ${took.toFixed(1)}, not ~${want.toFixed(1)}`);
  }
  // (the room's word, whatever her game saw: a blow noted as both were on is not dealt once one is off)
  const R = a.sim.monsters, hp = B.hp;
  pvpOf(b.sim).on = false;
  R.out.push({ to: b.id, dmg: 50, crit: false, kind: 'arrow' });
  steps(room, ps, 1);
  assert.equal(B.hp, hp, 'the room dealt a blow to one with PvP off');
});

test('PvP goes off only PVP.off s after her P (P again in the wait keeps it on); a blow between players in the wait begins it anew: P is no way out of a fight', () => {
  const { room, ps, a, b, A, B } = duelOf();
  pvpOn(ps);
  const wait = Math.round(PVP.off / TICK);
  steps(room, ps, 1, (j, i) => (i === 0 ? P_KEY : NO_INPUT)); // (both press P: their waits begin)
  steps(room, ps, wait / 2);
  assert.ok(pvpOf(a.sim).on && pvpOf(a.sim).off > 0 && pvpOf(b.sim).on, 'PvP went off before its wait');
  assert.ok(a.sim.events.some(e => e.kind === 'pvpLeaving' && e.s === PVP.off), 'she was not told of the wait');
  steps(room, ps, 1, (j, i) => (j === 1 && i === 0 ? P_KEY : NO_INPUT)); // (he thinks again: P in the wait keeps it on)
  assert.ok(pvpOf(b.sim).on && !pvpOf(b.sim).off, 'P in the wait did not keep his PvP on');
  // (he shoots her in her wait: it lands, and her wait begins anew)
  steps(room, ps, 40, (j, i) => (j === 1 && i === 0 ? shoot(B, A) : NO_INPUT));
  assert.ok(A.hp < a.sim.loot.hpMax, 'the blow in her wait did not land');
  const left = pvpOf(a.sim).off - a.sim.tick;
  assert.ok(left > wait - 40, `her wait did not begin anew at the blow (${left} steps left)`);
  steps(room, ps, wait / 2);
  assert.ok(pvpOf(a.sim).on, 'her PvP went off as her first wait would have ended, though she was struck in it');
  steps(room, ps, wait / 2);
  assert.ok(!pvpOf(a.sim).on && !pvpOf(a.sim).off && pvpOf(b.sim).on, 'her PvP did not go off after its wait, or his went off');
  assert.ok(a.sim.events.some(e => e.kind === 'pvpOff'), 'she was not told it is off');
  const hp = A.hp;
  steps(room, ps, 40, (j, i) => (j === 1 && i === 0 ? shoot(B, A) : NO_INPUT));
  assert.equal(A.hp, hp, 'a blow landed after her PvP went off');
});

test('a car hurts a player on foot only if both have PvP on (one off: it pushes her aside, and hurts her not)', () => {
  const SIDE = CORE_CAR.width / 2 + HERO.r + RIDE.gap;
  const drive = i => input({ aim: EAST, swap: i === 0, use: i === 3, throttle: i > 5 ? 1 : 0 });
  const run = on => {
    const { room, ps } = roomOf(2), [a, b] = ps, B = b.sim.hero;
    if (on) pvpOn(ps);
    put(a.sim.hero, X0, Z0 - SIDE);
    put(B, X0 + 40, Z0);
    let i = 0;
    for (; i < 300 && B.hp === b.sim.loot.hpMax; i++) steps(room, ps, 1, j => (j ? NO_INPUT : drive(i)));
    return { took: b.sim.loot.hpMax - B.hp, car: a.sim.car, B };
  };
  const one = run(false);
  assert.ok(one.took === 0 && one.car.x > X0 + 60, `with PvP off she took ${one.took} (or the car never got past her)`);
  assert.ok(carCircles(one.car).every(k => Math.hypot(k.x - one.B.x, k.z - one.B.z) > k.r), 'she is left inside the car');
  const both = run(true);
  assert.ok(both.took > 0, 'with PvP on for both the car did not hurt her');
});

test('PvP on the wire: hers in her snapshot (`me.pv`), another\'s (`pv` of her in `them`), each only when it changes (a few bytes: none while it holds); her page foresees her P and takes the room\'s word, and has the other\'s', () => {
  const { room, ps, got, a, b } = duelOf();
  const page = new Link(new Sim(W), () => {});
  page.take({ t: 'hi', v: PROTOCOL, id: a.id, name: a.name, kept: '' });
  page.step(P_KEY);
  assert.ok(pvpOf(page.sim).on, 'her page did not foresee her P');
  steps(room, ps, 30, (j, i) => (j === 0 && i === 0 ? P_KEY : NO_INPUT));
  steps(room, ps, 30, (j, i) => (j === 0 && i === 0 ? P_KEY : NO_INPUT)); // (her wait begins)
  steps(room, ps, Math.round(PVP.off / TICK) + 30);
  const mine = got[0].filter(m => m.t === 's' && m.me.pv).map(m => m.me.pv), theirs = got[1].filter(m => m.t === 's').flatMap(m => m.them).filter(o => 'pv' in o).map(o => o.pv);
  assert.equal(mine.length, 3, `her PvP was sent ${mine.length} times, not 3 (on, the wait, off)`);
  assert.ok(mine[0][0] === 1 && !mine[0][1] && mine[1][0] === 1 && mine[1][1] > 0 && mine[2][0] === 0 && !mine[2][1], `her PvP was sent wrong: ${JSON.stringify(mine)}`);
  assert.deepEqual(theirs, [1, 0], 'the other was not sent her PvP on and off, once each');
  const bytes = mine.reduce((n, v) => n + JSON.stringify({ pv: v }).length - 2, 0);
  assert.ok(bytes < 50, `PvP took ${bytes} bytes`);
  // (her page, fed what she was sent: hers as the room has it; the other's page has her as she was)
  for (const m of got[0].filter(m => m.t === 's')) page.take(m);
  assert.ok(!pvpOf(page.sim).on && !pvpOf(page.sim).off, 'her page does not have her PvP as the room has it');
  const other = new Link(new Sim(W), () => {}), sent = got[1].filter(m => m.t === 's');
  other.take({ t: 'hi', v: PROTOCOL, id: b.id, name: b.name, kept: '' });
  sent.slice(0, 15).forEach(m => other.take(m));
  assert.equal(other.theirs.get(a.id).pv, 1, 'the other\'s page does not have her PvP on');
  sent.slice(15).forEach(m => other.take(m));
  assert.equal(other.theirs.get(a.id).pv, 0, 'the other\'s page does not have her PvP off');
});

// ---- the bot of the stream (server/bot-guard.js) ----
const BOT_KEY = 'the-bot-of-the-stream-key-0123', BOT_ID = recordOf({ key: BOT_KEY }); // (its browser's key, and its record: what BOT_IDS lists)
/** A room with the bot (by its key's record) and a player, the guard on a clock of the test's own. */
function botRoom(clock = { ms: 0 }) {
  const room = bare(), got = [[], []];
  room.guard = new BotGuard([BOT_ID], () => clock.ms);
  const bot = room.join(m => got[0].push(JSON.parse(JSON.stringify(m))), () => {}, BOT_ID);
  const pl = room.join(m => got[1].push(JSON.parse(JSON.stringify(m))), () => {}, recordOf({ key: 'a-player-of-the-room-key-0456' }));
  put(bot.sim.hero, X0, Z0);
  put(pl.sim.hero, X0 + 10, Z0, -EAST);
  return { room, ps: [bot, pl], got, bot, pl, B: bot.sim.hero, A: pl.sim.hero, clock };
}
// (the player's arrow at the bot, a step of the room after another until it has flown)
const shootBot = (room, ps, A, B) => steps(room, ps, 40, (j, i) => (j === 1 && i === 0 ? shoot(A, B) : NO_INPUT));

test('what another wears shows on her (her armour\'s glow, her weapon\'s colour): its tiers in `them` (`wr`) as she comes into sight and when they change, never else; her page keeps them', () => {
  const { room, ps, got } = roomOf(2), [A, B] = ps, snaps = () => got[0].filter(m => m.t === 's');
  put(A.sim.hero, X0, Z0);
  put(B.sim.hero, X0 + 10, Z0, -EAST);
  const worn = B.sim.loot.worn;
  worn[2] = { slot: 2, tier: 4, lv: 30, v: 1, af: [] };
  worn[0] = { slot: 0, tier: 3, lv: 30, v: 1, af: [] };
  steps(room, ps, NET.snap * 3);
  const wr = snaps().flatMap(m => m.them.filter(o => o.wr).map(o => o.wr));
  assert.deepEqual(wr, [[4, 3]], `her worn tiers were sent ${JSON.stringify(wr)}`);
  worn[0] = { slot: 0, tier: 5, lv: 50, v: 1, af: [] };
  steps(room, ps, NET.snap);
  assert.deepEqual(snaps().at(-1).them[0].wr, [4, 5], 'a new weapon is not sent');
  const link = new Link(new Sim(W), () => {});
  for (const m of got[0]) link.take(JSON.parse(JSON.stringify(m)));
  link.draw(TICK);
  assert.deepEqual(link.theirs.get(B.id).wr, [4, 5], 'her page does not keep what the other wears');
});

test('the bot of the stream is known by its record (its key\'s, listed in BOT_IDS): its name, «бот» to the others once, its PvP on from its first snapshot whatever it presses', () => {
  const { room, ps, got, bot, pl } = botRoom();
  assert.ok(bot.bot && !pl.bot && bot.name === AUTOPILOT.name && /^Игрок \d+$/.test(pl.name), 'the bot is not known, or the player is taken for it');
  assert.equal(got[0][0].bot, 1, 'its page is not told it is the bot');
  assert.ok(!('bot' in got[1][0]), 'a player is told she is the bot');
  steps(room, ps, 9, (j, i) => (j === 0 && i === 3 ? input({ pvp: true }) : NO_INPUT)); // (its P would begin the wait to turn it off)
  assert.ok(pvpOf(bot.sim).on && !pvpOf(bot.sim).off && !pvpOf(pl.sim).on, 'the bot\'s PvP is not on, or the player\'s is');
  const first = got[0].find(m => m.t === 's');
  assert.deepEqual(first.me.pv, [1, 0], 'its first snapshot does not have its PvP on');
  const marks = got[1].filter(m => m.t === 's').flatMap(m => m.them).filter(o => 'bot' in o);
  assert.ok(marks.length === 1 && marks[0].bot === 1 && marks[0].name === AUTOPILOT.name && marks[0].pv === 1, `the others are not told once it is the bot: ${JSON.stringify(marks)}`);
});

test('players may fell the bot, but at most BOT_GUARD.deaths times an hour: then no blow lands on it (its shield, with the time it lasts, on the wire to it and to the others) until the oldest fall is an hour old', () => {
  const { room, ps, got, B, A, clock } = botRoom();
  pvpOf(ps[1].sim).on = true;
  const fell = () => {
    B.hp = 5;
    shootBot(room, ps, A, B);
    const down = B.dead > 0;
    steps(room, ps, Math.ceil((FIGHT.down + FIGHT.safe) / TICK) + 5); // (it rises, its peace after rising runs out)
    put(B, X0, Z0);
    put(A, X0 + 10, Z0, -EAST);
    return down;
  };
  for (let k = 0; k < BOT_GUARD.deaths; k++) {
    assert.ok(!(B.aegis > 0), `a shield before its fall ${k + 1}`);
    assert.ok(fell(), `fall ${k + 1} did not happen`);
    clock.ms += 10 * 60e3; // (ten minutes between two falls)
  }
  room.step();
  const left = BOT_GUARD.window - clock.ms / 1000; // (the first fell at the clock's 0: it lasts until its hour is out)
  assert.ok(B.aegis > 0 && Math.abs(B.aegis - left) <= 2, `its shield: ${B.aegis} s, not ${left}`);
  // (the fourth lethal blow deals nothing; the striker is told no blow landed)
  B.hp = 5;
  const hits = ps[1].sim.monsters.hits.length;
  shootBot(room, ps, A, B);
  assert.ok(B.hp >= 5 && !B.dead && ps[1].sim.monsters.hits.length === hits, `a blow landed on the shielded bot: hp ${B.hp}, dead ${B.dead}, hits ${hits} → ${ps[1].sim.monsters.hits.length}, aegis ${B.aegis}`);
  // (on the wire: its own hero, and the others' snapshot of it)
  const mine = got[0].filter(m => m.t === 's').map(m => m.me.hero.aegis).filter(v => v !== undefined), theirs = got[1].filter(m => m.t === 's').flatMap(m => m.them).map(o => o.hero.aegis).filter(v => v !== undefined);
  assert.ok(mine.at(-1) > 0 && theirs.at(-1) > 0, 'its shield is not on the wire');
  assert.ok(mine.length < 120, `its shield went ${mine.length} times: a second's change, not every snapshot`);
  // (an hour after the first fall: a fall again)
  clock.ms += (B.aegis + 1) * 1000;
  room.step();
  assert.equal(B.aegis, 0, 'the shield outlived its hour');
  assert.ok(fell(), 'the window freed, and still it does not fall');
  room.step();
  assert.ok(B.aegis > 0, 'a fourth fall within the hour, and no shield');
});

test('a player who says she is the bot is not: her page sends the bot\'s record as her key (its hash is another record), or a wallet; a player not listed falls as often as she falls', () => {
  const room = bare(), clock = { ms: 0 };
  room.guard = new BotGuard([BOT_ID], () => clock.ms);
  const fake = room.join(() => {}, () => {}, recordOf({ key: BOT_ID })), wallet = room.join(() => {}, () => {}, recordOf({ wallet: BOT_ID, key: BOT_KEY }));
  assert.ok(!fake.bot && !wallet.bot && fake.name !== AUTOPILOT.name && wallet.name !== AUTOPILOT.name, 'a claim made her the bot');
  const ps = [fake, wallet], [A, B] = ps.map(p => p.sim.hero);
  pvpOn(ps);
  put(A, X0, Z0);
  put(B, X0 + 10, Z0, -EAST);
  for (let k = 0; k <= BOT_GUARD.deaths; k++) {
    B.hp = 5;
    steps(room, ps, 40, (j, i) => (j === 0 && i === 0 ? shoot(A, B) : NO_INPUT));
    assert.ok(B.dead > 0 && !(B.aegis > 0), `fall ${k + 1} of a player did not happen, or she has a shield`);
    steps(room, ps, Math.ceil((FIGHT.down + FIGHT.safe) / TICK) + 5);
    put(B, X0 + 10, Z0, -EAST);
    clock.ms += 60e3;
  }
});

// ---- «Разобрать» online (loot.js act: her key in the room's game; no luck in it, so her page foresees it) ----
test('salvage online: her key breaks the things of her bag under the colour chosen into cubes in the room\'s game, a locked one stays, a key that asks nonsense is no key; the cubes and the lock are kept in her record; over a network her page foresees it and is told once', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'room-')), room = new Room(W, new Players(dir));
  room.herd.packs = [];
  const things = sim => Array.from({ length: 10 }, (_, i) => sim.loot.roll(1 + (i % 5), 10, rngOf(i)));
  const p = room.join(() => {}, () => {}, 'k-salv'), L = p.sim.loot;
  L.bag = things(p.sim);
  const key = bag => steps(room, [p], 1, () => input({ bag }));
  key({ do: 'lock', i: 0 });
  key({ do: 'salvageUnder', i: 3 });
  assert.deepEqual([L.bag.map(it => it.tier + (it.lk ? 'L' : '')).join(' '), L.enchant.cubes.join()], ['1L 3 4 5 3 4 5', '1,2,0,0,0'], 'the room did not break her white and green things, or broke the locked one');
  key({ do: 'salvage', i: 1 });
  assert.deepEqual([L.bag.length, L.enchant.cubes.join()], [6, '1,2,2,0,0'], 'one thing of her bag was not broken by her key');
  assert.equal(readInput([1, 0, 0, 0, 0, 0, 0, 10 * 64]), null, 'an asking past the last one is taken as keys');
  steps(room, [p], Math.round(KEEP.every / TICK));
  const kept = JSON.parse(fs.readFileSync(path.join(dir, 'k-salv.json'), 'utf8'));
  assert.ok(kept.cubes.join() === '1,2,2,0,0' && kept.bag.length === 6 && kept.bag[0].lk === 1 && kept.bag.slice(1).every(it => !('lk' in it)), 'her cubes and her lock were not written');
  room.leave(p.id);
  const q = room.join(() => {}, () => {}, 'k-salv');
  assert.ok(q.sim.loot.bag.length === 6 && q.sim.loot.bag[0].lk === 1 && q.sim.loot.enchant.cubes.join() === '1,2,2,0,0', 'back, her bag, her lock or her cubes are not what they were');
  fs.rmSync(dir, { recursive: true });
  // over a network: the page asks once, a second and a half in
  let asked = false;
  const { pages } = duel(4, { base: 40, jitter: 10 }, (me, other, t, first) => (first && t > 1500 && !asked ? ((asked = true), input({ bag: { do: 'salvageUnder', i: 3 } })) : NO_INPUT), 7, c => (c.p.sim.loot.bag = things(c.p.sim)), bare());
  const [c] = pages, sim = c.link.sim;
  assert.deepEqual(lootOf(sim), lootOf(c.p.sim), 'her page does not end with the room\'s bag and cubes');
  assert.ok(sim.loot.bag.length === 6 && sim.loot.enchant.cubes.join() === '2,2,0,0,0' && sim.events.filter(e => e.kind === 'salvaged').length === 1, `her page did not break them, or told it twice: ${sim.loot.bag.length} things, cubes ${sim.loot.enchant.cubes}`);
  assert.equal(c.link.stats.fixes, 0, 'her page was put right for a salvage');
});

run();
