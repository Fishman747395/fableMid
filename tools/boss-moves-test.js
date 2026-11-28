// The checks of the daily bosses' own moves (shared/boss-moves.js; numbers: config/daily.js MOVES), run in Node with
// no browser:  node tools/boss-moves-test.js ["a part of a test's name"]
// Each move on the salt lake: it is wound up where she can see it (its mark on the floor is the Sim's `featAt`), it
// strikes her if she stays, and misses her if she steps out of it, rolls or jumps; the same inputs give the same move.
import assert from 'node:assert/strict';
import { TICK } from '../shared/config/core.js';
import { SPECIES, FEATS, FIGHT, RAID } from '../shared/config/bestiary.js';
import { DAILY, MOVES } from '../shared/config/daily.js';
import { moveR } from '../shared/boss-moves.js';
import { packMon, readMon, PROTOCOL } from '../shared/protocol.js';
import { NO_INPUT } from '../shared/sim.js';
import { test, input, play, until, flat, alone, stand, go, X0, Z0, run } from './lib/isle.js';

const EAST = Math.PI / 2; // she looks along +x, at the boss
const lost = h => FIGHT.hp - h.hp;
/** Her, and a boss `dx` m before her that has only the move `key`, ready: it begins it at once. */
function face(key, dx, kind = 'yeti') {
  const sim = alone(), h = stand(sim, X0, Z0, EAST), m = sim.monsters.add(kind, X0 + dx, Z0, { boss: true, moves: [key], k: 1.6, home: { x: X0, z: Z0, leash: 300 } });
  Object.assign(m, { foe: 'hero', featCd: 0, slamCd: 999, cd: 999, turn: 1, yaw: -EAST });
  sim.step(NO_INPUT);
  return { sim, h, m, F: MOVES[key] };
}
const over = (sim, m, inp = NO_INPUT) => until(sim, 8, () => !m.act, inp); // plays till the move it began is over

test('every boss of the day has moves of its own, and every move is seen coming', () => {
  for (const B of DAILY.bosses) assert.ok(B.moves.length >= 1 && B.moves.length <= 2 && B.moves.every(k => MOVES[k]), `${B.key}: its moves`);
  for (const [key, F] of Object.entries(MOVES)) {
    assert.ok(FEATS[F.as], `${key}: it is like no trick`);
    assert.ok(F.winds.every((w, i) => w >= 0.35 && w > F.track[Math.min(i, F.track.length - 1)]), `${key}: a part's mark never stands before it goes`);
    if (F.fly) for (const k of ['step', 'time', 'top', 'r', 'dmg']) assert.equal(F[k].length, F.winds.length, `${key}: a part has no ${k}`);
    if (F.wave) assert.ok(F.rest > (F.wave - F.r.at(-1)) / F.waveV, `${key}: the boss is free before its wave is over`);
  }
  assert.ok(Object.keys(MOVES).length <= 7, 'the wire keeps a move in three bits (protocol.js)');
});

test('a crash: it crouches with its mark where she stands, leaps high and comes down on her; she is struck and thrown', () => {
  const { sim, h, m, F } = face('crash', 12);
  assert.ok(m.act === 'crash' && m.feat >= 0 && flat(m.featAt, h) < 0.01, 'the boss did not crouch for a crash at her');
  assert.ok(sim.events.some(e => e.kind === 'feat' && e.sort === 'leap'), 'she was not told (its warning\'s sound)');
  play(sim, F.winds[0] - 2 * TICK);
  assert.ok(lost(h) === 0 && m.lift === 0 && !m.dash, 'it struck, or left the floor, before its wind-up was over');
  let top = 0;
  until(sim, 2, () => m.after >= 0, () => ((top = Math.max(top, m.lift)), NO_INPUT));
  assert.ok(top > F.top[0] * 0.9 && m.lift === 0 && flat(m, { x: X0, z: Z0 }) < 0.5, `it flew ${top.toFixed(1)} m high and landed ${flat(m, { x: X0, z: Z0 }).toFixed(1)} m from its mark`);
  assert.ok(Math.abs(lost(h) - m.dmg * F.dmg[0]) < 1e-6 && Math.hypot(h.vx, h.vz) > 1, `its landing took ${lost(h)} of her`);
  assert.ok(over(sim, m) && m.cd > 0 && m.featCd > 0, 'the move never ended');
});

test('a crash misses her if she runs out of its ring; its wave then strikes her on the floor, not in a jump, not in a roll', () => {
  const far = F => moveR({ r: SPECIES.yeti.r * 1.6 }, F, 0);
  // (she runs away as its mark stands: out of the ring, then stands in the wave's way)
  const runs = (then = NO_INPUT) => {
    const { sim, h, m, F } = face('crash', 12);
    play(sim, F.track[0]);
    until(sim, 3, () => m.after >= 0, i => (flat(h, m.featAt) < far(F) + 2.5 ? go(-1, 0) : NO_INPUT));
    assert.ok(lost(h) === 0 && flat(h, m) > far(F), `she ran ${flat(h, m).toFixed(1)} m and the landing took ${lost(h)}`);
    const d = flat(h, m), at = (d - far(F)) / F.waveV; // s after the landing the wave is at her
    until(sim, 3, () => !m.act, i => (typeof then === 'function' ? then(i, at) : then));
    return { h, m, F };
  };
  const stood = runs();
  assert.ok(Math.abs(lost(stood.h) - stood.m.dmg * stood.F.waveDmg) < 1e-6, `the wave took ${lost(stood.h)} of her on the floor`);
  const jumped = runs((i, at) => input({ jump: i === Math.max(0, Math.round((at - 0.2) / TICK)) }));
  assert.equal(lost(jumped.h), 0, 'the wave struck her in her jump over it');
  const rolled = runs((i, at) => input({ roll: i === Math.max(0, Math.round((at - 0.12) / TICK)) ? 1 : 0, aim: EAST }));
  assert.equal(lost(rolled.h), 0, 'the wave struck her in her roll');
});

test('a rush: its lane is marked through where she stands; it runs through her and past, turns and runs again: struck once a pass', () => {
  const { sim, h, m, F } = face('rush', 14);
  assert.ok(m.act === 'rush' && flat(m.featAt, h) < 0.01);
  play(sim, F.winds[0] - 2 * TICK);
  assert.ok(lost(h) === 0 && flat(m, { x: X0 + 14, z: Z0 }) < 0.01, 'it ran before its wind-up was over');
  h.hp = FIGHT.hp;
  until(sim, 3, () => m.chain === 1);
  const first = lost(h);
  assert.ok(Math.abs(first - m.dmg * F.dmg[0]) < 1e-6, `its first pass took ${first} (once)`);
  assert.ok(m.x < X0 - F.over * 0.8 && m.feat >= 0, `it stopped ${(X0 - m.x).toFixed(1)} m past her, and winds the second pass up`);
  assert.ok(over(sim, m));
  assert.ok(Math.abs(lost(h) - first - m.dmg * F.dmg[1]) < 1e-6 || lost(h) === first, 'its second pass struck her twice');
  // she steps out of the lane as it stands: the first pass misses her
  const b = face('rush', 14);
  play(b.sim, b.F.track[0]);
  until(b.sim, 3, () => b.m.chain === 1, i => (Math.abs(b.h.z - Z0) < b.m.r + b.F.side + 1.2 ? go(0, 1) : NO_INPUT));
  assert.equal(lost(b.h), 0, 'the rush struck her out of its lane');
});

test('a combo: three hops, each wound up with its mark, the last the heaviest; she runs out of them', () => {
  const { sim, h, m, F } = face('combo', 3);
  const seen = [];
  for (let i = 0; i < 3; i++) {
    assert.ok(until(sim, 2, () => m.chain === i && m.feat >= 0), `no hop ${i}`);
    seen.push({ at: sim.tick, hp: h.hp });
    assert.ok(flat(m.featAt, m) <= F.step[i] + 0.01 && flat(m.featAt, h) < Math.max(0.01, flat(m, h) - F.step[i] + 0.01), `hop ${i}: its mark is not at her, as far as it goes`);
    assert.ok(until(sim, 2, () => !!m.dash), `hop ${i} never went`);
    assert.ok((sim.tick - seen[i].at) * TICK >= F.winds[i] - 2 * TICK && h.hp === seen[i].hp, `hop ${i} went before its wind-up was over, or struck while it was wound up`);
    until(sim, 2, () => !m.dash);
    assert.ok(Math.abs(seen[i].hp - h.hp - m.dmg * F.dmg[i]) < 1e-6, `hop ${i} took ${seen[i].hp - h.hp} of her, standing in it`);
  }
  assert.ok(over(sim, m));
  // (she runs aside from the first wind-up on: every ring is left before its hop lands)
  const b = face('combo', 3);
  assert.ok(until(b.sim, 6, () => !b.m.act, go(0, 1)));
  assert.equal(lost(b.h), 0, 'a hop struck her out of its ring');
});

test('a boss\'s moves and its trick take turns; its guard broken, the move is lost (it does not hang in a leap); the same inputs give the same fight', () => {
  const game = () => {
    const sim = alone(), h = stand(sim, X0, Z0, EAST), m = sim.monsters.add('cerberus', X0 + 9, Z0, { boss: true, moves: ['rush', 'combo'], k: 2, home: { x: X0, z: Z0, leash: 300 } });
    Object.assign(m, { foe: 'hero', featCd: 0, slamCd: 999 });
    const acts = [];
    let was = '';
    for (let i = 0; i < 40 / TICK; i++) {
      h.hp = FIGHT.hp; // (she stands the whole fight)
      sim.step(i % 240 < 60 ? go(0, 1) : i % 240 < 120 ? go(0, -1) : NO_INPUT);
      const now = m.act || (m.feat >= 0 || m.dash ? 'trick' : '');
      if (now && now !== was) acts.push(now);
      was = now;
    }
    return { sim, m, acts };
  };
  const a = game(), b = game();
  assert.ok(['rush', 'combo', 'trick'].every(k => a.acts.includes(k)), `in 40 s it did ${a.acts.join(' ')}`);
  assert.deepEqual(JSON.parse(JSON.stringify(a.m)), JSON.parse(JSON.stringify(b.m)), 'two games of the same inputs differ');
  const { sim, m } = face('crash', 12);
  until(sim, 3, () => m.lift > 2);
  m.guard = 0.1;
  sim.monsters.damage(m, 1, 'hero', false, 'heavy');
  assert.ok(m.open > 0 && !m.act && !m.dash && m.lift === 0 && m.feat < 0, 'stunned, it hangs in its leap');
  play(sim, RAID.guard.open + 0.5);
  assert.ok(m.open === 0);
});

test('the wire: a leader goes with its size, health, guard and move; the page reads it as `lead`; a common creature goes as it did', () => {
  assert.ok(PROTOCOL >= 20, 'a leader is on the wire: the protocol\'s number must have grown');
  const { sim, m } = face('combo', 3);
  until(sim, 3, () => m.chain === 1 && m.feat > 0.1);
  m.guard = 3.5;
  const r = readMon(JSON.parse(JSON.stringify(packMon(m))));
  assert.ok(r.lead && !r.boss, 'a leader is `lead` to the page, a body like the others to her game');
  assert.ok(r.act === 'combo' && r.chain === 1 && Math.abs(r.feat - m.feat) < 0.01 && r.after === -1 && r.slam === -1 && Math.abs(r.featAt.x - m.featAt.x) < 0.01);
  assert.ok(Math.abs(r.k - m.k) < 1e-3 && r.max === m.max && r.guard === 3.5 && Math.abs(r.h - m.h) < 0.01 && Math.abs(r.r - m.r) < 0.01);
  Object.assign(m, { act: 'crash', chain: 0, feat: -1, after: 0.25, slam: -1, open: 0 });
  assert.equal(readMon(packMon(m)).after, 0.25);
  const wolf = sim.monsters.add('wolf', X0 + 30, Z0, {});
  assert.equal(packMon(wolf).length, 9, 'a creature at rest is nine numbers');
  const w = readMon(packMon(wolf));
  assert.ok(!w.lead && w.act === '' && w.after === -1 && w.slam === -1 && w.open === 0);
});

run();
