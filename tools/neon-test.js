// Neon City, the cyberpunk city's greybox (shared/neon-map.js, config/neon.js): its plan, its streets driven end to end,
// its blocks walked round, its walkway climbed, walked and driven under, its wall, its night.
// node tools/neon-test.js ["a part of a test's name"]
import assert from 'node:assert/strict';
import { Sim } from '../shared/sim.js';
import { NEON as N } from '../shared/config/neon.js';
import { buildNeon } from '../shared/neon-map.js';
import { loadMap, MAPS, ALONE } from '../shared/island.js';
import { isFree, floorAt } from '../shared/map.js';
import { test, run } from './lib/run.js';
import { input, until, go } from './lib/kit.js';

const W = buildNeon(), C = W.neon, lim = N.half - N.wall.t;
const put = (h, x, z, yaw = h.yaw, y = W.groundAt(x, z)) => Object.assign(h, { x, z, yaw, y: floorAt(W, x, z, y + 1), vx: 0, vz: 0, vy: 0, air: false, inCar: false });
const overlap = (p, q) => p.x0 < q.x1 && p.x1 > q.x0 && p.z0 < q.z1 && p.z1 > q.z0;
// a street's band as a rect of the map (from wall to wall along its way)
const bandOf = s => (s.along === 'x' ? { x0: -lim, x1: lim, z0: s.a, z1: s.b } : { x0: s.a, x1: s.b, z0: -lim, z1: lim });
// the blocks: what lies between two streets each way (or a street and the wall)
const edges = along => [-lim, ...C.streets.filter(s => s.along === along).flatMap(s => [s.a, s.b]).sort((a, b) => a - b), lim];
const spans = e => Array.from({ length: e.length / 2 }, (_, i) => [e[2 * i], e[2 * i + 1]]);
const blocks = spans(edges('z')).flatMap(([x0, x1]) => spans(edges('x')).map(([z0, z1]) => ({ x0, x1, z0, z1 })));

test('Neon City is built by its name, the same from the same seed, played alone; its streets run wall to wall from two avenues that cross at its middle', async () => {
  assert.ok(MAPS.includes('neon') && ALONE.includes('neon'), 'the map has no name, or is played online');
  const again = await loadMap('neon');
  assert.equal(JSON.stringify(again.neon), JSON.stringify(C), 'the same seed built another city');
  const av = C.streets.filter(s => s.kind === 'avenue');
  assert.ok(av.length === 2 && av.every(s => s.mid === 0) && av[0].along !== av[1].along, 'the two avenues do not cross at the middle');
  for (const along of ['x', 'z']) assert.ok(C.streets.filter(s => s.along === along && s.kind === 'street').length >= 3, `too few streets along ${along}`);
  assert.equal(W.hour, N.hour);
  assert.ok(Math.abs(W.groundAt(0, 0) - N.y) < 1e-9 && W.slopeAt(50, 50).s === 0, 'the city\'s ground is not flat at its height');
  console.log(`      (${C.streets.length} streets, ${blocks.length} blocks, ${C.houses.length} houses, ${C.alleys.length} alleys)`);
});

test('its houses stand off the streets and apart, each a wall of the Sim; tall in the middle, lower to the wall, the landmark over all; no plant, no pack', () => {
  const bands = C.streets.map(bandOf);
  for (const h of C.houses) {
    assert.ok(!bands.some(b => overlap(h, b)), `a house on a street (at ${h.x0.toFixed(0)}, ${h.z0.toFixed(0)})`);
    assert.ok(!overlap(h, C.plaza), 'a house on the plaza');
    const x = (h.x0 + h.x1) / 2, z = (h.z0 + h.z1) / 2;
    assert.ok(W.col.blocked(x, z) && !isFree(W, x, z, 0.5, N.y), 'a house is no wall');
    if (h.tower) assert.ok(h.tower.x0 > h.x0 && h.tower.x1 < h.x1 && h.tower.z0 > h.z0 && h.tower.z1 < h.z1, 'a tower stands out of its podium');
  }
  for (let i = 0; i < C.houses.length; i++) for (let j = i + 1; j < C.houses.length; j++) assert.ok(!overlap(C.houses[i], C.houses[j]), 'two houses in one another');
  const tall = r => C.houses.filter(h => !h.mega && Math.hypot((h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2) < r[1] && Math.hypot((h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2) >= r[0]);
  const mean = list => list.reduce((s, h) => s + h.n, 0) / list.length, mid = mean(tall([0, 120])), out = mean(tall([200, 1e9]));
  const mega = C.houses.filter(h => h.mega);
  assert.ok(mid > out * 1.5, `the middle's houses (${mid.toFixed(0)} storeys) are not much taller than the edge's (${out.toFixed(0)})`);
  assert.ok(mega.length === 1 && C.houses.every(h => h.mega || h.n < mega[0].n), 'the landmark is not the tallest');
  assert.equal(W.packs.length, 0);
  assert.ok(W.noVeg.some(q => q.minX <= -N.half && q.maxX >= N.half && q.minZ <= -N.half && q.maxZ >= N.half) && W.inCity(0, 0, 4), 'a plant may grow in the city, or it is not a city of houses');
  console.log(`      (storeys: ${mid.toFixed(0)} in the middle on the mean, ${out.toFixed(0)} by the wall; the landmark ${mega[0].n})`);
});

test('her car drives every avenue and street end to end in its lane, under the walkway, hitting nothing', () => {
  for (const s of C.streets)
    for (const e of [1, -1]) {
      const sim = new Sim(W), c = sim.car, lane = s.mid - e * (s.road / 2); // (on the right: driving along +x or +z, the lane on the -z or -x side... either way one of them)
      const [x, z] = s.along === 'x' ? [-e * (lim - 12), lane] : [lane, -e * (lim - 12)], yaw = s.along === 'x' ? (e > 0 ? Math.PI / 2 : -Math.PI / 2) : e > 0 ? 0 : Math.PI;
      Object.assign(c, { x, z, yaw, y: N.y, vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, air: false });
      Object.assign(sim.hero, { inCar: true, x, z });
      let was = 0, lost = 0, off = 0;
      const there = until(sim, 60, () => {
        const v = Math.hypot(c.vx, c.vz);
        lost = Math.max(lost, was - v);
        was = v;
        off = Math.max(off, Math.abs((s.along === 'x' ? c.z : c.x) - lane));
        return (s.along === 'x' ? c.x : c.z) * e > lim - 30;
      }, input({ throttle: 0.7 }));
      assert.ok(there, `her car did not get through the ${s.kind} at ${s.mid.toFixed(0)} along ${s.along}`);
      assert.ok(lost < 1.5 && off < 1.5, `on the ${s.kind} at ${s.mid.toFixed(0)}: it lost ${lost.toFixed(1)} m/s in a step, or went ${off.toFixed(1)} m off its lane`);
    }
});

test('she walks round every block on its pavements, a metre off the kerb; every alley is open', () => {
  const sim = new Sim(W), h = sim.hero;
  const inner = blocks.filter(b => b.x0 > -lim + 1 && b.x1 < lim - 1 && b.z0 > -lim + 1 && b.z1 < lim - 1);
  assert.ok(inner.length >= 12, `${inner.length} blocks with streets all round`);
  // (round each block a metre off the kerb: the walkway's stairs take the avenue's pavement by the houses)
  const off = (v, along) => C.streets.find(s => s.along === along && (Math.abs(s.a - v) < 1e-6 || Math.abs(s.b - v) < 1e-6)).walk - 1;
  for (const b of inner) {
    const [w0, w1, n0, n1] = [off(b.x0, 'z'), off(b.x1, 'z'), off(b.z0, 'x'), off(b.z1, 'x')];
    const pts = [[b.x0 - w0, b.z0 - n0], [b.x1 + w1, b.z0 - n0], [b.x1 + w1, b.z1 + n1], [b.x0 - w0, b.z1 + n1]];
    put(h, ...pts[0]);
    for (let i = 1; i <= 4; i++) {
      const [x, z] = pts[i % 4];
      const got = until(sim, 60, () => Math.hypot(h.x - x, h.z - z) < 1.5, () => go(x - h.x, z - h.z));
      assert.ok(got, `she did not get round the block at ${b.x0.toFixed(0)}, ${b.z0.toFixed(0)} to (${x.toFixed(0)}, ${z.toFixed(0)}): she stands at (${h.x.toFixed(0)}, ${h.z.toFixed(0)})`);
    }
  }
  for (const a of C.alleys) assert.ok(isFree(W, (a.x0 + a.x1) / 2, (a.z0 + a.z1) / 2, 0.5, N.y), `an alley is shut (at ${a.x0.toFixed(0)}, ${a.z0.toFixed(0)})`);
});

test('the walkway: she climbs a stair onto it, walks it over the streets it crosses, and comes down the other; under it she walks on the pavement', () => {
  const D = C.deck, sim = new Sim(W), h = sim.hero, x = (D.x0 + D.x1) / 2, foot = D.stairs.reduce((m, s) => Math.min(m, s.z0), Infinity) - 1.5;
  put(h, x, foot, 0);
  const up = until(sim, 30, () => h.z > D.z0 + 4 && Math.abs(h.y - D.top) < 0.2, () => go(0, 1));
  assert.ok(up, `she did not climb onto the walkway: at z ${h.z.toFixed(1)}, ${h.y.toFixed(2)} m up`);
  let low = Infinity;
  const over = until(sim, 60, () => ((low = Math.min(low, h.y)), h.z > D.z1 - 2), () => go(0, 1));
  assert.ok(over && low > D.top - 0.3, `she did not walk the walkway end to end on it (lowest ${low.toFixed(2)} m)`);
  const down = until(sim, 30, () => h.z > D.z1 + 12 && Math.abs(h.y - N.y) < 0.1, () => go(0, 1));
  assert.ok(down, `she did not come down the south stair: at z ${h.z.toFixed(1)}, ${h.y.toFixed(2)} m`);
  // under it: along the pavement between the posts and the kerb, from one stair to the other, on the ground all the way
  const ux = D.x0 + 0.9, sim2 = new Sim(W), g = sim2.hero;
  put(g, ux, D.z0 + 3, 0);
  let high = -Infinity;
  const under = until(sim2, 60, () => ((high = Math.max(high, g.y)), g.z > D.z1 - 3), () => go(0, 1));
  assert.ok(under && high < N.y + 0.1, `she did not walk under the walkway on the ground (highest ${high.toFixed(2)} m, at z ${g.z.toFixed(0)})`);
});

test('nobody leaves the city: at its wall she stays inside; she comes in on the plaza before the rings back (to Город Надежды, Warsaw, Minsk), her car beside her, and rises there', () => {
  const sim = new Sim(W), h = sim.hero;
  for (const [x, z, dx, dz] of [[0, -lim + 20, 0, -1], [lim - 20, 40, 1, 0]]) {
    put(h, x, z);
    until(sim, 8, () => false, () => go(dx, dz));
    assert.ok(Math.abs(h.x) < lim && Math.abs(h.z) < lim, `she got past the wall: (${h.x.toFixed(0)}, ${h.z.toFixed(0)})`);
  }
  const P = C.plaza, inside = p => p.x > P.x0 && p.x < P.x1 && p.z > P.z0 && p.z < P.z1;
  assert.ok(inside(W.start) && inside(W.carStart) && isFree(W, W.start.x, W.start.z, 1, N.y), 'she does not come in on the plaza');
  const rings = W.portals.filter(p => p.map);
  assert.deepEqual(rings.map(p => `${p.key}>${p.map}`).sort(), ['neon-hope>island', 'neon-minsk>world', 'neon-warsaw>world']);
  assert.ok(rings.every(p => rings.every(q => p === q || Math.hypot(p.to.x - q.to.x, p.to.z - q.to.z) > 3)) && rings.every(p => Math.hypot(p.to.x - W.carStart.x, p.to.z - W.carStart.z) > 5), 'one who comes out stands on another\'s place, or by her car');
  for (const p of rings) assert.ok(inside(p) && inside(p.to) && isFree(W, p.to.x, p.to.z, 1, N.y), `the ring ${p.key} or where one comes out of it is off the plaza`);
  assert.equal(W.riseAt(0, 0), W.start);
});

await run();
