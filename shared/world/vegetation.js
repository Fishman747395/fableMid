// Part of the world builder (shared/world.js): trees and rocks, per 64 m cell, made when asked for.
// Each step reads what the steps before it made from the context C and adds what the steps after it need.
import { MOUNTAIN } from '../config.js';
import { hash2, makeNoise, rng } from '../noise.js';
import { hyp } from './util.js';

// ================= vegetation: trees and rocks, per 64 m cell, on demand =================
export function vegetation(C) {
  const { W, edge, featsAt, rivGrid, riverAt, seed } = C;
  const VC = 64;
  // (more of everything, and in groves — thick here, a clearing there — so the open lands are not bare)
  const DENS = { fields: 0.2, hills: 0.32, forest: 0.8, swamp: 0.45, steppe: 0.3, mountains: 0.36, taiga: 0.75, canyon: 0.16, desert: 0.12, coast: 0.24 };
  const nGrove = makeNoise(seed * 7 + 21);
  const grove = (x, z) => Math.max(0.15, Math.min(2.4, 1 + 1.5 * nGrove(x / 170, z / 170) + 0.5 * nGrove(x / 47 + 9, z / 47 - 4)));
  const KINDS = {
    fields: [['oak', 0.5], ['birch', 0.14], ['pine', 0.16], ['shrub', 0.12], ['rock', 0.08]],
    hills: [['oak', 0.42], ['pine', 0.34], ['birch', 0.08], ['shrub', 0.06], ['rock', 0.1]],
    forest: [['pine', 0.78], ['oak', 0.19], ['rock', 0.03]],
    swamp: [['dead', 0.35], ['oak', 0.15], ['reed', 0.45], ['rock', 0.05]],
    steppe: [['shrub', 0.62], ['rock', 0.3], ['dead', 0.08]],
    mountains: [['pine', 0.5], ['rock', 0.38], ['shrub', 0.12]],
    taiga: [['pine', 0.6], ['birch', 0.3], ['rock', 0.07], ['shrub', 0.03]],
    canyon: [['rock', 0.55], ['shrub', 0.25], ['dead', 0.1], ['cactus', 0.1]],
    desert: [['cactus', 0.45], ['rock', 0.25], ['shrub', 0.2], ['dead', 0.1]],
    coast: [['palm', 0.5], ['shrub', 0.3], ['oak', 0.15], ['rock', 0.05]],
  };
  const vcache = new Map();
  const cleared = (x, z) => {
    for (const a of W.noVeg) if (x > a.minX && x < a.maxX && z > a.minZ && z < a.maxZ) return true;
    for (const f of featsAt(x, z)) {
      if (f.kind === 'stadium' && Math.abs(x - f.x) < f.hw + 14 && Math.abs(z - f.z) < f.hd + 14) return true;
      if (f.clearFn) {
        if (f.clearFn(x, z)) return true;
        continue;
      }
      if (f.clearBox) {
        if (Math.abs(x - f.x) < f.clearBox[0] && Math.abs(z - f.z) < f.clearBox[1]) return true;
        continue;
      }
      if (f.kind === 'mound' || !f.clear) continue;
      const d = f.square ? Math.max(Math.abs(x - f.x), Math.abs(z - f.z)) : hyp(x - f.x, z - f.z);
      if (d < f.clear) return true;
    }
    if (rivGrid.size && riverAt(x, z, 5)) return true; // nothing grows in a river
    return false;
  };
  W.vegCell = (ix, iz) => {
    const key = ix * 1000 + iz;
    let c = vcache.get(key);
    if (c) return c;
    if (vcache.size > 6000) vcache.clear();
    c = { objs: [], boxes: [] };
    vcache.set(key, c);
    if (Math.abs(ix * VC) > edge + VC || Math.abs(iz * VC) > edge + VC) return c;
    const r = rng(((hash2(ix, iz, seed * 31 + 7) * 4294967296) | 0) ^ 0x5bd1e995);
    for (let k = 0; k < 24; k++) {
      const x = (ix + r()) * VC, z = (iz + r()) * VC, roll = r(), pick = r(), sz = r(), rot = r();
      if (Math.abs(x) > edge - 4 || Math.abs(z) > edge - 4) continue;
      const land = W.biomeAt(x, z);
      if (roll >= (DENS[land] || 0) * grove(x, z)) continue;
      if (cleared(x, z) || !W.roadClear(x, z, 3)) continue;
      if ((land === 'coast' || land === 'desert') && W.heightAt(x, z) < 0.6) continue; // not in the sea
      // the mountain: nothing grows on a wall of rock or in the snow
      if (land === 'mountains' && (W.heightAt(x, z) > MOUNTAIN.snow - 25 || W.slopeAt(x, z).s > 0.55)) continue;
      let kind = 'oak', acc = 0;
      for (const [k2, p] of KINDS[land]) if (pick < (acc += p)) { kind = k2; break; }
      const s = kind === 'rock' ? 0.6 + sz * 1.7 : kind === 'shrub' ? 0.6 + sz * 0.6 : 0.8 + sz * 0.7;
      c.objs.push({ x, z, s, k: kind, rot: rot * 6.283 });
      // a rock is as high as its model (terrain.js): 0.56 of its size above the ground
      if (kind === 'rock') c.boxes.push({ minX: x - 0.675 * s, maxX: x + 0.675 * s, minZ: z - 0.675 * s, maxZ: z + 0.675 * s, small: s < 0.75, top: W.groundAt(x, z) + 0.56 * s });
      else if (kind !== 'shrub' && kind !== 'reed') c.boxes.push({ minX: x - 0.3 * s, maxX: x + 0.3 * s, minZ: z - 0.3 * s, maxZ: z + 0.3 * s, small: true }); // a trunk
    }
    return c;
  };
  W.VC = VC;
  // places built later (shared/gta/decor.js: the military base) clear their ground of trees and rocks: the cells already made there
  // are made again without them
  W.noVeg = [];
  W.clearVeg = a => {
    W.noVeg.push(a);
    for (let ix = Math.floor(a.minX / VC); ix <= Math.floor(a.maxX / VC); ix++) for (let iz = Math.floor(a.minZ / VC); iz <= Math.floor(a.maxZ / VC); iz++) vcache.delete(ix * 1000 + iz);
  };
  Object.assign(C, { VC, vcache });
}
