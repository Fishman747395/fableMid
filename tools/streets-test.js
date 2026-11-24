// The checks of a car's way about Warsaw (shared/map.js: the rails of its bridges, the kerbs), run in Node, no browser:
//   node tools/streets-test.js
// The real city draws every way OpenStreetMap marks as a bridge as a deck of its own: a street's bridge, and beside it
// the cycle path's and the footway's; and many a footway along a street is such a slab, up to a metre over the
// asphalt. A car must cross the Vistula by every bridge, and take a kerb as a bump: onto the pavement and off it.
// Played on the real map at places found on it by what they are; no luck.
import assert from 'node:assert/strict';
import { CORE_CAR } from '../shared/config/vehicles.js';
import { carLand, floorAt } from '../shared/map.js';
import { W, test, input, alone, stand, run } from './lib/creatures.js';

const CITY = W.home.city, D = CITY.map, LAND = carLand(W);
const streets = W.roads.filter(rd => rd.real === CITY.id);
const here = (x, z) => `(${(x - CITY.x).toFixed(0)}, ${(CITY.z - z).toFixed(0)})`; // a place in the map's own metres
const speed = c => Math.hypot(c.vx, c.vz);
const inside = (rings, x, y) => {
  let hit = false;
  for (const r of rings)
    for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2)
      if (r[i + 1] > y !== r[j + 1] > y && x < r[i] + ((y - r[i + 1]) / (r[j + 1] - r[i + 1])) * (r[j] - r[i])) hit = !hit;
  return hit;
};
const areaOf = r => {
  let a = 0;
  for (let i = 0, n = r.length; i < n; i += 2) a += r[i] * r[(i + 3) % n] - r[(i + 2) % n] * r[i + 1];
  return Math.abs(a) / 200;
};
// the Vistula: the map's waters of over 5 hectares (the river is drawn in pieces)
const RIVER = D.water.filter(w => areaOf(w[0]) > 50000);
const wet = (x, z) => RIVER.some(w => inside(w, (x - CITY.x) * 10, (CITY.z - z) * 10));
// its bridges: the streets of the traffic with a deck over it. The long ones run from bank to bank
const BRIDGES = streets.filter(rd => rd.deck.some((d, i) => d && wet(rd.pts[i][0], rd.pts[i][1])));
const lengthOf = rd => rd.pts.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - rd.pts[i - 1][0], p[1] - rd.pts[i - 1][1]) : 0), 0);
// a kerb: a street's point on the ground with free ground to a side of it where a deck's side stands over the car's
// step (CORE_CAR.step) and under what is over the car (CORE_CAR.deck); n: the way across the street to it
const KERBS = (() => {
  const list = [];
  for (const rd of streets) {
    if (list.length && list[list.length - 1].rd === rd) continue;
    rd.pts.some((p, i) => {
      if (rd.deck[i]) return false;
      return [1, -1].some(sd => {
        const nx = -rd.tan[i][1] * sd, nz = rd.tan[i][0] * sd, far = rd.w / 2 + 6;
        let y = W.groundAt(p[0], p[1]), rise = 0;
        for (let d = -6; d <= far + 6; d += 0.5) {
          const x = p[0] + nx * d, z = p[1] + nz * d;
          if (W.col.blocked(x, z)) return false;
          if (d <= 0) continue;
          const f = LAND.landAt(x, z, y);
          rise = Math.max(rise, f - y);
          y = f;
        }
        return rise > CORE_CAR.step && list.push({ rd, x: p[0], z: p[1], nx, nz, far, rise }) > 0;
      });
    });
  }
  return list;
})();
// where two streets of the traffic meet: a point of one within 1 m of a point of another, both on the ground, not at
// the first one's ends; one for a street, forty of them spread over the city
const MEETS = (() => {
  const cells = new Map(), key = (x, z) => Math.floor(x / 4) * 100003 + Math.floor(z / 4), list = [];
  streets.forEach(rd => rd.pts.forEach((p, i) => !rd.deck[i] && (cells.get(key(p[0], p[1])) || cells.set(key(p[0], p[1]), []).get(key(p[0], p[1]))).push({ rd, i })));
  streets.forEach(rd => {
    for (let i = 5; i < rd.pts.length - 5; i++) {
      const p = rd.pts[i];
      if (!rd.deck[i] && (cells.get(key(p[0], p[1])) || []).some(q => q.rd !== rd && Math.hypot(q.rd.pts[q.i][0] - p[0], q.rd.pts[q.i][1] - p[1]) < 1)) return void list.push({ rd, i });
    }
  });
  return list.filter((q, k) => k % Math.ceil(list.length / 40) === 0);
})();

/** A game with her at the wheel of her car at a place, its nose along (dx, dz), on the land at about y. */
function seat(x, z, dx, dz, y = W.groundAt(x, z)) {
  const sim = alone(), c = sim.car;
  sim.trams.off = true; // (the streets' own shapes: a tram on its way would push the car, as it does in the game: trams-test.js)
  sim.cars = [c];
  Object.assign(c, { x, z, yaw: Math.atan2(dx, dz), y: LAND.landAt(x, z, y), vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, air: false });
  Object.assign(sim.hero, { inCar: true, x, z });
  return sim;
}
/**
 * Drives her car along a line of points ([x, z]) at about `v` m/s, steering at the next one: true if it comes to the
 * last. Standing for 3 s it has been stopped. slow: its lowest speed on the way, once it has come up to speed.
 */
function drive(sim, pts, v = 16) {
  const c = sim.car, out = { came: false, slow: Infinity, x: 0, z: 0 };
  let k = 0, still = 0, rolls = false;
  for (let s = 0; s < 60 * 150; s++) {
    while (k < pts.length - 1 && Math.hypot(pts[k][0] - c.x, pts[k][1] - c.z) < 9) k++;
    let turn = Math.atan2(pts[k][0] - c.x, pts[k][1] - c.z) - c.yaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    sim.step(input({ throttle: speed(c) < v ? 1 : 0, steer: Math.max(-1, Math.min(1, turn * 2)) }));
    rolls = rolls || speed(c) > 0.8 * v;
    if (rolls) out.slow = Math.min(out.slow, speed(c));
    still = speed(c) < 1 && s > 90 ? still + 1 : 0;
    if (still > 180) break;
    if (k === pts.length - 1 && Math.hypot(pts[k][0] - c.x, pts[k][1] - c.z) < 9) {
      out.came = true;
      break;
    }
  }
  return Object.assign(out, { x: c.x, z: c.z });
}
// a street's points the way `dir` (1: as they are; -1: back)
const way = (rd, dir) => (dir > 0 ? rd.pts : [...rd.pts].reverse());

test('the places the tests are played at are what they are taken for', () => {
  assert.ok(RIVER.length >= 2, 'no Vistula in the map');
  assert.ok(BRIDGES.length >= 6 && BRIDGES.filter(rd => lengthOf(rd) > 400).length >= 4, `${BRIDGES.length} bridges over the Vistula`);
  for (const rd of BRIDGES) assert.ok(rd.pts.some((p, i) => rd.deck[i] && rd.hs[i] - W.groundAt(p[0], p[1]) > 1), `the bridge ${rd.id} is not over the river's bed`);
  // one of them has another deck beside it at its height: a cycle path's or a footway's own bridge, narrow
  const beside = BRIDGES.some(rd => rd.pts.some((p, i) => {
    const d = W.deckAt(p[0], p[1], rd.hs[i] + CORE_CAR.deck, 0, 6);
    return d && d.half < rd.w / 2;
  }));
  assert.ok(beside, 'no bridge with a narrow deck beside the street\'s');
  assert.ok(KERBS.length > 20 && KERBS.every(k => k.rise <= CORE_CAR.deck + 1e-6), `${KERBS.length} kerbs`);
  assert.ok(MEETS.length > 20, `${MEETS.length} places where two streets meet`);
});

test('a car crosses the Vistula by every bridge, from one bank to the other (the way its traffic goes; both ways where it goes both), and is never stopped', () => {
  for (const rd of BRIDGES)
    for (const dir of rd.oneway ? [rd.oneway] : [1, -1]) {
      const pts = way(rd, dir), [x, z] = pts[0], tx = pts[1][0] - x, tz = pts[1][1] - z;
      const got = drive(seat(x, z, tx, tz, rd.hs[dir > 0 ? 0 : rd.pts.length - 1] + 0.5), pts);
      assert.ok(got.came, `on the bridge ${rd.id} (${here(x, z)} to ${here(...pts[pts.length - 1])}) the car stood at ${here(got.x, got.z)}`);
      assert.ok(got.slow > 8, `on the bridge ${rd.id} it slowed to ${got.slow.toFixed(1)} m/s`);
    }
});

test('she crosses the Vistula on foot by a bridge, there and back: her feet on its deck all the way', () => {
  const rd = BRIDGES.filter(q => !CITY.at(q.pts[0][0], q.pts[0][1]) || Math.abs(q.pts[0][0] - CITY.x) < CITY.half - 20).sort((a, b) => lengthOf(b) - lengthOf(a))[0];
  for (const dir of [1, -1]) {
    const pts = way(rd, dir), sim = alone(), h = stand(sim, pts[0][0], pts[0][1]);
    sim.trams.off = true;
    h.y = floorAt(W, h.x, h.z, rd.hs[dir > 0 ? 0 : rd.pts.length - 1] + 0.3);
    let k = 0, still = 0, over = 0;
    for (let s = 0; s < 60 * 120 && still < 120; s++) {
      while (k < pts.length - 1 && Math.hypot(pts[k][0] - h.x, pts[k][1] - h.z) < 4) k++;
      const dx = pts[k][0] - h.x, dz = pts[k][1] - h.z, d = Math.hypot(dx, dz) || 1, px = h.x, pz = h.z;
      if (k === pts.length - 1 && d < 4) break;
      sim.step(input({ mx: dx / d, mz: dz / d, run: true }));
      still = Math.hypot(h.x - px, h.z - pz) < 0.01 ? still + 1 : 0;
      if (wet(h.x, h.z)) (over++, assert.ok(h.y - W.groundAt(h.x, h.z) > 1 && !h.air, `over the river she is not on the deck, at ${here(h.x, h.z)}`));
    }
    assert.ok(k === pts.length - 1 && still < 120 && over > 600, `she stood at ${here(h.x, h.z)}, point ${k} of ${pts.length}`);
  }
});

test('a kerb is a bump to a car: across a street at an angle onto the pavement and back it is not stopped, at a street in every twenty-five', () => {
  let tried = 0;
  for (let q = 0; q < streets.length; q += 25) {
    const rd = streets[q], i = rd.pts.length >> 1;
    if (rd.pts.length < 12 || rd.deck.some(Boolean)) continue;
    const [px, pz] = rd.pts[i], [tx, tz] = rd.tan[i], a = Math.PI / 6, far = (rd.w / 2 + 8) / Math.sin(a);
    for (const sd of [1, -1]) {
      const dx = tx * Math.cos(a) - tz * sd * Math.sin(a), dz = tz * Math.cos(a) + tx * sd * Math.sin(a);
      // (a house or a parked thing in the way is a wall, not a kerb: another place)
      let free = true;
      for (let d = -2; d <= far + 4 && free; d += 0.5) for (const o of [-1.2, 0, 1.2]) free = free && !W.col.blocked(px + dx * d - dz * o, pz + dz * d + dx * o);
      if (!free) continue;
      tried++;
      const sim = seat(px, pz, dx, dz), out = drive(sim, [[px + dx * far, pz + dz * far]], 10);
      assert.ok(out.came && out.slow > 5, `off the street ${rd.id} at ${here(px, pz)} the car ${out.came ? 'slowed to ' + out.slow.toFixed(1) + ' m/s' : 'stood at ' + here(out.x, out.z)}`);
      const back = drive(seat(px + dx * far, pz + dz * far, -dx, -dz), [[px, pz]], 10); // (and off the pavement, back onto the asphalt)
      assert.ok(back.came && back.slow > 5, `back onto the street ${rd.id} at ${here(px, pz)} the car ${back.came ? 'slowed to ' + back.slow.toFixed(1) + ' m/s' : 'stood at ' + here(back.x, back.z)}`);
    }
  }
  assert.ok(tried > 40, `tried at ${tried} places only`);
});

test('a raised footway by a street (a slab of its own, over a car\'s step) is a kerb too: a car drives onto it and on, at every such place', () => {
  for (const k of KERBS) {
    const sim = seat(k.x - k.nx * 5, k.z - k.nz * 5, k.nx, k.nz);
    const out = drive(sim, [[k.x + k.nx * (k.far + 5), k.z + k.nz * (k.far + 5)]], 10);
    assert.ok(out.came && out.slow > 4, `at ${here(k.x, k.z)} by the street ${k.rd.id}, before a kerb of ${k.rise.toFixed(2)} m, the car ${out.came ? 'slowed to ' + out.slow.toFixed(1) + ' m/s' : 'stood at ' + here(out.x, out.z)}`);
  }
});

test('a car is not stopped where two streets meet: along its street through the crossing, 40 m before it to 40 m past it', () => {
  for (const { rd, i } of MEETS) {
    const a = Math.max(0, i - 5), b = Math.min(rd.pts.length - 1, i + 5), pts = rd.pts.slice(a, b + 1);
    const out = drive(seat(pts[0][0], pts[0][1], rd.tan[a][0], rd.tan[a][1]), pts);
    assert.ok(out.came && out.slow > 8, `through the crossing at ${here(...rd.pts[i])} on ${rd.id} the car ${out.came ? 'slowed to ' + out.slow.toFixed(1) + ' m/s' : 'stood at ' + here(out.x, out.z)}`);
  }
});

run();
