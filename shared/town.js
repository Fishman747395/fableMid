// The half-abandoned town by Город Надежды (config/town.js TOWN; road map stage 2.3): blocks of concrete shells round a
// plaza, its outer blocks a hunt, its core alive. Four steps of island.js buildIsland, as the villas' (villas.js):
//   townLot     after the places' lots, before a height is asked of the mesh: where it stands (the nearest good
//               ground to the start's village), its plan, its lot levelled into the land (W.lotCut)
//   townWalls   once the map has its walls: every part of every building (town-parts.js) and every heap of rubble a
//               box of W.solids, at the world's heights; no tree there (W.clearVeg)
//   townPacks   after the villas' packs (the glens' are the last): the outer blocks' packs, in their streets and yards and inside their houses
//   townSpots   asked by chests.js: the chests' places in a square of the map that holds a part of the town
//   W.town      {name, x, z, y: its level, r, cell, plaza: [x0, z0, x1, z1], core: [{key, x, y, z}]: where the living
//               will stand (the next slice's), blocks: [{i, j, ring, plan, rect, houses: [n of `houses`]}],
//               houses: [{x0, z0, x1, z1, n, along, front, kind, broken, seed, block, ring}], parts: [{kind, x0, z0,
//               x1, z1, y0, y1, house}]: every box, m over its level (the page draws them: client/town-view.js)}
// The town is a place of the map (island.js: W.placeBy, W.zoneAt 'village' there): no forest, kit, thing of the land
// or pack of the land's stands in it; its own packs are laid here. Its creatures keep to the ground storeys and the
// streets (a creature goes straight at its foe and slides along walls: monsters.js goTo); its floors above, its roofs
// and its chests are hers. Plain functions of the map: no DOM, no three.js, no Math.random, no clock; its luck is a
// stream of its own (W.seed ^ SALT).
import { TOWN as T } from './config/town.js';
import { ISLE } from './config/island.js';
import { DRILL } from './config/drill.js';
import { LANDS } from './config/worldgen.js';
import { SPECIES } from './config/bestiary.js';
import { partsOf, frameOf, floorOf, leastLen, roofed, doorOf } from './town-parts.js';
import { levelsOf, shooterOf } from './island-packs.js';
import { levelIn } from './progress.js';
import { isFree } from './map.js';
import { rng } from './noise.js';
import { hypot } from './worldgen/det.js';

const SALT = 0x70e2a;
const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const pickOf = (shares, r) => {
  const keys = Object.keys(shares);
  let roll = r * keys.reduce((a, k) => a + shares[k], 0);
  return keys.find(k => (roll -= shares[k]) < 0) || keys[keys.length - 1];
};

/** Where the town stands, its plan, its lot levelled into the land. After the places' lots (W.sites, W.villas, W.glens). */
export function townLot(W, G) {
  W.town = null;
  const home = W.sites.find(s => s.key === ISLE.start.place);
  if (!T.on || !home) return;
  const F = T.find, S = DRILL.spawn, R = T.r + T.fade, g = G.g, n = g.n, at = v => Math.max(0, Math.min(n - 1, Math.round((v + g.half) / g.cell)));
  const others = [...W.sites.filter(s => s !== home).map(s => ({ x: s.x, z: s.z, r: s.r + F.site })), ...(W.villas || []).map(v => ({ x: v.x, z: v.z, r: v.r + F.site })),
    ...(W.glens || []).map(q => ({ x: q.x, z: q.z, r: q.len / 2 + F.site })), ...(W.nooks || []).map(q => ({ x: q.x, z: q.z, r: (q.r || 20) + F.site })),
    ...(G.stops || []).map(s => ({ x: s.x, z: s.z, r: 60 + F.stop })), ...(G.pois || []).map(p => ({ x: p.x, z: p.z, r: 20 })),
    ...F.drill.map(([right, ahead, r]) => ({ x: S.x - Math.cos(S.yaw) * right + Math.sin(S.yaw) * ahead, z: S.z + Math.sin(S.yaw) * right + Math.cos(S.yaw) * ahead, r }))];
  // the land round the village once, on a grid of `sample` m: its heights, and where a town may not be (water, a
  // road, the forest); a town's ground is read off it
  const E = F.to + R, m = Math.ceil((2 * E) / F.sample) + 1, gx = home.x - E, gz = home.z - E, hs = new Float32Array(m * m), bad = new Uint8Array(m * m);
  for (let k = 0; k < m; k++)
    for (let i = 0; i < m; i++) {
      const x = gx + i * F.sample, z = gz + k * F.sample, h = (hs[i + k * m] = W.heightAt(x, z));
      bad[i + k * m] = W.seaAt(x, z) || W.waterAt(x, z) > h - 0.5 || G.forest[at(x) + at(z) * n] / 255 > F.wood || !W.roadClear(x, z, F.road) ? 1 : 0;
    }
  const disc = [], q = Math.floor(R / F.sample);
  for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) if (a * a + b * b <= q * q) disc.push(a + b * m);
  // the ground under a town at the grid's point (i, k): the range of its heights and their mean, or null where it may not stand
  const ground = (i, k) => {
    const x = gx + i * F.sample, z = gz + k * F.sample;
    if (i < q || k < q || i >= m - q || k >= m - q || others.some(o => hypot(o.x - x, o.z - z) < o.r + T.r)) return null;
    let lo = Infinity, hi = -Infinity, sum = 0;
    for (const o of disc) {
      const c = i + k * m + o, h = hs[c];
      if (bad[c]) return null;
      (lo = Math.min(lo, h)), (hi = Math.max(hi, h)), (sum += h);
      if (hi - lo > F.level) return null;
    }
    return { range: hi - lo, y: sum / disc.length };
  };
  let best = null;
  const step = Math.max(1, Math.round(F.pace / F.sample));
  for (let k = 0; k < m; k += step)
    for (let i = 0; i < m; i += step) {
      const x = gx + i * F.sample, z = gz + k * F.sample, d = hypot(x - home.x, z - home.z), score0 = d / F.far;
      if (d < F.from || d > F.to || (best && score0 >= best.score)) continue; // (no range under 0: no better one this far)
      const g0 = ground(i, k);
      if (g0 && (!best || g0.range + score0 < best.score)) best = { x: Math.round(x), z: Math.round(z), y: Math.round(g0.y * 100) / 100, score: g0.range + score0 };
    }
  if (!best) return;
  const luck = rng((W.seed ^ SALT) >>> 0);
  const town = (W.town = { name: T.name, x: best.x, z: best.z, y: best.y, r: T.r, cell: T.cell, plaza: null, core: [], blocks: [], houses: [], parts: [] });
  plan(town, luck);
  // (the lot in the land, as a place's: level inside its round, meeting the land over `fade` m past it)
  const cut = W.lotCut;
  W.lotCut = (x, z, h) => {
    const dx = x - town.x, dz = z - town.z;
    if (dx > R || dx < -R || dz > R || dz < -R) return cut(x, z, h);
    const dd = Math.sqrt(dx * dx + dz * dz);
    return dd < R ? h + (town.y - h) * smooth((R - dd) / T.fade) : cut(x, z, h);
  };
}

// ---- the plan: its blocks and their houses
// A plan of a block: its houses as rects of the block's own frame (a block B m a side, x east, z south), each along x
// or z, its face at the far (+1) or near (-1) edge across its length; `u` m of its length, `d` of its depth.
const PLANS = {
  two: (B, R) => {
    const d1 = 10 + Math.round(R() * 2), d2 = 9 + Math.round(R() * 2), l2 = Math.round(16 + R() * (B - 16)), o2 = Math.round(R() * (B - l2));
    return [{ r: [0, 0, B, d1], along: 'x', front: -1 }, { r: [o2, B - d2, o2 + l2, B], along: 'x', front: 1 }];
  },
  ell: (B, R) => {
    const d1 = 10 + Math.round(R() * 2), d2 = 9 + Math.round(R() * 2);
    return [{ r: [0, 0, B, d1], along: 'x', front: -1 }, { r: [0, d1, d2, B], along: 'z', front: -1 }];
  },
  tower: (B, R) => {
    const l = 16 + Math.round(R() * 3), d = 12 + Math.round(R() * 2), o = Math.round(R() * (B - l)), p = Math.round(R() * (B - d));
    return [{ r: [o, p, o + l, p + d], along: 'x', front: R() < 0.5 ? 1 : -1 }];
  },
  frame: (B, R) => {
    const l = 18 + Math.round(R() * 4), d = 12 + Math.round(R() * 2), o = Math.round(R() * (B - l)), p = Math.round(R() * (B - d));
    return [{ r: [o, p, o + l, p + d], along: 'x', front: 1 }];
  },
  ruin: (B, R) => {
    const d1 = 10 + Math.round(R() * 2), l1 = Math.round(18 + R() * (B - 18));
    return [{ r: [0, 0, l1, d1], along: 'x', front: -1 }];
  },
};

function plan(town, R) {
  const G = T.grid, B = T.cell - T.street, half = (G - 1) / 2;
  for (let j = 0; j < G; j++)
    for (let i = 0; i < G; i++) {
      const ring = Math.max(Math.abs(i - half), Math.abs(j - half));
      if (ring === half && Math.abs(i - half) === half && Math.abs(j - half) === half) continue; // (the corners: a round town)
      const cx = town.x + (i - half) * T.cell, cz = town.z + (j - half) * T.cell, x0 = cx - B / 2, z0 = cz - B / 2;
      if (!ring) {
        town.plaza = [cx - T.cell / 2, cz - T.cell / 2, cx + T.cell / 2, cz + T.cell / 2];
        town.core = T.core.map(([key, a, b]) => ({ key, x: cx + a, y: town.y, z: cz + b }));
        town.blocks.push({ i, j, ring, plan: 'plaza', rect: [x0, z0, x0 + B, z0 + B], houses: [] });
        continue;
      }
      const name = pickOf(T.plans[ring], R()), block = { i, j, ring, plan: name, rect: [x0, z0, x0 + B, z0 + B], houses: /** @type {number[]} */ ([]) };
      // (the block's plan, turned by flips of its own frame: its houses on any of its sides)
      const fx = R() < 0.5, fz = R() < 0.5, swap = R() < 0.5;
      for (const h of PLANS[name](B, R)) {
        let [a0, b0, a1, b1] = h.r, along = h.along, front = h.front;
        if (swap) ([a0, b0, a1, b1] = [b0, a0, b1, a1]), (along = along === 'x' ? 'z' : 'x');
        // (a flip across the house's depth turns its face round; one along its length does not)
        if (fx) ([a0, a1] = [B - a1, B - a0]), along === 'z' && (front = -front);
        if (fz) ([b0, b1] = [B - b1, B - b0]), along === 'x' && (front = -front);
        const len = along === 'x' ? a1 - a0 : b1 - b0;
        if (len < leastLen()) continue;
        const kind = name === 'frame' ? 'frame' : name === 'ruin' ? 'ruin' : 'shell', S = T.storeys, span = S[name] || S[ring];
        const house = { x0: x0 + a0, z0: z0 + b0, x1: x0 + a1, z1: z0 + b1, n: span[0] + Math.floor(R() * (span[1] - span[0] + 1)), along, front, kind, broken: ring === 2 && kind !== 'frame' && R() < 0.6 ? T.broken : 0, seed: Math.floor(R() * 4294967296), block: town.blocks.length, ring };
        block.houses.push(town.houses.push(house) - 1);
      }
      town.blocks.push(block);
    }
}

/** The town's walls, floors, stairs and rubble into W.solids. Once the map has its walls. */
export function townWalls(W) {
  const town = W.town;
  if (!town) return;
  const R = rng((W.seed ^ SALT ^ 0x51) >>> 0), parts = town.parts;
  town.houses.forEach((h, i) => {
    for (const p of partsOf(h)) parts.push({ ...p, house: i });
  });
  // ---- the outer blocks' rubble and burnt-out cars: in their yards and streets, off the houses and their doors
  const RB = T.rubble, B = T.cell - T.street;
  const doors = town.houses.flatMap(h => frameOf(h).doors.map(d => doorOf(h, d)[1]));
  const clear = (x0, z0, x1, z1) =>
    town.houses.every(h => x1 < h.x0 - 1 || x0 > h.x1 + 1 || z1 < h.z0 - 1 || z0 > h.z1 + 1) && doors.every(([x, z]) => hypot(Math.max(x0, Math.min(x, x1)) - x, Math.max(z0, Math.min(z, z1)) - z) > RB.door) &&
    parts.every(p => p.house !== undefined || x1 < p.x0 - 1.5 || x0 > p.x1 + 1.5 || z1 < p.z0 - 1.5 || z0 > p.z1 + 1.5);
  for (const b of town.blocks) {
    if (b.ring < 2) continue;
    const [x0, z0] = b.rect, n = RB.n[0] + Math.floor(R() * (RB.n[1] - RB.n[0] + 1));
    for (let k = 0, put = 0; k < 20 && put < n; k++) {
      const s = RB.size[0] + R() * (RB.size[1] - RB.size[0]), w = RB.size[0] + R() * (RB.size[1] - RB.size[0]), h = RB.h[0] + R() * (RB.h[1] - RB.h[0]);
      const x = x0 - T.street / 2 + R() * (B + T.street - s), z = z0 - T.street / 2 + R() * (B + T.street - w);
      if (clear(x, z, x + s, z + w)) parts.push({ kind: 'rubble', x0: x, z0: z, x1: x + s, z1: z + w, y0: 0, y1: Math.round(h * 100) / 100 }), put++;
    }
    // (a car in the street by the block, along it)
    for (let k = 0, put = 0; k < 8 && put < RB.car.n; k++) {
      const side = Math.floor(R() * 4), along = R() * (B - RB.car.l), C = RB.car, mid = T.street / 2 - C.w / 2 - 1.5 + R() * 3;
      const [cx0, cz0, cx1, cz1] = side === 0 ? [x0 + along, z0 - mid - C.w, x0 + along + C.l, z0 - mid] : side === 1 ? [x0 + along, z0 + B + mid, x0 + along + C.l, z0 + B + mid + C.w] : side === 2 ? [x0 - mid - C.w, z0 + along, x0 - mid, z0 + along + C.l] : [x0 + B + mid, z0 + along, x0 + B + mid + C.w, z0 + along + C.l];
      if (clear(cx0, cz0, cx1, cz1)) parts.push({ kind: 'car', x0: cx0, z0: cz0, x1: cx1, z1: cz1, y0: 0, y1: C.h }), put++;
    }
  }
  // ---- the plaza's plinth
  const [px0, pz0, px1, pz1] = town.plaza, P = T.plinth, mx = (px0 + px1) / 2, mz = (pz0 + pz1) / 2;
  parts.push({ kind: 'plinth', x0: mx - P.side / 2, z0: mz - P.side / 2, x1: mx + P.side / 2, z1: mz + P.side / 2, y0: 0, y1: P.h });
  // ---- every part a box of the map at the world's heights: what stands on the ground from the ground up, what is higher hangs
  for (const p of parts) {
    const box = { minX: p.x0, maxX: p.x1, minZ: p.z0, maxZ: p.z1, top: town.y + p.y1, small: p.kind === 'post', town: true };
    if (p.y0 > 0) box.base = town.y + p.y0;
    W.solids.add(box);
  }
  // (no plant of the map on its paving: its round as a cross of three rects)
  for (const [a, b] of [[1, 0.72], [0.72, 1], [0.86, 0.86]]) W.clearVeg({ minX: town.x - T.r * a, maxX: town.x + T.r * a, minZ: town.z - T.r * b, maxZ: town.z + T.r * b });
}

/** The house a point is in (inside its rect), or null. @param W @param {number} x @param {number} z */
export function houseAt(W, x, z) {
  const town = W.town;
  if (!town || hypot(x - town.x, z - town.z) > town.r) return null;
  return town.houses.find(h => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1) || null;
}

/**
 * The outer blocks' packs (W.packs, layer 'town'; after the villas': no pack laid before them gets other numbers): one
 * in each outer block's yard or street, one inside the ground storey of each of its houses (a frame's ground is
 * open: its pack is a yard's). None within TOWN.quiet m of the plaza's middle: the core is alive.
 */
export function townPacks(W, G) {
  const town = W.town;
  if (!town) return;
  const levelOf = levelsOf(W, G), luck = rng((W.seed ^ SALT ^ 0x9a) >>> 0), y = town.y;
  const land = G.land[Math.max(0, Math.min(G.g.n - 1, Math.round((town.x + G.g.half) / G.g.cell))) + Math.max(0, Math.min(G.g.n - 1, Math.round((town.z + G.g.half) / G.g.cell))) * G.g.n], L = LANDS[land];
  const kinds = L.kinds.filter(([, where]) => !where).map(k => k[0]), [mx, mz] = [(town.plaza[0] + town.plaza[2]) / 2, (town.plaza[1] + town.plaza[3]) / 2];
  const lvOf = (kind, up) => levelIn(SPECIES[kind].tier, levelOf(land, town.x, town.z, SPECIES[kind].tier) + up);
  const size = r => r[0] + Math.floor(luck() * (r[1] - r[0] + 1));
  const ok = (x, z) => isFree(W, x, z, 1.2, y) && hypot(x - mx, z - mz) > T.quiet;
  const base = { out: 0, city: 'town', layer: 'town' };
  let turn = 0;
  for (const b of town.blocks) {
    if (b.ring < 2) continue;
    // ---- the yard's or the street's: the block's middle, else the middles of its four streets
    const [x0, z0, x1, z1] = b.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, s = T.street / 2;
    const spot = [[cx, cz], [cx, z0 - s], [cx, z1 + s], [x0 - s, cz], [x1 + s, cz]].find(([x, z]) => ok(x, z));
    if (spot) {
      const kind = kinds[turn++ % kinds.length], Y = T.yard;
      W.packs.push({ ...base, x: spot[0], z: spot[1], tier: SPECIES[kind].tier, kind, lv: lvOf(kind, Y.up), size: size(Y.size), respawn: Y.respawn, far: T.far, ...shooterOf(L, kind) });
    }
    // ---- inside each of its houses (not a frame's: open), on its ground storey between its face and its stairs
    for (const i of b.houses) {
      const h = town.houses[i];
      if (h.kind === 'frame') continue;
      const [[ix, iz]] = doorOf(h, frameOf(h).doors[0], 3);
      if (!ok(ix, iz)) continue;
      const kind = kinds[turn++ % kinds.length], I = T.inside;
      W.packs.push({ ...base, x: ix, z: iz, y, tier: SPECIES[kind].tier, kind, lv: lvOf(kind, I.up), size: size(I.size), respawn: I.respawn, far: T.far, spread: I.spread, keep: { leash: I.leash, aggro: I.aggro, roam: I.roam }, lead: luck() < I.lead, house: i });
    }
  }
}

/**
 * The chests' places in a square of the map [x0, x0 + side) × [z0, z0 + side) (chests.js): in the outer blocks'
 * houses, on the highest floor she can reach in each (a frame's too), in the corner across from its stairs.
 * @returns {{x:number, y:number, z:number, yaw:number}[]}
 */
export function townSpots(W, x0, z0, side) {
  const town = W.town, out = [];
  if (!town) return out;
  for (const h of town.houses) {
    if (h.ring < 2) continue;
    const F = frameOf(h), k = roofed(h) ? h.n - 1 : h.n - 2, c = T.chests.in;
    if (k < 0) continue;
    const u = F.L - T.wall - c, v = F.back ? T.wall + c : F.D - T.wall - c;
    const [x, z] = h.along === 'x' ? [h.x0 + u, h.z0 + v] : [h.x0 + v, h.z0 + u];
    if (x < x0 || x >= x0 + side || z < z0 || z >= z0 + side) continue;
    out.push({ x, y: town.y + floorOf(k), z, yaw: Math.atan2(town.x - x, town.z - z) });
  }
  return out;
}
