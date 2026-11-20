// The tasks of the first zone's stops (shared/island-stops.js; the side tasks' system: shared/side-quests.js, its
// words: client/stop-words.js): the hosts of the first STOP.hosts inns along the roads, and the miller nearest each.
// A host sends her to the stops nearest his inn (W.stopLinks: 'inn-1.camp' is the camp by the first inn): to break
// a bandits' camp, then to bring back what the orcs took; to bring the seal from the ruin on the hill; to look from
// the watchtower. His miller: flour to take to the inn, the stone circle to find. Appended to NPCS and SIDES by
// config/quests.js (a task's place on the wire is its place in SIDES: these come last).
import { STOP } from './stops.js';

/** @type {Record<string, any>} */
export const STOP_NPCS = {};
/** @type {any[]} */
export const STOP_SIDES = [];
const LV = [1, 20]; // (the land's own level is its creatures': a camp's pack is of the level of where it stands)
for (let i = 1; i <= STOP.hosts; i++) {
  const inn = `inn-${i}`, host = `host${i}`, miller = `miller${i}`;
  STOP_NPCS[host] = { at: inn, room: 2, far: 16, r: 0.45 };
  STOP_NPCS[miller] = { at: `${inn}.mill`, room: 1.6, far: 16, r: 0.45 };
  STOP_SIDES.push(
    { id: `st-camp${i}`, by: host, lv: LV, kill: [...new Set([STOP.camp.kind, ...Object.values(STOP.camp.kinds)])], n: STOP.camp.kill, near: `${inn}.camp`, r: 90, xp: 0.8 },
    { id: `st-chest${i}`, by: host, after: [`st-camp${i}`], lv: LV, bring: `${inn}.camp`, xp: 0.6, thing: 2 },
    { id: `st-keep${i}`, by: host, lv: LV, bring: `${inn}.keep`, xp: 0.7 },
    { id: `st-view${i}`, by: host, lv: LV, find: `${inn}.tower`, r: 16, xp: 0.5 },
    { id: `st-flour${i}`, by: miller, to: host, lv: LV, xp: 0.5 },
    { id: `st-circle${i}`, by: miller, lv: LV, find: `${inn}.shrine`, r: 14, xp: 0.5 },
  );
}
