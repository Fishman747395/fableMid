// The field bosses (shared/field-bosses.js, config/field-boss.js):  node tools/field-bosses-test.js ["a part of a test's name"]
// One boss a land, of its land's most common kind, 1.5 times the size and a warden's strength; the super boss in the
// crater, twice the size; each roams its own land and never leaves it, fights, is led no further than its leash, is
// not there for a level that has not opened its tier, drops what was decided, is back after its time; the same game
// gives the same bosses, and with them every other system gets the numbers it got without them. The game alone:
// online there is none.
import assert from 'node:assert/strict';
import { W, test, run, play, until, input, flat } from './lib/isle.js';
import { TICK } from '../shared/config/core.js';
import { FIELD_BOSS as F } from '../shared/config/field-boss.js';
import { LANDS } from '../shared/config/worldgen.js';
import { ISLE } from '../shared/config/island.js';
import { MON, RAID, SPECIES, TIERS } from '../shared/config/bestiary.js';
import { GRADES } from '../shared/config/dungeon.js';
import { BANDS } from '../shared/config/progress.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { plansOf, commonIn, landAt } from '../shared/field-bosses.js';
import { beastOf } from '../shared/subs.js';
import { killXp, setLevel } from '../shared/progress.js';
import { arena } from '../shared/rivals.js';
import { Room } from '../server/room.js';
import { withBosses, standBy, duel } from './lib/boss-duel.js';

const PLANS = plansOf(W), HUNTED = LANDS.filter(L => L.lv && W.packs.some(p => p.city === L.key)).map(L => L.key);
const bossOf = (sim, key) => sim.bosses.list.find(b => b.key === key);
const nameOf = b => b.kind + (b.sub ? '/' + b.sub : '');
const lenOf = way => way.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - way[i][0], p[1] - way[i][1]), 0);
// (the bosses' own steps, a second each: a long wait is not played step by step)
const wait = (sim, secs) => {
  for (let s = 0; s < secs; s++) sim.bosses.step(1);
};
const far = sim => Object.assign(sim.hero, { x: W.start.x, z: W.start.z }); // (she stands where the game begins: no boss's way is within F.route.keep of it)

test('every land of the hunt has one boss, of the land\'s most common creature as the game\'s packs have them; the crater has the super boss too, of another kind', () => {
  assert.deepEqual(PLANS.filter(p => !p.sup).map(p => p.land), HUNTED, 'the lands of the bosses');
  assert.equal(HUNTED.length, 9);
  const sim = new Sim(W);
  for (const p of PLANS.filter(q => !q.sup)) {
    const n = {};
    for (const q of sim.monsters.packs) if (q.city === p.land && F.layers.includes(q.layer || '')) for (const m of q.members) n[nameOf(m)] = (n[nameOf(m)] || 0) + 1;
    const most = Object.keys(n).sort((a, b) => n[b] - n[a] || (a < b ? -1 : 1));
    assert.equal(nameOf(p), most[0], `${p.land}: its boss is a ${nameOf(p)}, its most common creature a ${most[0]}`);
    assert.deepEqual(commonIn(W, p.land).map(([k, c]) => [k, c]), most.map(k => [k, n[k]]), `${p.land}: the map's count is not the game's`);
    assert.equal(p.tier, beastOf(p.kind, p.sub).tier);
    assert.equal(p.lv, Math.min(BANDS[p.tier][1], LANDS.find(L => L.key === p.land).lv[1]), `${p.land}: its level`);
  }
  const sup = PLANS.filter(p => p.sup), heart = PLANS.find(p => p.key === F.superLand);
  assert.equal(sup.length, 1, 'one super boss');
  assert.equal(sup[0].land, F.superLand);
  assert.equal(sup[0].tier, 'S');
  assert.notEqual(nameOf(sup[0]), nameOf(heart), 'the super boss is its land\'s boss twice');
  assert.equal(nameOf(sup[0]), commonIn(W, F.superLand)[1][0], 'the super boss is the land\'s next most common kind');
  console.log('    ' + PLANS.map(p => `${p.key}: ${beastOf(p.kind, p.sub).name} ${p.lv}`).join(', '));
});

test('a boss is 1.5 times a creature of its kind and form, the super boss twice; its health, blow and experience are a warden\'s and a final boss\'s (GRADES)', () => {
  const sim = withBosses(W, { levels: false });
  assert.equal(sim.bosses.list.length, PLANS.length);
  for (const b of sim.bosses.list) {
    const S = F.sorts[b.sup ? 2 : 1], Q = GRADES[S.grade], m = b.m, plain = sim.monsters.make(b.kind, m.x, m.z, { sub: b.sub, lv: b.lv, open: true });
    assert.equal(S.size, b.sup ? 2 : 1.5);
    assert.ok(Math.abs(m.k / plain.k - S.size) < 1e-9 && Math.abs(m.h / plain.h - S.size) < 1e-9 && Math.abs(m.r / plain.r - S.size) < 1e-9, `${b.key}: ${m.k / plain.k} times the size`);
    assert.ok(Math.abs(m.max / plain.max / (S.hp || Q.hp) - 1) < 0.01, `${b.key}: ${(m.max / plain.max).toFixed(2)} times the health`); // (each is rounded to a whole)
    assert.ok(Math.abs(m.dmg / plain.dmg - Q.dmg) < 1e-9, `${b.key}: ${m.dmg / plain.dmg} times the blow`);
    assert.ok(Math.abs(killXp(b.lv, m) / killXp(b.lv, plain) / Q.xp - 1) < 0.02, `${b.key}: its experience is ${(killXp(b.lv, m) / killXp(b.lv, plain)).toFixed(2)} times a creature's`);
    assert.equal(m.field, b.sup ? 2 : 1);
    assert.ok(m.boss && m.guard === RAID.guard.max, 'it is a leader: its guard');
    assert.ok(m.id >= F.ids, 'its number is of the bosses\' own range');
    for (const ail of /** @type {const} */ (['stun', 'fear', 'sleep'])) assert.equal(sim.monsters.afflict(m, ail, 5), false, `${b.key} was laid ${ail}`);
  }
  assert.deepEqual([F.sorts[1].grade, F.sorts[2].grade], [3, 4]);
});

test('a boss\'s way lies in its own land: every point and every 5 m of it, dry, out of every place by its leash; long enough to roam', () => {
  for (const p of PLANS) {
    assert.ok(p.way.length >= 4, `${p.key}: a way of ${p.way.length} points`);
    assert.ok(lenOf(p.way) >= 800, `${p.key}: a way of ${lenOf(p.way).toFixed(0)} m`);
    for (let i = 1; i < p.way.length; i++) {
      const [ax, az] = p.way[i - 1], [bx, bz] = p.way[i], d = Math.hypot(bx - ax, bz - az);
      assert.ok(d <= F.route.hop[1] + 0.01, `${p.key}: a hop of ${d.toFixed(0)} m`);
      for (let n = Math.ceil(d / 5), k = 0; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
        assert.equal(landAt(W, x, z), p.land, `${p.key}: its way leaves its land at ${x.toFixed(0)}, ${z.toFixed(0)}`);
        assert.ok(!W.seaAt(x, z) && W.zoneAt(x, z) !== 'village' && W.zoneAt(x, z) !== 'water', `${p.key}: its way at ${x.toFixed(0)}, ${z.toFixed(0)} is ${W.zoneAt(x, z)}`);
        for (const s of W.sites) assert.ok(Math.hypot(x - s.x, z - s.z) > s.r + ISLE.sites.zone + F.leash, `${p.key}: its way by ${s.name || s.key}`);
      }
    }
    for (const b of [W.start, W.begin]) for (const [x, z] of p.way) assert.ok(Math.hypot(x - b.x, z - b.z) > F.route.keep, `${p.key}: by where the game begins`);
  }
  console.log('    ' + PLANS.map(p => `${p.key} ${(lenOf(p.way) / 1000).toFixed(1)} km`).join(', '));
});

test('far from her a boss roams: in ten minutes it has walked on along its way, at its walk, and is still on it in its land', () => {
  const sim = withBosses(W, { levels: false });
  far(sim);
  const was = sim.bosses.list.map(b => ({ x: b.m.x, z: b.m.z }));
  let on = 0;
  for (let s = 0; s < 600; s++) {
    wait(sim, 1);
    if (s % 20 === 0) for (const b of sim.bosses.list) assert.equal(landAt(W, b.m.x, b.m.z), b.land, `${b.key} is out of its land after ${s} s`);
  }
  sim.bosses.list.forEach((b, i) => {
    const moved = flat(b.m, was[i]);
    assert.ok(moved > 150, `${b.key} moved ${moved.toFixed(0)} m in ten minutes`);
    assert.ok(moved <= F.walk * 600 + 1, `${b.key} flew ${moved.toFixed(0)} m`);
    assert.ok(!b.up && !sim.monsters.loose.includes(b.m), `${b.key} is among the creatures with nobody near`);
    // (on its way: on the line to the point it walks to from the one before)
    const H = b.m.home, [tx, tz] = H.way[H.i], [px, pz] = H.way[H.i - H.dir] || H.way[H.i], seg = Math.hypot(tx - px, tz - pz) || 1;
    const off = Math.abs((b.m.x - px) * (tz - pz) - (b.m.z - pz) * (tx - px)) / seg;
    if (off < 1) on++;
  });
  assert.ok(on >= sim.bosses.list.length - 1, `only ${on} of them are on their ways`);
});

test('near her a boss is a creature of the game and walks its way on the ground: a minute on it has gone on, slowly, still in its land', () => {
  for (const key of ['meadows', 'desert', 'swamps']) {
    const sim = withBosses(W, { levels: false }), b = bossOf(sim, key), m = b.m;
    // (she stands 60 m off: it lives, MON.wake, and does not see her, its kind's aggro)
    Object.assign(sim.hero, { x: m.x + 60, z: m.z, y: W.surfaceAt(m.x + 60, m.z) + 0.05, safe: 1e9 });
    const was = { x: m.x, z: m.z };
    let gone = 0, last = { x: m.x, z: m.z };
    for (let s = 0; s < 60; s++) {
      play(sim, 1);
      Object.assign(sim.hero, { x: m.x + 60, z: m.z, y: W.surfaceAt(m.x + 60, m.z) + 0.05 }); // (she keeps by it)
      gone += flat(m, last);
      last = { x: m.x, z: m.z };
      assert.equal(landAt(W, m.x, m.z), b.land, `${key} is out of its land`);
      assert.ok(Math.abs(m.y - W.surfaceAt(m.x, m.z)) < 1.5, `${key} is ${(m.y - W.surfaceAt(m.x, m.z)).toFixed(1)} m off the ground`);
    }
    assert.ok(b.up && sim.monsters.near.includes(m), `${key} is no creature of the game by her`);
    assert.ok(!m.foe, `${key} went for her from 60 m`);
    assert.ok(gone > 60 && gone < F.walk * 60 * 1.15, `${key} walked ${gone.toFixed(0)} m in a minute (its walk: ${F.walk} m/s)`);
    assert.ok(flat(m, was) > 30, `${key} is ${flat(m, was).toFixed(0)} m from where it was`);
  }
});

test('it goes for her when she comes near; led past its leash it lets her go, walks back to where it left its way and is whole again', () => {
  const sim = withBosses(W, { levels: false }), b = bossOf(sim, 'meadows'), m = b.m, h = sim.hero;
  standBy(sim, b, 8);
  h.safe = 0;
  assert.ok(until(sim, 5, () => m.foe === 'hero'), 'it did not go for her');
  const left = { x: m.home.x, z: m.home.z };
  sim.monsters.damage(m, m.max * 0.3, 'hero');
  assert.ok(m.hp < m.max);
  // (she is carried away from it, out of its reach, quicker than it runs)
  const dx = (h.x - m.x) / flat(h, m), dz = (h.z - m.z) / flat(h, m);
  let most = 0;
  const led = until(sim, 40, () => {
    Object.assign(h, { x: h.x + dx * 12 * TICK, z: h.z + dz * 12 * TICK, y: W.surfaceAt(h.x, h.z) + 0.05, hp: sim.loot.hpMax, dead: false });
    most = Math.max(most, flat(m, left));
    return m.back;
  });
  assert.ok(led, 'it never let her go');
  assert.ok(most <= F.leash + 3, `it was led ${most.toFixed(0)} m from its way (its leash: ${F.leash} m)`);
  assert.ok(until(sim, 60, () => !m.back), 'it did not come back');
  assert.ok(flat(m, left) < 3, `it stands ${flat(m, left).toFixed(1)} m from where it left its way`);
  assert.equal(m.hp, m.max, 'it is not whole again');
  assert.equal(m.foe, null);
  assert.equal(landAt(W, m.x, m.z), b.land);
  // (and over its land's border: it lets her go at once)
  const out = W.sites.find(s => landAt(W, s.x, s.z) !== b.land);
  Object.assign(m, { foe: 'hero', back: false, x: out.x, z: out.z });
  Object.assign(h, { x: out.x + 5, z: out.z });
  sim.bosses.step(TICK);
  assert.ok(m.back && !m.foe, 'out of its land it still goes for her');
});

test('the gate: a boss of a tier her level has not opened is not there for her (never a creature of the game by her, never after her); one of an open tier is', () => {
  const sim = withBosses(W, { lvl: 5 });
  for (const b of sim.bosses.list) {
    const open = BANDS[b.tier][0] <= 5;
    assert.equal(open, b.tier === 'D', `${b.key}: tier ${b.tier}`);
    standBy(sim, b, 6);
    sim.hero.safe = 0;
    for (let i = 0; i < 120; i++) {
      sim.step(NO_INPUT);
      Object.assign(sim.hero, { hp: sim.loot.hpMax, dead: false });
      if (!open) assert.ok(!b.up && !sim.monsters.near.includes(b.m) && !sim.monsters.loose.includes(b.m) && !b.m.foe, `${b.key} is there for a heroine of level 5`);
    }
    if (open) assert.ok(b.up && sim.monsters.near.includes(b.m) && b.m.foe === 'hero', `${b.key} is not there for her`);
  }
  assert.ok(!sim.events.some(e => e.kind === 'fieldBoss' && TIERS.indexOf(sim.bosses.list.find(b => b.land === e.land && b.sup === e.sup).tier) > 0), 'she was told of a boss that is not there for her');
  // (at level 60 the crater's are there)
  setLevel(sim, 60);
  const sup = bossOf(sim, 'super');
  standBy(sim, sup, 30);
  play(sim, 0.2);
  assert.ok(sup.up && sim.monsters.near.includes(sup.m));
  assert.ok(sim.events.some(e => e.kind === 'fieldBoss' && e.sup), 'she is not told the super boss is near');
});

test('what it leaves: a land\'s boss a thing of blue or better every time; the super boss red or gold and a card of its own kind every time', () => {
  for (const key of ['hope', 'woods', 'crags', 'super']) {
    const sim = withBosses(W, { lvl: 100 }), b = bossOf(sim, key), S = F.sorts[b.sup ? 2 : 1], got = { things: [], cards: [] };
    const tell = sim.tell.bind(sim);
    sim.tell = (kind, data) => (kind === 'item' ? got.things.push(data.tier) : kind === 'card' ? got.cards.push(data.name) : 0, tell(kind, data));
    for (let i = 0; i < 300; i++) sim.loot.drop(b.m);
    assert.equal(got.things.length, 300, `${key}: ${got.things.length} things of 300 kills`);
    assert.ok(got.things.every(t => t >= S.least), `${key}: a thing of the colour ${Math.min(...got.things)}`);
    assert.equal(S.least, b.sup ? 4 : 3);
    const own = got.cards.filter(n => n === SPECIES[b.kind].name).length;
    if (b.sup) assert.equal(own, 300, `the super boss: ${own} cards of its kind of 300 kills`);
    else assert.ok(got.cards.length < 200 && got.cards.length > 0, `${key}: ${got.cards.length} cards of 300 kills (as any creature of its tier)`);
    console.log(`    ${key}: things blue ${got.things.filter(t => t === 3).length}, red ${got.things.filter(t => t === 4).length}, gold ${got.things.filter(t => t === 5).length}; cards ${got.cards.length} (its own kind's ${own})`);
  }
  // (felled in the game, its thing lies by its body)
  const sim = withBosses(W, { levels: false, drops: true }), b = bossOf(sim, 'meadows');
  standBy(sim, b, 10);
  play(sim, 0.1);
  sim.monsters.damage(b.m, 1e9, 'hero');
  assert.ok(b.m.dead > 0);
  assert.ok(sim.drops.list.some(d => d.what === 'item' && d.tier >= 3), 'no thing lies by it');
});

test('felled, a boss is back after ten minutes and the super boss after an hour, not before, somewhere on its way, whole; never before her eyes', () => {
  for (const key of ['desert', 'super']) {
    const sim = withBosses(W, { levels: false }), b = bossOf(sim, key), S = F.sorts[b.sup ? 2 : 1], first = b.m;
    assert.equal(S.respawn, b.sup ? 3600 : 600);
    standBy(sim, b, 12);
    play(sim, 0.1);
    sim.monsters.damage(first, 1e12, 'hero');
    play(sim, MON.corpse + 0.5);
    assert.equal(b.m, null, 'its body lies on');
    assert.ok(sim.events.some(e => e.kind === 'fieldBossFell' && e.land === b.land && e.sup === b.sup), 'its fall is not told');
    assert.ok(!sim.monsters.loose.includes(first));
    far(sim);
    wait(sim, S.respawn - MON.corpse - 5);
    assert.equal(b.m, null, `${key} is back before its time`);
    // (she stands where it would be back: it waits)
    const [x, z] = b.way[b.at];
    Object.assign(sim.hero, { x: x + 20, z });
    wait(sim, 30);
    assert.equal(b.m, null, `${key} came back before her eyes`);
    far(sim);
    wait(sim, 2);
    assert.ok(b.m && b.m !== first && b.m.hp === b.m.max && b.m.id > first.id, `${key} is not back`);
    assert.ok(b.way.some(([px, pz]) => Math.hypot(px - b.m.x, pz - b.m.z) < F.walk * 3), 'it is back off its way');
  }
});

test('the same game gives the same bosses: two games of the same steps have them at the same places, step for step', () => {
  const games = [0, 1].map(() => {
    const sim = withBosses(W, { levels: false }), b = bossOf(sim, 'meadows');
    standBy(sim, b, 40);
    play(sim, 20, i => input({ mx: -1, mz: 0, run: i % 200 < 120, attack: i % 9 === 0, aim: -Math.PI / 2 }));
    far(sim);
    wait(sim, 120);
    return sim;
  });
  assert.equal(JSON.stringify(games[0].bosses.list), JSON.stringify(games[1].bosses.list));
  assert.equal(JSON.stringify(games[0].hero), JSON.stringify(games[1].hero));
  assert.ok(games[0].bosses.list.every(b => b.m), 'a boss is missing');
});

test('with the bosses every other system gets the numbers it got without them: the packs, the creatures\' numbers, every stream of luck', () => {
  // (she hunts among the meadows' packs, 400 m and more from every boss)
  const home = W.packs.filter(p => p.city === 'meadows' && p.layer === 'zone').sort((a, b) => a.x - b.x || a.z - b.z).find(p => PLANS.every(q => q.way.every(([x, z]) => Math.hypot(x - p.x, z - p.z) > 400)));
  assert.ok(home, 'no pack far from every boss\'s way');
  const games = [false, true].map(on => {
    const sim = new Sim(W);
    sim.bosses.on = on;
    Object.assign(sim.hero, { x: home.x + 6, z: home.z, y: W.surfaceAt(home.x + 6, home.z) + 0.05, safe: 0 });
    play(sim, 30, i => input({ attack: i % 4 === 0, aim: -Math.PI / 2 }));
    return sim;
  });
  const [off, on] = games;
  assert.equal(on.bosses.list.length, PLANS.length);
  assert.equal(off.bosses.list, null);
  assert.ok(off.monsters.struck > 0, 'nothing was fought');
  assert.equal(JSON.stringify(on.monsters.packs), JSON.stringify(off.monsters.packs), 'the packs');
  assert.equal(on.monsters.nextId, off.monsters.nextId, 'the creatures\' numbers');
  assert.equal(JSON.stringify(on.hero), JSON.stringify(off.hero), 'her');
  assert.equal(JSON.stringify(on.cars), JSON.stringify(off.cars), 'the cars');
  assert.equal(JSON.stringify(on.events.filter(e => !e.kind.startsWith('fieldBoss'))), JSON.stringify(off.events), 'what happened');
  for (const next of [s => s.random(), s => s.monsters.random(), s => s.loot.random(), s => s.loot.deck(), s => s.drops.random(), s => s.raid.random(), s => s.pet.random(), s => s.roadEvents.random()]) assert.equal(next(on), next(off), 'a stream of luck: ' + next);
});

test('online there is none: a game of the arena has no boss, the room\'s herd has none, and nothing of one is in what a player is sent', () => {
  const sim = new Sim(W);
  arena(sim);
  play(sim, 1);
  assert.equal(sim.bosses.on, false);
  assert.equal(sim.bosses.list, null);
  const room = new Room(W), got = [], p = room.join(m => got.push(JSON.stringify(m)));
  for (let i = 0; i < 60; i++) room.step();
  assert.equal(p.sim.bosses.on, false);
  assert.equal(p.sim.bosses.list, null);
  assert.ok(![...room.herd.packs.flatMap(q => q.members), ...room.herd.loose].some(m => m.field || m.id >= F.ids), 'the herd has a boss');
  assert.ok(got.length > 0 && !got.some(s => /field/i.test(s)), 'a boss is on the wire');
});

test('only the island has them: the trainee island, the mine and the other maps of their own have no boss; the map (M) marks those that are there for her', async () => {
  const { loadMap } = await import('../shared/island.js');
  for (const name of ['noob', 'mine', 'neon']) assert.equal(plansOf(await loadMap(name)).length, 0, `${name} has bosses`);
  const { marksOf } = await import('../client/world-map.js'), { cardOf } = await import('../client/map-cards.js');
  const sim = withBosses(W, { lvl: 5 }), low = marksOf(sim).filter(m => m.k === 'field');
  assert.deepEqual(low.map(m => m.name), ['Вожак берега: Синий огонёк', 'Вожак лугов: Волк'], 'the marks of a heroine of level 5');
  setLevel(sim, 100);
  const all = marksOf(sim).filter(m => m.k === 'field');
  assert.equal(all.length, PLANS.length);
  assert.equal(all.at(-1).name, 'Гроза острова: Дракон');
  assert.deepEqual(cardOf(all.at(-1), sim, new Map()), { title: 'Гроза острова: Дракон', lines: ['Супербосс острова', 'ур. 100 · ранг S'] });
  const b = bossOf(sim, 'meadows');
  assert.ok(all.some(m => m.x === b.m.x && m.z === b.m.z), 'a mark is not where its boss is');
  sim.monsters.damage(b.m, 1e9, 'hero');
  assert.equal(marksOf(sim).filter(m => m.k === 'field').length, PLANS.length - 1, 'a fallen boss is still marked');
});

test('a boss is a real fight: a heroine of its level, dressed as its land\'s hunters are, fells it in a quarter of a minute to three minutes and does not fall', () => {
  for (const [key, cls, gear] of /** @type {const} */ ([['meadows', 'blade', { tier: 3, lv: 10 }], ['desert', 'archer', { tier: 3, lv: 30 }], ['tundra', 'blade', { tier: 4, lv: 50 }]])) {
    const p = PLANS.find(q => q.key === key), r = duel(W, key, { lvl: p.lv, cls, gear, most: 400 }), plain = duel(W, key, { lvl: p.lv, cls, gear: null, most: 400 });
    console.log(`    ${key} (${beastOf(p.kind, p.sub).name}, level ${p.lv}, ${r.hp} health, a blow of ${r.dmg.toFixed(0)}) against a ${cls} of level ${p.lv}: dressed ${r.won ? 'felled' : 'not felled'} in ${r.secs.toFixed(0)} s, her least health ${(r.low * 100).toFixed(0)} %; bare ${plain.won ? 'felled in ' + plain.secs.toFixed(0) + ' s' : plain.fell ? 'she fell in ' + plain.secs.toFixed(0) + ' s' : 'not felled in ' + plain.secs.toFixed(0) + ' s'}, her least health ${(plain.low * 100).toFixed(0)} %`);
    assert.ok(r.won && !r.fell, `${key}: she did not fell it`);
    assert.ok(r.secs >= 12 && r.secs <= 180, `${key}: the fight took ${r.secs.toFixed(0)} s`);
    assert.ok(r.low < 0.95, `${key}: it never hurt her`);
    assert.ok(r.sim.drops.list.some(d => d.what === 'item' && d.tier >= 3), `${key}: no thing of blue or better lies by it`);
  }
});

run();
