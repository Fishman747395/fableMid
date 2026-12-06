// ANALYSIS ONLY: how far, by the roads, each town is from where every session begins (W.start: a save keeps no
// place), and the minutes of it at the game's driver's top speed (AUTOPILOT.drive.speed) and at a run (HERO.run).
import { ISLE } from '../../shared/config/island.js';
import { HERO } from '../../shared/config/core.js';
import { AUTOPILOT as A } from '../../shared/config/autopilot.js';
import { buildIsland } from '../../shared/island.js';
import { nearestRoad, route } from '../../shared/autopilot-drive.js';
import { landOf } from '../../shared/autobattle-safe.js';
const W = buildIsland(ISLE.seed), from = nearestRoad(W, W.start.x, W.start.z, 2000);
console.log('hero run m/s:', HERO.run ?? HERO.speed, ' driver top m/s:', A.drive.speed, ' start:', W.start.name);
console.log('place                     land     straight km  road km  car min (top speed)  run min');
for (const s of W.sites) {
  if (!['hub', 'town', 'start', 'camp'].includes(s.kind)) continue;
  const to = nearestRoad(W, s.x, s.z, 2000), r = from && to && route(W, from, to), L = landOf(W, s.x, s.z);
  const straight = Math.hypot(s.x - W.start.x, s.z - W.start.z);
  console.log(s.name.padEnd(25), (L ? L.key : '-').padEnd(8), (straight / 1000).toFixed(1).padStart(8), r ? (r.len / 1000).toFixed(1).padStart(10) : '   no way', r ? (r.len / A.drive.speed / 60).toFixed(1).padStart(12) : '', r ? (r.len / (HERO.run ?? 10) / 60).toFixed(1).padStart(16) : '');
}
