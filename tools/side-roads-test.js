// The first zone's side roads and stops (tools/worldgen/ROAD-FILL-TASK.md): the lanes are roads a car drives to their
// ends, nothing stands on them, a place stands at each end, and the Tract has no long stretch with nothing to turn to.
//   node tools/side-roads-test.js ["a part of a test's name"]
import assert from 'node:assert/strict';
import { test, run, W } from './lib/isle.js';
import { driveLine, whyAt, landOf } from './lib/road-fill.js';
import { measure } from './road-fill-bot.js';
import { ISLE } from '../shared/config/island.js';
import { WAYS, STOPS, KNOLLS } from '../shared/config/worldgen.js';
import { STOP } from '../shared/config/stops.js';
import { placeOf, thingAt } from '../shared/quest-places.js';

const G = W.island, lanes = W.roads.filter(r => r.kind === 'lane' && G.stops.some(q => q.way === r.id)); // (the lanes to the stops: the mine's lane is the plan's own)
// a lane's points from the road it leaves to its stop
const fromRoad = rd => {
  const s = G.stops.find(q => q.way === rd.id), n = rd.pts.length;
  return Math.hypot(rd.pts[0][0] - s.x, rd.pts[0][1] - s.z) < Math.hypot(rd.pts[n - 1][0] - s.x, rd.pts[n - 1][1] - s.z) ? rd.pts.slice().reverse() : rd.pts.slice();
};

test('the zone has knolls, and stops along its roads with a lane to each: a road of its own kind, as wide as a car needs, within its grade', () => {
  assert.ok(G.knolls.length >= 12, `only ${G.knolls.length} knolls`);
  for (const k of G.knolls) assert.ok(Object.keys(KNOLLS.lands).includes(landOf(W, k.x, k.z)), 'a knoll outside the zone');
  assert.ok(G.stops.length >= 25, `only ${G.stops.length} stops`);
  assert.equal(lanes.length, G.stops.length, 'a stop without its lane on the island');
  for (const rd of lanes) {
    assert.ok(rd.w >= 5 && rd.w === ISLE.roads.w.lane, `${rd.id} is ${rd.w} m wide`);
    for (let i = 1; i < rd.pts.length; i++) {
      const d = rd.len[i] - rd.len[i - 1];
      if (d > 2) assert.ok(Math.abs(rd.hs[i] - rd.hs[i - 1]) / d <= WAYS.lane.grade * 1.25 + 0.01, `${rd.id} climbs ${(Math.abs(rd.hs[i] - rd.hs[i - 1]) / d).toFixed(3)} at its point ${i}`);
    }
    const len = rd.len[rd.len.length - 1];
    assert.ok(len > 60 && len < 3 * STOPS.off[1], `${rd.id} is ${len.toFixed(0)} m long`);
  }
});

test('nothing stands on a lane: no wall and no tree on its carriageway from end to end (a fence has a gap where it crosses)', () => {
  for (const rd of lanes)
    for (let i = 0; i < rd.pts.length; i++) {
      const [x, z] = rd.pts[i], [tx, tz] = rd.tan[i];
      for (const off of [-rd.w / 2, -1.2, 0, 1.2, rd.w / 2]) {
        const px = x - tz * off, pz = z + tx * off;
        assert.ok(!W.col.blocked(px, pz, false, -Infinity), `a wall on ${rd.id} at ${px.toFixed(0)}, ${pz.toFixed(0)}: ${whyAt(W, px, pz)}`);
      }
      for (const t of W.trees.cell(Math.floor(x / 64), Math.floor(z / 64)).trees) assert.ok(Math.hypot(t.x - x, t.z - z) > rd.w / 2 + t.r, `a tree on ${rd.id} at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`);
    }
});

test('her car, driven by its pedals, takes every lane from the road to its stop: it strikes nothing, never hangs, and arrives', () => {
  for (const rd of lanes) {
    const r = driveLine(W, fromRoad(rd), { cruise: 10, near: 9 });
    assert.ok(r.arrived, `${rd.id}: the car did not arrive (${r.far.toFixed(0)} of ${r.total.toFixed(0)} m)${r.stuck ? ': it hung by ' + whyAt(W, r.stuck.x, r.stuck.z) : ''}`);
    assert.equal(r.hits, 0, `${rd.id}: the car struck something${r.hitAt ? ' at ' + r.hitAt.x.toFixed(0) + ', ' + r.hitAt.z.toFixed(0) + ': ' + whyAt(W, r.hitAt.x, r.hitAt.z) : ''}`);
    assert.ok(r.off < 9, `${rd.id}: the car went ${r.off.toFixed(1)} m off the lane`);
  }
});

test('a place stands at the lanes\' ends: nearly every stop, every kind of them, each named, its spots on free dry ground; a camp has its pack and its chest', () => {
  const set = G.stops.filter(s => s.kind !== 'villa'); // (a villa's spot is a stop of the generator's too: its place is the villa, tools/villas-test.js)
  assert.ok(W.stops.length >= 0.8 * set.length, `${W.stops.length} of ${set.length} stops stand`);
  for (const kind of Object.keys(STOP.words)) assert.ok(W.stops.some(s => s.kind === kind), `no ${kind} stands`);
  assert.equal(new Set(W.stops.map(s => s.key)).size, W.stops.length, 'two stops of one key');
  for (const s of W.stops) {
    assert.ok(s.name && STOP.names[s.kind].includes(s.name), `${s.key} has no name`);
    const rd = W.roads.find(r => r.id === s.way), end = rd.pts.reduce((b, q) => Math.min(b, Math.hypot(q[0] - s.x, q[1] - s.z)), Infinity);
    assert.ok(end < 45, `${s.key} stands ${end.toFixed(0)} m from its lane's end`);
    for (const q of s.spots) {
      assert.ok(!W.col.blocked(q.x, q.z, false, -Infinity), `${s.key}: its spot ${q.name} is in a wall`);
      assert.ok(W.waterAt(q.x, q.z) <= W.groundAt(q.x, q.z), `${s.key}: its spot ${q.name} is in water`);
    }
    assert.equal(placeOf(W, s.key).x, s.x, `the quests do not find ${s.key}`);
    if (s.kind === 'camp' || s.kind === 'den') {
      const p = W.packs.find(q => q.layer === 'stop' && Math.hypot(q.x - s.x, q.z - s.z) < 2);
      assert.ok(p && p.kind === (s.kind === 'den' ? 'wolf' : STOP.camp.kind) && p.kind === (STOP.camp.kinds[s.land] || STOP.camp.kind) && p.lv === s.lv, `${s.key} has no pack, or not its land's`);
      if (s.kind === 'camp') assert.ok(W.kits.list.some(q => q.kind === 'chest' && Math.hypot(q.x - s.x, q.z - s.z) < s.r), `${s.key} has no chest`);
      assert.ok(thingAt(W, s.key), `${s.key}: no ground for a task's thing`);
    }
  }
  for (const [from, to] of Object.entries(W.stopLinks)) assert.ok(placeOf(W, from) && placeOf(W, from).key === to, `the link ${from} leads nowhere`);
});

test('driving the Tract through the zone at 30 m/s there is no stretch of 25 s with nothing to turn to (it was 45 s), nor one of 25 s with nothing to look at', () => {
  const m = measure(W, 'tract', 30);
  assert.ok(m.drive.arrived, 'the car did not come to the zone\'s end');
  assert.ok(m.longest.turn <= 25, `${m.longest.turn} s with nothing to turn to (from ${m.gaps.turn[0]?.[0]} s, at ${m.gaps.turn[0]?.[2]}, ${m.gaps.turn[0]?.[3]})`);
  assert.ok(m.longest.look <= 25, `${m.longest.look} s with nothing to look at`);
  console.log(`      the Tract: ${m.km.toFixed(1)} km in ${m.secs} s; nothing to look at ${m.longest.look} s at the longest, nothing to turn to ${m.longest.turn} s; ${m.seen} places in sight on the way, ${m.turnable} of them by a car's road`);
});

run();
