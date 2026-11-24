// The checks of the people of Warsaw's streets (shared/peds.js), run in Node with no browser:  node tools/peds-test.js
// They come round her in a real city and nowhere else, walk its pavements, turn into its doors and come out, run from
// a fright; her car runs them down as in GTA, a driver's only pushes them aside; the same inputs give the same people.
import assert from 'node:assert/strict';
import { PEDS } from '../shared/config/city-life.js';
import { RUNOVER } from '../shared/config/vehicles.js';
import { NO_INPUT } from '../shared/sim.js';
import { streetsOf } from '../shared/peds.js';
import { W, test, run, play, alone, stand, input } from './lib/creatures.js';

const m = W.home.city, START = W.home.start;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** A game with her on Warsaw's square (by the Palace of Culture), the street's people come round her for `secs`. */
function inWarsaw(secs = 10) {
  const sim = alone();
  stand(sim, START.x, START.z, START.yaw);
  play(sim, secs);
  return sim;
}
// how far a point is from the stretch of a walk it is on (the nearest of its stretches)
function offWalk(p) {
  const pts = W.pedLoops[p.loop].pts;
  let best = Infinity;
  for (let k = 0; k + 1 < pts.length; k++) {
    const [a, b] = [pts[k], pts[k + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len;
    const t = Math.max(0, Math.min(len, (p.x - a[0]) * tx + (p.z - a[1]) * tz));
    best = Math.min(best, Math.hypot(p.x - a[0] - tx * t, p.z - a[1] - tz * t));
  }
  return best;
}
/** A person of the street, standing still on her pavement; her car `behind` m behind her on it, nose at her (she at its wheel). */
function before(sim, behind) {
  const c = sim.car, h = sim.hero, p = sim.peds.list.find(o => o.state === 'walk');
  assert.ok(p, 'nobody walks round her');
  sim.peds.list = [p];
  p.v = 0;
  p.turn = null;
  const pts = W.pedLoops[p.loop].pts, a = pts[p.k], b = pts[(p.k + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
  Object.assign(c, { x: p.x - dx * behind, z: p.z - dz * behind, yaw: Math.atan2(dx, dz), vx: 0, vz: 0 });
  c.y = W.groundAt(c.x, c.z);
  Object.assign(h, { inCar: true, x: c.x, z: c.z, y: c.y });
  return { c, p, dx, dz };
}

test('in Warsaw the people come round her on its pavements, not nearer than PEDS.least nor further than PEDS.near; never more than PEDS.most', () => {
  const sim = inWarsaw(10), L = sim.peds.list;
  assert.ok(L.length >= 20 && L.length <= PEDS.most, `${L.length} people round her`);
  assert.ok(L.every(p => flat(p, sim.hero) <= PEDS.far), 'one of them is further than PEDS.far');
  const walking = L.filter(p => p.state === 'walk');
  assert.ok(walking.length > L.length / 2, `only ${walking.length} of ${L.length} walk their pavement`);
  assert.ok(walking.every(p => offWalk(p) < 0.01), 'a walker is off her pavement');
  assert.ok(L.every(p => !W.col.blocked(p.x, p.z)), 'one stands in a wall');
  assert.ok(L.every(p => Math.abs(p.y - W.groundAt(p.x, p.z)) < 1.5), 'one is not on the ground');
});

test('out of the city (Mid-City, the island: no real city) nobody comes; she leaves Warsaw: they are gone', () => {
  const out = alone();
  stand(out, W.spawn.x, W.spawn.z, W.spawn.yaw);
  play(out, 3);
  assert.equal(out.peds.list.length, 0, 'people of the street walk where there is no real city');
  const sim = inWarsaw(5);
  stand(sim, START.x + 2000, START.z + 2000, 0); // (out of the city's middle: far from all of them)
  play(sim, 1);
  assert.equal(sim.peds.list.filter(p => flat(p, sim.hero) > PEDS.far).length, 0, 'the people far behind her stay');
});

test('the doors: each a spot on open ground before a house\'s wall or a shop\'s front, the way in towards the wall', () => {
  const S = streetsOf(W, m), all = [...S.doors.values()].flat();
  assert.ok(all.length > 20000 && all.some(d => d.home) && all.some(d => !d.home), `${all.length} doors`);
  for (const d of all.filter((_, i) => i % 97 === 0)) {
    assert.ok(!W.col.blocked(d.x, d.z), `a door stands in a wall at ${d.x.toFixed(1)}, ${d.z.toFixed(1)}`);
    // (a wall within 2 m the way she goes in)
    assert.ok(W.col.ray(d.x, d.z, Math.sin(d.yaw), Math.cos(d.yaw), 2.5) < 2.5, `no wall behind a door at ${d.x.toFixed(1)}, ${d.z.toFixed(1)}`);
  }
});

test('they turn into doors on their way, stay inside, come out and walk on (on a street of shops)', () => {
  // (the Rzabka with the most doors round it: by the Palace of Culture is a square of 200 m with none)
  const S = streetsOf(W, m), round = d => [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => (S.doors.get(Math.floor(d.x / PEDS.cell + i) * 100003 + Math.floor(d.z / PEDS.cell + j)) || []).length)).reduce((a, b) => a + b, 0);
  const shop = [...W.shopDoors].sort((a, b) => round(b) - round(a))[0], sim = alone(), seen = new Map();
  stand(sim, shop.x, shop.z, 0);
  play(sim, 2);
  for (let i = 0; i < 60 * 120; i++) {
    sim.step(NO_INPUT);
    for (const p of sim.peds.list) {
      const was = seen.get(p.id) || '';
      if (!was.endsWith(p.state[0])) seen.set(p.id, was + p.state[0]);
    }
  }
  // (w: walk, d: to a door, i: in, o: out to the pavement)
  const went = [...seen.values()].filter(s => /wdiow/.test(s));
  assert.ok(went.length >= 3, `only ${went.length} went in through a door and came out to walk on: ${[...seen.values()].slice(0, 8).join(' ')}`);
});

test('her car runs a person down as in GTA: fast, dead, thrown along and up; slower, knocked down, up again and running', () => {
  for (const [v, dead] of [[RUNOVER.kill + 3, true], [(RUNOVER.nudge + RUNOVER.kill) / 2, false]]) {
    const sim = inWarsaw(4), { c, p, dx, dz } = before(sim, 3.4); // (near: from further she has time to run)
    (c.vx = v * dx), (c.vz = v * dz);
    let flew = 0;
    for (let i = 0; i < 60 && p.state !== 'down'; i++) sim.step(input({ throttle: 0 }));
    assert.equal(p.state, 'down', `a car at ${v} m/s did not knock her down`);
    assert.ok(p.vx * dx + p.vz * dz > v * 0.5 && p.air, 'she is not thrown along the car\'s way and up');
    assert.equal(p.hp <= 0, dead, `at ${v} m/s she is ${p.hp <= 0 ? 'dead' : 'alive'}`);
    assert.ok(sim.events.some(e => e.kind === 'runDown' && e.dead === dead), 'the page is not told');
    for (let i = 0; i < 60 * 1.5; i++) (sim.step(NO_INPUT), (flew = Math.max(flew, p.y - W.groundAt(p.x, p.z))));
    const up = Math.min(RUNOVER.liftMax, v * RUNOVER.lift) ** 2 / (2 * RUNOVER.g); // (how high a throw of that speed goes)
    assert.ok(flew > up * 0.6 && !p.air, `thrown ${flew.toFixed(2)} m up (not ${up.toFixed(2)}), or still in the air`);
    play(sim, PEDS.down + 0.5);
    if (dead) assert.ok(p.state === 'down' && sim.peds.list.includes(p), 'one dead got up, or is gone at once');
    else assert.equal(p.state, 'flee', 'one knocked down does not get up and run');
    if (dead) (play(sim, PEDS.corpse), assert.ok(!sim.peds.list.includes(p), 'one dead lies for ever'));
  }
});

test('a car slower than RUNOVER.nudge, or a driver\'s, only pushes her aside', () => {
  for (const [v, driver] of [[RUNOVER.nudge * 0.6, false], [12, true]]) {
    const sim = inWarsaw(4), { c, p, dx, dz } = before(sim, 2.2); // (against its nose)
    (c.vx = v * dx), (c.vz = v * dz);
    if (driver) c.driver = {};
    sim.awake.clear();
    sim.awake.add(c);
    const was = { x: p.x, z: p.z };
    sim.peds.cars();
    assert.ok(p.state !== 'down' && p.hp === PEDS.hp, `a car at ${v} m/s${driver ? ', a driver\'s,' : ''} knocked her down`);
    assert.ok(flat(p, was) > 0.05, 'she was not pushed out of its way');
  }
});

test('a blow of hers near them: they run from it', () => {
  const sim = inWarsaw(6), p = sim.peds.list.find(o => o.state === 'walk');
  stand(sim, p.x + 4, p.z, 0);
  sim.monsters.hits.push({ n: 1, tick: sim.tick, x: p.x + 4, y: p.y + 1, z: p.z, dmg: 1, crit: false, by: 'hero', kind: 'slash', fell: false, boss: false, tier: 'D' });
  sim.peds.frights();
  assert.equal(p.state, 'flee', 'a blow by her did not frighten her');
  const at = { x: p.x + 4, z: p.z };
  play(sim, 1);
  assert.ok(flat(p, at) > 6, `she does not run away from it: ${flat(p, at).toFixed(1)} m`);
});

test('the same inputs give the same people (a replay, a server)', () => {
  const a = inWarsaw(20), b = inWarsaw(20);
  assert.equal(JSON.stringify(a.peds.list), JSON.stringify(b.peds.list));
});

run();
