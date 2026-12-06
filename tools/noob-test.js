// The trainee island, Росток, run in Node with no browser:  node tools/noob-test.js ["a part of a test's name"]
// The map (shared/noob-island.js): the same from the same seed, small, of an organic shape, closed by the sea to feet
// and to wheels; its places are what they are taken for. The lessons (shared/noob.js): each opens only after the one
// before it, where she is among them is her level alone (nothing new is kept), a fall costs nothing. Where a game
// begins (client/which-game.js): a new heroine on the trainee island, one of level 5 in Город Надежды. The ship
// takes her only when the lessons are done. And a bot plays it all by the keys, from the landing to the ship.
// Nothing here uses luck.
import assert from 'node:assert/strict';
import { buildNoob } from '../shared/noob-island.js';
import { loadMap, MAPS } from '../shared/island.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { NOOB, LESSONS } from '../shared/config/noob.js';
import { ISLE } from '../shared/config/island.js';
import { TICK, HERO } from '../shared/config/core.js';
import { reached, beginsOnNoob, outfit } from '../shared/noob.js';
import { SLOTS } from '../shared/config/bestiary.js';
import { Players } from '../server/players.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { need, killed } from '../shared/progress.js';
import { hurtHero } from '../shared/life.js';
import { startOf, carStartOf, riseOf, isFree } from '../shared/map.js';
import { arrivalOf, wayName } from '../shared/map-ways.js';
import { saveOf, readSave, loadSave } from '../shared/save.js';
import { setClass } from '../shared/classes.js';
import { arena } from '../shared/rivals.js';
import { Room } from '../server/room.js';
import { packInput } from '../shared/protocol.js';
import { NoobBot, minutesOf } from './lib/noob-bot.js';

const W = buildNoob(), T = W.noob, P = T.places;
const tests = [], test = (name, fn) => tests.push({ name, fn });
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const input = over => ({ ...NO_INPUT, ...over });
/** A game alone on the island as the page makes it: her level counts. */
function begun(lvl = 1, xp = 0) {
  const sim = new Sim(W);
  sim.levels = true;
  sim.drops.on = true;
  setClass(sim, 'archer'); // (the class a player is: config/classes.js OPEN)
  Object.assign(sim.hero, { lvl, xp });
  sim.step(NO_INPUT);
  return sim;
}
const put = (sim, p, yaw = 0) => Object.assign(sim.hero, { x: p.x, z: p.z, y: W.floorAt(p.x, p.z, 1e9), vx: 0, vz: 0, vy: 0, air: false, yaw, inCar: false });
const steps = (sim, s, inp = NO_INPUT) => {
  for (let i = 0; i < Math.round(s / TICK); i++) sim.step(inp);
};
const told = (sim, kind) => sim.events.filter(e => e.kind === kind);
/** A lesson's mark as a level and experience just reached. */
const at = id => {
  const [lv, share] = LESSONS.find(l => l.id === id).to;
  return [lv, Math.floor(need(lv) * share)];
};
const depth = (x, z) => W.waterAt(x, z) - W.groundAt(x, z);

test('the map is the same from the same seed, another from another; it is a map of the game by its name', async () => {
  const print = M => JSON.stringify([Array.from(M.island.h.slice(0, 4000)).map(v => +v.toFixed(3)), M.packs.map(p => [p.x, p.z, p.kind, p.lv]), M.kits.list.map(p => [p.x, p.z, p.kind, p.yaw]), M.noob, M.start, M.roads[0].pts.length]);
  assert.equal(print(buildNoob()), print(W));
  assert.notEqual(print(buildNoob(NOOB.seed + 1)), print(W));
  assert.ok(MAPS.includes('noob') && MAPS[0] === 'island');
  const named = await loadMap('noob');
  assert.ok(named.noob && named.island && print(named) === print(W));
});

test('the island is small and of an organic shape: 1.2 to 1.9 km across each way, its shore now nearer, now further from its middle; all sea at the square\'s edge', () => {
  const G = W.island, { n, cell, half } = G.g;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, land = 0;
  for (let c = 0; c < n * n; c++) {
    if (G.shore[c] <= 0) continue;
    const x = (c % n) * cell - half, z = Math.floor(c / n) * cell - half;
    (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (z0 = Math.min(z0, z)), (z1 = Math.max(z1, z)), land++;
    assert.ok(Math.abs(x) < half - 100 && Math.abs(z) < half - 100, 'land at the edge of the square');
  }
  assert.ok(x1 - x0 > 1200 && x1 - x0 < 1900 && z1 - z0 > 1200 && z1 - z0 < 1900, `the island is ${x1 - x0} by ${z1 - z0} m`);
  // (the shore's distance from the middle along 72 bearings: it varies by a quarter at least, and no two neighbours jump)
  const far = [];
  for (let k = 0; k < 72; k++) {
    const a = (k / 72) * Math.PI * 2;
    let d = 100;
    while (d < half && !W.seaAt(Math.sin(a) * d, Math.cos(a) * d)) d += 5;
    far.push(d);
  }
  assert.ok(Math.max(...far) / Math.min(...far) > 1.25, 'the shore is a circle');
  far.forEach((d, k) => assert.ok(Math.abs(d - far[(k + 1) % 72]) < 90, 'the shore jumps'));
  assert.ok(land * cell * cell > 1e6 && land * cell * cell < 2.6e6, `the land is ${(land * cell * cell) / 1e6} km²`);
});

test('the places are what they are taken for: dry free ground apart from each other, the start in the camp with her car, the yard\'s dummies, a pack for every hunt, the chest, the pier out in the sea with the ship off its end', () => {
  const keys = Object.keys(NOOB.places);
  for (const k of [...keys, 'gate']) assert.ok(P[k] && depth(P[k].x, P[k].z) < 0 && !W.seaAt(P[k].x, P[k].z), `${k} is not on dry land`);
  for (const a of keys) for (const b of keys) if (a < b && !(a === 'boss' || b === 'boss' ? false : false)) assert.ok(flat(P[a], P[b]) > 60, `${a} and ${b} are ${flat(P[a], P[b]).toFixed(0)} m apart`);
  const s = startOf(W), car = carStartOf(W);
  assert.ok(flat(s, P.camp) < 12 && isFree(W, s.x, s.z, HERO.r, W.groundAt(s.x, s.z)) && s.name === NOOB.name && flat(car, s) < 8 && riseOf(W, 0, 0) === W.start);
  assert.ok(W.zoneAt(s.x, s.z) === 'village' && W.zoneAt(P.meadow.x, P.meadow.z) !== 'village');
  const of = layer => W.packs.filter(p => p.layer === layer);
  assert.ok(of('drill').length === NOOB.packs.yard.length && of('drill').every(p => p.dummy && flat(p, P.yard) < P.yard.r));
  // (more creatures stand at a place than its lesson asks for: a fallen pack is back only out of her sight)
  for (const [layer, id] of [['meadow', 'hunt'], ['den', 'camp']]) {
    const have = of(layer).reduce((sum, p) => sum + p.size, 0), want = LESSONS.find(l => l.id === id).kill;
    assert.ok(have > want && of(layer).every(p => p.kind === NOOB.packs[layer].kind && flat(p, P[layer]) < P[layer].r), `${layer}: ${have} creatures for ${want} kills`);
  }
  assert.ok(of('glade').length && of('boss').length === 1 && of('boss')[0].name === NOOB.boss);
  for (const p of W.packs) assert.ok(depth(p.x, p.z) < 0 && isFree(W, p.x, p.z, 0.5, W.groundAt(p.x, p.z)), `a pack of ${p.kind} stands in water or in a wall`);
  assert.ok(isFree(W, T.chest.x, T.chest.z, 0.6, T.chest.y) && flat(T.chest, P.chest) < 1);
  assert.ok(W.seaAt(T.pier.x, T.pier.z) && W.seaAt(T.ship.x, T.ship.z) && depth(T.ship.x, T.ship.z) > 0.5 && !W.seaAt(T.pier.mid.x - Math.sin(T.pier.yaw) * (T.pier.half + 4), T.pier.mid.z - Math.cos(T.pier.yaw) * (T.pier.half + 4)));
  // (the things of the places: tents, a fence, the pier)
  const things = kind => W.kits.list.filter(p => p.kind === kind).length;
  assert.ok(things('tent-a') >= 5 && things('tent-bell') >= 2 && things('fence') + things('fence-ext') > 30 && things('pier') === 1 && things('campfire') === 2 && things('menhir') >= 10);
});

test('the ring road is a closed lane on dry land that a car drives; no tree and no wall stands on it', () => {
  const rd = W.roads[0], n = rd.pts.length;
  assert.ok(W.roads.length === 1 && rd.kind === 'lane' && flat({ x: rd.pts[0][0], z: rd.pts[0][1] }, { x: rd.pts[n - 1][0], z: rd.pts[n - 1][1] }) < 1 && rd.len[n - 1] > 1500 && rd.len[n - 1] < 2600);
  for (let i = 0; i < n; i++) {
    const [x, z] = rd.pts[i];
    assert.ok(depth(x, z) < -0.5 && isFree(W, x, z, 1.5, W.groundAt(x, z)), `the road at ${x.toFixed(0)}, ${z.toFixed(0)} is wet or walled`);
    if (i) assert.ok(Math.abs(rd.hs[i] - rd.hs[i - 1]) / (rd.len[i] - rd.len[i - 1]) < 0.2, 'the road is steep');
  }
  assert.ok(W.roadNear(P.gate.x, P.gate.z, 3) && W.roadNear(P.garage.x, P.garage.z, 60));
});

test('she cannot walk off the island: run out to sea along 16 bearings for a minute each, she stands in water she may wade, by the shore', () => {
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2, sim = begun();
    let d = 100;
    while (!W.seaAt(Math.sin(a) * (d + 60), Math.cos(a) * (d + 60))) d += 20;
    put(sim, { x: Math.sin(a) * d, z: Math.cos(a) * d }, a);
    sim.monsters.packs = [];
    steps(sim, 60, input({ mx: Math.sin(a), mz: Math.cos(a), run: true, aim: a }));
    const h = sim.hero;
    assert.ok(depth(h.x, h.z) <= ISLE.wade + 0.3 && Math.abs(h.x) < NOOB.edge && Math.abs(h.z) < NOOB.edge && !h.dead, `bearing ${k}: she is ${depth(h.x, h.z).toFixed(1)} m deep at ${h.x.toFixed(0)}, ${h.z.toFixed(0)}`);
    assert.ok(W.island.shore[0] < 0 && Math.hypot(h.x, h.z) < 1100);
  }
});

test('nor drive off it: her car at full throttle out to sea along 8 bearings for 40 s is held by the water', () => {
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.2, sim = begun(), c = sim.car;
    let d = 100;
    while (!W.seaAt(Math.sin(a) * (d + 80), Math.cos(a) * (d + 80))) d += 20;
    Object.assign(c, { x: Math.sin(a) * d, z: Math.cos(a) * d, yaw: a, vx: 0, vz: 0 });
    c.y = W.groundAt(c.x, c.z) + 0.5;
    sim.monsters.packs = [];
    put(sim, c);
    sim.step(input({ use: true }));
    assert.ok(sim.hero.inCar, 'she did not get into her car');
    steps(sim, 40, input({ throttle: 1 }));
    assert.ok(depth(c.x, c.z) <= ISLE.wade + 0.6 && Math.hypot(c.x, c.z) < 1100, `bearing ${k}: her car is ${depth(c.x, c.z).toFixed(1)} m deep at ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`);
  }
});

test('where she is among the lessons is her level and experience alone: each mark is over the one before, the last is level 5, and a record keeps nothing new', () => {
  let was = [1, 0];
  for (const l of LESSONS.slice(0, -1)) {
    assert.ok(l.to && (l.to[0] > was[0] || (l.to[0] === was[0] && l.to[1] > was[1])), `${l.id}: its mark is not over the one before`);
    was = l.to;
  }
  assert.ok(was[0] === NOOB.done && was[1] === 0 && LESSONS.at(-1).ship && !LESSONS.at(-1).to);
  LESSONS.forEach((l, i) => {
    const [lvl, xp] = i ? at(LESSONS[i - 1].id) : [1, 0], sim = begun(lvl, xp);
    assert.equal(sim.noob.now.id, l.id);
    if (xp > 0) assert.equal(begun(lvl, xp - 1).noob.now.id, LESSONS[i - 1].id);
    assert.ok(reached({ lvl, xp }, i ? LESSONS[i - 1].to : [1, 0]));
  });
  const sim = begun(3, 20), rec = saveOf(sim);
  assert.deepEqual(Object.keys(rec).sort(), ['at', 'bag', 'book', 'cards', 'cls', 'cubes', 'daily', 'found', 'lore', 'lvl', 'pet', 'pity', 'quest', 'side', 'spec', 'v', 'worn', 'xp'], 'a record has a new word');
  // (a record of before the island, of level 3, read on the island: she is where her level says; one of level 5 is past them all)
  const back = new Sim(W);
  back.levels = true;
  assert.ok(readSave(rec) && loadSave(back, JSON.parse(JSON.stringify(rec))));
  back.step(NO_INPUT);
  assert.ok(back.noob.now.id === 'pet' && back.hero.lvl === 3 && back.hero.xp === 20);
  assert.ok(begun(5, 0).noob.now.id === 'ship' && begun(40, 0).noob.now.id === 'ship');
  // (a game where her level does not count, and every other map: no lessons)
  assert.ok(new Sim(W).noob.now === null);
});

test('a lesson opens only after the one before it: the deeds of later lessons done first open nothing', () => {
  const sim = begun();
  assert.ok(told(sim, 'noobNew').length === 1 && told(sim, 'noobNew')[0].q === 'walk');
  // (a dash, a spell, blows in the yard... while the lesson is to walk there: still the first lesson; nor the ship)
  steps(sim, 0.5, input({ dash: true }));
  steps(sim, 1, input({ spell: 'aimed' }));
  put(sim, T.chest);
  sim.step(input({ use: true }));
  put(sim, T.pier.mid);
  sim.step(input({ use: true }));
  assert.ok(sim.noob.now.id === 'walk' && sim.hero.lvl === 1 && sim.hero.xp === 0 && !told(sim, 'mapWay').length && !sim.loot.bag.length && sim.noob.canUse() === null);
  // walk: she comes to the yard
  put(sim, P.yard);
  steps(sim, 0.1);
  assert.ok(sim.noob.now.id === 'strike' && told(sim, 'noobDone').at(-1).q === 'walk');
  // strike: three blows begun in the yard (a dash and a spell meanwhile open nothing)
  steps(sim, 12, NO_INPUT); // (her spell and her dash made before are ready again)
  for (let k = 0; k < 2; k++) steps(sim, 0.1, input({ attack: true })), steps(sim, 1.2);
  assert.deepEqual(sim.noob.count, [2, 3]);
  steps(sim, 0.1, input({ attack: true }));
  assert.equal(sim.noob.now.id, 'spell');
  // spell, then dash
  steps(sim, 1.5);
  steps(sim, 2.5, input({ spell: 'aimed' }));
  assert.equal(sim.noob.now.id, 'dash');
  steps(sim, 0.5);
  sim.step(input({ dash: true }));
  sim.step(NO_INPUT);
  assert.ok(sim.noob.now.id === 'hunt' && sim.hero.lvl === 2 && sim.hero.xp === 0);
});

test('the hunts count only their own place\'s creatures; the kills\' own experience is small beside a lesson\'s reward', () => {
  const sim = begun(...at('dash')), K = NOOB.packs;
  const fell = (kind, p, more = {}) => killed(sim, { kind, tier: 'D', lv: 1, worth: K.worth, x: p.x, z: p.z, home: { x: p.x, z: p.z }, ...more });
  fell('orc', P.den);
  fell('wolf', P.glade);
  fell(K.meadow.kind, P.den); // (its kind, another place)
  assert.deepEqual(sim.noob.count, [0, 8]);
  const xp0 = sim.hero.xp;
  assert.ok(xp0 > 0 && xp0 < 0.2 * need(2), `three kills gave ${xp0} of ${need(2)}`);
  for (let k = 0; k < 7; k++) fell(K.meadow.kind, P.meadow);
  assert.ok(sim.noob.now.id === 'hunt' && sim.noob.count[0] === 7 && told(sim, 'noobGot').at(-1).got === 7);
  fell(K.meadow.kind, P.meadow);
  assert.ok(sim.noob.now === LESSONS.find(l => l.id === 'chest') && reached(sim.hero, LESSONS.find(l => l.id === 'hunt').to));
  // the boss: only he
  const b = begun(...at('camp'));
  killed(b, { kind: K.boss.kind, tier: 'D', lv: 5, x: P.den.x, z: P.den.z, home: P.den });
  assert.equal(b.noob.now.id, 'boss');
  killed(b, { kind: K.boss.kind, tier: 'D', lv: 5, x: P.boss.x, z: P.boss.z, home: P.boss });
  b.step(NO_INPUT);
  assert.ok(b.noob.now.id === 'ship' && b.hero.lvl === NOOB.done);
});

test('the chest gives a blade into her bag once; worn, the next lesson; the lesson of the pet gives its cards while she has none, and a pet ends it', () => {
  const sim = begun(...at('hunt'));
  put(sim, { x: T.chest.x + 1.5, z: T.chest.z });
  assert.equal(sim.noob.canUse(), 'chest');
  sim.step(input({ use: true }));
  const it = sim.loot.bag[0];
  assert.ok(sim.loot.bag.length === 1 && it.slot === NOOB.chest.slot && it.tier === NOOB.chest.tier && sim.noob.now.id === 'wear' && told(sim, 'noobChest').length === 1);
  sim.step(input({ use: true })); // (she has the blade: the chest gives no other)
  assert.ok(sim.loot.bag.length === 1 && sim.noob.canUse() === null);
  sim.step(input({ bag: { do: 'wear', i: 0 } }));
  sim.step(NO_INPUT);
  assert.ok(sim.noob.now.id === 'pet' && sim.loot.worn[NOOB.chest.slot] === it);
  sim.step(NO_INPUT);
  const kind = NOOB.packs.glade.kind;
  assert.ok(sim.loot.cards[kind] === 3 && told(sim, 'noobCards').length === 1);
  steps(sim, 1);
  assert.ok(sim.loot.cards[kind] === 3 && told(sim, 'noobCards').length === 1, 'cards were given twice');
  sim.pet.it = sim.pet.make(kind, sim.hero);
  sim.loot.sum();
  sim.step(NO_INPUT);
  assert.equal(sim.noob.now.id, 'drive');
});

test('the car\'s lesson: on foot at its end nothing; at the wheel there, done. A fall on the island costs no experience', () => {
  const sim = begun(...at('pet'));
  put(sim, P.gate);
  steps(sim, 0.5);
  assert.equal(sim.noob.now.id, 'drive');
  Object.assign(sim.car, { x: P.gate.x + 3, z: P.gate.z, y: W.groundAt(P.gate.x + 3, P.gate.z) + 0.4, vx: 0, vz: 0 });
  sim.step(input({ use: true }));
  sim.step(NO_INPUT);
  assert.ok(sim.hero.inCar && sim.noob.now.id === 'camp');
  const xp = sim.hero.xp, lvl = sim.hero.lvl;
  sim.step(input({ use: true }));
  sim.hero.safe = 0;
  hurtHero(sim, 1e6);
  steps(sim, 12);
  assert.ok(told(sim, 'died').length === 1 && sim.hero.xp === xp && sim.hero.lvl === lvl && !told(sim, 'xpLost').length && flat(sim.hero, W.start) < 3, 'the fall cost her, or she did not rise in the camp');
});

test('the ship sails only when the lessons are done: F on the pier before does nothing; done, the Sim tells the way to the big island once, and she comes there where the game begins', () => {
  const early = begun(...at('camp'));
  put(early, T.pier.mid);
  early.step(input({ use: true }));
  assert.ok(early.noob.canUse() === null && !told(early, 'mapWay').length);
  const sim = begun(NOOB.done, 0);
  put(sim, P.camp);
  sim.step(input({ use: true }));
  assert.ok(!told(sim, 'mapWay').length, 'the ship took her from the camp');
  put(sim, T.pier.mid);
  assert.equal(sim.noob.canUse(), 'ship');
  sim.step(input({ use: true }));
  sim.step(input({ use: true }));
  const e = told(sim, 'mapWay');
  assert.ok(e.length === 1 && e[0].map === 'island' && e[0].key === 'ship' && e[0].name === NOOB.ship.name && sim.noob.canUse() === null);
  // (the way's word has no twin on the big island: map-way.js arrive and the room's join leave her where the game begins)
  assert.ok(arrivalOf({ portals: [{ map: 'world', key: 'minsk', to: {} }] }, 'ship') === null && wayName('island', 'ship') === NOOB.ship.name);
});

test('where a game begins: the trainee island shut, every new game on the big island; open, a new heroine (nothing kept, or under level 5) on it, one of level 5 in Город Надежды; the address\'s own word, the old world and the stream\'s bot are left as they are', async () => {
  // (shut, the island is nobody's beginning: every new game is on the big island; open, it is the beginning under level 5)
  const open = NOOB.open;
  NOOB.open = false;
  for (const lvl of [undefined, 0, 1, 4, 5, 60]) assert.equal(beginsOnNoob(lvl), false);
  NOOB.open = true;
  for (let lvl = 1; lvl <= 8; lvl++) assert.equal(beginsOnNoob(lvl), lvl < NOOB.done);
  assert.ok(beginsOnNoob(0) && beginsOnNoob(undefined));
  const kept = {};
  Object.assign(globalThis, { localStorage: { getItem: k => kept[k] ?? null, setItem: (k, v) => void (kept[k] = v) }, document: { body: { dataset: { map: 'island' } } } });
  const { mapName, rightMap, hearLevel, freshAddress } = await import('../client/which-game.js');
  let n = 0;
  // (each question from a page of its own: a page takes its answer once)
  const ask = (search, save, named = 'island') => {
    globalThis.location = { search: `${search}${search ? '&' : '?'}case=${n++}` };
    globalThis.document.body.dataset.map = named;
    if (save === undefined) delete kept['gtamidfable.save'];
    else kept['gtamidfable.save'] = JSON.stringify(save);
    return mapName();
  };
  const rec = lvl => ({ ...saveOf(begun()), lvl, xp: 0 });
  assert.equal(ask('', undefined), 'noob');
  assert.equal(ask('', rec(1)), 'noob');
  assert.equal(ask('', rec(4)), 'noob');
  assert.equal(ask('', rec(5)), 'island');
  assert.equal(ask('', rec(60)), 'island');
  assert.equal(ask('?map=island', undefined), 'island');
  assert.equal(ask('?map=island&at=ship', rec(5)), 'island');
  assert.equal(ask('?map=noob', rec(60)), 'noob');
  assert.equal(ask('?map=world&at=minsk', rec(2)), 'world');
  assert.equal(ask('?bot', undefined), 'island');
  assert.equal(ask('', undefined, 'world'), 'world');
  // (one page: the answer is taken once, though her level grows meanwhile)
  globalThis.location = { search: '?once' };
  globalThis.document.body.dataset.map = 'island';
  delete kept['gtamidfable.save'];
  assert.equal(mapName(), 'noob');
  kept['gtamidfable.save'] = JSON.stringify(rec(9));
  assert.equal(mapName(), 'noob');
  // online: by the level the server said last time in this browser; its first word now puts a wrong guess right
  assert.equal(ask('?online', rec(60)), 'noob'); // (the game kept alone says nothing of her game online)
  assert.equal(rightMap(1), null);
  assert.equal(ask('?online', undefined), 'noob'); // (the server said 1 last time)
  assert.equal(rightMap(7), './?online&map=island');
  assert.equal(ask('?online', undefined), 'island'); // (now it has said 7)
  assert.equal(rightMap(7), null);
  assert.equal(rightMap(2), './?online&map=noob'); // (a new heroine made on a page of the big island)
  hearLevel(7);
  assert.equal(ask('?online&map=world&at=warsaw', undefined), 'world');
  assert.equal(rightMap(1), null);
  globalThis.location = { search: '?online&map=island&at=ship' };
  assert.equal(freshAddress(), './?online');
  // shut: a new heroine's page, alone or online, is the big island's, and the server's word of level 1 sends her nowhere
  NOOB.open = false;
  assert.equal(ask('', undefined), 'island');
  assert.equal(ask('?online', undefined), 'island');
  assert.equal(rightMap(1), null);
  assert.equal(ask('?map=noob', undefined), 'noob');
  NOOB.open = open;
  delete globalThis.location;
  delete globalThis.document;
  delete globalThis.localStorage;
});

test('online: her game on the server judges the lessons by her keys; the lessons of things, cards and pets are passed over; the page\'s own game only reads her level', () => {
  const room = new Room(W), got = [];
  const p = room.join(m => got.push(m));
  const h = p.sim.hero;
  assert.ok(p.sim.noob.on() && !p.sim.noob.solo && p.sim.noob.now.id === 'walk' && flat(h, W.start) < 6);
  const play = (n, keys = NO_INPUT) => {
    for (let i = 0; i < n; i++) room.input(p, [packInput(p.seq + 1, keys)]), room.step();
  };
  // she runs from the camp to the yard by her keys
  const yaw = Math.atan2(P.yard.x - h.x, P.yard.z - h.z);
  play(900, input({ mx: Math.sin(yaw), mz: Math.cos(yaw), run: true, aim: yaw }));
  assert.ok(flat(h, P.yard) < P.yard.r + 30 && p.sim.noob.i >= 1, `she is ${flat(h, P.yard).toFixed(0)} m from the yard, on lesson ${p.sim.noob.now.id}`);
  // (the page: the same level gives the same lesson, and its game judges nothing)
  const page = arena(new Sim(W));
  page.noob.mirror = true;
  Object.assign(page.hero, { lvl: h.lvl, xp: h.xp });
  page.step(NO_INPUT);
  assert.equal(page.noob.now.id, p.sim.noob.now.id);
  put(page, P.gate);
  Object.assign(page.hero, { lvl: 3, xp: 0 });
  page.step(input({ dash: true }));
  assert.ok(page.hero.lvl === 3 && page.hero.xp === 0 && page.noob.count === null);
  // past the hunt, online: the car's lesson (no chest, no bag, no pet)
  const on = arena(new Sim(W));
  Object.assign(on.hero, { lvl: at('hunt')[0], xp: at('hunt')[1] });
  on.step(NO_INPUT);
  assert.equal(on.noob.now.id, 'drive');
  room.leave(p.id);
});

test('the island shut: a new heroine on the big island is of the ship\'s level and wears a white thing in every slot, alone and online; one with a record kept, one on the trainee island, or with the island open: nothing', async () => {
  const BIG = await loadMap('island'), open = NOOB.open, white = L => L.worn.every((it, slot) => it && it.slot === slot && it.tier === NOOB.kit.tier && it.lv === NOOB.kit.lv && it.af.length === 0);
  NOOB.open = false;
  const sim = new Sim(BIG), bare = sim.loot.hpMax;
  assert.ok(outfit(sim) && white(sim.loot) && sim.loot.worn.length === SLOTS.length, 'a new game alone is not dressed in white');
  assert.equal(sim.hero.lvl, NOOB.done, 'a new game alone does not begin at the level the ship would have left her at');
  assert.ok(sim.loot.hpMax > bare && sim.hero.hp === sim.loot.hpMax, `her health does not count the helmet: ${bare} -> ${sim.loot.hpMax}`);
  const worn = JSON.stringify(sim.loot.worn);
  assert.ok(!outfit(sim) && JSON.stringify(sim.loot.worn) === worn, 'dressed twice');
  assert.ok(!outfit(new Sim(W)), 'dressed on the trainee island');
  NOOB.open = true;
  assert.ok(!outfit(new Sim(BIG)), 'dressed with the island open');
  NOOB.open = false;
  // online: the room dresses a player with no record yet, and writes what she wears; she comes back in what she has
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'room-')), room = new Room(BIG, new Players(dir)), id = 'ab'.repeat(32);
  const p = room.join(() => {}, () => {}, id);
  assert.ok(p && white(p.sim.loot) && p.sim.hero.lvl === NOOB.done, 'a new player online is not dressed in white, or not of the ship\'s level');
  p.sim.loot.worn[0] = null;
  room.leave(p.id);
  const q = room.join(() => {}, () => {}, id);
  assert.ok(q && q.sim.loot.worn[0] === null && q.sim.loot.worn[1], 'a player with a record is dressed anew');
  room.leave(q.id);
  const none = room.join(() => {}, () => {});
  assert.ok(none && !none.sim.loot.worn.some(Boolean), 'a game with no record (a test\'s) is dressed');
  room.leave(none.id);
  NOOB.open = open;
});

test('a bot plays it all by the keys, from the landing to the ship: every lesson in its turn, level 5 at the end, no fall, 6 to 20 minutes of a play without a miss', () => {
  const sim = new Sim(W);
  sim.levels = true;
  sim.drops.on = true;
  setClass(sim, 'archer');
  const bot = new NoobBot(sim).play(30 * 60), rows = minutesOf(bot);
  assert.ok(bot.sailed, `the bot is still on «${(sim.noob.now || {}).id}» after 30 min`);
  assert.deepEqual(rows.map(r => r.id), LESSONS.map(l => l.id));
  assert.ok(sim.hero.lvl === NOOB.done && bot.deaths === 0 && sim.pet.it && sim.loot.worn[NOOB.chest.slot]);
  const min = bot.secs / 60;
  assert.ok(min >= 6 && min <= 20, `the bot's run took ${min.toFixed(1)} min`);
  console.log('     the bot (archer): ' + rows.map(r => `${r.id} ${r.min.toFixed(1)}`).join(' · ') + ` · all ${min.toFixed(1)} min`);
});

const only = process.argv[2];
let failed = 0;
for (const t of tests) {
  if (only && !t.name.includes(only)) continue;
  try {
    await t.fn();
    console.log('  ok   ' + t.name);
  } catch (e) {
    failed++;
    console.log('  FAIL ' + t.name + '\n       ' + String(e.message).split('\n').join('\n       '));
  }
}
console.log(failed ? `\n${failed} failed` : '\nall ok');
process.exit(failed ? 1 : 0);
