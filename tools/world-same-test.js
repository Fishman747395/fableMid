// Our map stays our map: node tools/world-same-test.js  (after a change of the map made on purpose:
// node tools/world-same-test.js --save, and say so)
// The map is built from a seed, the same every time (shared/old-map.js buildMap: the world, its decor, the forest, the
// trees, the city the game is played in). This compares what matters for the players with the print saved in this
// repository, tools/lib/world-print.json: the height of the ground on a grid, the roads, the buildings, the camps, the
// villages, the bridges, the cars standing about, the real cities (their buildings, streets, water, parks, bridges),
// every tree, the dungeons (their places, walls and creatures' spots) and their portals, the Defenders' HQ in МИД where
// she starts (the tower, her start, her car), and Warsaw's places (its square, the tower, the packs, the parked cars).
// A change nobody meant (a tuning number, a builder reorganised) is caught here before a player finds it; a
// change meant is saved with --save. The print is the map's only reference: no other game's folder is read.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildMap } from '../shared/old-map.js';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'lib', 'world-print.json');
const r1 = v => Math.round(v * 10) / 10;
// every number to 0.1 m: the same map printed on another computer or Node is the same print
const hash = v => crypto.createHash('sha256').update(JSON.stringify(v, (k, x) => (typeof x === 'number' ? r1(x) : x))).digest('hex').slice(0, 16);

const W = buildMap();
const heights = [];
for (let x = -3900; x <= 3900; x += 150) for (let z = -3900; z <= 3900; z += 150) heights.push(W.groundAt(x, z));
const pick = (list, f) => (list || []).map(f);
// the trees are made cell by cell when asked for: every cell of the open world and of each real city
const trees = [];
const cells = (x0, x1, z0, z1) => {
  for (let ix = Math.floor(x0 / W.VC); ix <= Math.floor(x1 / W.VC); ix++) {
    for (let iz = Math.floor(z0 / W.VC); iz <= Math.floor(z1 / W.VC); iz++) for (const t of W.trees.cell(ix, iz).trees) trees.push([t.kind, t.x, t.z, t.h]);
  }
};
cells(-W.edge, W.edge, -W.edge, W.edge);
for (const c of W.realCities) cells(c.x0, c.x1, c.z0, c.z1);
const H = W.home;
const print = {
  heights: hash(heights),
  roads: hash(pick(W.roads, r => [r.id || '', r.w, r.pts.map(p => [p[0], p[1]])])),
  buildings: hash(pick(W.urb.filter(o => o.t === 'b'), o => [o.x, o.z, o.w, o.d, o.h])),
  urb: hash(pick(W.urb, o => [o.t, o.x, o.z])),
  camps: hash(pick(W.camps, c => [c.id, c.x, c.z, c.zone])),
  villages: hash(pick(W.villages, v => [v.x, v.z])),
  cities: hash(pick(W.cities, c => [c.id, c.x, c.z])),
  decks: hash(pick(W.decks, d => Object.values(d).filter(v => typeof v === 'number'))),
  cars: hash(pick(W.cars, c => [c.type, c.x, c.z])),
  hubs: hash(pick(W.hubs, h => [h.name, h.x, h.z])),
  realCities: hash(pick(W.realCities, c => [c.id, c.x, c.z, c.map, c.decks])),
  trees: hash(trees),
  portals: hash(pick(W.portals, p => [p.id, p.x, p.z, p.to])),
  home: hash([H.city.id, H.tower, H.start, H.car]),
  hq: hash([W.hq.tower, W.hq.start, W.hq.car]),
  dungeons: hash(pick(W.dungeons, d => [d.id, d.x0, d.z0, d.w, d.h, d.walls.length, [...d.seal].reduce((a, v, k) => (a + v * (k % 97)) % 1000003, 0), d.spots.map(s => [s.kind, s.x, s.z, s.lv, s.grade])])),
  packs: hash(pick(H.packs, p => [p.kind, p.tier, p.city, p.x, p.z])),
  parked: hash(pick(H.cars, c => [c.type, c.x, c.z, c.yaw])),
};

if (process.argv.includes('--save')) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(print, null, 2) + '\n');
  console.log(`saved the map's print (${trees.length} trees): ` + path.relative(process.cwd(), FILE));
  process.exit(0);
}
const was = JSON.parse(fs.readFileSync(FILE, 'utf8'));
let fails = 0;
for (const k of new Set([...Object.keys(was), ...Object.keys(print)])) {
  const same = was[k] === print[k];
  console.log((same ? '  ok   ' : '  FAIL ') + k + (same ? ': the same' : k in was ? ': changed' : ': not in the print'));
  if (!same) fails++;
}
console.log(fails ? `\n${fails} FAILED (if the map was changed on purpose: node tools/world-same-test.js --save, and say so)` : '\nall ok');
process.exit(fails ? 1 : 0);
