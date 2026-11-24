// The checks of a real city's street life online (shared/room-peds.js, trams.js, protocol.js packPed), run in Node:
//   node tools/city-online-test.js
// The people of Warsaw's streets are the room's, one street for everybody: they live round every player, a player's
// own game has none; her page is sent each only when what she does changes and goes the walkers on itself; a player's
// car runs one down in the room. The trams are where the room's step her keys are stepped at has them, on her page as
// in the room. The station's doors take her in online too.
import assert from 'node:assert/strict';
import { TICK, NET } from '../shared/config/core.js';
import { PEDS } from '../shared/config/city-life.js';
import { PROTOCOL, packInput } from '../shared/protocol.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { Link } from '../client/link.js';
import { W, test, run, input } from './lib/creatures.js';
import { roomOf, put, steps } from './lib/online.js';

const START = W.home.start;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** A room of two players on Warsaw's square, a few metres apart, its steps for `secs`; and what each was sent. */
function warsaw(secs) {
  const { room, ps, got } = roomOf(2);
  ps.forEach((p, i) => put(p.sim.hero, START.x + i * 4, START.z, START.yaw));
  steps(room, ps, Math.round(secs / TICK));
  return { room, ps, got };
}
/** A page fed what one player was sent. */
function pageOf(p, got) {
  const page = new Link(new Sim(W), () => {});
  page.take({ t: 'hi', v: PROTOCOL, id: p.id, name: p.name, kept: '' });
  for (const m of got.filter(m => m.t === 's')) page.take(m);
  return page;
}

test('the people of the street are the room\'s: round the players in Warsaw, none in a player\'s own game; her page has those in her sight, the walkers where the room has them', () => {
  const { room, ps, got } = warsaw(8), L = room.peds.list;
  assert.ok(L.length >= 20 && L.length <= 2 * PEDS.most, `${L.length} people round the players`);
  assert.ok(ps.every(p => p.sim.peds.off && !p.sim.peds.list.length), 'a player\'s own game has people of its own');
  const page = pageOf(ps[0], got[0]), seen = page.pedsAt(room.tick), h = ps[0].sim.hero;
  const sight = L.filter(o => Math.abs(o.x - h.x) <= NET.sight && Math.abs(o.z - h.z) <= NET.sight);
  assert.equal(seen.length, sight.length, 'her page has not the people in her sight');
  for (const o of sight.filter(q => q.state === 'walk')) {
    const s = seen.find(q => q.id === o.id);
    assert.ok(s && flat(s, o) < 0.05, `her page has a walker ${s ? flat(s, o).toFixed(2) + ' m' : 'nowhere'} from where the room has her`);
  }
});

test('a walker is sent once a stretch of her walk, not every snapshot: the street costs her line little', () => {
  const { got } = warsaw(10), snaps = got[0].filter(m => m.t === 's');
  const sent = snaps.reduce((n, m) => n + (m.pd ? m.pd.length : 0), 0), bytes = snaps.reduce((n, m) => n + JSON.stringify(m.pd || []).length, 0);
  const each = snaps.at(-1) ? 30 : 0;
  assert.ok(sent < snaps.length * each * 0.25, `${sent} people sent in ${snaps.length} snapshots`);
  assert.ok(bytes / snaps.length < 400, `the street is ${(bytes / snaps.length).toFixed(0)} bytes a snapshot`);
});

test('a player\'s car runs a person down in the room: she is thrown, the driver is told; the page sees her down', () => {
  const { room, ps, got } = warsaw(4), [p] = ps, o = room.peds.list.find(q => q.state === 'walk');
  assert.ok(o, 'nobody walks round them');
  // (her car, called and driven at the person along her pavement, fast)
  steps(room, ps, 2, j => (j === 0 ? input({ swap: true, aim: 0 }) : NO_INPUT));
  const c = p.sim.car;
  assert.ok(c, 'C called no car of hers');
  const pts = W.pedLoops[o.loop].pts, a = pts[o.k], b = pts[(o.k + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
  o.v = 0;
  o.turn = null;
  Object.assign(c, { x: o.x - dx * 3.4, z: o.z - dz * 3.4, y: W.groundAt(o.x, o.z), yaw: Math.atan2(dx, dz), vx: dx * 15, vz: dz * 15 });
  Object.assign(p.sim.hero, { inCar: true, x: c.x, z: c.z, y: c.y });
  for (let i = 0; i < 40 && o.state !== 'down'; i++) {
    room.input(p, [packInput(p.seq + 1, input({ throttle: 1 }))]);
    room.step();
  }
  assert.equal(o.state, 'down', 'her car went through the person');
  assert.ok(p.sim.events.some(e => e.kind === 'runDown'), 'the driver was not told');
  steps(room, ps, NET.snap * 2);
  const page = pageOf(p, got[0]), s = page.pedsAt(room.tick).find(q => q.id === o.id);
  assert.ok(s && s.state === 'down', 'her page does not see her down');
});

test('the trams are where the room\'s step has them, in the room\'s game of her and on her page alike', () => {
  const { room, ps } = warsaw(3), [p] = ps;
  const page = new Link(new Sim(W), () => {});
  Object.assign(page.sim.hero, { x: p.sim.hero.x, z: p.sim.hero.z }); // (her page has her where the room does)
  page.sim.trams.at = room.tick;
  page.sim.trams.step();
  p.sim.trams.at = room.tick;
  p.sim.trams.step();
  assert.ok(p.sim.trams.near.length > 0, 'no tram round her online');
  assert.equal(JSON.stringify(page.sim.trams.near), JSON.stringify(p.sim.trams.near));
});

test('online the station\'s street door takes her into its hall (her F is a key the room steps)', () => {
  const { room, ps } = roomOf(1), [p] = ps, d = W.stationDoors[0];
  put(p.sim.hero, d.x, d.z, d.yaw);
  steps(room, ps, 1, () => input({ use: true }));
  assert.ok(Math.abs(p.sim.hero.y - W.stationHall.y) < 0.01, 'F at the station\'s door did not take her in online');
});

run();
