// The checks of the game online, run in Node with no browser and no socket:  node tools/online-test.js
// The room of the server (server/room.js) is played as it is; the pages' ends (client/link.js) are played against it
// over a made-up network: a delay, its jitter, and now and then a long stall (a lost packet sent again: a WebSocket
// never loses nor reorders a message, it only makes it late). Every number of the network comes from a seeded
// stream: a run is the same every time.
import assert from 'node:assert/strict';
import { TICK, NET, PVP, SLASH } from '../shared/config/core.js';
import { FIGHT, MON, SPECIES, TIER } from '../shared/config/bestiary.js';
import { ARCHER, SPELL_AT } from '../shared/config/classes.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { startOf } from '../shared/map.js';
import { packInput, readInput, readMon, PROTOCOL } from '../shared/protocol.js';
import { need, killXp, gainXp, setLevel, opens } from '../shared/progress.js';
import { BANDS, KEEP } from '../shared/config/progress.js';
import { Room } from '../server/room.js';
import { Players } from '../server/players.js';
import { Link } from '../client/link.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { W, test, input, run, X0, Z0 } from './lib/creatures.js';
import { EAST, put, bare, roomOf, steps, duel, levelled } from './lib/online.js';

const shoot = (h, at) => input({ attack: true, aim: Math.atan2(at.x - h.x, at.z - h.z) });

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
  const bad = [null, 'x', [], [7, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], [7.5, 0, 0, 0, 0, 0], [7, NaN, 0, 0, 0, 0], [7, 0, Infinity, 0, 0, 0], [7, 9, 0, 0, 0, 0], [7, 0, 0, 99, 0, 0], [7, 0, 0, 0, 16384, 0], [7, 0, 0, 0, -1, 0], [7, 0, 0, 0, 0, 'fly'], [7, 0, 0, 0, 0, '__proto__'], [7, '1', 0, 0, 0, 0]];
  for (const a of bad) assert.equal(readInput(a), null, `refused not: ${JSON.stringify(a)}`);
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
  const { room, ps, got } = roomOf(2), closed = [];
  ps.forEach((p, j) => (p.close = () => closed.push(j)));
  steps(room, ps, Math.ceil(NET.idle / TICK) + 2, (j, i) => (j === 1 && i % 600 === 0 ? input({ jump: true }) : NO_INPUT));
  assert.deepEqual(closed, [0], 'not the idle one was let go');
  assert.ok(!room.players.has(ps[0].id) && room.players.has(ps[1].id), 'the idle one is still in the room, or the other is not');
  assert.deepEqual(got[0].at(-1), { t: 'no', why: 'idle' }, 'she was not told why');
});

test('an arrow of one player hits another: her share of its blow (PVP.dmg), dealt in the struck one\'s game; the striker and everyone are told where it landed', () => {
  const { room, ps, got } = roomOf(3), [a, b] = ps, A = a.sim.hero, B = b.sim.hero;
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
  const { pages, A, B } = duel(20, { base: 40, jitter: 10 }, fight);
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
  const { pages, A, B } = duel(20, { base: 120, jitter: 60, stall: 0.02 }, fight);
  const [a, b] = pages;
  assert.ok(a.link.stats.snaps > 300, 'the pages got few snapshots');
  for (const c of pages) assert.ok(c.link.stats.fixes < 40 && c.link.stats.fixMax < 2, `a page was put right ${c.link.stats.fixes} times in 20 s, by ${c.link.stats.fixMax.toFixed(2)} m at most`);
  // (the end: nobody presses anything for 2 s; then a page's game is the room's)
  const rest = duel(22, { base: 120, jitter: 60, stall: 0.02 }, (me, other, t, first) => (t < 20000 ? fight(me, other, t, first) : input({ aim: 0 })));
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
  const { pages, room } = duel(20, { base: 60, jitter: 15 }, strafe, 5, count);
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
  assert.ok(sentOf(got[0], orc.id).foe && Math.abs(got[1].at(-1).me.hero.hp - B.hp) < 1e-9, 'the pages do not know the fight');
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
  const last = got[0].filter(m => m.t === 's').at(-1).me.hero;
  assert.ok(last.lvl === A.lvl && last.xp === A.xp, 'her page is not sent her level');
  // (a page that puts her level up itself: its own game is put back by the next word of the server; the server
  // never takes a level from a page, only keys: a word that sets a level is the developer's only)
  const page = new Link(new Sim(W), () => {});
  page.take({ t: 'hi', v: PROTOCOL, id: a.id, name: a.name, kept: '' });
  page.sim.hero.lvl = 90;
  page.step(NO_INPUT);
  page.take(got[0].filter(m => m.t === 's').at(-1));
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
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'k1.json'), 'utf8')), { v: 1, lvl: 3, xp: 5, quest: { i: 0, got: 0 } }, 'her progress was not written within KEEP.every s'); // (her task too: this map gives none, it stays as it was: tools/quests-test.js)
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

run();
