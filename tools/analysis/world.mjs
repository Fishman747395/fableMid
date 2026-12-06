// ANALYSIS ONLY: what the island holds, land by land (packs, levels, kinds, places, people, props), from the map itself.
import { ISLE } from '../../shared/config/island.js';
import { LANDS } from '../../shared/config/worldgen.js';
import { buildIsland } from '../../shared/island.js';
import { landOf } from '../../shared/autobattle-safe.js';
import { NPCS, SIDES } from '../../shared/config/quests.js';
import { npcAt } from '../../shared/quest-places.js';
const W = buildIsland(ISLE.seed);
console.log('W keys:', Object.keys(W).join(' '));
const G = W.island, g = G.g;
console.log('grid', g.n, g.cell, g.half);
// area per land
const area = {};
for (let i = 0; i < G.land.length; i++) { const L = LANDS[G.land[i]]; const k = L ? L.key : 'none'; area[k] = (area[k] || 0) + g.cell * g.cell / 1e6; }
console.log('area km2', Object.fromEntries(Object.entries(area).map(([k, v]) => [k, +v.toFixed(2)])));
const by = {};
for (const p of W.packs) {
  const L = landOf(W, p.x, p.z), k = L ? L.key : 'none';
  const b = (by[k] ||= { packs: 0, n: 0, kinds: {}, lv: [], layers: {}, lead: 0 });
  b.packs++; b.n += p.n || p.size || 0; const kk = p.kind + (p.sub ? ':' + p.sub : ''); b.kinds[kk] = (b.kinds[kk] || 0) + 1; b.lv.push(p.lv); b.layers[p.layer || 'gen'] = (b.layers[p.layer || 'gen'] || 0) + 1; if (p.lead) b.lead++;
}
console.log('a pack:', JSON.stringify(W.packs[0]), JSON.stringify(W.packs[W.packs.length - 1]));
for (const [k, b] of Object.entries(by)) {
  b.lv.sort((a, c) => a - c);
  const q = f => b.lv[Math.floor((b.lv.length - 1) * f)];
  console.log(k.padEnd(8), 'packs', String(b.packs).padStart(5), 'per km2', (b.packs / (area[k] || 1)).toFixed(1).padStart(6), 'lv min/med/max', q(0), q(0.5), q(1), 'lead', b.lead, 'layers', JSON.stringify(b.layers), 'kinds', JSON.stringify(b.kinds));
}
for (const key of ['sites', 'stops', 'villas', 'glens', 'chests', 'portals', 'dunDoors', 'questPlaces', 'cities', 'kits', 'events', 'roadEvents', 'pois', 'bosses']) {
  const v = W[key];
  if (!v) { console.log(key, 'none'); continue; }
  const list = Array.isArray(v) ? v : Object.values(v);
  const per = {};
  for (const s of list) { if (s && typeof s.x === 'number') { const L = landOf(W, s.x, s.z); const k = L ? L.key : 'none'; per[k] = (per[k] || 0) + 1; } }
  console.log(key, list.length, JSON.stringify(per));
}
// people who give tasks: where they stand
const per = {};
for (const key of Object.keys(NPCS)) { const p = npcAt(W, key); if (!p) { per.absent = (per.absent || 0) + 1; continue; } const L = landOf(W, p.x, p.z); const k = L ? L.key : 'none'; per[k] = (per[k] || 0) + 1; }
console.log('NPCs by land', JSON.stringify(per), 'of', Object.keys(NPCS).length);
console.log('SIDES', SIDES.length, 'max lv', Math.max(...SIDES.map(s => s.lv[1])), 'again', SIDES.filter(s => s.again).length);
console.log('roads', W.roads ? W.roads.length : 0);
