// The first zone's dress (ROADMAP B5): the kits of Берег Надежды, Южные луга and the bay.  node tools/zone-test.js
// The Sim's side of it (shared/island-kits.js, island-kit-plans.js, island-kit-places.js, island-flora.js): the same
// kits from the same island; nothing of a kit on a road, in water, on a place's middle (the elder's), in a pack's
// home or by the start; every solid thing a wall the Sim knows (a car stops at a farmhouse, she walks round a
// fence and stands on a pier, a pack goes through what is small and is not wedged); every place of the zone has
// its houses and its dress; the files the page draws them from agree with the numbers the Sim lays them by.
// How it LOOKS is for the pictures: tools/headless/zone-shots.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { W, FIELD, test, run, input, play, until, flat, alone, stand, beast } from './lib/isle.js';
import { driveKit, speed } from './lib/drive.js';
import { buildIsland } from '../shared/island.js';
import { KITS, HOUSES, FLORA } from '../shared/config/kits.js';
import { ISLE } from '../shared/config/island.js';
import { FOREST, LANDS, MID } from '../shared/config/worldgen.js';
import { WILDS } from '../shared/config/bestiary.js';
import { HERO } from '../shared/config/core.js';
import { wallsOf } from '../shared/island-kits.js';
import { houseAt } from '../shared/island-places.js';
import { floraOf, FLORA_KINDS, FLORA_ALIAS } from '../shared/island-flora.js';
import { codeShapes, sizeOf } from '../client/zone-shapes.js';
import { floorAt, isFree } from '../shared/map.js';
import { SETTLEMENTS, QUEST_PLACES, QUEST_KINDS, FACES, QUEST } from '../shared/config/settlements.js';
import { Sim } from '../shared/sim.js';

const { quiet, seat, carInWall } = driveKit(W, FIELD);
const G = W.island, g = G.g, T = KITS.things, K = W.kits, SETS = K.sets, LIST = K.list;
const landAt = (x, z) => LANDS[G.land[Math.max(0, Math.min(g.n - 1, Math.round((x + g.half) / g.cell))) + Math.max(0, Math.min(g.n - 1, Math.round((z + g.half) / g.cell))) * g.n]].key;
const zone = (x, z) => KITS.lands.includes(landAt(x, z));
const of = set => LIST.filter(p => SETS[p.set] === set);
const kinds = list => list.reduce((n, p) => ((n[p.kind] = (n[p.kind] || 0) + 1), n), {});
// m from a point to a box [x0, z0, x1, z1]
const toBox = (w, x, z) => Math.hypot(Math.max(w[0] - x, 0, x - w[2]), Math.max(w[1] - z, 0, z - w[3]));
const at = p => `${p.kind} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} (${SETS[p.set].kind})`;
// a print of what a map's kits are (FNV-1a over their JSON): the page, its server and the owner's computer must say the same
const print = w => {
  let h = 0x811c9dc5;
  const s = JSON.stringify([w.kits.sets, w.kits.list, w.kits.trees, w.kits.animals, w.dress.list, w.settlements, w.questPlaces]);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
};
const ZONE_SITES = W.sites.filter(s => zone(s.x, s.z) && !s.town); // (a lot the town of Hope has taken wears the town's dress: tools/hope-test.js)

test('the same island gives the same kits, ground and plants; they are plain data, and playing the game changes none of it', () => {
  const again = buildIsland(), mine = print(W);
  assert.equal(print(again), mine, 'another build of the island has other kits');
  const F = floraOf(W), F2 = floraOf(again), s = ZONE_SITES[0];
  let plants = 0;
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++) {
      const a = F.cell(Math.floor(s.x / FLORA.cell) + i, Math.floor(s.z / FLORA.cell) + j), b = F2.cell(Math.floor(s.x / FLORA.cell) + i, Math.floor(s.z / FLORA.cell) + j);
      assert.ok(a.n === b.n && a.kind.every((k, n) => k === b.kind[n]) && a.at.every((v, n) => v === b.at[n]), 'another build of the island has other plants');
      plants += a.n;
    }
  assert.ok(plants > 2000, `${plants} plants round ${s.name}`);
  const sim = alone();
  stand(sim, s.x + 3, s.z + 3);
  play(sim, 2, input({ mx: 1, run: true }));
  assert.equal(print(W), mine, 'playing wrote to the kits');
  console.log(`      the kits' print: ${mine} (${SETS.length} kits, ${LIST.length} things, ${W.dress.list.length} patches of ground, ${K.trees.length} trees)`);
});

test('the zone has its kits: farms, camps, dens, ruins, windmills seen from the Tract, a tower, piers, something by every road', () => {
  const n = SETS.reduce((m, s) => ((m[s.kind] = (m[s.kind] || 0) + 1), m), {});
  for (const [kind, least] of [['place', W.sites.filter(q => !q.town).length], ['farm', 4], ['orc-camp', 5], ['wolf-den', 6], ['ruin', 6], ['wisp-stones', 5], ['windmill', 2], ['watch', 1], ['pier', 2], ['wayside', 10], ['homestead', 5], ['fields', 6], ['shrine', 3], ['well', 3], ['cart', 4]])
    assert.ok((n[kind] || 0) >= least, `${n[kind] || 0} kits of ${kind}, ${least} wanted`);
  // a kit lies in the lands that are dressed (a place's own dress: wherever the place is; a pier's middle: over the sea)
  // (but the gate: the wall of Южная застава across its road, in the ridge's south pass; and a quest's place in the desert's south)
  for (const s of SETS) assert.ok(s.dress || s.kind === 'pier' || s.kind === 'gate' || (s.kind === 'quest' && LANDS[s.land].key === 'desert') || KITS.lands.includes(LANDS[s.land].key), `a ${s.kind} in ${LANDS[s.land].key}`);
  // the packs of the zone: each kind with a plan has its kit at its home (the generator's: the first zone's own roam between the camps, island-packs.js zonePacks)
  const packs = W.packs.map((p, i) => [p, i]).filter(([p]) => !p.layer && zone(p.x, p.z) && ['orc', 'wolf', 'skeleton', 'wispBlue', 'wispRed'].includes(p.kind));
  const dressed = packs.filter(([, i]) => SETS.some(s => s.at === 'pack' + i)).length;
  assert.ok(dressed >= packs.length * 0.85, `${dressed} of ${packs.length} packs of the zone have their kit`);
  // windmills by the Tract, a pier by the start and by Рыбачий
  const tract = W.roads.find(r => r.id === 'tract'), byTract = s => tract.pts.some(p => Math.hypot(p[0] - s.x, p[1] - s.z) < 420);
  const marks = SETS.filter(s => (s.kind === 'windmill' || s.kind === 'watch') && byTract(s)).length;
  // (the task wants two or three: the Tract's land is flat, and only this many heights by it were found: PROGRESS.md)
  assert.ok(marks >= 3, `${marks} windmills and towers are seen from the Tract`);
  for (const key of ['hope', 'fishers']) assert.ok(SETS.some(s => s.kind === 'pier' && s.at === key), `no pier by ${key}`);
  // along the roads of the zone: a kit or a place within sight nearly everywhere
  let pts = 0, near = 0, gap = 0, worst = 0;
  for (const rd of W.roads) {
    if (rd.rail) continue;
    for (let i = 0; i < rd.pts.length; i++) {
      const [x, z] = rd.pts[i];
      if (!zone(x, z) || rd.deck[i]) continue;
      pts++;
      const by = SETS.some(s => Math.hypot(s.x - x, s.z - z) < 330);
      if (by) (near++, (gap = 0));
      else worst = Math.max(worst, (gap += i ? rd.len[i] - rd.len[i - 1] : 0));
    }
  }
  assert.ok(near / pts > 0.9 && worst < 900, `a kit within 330 m of ${((near / pts) * 100).toFixed(0)}% of the zone's roads, the longest bare stretch ${worst.toFixed(0)} m`);
  console.log(`      ${Object.entries(n).map(([k, c]) => `${k} ${c}`).join(', ')}`);
  console.log(`      ${marks} windmills and towers within 420 m of the Tract; ${dressed} of ${packs.length} packs' homes dressed; a kit within 330 m of ${((near / pts) * 100).toFixed(0)}% of the roads' points, the longest bare stretch ${worst.toFixed(0)} m`);
});

test('walking any road of the zone she has something worth a look in sight every so far: no bare stretch of 300 m; the zone is dressed thick (kits, trees, paths a km²)', () => {
  // (worth a look: any kit but the open land's trees and the trails; a place. In sight: within 60 m of the road, past
  // the kit's own reach: a patchwork of fields by the road is seen all along it)
  const NEAR = 60, OPEN = new Set(['copse', 'lone', 'hedge', 'trail']), worth = SETS.filter(q => !q.dress && !OPEN.has(q.kind) && zone(q.x, q.z));
  const seen = [...worth.map(q => ({ x: q.x, z: q.z, r: Math.min(q.r, 40) })), ...W.sites.map(q => ({ x: q.x, z: q.z, r: q.r }))];
  let total = 0, bare = 0, worst = 0, where = '';
  const runs = [];
  for (const rd of W.roads) {
    if (rd.rail) continue;
    let run = 0, from = 0;
    for (let i = 0; i < rd.pts.length; i++) {
      const [x, z] = rd.pts[i], step = i ? rd.len[i] - rd.len[i - 1] : 0, [tx, tz] = rd.tan[i];
      // (a bridge's deck, a causeway with water either side: no kit stands there, the water is the view)
      const wet = (s, d) => W.seaAt(x - tz * s * d, z + tx * s * d) || W.waterAt(x - tz * s * d, z + tx * s * d) > W.groundAt(x - tz * s * d, z + tx * s * d);
      if (rd.deck[i] || (wet(1, 25) && wet(-1, 25))) {
        if (run) runs.push(run);
        (run = 0), (from = rd.len[i]);
        continue;
      }
      if (!zone(x, z) || seen.some(f => Math.hypot(f.x - x, f.z - z) < NEAR + f.r)) {
        if (run) runs.push(run);
        (run = 0), (from = rd.len[i]);
        if (zone(x, z)) total += step;
        continue;
      }
      (total += step), (run += step), (bare += step);
      if (run > worst) (worst = run), (where = `${rd.id} at ${from.toFixed(0)} m`);
    }
    if (run) runs.push(run);
  }
  // the zone's land, km², and what stands on it
  let cells = 0;
  for (let c = 0; c < g.n * g.n; c++) if (KITS.lands.includes(LANDS[G.land[c]].key) && !W.seaAt((c % g.n) * g.cell - g.half, Math.floor(c / g.n) * g.cell - g.half)) cells++;
  const km2 = (cells * g.cell * g.cell) / 1e6, trees = K.trees.filter(t => zone(t.x, t.z)).length, things = LIST.filter(p => zone(p.x, p.z)).length;
  const paths = W.dress.list.filter(p => p.t === 'path' && zone(p.pts[0][0], p.pts[0][1])).reduce((m, p) => m + p.pts.reduce((l, q, i) => l + (i ? Math.hypot(q[0] - p.pts[i - 1][0], q[1] - p.pts[i - 1][1]) : 0), 0), 0) / 1000;
  assert.ok(worst < 300, `a bare stretch of ${worst.toFixed(0)} m: ${where}`);
  assert.ok(bare / total < 0.1, `${((bare / total) * 100).toFixed(0)}% of the zone's roads has nothing worth a look within ${NEAR} m`);
  assert.ok(worth.length / km2 > 3 && trees / km2 > 80 && paths > 30, `${(worth.length / km2).toFixed(1)} kits worth a look and ${(trees / km2).toFixed(0)} trees a km², ${paths.toFixed(0)} km of paths`);
  console.log(`      ${(total / 1000).toFixed(1)} km of the zone's roads: ${(100 - (bare / total) * 100).toFixed(0)}% with something worth a look within ${NEAR} m; the longest bare stretch ${worst.toFixed(0)} m (${where}), ${runs.filter(r => r > 150).length} over 150 m`);
  console.log(`      on ${km2.toFixed(0)} km² of land: ${(worth.length / km2).toFixed(1)} kits worth a look, ${(SETS.filter(q => !q.dress && zone(q.x, q.z)).length / km2).toFixed(1)} kits, ${(things / km2).toFixed(0)} things, ${(trees / km2).toFixed(0)} trees a km²; ${paths.toFixed(0)} km of paths`);
});

test('nothing of a kit stands on a road, in water, on a place\'s middle, in a pack\'s home or by the start; a kit\'s house keeps off a place\'s lot', () => {
  const packs = new Map();
  for (const p of W.packs) {
    if (p.layer === 'glen' || p.layer === 'nook') continue; // (a glen's group stands on its bed between its banks' rocks, a nook's by its things: tools/glens-test.js)
    const key = Math.floor(p.x / 64) * 4096 + Math.floor(p.z / 64);
    (packs.get(key) || packs.set(key, []).get(key)).push(p);
  }
  let walls = 0, small = 0, bare = 0;
  for (const p of LIST) {
    const D = T[p.kind], set = SETS[p.set];
    assert.ok(D, `a thing of no kind: ${p.kind}`);
    assert.ok(Number.isFinite(p.x + p.z + p.yaw + p.s + p.k) && p.s > 0.3 && p.s < 3 && p.k >= 0 && p.k < 1, `${at(p)}: its numbers`);
    const ws = wallsOf(p), pts = ws.length ? ws.flatMap(w => [[w[0], w[1]], [w[2], w[1]], [w[0], w[3]], [w[2], w[3]], [(w[0] + w[2]) / 2, (w[1] + w[3]) / 2]]) : [[p.x, p.z]];
    if (!ws.length) bare++;
    else if (D.small) small++;
    else walls++;
    // a road: a house a house's distance from it, any other thing off the carriageway
    for (const [x, z] of pts) assert.ok(W.roadClear(x, z, D.house ? ISLE.sites.other - 0.01 : 0.6), `${at(p)}: on a road`);
    // water: dry land under it (a pier stands in the sea: below)
    if (p.kind !== 'pier') assert.ok(!W.seaAt(p.x, p.z) && W.waterAt(p.x, p.z) < W.groundAt(p.x, p.z), `${at(p)}: in water`);
    // a place: its middle is the elder's, and hers to rise in; a kit's house keeps off a place's lot
    for (const s of W.sites) {
      const d = ws.length ? Math.min(...ws.map(w => toBox(w, s.x, s.z))) : Math.hypot(p.x - s.x, p.z - s.z);
      assert.ok(d >= (ws.length ? KITS.clear.mid - 1e-6 : 1.2), `${at(p)}: ${d.toFixed(1)} m from the middle of ${s.name}`);
      if (D.house && !set.dress) assert.ok(Math.hypot(p.x - s.x, p.z - s.z) > s.r + 3, `${at(p)}: a kit's house on the lot of ${s.name}`);
    }
    // a pack's home: no wall that stops a creature within its spread and stroll
    if (ws.length && !D.small)
      for (let i = Math.floor((p.x - 30) / 64); i <= Math.floor((p.x + 30) / 64); i++)
        for (let j = Math.floor((p.z - 30) / 64); j <= Math.floor((p.z + 30) / 64); j++)
          for (const q of packs.get(i * 4096 + j) || []) {
            const d = Math.min(...ws.map(w => toBox(w, q.x, q.z)));
            assert.ok(d >= WILDS.clear, `${at(p)}: its wall ${d.toFixed(1)} m from a pack's home (${q.kind})`);
          }
    // the start: where she, her car and the dummies stand
    if (ws.length) assert.ok(Math.min(...ws.map(w => toBox(w, W.start.x, W.start.z))) > 12, `${at(p)}: by the start`);
    // inside the world, under the cliffs' belt
    assert.ok(Math.abs(p.x) < W.edge - 60 && Math.abs(p.z) < W.edge - 60 && W.groundAt(p.x, p.z) < ISLE.cliff.from, `${at(p)}: off the land`);
  }
  // the trees the kits planted: dry, off the roads, in no wall, out of every square
  for (const t of K.trees) {
    assert.ok(!W.seaAt(t.x, t.z) && W.waterAt(t.x, t.z) < W.groundAt(t.x, t.z) && W.roadClear(t.x, t.z, 3), `a kit's tree in water or on a road at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`);
    assert.ok(!W.solids.near(t.x - 1.5, t.z - 1.5, t.x + 1.5, t.z + 1.5, b => !b.small && b.maxX > t.x - 1.5 && b.minX < t.x + 1.5 && b.maxZ > t.z - 1.5 && b.minZ < t.z + 1.5), `a kit's tree at a wall at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`);
    for (const s of W.sites) assert.ok(Math.hypot(t.x - s.x, t.z - s.z) > KITS.sites[s.kind].ring, `a kit's tree on the square of ${s.name}`);
  }
  console.log(`      ${walls} things with a wall, ${small} small ones (no wall to a creature), ${bare} with none; ${K.trees.length} trees planted`);
});

test('every solid thing of a kit is a wall the Sim knows: a wall for her and a car, and for a creature unless it is small; what has no wall stops nobody', () => {
  let n = 0;
  for (const p of LIST) {
    const D = T[p.kind];
    for (const w of wallsOf(p)) {
      const x = (w[0] + w[2]) / 2, z = (w[1] + w[3]) / 2;
      if (p.kind === 'pier') continue; // (a deck to walk on: its own test)
      assert.ok(W.col.blocked(x, z), `${at(p)}: no wall`);
      // (a small thing by a house's wall: only where nothing else stands)
      if (D.small && !W.solids.near(w[0], w[1], w[2], w[3], b => !b.small && b.maxX > w[0] && b.minX < w[2] && b.maxZ > w[1] && b.minZ < w[3])) assert.ok(!W.col.blocked(x, z, true), `${at(p)}: a small thing is a wall to a creature`);
      if (!D.small) assert.ok(W.col.blocked(x, z, true), `${at(p)}: a wall a creature walks through`);
      n++;
    }
    if (!D.w && !D.house) assert.ok(!W.solids.near(p.x - 0.05, p.z - 0.05, p.x + 0.05, p.z + 0.05, b => b.minX === p.x - 0.05), `${at(p)}: a wall where none is said`);
  }
  // a thing turned by quarters has its long side along an axis of the map; its wall is no bigger than its model
  const info = JSON.parse(fs.readFileSync(new URL('../assets/tex/zone-kit.json', import.meta.url), 'utf8')).models, layers = JSON.parse(fs.readFileSync(new URL('../assets/tex/zone-kit.json', import.meta.url), 'utf8')).layers;
  const CODE = codeShapes(name => (layers.includes(name) ? layers.indexOf(name) : assert.fail(`a code shape wears ${name}: no layer of the kit`)));
  for (const [kind, D] of Object.entries(T)) {
    const M = info[D.model || kind] || (D.own === 'prop' ? { size: [99, 99, 99] } : D.code ? { size: sizeOf(CODE.get(kind).near) } : null);
    assert.ok(M, `no model of ${kind} in assets/tex/zone-kit.json`);
    // (a post's wall is its post, whatever hangs on it; a big thing's wall is the most of it)
    if (D.w) assert.ok(D.w[0] * 2 <= M.size[0] + 0.25 && D.w[1] * 2 <= Math.max(M.size[0], M.size[1]) + 0.25, `${kind}: its wall ${D.w[0] * 2} by ${D.w[1] * 2} m, its model ${M.size[0]} by ${M.size[1]} m`);
    // (a thing turned any way: its foot within its shape)
    if (D.foot) for (const f of D.foot) assert.ok(Math.max(-f[0], f[2]) <= M.size[0] / 2 + 0.25 && Math.max(-f[1], f[3]) <= M.size[1] / 2 + 0.25, `${kind}: its foot ${f}, its shape ${M.size[0]} by ${M.size[1]} m`);
    if (D.top) assert.ok(D.top <= M.size[2] + 0.2, `${kind}: its wall's top ${D.top} m, its model ${M.size[2]} m high`);
  }
  for (const kind of FLORA_KINDS) assert.ok(info[FLORA_ALIAS[kind] || kind], `no model of the plant ${kind}`);
  console.log(`      ${n} walls of the kits are in the Sim's walls`);
});

test('the buildings\' numbers are the files\': shared/config/kits.js HOUSES and assets/models/house/houses.json (its doors look the other way)', () => {
  const file = JSON.parse(fs.readFileSync(new URL('../assets/models/house/houses.json', import.meta.url), 'utf8')).houses;
  for (const [kind, H] of Object.entries(HOUSES)) {
    const F = file[kind];
    assert.ok(F, `no ${kind} in houses.json`);
    const turned = F.walls.map(w => [-w[2] + 0, -w[3] + 0, -w[0] + 0, -w[1] + 0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), mine = H.walls.map(w => [...w]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    assert.deepEqual(mine, turned, `${kind}: its walls`);
    assert.ok(F.walls.every(w => w[4] === H.top) && Math.abs(F.size[2] - H.high) < 0.1 && H.door[0] === -F.door.x && H.door[1] === -F.door.z, `${kind}: its height or its door`);
    assert.ok(T[kind] && T[kind].house, `${kind} is no thing of the kits`);
    if (H.chimney) assert.ok(H.chimney[1] > H.top && H.chimney[1] <= H.high + 0.5, `${kind}: its chimney's top`);
  }
});

test('every place of the zone has its houses, its square, what stands by its doors, its well or its market, its trees', () => {
  for (const s of ZONE_SITES) {
    const set = SETS.find(q => q.dress && q.at === s.key);
    assert.ok(set, `${s.name}: no dress`);
    const mine = of(set), n = kinds(mine), want = ISLE.sites.kinds[s.kind].houses;
    assert.ok(s.houses.length >= want - 2 && s.houses.length <= want, `${s.name}: ${s.houses.length} houses of ${want}`);
    for (const b of s.houses) {
      const p = mine.find(q => q.kind === b.kind && q.x === b.x && q.z === b.z);
      assert.ok(p && p.q === b.q && p.s === b.s && p.yaw === b.yaw, `${s.name}: a house is not a thing of its kit`);
      assert.deepEqual(wallsOf(p), houseAt(b.kind, b.x, b.z, b.q, b.s).walls);
    }
    assert.ok(s.houses.filter(b => b.hall).length === 1, `${s.name}: no hall`);
    const ground = W.dress.at(s.x, s.z), props = mine.filter(p => !T[p.kind].house).length, lot = K.trees.filter(t => Math.hypot(t.x - s.x, t.z - s.z) < s.r).length;
    assert.ok(ground === (s.kind === 'hub' || s.kind === 'town' ? 'cobble' : 'earth'), `${s.name}: its square is ${ground}`);
    assert.ok(props >= s.houses.length * 2, `${s.name}: ${props} things by ${s.houses.length} houses`);
    assert.ok(n.well || n.stall || n['stall-cart'], `${s.name}: no well and no stall`);
    if (['start', 'hub', 'town'].includes(s.kind)) assert.ok((n.stall || 0) + (n['stall-cart'] || 0) >= 1, `${s.name}: no market`); // (a village, a camp, a settlement of the zone: none)
    assert.ok(lot >= 3, `${s.name}: ${lot} trees among its houses`);
    assert.ok(mine.some(p => p.lit), `${s.name}: no hearth smokes`);
    assert.ok(W.dress.list.filter(p => p.kind === 'bloom' && p.t === 'rect' && Math.hypot((p.x0 + p.x1) / 2 - s.x, (p.z0 + p.z1) / 2 - s.z) < s.r).length >= s.houses.length, `${s.name}: few flower beds`);
    console.log(`      ${s.name} (${s.kind}): ${s.houses.length} houses, ${props} things (${Object.entries(n).filter(([k]) => !T[k].house).map(([k, c]) => `${k} ${c}`).join(', ')}), ${lot} trees on its lot`);
  }
  // where she rises by the elder's town is free (on its square: hope-town.js)
  const hope = W.sites.find(s => s.key === 'hope').rise;
  for (let a = 0; a < 6.28; a += 0.4) for (const r of [0, 1.5, 3, 4.5]) assert.ok(!W.col.blocked(hope.x + Math.sin(a) * r, hope.z + Math.cos(a) * r), 'a wall where she rises in Город Надежды');
});

test('the ground the kits wear: a farm has its fields and its path; no field on a road, in water or under a wall; a camp\'s fire burns', () => {
  const fields = W.dress.list.filter(p => p.t === 'rect' && ['wheat', 'crop', 'tilled', 'rape', 'flax', 'hay'].includes(p.kind));
  for (const p of fields) {
    for (let i = 0; i <= 4; i++)
      for (let j = 0; j <= 4; j++) {
        const x = p.x0 + ((p.x1 - p.x0) * i) / 4, z = p.z0 + ((p.z1 - p.z0) * j) / 4;
        assert.ok(W.roadClear(x, z, 0.5) && !W.seaAt(x, z) && W.waterAt(x, z) < W.groundAt(x, z), `a field of ${p.kind} on a road or in water at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      }
    assert.ok(!W.solids.near(p.x0, p.z0, p.x1, p.z1, b => !b.small && b.maxX > p.x0 + 0.5 && b.minX < p.x1 - 0.5 && b.maxZ > p.z0 + 0.5 && b.minZ < p.z1 - 0.5), `a wall in a field of ${p.kind} at ${p.x0.toFixed(0)}, ${p.z0.toFixed(0)}`);
    assert.ok(p.rows === 'x' || p.rows === 'z', 'a field with no rows');
  }
  let most = 0;
  for (const s of SETS.filter(q => q.kind === 'farm')) {
    const mine = fields.filter(p => Math.hypot((p.x0 + p.x1) / 2 - s.x, (p.z0 + p.z1) / 2 - s.z) < 75).length;
    most = Math.max(most, mine);
    assert.ok(mine >= 2, `a farm with ${mine} fields at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`);
    assert.ok(W.dress.list.some(p => p.t === 'path' && Math.hypot(p.pts[0][0] - s.x, p.pts[0][1] - s.z) < 30), 'a farm with no path');
    const n = kinds(of(s));
    assert.ok(n.farmhouse === 1 && (n.fence || 0) >= 4 && (n.haystack || 0) >= 1, `a farm of ${JSON.stringify(n)}`);
  }
  for (const s of SETS.filter(q => q.kind === 'orc-camp')) {
    const mine = of(s), fire = mine.filter(p => p.kind === 'campfire' && p.lit);
    assert.ok(fire.length === 1 && mine.filter(p => p.kind.startsWith('tent')).length >= 3 && W.dress.at(fire[0].x, fire[0].z) === 'ash', 'a camp with no fire, or fewer than three tents');
    assert.ok(mine.filter(p => p.kind === 'log').length >= 2 && mine.filter(p => p.kind === 'totem').length >= 1, `a camp with no logs to sit on or no banner pole: ${JSON.stringify(kinds(mine))}`);
  }
  for (const p of LIST) if (p.lit) assert.ok(p.kind === 'campfire' || (HOUSES[p.kind] && HOUSES[p.kind].chimney), `${at(p)}: it smokes with no hearth`);
  console.log(`      ${fields.length} fields (a farm has up to ${most}), ${W.dress.list.filter(p => p.t === 'path').length} paths, ${LIST.filter(p => p.lit).length} hearths and fires`);
});

test('a car at speed stops at a farmhouse: it loses its speed and stays outside the wall', () => {
  let tried = 0;
  for (const p of LIST) {
    if (p.kind !== 'farmhouse' || SETS[p.set].dress) continue;
    const [w] = wallsOf(p);
    // a side of it with a clear, level run of 30 m straight at its wall
    for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const fx = ux > 0 ? w[2] : ux < 0 ? w[0] : (w[0] + w[2]) / 2, fz = uz > 0 ? w[3] : uz < 0 ? w[1] : (w[1] + w[3]) / 2;
      let clear = true;
      // (looked at closely: a post or a trunk on its way would turn the car aside before the house)
      for (let d = 0.6; d <= 36 && clear; d += 0.3) for (let e = -2.4; e <= 2.4 && clear; e += 0.3) clear = !W.col.blocked(fx + ux * d - uz * e, fz + uz * d + ux * e) && (e !== 0 || (W.slopeAt(fx + ux * d, fz + uz * d).s < 0.1 && W.waterAt(fx + ux * d, fz + uz * d) < W.groundAt(fx + ux * d, fz + uz * d)));
      if (!clear) continue;
      const sim = quiet(), c = seat(sim, fx + ux * 30, fz + uz * 30, Math.atan2(-ux, -uz));
      let fast = 0;
      play(sim, 4.5, () => (assert.ok(!carInWall(c), 'the car is in the farmhouse'), (fast = Math.max(fast, speed(c))), input({ throttle: 1 })));
      const out = toBox(w, c.x, c.z);
      assert.ok(fast > 14 && out > 0.5 && out < 12 && speed(c) < 12, `it came at ${fast.toFixed(1)} m/s and stands ${out.toFixed(1)} m from the wall at ${speed(c).toFixed(1)} m/s`);
      console.log(`      at ${fast.toFixed(1)} m/s into a farmhouse at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}: it stands ${out.toFixed(1)} m off the wall, ${speed(c).toFixed(1)} m/s`);
      tried++;
      break;
    }
    if (tried >= 2) break;
  }
  assert.ok(tried >= 1, 'no farmhouse with a clear run at its wall');
});

// the fences of the kits as runs: panels in a line, 2.06 m apart: {along: 'x' | 'z', line, from, to}
function fenceRuns() {
  const by = new Map();
  for (const p of LIST) {
    if (p.kind !== 'fence' && p.kind !== 'fence-ext') continue;
    const along = p.q & 1 ? 'z' : 'x', line = along === 'x' ? p.z : p.x, key = `${p.set}:${along}:${line.toFixed(2)}`;
    (by.get(key) || by.set(key, []).get(key)).push(along === 'x' ? p.x : p.z);
  }
  const runs = [];
  for (const [key, at] of by) {
    const [, along, line] = key.split(':');
    at.sort((a, b) => a - b);
    let from = at[0];
    for (let i = 1; i <= at.length; i++)
      if (i === at.length || at[i] - at[i - 1] > 2.2) {
        if (at[i - 1] - from > 5.5) runs.push({ along, line: Number(line), from: from - 1.03, to: at[i - 1] + 1.03 });
        from = at[i];
      }
  }
  return runs;
}
const RUNS = fenceRuns();
// a run of fence with open level ground on both sides of its middle and round one of its ends
const openRun = () => RUNS.find(r => {
  const P = (u, v) => (r.along === 'x' ? [u, r.line + v] : [r.line + v, u]), mid = (r.from + r.to) / 2;
  for (const v of [-3.2, -2.4, -1.6, -0.9, 0.9, 1.6, 2.4, 3.2]) for (let u = mid - 1; u <= r.to + 2.6; u += 0.6) if (W.col.blocked(...P(u, v)) || W.slopeAt(...P(u, v)).s > 0.2) return false;
  for (const v of [-0.6, 0, 0.6]) for (const u of [r.to + 0.9, r.to + 1.6, r.to + 2.4]) if (W.col.blocked(...P(u, v))) return false;
  return W.col.blocked(...P(mid, 0)) && !W.col.blocked(...P(mid, 0), true);
});

test('she is stopped by a fence and walks round its end; a wolf goes through it (it is small) and is on her at once', () => {
  assert.ok(RUNS.length > 20, `${RUNS.length} runs of fence`);
  const r = openRun();
  assert.ok(r, 'no run of fence with open ground round it');
  const P = (u, v) => (r.along === 'x' ? [u, r.line + v] : [r.line + v, u]), mid = (r.from + r.to) / 2;
  const across = v => input(r.along === 'x' ? { mz: v } : { mx: v }), down = v => input(r.along === 'x' ? { mx: v } : { mz: v });
  const sim = alone(), h = stand(sim, ...P(mid, -2.6)), off = () => (r.along === 'x' ? h.z : h.x) - r.line, far = () => (r.along === 'x' ? h.x : h.z);
  play(sim, 3, across(1));
  assert.ok(off() < -HERO.r + 0.02 && off() > -HERO.r - 0.5, `at the fence she stands ${off().toFixed(2)} m from its line`);
  assert.ok(until(sim, 8, () => far() > r.to + 1.3, down(1)), 'she did not walk along the fence to its end');
  play(sim, 3, across(1));
  assert.ok(off() > 1.5, `round the fence's end she stands ${off().toFixed(2)} m past its line`);
  // a wolf on the other side of the fence comes straight through it
  const s2 = alone(), h2 = stand(s2, ...P(mid, -3.1)), wolf = beast(s2, 'wolf', ...P(mid, 3.2), { raid: true }), side = () => (r.along === 'x' ? wolf.z : wolf.x) - r.line;
  h2.hp = h2.max = 1e7;
  assert.ok(until(s2, 6, () => side() < -0.4 && flat(wolf, h2) < 3.2), `the wolf stands ${side().toFixed(1)} m from the fence's line, ${flat(wolf, h2).toFixed(1)} m from her`);
  console.log(`      a fence of ${(r.to - r.from).toFixed(0)} m at ${P(mid, 0).map(v => v.toFixed(0))}: she stopped ${HERO.r.toFixed(2)} m before it and walked round; the wolf came through it`);
});

test('a pack among a village\'s doors is not wedged: wolves set between the barrels and the walls all reach her on the square', () => {
  // (the village of the zone with the most houses: Город Надежды is a town now)
  const s = ZONE_SITES.reduce((a, q) => (q.houses.length > a.houses.length ? q : a)), sim = alone(), h = stand(sim, s.x + s.nx * 2.5, s.z + s.nz * 2.5);
  h.hp = h.max = 1e7;
  const wolves = [];
  for (const b of s.houses) {
    const d = b.door, x = d.x + d.nx * 0.9 - d.nz * 1.9, z = d.z + d.nz * 0.9 + d.nx * 1.9;
    if (wolves.length < 7 && !W.col.blocked(x, z, true)) wolves.push(beast(sim, 'wolf', x, z, { raid: true }));
  }
  assert.ok(wolves.length >= 5, `${wolves.length} wolves by the doors`);
  const before = wolves.map(m => flat(m, h));
  assert.ok(until(sim, 14, () => wolves.every(m => m.dead || flat(m, h) < 3.2)), `after 14 s the wolves stand ${wolves.map(m => flat(m, h).toFixed(1))} m from her (they began ${before.map(v => v.toFixed(0))} m off)`);
  for (const m of wolves) assert.ok(!W.col.blocked(m.x, m.z, true), 'a wolf in a wall');
  console.log(`      ${wolves.length} wolves from the doors of ${s.name} (${before.map(v => v.toFixed(0)).join(', ')} m off) were all on her`);
});

test('a pier is a deck over the sea: its landward end on the beach, she walks its length at its height', () => {
  const piers = LIST.filter(p => p.kind === 'pier');
  assert.ok(piers.length >= 2);
  for (const p of piers) {
    const [w] = wallsOf(p), deck = W.sea + KITS.pier.over, fx = [0, 1, 0, -1][p.q], fz = [1, 0, -1, 0][p.q], half = T.pier.w[1] * p.s;
    const land = [p.x - fx * (half - 0.3), p.z - fz * (half - 0.3)], end = [p.x + fx * (half - 0.4), p.z + fz * (half - 0.4)];
    assert.ok(W.groundAt(...land) > W.sea && Math.abs(W.groundAt(...land) - deck) < 0.5, `a pier's landward end is ${(W.groundAt(...land) - deck).toFixed(2)} m off its deck`);
    assert.ok(W.heightAt(...end) < W.sea - 0.1 && W.sea - W.heightAt(...end) < ISLE.wade, `a pier's end stands in ${(W.sea - W.heightAt(...end)).toFixed(2)} m of water`);
    for (const t of [-0.8, -0.3, 0.2, 0.7]) assert.ok(Math.abs(floorAt(W, p.x + fx * half * t, p.z + fz * half * t, deck + 0.3) - deck) < 0.02, 'a pier\'s deck is no floor');
    assert.ok(toBox(w, ...land) === 0 && toBox(w, ...end) === 0);
    const sim = alone(), h = stand(sim, ...land);
    let low = Infinity;
    assert.ok(until(sim, 12, () => ((low = Math.min(low, h.y)), Math.hypot(h.x - end[0], h.z - end[1]) < 1), input({ mx: fx, mz: fz, run: true })), `she did not walk the pier (she stands ${Math.hypot(h.x - end[0], h.z - end[1]).toFixed(1)} m from its end)`);
    assert.ok(low > deck - 0.35, `on the pier she was ${(deck - low).toFixed(2)} m under its deck`);
  }
  console.log(`      ${piers.length} piers, each ${(T.pier.w[1] * 2).toFixed(0)} m long, ${KITS.pier.over} m over the sea`);
});

test('the Southern Gates: the Tract runs through the arch (its piers on the shoulders, walls; the carriageway free), she walks through it; towers either side, a wall round the town', () => {
  const gates = SETS.filter(q => q.kind === 'gate');
  assert.equal(gates.length, KITS.gate.at.length, `${gates.length} gates`);
  for (const set of gates) {
    const s = W.sites.find(q => q.key === set.at), mine = of(set), arch = mine.find(p => p.kind === 'gate-arch'), rd = W.roads.find(r => r.id === s.road);
    const tx = Math.sin(arch.yaw), tz = Math.cos(arch.yaw), by = W.roadNear(arch.x, arch.z, 5);
    assert.ok(by && by.road === rd && by.d < 0.5 && Math.abs(tx * by.tx + tz * by.tz) > 0.98, `${s.name}: the arch does not stand across its road`);
    // across the road at the arch: the carriageway free, the piers walls to her, a car and a creature
    for (let e = -rd.w / 2; e <= rd.w / 2; e += 0.5) assert.ok(!W.col.blocked(arch.x - tz * e, arch.z + tx * e), `${s.name}: a wall on the road under the arch, ${e} m off its middle`);
    for (const e of [-8.6, 8.6]) assert.ok(W.col.blocked(arch.x - tz * e, arch.z + tx * e, true), `${s.name}: no pier ${e} m off the road's middle`);
    // she runs along the road through it
    const sim = alone(), h = stand(sim, arch.x - tx * 18, arch.z - tz * 18), far = () => (h.x - arch.x) * tx + (h.z - arch.z) * tz;
    assert.ok(until(sim, 10, () => far() > 12, input({ mx: tx, mz: tz, run: true })), `${s.name}: she did not get through the gate (${far().toFixed(1)} m past it)`);
    const towers = mine.filter(p => p.kind === 'gate-tower').length, wall = mine.filter(p => p.kind === 'town-wall').length * KITS.gate.piece;
    assert.ok(towers >= 4 && wall >= 150, `${s.name}: ${towers} towers, ${wall} m of wall`);
    // nothing of the place's lot under the wall
    for (const p of mine) if (p.kind === 'town-wall') assert.ok(Math.hypot(p.x - s.x, p.z - s.z) > s.r, `${s.name}: its wall on its lot`);
    console.log(`      ${s.name}: an arch across ${rd.id}, ${towers} towers, ${wall} m of wall in ${wallsOf(arch).length + mine.reduce((m, p) => m + (p.kind === 'gate-arch' ? 0 : wallsOf(p).length), 0)} strips`);
  }
});

test('from the start she sees МИД\'s spire over the half-ring: no tree and no hill on the line to its upper half', () => {
  const s = W.start, [mx, mz] = MID, d = Math.hypot(mx - s.x, mz - s.z), ux = (mx - s.x) / d, uz = (mz - s.z) / d, eye = W.groundAt(s.x, s.z) + 1.7, top = ISLE.spire.top * 0.75;
  let low = -Infinity, trees = 0;
  for (let t = 8; t < FOREST.view.len - 100; t += 4) { // (as far as the view is kept open: config/worldgen.js FOREST.view)
    const x = s.x + ux * t, z = s.z + uz * t, line = eye + ((top - eye) * t) / d;
    low = Math.max(low, W.groundAt(x, z) - line);
    for (const tr of W.trees.cell(Math.floor(x / 64), Math.floor(z / 64)).trees) if (Math.hypot(tr.x - x, tr.z - z) < 6 && W.groundAt(tr.x, tr.z) + tr.h > line) trees++;
  }
  assert.ok(low < 0 && trees === 0, `the line from the start to the spire's upper half: ${low.toFixed(1)} m under the land's highest, ${trees} trees on it`);
  console.log(`      from the start (${(d / 1000).toFixed(1)} km off) the line to the spire at ${top} m passes ${(-low).toFixed(0)} m over the land at least, past no tree`);
});

test('fences along the roads by the farms with a gate where the lane comes out; a pen with a shelter at every farm; pastures; the beasts stand in no wall, on dry land', () => {
  const panels = LIST.filter(p => p.kind === 'road-fence'), gates = LIST.filter(p => p.kind === 'farm-gate'), off = ISLE.roads.shoulder + KITS.fence.out;
  assert.ok(panels.length > 300 && gates.length > 10, `${panels.length} panels of fence by the roads, ${gates.length} gates`);
  for (const p of [...panels, ...gates]) {
    const by = W.roadNear(p.x, p.z, 40);
    assert.ok(by && Math.abs(by.edge - off) < 1.5, `${at(p)}: ${by ? (by.edge - off).toFixed(1) : '-'} m off its line along the road`);
  }
  // a gate stands where a kit's path comes out on the road
  for (const g of gates) assert.ok(W.dress.list.some(q => q.t === 'path' && Math.hypot(q.pts[q.pts.length - 1][0] - g.x, q.pts[q.pts.length - 1][1] - g.z) < 14), `${at(g)}: no path through it`);
  const farms = SETS.filter(q => q.kind === 'farm'), fenced = farms.filter(f => of(f).some(p => p.kind === 'road-fence')).length;
  for (const f of farms) assert.ok(of(f).some(p => p.kind === 'shelter'), `a farm at ${f.x.toFixed(0)}, ${f.z.toFixed(0)} with no pen`);
  assert.ok(fenced >= farms.length / 3, `${fenced} of ${farms.length} farms are fenced along a road`);
  const pastures = SETS.filter(q => q.kind === 'pasture');
  assert.ok(pastures.length >= 1, `${pastures.length} pastures`);
  // the beasts: in the zone, on dry land, in no wall, a kind of KITS.animals
  const A = K.animals, n = {};
  for (const a of A) {
    assert.ok(KITS.animals.kinds[a.kind] && zone(a.x, a.z) && !W.seaAt(a.x, a.z) && W.waterAt(a.x, a.z) < W.groundAt(a.x, a.z) && !W.col.blocked(a.x, a.z), `a ${a.kind} at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`);
    assert.ok(Number.isFinite(a.yaw + a.k + a.r) && a.k >= 0 && a.k < 1 && a.r > 0, `a ${a.kind}: its numbers`);
    n[a.kind] = (n[a.kind] || 0) + 1;
  }
  assert.ok(A.length > 40 && Object.keys(n).length >= 4, `${A.length} beasts: ${JSON.stringify(n)}`);
  console.log(`      ${panels.length} panels of fence along the roads, ${gates.length} gates; ${fenced} of ${farms.length} farms fenced, every one with its pen; ${pastures.length} pastures; ${A.length} beasts (${Object.entries(n).map(([k, c]) => `${k} ${c}`).join(', ')})`);
});

test('what grows: never on a road, in water or in a wall; a field\'s crop on its field; thick by a road and a kit, thinner on the open meadow, never bare; none out of the zone', () => {
  const F = floraOf(W), C = FLORA.cell;
  const cells = (x, z, r) => {
    const out = [];
    for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++) out.push(F.cell(i, j));
    return out;
  };
  let all = 0;
  const farm = SETS.find(s => s.kind === 'farm'), hope = W.sites.find(s => s.key === 'hope');
  for (const [x, z, r] of [[hope.x, hope.z, 70], [farm.x, farm.z, 80]])
    for (const c of cells(x, z, r))
      for (let i = 0; i < c.n; i++) {
        const px = c.at[i * 4], pz = c.at[i * 4 + 1], kind = FLORA_KINDS[c.kind[i]], laid = W.dress.at(px, pz);
        all++;
        assert.ok(W.roadClear(px, pz, 0.5), `a ${kind} on a road`);
        assert.ok(!W.seaAt(px, pz) && W.waterAt(px, pz) < W.groundAt(px, pz), `a ${kind} in water`);
        assert.ok(!W.solids.near(px, pz, px, pz, b => (!b.small || b.kit) && b.minX <= px && b.maxX >= px && b.minZ <= pz && b.maxZ >= pz), `a ${kind} in a wall at ${px.toFixed(1)}, ${pz.toFixed(1)}`);
        if (kind === 'wheat') assert.equal(laid, 'wheat');
        if (kind === 'crop' || kind === 'cabbage') assert.equal(laid, 'crop');
        if (laid === 'tilled' || laid === 'ash') assert.fail(`a ${kind} on ${laid}`);
        assert.ok(c.at[i * 4 + 2] > 0.2 && c.at[i * 4 + 2] < 4 && c.own[i] >= 0 && c.own[i] < 1 && (i === 0 || c.own[i] <= c.own[i - 1]), 'a plant\'s numbers, or their order');
      }
  // by the roads and out on the open meadow, in each land of the zone: the mean of up to eight places of each (the
  // meadow grows in drifts, thicker here and thinner there: one place is luck). By a road: its edge's band, from a
  // metre off its carriageway to the edge's reach (FLORA.near), `LONG` m along it; on the meadow: a strip of the same
  // size (a square of the flora's own would lie partly on the road, where nothing grows, and say less than it grows).
  // Every road of the zone: the Tract is 1.8 km now, a few hundred metres of it in each land; the town of Hope at its
  // end is no meadow
  const said = [], MANY = 8, H = W.hopeTown, B = FLORA.near - 1, LONG = 16;
  const strip = (x, z, tx, tz, d0, d1) => {
    let n = 0;
    for (const c of cells(x, z, Math.max(LONG, d1) + 2))
      for (let i = 0; i < c.n; i++) {
        const dx = c.at[i * 4] - x, dz = c.at[i * 4 + 1] - z, along = dx * tx + dz * tz, across = -dx * tz + dz * tx;
        if (Math.abs(along) < LONG / 2 && across >= d0 && across < d1) n++;
      }
    return n;
  };
  for (const land of KITS.lands) {
    const road = [], open = [];
    for (const rd of W.roads)
      for (let i = 20; i < rd.pts.length && !(road.length >= MANY && open.length >= MANY); i += 7) {
        const [x, z] = rd.pts[i], [tx, tz] = rd.tan[i];
        if (landAt(x, z) !== land || rd.deck[i] || W.biomeW(x, z).forest > 0.05 || (H && Math.hypot(x - H.x, z - H.z) < H.r + 40)) continue;
        for (const side of [1, -1])
          for (const far of [80, 120, 160, 200]) {
            const ox = x - tz * side * far, oz = z + tx * side * far;
            const clear = (px, pz) => landAt(px, pz) === land && W.biomeW(px, pz).forest < 0.02 && W.dress.by(px, pz, 40) >= 40 && !W.roadNear(px, pz, 60) && W.waterAt(px, pz) < W.groundAt(px, pz) - 3 && !W.solids.near(px - 20, pz - 20, px + 20, pz + 20, () => true);
            if (open.length < MANY && clear(ox, oz)) open.push([ox, oz, tx, tz]);
          }
        if (road.length < MANY && W.dress.by(x, z, 40) >= 40) road.push([x, z, tx, tz, rd.w]);
      }
    if (!road.length || !open.length) continue; // (a land of the zone no road crosses in the open)
    const count = ([x, z]) => F.cell(Math.floor(x / C), Math.floor(z / C)).n, mean = l => l.reduce((m, v) => m + v, 0) / l.length;
    const square = mean(open.map(count)), least = Math.min(...open.map(count));
    const byRoad = mean(road.map(([x, z, tx, tz, w]) => strip(x, z, tx, tz, w / 2 + 1, w / 2 + 1 + B))), onMeadow = mean(open.map(([x, z, tx, tz]) => strip(x, z, tx, tz, -B / 2, B / 2)));
    assert.ok(square >= 25 && least >= 10, `${land}: ${square.toFixed(0)} plants a square of open meadow, ${least} in its barest`);
    assert.ok(byRoad > onMeadow * 0.8, `${land}: ${byRoad.toFixed(0)} plants by a road, ${onMeadow.toFixed(0)} on the open meadow (places: ${road.length}, ${open.length})`);
    said.push(`${land}: ${byRoad.toFixed(0)} by a road, ${onMeadow.toFixed(0)} on the open meadow in ${LONG} × ${B} m (${road.length}, ${open.length} places)`);
  }
  assert.ok(said.length >= 1, 'no land of the zone where a road runs by open meadow');
  // a land that is not dressed has none
  const other = W.sites.find(s => !zone(s.x, s.z));
  assert.equal(cells(other.x, other.z, 40).reduce((n, c) => n + c.n, 0), 0, 'plants out of the zone');
  console.log(`      ${all} plants looked at; ${said.join('; ')}`);
});

// ------------------------------------------------------------------ the settlements and the quest places (agent SETTLE)
test('the zone\'s settlements: each its face, on its road, safe, apart; the taken one held by its orcs; the quest places by their wants; the data the quests name', () => {
  const ST = W.settlements, QP = W.questPlaces;
  assert.ok(ST.length >= 8 && ST.length <= 12 && new Set(ST.map(q => q.key)).size === ST.length && new Set(ST.map(q => q.face)).size === ST.length, `${ST.length} settlements`);
  // what a face must show (its dress: island-kit-places.js + settle-dress.js)
  const SHOWS = { inn: ['table', 'trough'], woodcut: ['log-pile', 'sawpit'], abbey: ['chapel', 'low-wall'], mine: ['mine-mouth', 'spoil'], outpost: ['palisade', 'weapons'], herb: ['pond', 'beehive'], ferry: ['rowboat', 'net-rack'], shepherds: ['shelter', 'hay-bale'], smithy: ['anvil', 'weapons'] };
  const spotOk = (sp, what) => {
    assert.ok(sp && Number.isFinite(sp.x + sp.z + sp.y) && Math.abs(sp.y - W.groundAt(sp.x, sp.z)) < 0.01 && isFree(W, sp.x, sp.z, 0.5, sp.y + 0.5) && !W.seaAt(sp.x, sp.z) && W.waterAt(sp.x, sp.z) < sp.y, `${what}: a spot in a wall or in water`);
  };
  for (const q of ST) {
    const S = SETTLEMENTS.find(c => c.key === q.key);
    assert.ok(S && q.name === S.name && q.face === S.face && FACES[q.face] && /[А-Яа-я]/.test(q.name) && ['hope', 'meadows', 'desert', 'woods'].includes(q.land) && q.lv >= 1 && q.lv <= 30, `${q.key}: not as its plan says`);
    for (const sp of q.spots) spotOk(sp, `${q.name} ${sp.name}`);
    const has = name => q.spots.some(sp => sp.name === name);
    if (q.taken) {
      const p = W.packs[q.pack];
      assert.ok(q.site === null && p && p.layer === 'taken' && p.kind === 'orc' && Math.hypot(p.x - q.x, p.z - q.z) < 1 && W.zoneAt(p.x, p.z) !== 'village' && QP.some(c => c.key === q.key && c.kind === 'taken' && c.spots[0].name === 'item'), `${q.name}: no orcs live in it, or it is a safe place, or no quest names it`);
      const mine = of(SETS.find(s => s.kind === 'taken')), n = kinds(mine);
      assert.ok(n['house-burnt'] >= 3 && n['tent-a'] >= 2 && n.totem >= 1 && mine.some(p => p.kind === 'campfire' && p.lit) && has('chief'), `${q.name}: ${JSON.stringify(n)}`);
      const sim = new Sim(W), g = sim.monsters.packs[q.pack];
      assert.ok(g && g.kind === 'orc' && g.members.length === p.size, `${q.name}: its pack is not in the game`);
      continue;
    }
    const s = W.sites.find(c => c.key === q.site);
    assert.ok(s && s.face === q.face && q.spots[0].name === 'giver' && W.zoneAt(s.x, s.z) === 'village', `${q.name}: no place of W.sites, or no quest-giver's spot`);
    assert.ok(W.roads.some(r => r.id === s.road && !r.rail) && s.sign && s.sign.name === s.name, `${q.name}: not on a road, or no board`);
    const n = kinds(of(SETS.find(c => c.dress && c.at === s.key)));
    for (const k of SHOWS[q.face]) assert.ok(n[k] >= 1, `${q.name}: no ${k} (${JSON.stringify(n)})`);
    if (q.face === 'abbey') assert.ok(n['low-wall'] >= 6 && has('bell') && has('chapel'), `${q.name}: its wall ${n['low-wall']} pieces`);
    if (q.face === 'outpost') assert.ok(n.palisade >= 6, `${q.name}: its palisade ${n.palisade} pieces`);
    if (q.face === 'mine') assert.ok(has('mouth'), `${q.name}: no mouth`);
  }
  // apart from each other and from the plan's places
  const all = [...ST, ...W.sites.filter(s => !s.face)];
  for (const a of all) for (const b of all) if (a !== b && a.key !== b.site && b.key !== a.site) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 400, `${a.name} and ${b.name} ${Math.hypot(a.x - b.x, a.z - b.z).toFixed(0)} m apart`);
  // the quest places
  assert.ok(QP.length >= 15 && QP.length <= 21 && new Set(QP.map(q => q.key)).size === QP.length && new Set(QP.map(q => q.kind)).size >= 10, `${QP.length} quest places of ${new Set(QP.map(q => q.kind)).size} kinds`);
  for (const q of QP.filter(c => c.kind !== 'taken')) {
    const Q = QUEST_PLACES.find(c => c.key === q.key);
    assert.ok(Q && q.name === Q.name && q.kind === Q.kind && QUEST_KINDS[q.kind] && q.land === Q.land && W.zoneAt(q.x, q.z) !== 'village', `${q.key}: not as its plan says`);
    assert.ok(q.near && (W.sites.some(s => s.key === q.near) || ST.some(s => s.key === q.near)), `${q.name}: near no place`);
    assert.ok(q.spots[0].name === 'item' && q.spots[1].name === 'foe', `${q.name}: its thing's spot is not the first`);
    for (const sp of q.spots) spotOk(sp, `${q.name} ${sp.name}`);
    for (const o of QP) if (o !== q) assert.ok(Math.hypot(o.x - q.x, o.z - q.z) >= QUEST.apart - 1, `${q.name} and ${o.name} too near`);
    const set = SETS.find(c => c.at === 'quest:' + q.key);
    assert.ok(set && of(set).length >= 3, `${q.name}: its kit has ${set ? of(set).length : 0} things`);
    // its want: a cave at the foot of a slope, a wood's place in the forest, a convoy by a road, a cove on the sand
    if (Q.want === 'wood') assert.ok(W.forest.depth(q.x, q.z) > 0 || W.noVeg.some(a => q.x > a.minX && q.x < a.maxX && q.z > a.minZ && q.z < a.maxZ), `${q.name}: not in the forest`);
    if (Q.want === 'way') assert.ok((W.roadNear(q.x, q.z, 80) || { edge: Infinity }).edge <= QUEST.way[1] + 1, `${q.name}: by no road`);
    if (Q.want === 'beach') assert.ok(W.groundAt(q.x, q.z) - W.sea < QUEST.beach[1] + 0.5, `${q.name}: not on the sand`);
  }
  // how much there is to go to now: a settlement or a quest place, besides the plan's towns, within reach of the zone's land
  const before = W.sites.filter(s => !s.face && zone(s.x, s.z)), after = [...before, ...ST, ...QP.filter(q => q.kind !== 'taken')], gaps = [[], []];
  for (let x = -W.edge; x < W.edge; x += 250)
    for (let z = -W.edge; z < W.edge; z += 250) {
      if (!zone(x, z) || W.seaAt(x, z)) continue;
      gaps[0].push(Math.min(...before.map(q => Math.hypot(q.x - x, q.z - z))));
      gaps[1].push(Math.min(...after.map(q => Math.hypot(q.x - x, q.z - z))));
    }
  const at = (a, f) => a.slice().sort((p, q) => p - q)[Math.floor(a.length * f)];
  assert.ok(at(gaps[1], 0.5) < 900 && at(gaps[1], 0.9) < 1800, `the nearest place to go: ${at(gaps[1], 0.5).toFixed(0)} m at the median, ${at(gaps[1], 0.9).toFixed(0)} m for nine in ten`);
  const kmSq = gaps[0].length * 0.0625;
  console.log(`      ${ST.length} settlements (${ST.map(q => `${q.name} lv ${q.lv}`).join(', ')}); ${QP.length - 1} quest places and the taken village of ${new Set(QP.map(q => q.kind)).size} kinds`);
  console.log(`      places to go in the zone: ${before.length} → ${after.length} on ${kmSq.toFixed(0)} km² (one in ${(kmSq / after.length).toFixed(1)} km²); the nearest from any point: ${at(gaps[0], 0.5).toFixed(0)} → ${at(gaps[1], 0.5).toFixed(0)} m at the median, ${at(gaps[0], 0.9).toFixed(0)} → ${at(gaps[1], 0.9).toFixed(0)} m for nine in ten`);
});

test('the settlements\' and quest places\' things: each a shape made by code, those seen from afar with their far look; a burnt house, a palisade, a chapel stop her', () => {
  const layers = JSON.parse(fs.readFileSync(new URL('../assets/tex/zone-kit.json', import.meta.url), 'utf8')).layers, CODE = codeShapes(name => layers.indexOf(name));
  for (const [kind, K] of Object.entries(T)) if (K.code) assert.ok(CODE.has(kind) && CODE.get(kind).near.position.length > 9, `no shape of ${kind}`);
  for (const kind of ['house-burnt', 'chapel', 'palisade', 'cave-mouth', 'barrow']) assert.ok(CODE.get(kind).far, `${kind} has no far look`);
  for (const kind of ['house-burnt', 'chapel', 'palisade']) {
    const p = LIST.find(q => q.kind === kind);
    assert.ok(p && W.col.blocked(p.x, p.z, true), `no ${kind} that is a wall`);
  }
  console.log(`      ${Object.values(T).filter(K => K.code).length} things made by code`);
});

await run();
