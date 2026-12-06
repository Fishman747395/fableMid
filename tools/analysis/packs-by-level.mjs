// ANALYSIS ONLY: how many packs (and creatures) of the island are worth hunting at a level: a pack's level within
// [-3, +2] of hers (under that a kill gives < 70 % of its experience, over it the bots do not dare), in the lands
// her level has opened (BANDS); and the most kills a minute the world can give her there if she were alone and
// killed each pack the moment it came back (creatures / the tier's respawn).
import { ISLE } from '../../shared/config/island.js';
import { BANDS } from '../../shared/config/progress.js';
import { TIER, SPECIES } from '../../shared/config/bestiary.js';
import { buildIsland } from '../../shared/island.js';
import { beastOf } from '../../shared/subs.js';
const W = buildIsland(ISLE.seed);
const packs = W.packs.filter(p => p.y === undefined && !p.test && !p.dummy);
const sizeOf = p => p.size || p.n || (TIER[p.tier] ? (TIER[p.tier].pack[0] + TIER[p.tier].pack[1]) / 2 : 1);
console.log('packs of the island (no test line, no dungeon):', packs.length, ' creatures ~', Math.round(packs.reduce((a, p) => a + sizeOf(p), 0)));
console.log('lvl  packs[-3..+2]  creatures  kinds  most kills/min (alone, perfect)  packs of exactly her level');
for (const l of [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 62, 65, 70, 75, 80, 85, 90, 95, 100]) {
  const mine = packs.filter(p => p.lv >= l - 3 && p.lv <= l + 2 && l >= BANDS[beastOf(p.kind, p.sub).tier || SPECIES[p.kind].tier][0]);
  const n = mine.reduce((a, p) => a + sizeOf(p), 0), rate = mine.reduce((a, p) => a + sizeOf(p) / ((p.respawn || TIER[beastOf(p.kind, p.sub).tier || p.tier].respawn) / 60), 0);
  console.log(String(l).padStart(3), String(mine.length).padStart(9), String(Math.round(n)).padStart(12), String(new Set(mine.map(p => p.kind + (p.sub ? ':' + p.sub : ''))).size).padStart(7), rate.toFixed(1).padStart(14), String(packs.filter(p => p.lv === l).length).padStart(24));
}
