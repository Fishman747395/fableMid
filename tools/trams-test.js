// The checks of the trams of Warsaw (shared/trams.js), run in Node with no browser:  node tools/trams-test.js
// Its lines lie on its tram tracks; a tram goes its line there and back by the timetable, standing at every stop, never
// faster than it may, never jumping; where it is comes from the step alone; it pushes cars and her out of its way and
// knocks the street's people down.
import assert from 'node:assert/strict';
import { TICK } from '../shared/config/core.js';
import { TRAMS } from '../shared/config/city-life.js';
import { carCircles } from '../shared/car.js';
import { linesOf, onLine, Trams } from '../shared/trams.js';
import { NO_INPUT } from '../shared/sim.js';
import { W, test, run, play, alone, stand, input } from './lib/creatures.js';

const m = W.home.city, LINES = linesOf(W, m), START = W.home.start;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// how far a point is from the city's tram tracks
const tracks = m.map.rail.filter(r => r[0]).map(([, l]) => {
  const p = [];
  for (let i = 0; i < l.length; i += 2) p.push([m.x + l[i] / 10, m.z - l[i + 1] / 10]);
  return p;
});
function offTrack(x, z) {
  let best = Infinity;
  for (const w of tracks)
    for (let i = 0; i + 1 < w.length; i++) {
      const [a, b] = [w[i], w[i + 1]];
      if (Math.min(a[0], b[0]) - 5 > x || Math.max(a[0], b[0]) + 5 < x || Math.min(a[1], b[1]) - 5 > z || Math.max(a[1], b[1]) + 5 < z) continue;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, t = Math.max(0, Math.min(l, (x - a[0]) * tx + (z - a[1]) * tz));
      best = Math.min(best, Math.hypot(x - a[0] - tx * t, z - a[1] - tz * t));
    }
  return best;
}
/** A game with her on Warsaw's square, the trams round her. */
function inWarsaw() {
  const sim = alone();
  stand(sim, START.x, START.z, START.yaw);
  sim.step(NO_INPUT);
  return sim;
}

test('the lines: on the tram tracks, of a tram\'s length or more, with stops; their height goes on smoothly (on a bridge, the bridge\'s)', () => {
  assert.ok(LINES.length >= 20, `${LINES.length} lines`);
  for (const L of LINES) {
    assert.ok(L.len >= TRAMS.least && L.stops.length >= 2 && L.trams >= 1, `a line of ${L.len.toFixed(0)} m, ${L.stops.length} stops, ${L.trams} trams`);
    for (let i = 0; i < L.pts.length; i += 7) assert.ok(offTrack(L.pts[i][0], L.pts[i][1]) < 0.5, `line ${L.n}: a point ${offTrack(L.pts[i][0], L.pts[i][1]).toFixed(1)} m off the tracks`);
    for (let i = 1; i < L.pts.length; i++) assert.ok(Math.abs(L.pts[i][2] - L.pts[i - 1][2]) < 1, `line ${L.n}: its height jumps ${(L.pts[i][2] - L.pts[i - 1][2]).toFixed(1)} m`);
  }
});

test('a tram rides its whole line there and back in a round: it stands at every stop, never faster than TRAMS.speed, never jumps (a bot rides each line)', () => {
  for (const L of LINES) {
    const stood = new Set();
    let was = onLine(L, 0), most = 0, far = 0, near = Infinity;
    for (let t = TICK; t <= L.round; t += TICK * 6) {
      const on = onLine(L, t), step = Math.abs(on.s - was.s);
      assert.ok(step <= TRAMS.speed * TICK * 6 + 1e-6, `line ${L.n}: it jumped ${step.toFixed(2)} m at ${t.toFixed(1)} s`);
      most = Math.max(most, on.v);
      (far = Math.max(far, on.s)), (near = Math.min(near, on.s));
      if (on.stop) stood.add(Math.round(on.s));
      was = on;
    }
    assert.ok(most <= TRAMS.speed + 1e-6 && most > TRAMS.speed * 0.5, `line ${L.n}: at most ${most.toFixed(1)} m/s`);
    assert.ok(near < 1e-6 && Math.abs(far - L.way) < 1e-6, `line ${L.n}: it goes ${near.toFixed(1)}…${far.toFixed(1)} of ${L.way.toFixed(1)} m`);
    for (const s of L.stops) assert.ok([...stood].some(v => Math.abs(v - s) <= 1), `line ${L.n}: it did not stand at its stop ${s.toFixed(0)} m`);
    const back = onLine(L, L.round + 3), first = onLine(L, 3);
    assert.ok(Math.abs(back.s - first.s) < 1e-6, `line ${L.n}: a round later it is not where it was`);
  }
});

test('where the trams are comes from the step alone: a game made later at the same step sees them where another does', () => {
  const a = inWarsaw();
  play(a, 7);
  const b = inWarsaw();
  b.tick = a.tick - 1;
  b.step(NO_INPUT);
  assert.ok(a.trams.near.length > 0, 'no tram round her on Warsaw\'s square');
  assert.equal(JSON.stringify(b.trams.near), JSON.stringify(a.trams.near));
  // (and its cars lie on the tracks, one after another, a tram's length apart)
  for (const tr of a.trams.near) {
    for (const u of tr.units) assert.ok(offTrack(u.x, u.z) < 1, `a tram's car ${offTrack(u.x, u.z).toFixed(1)} m off the tracks`);
    assert.ok(Math.abs(flat(tr.units[0], tr.units[1]) - TRAMS.unit - TRAMS.gap) < 1.5, `its two cars ${flat(tr.units[0], tr.units[1]).toFixed(1)} m apart`);
  }
});

test('out of a real city there are no trams', () => {
  const sim = alone();
  stand(sim, W.spawn.x, W.spawn.z, W.spawn.yaw);
  play(sim, 1);
  assert.equal(sim.trams.near.length, 0);
});

test('a tram gives way to nothing: her car driven into it is put out of it; she on foot is; a person of the street is knocked down', () => {
  const sim = inWarsaw(), tr = sim.trams.near.find(o => !o.stop && o.v > 5) || sim.trams.near[0], u = tr.units[0];
  // (her car standing across its way, a few metres before it)
  const c = sim.car, ax = Math.sin(u.yaw), az = Math.cos(u.yaw);
  for (let i = 0; i < 60 * 6; i++) {
    const now = sim.trams.near.find(o => o.id === tr.id);
    if (!now) break;
    const f = now.units[0];
    if (i === 0) Object.assign(c, { x: f.x + ax * 12, z: f.z + az * 12, y: f.y, yaw: u.yaw + Math.PI / 2, vx: 0, vz: 0 });
    sim.step(input({}));
    const k = sim.trams.near.find(o => o.id === tr.id);
    if (!k) break;
    for (const unit of k.units)
      for (const q of Trams.circles(unit)) for (const o of carCircles(c)) assert.ok(Math.hypot(o.x - q.x, o.z - q.z) > o.r + q.r - 0.3, `her car is inside a tram at step ${i}`);
  }
  // (she on foot, where it will come)
  const sim2 = inWarsaw(), t2 = sim2.trams.near.find(o => !o.stop && o.v > 5);
  if (t2) {
    const f = t2.units[0];
    stand(sim2, f.x + Math.sin(f.yaw) * 8, f.z + Math.cos(f.yaw) * 8, 0);
    sim2.hero.y = f.y;
    for (let i = 0; i < 60 * 3; i++) {
      sim2.step(NO_INPUT);
      const k = sim2.trams.near.find(o => o.id === t2.id);
      if (k) for (const unit of k.units) for (const q of Trams.circles(unit)) assert.ok(Math.hypot(sim2.hero.x - q.x, sim2.hero.z - q.z) > q.r + 0.4 - 0.2, `she is inside a tram at step ${i}`);
    }
  }
  // (a person of the street on its track, before it)
  const sim3 = inWarsaw(), t3 = sim3.trams.near.find(o => !o.stop && o.v > 6);
  if (t3) {
    play(sim3, 0.5);
    const k = sim3.trams.near.find(o => o.id === t3.id) || t3, f = k.units[0], p = sim3.peds.list.find(o => o.state === 'walk');
    stand(sim3, f.x + Math.cos(f.yaw) * 20, f.z - Math.sin(f.yaw) * 20, 0); // (her by the track: the people far from her are gone)
    assert.ok(p, 'nobody walks round her');
    sim3.peds.list = [p];
    // (standing still: on her way to a door far off at no pace, so the walk does not take her back to her pavement)
    Object.assign(p, { x: f.x + Math.sin(f.yaw) * 7.5, z: f.z + Math.cos(f.yaw) * 7.5, y: f.y, v: 0, state: 'door', turn: null, to: { x: f.x + 500, z: f.z, yaw: 0 } });
    let down = false;
    for (let i = 0; i < 60 * 2 && !down; i++) (sim3.step(NO_INPUT), (down = p.state === 'down'));
    assert.ok(down, 'a tram went through a person');
  }
});

run();
