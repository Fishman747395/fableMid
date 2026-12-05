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
  const at = W.drill.gate, fx = sin(at.yaw), fz = cos(at.yaw), rx = -cos(at.yaw), rz = sin(at.yaw); // (the yard's gate: the look inland from it; its right)
  const list = testKinds();
  // (room as a pack of the land has: no wall that stops a creature within its spread and stroll, island-packs.js)
  // (and none on the place by the road where a risen heroine and her car stand, W.start: a pack there held her in its midst)
  const ok = (x, z) => [W.start, W.carStart].every(q => !q || (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z) > T.start * T.start) && isFree(W, x, z, T.room, W.groundAt(x, z)) && W.roadClear(x, z, T.room) && !(W.waterAt(x, z) > W.groundAt(x, z) - 0.3) && !W.col.resolve({ x, z }, WILDS.clear + 0.5);
  // the field's packs with its grid moved `shift` m to her right: each at the free place nearest its own (null: no room there)
  const fieldAt = shift => list.map((d, i) => {
    const col = i % T.cols, row = Math.floor(i / T.cols), across = (col - (T.cols - 1) / 2) * T.gap + shift, along = DRILL.ahead + T.ahead + row * T.gap;
    const x0 = at.x + fx * along + rx * across, z0 = at.z + fz * along + rz * across;
    for (let r = 0; r <= T.gap / 3; r += 2)
      for (let a = 0, n = Math.max(1, Math.round(r * 3)); a < n; a++) {
        const x = x0 + r * cos((a / n) * 2 * Math.PI), z = z0 + r * sin((a / n) * 2 * Math.PI);
        if (ok(x, z)) return { x, z };
      }
    return null; // (that kind is left out of the field rather than stood by a wall or in the sea)
  });
  // (straight before her if every pack has room there; else beside it, as near as all have room: by the quay stand the port's houses and its road)
  let best = /** @type {({x: number, z: number} | null)[]} */ ([]), most = -1;
  for (const shift of T.shift) {
    const field = fieldAt(shift), n = field.filter(Boolean).length;
    if (n > most) (best = field), (most = n);
    if (n === list.length) break;
  }
  list.forEach((d, i) => {
    const p = best[i];
    if (p) W.packs.push({ x: p.x, z: p.z, out: 0, city: 'test', layer: 'test', tier: T.tier, kind: d.kind, ...(d.sub ? { sub: d.sub } : {}), size: T.size, members: [], wait: 0, lv: T.lv, respawn: T.respawn, test: true });
  });
}
