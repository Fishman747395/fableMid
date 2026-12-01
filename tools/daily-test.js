// The daily boss challenge (shared/daily.js, config/daily.js; the fight: shared/daily-fight.js):
//   node tools/daily-test.js ["a part of a test's name"]
import assert from 'node:assert/strict';
import { W, test, run, alone, stand, input, play, flat } from './lib/isle.js';
import { DAILY } from '../shared/config/daily.js';
import { MAP_WAYS } from '../shared/config/map-ways.js';
import { SPECIES, SLOTS } from '../shared/config/bestiary.js';
import { opens } from '../shared/progress.js';
import { itemWorth } from '../shared/loot.js';
import { bossOf, gearOf, dayOf, noDaily, readDaily, barOf, settle } from '../shared/daily.js';
import { saveOf, loadSave } from '../shared/save.js';
import { packInput, readInput, readMon } from '../shared/protocol.js';
import { KEEP } from '../shared/config/progress.js';
import { TICK } from '../shared/config/core.js';
import { Room } from '../server/room.js';
import { Players } from '../server/players.js';
import { Link } from '../client/link.js';
import { Sim } from '../shared/sim.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setLevel } from '../shared/progress.js';
import { HERO } from '../shared/config/core.js';

const B = DAILY.bosses, EASY = B[0], HARD = B.at(-1);
DAILY.test = false; // (the rules as players will have them; the game's test mode: its own test below)

test('the bosses: each a kind of the game whose tier her level at its least has opened (no dragon nor tyrant below 60); the harder, the higher their level, gear and points', () => {
  assert.ok(B.length >= 3 && new Set(B.map(b => b.key)).size === B.length);
  for (const b of B) {
    assert.ok(SPECIES[b.kind], `${b.key}: no kind ${b.kind}`);
    assert.ok(opens(b.lv, SPECIES[b.kind].tier), `${b.key}: its tier ${SPECIES[b.kind].tier} is not open at level ${b.lv}`);
    assert.ok(!['dragon', 'deathTyrant'].includes(b.kind) || b.lv >= 60, `${b.key}: a dragon or a tyrant below 60`);
    assert.ok(b.name && b.hp > 1 && b.dmg >= 1 && b.tall > 1 && Number.isInteger(b.points) && b.points > 0);
  }
  for (let i = 1; i < B.length; i++) {
    const a = B[i - 1], b = B[i];
    assert.ok(b.lv > a.lv && b.gear > a.gear && b.points > a.points, `${b.key} is not harder than ${a.key}`);
  }
});

test('her gear\'s strength is the sum of what she wears is worth (the rule that tells the better of two things)', () => {
  const worn = SLOTS.map((S, slot) => (slot % 2 ? null : { slot, tier: 3, lv: 20, v: S.v[3] * 0.6, af: [] }));
  assert.equal(gearOf(SLOTS.map(() => null)), 0);
  assert.ok(Math.abs(gearOf(worn) - worn.filter(Boolean).reduce((s, it) => s + itemWorth(it), 0)) < 1e-12);
  assert.ok(gearOf(worn) > 0);
});

test('the day turns at DAILY.reset o\'clock UTC, and not a moment before', () => {
  const turn = Date.UTC(2026, 10, 28, DAILY.reset), d = dayOf(turn);
  assert.equal(dayOf(turn - 1), d - 1);
  assert.equal(dayOf(turn + 86400e3 - 1), d);
  assert.equal(dayOf(turn + 86400e3), d + 1);
});

test('she may fight a boss once a day, when her level and her gear reach its; a fight spends the day, a win adds its points, a loss adds none', () => {
  const day = 20_000, none = noDaily();
  assert.equal(barOf(none, EASY.key, EASY.lv, EASY.gear, day), '');
  assert.equal(barOf(none, EASY.key, EASY.lv - 1, EASY.gear, day), 'level');
  assert.equal(barOf(none, EASY.key, EASY.lv, EASY.gear - 0.01, day), 'gear');
  assert.equal(barOf(none, 'dragon', 100, 100, day), 'none');
  assert.equal(barOf(none, HARD.key, EASY.lv, 100, day), 'level');
  const won = settle(none, EASY.key, true, day);
  assert.deepEqual(won, { day, boss: EASY.key, won: true, points: EASY.points });
  for (const b of B) assert.equal(barOf(won, b.key, 100, 100, day), 'tried', 'a second fight the same day');
  assert.equal(barOf(won, EASY.key, 100, 100, day + 1), '', 'the next day she may not fight');
  const lost = settle(won, HARD.key, false, day + 1);
  assert.deepEqual(lost, { day: day + 1, boss: HARD.key, won: false, points: EASY.points }, 'a loss changed her points, or did not spend the day');
});

test('a record: one kept before the challenge has tried nothing; one the game could not have written is refused whole', () => {
  assert.deepEqual(readDaily(undefined), noDaily());
  const good = { day: 20_000, boss: EASY.key, won: true, points: 7 };
  assert.deepEqual(readDaily(good), good);
  assert.notEqual(readDaily(good), good, 'not a copy');
  for (const bad of [null, 5, 'x', [], { ...good, day: 1.5 }, { ...good, day: -2 }, { ...good, boss: 'dragon' }, { ...good, boss: 3 }, { ...good, won: 1 }, { ...good, boss: '', won: true }, { ...good, points: -1 }, { ...good, points: 0.5 }])
    assert.equal(readDaily(bad), null, `taken: ${JSON.stringify(bad)}`);
  assert.equal(bossOf(EASY.key), EASY);
  assert.equal(bossOf('nobody'), null);
});

// ---- the fight (shared/daily-fight.js, shared/daily-arena.js)
const DAY = 20_000, STONE = W.dailyStone;
/** A heroine of a level, as strong in gear as `gear` asks, by the stone, on the day DAY. */
function atStone(lvl = EASY.lv, gear = EASY.gear) {
  const sim = alone();
  sim.levels = true;
  setLevel(sim, lvl);
  const per = gear / SLOTS.length + 0.001; // (each slot a thing worth its share: a thing of value v alone is worth v / its gold's)
  sim.loot.worn = SLOTS.map((S, slot) => ({ slot, tier: 3, lv: lvl, v: +(per * S.v[5]).toFixed(4) + 0.0001, af: [] }));
  sim.loot.sum();
  sim.hero.hp = sim.loot.hpMax;
  const far = DAILY.stone.r + HERO.r + 1;
  stand(sim, STONE.x + Math.sin(STONE.yaw) * far, STONE.z + Math.cos(STONE.yaw) * far, STONE.yaw + Math.PI);
  sim.daily.day = DAY;
  return sim;
}
const told = (sim, from, kind) => sim.events.filter(e => e.n > from && e.kind === kind);
const bossIn = sim => sim.monsters.loose.find(m => sim.daily.fight && m.id === sim.daily.fight.id);

test('the stone, the way into the arenas, stands at the plan\'s place of it by Город Надежды, off the portals (F by it is never a portal\'s), a wall; the arenas are walled floors over the sea far from every shore, one a player of a room, out of each other\'s sight', () => {
  const rings = W.portals.filter(p => p.map === 'world'), near = Math.min(...rings.map(p => flat(p, STONE))), hope = W.cities.hope;
  assert.ok(STONE && rings.length === 2 && flat(STONE, W.byHope.arena) <= DAILY.stone.reachFar + 0.01, `the stone is ${flat(STONE, W.byHope.arena).toFixed(1)} m from its place of the plan`);
  assert.ok(flat(STONE, hope) > hope.r && flat(STONE, hope) < 1200, `the stone is ${flat(STONE, hope).toFixed(0)} m from the town's middle`);
  assert.ok(near > MAP_WAYS.use + DAILY.stone.reach + DAILY.stone.r + HERO.r, 'by the stone, F is a portal\'s');
  assert.ok(W.col.blocked(STONE.x, STONE.z), 'the stone is no wall');
  const A = W.dailyArenas;
  assert.ok(A.length >= 16, `${A.length} arenas`);
  for (let i = 0; i < A.length; i++) {
    const a = A[i];
    assert.ok(a.y > Math.max(W.groundAt(a.x, a.z), W.waterAt(a.x, a.z)) + DAILY.arena.lift - 1, 'an arena low over the ground');
    for (let k = 0; k < i; k++) assert.ok(flat(a, A[k]) > 150, 'two arenas in each other\'s sight');
    // (over the open sea: no land within a kilometre and a half of it)
    for (let d = 300; d <= 1500; d += 300) for (let t = 0; t < 12; t++) assert.ok(W.seaAt(a.x + Math.sin((t * Math.PI) / 6) * d, a.z + Math.cos((t * Math.PI) / 6) * d) || Math.abs(a.x + Math.sin((t * Math.PI) / 6) * d) > W.edge || Math.abs(a.z + Math.cos((t * Math.PI) / 6) * d) > W.edge, `land ${d} m from the arena ${i}`);
  }
});

test('F by the stone shows the board; a boss she may fight takes her into her arena facing it, the day\'s attempt spent; she stands on its floor', () => {
  const sim = atStone(), was = sim.told;
  sim.step(input({ use: true }));
  assert.equal(told(sim, was, 'dailyBoard').length, 1, 'F by the stone did not show the board');
  sim.step(input({ daily: EASY.key }));
  const m = bossIn(sim), a = W.dailyArenas[0], h = sim.hero;
  assert.ok(m && m.boss && m.kind === EASY.kind && Math.abs(m.y - a.y) < 0.5, 'no boss in the arena');
  assert.ok(flat(h, a) < DAILY.arena.side / 2 && told(sim, was, 'dailyStart').length === 1, 'she was not put into the arena');
  assert.deepEqual(sim.daily.rec, { day: DAY, boss: EASY.key, won: false, points: 0 }, 'the attempt was not spent as the fight began');
  play(sim, 1);
  assert.ok(!h.dead && Math.abs(h.y - a.y) < 0.05 && flat(h, a) < DAILY.arena.side / 2, 'she does not stand on the arena\'s floor');
});

test('felled, the boss gives its points; she is back by the stone after a while; a second fight the same day is refused, the next day she may', () => {
  const sim = atStone();
  sim.step(input({ daily: EASY.key }));
  const was = sim.told;
  sim.monsters.damage(bossIn(sim), 1e9, 'hero');
  play(sim, 0.1);
  assert.ok(told(sim, was, 'dailyWon').length === 1 && sim.daily.rec.won && sim.daily.rec.points === EASY.points, 'a win did not give its points');
  play(sim, DAILY.home + 0.2);
  assert.ok(!sim.daily.fight && sim.daily.atStone(), 'she is not back by the stone after the win');
  const now = sim.told;
  sim.step(input({ daily: EASY.key }));
  assert.ok(told(sim, now, 'dailyNo').some(e => e.why === 'tried') && !sim.daily.fight, 'a second fight the same day');
  sim.daily.day = DAY + 1;
  sim.step(input({ daily: EASY.key }));
  assert.ok(sim.daily.fight, 'the next day she may not fight');
});

test('she falls: a loss, the boss gone; the time is out: a loss, she is back by the stone; too weak or too low, she is refused before anything is spent', () => {
  const sim = atStone();
  sim.step(input({ daily: EASY.key }));
  const m = bossIn(sim), was = sim.told;
  sim.hero.hp = 1;
  sim.hero.safe = 0;
  play(sim, 15, input({ mz: -1 })); // (into the boss)
  assert.ok(told(sim, was, 'dailyLost').length === 1 && !sim.daily.fight && m.gone && !sim.daily.rec.won, 'her fall was not a loss');
  const t = atStone();
  t.step(input({ daily: EASY.key }));
  t.hero.safe = 1e9; // (nothing strikes her)
  const b = bossIn(t), tw = t.told;
  play(t, DAILY.lasts + 0.5);
  assert.ok(told(t, tw, 'dailyLost').some(e => e.time) && b.gone && !t.daily.fight && t.daily.atStone(), 'the time out was not a loss, or she was not put back');
  for (const [lvl, gear, why] of [[EASY.lv - 1, EASY.gear, 'level'], [EASY.lv, EASY.gear / 2, 'gear']]) {
    const s = atStone(lvl, gear), w = s.told;
    s.step(input({ daily: EASY.key }));
    assert.ok(told(s, w, 'dailyNo').some(e => e.why === why) && !s.daily.fight && s.daily.rec.day === -1, `refused for ${why}: not so, or the attempt spent`);
  }
  const far = alone();
  far.daily.day = DAY;
  const fw = far.told;
  far.step(input({ daily: EASY.key }));
  assert.ok(told(far, fw, 'dailyNo').some(e => e.why === 'far') && !far.daily.fight, 'a boss chosen away from the stone');
});

test('the record goes with her game (the browser\'s, save.js): kept, back as it was; a record of it that is no record refuses the whole', () => {
  const sim = atStone();
  sim.daily.rec = { day: DAY, boss: EASY.key, won: true, points: 4 };
  const rec = JSON.parse(JSON.stringify(saveOf(sim))), b = alone();
  assert.ok(loadSave(b, rec) && JSON.stringify(b.daily.rec) === JSON.stringify(sim.daily.rec), 'the record of the challenge did not come back');
  const old = { ...rec };
  delete old.daily;
  const c = alone();
  assert.ok(loadSave(c, old) && c.daily.rec.day === -1, 'a record kept before the challenge is refused, or has tried one');
  assert.equal(loadSave(alone(), { ...rec, daily: { ...rec.daily, points: -3 } }), false, 'a spoiled record of it was taken');
});

test('the game\'s test mode (DAILY.test): any boss from any level and gear, again and again, nothing spent nor counted; a tier her level has not opened is still not there', () => {
  DAILY.test = true;
  try {
    const sim = atStone(1, 0);
    sim.step(input({ daily: EASY.key }));
    assert.ok(sim.daily.fight, 'at level 1 with nothing on she may not fight the first boss');
    sim.monsters.damage(bossIn(sim), 1e9, 'hero');
    play(sim, DAILY.home + 0.5);
    assert.deepEqual(sim.daily.rec, noDaily(), 'the test spent her day or counted points');
    sim.step(input({ daily: EASY.key }));
    assert.ok(sim.daily.fight, 'a second fight the same day was refused in the test');
    const low = atStone(1, 0), lw = low.told;
    low.step(input({ daily: HARD.key }));
    assert.ok(!low.daily.fight && told(low, lw, 'dailyNo').some(e => e.why === 'tier'), 'a boss of a tier she has not opened came for her');
  } finally {
    DAILY.test = false;
  }
});

// ---- online (server/room.js: the room's game decides, her boss is its herd's; server/players.js keeps her record)
const T0 = Date.UTC(2026, 10, 28, 12);
/** The room's steps, her keys each of them (as the page sends them: protocol.js). */
function steps(room, p, n, keys = () => input({})) {
  for (let i = 0; i < n; i++) {
    room.input(p, [packInput(p.seq + 1, keys(i))]);
    room.step();
  }
}
/** A room with her in it by the stone, of the easiest boss's level and gear. */
function roomAt(dir, key = 'k-daily') {
  const room = new Room(W, new Players(dir)), got = [];
  room.now = () => T0;
  const p = room.join(m => got.push(m), () => {}, key), sim = p.sim, far = DAILY.stone.r + HERO.r + 1;
  setLevel(sim, EASY.lv);
  sim.loot.worn = SLOTS.map((S, slot) => ({ slot, tier: 3, lv: EASY.lv, v: +((EASY.gear / SLOTS.length + 0.001) * S.v[5]).toFixed(4) + 0.0001, af: [] }));
  sim.loot.sum();
  Object.assign(sim.hero, { x: STONE.x + Math.sin(STONE.yaw) * far, z: STONE.z + Math.cos(STONE.yaw) * far, y: STONE.y, hp: sim.loot.hpMax, safe: 1e9 });
  return { room, p, got };
}

test('online: her keys choose the boss, the room begins the fight; her boss is the room\'s, after her, in her own arena; its fall is a win, kept on the server; the day turns by the server\'s clock', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-')), { room, p, got } = roomAt(dir);
  steps(room, p, 2, i => input({ daily: i === 0 ? EASY.key : null }));
  const D = p.sim.daily, F = D.fight, boss = F && room.herd.loose.find(m => m.id === F.id), a = W.dailyArenas[D.slot];
  assert.ok(F && boss && boss.boss && boss.kind === EASY.kind && flat(boss, a) < 3, 'the room did not begin her fight with a boss of its herd in her arena');
  assert.ok(flat(p.sim.hero, a) < DAILY.arena.side / 2, 'she is not in her arena');
  steps(room, p, 6); // (a snapshot every few steps)
  const sent = got.filter(m => m.t === 's' && m.me && m.me.daily && m.me.daily.fight).at(-1);
  assert.ok(sent && sent.me.daily.fight && sent.me.daily.fight.id === F.id && sent.me.daily.rec.day === dayOf(T0), 'her page was not told her fight');
  Object.assign(boss, { hp: 0, dead: 1 });
  steps(room, p, Math.round(KEEP.every / TICK));
  assert.ok(D.rec.won && D.rec.points === EASY.points, 'the boss\'s fall was not her win');
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'k-daily.json'), 'utf8')).daily, D.rec, 'her record was not kept on the server');
  steps(room, p, Math.round(DAILY.home / TICK) + 2);
  steps(room, p, 2, i => input({ daily: i === 0 ? EASY.key : null }));
  assert.ok(!D.fight, 'a second fight the same day online');
  room.leave(p.id);
  const q = room.join(() => {}, () => {}, 'k-daily');
  assert.deepEqual(q.sim.daily.rec, D.rec, 'back, her record of the day is not hers');
  assert.equal(q.sim.daily.barOf(EASY.key), 'far', 'back she is not where she came in');
  room.now = () => T0 + 86400e3;
  steps(room, q, 1);
  assert.equal(q.sim.daily.day, dayOf(T0) + 1, 'the day did not turn by the server\'s clock');
  fs.rmSync(dir, { recursive: true });
});

test('online: two players at once, each in an arena of her own; she leaves in the fight: her boss goes, the attempt stays spent', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-')), { room, p } = roomAt(dir, 'k-a'), far = DAILY.stone.r + HERO.r + 1;
  const q = room.join(() => {}, () => {}, 'k-b');
  setLevel(q.sim, EASY.lv);
  q.sim.loot.worn = p.sim.loot.worn.map(it => it && { ...it, af: [] });
  q.sim.loot.sum();
  Object.assign(q.sim.hero, { x: STONE.x + Math.sin(STONE.yaw + 0.6) * far, z: STONE.z + Math.cos(STONE.yaw + 0.6) * far, y: STONE.y, safe: 1e9 });
  for (let i = 0; i < 2; i++) {
    room.input(p, [packInput(p.seq + 1, input({ daily: i ? null : EASY.key }))]);
    room.input(q, [packInput(q.seq + 1, input({ daily: i ? null : EASY.key }))]);
    room.step();
  }
  assert.ok(p.sim.daily.fight && q.sim.daily.fight && p.sim.daily.slot !== q.sim.daily.slot, 'two players in one arena');
  assert.ok(flat(p.sim.hero, q.sim.hero) > 150, 'the two arenas are in each other\'s sight');
  const boss = room.herd.loose.find(m => m.id === p.sim.daily.fight.id);
  room.leave(p.id);
  assert.ok(boss.gone, 'her boss stayed after she left');
  const back = room.join(() => {}, () => {}, 'k-a');
  assert.ok(back.sim.daily.rec.day === dayOf(T0) && !back.sim.daily.rec.won, 'leaving in the fight gave her the attempt back');
  fs.rmSync(dir, { recursive: true });
});

test('online: the room\'s boss does its own moves, and her page is sent it as a leader: its size, its health, its guard, the move it winds up and where', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-')), { room, p, got } = roomAt(dir);
  steps(room, p, 2, i => input({ daily: i === 0 ? EASY.key : null }));
  const boss = room.herd.loose.find(m => m.id === p.sim.daily.fight.id);
  assert.deepEqual(boss.moves, EASY.moves, 'the room\'s boss has no moves of its own');
  p.sim.hero.safe = 0;
  let seen = null;
  for (let i = 0; i < 20 / TICK && !seen; i++) {
    p.sim.hero.hp = p.sim.loot.hpMax; // (she stands the fight)
    steps(room, p, 1);
    if (!boss.act || boss.feat < 0.1) continue;
    const wire = got.filter(m => m.t === 's').flatMap(m => m.mons).filter(a => a[0] === -boss.id).at(-1);
    seen = wire && readMon(JSON.parse(JSON.stringify(wire)));
    if (seen && !seen.act) seen = null; // (the snapshot with its move comes within a few steps)
  }
  assert.ok(seen, 'in 20 s of the fight her page was sent no move of the boss');
  assert.ok(seen.lead && seen.act === boss.act && seen.feat >= 0 && seen.featAt && Math.abs(seen.k - boss.k) < 1e-3 && seen.max === boss.max && seen.guard > 0, 'the leader on the wire is not the room\'s');
  fs.rmSync(dir, { recursive: true });
});

test('the wire: a boss\'s key goes with her keys and is read back; a word that is no boss nor way is refused; her page begins nothing (the room\'s word)', () => {
  const k = packInput(5, input({ daily: EASY.key }));
  assert.equal(readInput(k).inp.daily, EASY.key);
  assert.equal(readInput(packInput(5, input({}))).inp.daily, null);
  assert.equal(readInput([...k.slice(0, 7), 'dragon']), null);
  const link = new Link(new Sim(W), () => {}), sim = link.sim;
  assert.ok(sim.daily.off, 'her page\'s game online begins fights');
  sim.daily.day = 1;
  sim.daily.start(EASY.key);
  assert.equal(sim.daily.fight, null, 'her page began a fight');
});

run();
