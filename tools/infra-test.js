// The infrastructure of the island (shared/infra.js, infra-hope.js, infra-parts.js, graves.js; numbers
// config/infra.js), run in Node with no browser:  node tools/infra-test.js ["a part of a test's name"]
// The same layer from the same seed; the hero pair where the owner's painting has it; nothing of it on a road or at
// a junction, on a portal, a task's place, a pack's home, the town's wall, the abandoned town or Тихий Брод; the
// roads still driven (a car along the Tract from the port to the gate, and round the ring road); something to look
// at often enough along the main roads; the farms, the scrapyard, the market, the cemetery, the pumping station, the
// turbines and their line where the layout says; the dead rise in the cemetery by night only; and the layer moves
// NOTHING laid before it (the island without it has the very same packs, kits, things, places and roads).
import assert from 'node:assert/strict';
import { INFRA as C, HOPE_INFRA as H, GRAVES, PARTS } from '../shared/config/infra.js';
import { TICK } from '../shared/config/core.js';
import { buildIsland } from '../shared/island.js';
import { NO_INPUT } from '../shared/sim.js';
import { inWall } from '../shared/hope-wall.js';
import { stepOf } from '../shared/daytime.js';
import { Graves } from '../shared/graves.js';
import { W, test, run, alone, stand } from './lib/isle.js';

const I = W.infra, hope = W.hopeWall, road = id => W.roads.find(r => r.id === id);
const of = kind => I.sites.filter(s => s.kind === kind), one = kind => of(kind)[0];
const from = s => Math.hypot(s.x - hope.x, s.z - hope.z), bearing = s => (Math.atan2(s.z - hope.z, s.x - hope.x) * 180) / Math.PI; // (0 east, 90 south, -90 north)
const walls = [];
W.solids.near(-1e5, -1e5, 1e5, 1e5, b => void (b.infra && walls.push(b)));
const plain = o => JSON.stringify(o, (k, v) => (typeof v === 'function' ? undefined : typeof v === 'number' ? Math.round(v * 1000) / 1000 : v));

test('the layer is there, and the same from the same seed', () => {
  assert.ok(I && I.sites.length > 40 && I.things.length > 500 && walls.length > 500, 'no layer');
  assert.deepEqual(I.left, [], 'something of it found no room: ' + I.left.join('; '));
  for (const t of I.things) assert.ok(Number.isFinite(t.x + t.y + t.z + t.yaw) && t.part, 'a thing with no place');
  assert.equal(plain(buildIsland().infra), plain(I), 'another build of the same seed laid it otherwise');
});

test('the hero pair on the Tract: the gas station on the right and the checkpoint on the left, just ahead of the painting\'s camera at 1400 m', () => {
  const st = of('station').find(s => s.fixed), cp = of('checkpoint').find(s => s.fixed);
  assert.ok(st && cp, 'the pair is not laid');
  assert.ok(st.road === 'tract' && st.side === 1 && st.at > 1400 && st.at < 1460, `the station is at ${st.at} m, side ${st.side}`);
  assert.ok(cp.road === 'tract' && cp.side === -1 && cp.at > 1400 && cp.at < 1460, `the checkpoint is at ${cp.at} m, side ${cp.side}`);
  const parts = n => I.things.filter(t => t.site === n).map(t => t.part);
  for (const p of ['canopy', 'pump', 'shop', 'truck', 'tyre', 'barrel', 'billboard']) assert.ok(parts(st.n).includes(p), 'the station has no ' + p);
  for (const p of ['tower', 'booth', 'sandbags', 'boom', 'jersey']) assert.ok(parts(cp.n).includes(p), 'the checkpoint has no ' + p);
  assert.ok(I.signs.some(s => s.site === st.n && s.name === 'gas') && I.signs.some(s => s.site === st.n && s.name === 'hope') && I.signs.some(s => s.site === cp.n && s.name === 'checkpoint'), 'a sign is missing');
  // (its forecourt is level with the road: the lot cut into the hillside)
  const g = I.ground.find(q => q.site === st.n);
  assert.ok(Math.abs(W.groundAt(g.x, g.z) - st.y) < 0.6, `the forecourt lies ${(W.groundAt(g.x, g.z) - st.y).toFixed(1)} m off the road's height`);
});

test('nothing of it stands on a road or at a junction: every wall and every laid ground is clear of every carriageway', () => {
  for (const b of walls) for (const [x, z] of [[b.minX, b.minZ], [b.maxX, b.minZ], [b.minX, b.maxZ], [b.maxX, b.maxZ]]) assert.ok(W.roadClear(x, z, 0.5), `a wall of site ${b.site} is within half a metre of a road at ${Math.round(x)}, ${Math.round(z)}`);
  for (const g of I.ground) {
    const s = Math.sin(g.yaw), c = Math.cos(g.yaw);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0], [0, -1], [0, 1]]) {
      const x = g.x + (s * a * g.l) / 2 - (c * b * g.w) / 2, z = g.z + (c * a * g.l) / 2 + (s * b * g.w) / 2;
      assert.ok(W.roadClear(x, z, 0), `the ${g.kind} of site ${g.site} lies on a road at ${Math.round(x)}, ${Math.round(z)}`);
    }
  }
  for (const s of I.sites) assert.ok(!W.roads.some(r => r.deck.some((d, i) => d && Math.hypot(r.pts[i][0] - s.x, r.pts[i][1] - s.z) < s.r + 8)), `the ${s.kind} at ${s.x}, ${s.z} stands by a bridge`);
});

test('no site overlaps a portal, a task\'s place, a stop, a pack\'s home, a place of the plan, the wall, the abandoned town or Тихий Брод', () => {
  const near = (s, p, d) => p && Math.hypot(p.x - s.x, p.z - s.z) < d;
  for (const s of I.sites) {
    const say = what => `the ${s.kind} at ${Math.round(s.x)}, ${Math.round(s.z)} is on ${what}`;
    for (const p of W.portals) assert.ok(!near(s, p, s.r + 8), say('the portal ' + p.id));
    for (const p of W.questPlaces || []) assert.ok(!near(s, p, s.r + (p.r || 8)), say('the task place ' + p.key));
    for (const p of W.stops || []) assert.ok(!near(s, p, s.r + (p.r || 20)), say('the stop ' + p.key));
    for (const p of W.sites) assert.ok(!near(s, p, s.r + p.r), say('the place ' + p.key));
    assert.ok(!near(s, W.atown, s.r + W.atown.r), say('the abandoned town'));
    assert.ok(!near(s, W.town, s.r + W.town.r), say(W.town.name));
    assert.ok(!near(s, hope, s.r + hope.out), say('the town\'s wall'));
    assert.ok(!near(s, W.dailyStone, s.r + 8) && !near(s, W.mine, s.r + 10) && !near(s, W.begin, s.r + 100), say('the daily stone, the mine or the start'));
    for (const o of I.sites) assert.ok(o === s || (o.fixed && s.fixed) || o.farm || s.farm || o.kind === 'farm' || s.kind === 'farm' || !near(s, o, s.r + o.r), say('the ' + o.kind + ' by it'));
  }
  // (a pack's home: on no laid ground, by no wall of the layer, in no site's round but a farm's or a yard's, whose ground it keeps off)
  for (const p of W.packs) {
    assert.ok(!I.paved(p.x, p.z, 3), `the home of ${p.kind} at ${Math.round(p.x)}, ${Math.round(p.z)} is on a laid ground`);
    for (const b of walls) if (!b.small) assert.ok(p.x < b.minX - 2 || p.x > b.maxX + 2 || p.z < b.minZ - 2 || p.z > b.maxZ + 2, `the home of ${p.kind} at ${Math.round(p.x)}, ${Math.round(p.z)} is by a wall of site ${b.site}`);
  }
  for (const b of walls) assert.ok(!inWall(W, (b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2), 'a wall of the layer inside the town');
  for (const b of walls) assert.ok(!W.atown.paved((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2, 2), `a wall of the layer in a street of the abandoned town at ${Math.round(b.minX)}, ${Math.round(b.minZ)}`);
  // (the market is harmless: no pack lives in it or by it)
  const m = one('market'), by = Math.min(...W.packs.map(p => Math.hypot(p.x - m.x, p.z - m.z)));
  assert.ok(by > m.r + 10, `a pack lives ${Math.round(by)} m from the market's middle`);
});

/** A car driven along a line of the map by a simple hand: how far it got (the line's points passed) and its slowest after the start. */
function drive(line, secs) {
  const sim = alone(), c = sim.car, yaw = Math.atan2(line[1][0] - line[0][0], line[1][1] - line[0][1]);
  Object.assign(c, { x: line[0][0], z: line[0][1], yaw, y: W.groundAt(line[0][0], line[0][1]), vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, air: false });
  Object.assign(sim.hero, { inCar: true, x: c.x, z: c.z, y: c.y });
  let k = 1, slowest = Infinity, steps = 0;
  for (; steps < secs / TICK && k < line.length; steps++) {
    while (k < line.length && Math.hypot(line[k][0] - c.x, line[k][1] - c.z) < 9) k++;
    if (k >= line.length) break;
    let err = Math.atan2(line[k][0] - c.x, line[k][1] - c.z) - c.yaw;
    while (err > Math.PI) err -= 2 * Math.PI;
    while (err < -Math.PI) err += 2 * Math.PI;
    const v = Math.hypot(c.vx, c.vz);
    sim.step({ ...NO_INPUT, throttle: v < 16 ? 1 : 0.1, steer: Math.max(-1, Math.min(1, err * 2.2)) });
    if (steps > 5 / TICK) slowest = Math.min(slowest, Math.hypot(c.vx, c.vz));
  }
  return { done: k >= line.length, k, slowest, s: steps * TICK, at: [Math.round(c.x), Math.round(c.z)] };
}

test('the roads are driven as before: a car goes the Tract from the port to the gate, and round the ring road, stopped by nothing', () => {
  const t = road('tract'), gate = hope.gate, gi = t.pts.reduce((best, p, i) => (Math.hypot(p[0] - gate.x, p[1] - gate.z) < Math.hypot(t.pts[best][0] - gate.x, t.pts[best][1] - gate.z) ? i : best), 0);
  const a = drive(t.pts.slice(2, gi - 2), 200);
  assert.ok(a.done, `the car stopped on the Tract at ${a.at} after ${Math.round(a.s)} s (point ${a.k})`);
  assert.ok(a.slowest > 8, `it was slowed to ${a.slowest.toFixed(1)} m/s on the Tract`);
  const r = road('hope-ring'), b = drive(r.pts.slice(2, r.pts.length - 2), 90);
  assert.ok(b.done && b.slowest > 8, `the ring road: stopped at ${b.at}, slowest ${b.slowest.toFixed(1)} m/s`);
});

test('there is something to look at often enough: along every main road no stretch longer than 30 s at 25 m/s without a site', () => {
  for (const id of C.roads) {
    const rd = road(id), end = rd.len[rd.len.length - 1], at = I.sites.filter(s => s.road === id).map(s => s.at).sort((p, q) => p - q);
    // (the ring road and the Tract's last stretch have the farms, the market and the wall itself beside them)
    const marks = id === 'hope-ring' ? [0, ...at, end] : [0, ...at, end];
    let most = 0;
    for (let i = 1; i < marks.length; i++) most = Math.max(most, marks[i] - marks[i - 1]);
    assert.ok(most <= C.maxGap, `${id}: ${Math.round(most)} m with no site (${(most / 25).toFixed(0)} s at 25 m/s)`);
    for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 14, `${id}: two sites ${at[i] - at[i - 1]} m apart: clutter`);
  }
  const kinds = new Set(I.sites.map(s => s.kind));
  for (const k of ['station', 'checkpoint', 'motel', 'billboard', 'bus-stop', 'wreck']) assert.ok(kinds.has(k), 'no ' + k + ' anywhere');
  // (the poles: a line along the Tract to the town, wires between them)
  const poles = I.things.filter(t => t.part === 'pole' && t.site < 0);
  assert.ok(poles.length >= 25 && I.wires.length >= poles.length * 2, `${poles.length} poles, ${I.wires.length} wires`);
  for (const p of poles) assert.ok(W.roadClear(p.x, p.z, 1), 'a pole on a road');
});

test('round the town, as the layout says: farms north and west, the scrapyard east, the cemetery on a hill north-east, the pumping station south-east, the market before the gate, the turbines north and their line to the wall', () => {
  const farms = of('farm'), north = farms.find(f => f.name === 'north'), west = farms.find(f => f.name === 'west');
  assert.ok(north && bearing(north) > -135 && bearing(north) < -45, 'no farm in the north');
  assert.ok(west && Math.abs(bearing(west)) > 135, 'no farm in the west');
  for (const f of farms) {
    const plots = I.sites.filter(s => s.kind === 'plot' && s.farm === f.name);
    assert.ok(plots.length >= 3, `the ${f.name} farm has ${plots.length} plots`);
    assert.ok(from(f) > hope.out + 30 && from(f) < 520, `the ${f.name} farm is ${Math.round(from(f))} m from the town's middle`);
    const parts = I.things.filter(t => t.site === f.n).map(t => t.part);
    for (const p of ['farmhouse', 'windmill', 'tractor']) assert.ok(parts.includes(p), `the ${f.name} farm has no ${p}`);
    assert.ok(parts.includes('barn') || parts.includes('barn-big'), `the ${f.name} farm has no barn`);
    const grown = I.things.filter(t => plots.some(p => p.n === t.site)).map(t => t.part);
    assert.ok(grown.some(p => p.startsWith('crop-')) && grown.includes('fence') && grown.includes('scarecrow'), `the ${f.name} farm's plots have no crops, fence or scarecrow`);
  }
  assert.ok(I.things.some(t => t.part === 'hoop') && I.things.some(t => t.part === 'greenhouse'), 'no greenhouse on any farm');
  const scrap = one('scrapyard'), parts = I.things.filter(t => t.site === scrap.n).map(t => t.part);
  assert.ok(Math.abs(bearing(scrap)) < 45 && from(scrap) < 460, `the scrapyard is at ${Math.round(bearing(scrap))}°, ${Math.round(from(scrap))} m`);
  for (const p of ['crane', 'garage', 'stack-3', 'stack-4', 'sheet-a', 'wreck']) assert.ok(parts.includes(p), 'the scrapyard has no ' + p);
  const cem = one('cemetery');
  assert.ok(bearing(cem) > -90 && bearing(cem) < 0, `the cemetery is at ${Math.round(bearing(cem))}°`);
  assert.ok(cem.y > hope.y + 5, `the cemetery is no hill: ${cem.y.toFixed(1)} m against the town's ${hope.y.toFixed(1)}`);
  assert.ok(I.things.filter(t => t.site === cem.n && t.part.startsWith('grave')).length >= 20 && I.things.some(t => t.site === cem.n && t.part === 'crypt'), 'few graves, or no crypt');
  const pump = one('pumping'), pp = I.things.filter(t => t.site === pump.n).map(t => t.part);
  assert.ok(bearing(pump) > 0 && bearing(pump) < 90 && pp.includes('reservoir') && pp.includes('water-tower') && pp.includes('pump-house'), 'the pumping station');
  const m = one('market'), g = hope.gate;
  assert.ok(Math.hypot(m.x - g.x, m.z - g.z) < 90 && !inWall(W, m.x, m.z) && from(m) > hope.out + m.r, `the market is ${Math.round(Math.hypot(m.x - g.x, m.z - g.z))} m from the gate`);
  assert.ok(I.things.filter(t => t.site === m.n && t.part.startsWith('tent-')).length >= 5 && I.things.some(t => t.site === m.n && t.part === 'truck'), 'the market has few tents or no truck');
  const wind = one('windfarm'), masts = I.things.filter(t => t.part === 'turbine');
  assert.ok(bearing(wind) > -120 && bearing(wind) < -60 && from(wind) > 500 && masts.length >= 2, `the turbines: ${masts.length}, at ${Math.round(bearing(wind))}°`);
  // (the line: pylons in a row from the wall to the turbines, a wire from each to the next, the first span from the wall's top)
  const py = I.things.filter(t => t.part === 'pylon').sort((p, q) => from(p) - from(q));
  assert.ok(py.length >= 4 && from(py[0]) < hope.out + 40, `${py.length} pylons, the first ${Math.round(from(py[0]))} m out`);
  for (let i = 1; i < py.length; i++) assert.ok(from(py[i]) - from(py[i - 1]) < H.line.step * 2 + 30, 'a gap in the line');
  const dir = Math.atan2(wind.z - hope.z, wind.x - hope.x);
  for (const p of py) assert.ok(Math.abs(Math.sin(Math.atan2(p.z - hope.z, p.x - hope.x) - dir)) * from(p) < 3, 'a pylon off the line');
  assert.ok(I.wires.some(w => Math.abs(Math.hypot(w[0] - hope.x, w[2] - hope.z) - hope.r) < 2 && w[1] > hope.y + hope.h), 'no wire from the wall\'s top');
});

test('every part has a wall of its own size or none, and the page\'s question of the laid ground answers', () => {
  for (const t of I.things) assert.ok(PARTS[t.part] || /^(crop-|tyre|can$|canopy|debris|searchlight)/.test(t.part), `the part ${t.part} has no line in PARTS`);
  const st = of('station').find(s => s.fixed), g = I.ground.find(q => q.site === st.n);
  assert.ok(I.paved(g.x, g.z) && !I.paved(g.x + 200, g.z + 200), 'paved() does not know the station\'s forecourt');
  // (she cannot walk through the shop, a creature walks through a fence)
  const shop = I.things.find(t => t.site === st.n && t.part === 'shop');
  assert.ok(W.col.blocked(shop.x, shop.z), 'the shop is no wall');
  const fence = walls.find(b => b.small);
  assert.ok(fence && !W.col.blocked((fence.minX + fence.maxX) / 2, (fence.minZ + fence.maxZ) / 2, true), 'a small thing is a wall to a creature');
});

test('the cemetery: empty by day; by night, when she comes, a few of the dead rise, of her level; at dawn they lie down', () => {
  const cem = one('cemetery'), game = hour => {
    const sim = alone();
    sim.levels = true;
    sim.hero.lvl = 9;
    (sim.graves = new Graves(sim)).on = true;
    sim.tick = Math.ceil(stepOf(hour) / 60) * 60;
    stand(sim, cem.x + Math.sin(cem.yaw) * 30, cem.z + Math.cos(cem.yaw) * 30);
    return sim;
  };
  const risen = sim => sim.monsters.loose.filter(m => m.kind === GRAVES.kind && !m.dead && !m.gone);
  const day = game(13);
  for (let i = 0; i < 4 / TICK; i++) day.step(NO_INPUT);
  assert.equal(risen(day).length, 0, 'the dead rose by day');
  const night = game(23.5);
  assert.ok(night.graves.night(), 'the hour is no night');
  for (let i = 0; i < 4 / TICK; i++) night.step(NO_INPUT);
  const up = risen(night);
  assert.ok(up.length >= 1 && up.length <= GRAVES.n, `${up.length} rose`);
  for (const m of up) assert.ok(Math.hypot(m.x - cem.x, m.z - cem.z) < cem.r + 12 && m.lv === 9, `one rose ${Math.round(Math.hypot(m.x - cem.x, m.z - cem.z))} m from the cemetery, of level ${m.lv}`);
  assert.ok(night.events.some(e => e.kind === 'graves'), 'nothing was told');
  // (she goes far: they lie down; nothing rises with nobody by)
  stand(night, cem.x + GRAVES.far + 60, cem.z);
  for (let i = 0; i < 3 / TICK; i++) night.step(NO_INPUT);
  assert.equal(risen(night).length, 0, 'they stayed up with nobody by');
  // (off, as online: nothing)
  const off = game(23.5);
  off.graves.on = false;
  for (let i = 0; i < 4 / TICK; i++) off.step(NO_INPUT);
  assert.equal(risen(off).length, 0, 'they rose in a game that has them off');
});

test('the layer moves nothing laid before it: the island without it has the very same packs, kits, things, places, stops, tasks, portals and roads', () => {
  C.on = false;
  let B;
  try {
    B = buildIsland();
  } finally {
    C.on = true;
  }
  assert.ok(!B.infra, 'the layer is laid though it is off');
  const same = (name, a, b) => assert.ok(plain(a) === plain(b), name + ' differ with the layer');
  same('the packs', B.packs, W.packs);
  same('the kits', B.kits.sets, W.kits.sets), same('the kits\' things', B.kits.list, W.kits.list), same('the laid ground', B.dress.list, W.dress.list);
  same('the props', B.props.list, W.props.list), same('the places', B.sites, W.sites), same('the stops', B.stops, W.stops), same('the tasks\' places', B.questPlaces, W.questPlaces);
  same('the portals', B.portals, W.portals), same('the roads', B.roads.map(r => [r.id, r.pts, r.hs]), W.roads.map(r => [r.id, r.pts, r.hs]));
  same('the abandoned town', [B.atown.houses, B.atown.props], [W.atown.houses, W.atown.props]), same('the start', [B.begin, B.beginCar], [W.begin, W.beginCar]);
  same('the wall', B.hopeWall, W.hopeWall);
});

run();
