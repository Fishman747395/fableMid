// The test field (numbers: config/test-packs.js): a live pack of every kind and sort of creature, in a grid past the
// drill line, by where the game begins.
//   testPacks(W)   once, as the island is built, after drillLine (it stands where the drill line looks):
//                  W.packs   + a pack at each place, a layer of its own ('test'): its creatures count as TEST_PACKS.tier
//                            (monsters.js fill: `test`), so every level sees them, and they are as weak as that tier's
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { TEST_PACKS } from './config/test-packs.js';
import { DRILL } from './config/drill.js';
import { SPECIES, SUBS, TIERS, WILDS } from './config/bestiary.js';
import { isFree } from './map.js';
import { sin, cos } from './worldgen/det.js';

/** Every kind and every sort, weakest tier first. @returns {{kind: string, sub?: string}[]} */
export function testKinds() {
  const kinds = Object.keys(SPECIES).sort((a, b) => TIERS.indexOf(SPECIES[a].tier) - TIERS.indexOf(SPECIES[b].tier) || SPECIES[a].hp - SPECIES[b].hp);
  return kinds.flatMap(kind => [{ kind, sub: undefined }, ...Object.keys(SUBS[kind] || {}).map(sub => ({ kind, sub }))]);
}

/** The test field on the island W (after the drill line). */
export function testPacks(W) {
  const T = TEST_PACKS;
  if (!T.on || !W.begin) return;
  const at = W.begin, fx = sin(at.yaw), fz = cos(at.yaw), rx = -cos(at.yaw), rz = sin(at.yaw); // (her look; her right)
  const list = testKinds();
  list.forEach((d, i) => {
    const col = i % T.cols, row = Math.floor(i / T.cols), across = (col - (T.cols - 1) / 2) * T.gap, along = DRILL.ahead + T.ahead + row * T.gap;
    const x0 = at.x + fx * along + rx * across, z0 = at.z + fz * along + rz * across;
    // (room as a pack of the land has: no wall that stops a creature within its spread and stroll, island-packs.js)
    const ok = (x, z) => isFree(W, x, z, T.room, W.groundAt(x, z)) && W.roadClear(x, z, T.room) && !(W.waterAt(x, z) > W.groundAt(x, z) - 0.3) && !W.col.resolve({ x, z }, WILDS.clear + 0.5);
    let p = null;
    for (let r = 0; r <= T.gap / 3 && !p; r += 2)
      for (let a = 0, n = Math.max(1, Math.round(r * 3)); a < n && !p; a++) {
        const x = x0 + r * cos((a / n) * 2 * Math.PI), z = z0 + r * sin((a / n) * 2 * Math.PI);
        if (ok(x, z)) p = { x, z };
      }
    if (!p) return; // (no room there: that kind is left out of the field rather than stood by a wall or in the sea)
    W.packs.push({ x: p.x, z: p.z, out: 0, city: 'test', layer: 'test', tier: T.tier, kind: d.kind, ...(d.sub ? { sub: d.sub } : {}), size: T.size, members: [], wait: 0, lv: T.lv, respawn: T.respawn, test: true });
  });
}
