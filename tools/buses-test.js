// The checks of the buses and the taxis of Warsaw's streets (shared/buses.js, traffic.js), run in Node with no browser:
//   node tools/buses-test.js
// The drivers of a real city drive buses and taxis too (BUSES.types); a bus is yellow, twelve metres long, its sides
// closed by its circles; it stands at the stops on its way; it keeps out of the walls as every driver.
import assert from 'node:assert/strict';
import { BUSES } from '../shared/config/city-life.js';
import { CARS } from '../shared/config/vehicles.js';
import { carCircles, specOf } from '../shared/car.js';
import { NO_INPUT } from '../shared/sim.js';
import { W, test, run, alone, stand } from './lib/creatures.js';

const START = W.home.start, m = W.home.city;
const shelters = (() => {
  const k = m.props.kinds.indexOf('shelter');
  return m.props.props.filter(p => p[0] === k).map(([, px, py]) => ({ x: m.x + px / 10, z: m.z - py / 10 }));
})();

test('a bus is twelve metres of closed sides: its circles one after another, no gap a car\'s nose goes through; a car keeps its three', () => {
  const bus = { type: 'bus', x: 0, z: 0, yaw: 0 }, S = specOf(bus), k = carCircles(bus);
  assert.ok(S.len === CARS.bus.len && S.width === CARS.bus.width, 'a bus is not its own size');
  for (let i = 1; i < k.length; i++) assert.ok(Math.abs(k[i - 1].z - k[i].z) <= 2 * k[i].r + 1e-9, `a gap between its circles ${i - 1} and ${i}`);
  assert.ok(Math.abs(k[0].z - k[k.length - 1].z) + 2 * k[0].r >= CARS.bus.len - 1e-9, 'its circles are shorter than the bus');
  assert.equal(carCircles({ type: 'sedan', x: 0, z: 0, yaw: 0 }).length, 3, 'a car is not three circles any more');
});

test('three minutes of Warsaw\'s streets: buses (yellow) and taxis drive them; a bus stands at a stop on its way; none ends in a wall', () => {
  const sim = alone();
  sim.life = 0; // (the street lives: alone() has it stand)
  stand(sim, START.x, START.z, START.yaw);
  const seen = new Map(), stood = new Set();
  for (let i = 0; i < 60 * 180; i++) {
    sim.step(NO_INPUT);
    if (i % 10) continue;
    for (const c of sim.cars) {
      if (!c.driver) continue;
      seen.set(c.id, c);
      if (c.type === 'bus' && Math.hypot(c.vx, c.vz) < 0.3 && c.driver.stop && shelters.some(s => Math.hypot(s.x - c.x, s.z - c.z) < BUSES.side + 6)) stood.add(c.id);
    }
  }
  const all = [...seen.values()], buses = all.filter(c => c.type === 'bus'), taxis = all.filter(c => c.type === 'taxi');
  assert.ok(buses.length >= 2 && taxis.length >= 2, `${buses.length} buses, ${taxis.length} taxis of ${all.length} drivers`);
  assert.ok(buses.every(c => c.color === BUSES.color), 'a bus is not yellow');
  assert.ok(stood.size >= 1, `no bus of ${buses.length} stood at a stop`);
  for (const c of sim.cars.filter(o => o.driver)) assert.ok(!carCircles(c).some(k => W.col.blocked(k.x, k.z)), `a driver's ${c.type} ends in a wall at ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`);
});

run();
