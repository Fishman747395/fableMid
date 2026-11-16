// The world generator's checks (stage 1: shared/worldgen, the plan: tools/worldgen/plan-map.py), run in Node with no
// browser:  node tools/worldgen-test.js ["a part of a test's name"]
// The game does not use the generator yet, so this is NOT in `npm run test:fast`: run it by hand after a change of
// shared/worldgen or config/worldgen.js. It builds the worlds of GEN.seeds (the ones the pictures show) and holds each
// to what the plan promises: the same world from the same seed, rivers that only fall, roads within the grade, every
// place reached, the crater entered only by the pass and seen from nowhere outside. Nothing here uses luck.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRIDGE } from '../shared/config/world.js';
import { SPECIES } from '../shared/config/bestiary.js';
import { DUNGEONS } from '../shared/config/dungeon.js';
import { GEN, LAND, LANDS, WAYS, RIM, PASS, PEAK, WANDER, PLACE, PLACES, DOORS, POI, PROOF, ROUTE } from '../shared/config/worldgen.js';
import { generate, printOf, reachOf, heightAt, gloomAt } from '../shared/worldgen/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tests = [], test = (name, fn) => tests.push({ name, fn });
// (other worlds than the pictures' three:  SEEDS=4,5,6 node tools/worldgen-test.js)
const SEEDS = process.env.SEEDS ? process.env.SEEDS.split(',').map(Number) : GEN.seeds;
const began = performance.now(), WORLDS = SEEDS.map(seed => generate(seed)), built = (performance.now() - began) / WORLDS.length;
const each = fn => WORLDS.forEach(W => fn(W, `seed ${W.seed}: `));

// ---- what a cell is
const INSIDE = new Set([LAND.crystal, LAND.ash, LAND.sky, LAND.heart, LAND.peak, LAND.rift]); // the crater: its floor, the rift, МИД's peak
const OUTSIDE = new Set([LAND.hope, LAND.meadows, LAND.bay, LAND.canyons, LAND.moon, LAND.steppe, LAND.swamps, LAND.spur, LAND.cliffs]); // where one stands before the pass
const cellOf = (W, x, z) => Math.round((x + W.g.half) / W.g.cell) + Math.round((z + W.g.half) / W.g.cell) * W.g.n;
const landAt = (W, x, z) => W.land[cellOf(W, x, z)];
const xzOfCoarse = (W, c) => [(c % W.gc.n) * W.gc.cell - W.gc.half, Math.floor(c / W.gc.n) * W.gc.cell - W.gc.half];
const landOfCoarse = (W, c) => landAt(W, ...xzOfCoarse(W, c));
/** The rim's crest by the bearing: the highest point of the land across the ring, every half degree: [bearing, height]. */
function crestOf(W) {
  const out = [];
  for (let a = 0; a < 360; a += 0.5) {
    let top = 0;
    for (let r = RIM.in - WANDER.r; r < RIM.out + WANDER.r; r += W.g.cell) top = Math.max(top, heightAt(W, r * Math.cos((a * Math.PI) / 180), -r * Math.sin((a * Math.PI) / 180)));
    out.push([a, top]);
  }
  return out;
}
const inPass = a => Math.abs(a - PASS.at) <= PASS.half + PASS.shoulder;

test('the same seed gives the same world, another seed another one', () => {
  const seed = SEEDS[0], again = generate(seed);
  assert.equal(printOf(again), printOf(WORLDS[0]), `seed ${seed} built twice gave two worlds`);
  const prints = WORLDS.map(printOf);
  assert.equal(new Set(prints).size, prints.length, `two seeds gave one world: ${prints.join(', ')}`);
  console.log(`      prints: ${prints.join(', ')}`);
});

test('the generator uses only what gives the same bits on every machine: + - * / and the square root, no luck, no clock', () => {
  // Math.sin, exp, pow, hypot... may differ in their last bit between two engines (shared/worldgen/det.js has its own)
  const safe = new Set(['sqrt', 'floor', 'ceil', 'round', 'abs', 'min', 'max', 'imul', 'sign', 'trunc', 'fround', 'SQRT2', 'PI']);
  const dir = path.join(ROOT, 'shared/worldgen'), files = [...fs.readdirSync(dir).map(f => path.join(dir, f)), path.join(ROOT, 'shared/config/worldgen.js'), path.join(ROOT, 'shared/noise.js')];
  assert.ok(files.length > 8, 'the generator\'s files were not found');
  for (const file of files) {
    const code = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''), name = path.relative(ROOT, file);
    for (const m of code.matchAll(/Math\.(\w+)/g)) assert.ok(safe.has(m[1]), `${name} uses Math.${m[1]}`);
    for (const [bad, why] of [[/\*\*/, 'the power sign **'], [/\bDate\b/, 'Date'], [/\bperformance\b/, 'performance'], [/\.toLocale/, 'a locale'], [/\bsetTimeout\b/, 'a timer']]) assert.ok(!bad.test(code), `${name} uses ${why}`);
  }
});

test('the plan could be kept: no issue in any world', () => {
  each((W, at) => assert.equal(W.issues.length, 0, `${at}the generator could not keep: ${W.issues.map(i => `${i.what} (at ${i.at.map(v => Math.round(v))})`).join('; ')}`));
});

test('the twelve lands are all there, each with creatures of its tier; the forests are as thick as the plan says', () => {
  for (let id = 1; id <= 12; id++) {
    if (!LANDS[id].kinds) continue;
    for (const [kind] of LANDS[id].kinds) assert.equal(SPECIES[kind]?.tier, LANDS[id].tier, `${LANDS[id].name}: ${kind} is not a creature of tier ${LANDS[id].tier}`);
  }
  each((W, at) => {
    const cells = new Int32Array(LANDS.length), wood = new Int32Array(LANDS.length), packs = new Int32Array(LANDS.length);
    for (let i = 0; i < W.land.length; i++) (cells[W.land[i]]++, W.forest[i] && wood[W.land[i]]++);
    for (const q of W.packs) (packs[q.land]++, assert.equal(q.tier, LANDS[q.land].tier), assert.ok(LANDS[q.land].kinds.some(k => k[0] === q.kind), `${at}a pack of ${q.kind} in ${LANDS[q.land].name}`));
    for (let id = 1; id <= 12; id++) {
      const L = LANDS[id], km2 = (cells[id] * W.g.cell * W.g.cell) / 1e6;
      assert.ok(km2 > (id === LAND.pass ? 0.3 : 5), `${at}${L.name} is ${km2.toFixed(1)} km²`);
      if (L.forest !== undefined) assert.ok(Math.abs(wood[id] / cells[id] - L.forest) < PROOF.forest, `${at}${L.name}: forest on ${(wood[id] / cells[id]).toFixed(2)} of it, the plan has ${L.forest}`);
      if (L.kinds) assert.ok(packs[id] > 3, `${at}${L.name} has ${packs[id]} packs`);
    }
  });
});

test('every river goes down all its way and ends in the sea, a lake or the rift', () => {
  each((W, at) => {
    const { land, level, to } = W;
    assert.ok(W.rivers.length >= 12, `${at}${W.rivers.length} rivers (the plan has 12)`);
    for (const r of W.rivers) {
      for (let i = 1; i < r.y.length; i++) assert.ok(r.y[i] <= r.y[i - 1], `${at}a river climbs ${(r.y[i] - r.y[i - 1]).toFixed(3)} m at ${r.pts[i]}`);
      assert.ok(['sea', 'lake', 'rift', 'river'].includes(r.to), `${at}a river ends in «${r.to}»`);
      // on from its last point, down the water's own way (through lakes and bigger rivers), to where the water leaves
      let c = cellOf(W, r.pts[0][0], r.pts[0][1]), steps = 0;
      const inCrater = Math.hypot(r.pts[0][0], r.pts[0][1]) < RIM.crest;
      while (to[c] >= 0) {
        assert.ok(level[to[c]] <= level[c], `${at}the water climbs below a river at cell ${c}`);
        assert.ok(++steps < land.length, `${at}the water goes round in a ring`);
        c = to[c];
      }
      assert.equal(land[c], inCrater ? LAND.rift : LAND.sea, `${at}a river of ${inCrater ? 'the crater' : 'the lands outside'} ends in ${LANDS[land[c]].name}`);
    }
    // the plan's twelve: each springs and runs to its end
    const sprung = new Set(W.rivers.filter(r => r.from >= 0).map(r => r.from));
    assert.equal(sprung.size, W.springs.length, `${at}of the plan's ${W.springs.length} rivers ${sprung.size} run`);
    for (const lk of W.lakes) assert.ok(lk.area >= 12000 && lk.level > 0, `${at}a lake of ${lk.area} m² at ${lk.level} m`);
    for (const name of ['озеро Копей', 'Лунное озеро', 'Тихое озеро']) assert.ok(W.lakes.some(l => l.name === name), `${at}no ${name}`);
  });
});

test('every road is within its grade (a paved one: BRIDGE.grade), cut no deeper than a road may be, and runs over no sea, lake or rim', () => {
  for (const kind of ['tract', 'old', 'side', 'tunnel']) assert.equal(WAYS[kind].grade, BRIDGE.grade, `a ${kind} road's grade is not BRIDGE.grade`);
  each((W, at) => {
    let steepest = 0, deepest = 0, highest = 0, km = 0;
    for (const way of W.ways) {
      assert.ok(way.parts.length > 0 || way.id.startsWith('to-'), `${at}${way.id} has no part of its own`);
      for (const part of way.parts) {
        km += part.len / 1000;
        for (let i = 0; i < part.pts.length; i++) {
          const [x, z] = part.pts[i], c = cellOf(W, x, z);
          if (i) {
            const run = Math.hypot(x - part.pts[i - 1][0], z - part.pts[i - 1][1]), grade = Math.abs(part.y[i] - part.y[i - 1]) / run;
            assert.ok(run > 0 && run < 3 * ROUTE.step, `${at}${way.id}: a step of ${run.toFixed(1)} m`);
            assert.ok(grade <= WAYS[way.kind].grade + 1e-9, `${at}${way.id} climbs ${grade.toFixed(4)} at ${x.toFixed(0)}, ${z.toFixed(0)}`);
            if (WAYS[way.kind].paved) steepest = Math.max(steepest, grade);
          }
          if (way.straight) continue; // (a tunnel is under the rim, the bridge over the rift)
          assert.ok(W.land[c] !== LAND.sea && W.land[c] !== LAND.rift && W.land[c] !== LAND.rim && !W.lake[c], `${at}${way.id} runs through ${LANDS[W.land[c]].name}${W.lake[c] ? ' (a lake)' : ''} at ${x.toFixed(0)}, ${z.toFixed(0)}`);
          const over = part.y[i] - heightAt(W, x, z);
          deepest = Math.max(deepest, -over);
          if (!W.stream[c]) highest = Math.max(highest, over);
          if (W.stream[c] && !WAYS[way.kind].ford) assert.ok(part.deck[i] === 1 && part.y[i] >= W.level[c] + ROUTE.over - 1e-6, `${at}${way.id} is not on a bridge over the river at ${x.toFixed(0)}, ${z.toFixed(0)}`);
        }
      }
    }
    assert.ok(deepest <= BRIDGE.cut, `${at}a road is cut ${deepest.toFixed(1)} m into the land (the deepest cut of a road: ${BRIDGE.cut} m)`);
    assert.ok(highest <= ROUTE.deck, `${at}a road runs ${highest.toFixed(1)} m over dry land`);
    console.log(`      ${at}${km.toFixed(0)} km of ways; the steepest paved grade ${steepest.toFixed(4)}, the deepest cut ${deepest.toFixed(1)} m, the highest bank ${highest.toFixed(1)} m`);
  });
});

test('every place of the plan is reached by road from Город Надежды; the crater only through the pass', () => {
  each((W, at) => {
    const hope = W.places.find(q => q.key === 'hope'), near = (set, q) => [...set].some(c => Math.hypot(xzOfCoarse(W, c)[0] - q.x, xzOfCoarse(W, c)[1] - q.z) <= PLACE.reach);
    let start = -1, best = Infinity;
    for (const way of W.ways) for (const part of way.parts) for (const c of part.cells) {
      const d = Math.hypot(xzOfCoarse(W, c)[0] - hope.x, xzOfCoarse(W, c)[1] - hope.z);
      if (d < best) (best = d), (start = c);
    }
    assert.ok(best <= PLACE.reach, `${at}no way at Город Надежды`);
    const all = reachOf(W, start);
    assert.equal(W.places.length, PLACES.length + DOORS.length + 2, `${at}${W.places.length} places`);
    for (const q of W.places) {
      assert.ok(near(all, q), `${at}${q.name} (${q.key}) is not reached from Город Надежды`);
      assert.ok(q.moved <= PLACE.snap && W.slope[cellOf(W, q.x, q.z)] <= 2 * PLACE.slope && !W.stream[cellOf(W, q.x, q.z)] && !W.lake[cellOf(W, q.x, q.z)] && W.land[cellOf(W, q.x, q.z)] !== LAND.sea, `${at}${q.name} does not stand on level dry land by its point of the plan (moved ${q.moved.toFixed(0)} m)`);
    }
    for (const d of DUNGEONS) assert.ok(W.places.some(q => q.kind === 'door' && q.key === d.key && q.name === d.name && q.lv === d.lv), `${at}no door of ${d.name} with its levels`);
    for (const key of ['msk', 'kiev', 'throne']) assert.ok(INSIDE.has(W.places.find(q => q.key === key).land), `${at}the door of ${key} is not in the crater`);
    // with the pass shut nothing of the crater is reached; and the fallen-in tunnels are the only other ways in
    const noPass = reachOf(W, start, { not: c => landOfCoarse(W, c) === LAND.pass }), inside = set => [...set].filter(c => INSIDE.has(landOfCoarse(W, c))).length;
    assert.ok(inside(all) > 100, `${at}the ways do not go into the crater`);
    assert.equal(inside(noPass), 0, `${at}the crater is reached without the pass`);
    assert.ok(inside(reachOf(W, start, { shut: true, not: c => landOfCoarse(W, c) === LAND.pass })) > 100, `${at}the tunnels, opened, do not lead into the crater`);
    assert.equal(W.ways.filter(w => w.straight === 'tunnel' && w.shut).length, 4, `${at}the shut tunnels: three of the roads and the railway's`);
  });
});

test('the rim is higher than anything outside it, the pass its lowest place; МИД\'s peak is lower than the crest', () => {
  each((W, at) => {
    const crest = crestOf(W), wall = crest.filter(q => !inPass(q[0])), low = Math.min(...wall.map(q => q[1])), saddle = Math.min(...crest.filter(q => Math.abs(q[0] - PASS.at) < PASS.half).map(q => q[1]));
    let out = 0;
    for (let i = 0; i < W.h.length; i++) if (OUTSIDE.has(W.land[i]) && W.h[i] > out) out = W.h[i];
    assert.ok(low >= RIM.least, `${at}the crest is ${low.toFixed(0)} m at its lowest`);
    assert.ok(saddle < low && saddle > out + PROOF.eye, `${at}the saddle ${saddle.toFixed(0)} m, the highest land outside ${out.toFixed(0)} m, the crest from ${low.toFixed(0)} m`);
    assert.ok(heightAt(W, 0, 0) < low, `${at}МИД's peak ${heightAt(W, 0, 0).toFixed(0)} m is over the crest`);
    console.log(`      ${at}the crest ${low.toFixed(0)}..${Math.max(...wall.map(q => q[1])).toFixed(0)} m, the saddle ${saddle.toFixed(0)} m, the highest land outside ${out.toFixed(0)} m, МИД's peak ${heightAt(W, 0, 0).toFixed(0)} m`);
  });
});

test('from no point outside the rim is anything of the crater seen (rays over the heights); on the Tract it opens at the pass', () => {
  each((W, at) => {
    const { g, h, land } = W, n = g.n, far = RIM.in + WANDER.r; // (the crater lies within this of МИД)
    let top = 0;
    for (let i = 0; i < h.length; i++) if (INSIDE.has(land[i]) && h[i] > top) top = h[i];
    // who looks: every twelfth cell of the lands, spurs and cliffs outside; the highest cells of each; the Tract's own
    // points up to its highest in the pass (the rim's own wall is not a place to stand)
    const eyes = [], tops = new Map();
    for (let iz = 0; iz < n; iz++)
      for (let ix = 0; ix < n; ix++) {
        const i = ix + iz * n, l = land[i];
        if (!OUTSIDE.has(l)) continue;
        if (ix % 12 === 0 && iz % 12 === 0) eyes.push(i);
        const best = tops.get(l) || tops.set(l, []).get(l);
        if (best.length < 40 || h[i] > h[best[best.length - 1]]) (best.push(i), best.sort((a, b) => h[b] - h[a]), best.length > 40 && best.pop());
      }
    for (const best of tops.values()) eyes.push(...best);
    const points = eyes.map(i => [(i % n) * g.cell - g.half, Math.floor(i / n) * g.cell - g.half]);
    const tract = W.ways.find(w => w.id === 'tract').parts.flatMap(part => part.pts.map((q, i) => [q[0], q[1], part.y[i]]));
    const summit = tract.reduce((b, q, i) => (landAt(W, q[0], q[1]) === LAND.pass && q[2] > tract[b][2] ? i : b), 0);
    assert.equal(landAt(W, tract[summit][0], tract[summit][1]), LAND.pass, at + 'the Tract does not cross the pass');
    for (let i = 0; i < summit - 30; i += 5) points.push([tract[i][0], tract[i][1]]); // (the last 300 m below the summit are the pass's own top)
    let seen = null, rays = 0;
    for (const [ox, oz] of points) {
      const oy = heightAt(W, ox, oz) + PROOF.eye, d = Math.hypot(ox, oz), mid = Math.atan2(-oz, -ox), half = Math.asin(Math.min(1, far / d));
      for (let a = mid - half; a <= mid + half && !seen; a += 0.007) {
        const ux = Math.cos(a), uz = Math.sin(a);
        // (the land nearer than the rim is left out: it could only hide more)
        let rise = -Infinity, t = Math.max(g.cell, d - RIM.out - WANDER.r - 300);
        rays++;
        for (; t < d + far; t += g.cell) {
          const x = ox + ux * t, z = oz + uz * t, y = heightAt(W, x, z), tan = (y - oy) / t;
          if (tan >= rise - 1e-9 && INSIDE.has(landAt(W, x, z))) seen = { from: [ox, oz, oy], what: [x, z, y], land: LANDS[landAt(W, x, z)].name };
          if (tan > rise) rise = tan;
          if (rise > 0 && oy + rise * t > top) break; // (nothing of the crater is as high as the line of sight is from here on)
        }
      }
      if (seen) break;
    }
    assert.equal(seen, null, seen && `${at}from ${seen.from.map(v => v.toFixed(0))} (${LANDS[landAt(W, seen.from[0], seen.from[1])].name}) one sees ${seen.land} at ${seen.what.map(v => v.toFixed(0))}`);
    // and the view opens at the pass: within half a kilometre of road past the Tract's summit МИД's mountain is seen
    // (its upper part, where the city stands)
    const sees = ([sx, sz, sy]) => {
      const d = Math.hypot(sx, sz), mid = Math.atan2(-sz, -sx);
      for (let a = mid - 0.15; a <= mid + 0.15; a += 0.01)
        for (let t = g.cell, rise = -Infinity; t < d + PEAK.foot; t += g.cell) {
          const x = sx + Math.cos(a) * t, z = sz + Math.sin(a) * t, y = heightAt(W, x, z), tan = (y - sy - 2) / t;
          if (tan >= rise && Math.hypot(x, z) < PEAK.foot && y > PEAK.h - 60) return true;
          rise = Math.max(rise, tan);
        }
      return false;
    };
    const opens = tract.slice(summit, summit + 50).findIndex(sees);
    assert.ok(opens >= 0, at + 'МИД\'s mountain does not come into sight within 500 m of road past the Tract\'s summit in the pass');
    console.log(`      ${at}${points.length} points outside, ${rays} rays: nothing of the crater seen; МИД comes into sight ${opens * ROUTE.step} m of road past the pass's summit (${tract[summit][2].toFixed(0)} m)`);
  });
});

test(`on the Tract ${PROOF.tract * 100}% of the way lies within ${POI.near} m of a place worth stopping for`, () => {
  each((W, at) => {
    const things = [...W.places, ...W.pois];
    let near = 0, all = 0, quiet = 0, longest = 0;
    for (const part of W.ways.find(w => w.id === 'tract').parts)
      for (const q of part.pts) {
        const by = things.some(t => Math.hypot(t.x - q[0], t.z - q[1]) < POI.near);
        all++;
        near += by ? 1 : 0;
        quiet = by ? 0 : quiet + ROUTE.step;
        longest = Math.max(longest, quiet);
      }
    assert.ok(near / all >= PROOF.tract, `${at}${((100 * near) / all).toFixed(0)}% of the Tract`);
    console.log(`      ${at}${((100 * near) / all).toFixed(0)}% of the Tract's ${((all * ROUTE.step) / 1000).toFixed(1)} km (the plan: 95%), the longest quiet stretch ${(longest / 1000).toFixed(1)} km; ${W.pois.length} side places, ${W.wrecks.length} wrecks, ${W.packs.length} packs`);
  });
});

test('gloomAt: day at Город Надежды, dusk in the crater, night at МИД, never brighter nearer to МИД', () => {
  const [hx, hz] = PLACES.find(q => q.key === 'hope').at;
  assert.ok(gloomAt(hx, hz) < 0.05 && gloomAt(0, 0) === 1, `${gloomAt(hx, hz)} at Город Надежды, ${gloomAt(0, 0)} at МИД`);
  for (let r = 0; r < 14000; r += 50) {
    assert.ok(gloomAt(r, 0) >= gloomAt(r + 50, 0) && gloomAt(0, r) === gloomAt(r, 0) && gloomAt(r, 0) >= 0 && gloomAt(r, 0) <= 1, `at ${r} m`);
    if (r < RIM.in) assert.ok(gloomAt(r, 0) >= 0.7, `${gloomAt(r, 0)} in the crater, ${r} m from МИД`);
  }
});

test('a world is built in seconds', () => {
  assert.ok(built < 10000, `${built.toFixed(0)} ms a world`);
  console.log(`      ${(built / 1000).toFixed(2)} s a world on this machine (the first of them with the engine cold)`);
});

let failed = 0;
const only = process.argv[2];
for (const { name, fn } of tests) {
  if (only && !name.includes(only)) continue;
  try {
    fn();
    console.log('  ok  ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n')[0]);
  }
}
console.log(failed ? `\n${failed} of ${tests.length} failed` : `\nall ${only ? 'chosen' : tests.length} passed`);
process.exit(failed ? 1 : 0);
