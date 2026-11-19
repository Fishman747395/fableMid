// The world generator's checks (shared/worldgen, the plan: tools/worldgen/plan-v7.py), run in Node with no browser:
//   node tools/worldgen-test.js ["a part of a test's name"]          (other seeds: SEEDS=4,5,6 node tools/worldgen-test.js)
// It builds the worlds of GEN.seeds (the ones the pictures show) and holds each to what the plan promises: the same
// world from the same seed, no rivers but the big lake and the sea bay, roads within the grade, every place reached,
// the crater behind its half-ring entered only by the pass and seen from nowhere outside. Nothing here uses luck.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRIDGE } from '../shared/config/world.js';
import { SPECIES } from '../shared/config/bestiary.js';
import { DUNGEONS } from '../shared/config/dungeon.js';
import { ISLE } from '../shared/config/island.js';
import { GEN, LAND, LANDS, BIOME, WAYS, RIM, PASS, PEAK, WANDER, PLACE, PLACES, DOORS, POI, PROOF, ROUTE, LAKES, BAY, MID, FOREST, MOUNTS, fromMid, roundMid } from '../shared/config/worldgen.js';
import { generate, printOf, reachOf, heightAt, gloomAt, tractOf, viewAt, LAYERS } from '../shared/worldgen/index.js';
import { buildTerrain } from '../shared/worldgen/terrain.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tests = [], test = (name, fn) => tests.push({ name, fn });
// (other worlds than the pictures' three:  SEEDS=4,5,6 node tools/worldgen-test.js)
const SEEDS = process.env.SEEDS ? process.env.SEEDS.split(',').map(Number) : GEN.seeds;
const began = performance.now(), WORLDS = SEEDS.map(seed => generate(seed)), built = (performance.now() - began) / WORLDS.length;
const each = fn => WORLDS.forEach(W => fn(W, `seed ${W.seed}: `));

// ---- what a cell is
const INSIDE = new Set([LAND.crystal, LAND.ash, LAND.sky, LAND.heart, LAND.peak, LAND.rift]); // the crater: its floor, the rift, МИД's peak
const OUTSIDE = new Set([LAND.hope, LAND.meadows, LAND.bay, LAND.canyons, LAND.moon, LAND.steppe, LAND.swamps]); // where one stands before the pass
const cellOf = (W, x, z) => Math.round((x + W.g.half) / W.g.cell) + Math.round((z + W.g.half) / W.g.cell) * W.g.n;
const landAt = (W, x, z) => W.land[cellOf(W, x, z)];
const xzOfCoarse = (W, c) => [(c % W.gc.n) * W.gc.cell - W.gc.half, Math.floor(c / W.gc.n) * W.gc.cell - W.gc.half];
const landOfCoarse = (W, c) => landAt(W, ...xzOfCoarse(W, c));
/** The rim's crest by the bearing round МИД: the highest point of the land across the ring, every half degree:
 *  [bearing, height]; a bearing where the ring stands in the sea (its ends, and what of it lies past the shore) is left out. */
function crestOf(W) {
  const out = [], half = GEN.size / 2;
  for (let a = 0; a < 360; a += 0.5) {
    let top = 0, wet = false;
    for (let r = RIM.in - WANDER.r / 2; r < RIM.out + WANDER.r / 2; r += W.g.cell) {
      const x = MID[0] + r * Math.cos((a * Math.PI) / 180), z = MID[1] - r * Math.sin((a * Math.PI) / 180);
      if (Math.abs(x) >= half || Math.abs(z) >= half || landAt(W, x, z) === LAND.sea) wet = true;
      else top = Math.max(top, heightAt(W, x, z));
    }
    if (!wet) out.push([a, top]);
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

test('no rivers: the big lake stands at a level of its own, the sea bay is the sea cut in from the east with a beach round it', () => {
  each((W, at) => {
    assert.ok(!W.rivers && !W.stream, `${at}the generator still makes rivers`);
    for (const lk of W.lakes) assert.ok(lk.area >= 12000 && lk.level > 0, `${at}a lake of ${lk.area} m² at ${lk.level} m`);
    const [plan] = LAKES, big = W.lakes.find(l => l.name === plan.name);
    assert.ok(big && big.area > 0.7 * Math.PI * plan.a * plan.b && Math.hypot(big.x - plan.at[0], big.z - plan.at[1]) < 300, `${at}${plan.name}: ${big ? (big.area / 1e6).toFixed(2) + ' km²' : 'none'}`);
    const others = W.lakes.filter(l => l !== big);
    assert.ok(others.every(l => l.area < 0.1 * big.area), `${at}another lake as big as ${(Math.max(...others.map(l => l.area)) / 1e6).toFixed(2)} km²`);
    // the bay: its middle is sea, and that sea is the open sea's (from its middle over sea cells to the square's east edge)
    const n = W.g.n, start = cellOf(W, BAY.at[0], BAY.at[1]), seen = new Uint8Array(n * n), todo = [start];
    assert.equal(W.land[start], LAND.sea, `${at}the bay's middle is ${LANDS[W.land[start]].name}`);
    let open = false, beach = 0, shore = 0;
    seen[start] = 1;
    while (todo.length && !open) {
      const c = todo.pop(), ix = c % n, iz = (c - ix) / n;
      if (ix === n - 1) open = true;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = ix + dx + (iz + dz) * n;
        if (ix + dx < 0 || ix + dx >= n || iz + dz < 0 || iz + dz >= n || seen[j] || W.land[j] !== LAND.sea || Math.hypot((ix + dx) * W.g.cell - W.g.half - BAY.at[0], (iz + dz) * W.g.cell - W.g.half - BAY.at[1]) > 1.2 * BAY.a + 2000) continue;
        seen[j] = 1;
        todo.push(j);
      }
    }
    assert.ok(open, `${at}the bay is shut off from the sea`);
    for (let c = 0; c < n * n; c++) if (W.land[c] === LAND.bay && W.shore[c] > 0 && W.shore[c] < 40 && Math.hypot((c % n) * W.g.cell - W.g.half - BAY.at[0], Math.floor(c / n) * W.g.cell - W.g.half - BAY.at[1]) < BAY.a) (shore++, W.biome[c] === BIOME.beach && beach++);
    assert.ok(shore > 100 && beach / shore > 0.8, `${at}of the bay's shore ${beach} cells of ${shore} are a beach`);
    console.log(`      ${at}${plan.name} ${(big.area / 1e6).toFixed(2)} km² at ${big.level.toFixed(1)} m; ${others.length} small lakes besides; the bay's shore a beach at ${((100 * beach) / shore).toFixed(0)}%`);
  });
});

test('the first zone rolls: the meadows\' squares of 400 m rise and fall, here and there by a crest; the coast of Hope less; the open meadow is mostly a field\'s slope', () => {
  const S = Math.round(400 / GEN.cell), median = a => a.slice().sort((p, q) => p - q)[a.length >> 1];
  each((W, at) => {
    const { n } = W.g, spread = { [LAND.hope]: [], [LAND.meadows]: [], [LAND.bay]: [] };
    for (let bz = 0; bz + S <= n; bz += S)
      for (let bx = 0; bx + S <= n; bx += S) {
        const id = W.land[bx + bz * n];
        let lo = Infinity, hi = -Infinity, whole = !!spread[id];
        for (let z = bz; z < bz + S && whole; z++)
          for (let x = bx; x < bx + S && whole; x++) {
            const c = x + z * n;
            whole = W.land[c] === id && !W.lake[c];
            (lo = Math.min(lo, W.h[c])), (hi = Math.max(hi, W.h[c]));
          }
        if (whole) spread[id].push(hi - lo);
      }
    const meadows = spread[LAND.meadows], rolling = meadows.filter(d => d >= PROOF.roll[0]).length / meadows.length;
    let open = 0, gentle = 0;
    for (let c = 0; c < n * n; c++) if (W.land[c] === LAND.meadows && !W.lake[c] && !W.forest[c]) (open++, W.slope[c] <= PROOF.field[0] && gentle++);
    assert.ok(meadows.length > 100 && rolling >= PROOF.roll[1], `${at}of the meadows' ${meadows.length} squares ${(100 * rolling).toFixed(0)}% rise by ${PROOF.roll[0]} m`);
    assert.ok(Math.max(...meadows) >= PROOF.crest, `${at}the meadows rise by ${Math.max(...meadows).toFixed(0)} m at most`);
    assert.ok(median(spread[LAND.hope]) < median(meadows), `${at}the coast of Hope rolls as much as the meadows`);
    assert.ok(gentle / open >= PROOF.field[1], `${at}of the open meadow ${((100 * gentle) / open).toFixed(0)}% is a field's slope`);
    console.log(`      ${at}a square of 400 m rises by (the median): Hope ${median(spread[LAND.hope]).toFixed(0)} m, the meadows ${median(meadows).toFixed(0)} m (by ${PROOF.roll[0]} m or more: ${(100 * rolling).toFixed(0)}%, at most ${Math.max(...meadows).toFixed(0)} m), the bay ${median(spread[LAND.bay]).toFixed(0)} m; the open meadow no steeper than ${PROOF.field[0]} on ${((100 * gentle) / open).toFixed(0)}%`);
  });
});

test('the view from the start: no forest on the line from Город Надежды towards МИД, as wide as FOREST.view says', () => {
  each((W, at) => {
    let cells = 0;
    for (let c = 0; c < W.land.length; c++) {
      const x = (c % W.g.n) * W.g.cell - W.g.half, z = Math.floor(c / W.g.n) * W.g.cell - W.g.half;
      if (viewAt(x, z) <= 1 - FOREST.view.wander * 1.2) continue; // (its edge wanders: the middle of it is open whatever the noise)
      cells++;
      assert.equal(W.forest[c], 0, `${at}forest in the view at ${x}, ${z}`);
    }
    assert.ok(cells > 1000, `${at}${cells} cells of the view`);
  });
});

test('every road is within its grade (a paved one: BRIDGE.grade), cut no deeper than a road may be, and runs over no sea, lake or rim', () => {
  for (const kind of ['tract', 'side']) assert.equal(WAYS[kind].grade, BRIDGE.grade, `a ${kind} road's grade is not BRIDGE.grade`);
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
          if (way.straight) continue; // (a bridge is over the rift or the bay)
          assert.ok(W.land[c] !== LAND.sea && W.land[c] !== LAND.rift && W.land[c] !== LAND.rim && !W.lake[c], `${at}${way.id} runs through ${LANDS[W.land[c]].name}${W.lake[c] ? ' (a lake)' : ''} at ${x.toFixed(0)}, ${z.toFixed(0)}`);
          const over = part.y[i] - heightAt(W, x, z);
          deepest = Math.max(deepest, -over);
          highest = Math.max(highest, over);
        }
      }
    }
    assert.ok(deepest <= BRIDGE.cut, `${at}a road is cut ${deepest.toFixed(1)} m into the land (the deepest cut of a road: ${BRIDGE.cut} m)`);
    assert.ok(highest <= ROUTE.deck, `${at}a road runs ${highest.toFixed(1)} m over dry land`);
    console.log(`      ${at}${km.toFixed(0)} km of ways; the steepest paved grade ${steepest.toFixed(4)}, the deepest cut ${deepest.toFixed(1)} m, the highest bank ${highest.toFixed(1)} m`);
  });
});

test('every place of the plan is reached by road from Город Надежды; the crater only through the pass; the Tract runs from the start over the pass to МИД', () => {
  each((W, at) => {
    const hope = W.places.find(q => q.key === 'hope'), near = (set, q) => [...set].some(c => Math.hypot(xzOfCoarse(W, c)[0] - q.x, xzOfCoarse(W, c)[1] - q.z) <= PLACE.reach);
    let start = -1, best = Infinity;
    for (const way of W.ways) for (const part of way.parts) for (const c of part.cells) {
      const d = Math.hypot(xzOfCoarse(W, c)[0] - hope.x, xzOfCoarse(W, c)[1] - hope.z);
      if (d < best) (best = d), (start = c);
    }
    assert.ok(best <= PLACE.reach, `${at}no way at Город Надежды`);
    const all = reachOf(W, start);
    assert.equal(W.places.length, PLACES.length + DOORS.length + 1, `${at}${W.places.length} places`);
    for (const q of W.places) {
      assert.ok(near(all, q), `${at}${q.name} (${q.key}) is not reached from Город Надежды`);
      assert.ok(q.moved <= PLACE.snap && W.slope[cellOf(W, q.x, q.z)] <= 2 * PLACE.slope && !W.lake[cellOf(W, q.x, q.z)] && W.land[cellOf(W, q.x, q.z)] !== LAND.sea, `${at}${q.name} does not stand on level dry land by its point of the plan (moved ${q.moved.toFixed(0)} m)`);
    }
    for (const d of DUNGEONS) assert.ok(W.places.some(q => q.kind === 'door' && q.key === d.key && q.name === d.name && q.lv === d.lv), `${at}no door of ${d.name} with its levels`);
    for (const key of ['kiev', 'throne', 'west', 'east']) assert.ok(INSIDE.has(W.places.find(q => q.key === key).land), `${at}${key} is not in the crater`);
    // with the pass shut nothing of the crater is reached
    const noPass = reachOf(W, start, { not: c => landOfCoarse(W, c) === LAND.pass }), inside = set => [...set].filter(c => INSIDE.has(landOfCoarse(W, c))).length;
    assert.ok(inside(all) > 10, `${at}the ways do not go into the crater`); // (cells the ways turn at: the crater's places are reached, above)
    assert.equal(inside(noPass), 0, `${at}the crater is reached without the pass`);
    // the Tract: one way from the start through the lands in its order, over the pass, to МИД's square on the peak
    const T = tractOf(W), mid = T.findIndex(q => fromMid(q[0], q[1]) < PEAK.top), pass = T.findIndex(q => landAt(W, q[0], q[1]) === LAND.pass);
    assert.ok(Math.hypot(T[0][0] - hope.x, T[0][1] - hope.z) <= PLACE.reach && pass > 0 && mid > pass, `${at}the Tract does not go from the start over the pass to МИД`);
    for (let i = 1; i < T.length; i++) assert.ok(Math.hypot(T[i][0] - T[i - 1][0], T[i][1] - T[i - 1][1]) < 3 * ROUTE.step || W.ways.some(w => w.straight && w.parts[0].pts.some(q => Math.hypot(q[0] - T[i][0], q[1] - T[i][1]) < 3 * ROUTE.step)), `${at}the Tract breaks at ${T[i].map(Math.round)}`);
    const order = ['hope', 'meadows', 'bay', 'canyons', 'steppe', 'swamps', 'pass', 'crystal', 'heart'].map(k => T.findIndex(q => LANDS[landAt(W, q[0], q[1])].key === k));
    assert.ok(order.every((v, i) => v >= 0 && (!i || v > order[i - 1])), `${at}the Tract comes into the lands in the order ${order.join(', ')}`);
  });
});

test('the crater is walled: over the land (neither sea nor the rim), the lands outside reach nothing of it but through the pass; the half-ring\'s ends stand in the sea', () => {
  each((W, at) => {
    const n = W.g.n, seen = new Uint8Array(n * n), todo = [];
    for (let c = 0; c < n * n; c++) if (OUTSIDE.has(W.land[c])) (seen[c] = 1), todo.push(c);
    let inside = 0;
    while (todo.length) {
      const c = todo.pop(), ix = c % n, iz = (c - ix) / n;
      if (INSIDE.has(W.land[c])) inside++;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const jx = ix + dx, jz = iz + dz, j = jx + jz * n;
        if (jx < 0 || jz < 0 || jx >= n || jz >= n || seen[j] || W.land[j] === LAND.sea || W.land[j] === LAND.rim || W.land[j] === LAND.pass) continue;
        seen[j] = 1;
        todo.push(j);
      }
    }
    assert.equal(inside, 0, `${at}${inside} cells of the crater are reached from outside past the rim`);
    // the ring stands whole from the north sea in the west round the south to the north sea in the east: the bearings
    // where it stands in the sea are all north of МИД
    const crest = crestOf(W), whole = new Set(crest.map(q => q[0]));
    for (let a = 0; a < 360; a += 0.5) if (!whole.has(a)) assert.ok(a > 0 && a < 180, `${at}the ring stands in the sea at the bearing ${a}`);
    assert.ok(whole.size > 360, `${at}the ring stands whole over ${whole.size / 2} degrees only`);
    console.log(`      ${at}the half-ring stands whole over ${whole.size / 2} degrees round МИД`);
  });
});

test('the rim is higher than anything outside it, the pass its lowest place; МИД\'s peak is lower than the crest', () => {
  each((W, at) => {
    const crest = crestOf(W), wall = crest.filter(q => !inPass(q[0])), low = Math.min(...wall.map(q => q[1])), saddle = Math.min(...crest.filter(q => Math.abs(q[0] - PASS.at) < PASS.half).map(q => q[1]));
    let out = 0;
    for (let i = 0; i < W.h.length; i++) if (OUTSIDE.has(W.land[i]) && W.h[i] > out) out = W.h[i];
    assert.ok(low >= RIM.least, `${at}the crest is ${low.toFixed(0)} m at its lowest`);
    assert.ok(saddle < low && saddle > out + PROOF.eye, `${at}the saddle ${saddle.toFixed(0)} m, the highest land outside ${out.toFixed(0)} m, the crest from ${low.toFixed(0)} m`);
    assert.ok(heightAt(W, ...MID) < low, `${at}МИД's peak ${heightAt(W, ...MID).toFixed(0)} m is over the crest`);
    console.log(`      ${at}the crest ${low.toFixed(0)}..${Math.max(...wall.map(q => q[1])).toFixed(0)} m, the saddle ${saddle.toFixed(0)} m, the highest land outside ${out.toFixed(0)} m, МИД's peak ${heightAt(W, ...MID).toFixed(0)} m`);
  });
});

test('the half-ring is two ranges of summits: a low one by the pass, a high one far from it; nowhere a level top; the pass a gate between two mountains; a notch where the view from the start to МИД crosses it; МИД\'s spire over them all', () => {
  const P = PROOF.mounts, [hx, hz] = PLACES.find(q => q.key === MOUNTS.gaps[0].from).at, view = roundMid(hx, hz), off = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  each((W, at) => {
    const crest = crestOf(W).filter(q => !inPass(q[0])), heights = crest.map(q => q[1]), mean = list => list.reduce((m, q) => m + q[1], 0) / list.length;
    // a summit: the highest of the crest within 3 degrees either way, standing P.rise m over the lowest of it on each
    // side before a higher one (or the ring's end)
    let summits = 0;
    crest.forEach(([a, y], k) => {
      if (crest.some(([b, z]) => off(a, b) <= 3 && z > y)) return;
      const lowest = dir => {
        let low = y;
        for (let j = k + dir; j >= 0 && j < crest.length && crest[j][1] <= y && off(crest[j][0], a) < 60; j += dir) low = Math.min(low, crest[j][1]);
        return low;
      };
      if (y - lowest(1) >= P.rise && y - lowest(-1) >= P.rise) summits++;
    });
    const far = crest.filter(q => off(q[0], PASS.at) >= MOUNTS.far[1]), near = crest.filter(q => off(q[0], PASS.at) >= MOUNTS.pass[1] && off(q[0], PASS.at) <= MOUNTS.far[0] && off(q[0], view) > MOUNTS.gaps[0].half[1]);
    const notch = Math.max(...crest.filter(q => off(q[0], view) <= 1).map(q => q[1])), round = Math.max(...crest.filter(q => off(q[0], view) <= 15).map(q => q[1])), top = Math.max(...heights);
    assert.ok(top >= P.top && summits >= P.summits, `${at}the crest rises to ${top.toFixed(0)} m, ${summits} summits`);
    assert.ok(top <= ISLE.spire.top - P.spire, `${at}the highest summit ${top.toFixed(0)} m, МИД's spire ${ISLE.spire.top} m`);
    assert.ok(mean(far) > mean(near) * P.far && Math.max(...near.map(q => q[1])) < mean(far), `${at}the far range is ${mean(far).toFixed(0)} m high, the one by the pass ${mean(near).toFixed(0)} m (its highest ${Math.max(...near.map(q => q[1])).toFixed(0)} m)`);
    assert.ok(round - notch >= P.notch, `${at}where the view from the start crosses the ring the crest is ${notch.toFixed(0)} m, the highest round it ${round.toFixed(0)} m`);
    // no level top: any stretch of the raised crest P.broken[0] degrees long rises and falls by P.broken[1] m
    let level = Infinity;
    for (const [a] of crest) {
      const part = crest.filter(q => q[0] >= a && q[0] < a + P.broken[0]);
      if (part.length < P.broken[0] * 2 || part.some(q => off(q[0], PASS.at) < MOUNTS.pass[1] || off(q[0], view) < MOUNTS.gaps[0].half[1])) continue;
      level = Math.min(level, Math.max(...part.map(q => q[1])) - Math.min(...part.map(q => q[1])));
    }
    assert.ok(level >= P.broken[1], `${at}a stretch of the crest ${P.broken[0]} degrees long rises and falls by ${level.toFixed(0)} m only`);
    // the gate: on each side of the pass, within MOUNTS.pass degrees of it, a summit
    const gate = [-1, 1].map(side => Math.max(...crest.filter(q => (q[0] - PASS.at) * side > 0 && off(q[0], PASS.at) <= MOUNTS.pass[1]).map(q => q[1])));
    assert.ok(Math.min(...gate) >= P.gate, `${at}the summits by the pass: ${gate.map(v => v.toFixed(0)).join(' and ')} m`);
    console.log(`      ${at}the crest ${Math.min(...heights).toFixed(0)}..${top.toFixed(0)} m, ${summits} summits; ${mean(near).toFixed(0)} m by the pass, ${mean(far).toFixed(0)} m far from it; the gate's summits ${gate.map(v => v.toFixed(0)).join(' and ')} m; a stretch of ${P.broken[0]} degrees rises and falls by ${level.toFixed(0)} m at least; the notch for the view from the start ${notch.toFixed(0)} m under summits of ${round.toFixed(0)} m`);
  });
});

test('the mountains move nothing outside the rim: the cells beside it, the ways, the places, the side places, the wrecks and the packs are as without them; by the pass the wall under its top is as it was', () => {
  const seed = SEEDS[0], W = WORLDS[0], B = Object.assign(buildTerrain(seed), { seed, issues: [] }), { g } = W;
  for (const layer of LAYERS) if (layer.name !== 'mountains') layer.make(B, seed);
  let raised = 0, most = 0, crown = 0;
  for (let i = 0; i < W.h.length; i++) {
    assert.equal(W.land[i], B.land[i], `the land of the cell ${i}`);
    if (W.land[i] === LAND.rim) {
      assert.ok(W.h[i] >= B.h[i], `the rim's cell ${i} sank`);
      if (W.h[i] > B.h[i]) {
        (raised++, (most = Math.max(most, W.h[i] - B.h[i])));
        const off = Math.abs(roundMid((i % g.n) * g.cell - g.half, Math.floor(i / g.n) * g.cell - g.half) - PASS.at);
        if (off < MOUNTS.pass[0]) (crown++, assert.ok(off > MOUNTS.crown[0] && B.h[i] > MOUNTS.crown[2], `the rim's cell ${i}, ${off.toFixed(1)} degrees from the pass, ${B.h[i].toFixed(0)} m high, was raised`));
      }
      continue;
    }
    for (const key of ['h', 'biome', 'forest', 'slope', 'level', 'lake', 'wet']) assert.equal(W[key][i], B[key][i], `the cell ${i} beside the rim: its ${key}`);
  }
  for (const key of ['ways', 'places', 'pois', 'wrecks', 'packs', 'lakes', 'issues']) assert.equal(JSON.stringify(W[key]), JSON.stringify(B[key]), `the ${key}`);
  assert.ok(raised > 10000 && most > 800 && crown > 100, `the mountains raised ${raised} cells, by ${most.toFixed(0)} m at most; ${crown} by the pass`);
  console.log(`      seed ${seed}: ${raised} cells of the rim raised, by ${most.toFixed(0)} m at most (${crown} of them the wall's top by the pass); nothing else moved`);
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
    const tract = W.ways.filter(w => w.kind === 'tract' && !w.straight).flatMap(w => w.parts.flatMap(part => part.pts.map((q, i) => [q[0], q[1], part.y[i]])));
    const summit = tract.reduce((b, q, i) => (landAt(W, q[0], q[1]) === LAND.pass && q[2] > tract[b][2] ? i : b), 0);
    assert.equal(landAt(W, tract[summit][0], tract[summit][1]), LAND.pass, at + 'the Tract does not cross the pass');
    for (let i = 0; i < summit - 30; i += 5) points.push([tract[i][0], tract[i][1]]); // (the last 300 m below the summit are the pass's own top)
    let seen = null, rays = 0;
    for (const [ox, oz] of points) {
      const oy = heightAt(W, ox, oz) + PROOF.eye, d = fromMid(ox, oz), mid = Math.atan2(MID[1] - oz, MID[0] - ox), half = Math.asin(Math.min(1, far / d));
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
      const d = fromMid(sx, sz), mid = Math.atan2(MID[1] - sz, MID[0] - sx);
      for (let a = mid - 0.15; a <= mid + 0.15; a += 0.01)
        for (let t = g.cell, rise = -Infinity; t < d + PEAK.foot; t += g.cell) {
          const x = sx + Math.cos(a) * t, z = sz + Math.sin(a) * t, y = heightAt(W, x, z), tan = (y - sy - 2) / t;
          if (tan >= rise && fromMid(x, z) < PEAK.foot && y > PEAK.h - 60) return true;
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
    for (const q of tractOf(W)) {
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
  const [hx, hz] = PLACES.find(q => q.key === 'hope').at, [mx, mz] = MID;
  assert.ok(gloomAt(hx, hz) < 0.05 && gloomAt(mx, mz) === 1, `${gloomAt(hx, hz)} at Город Надежды, ${gloomAt(mx, mz)} at МИД`);
  for (let r = 0; r < 14000; r += 50) {
    assert.ok(gloomAt(mx + r, mz) >= gloomAt(mx + r + 50, mz) && gloomAt(mx, mz + r) === gloomAt(mx + r, mz) && gloomAt(mx + r, mz) >= 0 && gloomAt(mx + r, mz) <= 1, `at ${r} m`);
    if (r < RIM.in) assert.ok(gloomAt(mx + r, mz) >= 0.7, `${gloomAt(mx + r, mz)} in the crater, ${r} m from МИД`);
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
