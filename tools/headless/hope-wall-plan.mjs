// Город Надежды and the land round it from above, with no browser (seconds): what the map has there, as numbers.
//   node tools/headless/hope-wall-plan.mjs [out.json] [m each way from the town's middle: 420]
//   python3 tools/headless/hope-wall-plan.py out.json out.png
// The roads, every wall of the Sim (W.solids: the houses, the town's wall, its towers and gate), the town's streets,
// park and portals' court, the packs' homes, the portals, the daily boss's stone, the defenders' posts, the heights.
import fs from 'node:fs';
import { buildIsland } from '../../shared/island.js';
const W = buildIsland(), h = W.cities.hope, R = +(process.argv[3] || 420);
const near = (x, z) => Math.abs(x - h.x) < R && Math.abs(z - h.z) < R;
const roads = W.roads.map(r => ({ id: r.id, w: r.w, kind: r.kind, pts: r.pts.filter(p => near(p[0], p[1])) })).filter(r => r.pts.length);
const boxes = []; W.solids.near(h.x - R, h.z - R, h.x + R, h.z + R, b => { boxes.push([b.minX, b.minZ, b.maxX, b.maxZ, b.small ? 1 : 0]); });
const t = W.hopeTown;
const out = { h, R, roads, boxes, packs: W.packs.filter(p => near(p.x, p.z)).map(p => [p.x, p.z, p.kind, p.layer || '']), portals: W.portals.filter(p => near(p.x, p.z)).map(p => [p.x, p.z, p.id]),
  stone: W.dailyStone, town: { r: t.r, streets: t.streets, paved: t.paved, U: t.U, V: t.V, x: t.x, z: t.z, places: t.places, props: t.props.map(p => [p.x, p.z, p.kind]) }, wall: W.hopeWall || null,
  sites: W.sites.filter(s => near(s.x, s.z)).map(s => [s.x, s.z, s.r, s.key]), kits: (W.kits ? W.kits.list : []).filter(p => near(p.x, p.z)).map(p => [p.x, p.z, p.kind || p.key || '']), hs: [] };
for (let z = -R; z <= R; z += 8) { const row = []; for (let x = -R; x <= R; x += 8) row.push(+W.groundAt(h.x + x, h.z + z).toFixed(1)); out.hs.push(row); }
fs.writeFileSync(process.argv[2] || 'hope-plan.json', JSON.stringify(out));
console.log('houses', t.houses.length, 'packs', out.packs.length, 'portals', out.portals, 'y', t.y);
