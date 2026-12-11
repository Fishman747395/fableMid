// The portals between the two maps, run in Node with no browser:  node tools/map-ways-test.js ["a part of a test's name"]
// On the island two stand by Город Надежды, to Minsk and to Warsaw of the old world; in each of those cities one stands
// back to Город Надежды (shared/map-ways.js, config/map-ways.js). Stepping into one she stays before it and the Sim
// tells `mapWay` (the page loads the other map: client/map-way.js); online the room is one map, and she is told so.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { isFree } from '../shared/map.js';
import { arrivalOf } from '../shared/map-ways.js';
import { inWall } from '../shared/hope-wall.js';
import { MAP_WAYS } from '../shared/config/map-ways.js';
import { MINE } from '../shared/config/mine.js';
import { NEON } from '../shared/config/neon.js';
import { GRAPELZ } from '../shared/config/grapelz.js';
import { buildNeon } from '../shared/neon-map.js';
import { HERO } from '../shared/config/core.js';
import { W as ISLE, stand as standIsle, test, run, input, until, flat } from './lib/isle.js';
import { W as OLD, stand as standOld } from './lib/creatures.js';

const ways = W => W.portals.filter(p => p.map && p.key !== MINE.key && p.map !== 'deep' && p.map !== NEON.key && p.map !== GRAPELZ.key); // (the mine's door and its ways out: tools/mine-test.js; the deep dungeons' doors: tools/deep-test.js; Neon City's rings: their own test here; the ring to the starting world of Grapelz: tools/grapelz-test.js)
const told = (sim, kind) => sim.events.filter(e => e.kind === kind);
// she walks into a ring from 4 m before it (a ring looks the way one comes to it); returns her after `most` s or once she is off
function into(sim, p, most = 2) {
  const at = { x: p.x + Math.sin(p.yaw) * 4, z: p.z + Math.cos(p.yaw) * 4 }, h = (sim.world === ISLE ? standIsle : standOld)(sim, at.x, at.z, p.yaw + Math.PI);
  const dx = p.x - at.x, dz = p.z - at.z, d = Math.hypot(dx, dz);
  until(sim, most, () => flat(h, at) > 7, input({ mx: dx / d, mz: dz / d }));
  return h;
}

test('the island: two portals in their court inside Город Надежды\'s wall, to Minsk and to Warsaw of the old world, standing free, off the road, clear of the houses, facing the main street', () => {
  const R = ways(ISLE), S = ISLE.byHope.portals, hope = ISLE.cities.hope;
  assert.deepEqual(R.map(p => [p.key, p.map, p.name]), MAP_WAYS.cities.map(c => [c.key, 'world', c.name]));
  // (the portals stand inside the wall, in their court by the gate: hope-town.js `court`, hope-wall.js)
  assert.ok(S === ISLE.hopeTown.court && flat(S, hope) < hope.r && inWall(ISLE, S.x, S.z), `the place of the portals is ${flat(S, hope).toFixed(0)} m from the town's middle`);
  for (const p of R) {
    const d = flat(p, S);
    assert.ok(d < MAP_WAYS.ahead[1] + 45, `${p.name}: ${d.toFixed(0)} m from the plan's place`);
    assert.ok(isFree(ISLE, p.x, p.z, MAP_WAYS.room, p.y) && ISLE.roadClear(p.x, p.z, MAP_WAYS.room), `${p.name}: not free, or on a road`);
    assert.ok(inWall(ISLE, p.x, p.z) && ISLE.hopeTown.houses.every(h => p.x < h.x0 - MAP_WAYS.room || p.x > h.x1 + MAP_WAYS.room || p.z < h.z0 - MAP_WAYS.room || p.z > h.z1 + MAP_WAYS.room) && Math.abs(p.y - ISLE.groundAt(p.x, p.z)) < 0.01, `${p.name}: outside the wall, by a house, or off the ground`);
    assert.ok(Math.abs(p.z + Math.cos(p.yaw) * 10 - hope.z) < Math.abs(p.z - hope.z) || Math.abs(p.x + Math.sin(p.yaw) * 10 - hope.x) < Math.abs(p.x - hope.x), `${p.name}: it does not look at the main street`);
    const to = arrivalOf(ISLE, p.key);
    assert.ok(Math.abs(flat(to, p) - MAP_WAYS.out) < 0.01 && isFree(ISLE, to.x, to.z, HERO.r, ISLE.groundAt(to.x, to.z)), `${p.name}: one who comes back does not stand free before it`);
  }
  assert.ok(Math.abs(flat(R[0], R[1]) - MAP_WAYS.apart) < 0.01);
});

test('the island: the mine\'s door at its plan\'s place (W.mine, by Тихая Гавань: map-ways.js mineWay), its mouth looking off the rock down the hillside, free, off the road, its mound a wall, clear of the portals; one who comes out of the mine stands free before it', () => {
  const doors = ISLE.portals.filter(p => p.map === 'mine'), d = doors[0], M = ISLE.mine;
  assert.ok(doors.length === 1 && d.key === MINE.key && d.name === MINE.name && M && d.x === M.x && d.z === M.z, 'not one door to the mine, at its plan\'s place');
  const fx = Math.sin(d.yaw), fz = Math.cos(d.yaw);
  assert.ok(Math.abs(Math.cos(d.yaw - M.yaw) + 1) < 1e-9 && ISLE.groundAt(d.x + fx * 10, d.z + fz * 10) < d.y && ISLE.heightAt(d.x - fx * 20, d.z - fz * 20) > d.y, 'its mouth does not look off the rock, down the hillside');
  assert.ok(ISLE.roadClear(d.x, d.z, MINE.door.room) && Math.abs(d.y - ISLE.groundAt(d.x, d.z)) < 0.01, 'the door stands on a road, or not on the ground');
  assert.ok(ways(ISLE).every(p => flat(p, d) > MINE.door.keep) && ISLE.col.blocked(d.x - fx * 5, d.z - fz * 5), 'the door stands by a portal, or its mound is no wall');
  const to = arrivalOf(ISLE, MINE.key);
  assert.ok(to === d.to && isFree(ISLE, to.x, to.z, HERO.r, ISLE.groundAt(to.x, to.z)), 'one who comes out of the mine does not stand free before its door');
});

test('the old world: in Minsk and in Warsaw a portal back to Город Надежды; one who comes from the island stands before it in the city', () => {
  const R = ways(OLD);
  assert.deepEqual(R.map(p => [p.key, p.map, p.name]).sort(), MAP_WAYS.cities.map(c => [c.key, 'island', MAP_WAYS.home]).sort());
  for (const p of R) {
    const city = OLD.realCityAt(p.x, p.z), to = arrivalOf(OLD, p.key);
    assert.ok(city && city.key === p.key, `${p.key}: the portal back is not in its city`);
    assert.ok(OLD.realCityAt(to.x, to.z) === city && isFree(OLD, to.x, to.z, HERO.r, OLD.surfaceAt(to.x, to.z)), `${p.key}: one who comes from the island does not stand free in the city`);
    assert.ok(Math.abs(to.yaw - p.yaw) < 1e-9, `${p.key}: she does not look away from the portal`);
  }
  assert.equal(arrivalOf(OLD, 'nowhere'), null);
  assert.equal(arrivalOf(OLD, null), null);
});

test('Neon City: in Minsk and in Warsaw a ring to it, free, off the city\'s streets; its twin on the plaza there leads back; one who comes through either stands free before its twin; stepping in, she is told where it leads', () => {
  const NC = buildNeon();
  for (const city of ['warsaw', 'minsk']) {
    const key = `${NEON.key}-${city}`, p = OLD.portals.find(q => q.map === NEON.key && q.key === key), back = NC.portals.find(q => q.map === 'world' && q.key === key);
    assert.ok(p && back, `${city}: no ring to Neon City, or none back`);
    const m = OLD.realCityAt(p.x, p.z), to = arrivalOf(OLD, key), there = arrivalOf(NC, key);
    assert.ok(m && m.key === city, `${key}: the ring is not in its city`);
    assert.ok(isFree(OLD, p.x, p.z, MAP_WAYS.room, OLD.surfaceAt(p.x, p.z)) && isFree(OLD, to.x, to.z, HERO.r, OLD.surfaceAt(to.x, to.z)), `${key}: the ring, or where one comes back, is not free`);
    const near = OLD.roads.filter(r => r.real === m.id).flatMap(r => r.pts.map(q => Math.hypot(q[0] - p.x, q[1] - p.z) - r.w / 2));
    assert.ok(Math.min(...near) > MAP_WAYS.room - 1e-6, `${key}: the ring stands ${Math.min(...near).toFixed(1)} m off a street's edge`);
    assert.ok(OLD.portals.filter(q => q !== p).every(q => Math.hypot(q.x - p.x, q.z - p.z) >= MAP_WAYS.keep), `${key}: too near another ring`);
    assert.ok(isFree(NC, there.x, there.z, HERO.r, NEON.y) && back.name === MAP_WAYS.cities.find(c => c.key === city).name && p.name === NEON.portal);
    const sim = new Sim(OLD);
    into(sim, p);
    const e = told(sim, 'mapWay');
    assert.ok(e.length === 1 && e[0].map === NEON.key && e[0].key === key, `${key}: told ${e.length} times`);
  }
});

test('the island: beside its pair to Minsk and Warsaw by Город Надежды a ring to Neon City, free, on the pair\'s line, as level; its twin on the plaza there leads back; stepping in, she is told where it leads', () => {
  const pair = ISLE.portals.filter(q => q.map === 'world'), p = ISLE.portals.find(q => q.map === NEON.key), NC = buildNeon();
  assert.ok(p && p.key === `${NEON.key}-hope` && p.name === NEON.portal, 'no ring to Neon City on the island');
  const near = Math.min(...pair.map(q => Math.hypot(q.x - p.x, q.z - p.z)));
  assert.ok(near >= MAP_WAYS.apart - 1e-6 && near <= 2 * MAP_WAYS.apart + 4.5, `it stands ${near.toFixed(1)} m from the pair`);
  assert.ok(Math.abs(p.yaw - pair[0].yaw) < 1e-9 && Math.abs(p.y - pair[0].y) <= MAP_WAYS.level, 'it does not look at the town as the pair does, or stands higher');
  const to = arrivalOf(ISLE, p.key), back = NC.portals.find(q => q.key === p.key);
  assert.ok(isFree(ISLE, p.x, p.z, MAP_WAYS.room, ISLE.groundAt(p.x, p.z)) && ISLE.roadClear(p.x, p.z, MAP_WAYS.room) && isFree(ISLE, to.x, to.z, HERO.r, ISLE.surfaceAt(to.x, to.z)), 'it, or where one comes back to, is not free');
  assert.ok(back && back.map === 'island' && back.name === MAP_WAYS.home && isFree(NC, arrivalOf(NC, p.key).x, arrivalOf(NC, p.key).z, HERO.r, NEON.y), 'no ring back to Город Надежды in Neon City');
  const sim = new Sim(ISLE);
  into(sim, p);
  const e = told(sim, 'mapWay');
  assert.ok(e.length === 1 && e[0].map === NEON.key && e[0].key === p.key, `told ${e.length} times`);
  console.log(`      (${near.toFixed(1)} m from the nearer of the pair)`);
});

test('online the ring to Neon City leads nowhere (it is played alone) and the page says so; alone it leads there', async () => {
  const { MapWay } = await import('../client/map-way.js'), { shutOnline } = await import('../client/which-game.js'), was = globalThis.location;
  const hud = fs.readFileSync(new URL('../client/hud.js', import.meta.url), 'utf8');
  try {
    for (const [search, shut] of [['?online', true], ['?solo', false], ['', false]]) {
      globalThis.location = /** @type {any} */ ({ search });
      const fake = { told: 0, events: [] }, gone = [], way = new MapWay(/** @type {any} */ (fake), e => gone.push(e), () => true);
      fake.events.push({ n: 1, kind: 'mapWay', map: NEON.key, key: `${NEON.key}-warsaw`, name: NEON.portal });
      fake.told = 1;
      way.update();
      assert.equal(shutOnline(NEON.key), shut);
      assert.equal(gone.length, shut ? 0 : 1, `${search || 'alone'}: the page ${shut ? 'went' : 'did not go'} to Neon City`);
      assert.equal(shutOnline('world'), false, 'the old world is shut online');
    }
  } finally {
    globalThis.location = was;
  }
  assert.ok(/shutOnline\(e\.map\) \? `[^`]*одиночной/.test(hud), 'the page does not say the ring is for a game alone');
});

test('she steps into one: she stays before it and is told where it leads (once), on either map, alone and online alike; in Russian on the page', () => {
  for (const [W, p] of [[ISLE, ways(ISLE)[0]], [OLD, ways(OLD)[1]]]) {
    const sim = new Sim(W);
    const h = into(sim, p);
    assert.ok(flat(h, p) >= p.r - 0.3 && flat(h, p) < 5, `${p.name}: she is ${flat(h, p).toFixed(1)} m from it`);
    const e = told(sim, 'mapWay');
    assert.ok(e.length === 1 && e[0].map === p.map && e[0].key === p.key && e[0].name === p.name, `told ${e.length} times`);
  }
  const hud = fs.readFileSync(new URL('../client/hud.js', import.meta.url), 'utf8');
  assert.ok(/mapWay: e => [^`\n]*`[^`]*[а-я]/.test(hud), 'the page has no Russian words for it');
});

test('F by a portal takes her through it as a step into it does (before her car, which stands near the start); away from it F is her car\'s again; the page names the portal over the key', () => {
  const p = ways(ISLE)[1], sim = new Sim(ISLE);
  const at = { x: p.x + Math.sin(p.yaw) * (MAP_WAYS.use - 1), z: p.z + Math.cos(p.yaw) * (MAP_WAYS.use - 1) };
  standIsle(sim, at.x, at.z, p.yaw + Math.PI);
  sim.step(NO_INPUT);
  assert.equal(sim.dungeons.wayNear(), p, 'standing before it, she is not by it');
  sim.step(input({ use: true }));
  const e = told(sim, 'mapWay');
  assert.ok(e.length === 1 && e[0].key === p.key && e[0].map === 'world' && !sim.hero.inCar, `told ${e.length} times, or she got into a car`);
  const far = new Sim(ISLE), S = ISLE.start;
  standIsle(far, S.x, S.z, S.yaw);
  far.step(NO_INPUT);
  assert.equal(far.dungeons.wayNear(), null, 'at the start she is by a portal');
  assert.ok(/F — войти: \$\{way\.name\}/.test(fs.readFileSync(new URL('../client/hud.js', import.meta.url), 'utf8')), 'the page does not say F takes her in');
});

test('the page goes to the other map as it is now: online (?online) online, alone where the server is online only (?solo) alone', async () => {
  const { wayAddress } = await import('../client/map-way.js'), was = globalThis.location;
  const at = search => ((globalThis.location = /** @type {any} */ ({ search })), wayAddress('world', 'warsaw'));
  try {
    assert.equal(at(''), './?map=world&at=warsaw');
    assert.equal(at('?online'), './?online&map=world&at=warsaw');
    // (the public server is online only: «Одиночная игра» is ?solo, and a portal that dropped it took her back online, to the island)
    assert.equal(at('?solo&map=island&at=minsk'), './?solo&map=world&at=warsaw');
    assert.equal(at('?look=high'), './?map=world&at=warsaw');
  } finally {
    globalThis.location = was;
  }
});

test('the auto-battle through a portal: on the old world (its packs are not the island\'s places) B does not turn it on and says so, throwing nothing', async () => {
  const quiet = { addEventListener() {} }, element = () => ({ ...quiet, hidden: true, textContent: '', classList: { toggle() {}, add() {}, remove() {} }, append() {} });
  const was = { addEventListener: globalThis.addEventListener, document: globalThis.document, window: globalThis.window };
  Object.assign(globalThis, { addEventListener() {}, window: globalThis, document: { ...quiet, pointerLockElement: null, hasFocus: () => true, createElement: element, getElementById: element, body: { classList: { add() {}, remove() {}, toggle() {} } } } });
  try {
    const { Input } = await import('../client/input.js'), { AutoView } = await import('../client/autobattle.js');
    const sim = new Sim(OLD), notes = [], view = new AutoView({ sim, net: null, input: new Input(/** @type {any} */ (quiet)), cam: /** @type {any} */ ({ yaw: 0 }), hud: { note: t => notes.push(t) }, journal: /** @type {any} */ ({}), touch: null });
    standOld(sim, arrivalOf(OLD, 'warsaw').x, arrivalOf(OLD, 'warsaw').z);
    assert.ok(!(await view.start()) && !view.on && !view.bot, 'the auto-battle turned on on the old world');
    assert.ok(/старом мире/.test(notes.at(-1) || ''), `it did not say why: ${notes.at(-1)}`);
  } finally {
    Object.assign(globalThis, was);
  }
});

test('online: a room on the old world takes in one who came through the portal before its twin, looking away from it; with somebody there, beside her', async () => {
  const { Room } = await import('../server/room.js');
  const room = new Room(OLD);
  for (const key of ['minsk', 'warsaw']) {
    const to = arrivalOf(OLD, key), a = room.join(() => {}, () => {}, null, { at: key }), b = room.join(() => {}, () => {}, null, { at: key });
    assert.ok(flat(a.sim.hero, to) < 0.5 && Math.abs(a.sim.hero.yaw - to.yaw) < 1e-9 && OLD.realCityAt(a.sim.hero.x, a.sim.hero.z)?.key === key, `${key}: she came in ${flat(a.sim.hero, to).toFixed(1)} m from before its portal`);
    assert.ok(flat(b.sim.hero, a.sim.hero) >= 2 * HERO.r && flat(b.sim.hero, to) < 15, `${key}: the second came into the first, or far away`);
  }
  const plain = room.join(() => {}, () => {}, null, { at: 'nowhere' });
  assert.ok(!OLD.realCityAt(plain.sim.hero.x, plain.sim.hero.z), 'a word of no portal put her in a city');
});

test('online on the wire: a room a map; she goes through a portal from the island\'s room into the old world\'s with her level, her other page let go; the places are counted over every room', async () => {
  const http = await import('node:http'), os = await import('node:os'), path = await import('node:path');
  const { WebSocket } = await import('ws'), { goOnline } = await import('../server/net.js'), { PROTOCOL } = await import('../shared/protocol.js'), { NET } = await import('../shared/config/core.js');
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'map-ways-'));
  const web = http.createServer((q, r) => r.end());
  await new Promise(done => web.listen(0, '127.0.0.1', done));
  const on = goOnline(web, { island: ISLE, world: OLD }, { data }), url = `ws://127.0.0.1:${web.address().port}/ws`;
  const isle = on.rooms.get('island'), old = on.rooms.get('world');
  const come = word => new Promise((done, fail) => {
    const ws = new WebSocket(url), got = [];
    ws.on('message', d => got.push(JSON.parse(String(d))));
    ws.on('open', () => (ws.send(JSON.stringify({ t: 'in', v: PROTOCOL, sid: 'local', ...word })), done({ ws, got })));
    ws.on('error', fail);
  });
  const until = async (ok, ms = 8000) => {
    for (const end = Date.now() + ms; Date.now() < end; await new Promise(r => setTimeout(r, 20))) if (ok()) return true;
    return false;
  };
  try {
    assert.ok(on.room === isle && isle.world === ISLE && old.world === OLD, 'the first map\'s room is not the one a page that names none comes to');
    const key = 'p'.repeat(30), a = await come({ key, map: 'island' });
    assert.ok(await until(() => a.got.some(m => m.t === 'hi')) && isle.players.size === 1 && old.players.size === 0, 'a page on the island did not come into the island\'s room');
    [...isle.players.values()][0].sim.hero.lvl = 17; // (what she earned on the island)
    const b = await come({ key, map: 'world', at: 'warsaw' });
    assert.ok(await until(() => b.got.some(m => m.t === 'hi')), 'the page in Warsaw was not let in');
    assert.ok(await until(() => a.got.some(m => m.t === 'no' && m.why === 'elsewhere')) && isle.players.size === 0 && old.players.size === 1, 'her page on the island was not let go as she came into the old world\'s room');
    const h = [...old.players.values()][0].sim.hero, to = arrivalOf(OLD, 'warsaw');
    assert.ok(h.lvl === 17 && flat(h, to) < 0.5, `she came into Warsaw at level ${h.lvl}, ${flat(h, to).toFixed(1)} m from before the portal back`);
    // (a page that names a map there is none of, or none: the first room)
    const c = await come({ key: 'q'.repeat(30), map: 'mars' });
    assert.ok(await until(() => c.got.some(m => m.t === 'hi')) && isle.players.size === 1, 'a page of no map was not let into the first room');
    // (the places are the rooms' together: the island's and the old world's fill NET.players, and one more is turned away)
    for (let n = isle.players.size + old.players.size; n < NET.players; n++) old.join(() => {});
    const d = await come({ key: 'r'.repeat(30), map: 'island' });
    assert.ok(await until(() => d.got.some(m => m.t === 'no' && m.why === 'full')) && isle.players.size + old.players.size === NET.players, 'more players than NET.players were let into the rooms together');
    for (const x of [b, c, d]) x.ws.close();
  } finally {
    on.stop();
    web.close();
    web.closeAllConnections();
    fs.rmSync(data, { recursive: true, force: true });
  }
});

run();
