// The zone's second filling (shared/island-kit-more.js, its numbers shared/config/kits-more.js, its shapes
// client/zone-shapes-more.js):  node tools/zone-more-test.js ["a part of a test's name"]
// The forest's inside, the shores and the meadows have their kits; the zone is denser where it was empty (the numbers
// before it, in the test's words: the forest 6% in sight, an empty walk of 2960 m; the shore 39% within 150 m; the open
// meadow 14% within 100 m); no tree of the forest stands in a hut; a fallen trunk is a wall she stands on; a hamlet's
// jetty is a pier; the lighthouse's lantern shines by night. The rules every kit keeps (no thing on a road, in water,
// in a pack's home; every wall the Sim's) are tools/zone-test.js's, which looks at these kits as at any.
// How it LOOKS: tools/headless/zone-shots.mjs (its shots of tools/headless/zone-shots-more.mjs).
import assert from 'node:assert/strict';
import { W, test, run, play, input, alone, stand } from './lib/isle.js';
import { KITS } from '../shared/config/kits.js';
import { MORE, MORE_THINGS } from '../shared/config/kits-more.js';
import { LANDS } from '../shared/config/worldgen.js';
import { wallsOf } from '../shared/island-kits.js';
import { floorAt } from '../shared/map.js';
import { codeShapes } from '../client/zone-shapes.js';
import { MORE_SHAPES, MORE_FAR } from '../client/zone-shapes-more.js';

const G = W.island, g = G.g, SETS = W.kits.sets, LIST = W.kits.list;
const landAt = (x, z) => LANDS[G.land[Math.max(0, Math.min(g.n - 1, Math.round((x + g.half) / g.cell))) + Math.max(0, Math.min(g.n - 1, Math.round((z + g.half) / g.cell))) * g.n]].key;
const zone = (x, z) => KITS.lands.includes(landAt(x, z));
const FOREST = ['glade', 'fallen', 'ring', 'mossy', 'woodcutter', 'hunter', 'hidden-shrine'], MEADOW = ['cart-wreck', 'shepherd', 'hives', 'grave', 'lookout', 'bounds', 'tower-ruin'];
const SHORE = ['hamlet', 'reeds', 'lighthouse'], CRESTS = ['castle', 'old-oak'], MINE = new Set([...FOREST, ...MEADOW, ...SHORE, ...CRESTS]);
const count = SETS.reduce((n, s) => ((n[s.kind] = (n[s.kind] || 0) + 1), n), {});
const of = set => LIST.filter(p => SETS[p.set] === set);

// what is worth a look (as tools/zone-test.js says: any kit but the open land's trees and the trails; a place), and
// the m from a point to the nearest of them (past its own reach, up to 40 m of it)
const OPEN = new Set(['copse', 'lone', 'hedge', 'trail', 'reeds']), HASH = 100, seen = new Map();
for (const f of [...SETS.filter(q => !q.dress && !OPEN.has(q.kind)).map(q => ({ x: q.x, z: q.z, r: Math.min(q.r, 40) })), ...W.sites.map(q => ({ x: q.x, z: q.z, r: q.r }))]) {
  const key = Math.floor(f.x / HASH) * 4096 + Math.floor(f.z / HASH);
  (seen.get(key) || seen.set(key, []).get(key)).push(f);
}
const nearest = (x, z) => {
  let best = Infinity;
  for (let i = Math.floor(x / HASH) - 9; i <= Math.floor(x / HASH) + 9; i++) for (let j = Math.floor(z / HASH) - 9; j <= Math.floor(z / HASH) + 9; j++) for (const f of seen.get(i * 4096 + j) || []) best = Math.min(best, Math.hypot(f.x - x, f.z - z) - f.r);
  return Math.max(0, best);
};

test('the second filling is laid: kits in the forest, on the shores, on the meadows, on the crests; each in the zone, the same kinds of things as its numbers say', () => {
  for (const [kind, least] of [['glade', 60], ['fallen', 80], ['ring', 30], ['mossy', 40], ['woodcutter', 5], ['hunter', 4], ['hidden-shrine', 4], ['hamlet', 1], ['reeds', 15], ['lighthouse', 1], ['castle', 1], ['old-oak', 1], ['cart-wreck', 25], ['shepherd', 25], ['hives', 25], ['grave', 15], ['lookout', 15], ['bounds', 15], ['tower-ruin', 10]])
    assert.ok((count[kind] || 0) >= least, `${count[kind] || 0} kits of ${kind}, ${least} wanted`);
  for (const s of SETS) if (MINE.has(s.kind)) assert.ok(zone(s.x, s.z), `a ${s.kind} at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}: out of the zone`);
  // the forest's kits stand in the forest, the meadows' out of it, the shores' by the sea
  for (const s of SETS) {
    if (FOREST.includes(s.kind)) assert.ok(W.forest.depth(s.x, s.z) > 0, `a ${s.kind} out of the forest`);
    if (MEADOW.includes(s.kind)) assert.ok(W.forest.depth(s.x, s.z) === 0, `a ${s.kind} in the forest`);
    if (SHORE.includes(s.kind)) assert.ok([0, 1, 2, 3].some(a => W.seaAt(s.x + [80, -80, 0, 0][a], s.z + [0, 0, 80, -80][a])), `a ${s.kind} far from the sea`);
  }
  for (const kind of ['woodcutter', 'hamlet']) {
    const all = SETS.filter(q => q.kind === kind), lit = all.filter(s => of(s).some(p => p.lit)).length;
    assert.ok(lit >= all.length * 0.7, `${lit} of ${all.length} ${kind}s have a fire smoking`);
  }
  for (const s of SETS.filter(q => q.kind === 'hamlet')) assert.ok(of(s).filter(p => p.kind === 'stilt-hut').length >= 2 && of(s).filter(p => p.kind === 'pier').length === 1, 'a hamlet with no jetty or fewer than two huts');
  for (const s of SETS.filter(q => q.kind === 'castle')) assert.ok(of(s).filter(p => p.kind === 'tower-ruin').length >= 3 && of(s).filter(p => p.kind === 'wall-ruin').length >= 6 && of(s).some(p => p.kind === 'arch'), 'a castle with too few towers or walls, or no gate');
  const used = new Set(LIST.map(p => p.kind));
  for (const kind of Object.keys(MORE_THINGS)) assert.ok(used.has(kind), `no ${kind} is laid anywhere`);
  console.log(`      ${[...MINE].map(k => `${k} ${count[k] || 0}`).join(', ')}`);
  console.log(`      ${LIST.filter(p => MINE.has(SETS[p.set].kind)).length} things of theirs, ${W.kits.trees.filter(t => SETS.some(s => MINE.has(s.kind) && Math.hypot(s.x - t.x, s.z - t.z) < s.r)).length} trees`);
});

test('the zone is denser where it was empty: the forest\'s inside, the shores, the open meadows', () => {
  // the forest: walked along lines 60 m apart (both ways), a point every 20 m: what is in sight within 60 m, and the
  // longest walk through the forest with nothing in sight
  let pts = 0, insight = 0, walk = 0, where = '';
  for (const axis of [0, 1])
    for (let l = -W.edge; l < W.edge; l += 60) {
      let run = 0;
      for (let t = -W.edge; t < W.edge; t += 20) {
        const x = axis ? l : t, z = axis ? t : l;
        if (!zone(x, z) || W.forest.depth(x, z) <= 0 || W.seaAt(x, z)) {
          run = 0;
          continue;
        }
        pts++;
        if (nearest(x, z) < 60) (insight++, (run = 0));
        else if ((run += 20) > walk) (walk = run), (where = `${x}, ${z}`);
      }
    }
  // the shore: each cell of the zone's coast (up to 30 m inland of the water)
  let shore = 0, shoreBy = 0, shoreFar = 0;
  for (let c = 0; c < g.n * g.n; c++) {
    const s = G.shore[c];
    if (s < 0 || s > 30 || !KITS.lands.includes(LANDS[G.land[c]].key)) continue;
    const d = nearest((c % g.n) * g.cell - g.half, Math.floor(c / g.n) * g.cell - g.half);
    (shore++, d < 150 && shoreBy++, (shoreFar = Math.max(shoreFar, d)));
  }
  // the open meadow: a point every 60 m out of the forest
  let open = 0, openBy = 0, openFar = 0;
  for (let x = -W.edge; x < W.edge; x += 60)
    for (let z = -W.edge; z < W.edge; z += 60) {
      if (!zone(x, z) || W.seaAt(x, z) || W.forest.depth(x, z) > 0) continue;
      const d = nearest(x, z);
      (open++, d < 100 && openBy++, (openFar = Math.max(openFar, d)));
    }
  const inForest = insight / pts, onShore = shoreBy / shore, onMeadow = openBy / open;
  assert.ok(inForest > 0.4 && walk < 1400, `the forest: ${(inForest * 100).toFixed(0)}% of it has something worth a look within 60 m, the longest walk with nothing ${walk} m (${where})`);
  assert.ok(onShore > 0.48 && shoreFar < 700, `the shore: ${(onShore * 100).toFixed(0)}% of it within 150 m of something, its farthest point ${shoreFar.toFixed(0)} m off`);
  assert.ok(onMeadow > 0.32 && openFar < 700, `the open meadow: ${(onMeadow * 100).toFixed(0)}% of it within 100 m of something, its farthest point ${openFar.toFixed(0)} m off`);
  console.log(`      the forest: ${(inForest * 100).toFixed(0)}% has something worth a look within 60 m (it was 6%), the longest walk with nothing ${walk} m (was 2960 m)`);
  console.log(`      the shore: ${(onShore * 100).toFixed(0)}% within 150 m of something (was 39%), its farthest point ${shoreFar.toFixed(0)} m off (was 933 m)`);
  console.log(`      the open meadow: ${(onMeadow * 100).toFixed(0)}% within 100 m of something (was 14%), its farthest point ${openFar.toFixed(0)} m off (was 945 m)`);
});

test('no tree of the forest stands in a forest kit\'s wall; a forest kit clears the trees once (a clearing round all of it, besides its track)', () => {
  let walls = 0;
  for (const s of SETS.filter(q => FOREST.includes(q.kind)))
    for (const p of of(s))
      for (const w of wallsOf(p)) {
        walls++;
        for (let i = Math.floor(w[0] / W.VC); i <= Math.floor(w[2] / W.VC); i++)
          for (let j = Math.floor(w[1] / W.VC); j <= Math.floor(w[3] / W.VC); j++)
            for (const t of W.trees.cell(i, j).trees) assert.ok(t.x < w[0] - t.r || t.x > w[2] + t.r || t.z < w[1] - t.r || t.z > w[3] + t.r, `a tree (${t.kind}) in the wall of a ${p.kind} of a ${s.kind} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
      }
  // (the page asks W.noVeg one by one: each forest kit adds one clearing round itself, and its track's)
  const mine = SETS.filter(q => FOREST.includes(q.kind)), inside = W.noVeg.filter(a => mine.some(s => Math.hypot((a.minX + a.maxX) / 2 - s.x, (a.minZ + a.maxZ) / 2 - s.z) < 2)).length;
  assert.ok(inside <= mine.length * 1.05, `${inside} clearings round the middles of ${mine.length} forest kits`);
  console.log(`      ${walls} walls of ${mine.length} forest kits, no tree in any; ${W.noVeg.length} clearings in all`);
});

test('a fallen trunk is a wall she stands on; a hut stops her', () => {
  const t = LIST.find(p => p.kind === 'trunk' && W.slopeAt(p.x, p.z).s < 0.1), [w] = wallsOf(t);
  const top = W.heightAt(t.x, t.z) + KITS.things.trunk.top * t.s;
  assert.ok(Math.abs(floorAt(W, t.x, t.z, top + 0.3) - top) < 0.05, `on a fallen trunk she stands ${(floorAt(W, t.x, t.z, top + 0.3) - top).toFixed(2)} m off its top`);
  assert.ok(W.col.blocked((w[0] + w[2]) / 2, (w[1] + w[3]) / 2), 'a fallen trunk is no wall');
  // she walks at a hut from 6 m before its door and stops outside its wall
  const hut = LIST.find(p => p.kind === 'hut' && W.slopeAt(p.x, p.z).s < 0.08), [hw] = wallsOf(hut), fx = [0, 1, 0, -1][hut.q], fz = [1, 0, -1, 0][hut.q];
  const half = KITS.things.hut.w[1] * hut.s, sim = alone(), h = stand(sim, hut.x + fx * (half + 6), hut.z + fz * (half + 6));
  play(sim, 3, input({ mx: -fx, mz: -fz }));
  const out = Math.hypot(Math.max(hw[0] - h.x, 0, h.x - hw[2]), Math.max(hw[1] - h.z, 0, h.z - hw[3]));
  assert.ok(out > 0.1 && out < 1.2, `she stands ${out.toFixed(2)} m from the hut's wall`);
  console.log(`      a trunk's top ${top.toFixed(2)} m: she stands on it; she stopped ${out.toFixed(2)} m from a hut`);
});

test('the shapes: each of the second filling\'s is made by code, those seen from afar have their far look, the lighthouse\'s lantern shines', () => {
  const CODE = codeShapes(() => 0);
  for (const [kind, K] of Object.entries(MORE_THINGS)) if (K.code) assert.ok(CODE.has(kind) && MORE_SHAPES[kind], `no shape of ${kind}`);
  for (const kind of MORE_FAR) assert.ok(CODE.get(kind).far, `${kind} has no far look`);
  const L = CODE.get('lighthouse');
  for (const S of [L.near, L.far]) {
    let lit = 0, top = 0;
    for (let i = 0; i < S.kit.length / 4; i++) if (S.kit[i * 4 + 2] > 128) (lit++, (top = Math.max(top, S.position[i * 3 + 1])));
    assert.ok(lit >= 8 && top > 18, `a lighthouse's lantern: ${lit} points shine, the highest at ${top.toFixed(1)} m`);
  }
  // (a thing's triangles: the page draws one instanced thing a kind; none is heavy)
  for (const kind of Object.keys(MORE_SHAPES)) assert.ok(CODE.get(kind).near.index.length / 3 < 700, `${kind}: ${CODE.get(kind).near.index.length / 3} triangles`);
  console.log(`      ${Object.keys(MORE_SHAPES).length} shapes, ${MORE_FAR.size} with a far look; ${Object.keys(MORE_SHAPES).map(k => `${k} ${CODE.get(k).near.index.length / 3}`).join(', ')} triangles`);
});

test('the numbers: the forest\'s kits lie by its rule (deep enough, off the roads), the meadows\' off the forest and the roads', () => {
  for (const s of SETS) {
    if (FOREST.includes(s.kind)) assert.ok(W.roadClear(s.x, s.z, MORE.forest.road - 10), `a ${s.kind} on a road`);
    if (MEADOW.includes(s.kind)) assert.ok(W.roadClear(s.x, s.z, MORE.meadow.road - 10), `a ${s.kind} on a road`);
  }
});

await run();
