// The island's places before the dungeons' doors (island.js buildIsland). The six dungeons (MID's plans) are the deep
// map's, not the island's: it lays none of its own (W.dungeons stays empty); their doors stand last of all, where
// W.dunDoors says (map-ways.js deepWays). The portal to Warsaw stands at the plan's place if the plan has one (the
// generator's G.places of kind 'portal'), its way not open yet.
//   W.dunDoors   {bobr, wars, minsk, msk, kiev, throne}: each {x, z, y, yaw}, where she stands to enter, facing the door
// Plain functions of the generated world: no DOM, no three.js, no Math.random, no clock.
import { DUNGEONS, DUNGEON } from './config/dungeon.js';
import { ISLE } from './config/island.js';
import { atan2, sin, cos } from './worldgen/det.js';

/** Names where she stands before each dungeon's door of the plan; stands the portal to Warsaw at the plan's place. After the map has its walls and its zones. */
export function doors(W, G) {
  // each door of the plan looks at its road (she comes out towards it); a door on the road's very end looks back along it
  const row = DUNGEONS.map(cfg => {
    const p = G.places.find(q => q.kind === 'door' && q.key === cfg.key);
    if (!p) throw new Error('the plan has no door for the dungeon ' + cfg.key);
    const by = W.roadNear(p.x, p.z, 80);
    let yaw = 0;
    if (by && by.d > 3) yaw = atan2(by.x - p.x, by.z - p.z);
    else if (by) {
      const on = k => { const q = W.roadNear(p.x + by.tx * k, p.z + by.tz * k, 6); return !!q && q.d < 3; };
      yaw = on(12) || !on(-12) ? atan2(by.tx, by.tz) : atan2(-by.tx, -by.tz);
    }
    return { x: p.x, z: p.z, yaw };
  });
  // The portal to Warsaw: its stone stands at the plan's place, and its way is not open yet (Warsaw is not built past
  // the island's edge): a ring that takes her nowhere and tells her so (dungeons.js `closed`).
  const P = G.places.find(q => q.kind === 'portal');
  if (P) {
    const by = W.roadNear(P.x, P.z, 80), yaw = by && by.d > 3 ? atan2(by.x - P.x, by.z - P.z) : 0;
    W.portals.push({ id: P.key + '_in', dun: P.key, name: P.name, sub: `ур. ${P.lv[0]}–${P.lv[1]}`, lv: P.lv, x: P.x, z: P.z, y: W.groundAt(P.x, P.z), r: DUNGEON.r, yaw, closed: true });
    W.clearVeg({ minX: P.x - 10, maxX: P.x + 10, minZ: P.z - 10, maxZ: P.z + 10 });
  }
  // Where she stands before each dungeon's door, for the deep map's doors (map-ways.js deepWays, as W.mine for the
  // mine's): at the plan's place, facing the door: up the hillside where it stands in one (a rock's face), else with her
  // back to its road. The ground behind the door is cleared of plants for the door's own things (D.room m deep).
  const D = ISLE.dens;
  W.dunDoors = {};
  DUNGEONS.forEach((cfg, i) => {
    const q = row[i], up = (dx, dz) => W.heightAt(q.x + dx, q.z + dz), gx = up(D.feel, 0) - up(-D.feel, 0), gz = up(0, D.feel) - up(0, -D.feel);
    const yaw = Math.sqrt(gx * gx + gz * gz) / (2 * D.feel) > D.face ? atan2(gx, gz) : q.yaw + Math.PI;
    W.dunDoors[cfg.key] = { x: q.x, z: q.z, y: W.groundAt(q.x, q.z), yaw };
    const bx = q.x + sin(yaw) * D.room / 2, bz = q.z + cos(yaw) * D.room / 2;
    W.clearVeg({ minX: bx - D.room, maxX: bx + D.room, minZ: bz - D.room, maxZ: bz + D.room });
  });
}
