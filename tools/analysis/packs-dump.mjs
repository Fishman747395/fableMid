// ANALYSIS ONLY: the island's open-land packs as JSON (for tools/analysis/packs-map.py: a square of a land from above,
// before and after a change of the packs' density):  node tools/analysis/packs-dump.mjs > packs.json
import { ISLE } from '../../shared/config/island.js';
import { TIER } from '../../shared/config/bestiary.js';
import { buildIsland } from '../../shared/island.js';
const W = buildIsland(ISLE.seed);
const packs = W.packs.filter(p => p.y === undefined && !p.test && !p.dummy).map(p => ({ x: Math.round(p.x), z: Math.round(p.z), land: p.city, tier: p.tier, lv: p.lv, n: p.size || (TIER[p.tier].pack[0] + TIER[p.tier].pack[1]) / 2, layer: p.layer || '', lead: !!p.lead }));
const roads = W.roads.filter(r => !r.rail).map(r => ({ w: r.w, pts: r.pts.filter((_, i) => i % 3 === 0 || i === r.pts.length - 1).map(([x, z]) => [Math.round(x), Math.round(z)]) }));
console.log(JSON.stringify({ packs, roads, sites: W.sites.map(s => ({ x: s.x, z: s.z, r: s.r, name: s.name })) }));
