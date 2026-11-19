// What the trees' view (client/trees.js) would send to the video card round a place, with no browser: a TreesView
// built in node and its blocks built up as the page builds them. It prints what that costs (things: draw calls at
// most; triangles) and writes it all to a file, from which trees-soft.py draws a picture by software.
//   node tools/headless/trees-dump.mjs lone <out.json> '<json: [{look, x, z, h, c?, r?, k?}, …]>'
//       trees on level ground round (0, 0); `look`: a line of LOOK; no `c`: a tree of the forest (at its rim)
//   node tools/headless/trees-dump.mjs at <x>,<z>,<out.json> [<x>,<z>,<out.json> …]
//       the island's own trees round a place (the island is built once: some ten seconds)
// The cameras of trees-shots.mjs (SPOTS=<file>) are such places: [x, z, yaw, pitch].
import fs from 'node:fs';
await import('../lib/page.js'); // (the browser's stand-in, and where `three` is found: before the page's modules)
const THREE = await import('three'), { TreesView, WOOD, LOOK } = await import('../../client/trees.js');

const [MODE, ...ARGS] = process.argv.slice(2);
const jobs = MODE === 'lone' ? [[0, 0, ARGS[0]]] : ARGS.map(a => a.split(','));
let island = null;
for (const [X, Z, OUT] of jobs) {
  let W, ground = null;
  const x = Number(X), z = Number(Z);
  if (MODE === 'lone') {
    const list = JSON.parse(ARGS[1]).map(t => ({ r: 0.3, k: 0.37, kind: LOOK[t.look].as || t.look, ...t }));
    W = { VC: 64, groundAt: () => 0, forest: { depth: () => 0 }, trees: { cell: (ix, iz) => ({ trees: list.filter(t => Math.floor(t.x / 64) === ix && Math.floor(t.z / 64) === iz) }) } };
  } else {
    W = island ||= (await import('../../shared/island.js')).buildIsland();
    // (the ground round the place, a height every 4 m)
    const R = 260, step = 4, n = Math.round((2 * R) / step) + 1, h = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h.push(Math.round(W.groundAt(x - R + i * step, z - R + j * step) * 100) / 100);
    ground = { x0: x - R, z0: z - R, step, n, h };
  }
  const scene = new THREE.Scene(), eye = new THREE.Vector3(x, W.groundAt(x, z) + 3, z);
  scene.fog = new THREE.Fog(0xffffff, 10, 1450);
  const T = new TreesView(scene, W);
  if (MODE === 'lone') T.lookOf = t => t.look || t.kind;
  T.ground = b => void (b.floored = true); // (what lies under the trees is forest.js': not here)
  for (let i = 0; i < 6000; i++) T.update(eye, 0.016);
  const arr = (a, d = 4) => Array.from(a, v => Math.round(v * 10 ** d) / 10 ** d);
  const shapes = [], shapeOf = g => {
    let i = shapes.findIndex(s => s.g === g);
    if (i < 0) i = shapes.push({ g, pos: arr(g.attributes.position.array), nor: arr(g.attributes.normal.array), uv: arr(g.attributes.uv.array), idx: Array.from(g.index.array), stem: g.attributes.stemAt ? arr(g.attributes.stemAt.array) : undefined }) - 1;
    return i;
  };
  const tris = im => (im.geometry.index.count / 3) * im.count;
  const inst = im => ({ shape: shapeOf(im.geometry), n: im.count, mats: arr(im.instanceMatrix.array.subarray(0, im.count * 16), 3), cols: arr(im.instanceColor.array.subarray(0, im.count * 3)) });
  const near = [], far = [], cost = { near: { things: 0, tris: 0 }, far: { things: 0, tris: 0 } }, by = {};
  for (const b of T.blocks.values()) {
    if (b.whole) for (const k of b.kinds || []) {
      const L = LOOK[k.kind], S = (by[k.kind] ||= { trees: 0, trunk: 0, crown: 0 });
      near.push({ role: 'trunk', look: k.kind, ...inst(k.trunks) });
      S.trees += k.trunks.count, (S.trunk += tris(k.trunks));
      cost.near.things++, (cost.near.tris += tris(k.trunks));
      if (!k.crowns) continue;
      near.push({ role: 'crown', look: k.kind, round: L.round || [0, 0, 0], ...inst(k.crowns) });
      S.crown += tris(k.crowns);
      cost.near.things++, (cost.near.tris += tris(k.crowns));
    }
    if (b.part) far.push({ whole: !!b.whole, ...inst(b.part.im) }), cost.far.things++, (cost.far.tris += tris(b.part.im));
  }
  const canon = {}, looks = {};
  for (const k in T.crowns) canon[k] = { row: T.crowns[k].row, box: T.crowns[k].canon.box, round: LOOK[k].round || [0, 0, 0], pic: LOOK[k].pic, plain: LOOK[k].plain, ...inst(T.crowns[k].canon.im) };
  for (const k in LOOK) looks[k] = { pic: LOOK[k].pic, skin: LOOK[k].skin || null };
  for (const s of shapes) delete s.g;
  fs.writeFileSync(OUT, JSON.stringify({ eye: eye.toArray(), ground, shapes, near, far, canon, looks, WOOD, fade: { near: T.fade.near.value.toArray(), far: T.fade.far.value.toArray(), farNear: T.fade.farNear.value.toArray() } }));
  console.log(`${OUT}: at ${Math.round(x)}, ${Math.round(z)}: near ${cost.near.things} things, ${Math.round(cost.near.tris)} triangles; far ${cost.far.things} things, ${Math.round(cost.far.tris)} triangles`);
  for (const k in by) console.log(`  ${k}: ${by[k].trees} trees near, a tree: trunk ${(by[k].trunk / by[k].trees).toFixed(0)} + crown ${(by[k].crown / by[k].trees).toFixed(0)} triangles`);
}
