// The land round a place from above, with no browser (seconds): the roads, the Sim's walls, every tree, the packs'
// homes, the kits, the portals and the infrastructure (shared/infra.js), as numbers for infra-plan.py.
//   node tools/headless/infra-plan.mjs out.json [m each way: 700] [x z: Город Надежды's middle]
//   python3 tools/headless/infra-plan.py out.json out.png
// ROOT=<another copy of the project>: its island (the picture «before»).
import fs from 'node:fs';
import path from 'node:path';
const { buildIsland } = await import(process.env.ROOT ? path.resolve(process.env.ROOT, 'shared/island.js') : '../../shared/island.js');
const W = buildIsland(), h = W.cities.hope, R = +(process.argv[3] || 700), cx = +(process.argv[4] ?? h.x), cz = +(process.argv[5] ?? h.z);
const near = (x, z, pad = 0) => Math.abs(x - cx) < R + pad && Math.abs(z - cz) < R + pad;
const roads = W.roads.map(r => ({ id: r.id, w: r.w, kind: r.kind, pts: r.pts.filter(p => near(p[0], p[1], 40)) })).filter(r => r.pts.length);
const boxes = [];
W.solids.near(cx - R, cz - R, cx + R, cz + R, b => { boxes.push([b.minX, b.minZ, b.maxX, b.maxZ, b.small ? 1 : 0, b.infra ? 1 : 0]); });
const trees = [], VC = W.VC;
for (let ix = Math.floor((cx - R) / VC); ix <= Math.floor((cx + R) / VC); ix++) for (let iz = Math.floor((cz - R) / VC); iz <= Math.floor((cz + R) / VC); iz++) for (const t of W.trees.cell(ix, iz).trees) if (near(t.x, t.z)) trees.push([Math.round(t.x), Math.round(t.z)]);
const step = R > 500 ? 10 : 6, hs = [], zone = [];
for (let z = -R; z <= R; z += step) { const row = [], zr = []; for (let x = -R; x <= R; x += step) { row.push(+W.groundAt(cx + x, cz + z).toFixed(1)); zr.push(W.waterAt(cx + x, cz + z) > W.groundAt(cx + x, cz + z) ? 2 : W.forest.depth(cx + x, cz + z) > 0 ? 1 : 0); } hs.push(row); zone.push(zr); }
const I = W.infra;
const out = { cx, cz, R, step, roads, boxes, trees, hs, zone, hope: { x: h.x, z: h.z, r: W.hopeWall ? W.hopeWall.out : h.r, keep: h.keep },
  packs: W.packs.filter(p => near(p.x, p.z)).map(p => [p.x, p.z, p.kind, p.layer || '']), portals: W.portals.filter(p => near(p.x, p.z)).map(p => [p.x, p.z, p.id || '']),
  sites: W.sites.filter(s => near(s.x, s.z)).map(s => [s.x, s.z, s.r, s.key]), kits: (W.kits ? W.kits.sets : []).filter(p => near(p.x, p.z)).map(p => [p.x, p.z, p.kind || '']),
  stops: (W.stops || []).filter(p => near(p.x, p.z)).map(p => [p.x, p.z]), quests: (W.questPlaces || []).filter(p => p && near(p.x, p.z)).map(p => [p.x, p.z, p.key || p.id || '']),
  atown: W.atown && near(W.atown.x, W.atown.z) ? [W.atown.x, W.atown.z, W.atown.r] : null, stone: W.dailyStone || null,
  infra: I ? { sites: I.sites.filter(s => near(s.x, s.z)).map(s => ({ kind: s.kind, x: s.x, z: s.z, r: s.r, name: s.name || '' })), things: I.things.filter(t => near(t.x, t.z)).map(t => [t.x, t.z, t.kind]), wires: I.wires.filter(w => near(w[0], w[2])), ground: I.ground.filter(g => near(g.x, g.z)) } : null };
fs.writeFileSync(process.argv[2] || 'infra-plan.json', JSON.stringify(out));
console.log('trees', trees.length, 'packs', out.packs.length, 'boxes', boxes.length, 'infra', I ? I.sites.length + ' sites, ' + I.things.length + ' things' : 'none');
