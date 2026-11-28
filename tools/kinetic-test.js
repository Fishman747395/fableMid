// The checks of Лерони, run in Node with no browser:  node tools/kinetic-test.js
// Her class (the developer's only while she is being made), her blow on the left button (the blade's chain), the
// surge (a flight at the creature in her aim that ends in a blow) and the push (a blow of the mind that flings
// what stands before her away). Played like tools/assassin-test.js, with the same helpers (tools/lib/isle.js).
import assert from 'node:assert/strict';
import { HERO, SLASH, MANA } from '../shared/config/core.js';
import { KNOCK, RAID } from '../shared/config/bestiary.js';
import { CLASSES, OPEN, DEV_CLASSES, KINETIC } from '../shared/config/classes.js';
import { NO_INPUT } from '../shared/sim.js';
import { setClass, pickClass } from '../shared/classes.js';
import { test, input, play, until, flat, alone, stand, beast, X0, Z0, run } from './lib/isle.js';

const EAST = Math.PI / 2, WEST = -Math.PI / 2; // the yaws that look along +x and along −x
const once = (sim, over) => sim.step(input(over)); // a key pressed for one step
const lost = m => m.max - m.hp;
const told = sim => sim.events.at(-1) && sim.events.at(-1).kind;
/** Лерони on the salt lake, looking east. */
function she() {
  const sim = alone(), h = stand(sim, X0, Z0, EAST);
  setClass(sim, 'kinetic');
  return { sim, h, H: sim.monsters.hits };
}
/** A strong creature that does not hurt and does not move, `dx` m east of her and `dz` m south. */
function still(sim, kind, dx, dz = 0) {
  const m = beast(sim, kind, X0 + dx, Z0 + dz, { hp: 100 });
  m.dmg = 0;
  sim.monsters.afflict(m, 'stun', 600);
  m.yaw = WEST;
  return m;
}
/** A spell of hers, ready and paid for, cast along an aim. */
const cast = (sim, spell, aim = EAST) => ((sim.hero.cds[spell] = 0), (sim.hero.mp = MANA.max), once(sim, { spell, aim }));

test('Лерони is a class, the developer\'s only for now; her spells are the surge and the push', () => {
  const sim = alone(), h = stand(sim, X0, Z0, EAST);
  assert.ok(DEV_CLASSES.includes('kinetic') && !OPEN.includes('kinetic'), 'she is open to players, or closed to the developer');
  assert.ok(pickClass(sim, 'kinetic') && h.cls === 'kinetic' && told(sim) === 'class', 'the choice did not make her Лерони');
  assert.equal(Object.keys(h.cds).join(), 'surge,push');
  assert.ok(CLASSES.kinetic.spells.every(k => KINETIC[k].mp > 0 && KINETIC[k].cd > 0), 'a spell of hers has no numbers');
  // (a spell of another class is not hers)
  const mp = h.mp;
  once(sim, { spell: 'lunge', aim: EAST });
  assert.ok(!h.rush && !h.spell && h.mp === mp, 'Лерони cast the blade\'s lunge');
});

test('her left button is the blade\'s chain: three cuts, the third heavy', () => {
  const { sim, h, H } = she(), yeti = still(sim, 'yeti', 2.5);
  sim.step(NO_INPUT);
  const click = input({ attack: true, aim: EAST });
  assert.ok(until(sim, 3, () => H.length >= 3, click), 'three cuts did not land');
  assert.deepEqual(H.slice(0, 3).map(x => x.kind), ['slash', 'slash', 'heavy']);
  assert.ok(lost(yeti) > 0 && h.cls === 'kinetic');
});

test('the surge: she flies at the creature in her aim, unhurt, and strikes it as she gets there', () => {
  const { sim, h, H } = she(), S = KINETIC.surge, wolf = still(sim, 'wolf', 10, 1);
  sim.step(NO_INPUT);
  cast(sim, 'surge');
  assert.ok(h.rush && h.spell && h.spell.kind === 'surge' && h.dodge > 0, 'the surge did not carry her, or she can be hurt in it');
  assert.ok(h.mp === MANA.max - S.mp && h.cds.surge === S.cd, 'the surge was not paid for');
  assert.ok(until(sim, 1, () => H.some(x => x.kind === 'surge')), 'the surge did not strike');
  const gap = flat(wolf, h) - wolf.r - HERO.r;
  assert.ok(gap < S.stop + 0.3 && gap > 0, `she stopped ${gap.toFixed(2)} m from the wolf's edge`);
  assert.ok(Math.abs(h.yaw - Math.atan2(wolf.x - h.x, wolf.z - h.z)) < 0.05, 'she does not face what she struck');
  assert.equal(H.filter(x => x.kind === 'surge').length, 1, 'the surge struck more than once');
  // (it took the blade's blow times its own)
  assert.ok(Math.abs(H.find(x => x.kind === 'surge').dmg - SLASH.dmg * S.dmg * (H.find(x => x.kind === 'surge').crit ? 2 : 1)) < 1e-6, 'the surge took another blow than its own');
});

test('the surge: nobody in her aim, or too far: nothing is cast, nothing paid', () => {
  const { sim, h } = she(), S = KINETIC.surge;
  still(sim, 'wolf', -8); // (behind her)
  still(sim, 'wolf', S.far + 4); // (too far)
  sim.step(NO_INPUT);
  cast(sim, 'surge');
  assert.ok(!h.rush && !h.spell && h.mp === MANA.max && h.cds.surge === 0 && told(sim) === 'noAim', 'the surge was cast at nobody');
});

test('the push: what stands before her takes a blow and flies away from her, further than the heavy cut throws; what is behind her does not', () => {
  const { sim, h, H } = she(), P = KINETIC.push;
  const a = still(sim, 'wolf', 3), b = still(sim, 'wolf', 6, 2), back = still(sim, 'wolf', -3);
  sim.step(NO_INPUT);
  const from = [a, b].map(m => flat(m, h));
  cast(sim, 'push');
  assert.ok(h.mp === MANA.max - P.mp && h.cds.push === P.cd && told(sim) !== 'noAim', 'the push was not paid for');
  assert.equal(H.filter(x => x.kind === 'push').length, 2, 'the push did not strike the two before her');
  assert.ok(lost(back) === 0 && !back.knock, 'the push struck what is behind her');
  assert.ok(a.knock && a.knock.air && b.knock && b.knock.air, 'the push did not throw them up');
  assert.ok(until(sim, 3, () => !a.knock && !b.knock), 'they did not land');
  const flew = [a, b].map((m, i) => flat(m, h) - from[i]);
  assert.ok(flew.every(d => d > KNOCK.far + 1), `they flew ${flew.map(d => d.toFixed(1))} m away, no further than the heavy cut throws (${KNOCK.far} m)`);
});

test('the push: a heavy creature barely moves, and a leader stands', () => {
  const { sim, h } = she();
  const yeti = still(sim, 'yeti', 3), boss = sim.monsters.add('orc', X0 + 3, Z0 + 2.5, { raid: true, boss: true, k: 3, hp: RAID.hp, dmg: 0 });
  sim.step(NO_INPUT);
  const was = { y: flat(yeti, h), b: flat(boss, h) };
  cast(sim, 'push');
  play(sim, 3);
  assert.ok(flat(boss, h) - was.b < 0.5, 'the push moved a leader');
  assert.ok(flat(yeti, h) - was.y > 0.5 && flat(yeti, h) - was.y < KINETIC.push.far, 'the push did not move a yeti, or flung it as a wolf');
});

test('the same inputs give the same game', () => {
  const game = () => {
    const { sim } = she();
    still(sim, 'wolf', 9);
    still(sim, 'wolf', 4, -1);
    sim.step(NO_INPUT);
    play(sim, 2, i => (i === 0 ? input({ spell: 'surge', aim: EAST }) : i === 60 ? input({ spell: 'push', aim: EAST }) : i % 20 === 0 ? input({ attack: true, aim: EAST }) : NO_INPUT));
    return JSON.stringify([sim.hero, sim.monsters.hits]);
  };
  assert.equal(game(), game());
});

run();
