// The checks of the creatures' own tricks (shared/feats.js), run in Node with no browser:  node tools/feats-test.js
// Each sort on the runway: it is wound up where she can see it, it strikes her if she stays, and misses her if she
// steps out of it (or jumps it). Played with the creatures' helpers (tools/lib/creatures.js).
import assert from 'node:assert/strict';
import { TICK, JUMP } from '../shared/config/core.js';
import { SPECIES, FEATS, FIGHT } from '../shared/config/bestiary.js';
import { NO_INPUT } from '../shared/sim.js';
import { test, input, play, until, flat, alone, stand, beast, go, X0, Z0, run } from './lib/creatures.js';

const EAST = Math.PI / 2; // she looks down the runway, along +x
const near = (a, b, by) => Math.abs(a - b) <= by;
const lost = h => FIGHT.hp - h.hp;
/** Her, looking down the runway, and a creature `dx` m before her whose trick is ready: it begins it at once. */
function face(kind, dx) {
  const sim = alone(), h = stand(sim, X0, Z0, EAST), m = beast(sim, kind, X0 + dx, Z0);
  m.featCd = 0;
  sim.step(NO_INPUT);
  return { sim, h, m };
}
// plays till the trick it began is over (wound up and done), with an input of the step's number
const through = (sim, m, inp = NO_INPUT) => until(sim, 3, () => m.feat < 0 && !m.dash, inp);
// she jumps `before` s before the moment a trick falls, `steps` steps after it began
const jumpAt = s => i => input({ jump: i === Math.round(s / TICK) });

test('every kind has a trick of the five, and every sort is someone\'s', () => {
  const sorts = Object.values(SPECIES).map(S => S.feat);
  assert.ok(sorts.every(f => FEATS[f] && FEATS[f].wind > 0 && FEATS[f].cd > FEATS[f].wind), 'a kind with no trick, or a trick that is not seen coming');
  assert.deepEqual([...new Set(sorts)].sort(), ['blink', 'charge', 'howl', 'leap', 'slam']);
});

test('a leap: it crouches where she sees it, flies at where she stood and strikes her there', () => {
  const F = FEATS.leap, { sim, h, m } = face('skeleton', 8);
  assert.ok(m.feat >= 0 && near(m.featAt.x, X0, 0.01) && near(m.featAt.z, Z0, 0.01), 'the skeleton did not crouch for a leap at her');
  let top = 0;
  through(sim, m, () => ((top = Math.max(top, m.lift)), NO_INPUT));
  assert.ok(top > F.top * 0.9 && flat(m, h) < F.r && m.lift === 0, `it flew ${top.toFixed(1)} m high and landed ${flat(m, h).toFixed(1)} m from her`);
  assert.ok(near(lost(h), SPECIES.skeleton.dmg * F.dmg, 1e-6), 'its landing did not strike her');
});

test('a leap misses her if she steps out of it, or jumps as it lands', () => {
  let { sim, h, m } = face('skeleton', 8);
  through(sim, m, go(0, 1));
  assert.ok(lost(h) === 0 && flat(m, { x: X0, z: Z0 }) < 0.5, 'stepping aside she was struck, or it did not land where she stood');
  ({ sim, h, m } = face('skeleton', 8));
  through(sim, m, jumpAt(FEATS.leap.wind + FEATS.leap.time - 0.4));
  assert.ok(lost(h) === 0 && flat(m, h) < 0.5, 'jumping it she was struck');
});

test('a charge: it runs at her along the line it looked at, strikes and throws her; stepped aside, it runs past and stops', () => {
  const F = FEATS.charge;
  let { sim, h, m } = face('orc', 10);
  assert.ok(m.feat >= 0, 'the orc did not wind up a charge');
  until(sim, 3, () => lost(h) > 0);
  assert.ok(near(lost(h), SPECIES.orc.dmg * F.dmg, 1e-6), 'the charge did not strike her');
  assert.ok(h.vx < -F.throw * 0.8 && !m.dash, `she was not thrown back (${h.vx.toFixed(1)} m/s), or it runs on`);
  ({ sim, h, m } = face('orc', 10));
  play(sim, F.wind, go(0, 1));
  through(sim, m);
  assert.ok(lost(h) === 0 && m.x < X0 - F.over * 0.8, `stepping aside she was struck, or it stopped at ${(m.x - X0).toFixed(1)} m`);
});

test('a slam: all near it are struck and thrown when it falls; she jumps it', () => {
  const F = FEATS.slam;
  let { sim, h, m } = face('yeti', 2.5);
  assert.ok(m.feat >= 0 && m.swing < 0, 'the yeti did not wind up a slam');
  until(sim, F.wind + 0.2, () => lost(h) > 0);
  assert.ok(near(lost(h), SPECIES.yeti.dmg * F.dmg, 1e-6), 'the slam did not strike her');
  assert.ok(h.vx < -F.throw * 0.8, 'the slam did not throw her');
  ({ sim, h, m } = face('yeti', 2.5));
  play(sim, F.wind + 2 * TICK, jumpAt(F.wind - 0.4));
  assert.ok(lost(h) === 0 && m.feat < 0 && h.y - m.y > FEATS.jump, 'jumping it she was struck');
  assert.ok(JUMP.v ** 2 / (2 * JUMP.g) > FEATS.jump * 2, 'her jump is too low to clear a slam with ease');
});

test('a blink: it is gone and stands at her back, its blow begun', () => {
  const F = FEATS.blink, { sim, h, m } = face('wispBlue', 10);
  play(sim, F.wind + 2 * TICK);
  assert.ok(m.x < h.x && near(flat(m, h), F.behind + m.r, 0.6) && m.swing >= 0, `it stands ${(m.x - h.x).toFixed(1)} m along her look, ${flat(m, h).toFixed(1)} m from her`);
});

test('a howl: the creatures round it that were after nobody come for her too, and all go quicker for a while', () => {
  const F = FEATS.howl, sim = alone(), h = stand(sim, X0, Z0, EAST);
  const wolf = beast(sim, 'wolf', X0 + 10, Z0), called = beast(sim, 'orc', X0 + 28, Z0), far = beast(sim, 'orc', X0 + 40, Z0);
  wolf.featCd = 0;
  play(sim, F.wind + 2 * TICK);
  assert.ok(sim.events.some(e => e.kind === 'howl') && called.foe === 'hero' && far.foe === null, 'the howl was not told, or called the wrong ones');
  assert.ok(wolf.fury > 0 && called.fury > 0, 'the howl made nobody quicker');
  const x = called.x;
  play(sim, 1);
  assert.ok(x - called.x > SPECIES.orc.speed * 1.2, `called, it went ${(x - called.x).toFixed(1)} m in a second`);
  assert.ok(h.hp > 0);
});

test('a stunned creature drops its trick; the same inputs give the same tricks', () => {
  const { sim, m } = face('skeleton', 8);
  play(sim, FEATS.leap.wind + 0.1);
  assert.ok(m.dash && m.lift > 0, 'the leap is not under way');
  sim.monsters.afflict(m, 'stun', 1);
  sim.step(NO_INPUT);
  assert.ok(m.feat < 0 && !m.dash && m.lift === 0, 'stunned, it still leaps');
  const game = () => {
    const s = alone();
    stand(s, X0, Z0, EAST);
    for (const [kind, dx] of [['skeleton', 8], ['orc', 12], ['yeti', 3], ['wolf', 14], ['wispBlue', 10]]) beast(s, kind, X0 + dx, Z0 + dx / 3);
    play(s, 12, i => input({ mx: Math.sin(i / 50), mz: 1, jump: i % 90 === 0 }));
    return JSON.stringify([s.hero, s.monsters.loose]);
  };
  assert.equal(game(), game(), 'two games of the same inputs differ');
});

run();
