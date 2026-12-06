// ANALYSIS ONLY: what one step of a heroine's game costs by where she stands (a game alone, nothing pressed):
// ms a step, mean of 3000 steps after 600 to settle. The server steps one such game a player (shared/rivals.js arena
// has no street and no packs of its own: there the herd is the room's; this is the game alone).
import { ISLE } from '../../shared/config/island.js';
import { buildIsland } from '../../shared/island.js';
import { Sim, NO_INPUT } from '../../shared/sim.js';
import { setClass } from '../../shared/classes.js';
import { setLevel } from '../../shared/progress.js';
const W = buildIsland(ISLE.seed);
const at = [['quay (hope)', W.start.x, W.start.z, 7], ['Город Надежды', 0, 3034, 12], ['woods', 2206, 874, 22], ['ice', -1299, -2496, 48], ['crags', 2101, -3173, 55], ['heart', 108, -3620, 80], ['rift', 87, -3371, 62], ['rim', 521, -3502, 62]];
for (const [name, x, z, lvl] of at) {
  const sim = new Sim(W);
  sim.levels = true; sim.drops.on = sim.roadEvents.on = true;
  setClass(sim, 'archer'); sim.quests.begin(); setLevel(sim, lvl);
  Object.assign(sim.hero, { x, z, y: W.surfaceAt(x, z) + 0.05, safe: 1e9 });
  for (let i = 0; i < 600; i++) sim.step(NO_INPUT);
  const t = performance.now();
  for (let i = 0; i < 3000; i++) sim.step(NO_INPUT);
  console.log(name.padEnd(16), ((performance.now() - t) / 3000).toFixed(3), 'ms a step; creatures awake', sim.monsters.list ? sim.monsters.list.filter(m => !m.dead && !m.gone).length : '?');
}
