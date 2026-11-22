// The checks of the game in Warsaw (shared/home.js), run in Node with no browser:
//   node tools/warsaw-test.js
// A real city of real size, from OpenStreetMap: the Sim walks it, drives it and fights in it as it does the old world;
// the creatures stand in its parks; the street lives. The game began on its square by the Palace of Culture until it
// began in МИД (shared/hq.js: tools/dungeons-test.js): the tests here put her there as she came in then (`inWarsaw`).
// Like the other tests: played on the real map by handing the Sim inputs, at places found on it by what they are;
// no luck (every random is seeded).
import assert from 'node:assert/strict';
import { TICK, HERO, HOME, DRIVERS, POLICE, NET, DUMMY } from '../shared/config/core.js';
import { CARS, CORE_CAR } from '../shared/config/vehicles.js';
import { MON, SPECIES, TIER, TIERS, FIGHT, RAID, WILDS } from '../shared/config/bestiary.js';
import { floorAt, carLand, startOf, isFree } from '../shared/map.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { turnTo } from '../shared/hero.js';
import { carCircles, forwardSpeed } from '../shared/car.js';
import { roadsOf } from '../shared/roads.js';
import { parkedLife } from '../shared/traffic.js';
import { hurtHero } from '../shared/life.js';
import { monGrow } from '../shared/progress.js';
import { marksOf, picturesOf, MAP } from '../client/world-map.js';
import { W, test, input, play, until, flat, alone, stand, go, cutAt, run } from './lib/creatures.js';
import { put, roomOf, steps, levelled } from './lib/online.js';

const X = roadsOf(W);
const speed = c => Math.hypot(c.vx, c.vz);
const inWall = (x, z) => W.col.blocked(x, z);
const carInWall = c => carCircles(c).some(k => inWall(k.x, k.z));
/**
 * A game as it began in Warsaw before it began in МИД: she on its square, facing the tower; her car by her side; the
 * dummies by her; the cars parked round her (as sim.js put them there then).
 */
function inWarsaw(sim) {
  const at = W.home.start, h = sim.hero, was = sim.car;
  Object.assign(h, { x: at.x, z: at.z, yaw: at.yaw, y: W.surfaceAt(at.x, at.z), vx: 0, vz: 0, vy: 0, air: false });
  sim.cars = sim.cars.filter(c => c !== was);
  sim.car = sim.addCar({ ...W.home.car, type: was.type, color: was.color });
  sim.car.hers = true;
  const right = { x: -Math.cos(at.yaw), z: Math.sin(at.yaw) }, ahead = { x: Math.sin(at.yaw), z: Math.cos(at.yaw) };
  sim.dummies.forEach((d, i) => {
    const [r, a] = DUMMY.at[i];
    Object.assign(d, { x: at.x + right.x * r + ahead.x * a, z: at.z + right.z * r + ahead.z * a });
    d.y = W.surfaceAt(d.x, d.z);
  });
  parkedLife(sim);
  return sim;
}
/** A game with nobody about and no car but hers, in Warsaw. */
function empty() {
  const sim = inWarsaw(alone());
  sim.cars = [sim.car];
  return sim;
}
/** The players of a room on Warsaw's square, as they came in there (server/room.js entry): the first where the game began, the others round her. */
function onSquare(ps) {
  const taken = [];
  for (const p of ps) {
    let at = null;
    for (let k = 0; k <= NET.players && !at; k++)
      for (let i = 0; i < Math.max(1, 6 * k) && !at; i++) {
        const a = START.yaw + (i * Math.PI) / (3 * k || 1), x = START.x + Math.sin(a) * k * NET.entry, z = START.z + Math.cos(a) * k * NET.entry;
        if (isFree(W, x, z, HERO.r, W.surfaceAt(x, z)) && taken.every(o => Math.hypot(o.x - x, o.z - z) >= 2 * HERO.r)) at = { x, z };
      }
    put(p.sim.hero, at.x, at.z, START.yaw);
    p.sim.hero.safe = FIGHT.safe;
    taken.push(at);
  }
  return ps;
}
/** Her car at a place with her at the wheel, on the ground or on the deck at about y. */
function seat(sim, x, z, yaw, y) {
  const c = sim.car;
  Object.assign(c, { x, z, yaw, y: y === undefined ? W.groundAt(x, z) : carLand(W).landAt(x, z, y), vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, air: false });
  Object.assign(sim.hero, { inCar: true, x, z });
  return c;
}
// the map's own shapes (decimetres, x east, y north): is a place of the world inside one (its rings, even-odd)?
const inside = (rings, x, z) => {
  const lx = (x - CITY.x) * 10, ly = (CITY.z - z) * 10;
  let hit = false;
  for (const r of rings)
    for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2)
      if (r[i + 1] > ly !== r[j + 1] > ly && lx < r[i] + ((ly - r[i + 1]) / (r[j + 1] - r[i + 1])) * (r[j] - r[i])) hit = !hit;
  return hit;
};
// m from a place to the middle line of the nearest street the traffic drives, less half that street's width (under 0: on its asphalt)
const offAsphalt = (x, z) => {
  let best = Infinity;
  X.near(x, z, 60, (ri, i) => {
    const rd = W.roads[ri], a = rd.pts[i], b = rd.pts[Math.min(i + 1, rd.pts.length - 1)], sx = b[0] - a[0], sz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / (sx * sx + sz * sz || 1)));
    best = Math.min(best, Math.hypot(x - a[0] - sx * t, z - a[1] - sz * t) - rd.w / 2);
  });
  return best;
};

// m from a place to the edge of the nearest lane cars take to a yard or a car park (the map's `service` ways: no street of the traffic's; under 0: on it)
const offLane = (x, z) => {
  const lx = (x - CITY.x) * 10, ly = (CITY.z - z) * 10;
  let best = Infinity;
  for (const [w, k, l] of D.r) {
    if (D.roadKinds[k] !== 'service') continue;
    for (let i = 0; i + 3 < l.length; i += 2) {
      const sx = l[i + 2] - l[i], sy = l[i + 3] - l[i + 1], t = Math.max(0, Math.min(1, ((lx - l[i]) * sx + (ly - l[i + 1]) * sy) / (sx * sx + sy * sy || 1)));
      best = Math.min(best, (Math.hypot(lx - l[i] - sx * t, ly - l[i + 1] - sy * t) - w / 2) / 10);
    }
  }
  return best;
};

// ---- the places of Warsaw the tests are played at, each found by what it is ----
const CITY = W.home.city, D = CITY.map; // the city, and its map from OpenStreetMap
const START = W.home.start, TOWER = W.home.tower; // where she came into the world before МИД; the tower she looked at
const streets = W.roads.map((rd, ri) => ({ rd, ri })).filter(q => q.rd.real === CITY.id);
const lengthOf = rd => rd.pts.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - rd.pts[i - 1][0], p[1] - rd.pts[i - 1][1]) : 0), 0);
// a house's wall: the first wall straight ahead of her as she comes into the world (the Palace's own front); d: m to it
const WALL = (() => {
  const dx = Math.sin(START.yaw), dz = Math.cos(START.yaw), d = W.col.ray(START.x, START.z, dx, dz, HOME.tower);
  return { d, dx, dz, x: START.x + dx * (d + 1), z: START.z + dz * (d + 1) };
})();
// a street: the straight one nearest to her, on the ground, over 200 m of it; dir: the way its traffic goes
const STREET = (() => {
  const straight = rd => rd.tan.every(t => t[0] * rd.tan[0][0] + t[1] * rd.tan[0][1] > 0.999);
  const { rd, ri } = streets.filter(q => !q.rd.deck.some(Boolean) && lengthOf(q.rd) > 200 && straight(q.rd)).sort((a, b) => flat({ x: a.rd.pts[0][0], z: a.rd.pts[0][1] }, START) - flat({ x: b.rd.pts[0][0], z: b.rd.pts[0][1] }, START))[0];
  const dir = rd.oneway || 1, n = rd.pts.length, from = dir > 0 ? 2 : n - 3;
  return { rd, ri, dir, from, x: rd.pts[from][0], z: rd.pts[from][1], tx: rd.tan[from][0] * dir, tz: rd.tan[from][1] * dir };
})();
// a house by that street: at the street's first point with a wall within 40 m of it, straight to its side; d: m to it
const HOUSE = (() => {
  for (const p of STREET.rd.pts)
    for (const s of [1, -1]) {
      const nx = -STREET.tz * s, nz = STREET.tx * s, d = W.col.ray(p[0], p[1], nx, nz, 40);
      if (d < 40 && d > STREET.rd.w / 2 + 6) return { x: p[0], z: p[1], nx, nz, d };
    }
  return null;
})();
// a bridge: the flyover nearest to her whose deck stands over 8 m above the ground; at its highest point
const BRIDGE = (() => {
  const high = streets.map(({ rd, ri }) => {
    let up = 0, at = -1;
    rd.pts.forEach((p, i) => rd.deck[i] && rd.hs[i] - W.groundAt(p[0], p[1]) > up && ((up = rd.hs[i] - W.groundAt(p[0], p[1])), (at = i)));
    return { rd, ri, up, at };
  }).filter(q => q.up > 8);
  const { rd, ri, at } = high.sort((a, b) => flat({ x: a.rd.pts[a.at][0], z: a.rd.pts[a.at][1] }, START) - flat({ x: b.rd.pts[b.at][0], z: b.rd.pts[b.at][1] }, START))[0];
  const dir = rd.oneway || 1;
  return { rd, ri, at, dir, x: rd.pts[at][0], z: rd.pts[at][1], h: rd.hs[at], tx: rd.tan[at][0] * dir, tz: rd.tan[at][1] * dir };
})();
const cityPacks = sim => sim.monsters.packs.filter(p => p.city === CITY.id); // the packs of Warsaw's parks
const showOf = sim => sim.monsters.packs.filter(p => p.city === 'show' && CITY.at(p.x, p.z)); // the show by where she starts

test('the places the tests are played at are what they are taken for', () => {
  assert.ok(CITY.key === 'warsaw' && CITY.half === 2500 && W.realCityAt(START.x, START.z) === CITY && W.zoneAt(START.x, START.z) === CITY.id, 'the game is not played in Warsaw, 5 km square');
  assert.ok(WALL.d > 20 && WALL.d < HOME.tower && inWall(WALL.x, WALL.z) && !inWall(WALL.x - WALL.dx * 2.5, WALL.z - WALL.dz * 2.5), 'no wall ahead of her where the wall test wants one');
  let top = 0;
  W.solids.near(WALL.x, WALL.z, WALL.x, WALL.z, b => void (WALL.x > b.minX && WALL.x < b.maxX && WALL.z > b.minZ && WALL.z < b.maxZ && (top = Math.max(top, b.top))));
  assert.ok(top - W.groundAt(WALL.x, WALL.z) > 15, `the wall ahead of her is ${(top - W.groundAt(WALL.x, WALL.z)).toFixed(0)} m high: not a house's`);
  assert.ok(lengthOf(STREET.rd) > 200 && STREET.rd.w >= 6 && STREET.rd.pts.every(p => !inWall(p[0], p[1])), 'the street is not a street');
  assert.ok(HOUSE && inWall(HOUSE.x + HOUSE.nx * (HOUSE.d + 1), HOUSE.z + HOUSE.nz * (HOUSE.d + 1)), 'no house by the street');
  assert.ok(BRIDGE.h - W.groundAt(BRIDGE.x, BRIDGE.z) > 8 && !inWall(BRIDGE.x, BRIDGE.z), 'the bridge is not high over free ground');
});

// ---- 1. the Sim in a real city ----
test('Warsaw\'s square, where the game began before МИД: open, by the Palace of Culture, on free paved ground, facing the tower; her car by her side, the dummies by her', () => {
  const sim = inWarsaw(alone()), h = sim.hero;
  assert.ok(flat(h, START) < 0.01 && h.y === floorAt(W, h.x, h.z, Infinity) && !h.air, 'she does not stand where the game begins');
  // the tower: the Palace of Culture by its height (237 m in the world, a fifth more as the map draws its houses) and its place (the city's own square)
  const taller = D.b.filter(b => b[0] / 10 > TOWER.h && Math.hypot(CITY.x + b[3][0] / 10 - TOWER.x, CITY.z - b[3][1] / 10 - TOWER.z) < 400);
  assert.ok(TOWER.h > 230 && TOWER.h < 320 && !taller.length && flat(TOWER, CITY.hub) < HOME.tower, `the tower is ${TOWER.h} m, ${flat(TOWER, CITY.hub).toFixed(0)} m from the square`);
  assert.ok(inWall(TOWER.x, TOWER.z), 'the tower is no house');
  assert.ok(Math.abs(turnTo(h.yaw, Math.atan2(TOWER.x - h.x, TOWER.z - h.z))) < 1e-6 && flat(h, TOWER) < HOME.tower, 'she does not face the tower');
  // the square (plac Defilad: the map's hub is on it): paved ground, no lawn with its trees over her, open all round her
  assert.ok(flat(h, CITY.hub) < 100 && !D.green.some(g => inside(g.slice(1), h.x, h.z)) && offLane(h.x, h.z) > 0, `she stands ${flat(h, CITY.hub).toFixed(0)} m from the square's hub, on a lawn or on a car's lane`);
  for (let a = 0; a < 16; a++) assert.ok(W.col.ray(h.x, h.z, Math.cos((a * Math.PI) / 8), Math.sin((a * Math.PI) / 8), 12) >= 12, 'a wall stands within 12 m of where she starts');
  assert.ok(offAsphalt(h.x, h.z) > 10 && !D.water.some(w => inside(w, h.x, h.z)), 'she starts on a street or in the water');
  // her car and the dummies
  const c = sim.car;
  assert.ok(c.hers && flat(c, h) > 3 && flat(c, h) < 12 && !carInWall(c) && Math.abs(c.y - h.y) < 1 && Math.abs(turnTo(c.yaw, h.yaw)) < 1e-6, 'her car does not wait by her side, its nose her way');
  for (const d of sim.dummies) assert.ok(!inWall(d.x, d.z) && flat(d, h) > 2 && flat(d, h) < 15 && flat(d, c) > 3 && Math.abs(d.y - h.y) < 1, 'a dummy stands in a wall, in her, in her car or far away');
  // standing there she stands: nothing moves her, nothing hurts her
  play(sim, 5);
  assert.ok(flat(h, START) < 0.01 && h.hp === FIGHT.hp && Math.abs(h.y - W.groundAt(h.x, h.z)) < 1e-6, 'standing where she came in she was moved, hurt, or is off the ground');
});

test('the houses round her are of real size: the middle one of those within 500 m is five times her height and more', () => {
  const tall = D.b.filter(b => b[2] && Math.hypot(CITY.x + b[3][0] / 10 - START.x, CITY.z - b[3][1] / 10 - START.z) < 500).map(b => b[0] / 10).sort((a, b) => a - b);
  assert.ok(tall.length > 100 && tall[tall.length >> 1] > 5 * HERO.h, `${tall.length} houses, the middle one ${tall[tall.length >> 1]} m`);
  assert.ok(STREET.rd.w >= 6 && streets.some(q => q.rd.w >= 16), 'the streets are not of real width');
});

test('a house\'s wall stops her: she runs across the square at the Palace and never gets inside; a jump does not take her over it', () => {
  const sim = inWarsaw(alone()), h = sim.hero;
  play(sim, WALL.d / HERO.run + 3, i => (assert.ok(!inWall(h.x, h.z), 'she is inside the house'), input({ mx: WALL.dx, mz: WALL.dz, run: true, jump: i % 40 === 0 })));
  play(sim, 1, input({ mx: WALL.dx, mz: WALL.dz })); // (down from her last jump)
  const left = W.col.ray(h.x, h.z, WALL.dx, WALL.dz, 5);
  assert.ok(flat(h, START) > WALL.d - 3 && left < 1.5, `she stopped ${left.toFixed(1)} m from the wall, ${flat(h, START).toFixed(0)} m from where she set off`);
  assert.ok(!h.air && Math.abs(h.y - W.groundAt(h.x, h.z)) < 1e-6, 'at the wall she is not on the ground');
});

test('a car drives a street of Warsaw: up to speed along it, its wheels on the ground, between its kerbs', () => {
  const sim = empty(), c = seat(sim, STREET.x, STREET.z, Math.atan2(STREET.tx, STREET.tz));
  let off = 0, high = 0;
  play(sim, 5, () => {
    off = Math.max(off, Math.abs((c.x - STREET.x) * STREET.tz - (c.z - STREET.z) * STREET.tx));
    high = Math.max(high, Math.abs(c.y - W.groundAt(c.x, c.z)));
    assert.ok(!carInWall(c), 'the car is in a wall');
    return input({ throttle: 1 });
  });
  const went = (c.x - STREET.x) * STREET.tx + (c.z - STREET.z) * STREET.tz;
  assert.ok(speed(c) > 25 && went > 60 && went < lengthOf(STREET.rd), `in 5 s it went ${went.toFixed(0)} m and does ${speed(c).toFixed(0)} m/s`);
  assert.ok(off < 1 && high < 0.4, `it left its line by ${off.toFixed(2)} m, the ground by ${high.toFixed(2)} m`);
});

test('a house stops a car: off the street into its wall the car never gets inside, loses its speed and goes no further that way', () => {
  const sim = empty(), c = seat(sim, HOUSE.x, HOUSE.z, Math.atan2(HOUSE.nx, HOUSE.nz));
  let fast = 0, deep = 0;
  play(sim, 4, () => {
    assert.ok(!carInWall(c), 'the car is in the house');
    fast = Math.max(fast, speed(c));
    deep = Math.max(deep, (c.x - HOUSE.x) * HOUSE.nx + (c.z - HOUSE.z) * HOUSE.nz);
    return input({ throttle: 1 });
  });
  assert.ok(fast > 15 && deep < HOUSE.d + 1 && deep > HOUSE.d - CARS.sport.len && speed(c) < 12, `it got ${deep.toFixed(1)} m of ${HOUSE.d} to the wall, ${fast.toFixed(0)} m/s at its fastest, ${speed(c).toFixed(1)} m/s after it`);
});

test('a bridge of Warsaw: on its deck and under it are one place at two heights, for her and for a car; the rails keep a car on it', () => {
  const { x, z, h: deck, tx, tz } = BRIDGE, ground = W.groundAt(x, z), sim = empty(), h = sim.hero;
  assert.ok(floorAt(W, x, z, deck + 1) === deck && floorAt(W, x, z, ground + 1) === ground, 'the floor on the bridge and under it is not the deck and the ground');
  // on the deck she walks along it, her feet on it
  stand(sim, x, z);
  Object.assign(h, { y: floorAt(W, x, z, deck + 1) });
  play(sim, 3, () => input({ mx: tx, mz: tz, run: true }));
  const on = W.deckAt(h.x, h.z, h.y + 0.1, 0);
  assert.ok(on && Math.abs(h.y - on.h) < 1e-6 && !h.air && flat(h, { x, z }) > 20 && h.y - W.groundAt(h.x, h.z) > 6, 'walking the deck she is not on it');
  // under it she walks on the ground, and a jump does not put her on the deck
  Object.assign(h, { x, z, y: floorAt(W, x, z, ground + 1), vx: 0, vz: 0, vy: 0, air: false });
  play(sim, 2, i => input({ jump: i === 0, mx: tx, mz: tz }));
  assert.ok(Math.abs(h.y - W.surfaceAt(h.x, h.z)) < 1e-6 && deck - h.y > 6, 'under the bridge she is not on the ground');
  // a car on the deck drives along it, weaving: the rails keep it; a car under it is not touched
  const under = sim.addCar({ type: 'truck', color: 0, x, z, yaw: 0 });
  assert.ok(deck - under.y > 6 && !carInWall(under), 'the car under the bridge is not under it');
  const c = seat(sim, x, z, Math.atan2(tx, tz), deck + 0.5);
  assert.ok(Math.abs(c.y - deck) < 0.5, 'the car was not put on the deck');
  let onDeck = 0;
  play(sim, 4, i => {
    const dk = W.deckAt(c.x, c.z, c.y + 1.2, 0);
    if (dk) (onDeck++, assert.ok(Math.abs(dk.off) < dk.half + 0.5 && Math.abs(c.y - dk.h) < 1, 'the car is past the rail, or off the deck\'s height'));
    return input({ throttle: forwardSpeed(c) < 15 ? 1 : 0, steer: (Math.floor(i / 60) % 2 ? 1 : -1) * 0.5 });
  });
  assert.ok(onDeck > 200 && !c.air && c.y - W.groundAt(c.x, c.z) > 3, `it was on the deck for ${onDeck} steps of 240`);
  assert.ok(under.x === x && under.z === z && speed(under) === 0, 'the car under the bridge was moved');
});

// ---- 2. the start, the rising ----
test('fallen in Warsaw she rises in МИД by the Defenders\' HQ, whole and safe; an arrest in Warsaw lets her go on its square', () => {
  const sim = inWarsaw(alone()), h = sim.hero, HQ = startOf(W);
  stand(sim, STREET.x, STREET.z);
  hurtHero(sim, 1e6);
  assert.ok(h.dead > 0);
  play(sim, FIGHT.down + 0.1);
  assert.ok(!h.dead && h.hp === sim.loot.hpMax && h.safe > 0 && flat(h, HQ) < 3 && !inWall(h.x, h.z) && h.yaw === HQ.yaw, 'she did not rise where she comes into the world, whole and safe');
  assert.ok(sim.events.at(-1).kind === 'rose' && sim.events.at(-1).place === HQ.name, 'her rising is not told of');
  // held by the police on a street of Warsaw: she is not carried off to the old world's station
  stand(sim, STREET.x, STREET.z);
  sim.police.stars = 1;
  sim.police.bust();
  assert.ok(flat(h, START) < 0.01 && !h.inCar && sim.police.stars === 0 && sim.police.news.kind === 'busted' && W.realCityAt(h.x, h.z) === CITY, 'arrested in Warsaw she is not let go on its square');
});

// ---- 3. the creatures ----
test('the packs of Warsaw stand in its parks, on its lawns and squares: on open ground, in no house, not in the water, on no street; apart; all eighteen kinds are there', () => {
  const sim = new Sim(W), P = cityPacks(sim), patches = [...D.green.map(g => g.slice(1)), ...D.areas.map(a => a.slice(1))];
  assert.ok(P.length > 300 && P.length < 1200, `${P.length} packs in Warsaw`);
  const dry = (x, z) => !D.water.some(w => inside(w, x, z));
  for (const p of P) {
    assert.ok(patches.some(r => inside(r, p.x, p.z)), `a pack of ${p.kind} stands in no park and on no square`);
    assert.ok(!inWall(p.x, p.z) && dry(p.x, p.z) && offAsphalt(p.x, p.z) > WILDS.clear - 3 && W.slopeAt(p.x, p.z).s < 0.3, `a pack of ${p.kind} stands in a wall, in the water, on a street or on a steep bank`);
    for (let a = 0; a < 8; a++) assert.ok(W.col.ray(p.x, p.z, Math.cos((a * Math.PI) / 4), Math.sin((a * Math.PI) / 4), WILDS.clear - 2) >= WILDS.clear - 2, `a wall stands by a pack of ${p.kind}`);
    assert.ok(p.out >= WILDS.keep && Math.abs(p.out - flat(p, START)) < 1e-6 && p.members.length >= TIER[p.tier].pack[0] && p.members.length <= TIER[p.tier].pack[1]);
    assert.ok(P.every(q => q === p || flat(p, q) >= WILDS.grid), 'two packs stand in one place');
    for (const m of p.members) assert.ok(m.kind === p.kind && m.hp === m.max && m.max === Math.round(SPECIES[m.kind].hp * monGrow(m.tier, m.lv).hp) && !inWall(m.x, m.z) && dry(m.x, m.z) && flat(m, p) <= MON.spread + 1e-6, `a ${m.kind} is in a wall, in the water or not with its pack`);
  }
  for (const kind in SPECIES) assert.ok(P.some(p => p.kind === kind), `no pack of ${kind} in Warsaw`);
  // (the same city for every game: a server's room and a page have the same packs)
  assert.deepEqual(cityPacks(new Sim(W)).map(p => [p.kind, p.x, p.z, p.members.map(m => [m.x, m.z])]), P.map(p => [p.kind, p.x, p.z, p.members.map(m => [m.x, m.z])]));
});

test('she can walk to every pack near her: none stands in a closed yard (the houses\' real walls, flooded from where she starts)', () => {
  // the ground within R m of her in cells of the houses' own grid, by the Sim's own walls (not by home.js's picture of them)
  const R = 400, c = CITY.cell, n = (2 * R) / c, seen = new Uint8Array(n * n), at = (x, z) => Math.floor((z - START.z + R) / c) * n + Math.floor((x - START.x + R) / c);
  const todo = [at(START.x, START.z)];
  seen[todo[0]] = 1;
  while (todo.length) {
    const k = todo.pop(), i = k % n, j = (k - i) / n;
    for (const [a, b] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) {
      if (a < 0 || b < 0 || a >= n || b >= n || seen[b * n + a]) continue;
      seen[b * n + a] = 1;
      if (!inWall(START.x - R + (a + 0.5) * c, START.z - R + (b + 0.5) * c)) todo.push(b * n + a);
      else seen[b * n + a] = 2;
    }
  }
  const near = new Sim(W).monsters.packs.filter(p => CITY.at(p.x, p.z) && Math.abs(p.x - START.x) < R - 10 && Math.abs(p.z - START.z) < R - 10);
  assert.ok(near.length > 25, `${near.length} packs within ${R} m of her`);
  for (const p of near) for (const m of p.members) assert.equal(seen[at(m.x, m.z)], 1, `she cannot walk to a ${m.kind} ${flat(m, START).toFixed(0)} m from her`);
});

test('the tiers rise with the way from where she starts: the weak round her, the strong far out, every tier somewhere', () => {
  const P = cityPacks(new Sim(W)), of = tier => P.filter(p => p.tier === tier), mean = l => l.reduce((a, b) => a + b, 0) / l.length;
  for (const p of P) assert.equal(p.tier, TIERS.findLast(t => p.out >= WILDS.tiers[t]), `a pack ${p.out.toFixed(0)} m out is of tier ${p.tier}`);
  for (let i = 1; i < TIERS.length; i++) assert.ok(of(TIERS[i]).length >= 10 && mean(of(TIERS[i]).map(p => p.out)) > mean(of(TIERS[i - 1]).map(p => p.out)), `tier ${TIERS[i]}: ${of(TIERS[i]).length} packs`);
  assert.ok(of('D').length >= 40 && of('S').length < of('D').length && P.filter(p => p.out < 400).length >= 8, `${of('D').length} packs of the weakest, ${P.filter(p => p.out < 400).length} within 400 m of her`);
});

test('a pack waits near where she comes into the world, not upon her: standing there she is not fought; she walks to it, and the fight begins', () => {
  const sim = inWarsaw(new Sim(W)), h = sim.hero, p = sim.monsters.packs.find(q => q.city === 'start');
  sim.life = sim.raid.next = Infinity;
  assert.ok(p && p.kind === WILDS.starter.kind && p.members.length === WILDS.starter.size && Math.abs(flat(p, h) - WILDS.starter.far) < 1e-6, 'no starter pack at its place');
  assert.ok(p.members.every(m => !inWall(m.x, m.z) && flat(m, h) > SPECIES[p.kind].aggro + 10 && flat(m, h) < MON.wake), 'the starter pack stands upon her, or out of her sight');
  assert.ok(W.col.ray(h.x, h.z, (p.x - h.x) / flat(p, h), (p.z - h.z) / flat(p, h), flat(p, h)) >= flat(p, h), 'a wall stands between her and the starter pack');
  play(sim, 20);
  assert.ok(h.hp === FIGHT.hp && p.members.every(m => !m.foe) && sim.monsters.near.every(m => !m.foe), 'standing where she came into the world she is fought');
  const to = Math.atan2(p.x - h.x, p.z - h.z);
  assert.ok(until(sim, 20, () => p.members.some(m => m.foe === 'hero'), go(Math.sin(to), Math.cos(to))), 'she came to the pack and nobody went for her');
  assert.ok(until(sim, 20, () => h.hp < FIGHT.hp), 'the pack does not strike her');
  assert.ok(sim.monsters.near.every(m => !inWall(m.x, m.z)), 'in the fight a creature got into a house');
});

test('the show by where she starts: one creature of every kind in a row spaced as the runway\'s, on open ground, in plain sight from where she rises, looking her way, each alone; they go for nobody; one struck fights alone, and fallen it is back before her eyes', () => {
  const sim = inWarsaw(new Sim(W)), h = sim.hero, show = showOf(sim);
  sim.life = sim.raid.next = Infinity;
  assert.deepEqual(show.map(p => p.kind), Object.keys(SPECIES), 'the show is not one of every kind');
  const a = show[0], b = show.at(-1), len = flat(a, b), ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
  assert.ok(Math.abs(len - MON.show.gap * (show.length - 1)) < 1e-6, 'the show is not a row of the runway\'s gaps');
  show.forEach((p, i) => {
    const m = p.members[0], d = flat(p, h);
    assert.ok(p.members.length === 1 && flat(m, p) < 1e-6 && !inWall(m.x, m.z) && isFree(W, m.x, m.z, HOME.room, m.y), `the ${p.kind} of the show is not alone at its place, on free ground`);
    assert.ok(Math.hypot(p.x - a.x - ux * i * MON.show.gap, p.z - a.z - uz * i * MON.show.gap) < 1e-6 && offAsphalt(p.x, p.z) > 0 && offLane(p.x, p.z) > 0, `the ${p.kind} is out of the row, on a street or on a car's lane`);
    assert.ok(!D.green.some(g => inside(g.slice(1), p.x, p.z)) && !D.water.some(w => inside(w, p.x, p.z)), `the ${p.kind} stands on a lawn among the trees, or in the water`);
    // (it looks across the row, to the side she comes in on)
    assert.ok(Math.abs(Math.sin(m.yaw) * ux + Math.cos(m.yaw) * uz) < 1e-6 && Math.sin(m.yaw) * (h.x - p.x) + Math.cos(m.yaw) * (h.z - p.z) > 0, `the ${p.kind} does not look her way`);
    // in plain sight: it lives as she comes in (so the page draws it), no wall stands between her and it, and it is not upon her
    // (with an odd count of kinds the middle one stands at `before` itself, give or take a float's last digit)
    assert.ok(sim.monsters.wakes(p) && d >= WILDS.show.before - 1e-6 && W.col.ray(h.x, h.z, (p.x - h.x) / d, (p.z - h.z) / d, d) >= d, `the ${p.kind} is upon her, behind a wall, or too far to be seen from where she comes in`);
  });
  // (she rises before its middle, the row on her left, the dummies' side free; the strongest at the end she looks to,
  // the Palace's; without turning her head she sees eight of them and more, the tower behind them)
  const off = p => turnTo(h.yaw, Math.atan2(p.x - h.x, p.z - h.z)); // rad from the way she looks to a place, to the left over 0
  const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  assert.ok(Math.abs(flat(mid, h) - WILDS.show.before) < 1e-6 && Math.abs((mid.x - h.x) * ux + (mid.z - h.z) * uz) < 1e-6 && show.every(p => off(p) > 0), 'she does not rise before the middle of the show, the row on her left');
  assert.ok(Math.abs(off(b)) < Math.abs(off(a)) && show.filter(p => Math.abs(off(p)) < Math.PI / 4).length >= 8, `the strongest are not where she looks, or she sees only ${show.filter(p => Math.abs(off(p)) < Math.PI / 4).length} of the show as she rises`);
  for (const d of sim.dummies) assert.ok(show.every(p => flat(p, d) > WILDS.show.before) && off(d) < 0, 'a dummy stands in the show');
  assert.ok(show.every(p => flat(p, sim.car) > HOME.car) && off(sim.car) < 0, 'her car stands in the show, or between her and it');
  sim.step(NO_INPUT);
  assert.ok(show.every(p => sim.monsters.near.includes(p.members[0])), 'a creature of the show is not in the game as she comes in');
  assert.ok(show.every(p => flat(p, sim.monsters.packs.find(q => q.city === 'start')) >= WILDS.starter.off), 'the starter pack stands in the show');
  // she stands a step before the wolf: nobody goes for her, nobody strolls away
  const wolf = a.members[0], next = show[1].members[0];
  stand(sim, wolf.x + Math.sin(wolf.yaw) * 2.2, wolf.z + Math.cos(wolf.yaw) * 2.2, wolf.yaw + Math.PI);
  h.safe = 0;
  play(sim, 5);
  assert.ok(show.every(p => !p.members[0].foe && flat(p.members[0], p) < 1e-6) && h.hp === FIGHT.hp, 'a creature of the show went for her, or strolled away');
  // she cuts the wolf: it fights her, its neighbour does not
  assert.ok(until(sim, 3, () => wolf.foe === 'hero', cutAt(sim, wolf)), 'struck, the wolf of the show does not fight');
  assert.ok(until(sim, 6, () => h.hp < FIGHT.hp), 'the wolf she struck does not strike back');
  assert.ok(!next.foe && next.hp === next.max, 'the wolf\'s neighbour came to its help');
  assert.ok(until(sim, 30, () => a.wait > 0, cutAt(sim, wolf)), 'the wolf of the show did not fall');
  play(sim, TIER.D.respawn + 1);
  const back = a.members[0];
  assert.ok(back && back !== wolf && back.hp === back.max && back.stand === wolf.stand && flat(h, a) < MON.far && !back.foe, 'the wolf of the show is not back before her');
});

test('the map (M) in Warsaw: the city\'s own picture is under her at every zoom, the old world\'s is not; it marks the packs of Warsaw, not the show', () => {
  const sim = inWarsaw(new Sim(W)), h = sim.hero, marks = marksOf(sim).filter(m => m.k === 'pack' && CITY.at(m.x, m.z));
  assert.equal(marks.length, cityPacks(sim).length + 1, 'the map does not mark every pack of Warsaw and the starter one');
  // (from the square the old world is 14 km east: the furthest view reaches Minsk's picture, never the old world's)
  for (const zoom of MAP.zoom) {
    const pics = picturesOf(W, { cx: h.x, cz: h.z, s: 720 / zoom, w: 1280, h: 720 });
    assert.ok(pics.includes(CITY.id) && !pics.includes('world') && (zoom > 7000 || pics.length === 1), `at ${zoom} m across, the map round her shows ${pics}`);
  }
  // (in the old world it is the old world's; a view wide enough to hold them all reaches every picture)
  assert.deepEqual(picturesOf(W, { cx: W.spawn.x, cz: W.spawn.z, s: 720 / MAP.zoom[0], w: 1280, h: 720 }), ['world']);
  assert.deepEqual(picturesOf(W, { cx: (CITY.x0 + W.edge) / 2, cz: 0, s: 1280 / (W.edge - CITY.x0), w: 1280, h: 720 }), ['world', ...W.realCities.map(c => c.id)]);
});

// ---- 4. the street ----
test('the street lives in Warsaw: cars come on its streets out of her sight, rolling in their lanes; a minute on, they drive, none in a house', () => {
  const sim = inWarsaw(alone()), h = sim.hero, seen = new Set(sim.cars);
  sim.life = 0;
  play(sim, 60, () => {
    for (const c of sim.cars) {
      if (!seen.has(c)) {
        seen.add(c);
        const rd = W.roads[c.driver.ri];
        assert.ok(c.tmp && rd.real === CITY.id && flat(c, h) > DRIVERS.near[0] * 0.8 && !carInWall(c) && speed(c) > 3, 'a car of the street came near her, in a wall, standing, or on no street of Warsaw');
      }
      if (c.driver) assert.ok(!carInWall(c), 'a driver is in a house');
    }
    return NO_INPUT;
  });
  const drivers = sim.cars.filter(c => c.driver), going = drivers.filter(c => speed(c) > 2);
  assert.ok(drivers.length >= 10 && drivers.length <= DRIVERS.max && going.length > drivers.length * 0.6, `${drivers.length} drivers round her, ${going.length} of them going`);
  assert.ok(flat(h, START) < 0.01 && h.hp === FIGHT.hp, 'the street\'s cars ran into her on the square');
});

test('cars are parked along the streets of Warsaw: by the kerb, in no wall, out of the drivers\' lanes; F takes one, and it drives', () => {
  const sim = inWarsaw(alone()), h = sim.hero, parked = W.home.cars, P = HOME.parked, lot = c => c.lot !== undefined;
  assert.ok(parked.length > 3000, `${parked.length} cars are parked in Warsaw`);
  for (const p of parked) {
    assert.ok(CARS[p.type] && !inWall(p.x, p.z) && !carInWall({ ...p, y: 0 }), 'a parked car stands in a wall');
    // (its middle a car's half width and more from the asphalt: no part of it in a driver's way)
    assert.ok(offAsphalt(p.x, p.z) > CORE_CAR.width / 2 - 0.05 && flat(p, START) > HOME.car, `a parked car stands ${offAsphalt(p.x, p.z).toFixed(2)} m from a street's asphalt, or in her`);
  }
  // only those round her are cars of the game: there as it begins, there where she goes, gone where she has left
  const round = () => parked.filter(p => Math.abs(p.x - h.x) < P.near && Math.abs(p.z - h.z) < P.near).length;
  assert.ok(sim.cars.filter(lot).length === round() && round() >= 30 && round() < 600, `${sim.cars.filter(lot).length} parked cars are in the game, ${round()} stand round her`);
  assert.ok(parked.filter(p => flat(p, START) < 150).length >= 5, 'no cars are parked by where she starts');
  sim.life = 0;
  stand(sim, STREET.x, STREET.z);
  sim.step(NO_INPUT);
  sim.life = Infinity; // (the street's drivers are not this test's)
  sim.cars = sim.cars.filter(c => !c.driver);
  assert.ok(sim.cars.filter(c => lot(c) && Math.abs(c.x - h.x) < P.near && Math.abs(c.z - h.z) < P.near).length === round() && sim.cars.filter(lot).every(c => Math.abs(c.x - h.x) < P.far && Math.abs(c.z - h.z) < P.far), 'the parked cars did not come with her, or those left behind stay');
  assert.equal(new Set(sim.cars.filter(lot).map(c => c.lot)).size, sim.cars.filter(lot).length, 'a parked car is in the game twice');
  // the nearest one to her: she takes it and drives it away
  const c = sim.cars.filter(lot).sort((p, q) => flat(p, h) - flat(q, h))[0];
  stand(sim, c.x + Math.cos(c.yaw) * (CORE_CAR.width / 2 + 1), c.z - Math.sin(c.yaw) * (CORE_CAR.width / 2 + 1));
  sim.step(input({ use: true }));
  assert.ok(h.inCar && sim.car === c, 'F by a parked car did not put her at its wheel');
  play(sim, 3, input({ throttle: 1 }));
  assert.ok(speed(c) > 5 && flat(c, parked[c.lot]) > 8 && !carInWall(c), 'the parked car does not drive');
  // far from its place it is still hers (the car she drove last is never gone); she takes another: it is gone, and one stands at its place again
  const other = sim.cars.filter(q => lot(q) && q !== c)[0], home = parked[c.lot];
  Object.assign(c, { x: home.x + 2 * P.far, z: home.z, vx: 0, vz: 0 }); // (she drove it a kilometre off, and is back on foot)
  stand(sim, home.x + 30, home.z);
  sim.life = 0;
  sim.step(NO_INPUT);
  assert.ok(sim.cars.includes(c) && sim.car === c && !sim.cars.some(q => q !== c && q.lot === c.lot), 'the car she drove last is gone, or stands at its place twice');
  sim.car = other;
  sim.life = 0;
  sim.step(NO_INPUT);
  const again = sim.cars.find(q => q.lot === c.lot);
  assert.ok(!sim.cars.includes(c) && again && flat(again, parked[c.lot]) < 1e-6, 'a parked car she took and left far away does not stand at its place again');
});

test('the police come for her in Warsaw along its streets, and find her', () => {
  const sim = inWarsaw(alone()), h = sim.hero, P = sim.police;
  stand(sim, STREET.x, STREET.z);
  P.crime('jack');
  P.crime('ram');
  let nearest = Infinity, t = 0;
  for (; t < 60 && P.stars; t += TICK) {
    sim.step(NO_INPUT);
    for (const c of P.cars) (nearest = Math.min(nearest, flat(c, h))), assert.ok(!carInWall(c), 'a police car is in a house');
  }
  assert.ok(nearest < POLICE.bustR && P.news.kind === 'busted' && flat(h, START) < 0.01, `the nearest police car came to ${nearest.toFixed(0)} m of her in ${t.toFixed(0)} s`);
});

test('an invasion comes to Warsaw: its crowd and its leader on a street near her, in no house; it is told of by the city\'s name', () => {
  const sim = inWarsaw(alone()), h = sim.hero;
  stand(sim, STREET.x, STREET.z); // (on the wide square she starts on no street is near enough: there none begins)
  sim.raid.next = 0;
  sim.step(NO_INPUT);
  const R = sim.raid.on, e = sim.events.at(-1);
  assert.ok(R && R.city === 'Варшава' && e.kind === 'raid' && e.city === 'Варшава', 'no invasion began in Warsaw');
  assert.ok(R.mob.length >= RAID.mob[0] && flat(R.boss, h) > RAID.from[0] * 0.6 && flat(R.boss, h) < RAID.from[1] + 45 && [R.boss, ...R.mob].every(m => !inWall(m.x, m.z) && CITY.at(m.x, m.z)), 'the crowd is not on a street near her');
  play(sim, 6);
  assert.ok([R.boss, ...R.mob].every(m => !inWall(m.x, m.z)) && [R.boss, ...R.mob].every(m => m.foe === 'hero' && flat(m, h) < RAID.from[1] + 45), 'the crowd got into a house, or does not come for her');
});

test('two minutes of the whole game in Warsaw under wild keys (seeded): she is never in a wall nor under the ground, no creature in a house, never a NaN', () => {
  const sim = inWarsaw(new Sim(W)), h = sim.hero;
  let seed = 12345;
  const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  let keys = NO_INPUT, rose = false;
  for (let i = 0; i < 120 / TICK; i++) {
    if (i % 45 === 0) {
      const a = rnd() * Math.PI * 2;
      keys = input({ mx: Math.sin(a), mz: Math.cos(a), run: rnd() < 0.7, jump: rnd() < 0.3, attack: rnd() < 0.5, aim: a, use: rnd() < 0.15, throttle: rnd() < 0.8 ? 1 : -1, steer: rnd() * 2 - 1, dash: rnd() < 0.2 });
    }
    sim.step(i % 45 === 0 ? keys : { ...keys, jump: false, use: false, dash: false });
    assert.ok(Number.isFinite(h.x + h.y + h.z) && (rose ||= Math.hypot(h.x - startOf(W).x, h.z - startOf(W).z) < 3, rose || CITY.at(h.x, h.z) || W.zoneAt(h.x, h.z) === 'city'), 'she is nowhere, or out of Warsaw (after a fall she rises where she came in: HQ.spawn)');
    assert.ok(h.inCar || h.dead || !W.col.blocked(h.x, h.z, false, h.y + HERO.step), `she is in a wall at step ${i}`);
    assert.ok(h.y > W.groundAt(h.x, h.z) - 0.5, 'she is under the ground');
    if (i % 30 === 0) for (const m of sim.monsters.near) assert.ok(m.dead || !W.col.blocked(m.x, m.z, true, m.y + HERO.step), `a ${m.kind} is in a house`);
  }
});

// ---- 5. online ----
test('online the players come into МИД by the HQ: the first where the game begins, the others round her, never two in one spot; on Warsaw\'s square the room\'s creatures are the game alone\'s', () => {
  const { room, ps, got } = roomOf(NET.players, true), HQ = startOf(W);
  assert.ok(flat(ps[0].sim.hero, HQ) < 0.01, 'the first player does not come in where the game begins');
  for (const p of ps) {
    const h = p.sim.hero;
    assert.ok(flat(h, HQ) < 4 && h.safe === FIGHT.safe && h.yaw === HQ.yaw && h.y === W.surfaceAt(h.x, h.z) && isFree(W, h.x, h.z, HERO.r, h.y), 'a player does not come in on the square by where the game begins, safe, on free ground');
    assert.ok(ps.every(q => q === p || flat(q.sim.hero, h) >= NET.entry - 1e-9), 'two players came into one spot');
  }
  // (one leaves, another comes: into the place left free, not onto anybody)
  const gone = ps[3].sim.hero, back = (room.leave(ps[3].id), room.join(() => {}));
  assert.ok(flat(back.sim.hero, gone) < 1e-9 && ps.every(q => q === ps[3] || flat(q.sim.hero, back.sim.hero) >= NET.entry - 1e-9), 'who comes after one has left comes onto somebody, or not into the free place');
  room.leave(back.id);
  ps[3] = room.join(m => got[3].push(JSON.parse(JSON.stringify(m))));
  levelled(ps); // (every tier is there for them, as in a game alone with no levels)
  onSquare(ps); // (on Warsaw's square, where its creatures stand)
  // the room's packs are those of a game alone
  const one = new Sim(W).monsters.packs, face = l => l.map(p => [p.city, p.kind, p.x, p.z, p.members.map(m => [m.x, m.z])]);
  assert.deepEqual(face(room.herd.packs), face(one), 'the room\'s packs are not the game alone\'s');
  steps(room, ps, 120);
  for (const p of ps) {
    const h = p.sim.hero;
    assert.ok(flat(h, START) < 10 && !inWall(h.x, h.z) && ps.every(q => q === p || flat(q.sim.hero, h) > 2 * HERO.r - 0.05), 'two players stand in one spot, or one was pushed off the square');
  }
  // those near the square live, and a player's game holds them as bodies
  const live = room.herd.near, mine = ps[0].sim.monsters.near.filter(m => m.id < 0);
  assert.ok(live.length >= Object.keys(SPECIES).length + WILDS.starter.size && live.every(m => Math.abs(m.x - START.x) < MON.wake + MON.leash && !inWall(m.x, m.z)), `${live.length} creatures live round the square`);
  assert.ok(mine.length >= Object.keys(SPECIES).length && mine.every(m => m.shared && Math.abs(m.x - START.x) <= NET.sight + 6), `${mine.length} creatures are in a player's game`);
  assert.ok(got[0].some(m => m.t === 's' && m.mons.length), 'a player was not sent the creatures round the square');
});

test('online C calls her car onto the square: on free ground by her side, in no wall, not in the other players; she drives it off down a street', () => {
  const { room, ps } = roomOf(4), [p] = ps, h = p.sim.hero;
  onSquare(ps);
  steps(room, ps, 90); // (they step apart)
  steps(room, ps, 1, j => (j === 0 ? input({ swap: true, aim: h.yaw }) : NO_INPUT));
  const c = p.sim.car;
  assert.ok(c && c.hers && flat(c, h) < 4 && !carInWall(c) && Math.abs(c.y - h.y) < 0.5, 'her car did not come to her side on the square');
  assert.ok(ps.every(q => carCircles(c).every(k => Math.hypot(k.x - q.sim.hero.x, k.z - q.sim.hero.z) > k.r + HERO.r - 0.05)), 'her car came onto another player');
  steps(room, ps, 1, j => (j === 0 ? input({ use: true }) : NO_INPUT));
  assert.ok(h.inCar, 'F did not put her at its wheel');
  steps(room, ps, 240, j => (j === 0 ? input({ throttle: 1 }) : NO_INPUT));
  assert.ok(flat(c, START) > 25 && !carInWall(c) && flat(h, c) < 0.01, `her car went ${flat(c, START).toFixed(0)} m`);
});

test('online a player fights the pack by the square: her arrows fell a creature of the room\'s, everybody near is sent it; a creature\'s blow is dealt in her game', () => {
  const { room, ps, got } = roomOf(2, true), [a, b] = ps, pack = room.herd.packs.find(p => p.city === 'start'), m = pack.members[0];
  onSquare(ps);
  put(a.sim.hero, m.x - Math.sin(START.yaw) * 14, m.z - Math.cos(START.yaw) * 14, START.yaw);
  const aim = () => input({ attack: true, aim: Math.atan2(m.x - a.sim.hero.x, m.z - a.sim.hero.z) });
  let felled = false;
  for (let i = 0; i < 60 / TICK && !felled; i++) (steps(room, ps, 1, j => (j === 0 ? aim() : NO_INPUT)), (felled = m.dead > 0 || m.gone));
  assert.ok(felled, 'her arrows did not fell the creature');
  steps(room, ps, 240, j => (j === 0 ? aim() : NO_INPUT)); // (the rest of the pack is upon her)
  assert.ok(a.sim.events.some(e => e.kind === 'felled') && a.sim.hero.hp < a.sim.loot.hpMax, 'she was not told of it, or the pack never struck her');
  assert.ok(got[0].some(s => s.t === 's' && s.hits.length) && got[1].some(s => s.t === 's' && s.mons.some(w => w[0] === -m.id)), 'the blows and the creature were not sent to the players near');
  assert.ok(b.sim.hero.hp === b.sim.loot.hpMax || b.sim.hero.safe === 0, 'the other, safe on the square, was hurt');
});

test('the room is quick in Warsaw: a step of a full room (NET.players) fighting the creatures round the square takes well under a step\'s time; a snapshot stays small', () => {
  const { room, ps, got } = roomOf(NET.players, true), show = room.herd.packs.filter(p => p.city === 'show' && CITY.at(p.x, p.z));
  onSquare(ps);
  // (each before one of the show, 12 m from it on her side, shooting at it; the starter pack is by)
  ps.forEach((p, i) => {
    const m = show[i % show.length].members[0];
    put(p.sim.hero, m.x + Math.sin(m.yaw) * 12, m.z + Math.cos(m.yaw) * 12, m.yaw + Math.PI);
  });
  const keys = j => {
    const h = ps[j].sim.hero, m = show[j % show.length].members[0] || show[j % show.length];
    return input({ attack: true, aim: Math.atan2(m.x - h.x, m.z - h.z) });
  };
  steps(room, ps, 120, keys); // (warm: the fight is on)
  for (const g of got) g.length = 0;
  const n = 600, t0 = performance.now();
  steps(room, ps, n, keys);
  const ms = (performance.now() - t0) / n, snaps = got.flat().filter(m => m.t === 's'), bytes = snaps.map(m => JSON.stringify(m).length);
  const mean = bytes.reduce((a, b) => a + b, 0) / bytes.length, hits = snaps.reduce((a, s) => a + s.hits.length, 0);
  console.log(`      (a step of ${NET.players} players fighting ${room.herd.near.length} living creatures in Warsaw: ${ms.toFixed(2)} ms; a snapshot: ${Math.round(mean)} bytes on the mean, ${Math.max(...bytes)} at worst; ${room.herd.packs.length} packs in the room)`);
  assert.ok(hits > 100, 'nobody fought');
  assert.ok(ms < (TICK * 1000) / 3, `a step takes ${ms.toFixed(2)} ms`);
  assert.ok(mean < 24000, `a snapshot is ${Math.round(mean)} bytes`);
});

run();
