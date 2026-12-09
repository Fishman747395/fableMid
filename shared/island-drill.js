// The drill line (numbers: config/drill.js): every kind of creature as a dummy, in a row on a yard of its own along
// the shore from where the game begins, and the place itself: Тихая Гавань's quay, where the ship from the trainee island lands her, where she comes into
// the world and rises after a fall, her car by her side.
//   drillLine(W)   once, as the island is built, last of all (it moves nothing the island laid before it):
//                  W.drill   {list: [{kind, lv, k, x, z, yaw}]: the dummies' places, for the page's names over them;
//                            gate: {x, z, yaw}: the yard's gate, off her way inland (DRILL.yard): the line and the
//                            test field (island-test-packs.js) stand before it}
//                  W.packs   + a pack of one dummy at each place (monsters.js: `dummy`), a layer of its own ('drill')
//                  W.begin, W.beginCar   where the game begins, and her car (map.js startOf, carStartOf); the start's
//                  place rises her there too (island-places.js W.riseAt)
//                  W.begin.fisher: where the Old Fisherman stands, by her arrival (the place 'quay')
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { DRILL } from './config/drill.js';
import { ISLE } from './config/island.js';
import { KITS } from './config/kits.js';
import { SPECIES, MON, TIERS } from './config/bestiary.js';
import { BANDS } from './config/progress.js';
import { freeSpot, isFree } from './map.js';
import { atan2, sin, cos } from './worldgen/det.js';

/** The kinds of the line, weakest first, then the three dragons: {kind, lv, k, hp}. */
export function drillKinds() {
  const kinds = Object.keys(SPECIES).filter(k => k !== 'dragon');
  kinds.sort((a, b) => TIERS.indexOf(SPECIES[a].tier) - TIERS.indexOf(SPECIES[b].tier) || SPECIES[a].hp - SPECIES[b].hp);
  return [...kinds.map(kind => ({ kind, lv: BANDS[SPECIES[kind].tier][0], k: 1, hp: 1 })), ...DRILL.dragons.map(d => ({ kind: 'dragon', ...d }))];
}

/** The drill line and the spawn, on the island W (after everything else is laid). */
export function drillLine(W) {
  // the quay: the landward end of the pier the zone's dress laid by the port (island-kit-plans.js pier), she looks inland
  const pier = W.kits && W.kits.sets.find(s => s.kind === 'pier' && s.at === ISLE.start.place), q = pier ? pier.q : 0, ox = [0, 1, 0, -1][q], oz = [1, 0, -1, 0][q]; // (the pier's way out to sea)
  const back = KITS.things.pier.w[1] + DRILL.quay;
  const S = pier ? { x: pier.x - ox * back, z: pier.z - oz * back, yaw: atan2(-ox, -oz) } : W.start;
  const fx = sin(S.yaw), fz = cos(S.yaw), rx = -cos(S.yaw), rz = sin(S.yaw); // (her look; her right)
  const at = freeSpot(W, S.x, S.z, 1, W.groundAt(S.x, S.z), 30) || S;
  W.begin = { x: at.x, z: at.z, yaw: S.yaw, name: W.start.name }; // (the start's place's name: Тихая Гавань)
  const car = freeSpot(W, at.x + rx * DRILL.car, at.z + rz * DRILL.car, 2.5, W.groundAt(at.x, at.z), 20) || at;
  // (her car looks at the way out: the nearest road, so that the first drive needs no turning round on the sand)
  const way = W.roadNear ? W.roadNear(car.x, car.z, DRILL.exit) : null;
  W.beginCar = { x: car.x, z: car.z, yaw: way ? atan2(way.x - car.x, way.z - car.z) : S.yaw };
  for (const s of W.sites || []) if (s.key === ISLE.start.place) s.rise = W.begin; // (by the port she rises where the game begins)
  const [fa, fr] = DRILL.fisher, man = freeSpot(W, at.x + fx * fa + rx * fr, at.z + fz * fa + rz * fr, 0.6, W.groundAt(at.x, at.z), 10) || at;
  W.begin.fisher = { x: man.x, z: man.z }; // (the Old Fisherman's place, named 'quay': quest-places.js, config/quests.js NPCS)

  // the yard's gate: off her way inland and out of her first look (DRILL.yard); the line stands before it as it would before her
  const gate = { x: at.x + fx * DRILL.yard.ahead + rx * DRILL.yard.right, z: at.z + fz * DRILL.yard.ahead + rz * DRILL.yard.right, yaw: S.yaw };
  // the line: from the gate's right to its left, each dummy on free, dry ground off the road, facing the gate
  const list = [];
  let along = -DRILL.gap; // (m to her left of the line's first point, where the last dummy's round ends)
  const x0 = gate.x + fx * DRILL.ahead + rx * DRILL.from, z0 = gate.z + fz * DRILL.ahead + rz * DRILL.from; // (its first point: DRILL.from m to her right of straight ahead; the line runs across her look, her own way through it left clear)
  for (const d of drillKinds()) {
    const r = SPECIES[d.kind].r * d.k;
    let s = along + DRILL.gap + r, x = 0, z = 0;
    for (let tries = 0; tries < 60; tries++, s += 1) {
      (x = x0 - rx * s), (z = z0 - rz * s);
      const g = W.groundAt(x, z);
      if (Math.abs(DRILL.from - s) < r + DRILL.way) continue; // (straight ahead of her: her way inland from the quay)
      if (isFree(W, x, z, r, g) && W.roadClear(x, z, r + 1) && !(W.waterAt(x, z) > g - 0.3)) break;
    }
    along = s + r;
    const yaw = atan2(gate.x - x, gate.z - z);
    list.push({ kind: d.kind, lv: d.lv, k: d.k, x, z, yaw });
    W.packs.push({ x, z, out: 0, city: 'drill', layer: 'drill', tier: SPECIES[d.kind].tier, kind: d.kind, size: 1, members: [], wait: 0, stand: yaw, lv: d.lv, k: d.k, hp: d.hp, respawn: Math.max(0.1, DRILL.back - MON.corpse), wake: DRILL.wake, dummy: true });
    W.clearVeg({ minX: x - r - 1, maxX: x + r + 1, minZ: z - r - 1, maxZ: z + r + 1 });
  }
  W.drill = { list, gate };
}
