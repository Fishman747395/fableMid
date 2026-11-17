// The island's ways into the dungeons (island.js buildIsland). The six dungeons are the game's own (MID's plans, laid
// by shared/world/dungeon.js; played by shared/dungeons.js; numbers config/dungeon.js): here they lie past the island's
// east edge, out at sea (ISLE.dens), and each one's way in stands at its door of the plan (the generator's G.places of
// kind 'door': by the keep in Берег Надежды, in the canyons' mines, ... the last two at the half-ring's inner foot), looking at the road
// that leads to it; the way out brings her back beside the door.
// The portal to Warsaw stands at its place too, its way not open yet.
//   W.dungeons, W.portals, W.dunAt   as on the old map (world/dungeon.js), which also wraps the ground, the zones and
//                                    the world's edge for them; the island's own water is wrapped here
// Plain functions of the generated world: no DOM, no three.js, no Math.random, no clock.
import { dungeons } from './world/dungeon.js';
import { DUNGEONS, DUNGEON } from './config/dungeon.js';
import { ISLE } from './config/island.js';
import { atan2 } from './worldgen/det.js';

/** Lays the dungeons for the island W and stands their doors at the plan's places. After the map has its walls and its zones. */
export function doors(W, G) {
  const row = DUNGEONS.map(cfg => {
    const p = G.places.find(q => q.kind === 'door' && q.key === cfg.key);
    if (!p) throw new Error('the plan has no door for the dungeon ' + cfg.key);
    // it looks at its road (she comes out towards it); a door on the road's very end looks back along the road
    const by = W.roadNear(p.x, p.z, 80);
    let yaw = 0;
    if (by && by.d > 3) yaw = atan2(by.x - p.x, by.z - p.z);
    else if (by) {
      const on = k => { const q = W.roadNear(p.x + by.tx * k, p.z + by.tz * k, 6); return !!q && q.d < 3; };
      yaw = on(12) || !on(-12) ? atan2(by.tx, by.tz) : atan2(-by.tx, -by.tz);
    }
    return { x: p.x, z: p.z, yaw };
  });
  dungeons({ W, solids: W.solids }, { x0: ISLE.dens.x0, row });
  // The portal to Warsaw, by Порт Рассвет: its stone stands at the plan's place, and its way is not open yet (Warsaw
  // is not built past the island's edge): a ring that takes her nowhere and tells her so (dungeons.js `closed`).
  const P = G.places.find(q => q.kind === 'portal');
  if (P) {
    const by = W.roadNear(P.x, P.z, 80), yaw = by && by.d > 3 ? atan2(by.x - P.x, by.z - P.z) : 0;
    W.portals.push({ id: P.key + '_in', dun: P.key, name: P.name, sub: `ур. ${P.lv[0]}–${P.lv[1]}`, lv: P.lv, x: P.x, z: P.z, y: W.groundAt(P.x, P.z), r: DUNGEON.r, yaw, closed: true });
    W.clearVeg({ minX: P.x - 10, maxX: P.x + 10, minZ: P.z - 10, maxZ: P.z + 10 });
  }
  // (the island's own question besides the old map's: no water in a dungeon)
  const waterAt = W.waterAt;
  W.waterAt = (x, z) => (W.dunAt(x, z) ? -Infinity : waterAt(x, z));
}
