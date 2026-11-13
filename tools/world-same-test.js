// The world stays the world: node tools/world-same-test.js  (after a deliberate change of the map: node tools/world-same-test.js --save)
// The map is built from a seed, the same every time. This compares what matters for the players — the height of the ground on a grid,
// the roads, the buildings, the camps, the villages, the bridges, the cars standing about — with the print saved in
// tools/lib/world-print.json. Trees and rocks are not compared: they may move a little when the builder is reorganised.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildWorld } from '../shared/world.js';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'lib', 'world-print.json');
const r1 = v => Math.round(v * 10) / 10;
const hash = v => crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);

const W = buildWorld();
const heights = [];
for (let x = -3900; x <= 3900; x += 150) for (let z = -3900; z <= 3900; z += 150) heights.push(r1(W.groundAt(x, z)));
const pick = (list, f) => (list || []).map(f);
const print = {
  heights: hash(heights),
  roads: hash(pick(W.roads, r => [r.id || '', r.w, r.pts.map(p => [r1(p[0]), r1(p[1])])])),
  buildings: hash(pick(W.urb.filter(o => o.t === 'b'), o => [r1(o.x), r1(o.z), r1(o.w), r1(o.d), r1(o.h)])),
  urb: hash(pick(W.urb, o => [o.t, r1(o.x), r1(o.z)])),
  camps: hash(pick(W.camps, c => [c.id, r1(c.x), r1(c.z), c.zone])),
  villages: hash(pick(W.villages, v => [r1(v.x), r1(v.z)])),
  cities: hash(pick(W.cities, c => [c.id, r1(c.x), r1(c.z)])),
  decks: hash(pick(W.decks, d => Object.values(d).filter(v => typeof v === 'number').map(r1))),
  cars: hash(pick(W.cars, c => [c.type, r1(c.x), r1(c.z)])),
  hubs: hash(pick(W.hubs, h => [h.name, r1(h.x), r1(h.z)])),
};

if (process.argv.includes('--save')) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(print, null, 2) + '\n');
  console.log('saved the world print: ' + FILE);
  process.exit(0);
}
const was = JSON.parse(fs.readFileSync(FILE, 'utf8'));
let fails = 0;
for (const k of Object.keys(was)) {
  const same = was[k] === print[k];
  console.log((same ? '  ok   ' : '  FAIL ') + k + (same ? ': the same' : ': changed'));
  if (!same) fails++;
}
console.log(fails ? `\n${fails} FAILED (if the map was changed on purpose: node tools/world-same-test.js --save)` : '\nall ok');
process.exit(fails ? 1 : 0);
