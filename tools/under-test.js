// Warsaw's underground (its plan shared/world/warsaw-under.js, made by tools/real-city/osm-under.mjs; dug by
// shared/world/under-build.js; its entrances shared/under-ways.js; what is under the land shared/under.js), in Node:
//   node tools/under-test.js ["a part of a test's name"]
// No luck: the map is the same every time, the entrances and stairs are taken in their order.
import assert from 'node:assert/strict';
import { UNDER_CITY as K, HERO, TRAIN } from '../shared/config/core.js';
import { WARSAW_UNDER as U } from '../shared/world/warsaw-under.js';
import { isFree } from '../shared/map.js';
import { atan2 } from '../shared/worldgen/det.js';
import { W, test, run, input, play, alone, stand, flat } from './lib/creatures.js';

const D = W.underDoors, F = input({ use: true });
const city = W.realCities.find(m => m.key === 'warsaw');
// every n-th of a list, and its last (a sample spread over all of it)
const spread = (list, n) => list.filter((_, i) => i % Math.max(1, Math.floor(list.length / n)) === 0);
const underground = (h) => !!W.underAt(h.x, h.z, h.y) && h.y < W.surfaceAt(h.x, h.z) - 2;

test('the underground is dug: its spaces and its entrances, each entrance\'s street end where she can stand, its foot under the land', () => {
  assert.ok(W.under.list.length > 8000, `${W.under.list.length} spaces`);
  assert.ok(D.length > 150, `${D.length} entrances`);
  const shut = D.filter(d => !isFree(W, d.x, d.z, HERO.r, d.y));
  assert.ok(shut.length <= D.length * 0.02, `${shut.length} entrances' street ends stand in a wall`);
  const off = D.filter(d => !W.underAt(d.ux, d.uz, d.uy + 0.4) || d.uy > W.surfaceAt(d.ux, d.uz) - K.high);
  assert.deepEqual(off.length, 0, `${off.length} entrances' feet are not underground`);
});

test('the street over a passage is the street: she stands on it, not in the passage under it', () => {
  // (a passage of the first level runs a few metres under the street: its space must end under it)
  const d = D.find(e => e.level === -1);
  const x = d.ux, z = d.uz, top = W.surfaceAt(x, z);
  assert.equal(W.underAt(x, z, top + 0.4), null, 'the street over the passage is under the land');
  assert.ok(Math.abs(W.standAt(x, z, top + 0.4) - top) < 0.01, 'she would stand in the passage, not on the street');
});

test('F at an entrance takes her down to its foot; F there takes her up to the same street end', () => {
  const sim = alone(), h = sim.hero, bad = [];
  for (const i of spread(D.map((_, i) => i), 40)) {
    const d = D[i];
    stand(sim, d.x, d.z, 0);
    h.y = d.y;
    sim.step(F);
    play(sim, 0.2);
    const down = underground(h); // (at its own foot, or at the foot of another entrance whose street end is as near)
    stand(sim, d.ux, d.uz, 0);
    h.y = d.uy;
    play(sim, 0.1);
    sim.step(F);
    play(sim, 0.1);
    // (up at its own street end, or at another entrance's whose foot is as near: two stairs from one hall)
    const up = D.some(e => flat(h, e) < 1.2) && Math.abs(h.y - W.surfaceAt(h.x, h.z)) < 0.6;
    if (!down || !up) bad.push(`${i}: ${down ? '' : 'not down '}${up ? '' : 'not up'}`);
  }
  assert.deepEqual(bad, [], bad.join('; '));
});

test('underground she walks: a minute of wandering from an entrance\'s foot keeps her under the land, on a floor', () => {
  const sim = alone(), h = sim.hero;
  const d = D[0];
  stand(sim, d.ux, d.uz, 0);
  h.y = d.uy;
  let lost = 0;
  for (let k = 0; k < 60 * 30; k++) {
    // (she turns every two seconds: a square dance through the passages)
    const t = Math.floor(k / 120) % 4;
    sim.step(input({ mx: [1, 0, -1, 0][t], mz: [0, 1, 0, -1][t], run: true }));
    if (!underground(h)) lost++;
  }
  assert.equal(lost, 0, `she was out of the underground ${lost} steps (at ${h.x.toFixed(1)}, ${h.y.toFixed(1)}, ${h.z.toFixed(1)})`);
});

test('a stair takes her from its lower level to its upper one, and back down', () => {
  // the stairs: runs of stair metres joined side by side; each one's lowest and highest metre
  const cells = new Map(U.steps.map(s => [s[0] + ',' + s[1], s]));
  const seen = new Set(), runs = [];
  for (const s of U.steps) {
    const k0 = s[0] + ',' + s[1];
    if (seen.has(k0)) continue;
    const q = [s], run = [];
    seen.add(k0);
    while (q.length) {
      const c = q.pop();
      run.push(c);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = c[0] + di + ',' + (c[1] + dj);
        if (cells.has(k) && !seen.has(k)) (seen.add(k), q.push(cells.get(k)));
      }
    }
    if (run.length >= 8) runs.push(run);
  }
  assert.ok(runs.length > 50, `${runs.length} stairs`);
  const sim = alone(), h = sim.hero, bad = [];
  const world = (s, g) => ({ x: city.x + s[0] + 0.5, z: city.z - s[1] - 0.5, y: city.underGround[g] + s[2] * K.level });
  for (const run of spread(runs, 25)) {
    const lo = run.reduce((a, b) => (b[2] < a[2] ? b : a)), hi = run.reduce((a, b) => (b[2] > a[2] ? b : a));
    if (hi[2] - lo[2] < 0.6) continue;
    // (its top: the upper level's floor a step past its highest metre, the way it climbs; a stair as mapped is steep)
    const L = Math.round(hi[2]), ux = hi[0] - lo[0], uy = hi[1] - lo[1], ul = Math.hypot(ux, uy) || 1;
    const top = [1, 2, 3].map(k => [Math.floor(hi[0] + 0.5 + (ux / ul) * k), Math.floor(hi[1] + 0.5 + (uy / ul) * k)]).find(([i, j]) => U.rects.some(r => r[0] === L && i >= r[1] && i < r[3] && j >= r[2] && j < r[4]));
    if (!top) continue;
    const a = world(lo, lo[3]), b = world([top[0], top[1], L, hi[3]], hi[3]);
    // her way: from metre to metre of the stair (each next one no lower than a step under it), to its top
    const path = wayUp(lo, top, cells);
    if (!path) continue;
    stand(sim, a.x, a.z, 0);
    h.y = a.y;
    let k = 0;
    for (const c of [...path.slice(1), top]) {
      const p = { x: city.x + c[0] + 0.5, z: city.z - c[1] - 0.5 };
      for (; k < 60 * 15 && flat(h, p) > 0.35; k++) {
        const dx = p.x - h.x, dz = p.z - h.z, l = Math.hypot(dx, dz) || 1;
        sim.step(input({ mx: dx / l, mz: dz / l }));
      }
    }
    if (flat(h, b) > 1.2 || Math.abs(h.y - b.y) > 0.8) bad.push(`up ${run.length} m at ${lo[0]},${lo[1]}: ${flat(h, b).toFixed(1)} m short, ${(h.y - b.y).toFixed(1)} m under`);
  }
  // (a few stairs are knots of the map's data: two escalators crossing, a stair under another; at most three of the sample)
  assert.ok(bad.length <= 3, `${bad.length} stairs not climbed: ${bad.slice(0, 4).join('; ')}`);
});

// a way along a stair's metres from its lowest to a cell of the level over it (by the metres that touch side by side), or null
function wayUp(from, to, cells) {
  const key = c => c[0] + ',' + c[1], back = new Map([[key(from), null]]), q = [from];
  while (q.length) {
    const c = q.shift();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = [c[0] + di, c[1] + dj];
      if (n[0] === to[0] && n[1] === to[1]) {
        const path = [c];
        for (let p = back.get(key(c)); p; p = back.get(key(p))) path.unshift(p);
        return path;
      }
      const s = cells.get(key(n));
      if (s && !back.has(key(n)) && s[2] >= c[2] - 0.05) (back.set(key(n), c), q.push(s));
    }
  }
  return null;
}

test('every metro station of the map has a platform under it that an entrance leads to', () => {
  const reach = new Set(U.entrances.map(e => e[5]));
  const bad = [];
  for (const line of U.lines)
    for (const [name, x, y] of line.stops) {
      const deep = U.rects.filter(r => r[0] <= -2 && reach.has(r[5]) && Math.hypot((r[1] + r[3]) / 2 - x, (r[2] + r[4]) / 2 - y) < 200);
      if (!deep.length) bad.push(`${line.ref} ${name}`);
    }
  assert.deepEqual(bad, [], `stations with no platform an entrance leads to: ${bad.join(', ')}`);
});

// ---- the metro's trains
const M = W.subway;
const trainOf = name => M.trains.find(t => t.stop === name);
// her look from a station towards another
const towards = (a, b) => atan2(trainOf(b).spot.x - trainOf(a).spot.x, trainOf(b).spot.z - trainOf(a).spot.z);
const from = (sim, name, to) => {
  const t = trainOf(name), h = sim.hero;
  stand(sim, t.spot.x, t.spot.z, towards(name, to));
  h.y = t.spot.y;
  play(sim, 0.1);
};

test('a train stands at every station of the lines, and beside it a place on the platform where she can stand, under the land', () => {
  const bad = [];
  for (const l of M.lines)
    for (const name of l.stops) {
      const t = trainOf(name);
      if (!t) bad.push(`${l.ref} ${name}: no train`);
      else if (!isFree(W, t.spot.x, t.spot.z, HERO.r, t.spot.y) || !W.underAt(t.spot.x, t.spot.z, t.spot.y + 0.4)) bad.push(`${l.ref} ${name}: its place is not free underground`);
    }
  assert.deepEqual(bad, [], bad.join('; '));
});

test('a train is a body: walked into from the platform, she stays out of it', () => {
  const sim = alone(), h = sim.hero, bad = [];
  for (const t of M.trains) {
    const mx = (t.ax + t.bx) / 2, mz = (t.az + t.bz) / 2;
    stand(sim, t.spot.x, t.spot.z, atan2(mx - t.spot.x, mz - t.spot.z));
    h.y = t.spot.y;
    play(sim, 2, input({ mz: 1 }));
    const dx = t.bx - t.ax, dz = t.bz - t.az, s = ((h.x - t.ax) * dx + (h.z - t.az) * dz) / (dx * dx + dz * dz);
    const side = Math.hypot(h.x - t.ax - dx * s, h.z - t.az - dz * s);
    if (side < TRAIN.half) bad.push(`${t.stop}: ${side.toFixed(2)} m from its middle`);
  }
  assert.deepEqual(bad, [], bad.join('; '));
});

test('F by a train rides her to the next station the way she looks; nothing she presses moves her on the way', () => {
  const sim = alone(), h = sim.hero;
  from(sim, 'Centrum', 'Świętokrzyska');
  assert.deepEqual(sim.metro.near(), { line: 'M1', from: 'Centrum', to: 'Świętokrzyska' });
  const was = { x: h.x, z: h.z };
  sim.step(F);
  assert.ok(sim.metro.ride, 'she did not board');
  play(sim, TRAIN.ride / 2, input({ mz: 1, run: true }));
  assert.ok(flat(h, was) < 0.3, `she moved ${flat(h, was).toFixed(2)} m on the train`);
  play(sim, TRAIN.ride / 2 + 0.2);
  const t = trainOf('Świętokrzyska');
  assert.equal(sim.metro.ride, null);
  assert.ok(flat(h, t.spot) < 0.5 && Math.abs(h.y - t.spot.y) < 0.6, 'she is not by Świętokrzyska\'s train');
  assert.ok(underground(h), 'she is not underground');
  assert.ok(sim.events.some(e => e.kind === 'metroCome' && e.to === 'Świętokrzyska'));
  // looking back, the other way
  from(sim, 'Centrum', 'Politechnika');
  assert.equal(sim.metro.near().to, 'Politechnika');
});

test('the whole of each line is ridden, station by station, looking on to the next', () => {
  for (const l of M.lines) {
    const sim = alone(), h = sim.hero, seen = [l.stops[0]];
    from(sim, l.stops[0], l.stops[1]);
    for (let k = 1; k < l.stops.length; k++) {
      h.yaw = towards(l.stops[k - 1], l.stops[k]);
      sim.step(F);
      play(sim, TRAIN.ride + 0.3);
      const at = M.trains.filter(t => t.stop === l.stops[k]).some(t => flat(h, t.spot) < 0.5);
      if (at) seen.push(l.stops[k]);
      else break;
    }
    assert.deepEqual(seen, l.stops, `${l.ref} ridden: ${seen.join(' → ')}`);
  }
});

run();
