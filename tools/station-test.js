// The checks of Warsaw's Central station (shared/station.js, world/station-hall.js), run in Node with no browser:
//   node tools/station-test.js
// Its street doors stand on open ground round the station; F at one takes her into its hall under the city, F at the
// hall's doors out of the door she came in by, F at its stairs down to the passages under the station; the hall's
// walls hold her in; a Rzabka's door still takes her into the shop.
import assert from 'node:assert/strict';
import { STATION_HALL as R } from '../shared/config/station-hall.js';
import { NO_INPUT } from '../shared/sim.js';
import { isFree } from '../shared/map.js';
import { HERO } from '../shared/config/core.js';
import { W, test, run, play, alone, stand, input } from './lib/creatures.js';

const H = W.stationHall, m = W.home.city, AT = { x: m.x + R.at[0], z: m.z - R.at[1] };
const F = input({ use: true });

test('its street doors: a few, round the station, each on open ground where she can stand, its way out away from the station', () => {
  assert.ok(W.stationDoors.length >= 2 && W.stationDoors.length <= R.doors, `${W.stationDoors.length} doors`);
  for (const d of W.stationDoors) {
    assert.ok(Math.hypot(d.x - AT.x, d.z - AT.z) < R.near, 'a door far from the station');
    assert.ok(isFree(W, d.x, d.z, HERO.r, d.y), `a door in a wall at ${d.x.toFixed(1)}, ${d.z.toFixed(1)}`);
    const out = (d.x - AT.x) * Math.sin(d.yaw) + (d.z - AT.z) * Math.cos(d.yaw);
    assert.ok(out > 0, 'a door looks into the station');
  }
});

test('F at a street door: into the hall; its walls hold her; F at its doors: out of the door she came in by; F at its stairs: down to the passages', () => {
  const sim = alone(), h = sim.hero, d = W.stationDoors[1] || W.stationDoors[0];
  stand(sim, d.x, d.z, d.yaw);
  assert.ok(sim.station.near() && sim.station.near().to === 'in', 'by a street door F does not take her in');
  sim.step(F);
  assert.ok(Math.abs(h.y - H.y) < 0.01 && Math.hypot(h.x - H.in.x, h.z - H.in.z) < 0.01 && sim.events.some(e => e.kind === 'stationIn'), 'F did not take her into the hall');
  // (she runs about the hall: she stays in it, on its floor)
  for (const [mx, mz] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1]]) {
    play(sim, 6, input({ mx, mz, run: true }));
    assert.ok(Math.abs(h.x - H.x) < R.w / 2 && h.z > H.z - 0.01 && h.z < H.z + R.d && Math.abs(h.y - H.y) < 0.6, `she ran out of the hall to ${(h.x - H.x).toFixed(1)}, ${(h.z - H.z).toFixed(1)}, ${(h.y - H.y).toFixed(1)}`);
  }
  // (out: from by the hall's doors)
  stand(sim, H.exit.x, H.exit.z + 1.5, Math.PI);
  h.y = H.y;
  assert.equal(sim.station.near().to, 'out');
  sim.step(F);
  assert.ok(Math.hypot(h.x - d.x, h.z - d.z) < 0.01 && !W.underAt(h.x, h.z, h.y), 'F at the hall\'s doors did not take her out of the door she came in by');
  // (in again, and down the stairs)
  sim.step(NO_INPUT);
  sim.step(F);
  stand(sim, H.stairs.x, H.stairs.z - 1, 0);
  h.y = H.y;
  assert.equal(sim.station.near().to, 'trains', 'by the stairs F does not take her down');
  sim.step(F);
  assert.ok(Math.hypot(h.x - H.trains.x, h.z - H.trains.z) < 0.01 && Math.abs(h.y - H.trains.y) < 0.01 && sim.events.some(e => e.kind === 'platforms'), 'F at the stairs did not take her to the passages');
  assert.ok(Math.hypot(H.trains.x - AT.x, H.trains.z - AT.z) < 120, 'the passages she is taken to are not under the station');
  play(sim, 1);
  assert.ok(Math.abs(h.y - H.trains.y) < 0.6, 'she fell through the passage\'s floor');
});

test('a Rzabka\'s street door still takes her into the shop, not into the station', () => {
  const sim = alone(), d = W.shopDoors[0];
  stand(sim, d.x, d.z, d.yaw);
  sim.step(F);
  assert.ok(Math.abs(sim.hero.y - W.shopRoom.y) < 0.01, 'a Rzabka\'s door did not take her into the shop');
});

run();
