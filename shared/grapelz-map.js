// The starting world of Grapelz as a map of the game, its first quarter (numbers: config/grapelz.js GRAPELZ; the map
// `grapelz` of island.js loadMap, played alone): the ruined port Тихая Гавань on an abandoned shore, the Tract round a
// bay through the wastes, and Город Надежды on its hill across the water: its wall all round, its main gate shut, its
// towers behind the wall (the city's inside is the next stage's). An island as the trainee island is (noob-island.js):
// a generated world made here by a few rules, laid as the game's map by the island's own layers (island-land.js,
// island-roads.js, island-water.js, island-cover.js), so it answers every question the big island answers and the
// page draws its land, sea and road with the island's drawers; what stands on it is this file's (client/grapelz-view.js
// draws it).
//   W.grapelz   {name, tract: {len, at}, stone, ring, houses, ferry, frames, over, ruins, barriers, rails, rubble,
//               lamps, signs, diner, rocks, city, beats}: the plan as the page draws it; every wall of it is a box of
//               W.solids. tract.len: m of road from where she starts to the gate; beats: m along the road of each
//               thing of the drive (tools/grapelz-test.js times them)
//   W.hour      the hour its sky stands at, whatever the look
//   W.portals   the ring back to Город Надежды of the island (`map` 'island', `key` 'grapelz-hope': its twin stands
//               beside the island's portals, map-ways.js islandWays)
//   W.start, W.carStart, W.cars   where the game begins: on the port's road looking along the Tract, the waystone to
//               her left, her red car to her right; the diner's wrecks are cars of the map
//   W.packs     wolves outside the wall: by the coastal exit, by the diner, one a stretch of the wastes
// Plain functions of a seed: no DOM, no three.js, no Math.random, no clock; only + - * / and square roots (and the
// generator's own sin, cos, atan2) go into a place: the page and its server build the same map.
import { GRAPELZ as N } from './config/grapelz.js';
import { MAP_WAYS } from './config/map-ways.js';
import { LAND, BIOME } from './config/worldgen.js';
import { SPECIES, MON } from './config/bestiary.js';
import { SparseGrid, Collision } from './grid.js';
import { makeNoise, rng } from './noise.js';
import { sin, cos, atan2, hypot, PI } from './worldgen/det.js';
import { isFree } from './map.js';
import { bareIsle, cover } from './island-cover.js';
import { land } from './island-land.js';
import { water } from './island-water.js';
import { roads } from './island-roads.js';
import { growForest } from './forest.js';
import { growTrees } from './trees.js';
import { kits } from './island-kits.js';

const NONE = Object.freeze([]);
const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const curve = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
const round1 = v => Math.round(v * 10) / 10;

/**
 * The Tract's middle line: a smooth curve through the plan's points, a point every N.tract.step m.
 * {pts: [x, z][], len: m along it at each, at: m along it of where she starts, spot(s, off)}; spot: the place `s` m
 * along the road from where she starts and `off` m to its right, {x, z, yaw: the road's way there}.
 */
export function tractLine() {
  const P = N.tract.pts, fine = [], last = P.length - 1, step = N.tract.step;
  for (let i = 0; i < last; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(last, i + 2)];
    for (let k = 0; k < 24; k++) fine.push([curve(a[0], b[0], c[0], d[0], k / 24), curve(a[1], b[1], c[1], d[1], k / 24)]);
  }
  fine.push(P[last]);
  const pts = [fine[0]];
  let need = step;
  for (let i = 1; i < fine.length; i++) {
    const [ax, az] = fine[i - 1], [bx, bz] = fine[i], l = hypot(bx - ax, bz - az);
    let done = 0;
    while (l - done >= need) {
      done += need;
      pts.push([ax + ((bx - ax) * done) / l, az + ((bz - az) * done) / l]);
      need = step;
    }
    need -= l - done;
  }
  const end = pts[pts.length - 1];
  if (hypot(end[0] - P[last][0], end[1] - P[last][1]) < step / 2) pts.pop(); // (no stretch of a hand's length at the gate)
  pts.push(P[last]);
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  let near = 0;
  const [sx, sz] = N.start.at;
  pts.forEach((p, i) => (hypot(p[0] - sx, p[1] - sz) < hypot(pts[near][0] - sx, pts[near][1] - sz) ? (near = i) : 0));
  const at = len[near];
  const spot = (s, off = 0) => {
    const d = Math.max(0, Math.min(len[len.length - 1], s + at));
    let i = 1;
    while (i < pts.length - 1 && len[i] < d) i++;
    const a = pts[i - 1], b = pts[i], l = len[i] - len[i - 1] || 1, t = (d - len[i - 1]) / l, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
    // (a body's right at the way (tx, tz) is (-tz, tx): looking north, east)
    return { x: a[0] + (b[0] - a[0]) * t - tz * off, z: a[1] + (b[1] - a[1]) * t + tx * off, yaw: atan2(tx, tz) };
  };
  return { pts, len, at, total: len[len.length - 1] - at, spot };
}

/** The small world the map is made of: the same grids the big island's generator gives (worldgen/index.js). */
function generate(seed, line) {
  const g = { n: Math.round(N.size / N.cell) + 1, cell: N.cell, half: N.size / 2 }, n = g.n;
  const wander = makeNoise(seed * 131 + 3), roll = makeNoise(seed * 131 + 11), [e0, e1] = N.east, [h0, h1] = N.head, [wm, ww] = N.wander;
  const C = N.city, [cx0, cz0, cx1, cz1] = C.box, Q = N.port, B = N.beach, HL = N.hills;
  /** m inland of the shore (minus: out at sea). */
  const shoreAt = (x, z) => {
    const t = Math.max(0, Math.min(1, (h0 - z) / h1)), east = e0 + (e1 - e0) * smooth(t), lean = ((e1 - e0) * 6 * t * (1 - t)) / h1;
    return Math.min((east + wm * wander(z / ww, 0.5) - x) / Math.sqrt(1 + lean * lean), N.south + wm * wander(x / ww, 7.5) - z, x + N.far, z + N.far);
  };
  /** m outside the city's level top (0: on it). */
  const cityBy = (x, z) => hypot(Math.max(cx0 - C.pad - x, 0, x - cx1 - C.pad), Math.max(cz0 - C.pad - z, 0, z - cz1 - C.pad));
  const road = line.pts.filter((_, i) => i % 2 === 0);
  const h = new Float32Array(n * n), shore = new Float32Array(n * n), landOf = new Uint8Array(n * n), biome = new Uint8Array(n * n);
  for (let iz = 0; iz < n; iz++)
    for (let ix = 0; ix < n; ix++) {
      const x = ix * g.cell - g.half, z = iz * g.cell - g.half, c = ix + iz * n, d = shoreAt(x, z);
      shore[c] = d;
      if (d <= 0) {
        h[c] = Math.max(-N.sea.deep, d * N.sea.slope);
        continue;
      }
      let by = Infinity;
      for (const p of road) by = Math.min(by, (p[0] - x) * (p[0] - x) + (p[1] - z) * (p[1] - z));
      const t = Math.min(1, d / B.rise), up = t * (2 - t), share = smooth(1 - cityBy(x, z) / C.skirt);
      const hills = HL.m * (0.5 + 0.5 * roll(x / HL.wave, z / HL.wave)) * smooth((Math.sqrt(by) - HL.road[0]) / (HL.road[1] - HL.road[0])) * (1 - share) * (1 - share);
      let v = up * (B.top + hills);
      v += (C.y - v) * share;
      v += (Q.y - v) * smooth(1 - (hypot(x - Q.x, z - Q.z) - Q.r) / Q.fade);
      h[c] = v;
      landOf[c] = LAND.tundra; // (the wastes: bare ground, the road's asphalt its own: island-road-look.js)
      biome[c] = v < 1.5 ? BIOME.beach : BIOME.plain;
    }
  return {
    seed, g, h, shore, land: landOf, biome, forest: new Uint8Array(n * n), lake: new Uint8Array(n * n), level: new Float32Array(n * n), lakes: [],
    places: [], pois: [], wrecks: [], knolls: [], stops: [], issues: [], ways: [],
  };
}

/** The starting world of Grapelz of a seed, as a map of the game: the same from the same seed. */
export function buildGrapelz(seed = N.seed) {
  const line = tractLine(), G = /** @type {any} */ (generate(seed, line)), luck = rng((seed * 2654435761) ^ 0x67726170);
  const W = bareIsle(seed, G, N.edge);
  land(W, G);
  // ---- the Tract: its height the land's own, evened along it, then held under its grade back from the gate (the
  // city's level top) and on from the port
  const T = N.tract, C = N.city, pts = line.pts, m = pts.length - 1, raw = pts.map(p => W.heightAt(p[0], p[1]));
  const y = raw.map((_, i) => {
    let s = 0, k = 0;
    for (let j = Math.max(0, i - T.even); j <= Math.min(m, i + T.even); j++) (s += raw[j]), k++;
    return Math.max(N.port.y - 1, s / k);
  });
  y[m] = C.y;
  for (let i = m - 1; i >= 0; i--) {
    const most = T.grade * (line.len[i + 1] - line.len[i]);
    y[i] = Math.max(y[i + 1] - most, Math.min(y[i + 1] + most, y[i]));
  }
  for (let i = 1; i <= m; i++) {
    const most = T.grade * (line.len[i] - line.len[i - 1]);
    y[i] = Math.max(y[i - 1] - most, Math.min(y[i - 1] + most, y[i]));
  }
  G.ways.push({ id: 'tract', kind: 'tract', name: N.road, straight: true, parts: [{ pts, y, deck: pts.map(() => 0) }] });
  roads(W, G);
  water(W, G);
  const [cx0, cz0, cx1, cz1] = C.box, mid = { x: (cx0 + cx1) / 2, z: (cz0 + cz1) / 2 };
  cover(W, G, [{ x: N.port.x, z: N.port.z, r: N.port.r }, { x: mid.x, z: mid.z, r: hypot(cx1 - cx0, cz1 - cz0) / 2 + C.pad }]); // (no creature is put, no tree grows in the port and in the city)
  W.solids = new SparseGrid(16);
  W.col = new Collision(W.solids, { cell: W.VC, get: W.vegCell });
  const wade = W.clampEdge;
  W.clampEdge = p => {
    if (p.x < -N.edge) p.x = -N.edge;
    else if (p.x > N.edge) p.x = N.edge;
    if (p.z < -N.edge) p.z = -N.edge;
    else if (p.z > N.edge) p.z = N.edge;
    wade(p);
  };
  const ground = (x, z) => W.groundAt(x, z), spot = line.spot;
  const wall = (x0, z0, x1, z1, small = false) => W.solids.add({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1), small });
  // a box `len` m along the way `yaw` and `wide` m across, its middle at (x, z): the wall is the box round it
  const turned = (x, z, yaw, len, wide, small) => {
    const fx = Math.abs(sin(yaw)), fz = Math.abs(cos(yaw)), hx = (fx * len + fz * wide) / 2, hz = (fz * len + fx * wide) / 2;
    wall(x - hx, z - hz, x + hx, z + hz, small);
  };
  const thing = (q, more = {}) => ({ x: q.x, z: q.z, y: ground(q.x, q.z), yaw: q.yaw, ...more });

  // ---- where the game begins: on the port's road, looking along the Tract; her car to her right, its nose a little
  // to the road's middle; the waystone to her left and ahead
  const S = N.start, s0 = spot(0), yaw = s0.yaw, fx = sin(yaw), fz = cos(yaw), rx = -fz, rz = fx;
  const by = (/** @type {number[]} */ [r, f]) => ({ x: S.at[0] + rx * r + fx * f, z: S.at[1] + rz * r + fz * f });
  W.start = { x: S.at[0], z: S.at[1], yaw, name: N.name, dummies: false };
  const car = by(S.car);
  W.carStart = { x: car.x, z: car.z, yaw: yaw + S.turn };
  W.cars = [{ type: 'sport', color: 0xd93025, x: car.x, z: car.z, yaw: yaw + S.turn, starter: true }];
  W.riseAt = () => W.start; // (fallen, she rises in the port)
  W.hour = N.hour;
  const st = by(S.stone), stone = { x: st.x, z: st.z, y: ground(st.x, st.z), ...N.stone };
  wall(st.x - N.stone.r, st.z - N.stone.r, st.x + N.stone.r, st.z + N.stone.r);
  // the ring back to Город Надежды: behind her, looking at her; one who comes through it stands before it, looking along the road
  const rp = by(N.ring), ringYaw = atan2(S.at[0] - rp.x, S.at[1] - rp.z);
  const ring = { id: `${N.key}-hope_island_in`, key: `${N.key}-hope`, map: 'island', name: MAP_WAYS.home, x: rp.x, z: rp.z, y: ground(rp.x, rp.z), r: MAP_WAYS.r, yaw: ringYaw, to: { x: rp.x + sin(ringYaw) * MAP_WAYS.out, z: rp.z + cos(ringYaw) * MAP_WAYS.out, yaw } };
  W.portals.push(ring);

  // ---- the port: its houses, the ferry's wreck at the shore, the rubble of the breakwater
  const houses = /** @type {[number, number, number, number, number, string][]} */ (N.houses).map(([x0, z0, x1, z1, h, kind]) => (wall(x0, z0, x1, z1), { x0, z0, x1, z1, y: Math.min(ground(x0, z0), ground(x1, z0), ground(x0, z1), ground(x1, z1)), h, kind }));
  const F = N.ferry, ferry = { ...F, y: W.sea };
  for (let a = -F.len / 2 + F.slice / 2; a < F.len / 2; a += F.slice) turned(F.x + sin(F.yaw) * a, F.z + cos(F.yaw) * a, F.yaw, F.slice, F.wide * (Math.abs(a) > F.len / 2 - 2 * F.slice ? 0.6 : 1), false);
  const rubble = [];
  for (let i = 0; i < 46; i++) {
    const q = spot(-34 + luck() * 190, 11.5 + luck() * 30), s = 0.7 + luck() * 1.6;
    if (W.seaAt(q.x, q.z) && luck() < 0.5) continue;
    rubble.push({ x: round1(q.x), z: round1(q.z), y: ground(q.x, q.z), s: round1(s), yaw: round1(luck() * PI) });
    if (s > 1.3) wall(q.x - s / 2, q.z - s / 2, q.x + s / 2, q.z + s / 2, true);
  }

  // ---- over the road: the port's gate frame, the broken overpass with the road's name, the same highway's ruins
  const FR = N.frames, frames = [];
  for (const [kind, s] of [['quarantine', FR.quarantine]]) {
    const q = spot(s);
    for (const e of [-1, 1]) {
      const p = spot(s, e * FR.side);
      wall(p.x - FR.post / 2, p.z - FR.post / 2, p.x + FR.post / 2, p.z + FR.post / 2, true);
    }
    frames.push(thing(q, { kind, side: FR.side, h: FR.h, post: FR.post }));
  }
  const O = N.over, oq = spot(FR.tract), piers = [];
  // (the overpass crosses the road square to it: its piers either side of the road, then every O.every m out to its broken ends)
  for (const e of [-1, 1])
    for (let off = O.apart; off <= O.len[e < 0 ? 0 : 1]; off += O.every) {
      const p = spot(FR.tract, e * off);
      if (W.seaAt(p.x, p.z)) continue;
      wall(p.x - O.pier / 2, p.z - O.pier / 2, p.x + O.pier / 2, p.z + O.pier / 2);
      piers.push({ x: round1(p.x), z: round1(p.z), y: ground(p.x, p.z) });
    }
  const over = thing(oq, { top: O.top, thick: O.thick, wide: O.wide, pier: O.pier, len: O.len, piers, km: round1((line.total - FR.tract) / 1000) });
  const ruins = N.ruins.map(([x, z, len, way]) => {
    const list = [];
    for (const e of [-1, 1]) {
      const px = x + sin(way) * e * (len / 2 - 3), pz = z + cos(way) * e * (len / 2 - 3);
      wall(px - O.pier / 2, pz - O.pier / 2, px + O.pier / 2, pz + O.pier / 2);
      list.push({ x: round1(px), z: round1(pz), y: ground(px, pz) });
    }
    return { x, z, y: ground(x, z), yaw: way, len, top: O.top + 3, thick: O.thick, wide: O.wide, pier: O.pier, piers: list };
  });

  // ---- along the road: the striped barriers of the port, the dead end behind her, the coastal exit's guardrail
  const BR = N.barriers, barriers = [], bar = (q, turn = 0) => {
    barriers.push(thing({ ...q, yaw: q.yaw + turn }, { len: BR.len, wide: BR.wide }));
    turned(q.x, q.z, q.yaw + turn, BR.len, BR.wide, true);
  };
  for (let s = BR.from; s < BR.to; s += BR.every) if (luck() >= BR.gone) bar(spot(s, BR.off + (luck() - 0.5) * 0.8), (luck() - 0.5) * 0.5);
  for (const off of [-4.2, 0, 4.2]) bar(spot(-line.at + 6, off), PI / 2 + (luck() - 0.5) * 0.3); // (the road's dead end)
  const RL = N.rail, rails = [];
  for (let s = RL.from; s < RL.to; s += RL.piece) {
    const q = spot(s + RL.piece / 2, RL.off);
    rails.push(thing(q, { len: RL.piece }));
    turned(q.x, q.z, q.yaw, RL.piece, RL.wide, true);
  }

  // ---- the lamps: on the outside of a bend, else on the sea's side; thick along the first kilometre, sparse after
  const LM = N.lamps, lamps = [];
  for (let s = -24; s < line.total - 60; s += s < LM.near[0] ? LM.near[1] : LM.far) {
    let turn = spot(s + LM.over / 2).yaw - spot(s - LM.over / 2).yaw;
    turn -= 2 * PI * Math.round(turn / (2 * PI));
    const side = Math.abs(turn) > LM.bend ? (turn > 0 ? 1 : -1) : s < LM.port ? -1 : 1, q = spot(s, side * LM.off); // (a turn to the left: its outside is the right)
    if (W.seaAt(q.x, q.z)) continue;
    wall(q.x - LM.post / 2, q.z - LM.post / 2, q.x + LM.post / 2, q.z + LM.post / 2, true);
    lamps.push(thing({ ...q, yaw: q.yaw + (side * PI) / 2 }, { h: LM.h, s: Math.round(s) })); // (yaw: its arm's way, over the road)
  }
  for (const e of [-1, 1]) {
    // (two by the barrier before the gate)
    const q = spot(line.total - C.gate.bar - 6, e * (LM.off + 2));
    wall(q.x - LM.post / 2, q.z - LM.post / 2, q.x + LM.post / 2, q.z + LM.post / 2, true);
    lamps.push(thing({ ...q, yaw: q.yaw + (e * PI) / 2 }, { h: LM.h, s: Math.round(line.total) }));
  }

  // ---- the signs: each looks back down the road at one who comes
  const signs = /** @type {[number, number, string][]} */ (N.signs).map(([s, off, kind]) => {
    const q = spot(s, off);
    wall(q.x - 0.15, q.z - 0.15, q.x + 0.15, q.z + 0.15, true);
    return thing({ ...q, yaw: q.yaw + PI }, { kind, ...(kind === 'km' || kind === 'wastes' ? { km: round1((line.total - s) / 1000) } : {}) });
  });

  // ---- the diner: its house to the road's left, its lot between, wrecks in the lot
  const D = N.diner, dq = spot(D.at), dr = { x: -cos(dq.yaw), z: sin(dq.yaw) }, df = { x: sin(dq.yaw), z: cos(dq.yaw) };
  const dc = { x: dq.x - dr.x * (D.off + D.d / 2), z: dq.z - dr.z * (D.off + D.d / 2) }, alongX = Math.abs(df.x) > Math.abs(df.z);
  const dh = alongX ? [D.w / 2, D.d / 2] : [D.d / 2, D.w / 2];
  const diner = { x0: dc.x - dh[0], z0: dc.z - dh[1], x1: dc.x + dh[0], z1: dc.z + dh[1], y: ground(dc.x, dc.z), h: D.h, front: alongX ? (dr.z > 0 ? 's' : 'n') : dr.x > 0 ? 'e' : 'w', lot: { x: dq.x - dr.x * (D.off / 2 + 4), z: dq.z - dr.z * (D.off / 2 + 4) } };
  wall(diner.x0, diner.z0, diner.x1, diner.z1);
  for (const [a, left, turn, type, color] of /** @type {[number, number, number, string, number][]} */ (D.wrecks)) {
    const q = spot(D.at + a, -left);
    W.cars.push({ type, color, x: q.x, z: q.z, yaw: q.yaw + turn });
  }

  // ---- Город Надежды: its wall all round with its towers, the gatehouse with the shut gate, the barrier before it,
  // the towers behind the wall
  const WL = C.wall, TW = C.tower, GT = C.gate, gx = line.pts[m][0];
  for (const [x0, z0, x1, z1] of [[cx0, cz0, cx1, cz0 + WL.t], [cx0, cz1 - WL.t, cx1, cz1], [cx0, cz0, cx0 + WL.t, cz1], [cx1 - WL.t, cz0, cx1, cz1]]) wall(x0, z0, x1, z1);
  const wallTowers = [], post = (x, z) => {
    if (Math.abs(x - gx) < GT.w / 2 + TW.w && z > mid.z) return; // (the gatehouse stands there)
    const x0 = Math.max(cx0 - TW.out, Math.min(cx1 + TW.out - TW.w, x - TW.w / 2)), z0 = Math.max(cz0 - TW.out, Math.min(cz1 + TW.out - TW.w, z - TW.w / 2));
    wallTowers.push({ x0, z0, x1: x0 + TW.w, z1: z0 + TW.w, h: TW.h });
    wall(x0, z0, x0 + TW.w, z0 + TW.w);
  };
  const nx = Math.round((cx1 - cx0) / TW.every), nz = Math.round((cz1 - cz0) / TW.every);
  for (let i = 0; i <= nx; i++) for (const z of [cz0, cz1]) post(cx0 + ((cx1 - cx0) * i) / nx, z);
  for (let i = 1; i < nz; i++) for (const x of [cx0, cx1]) post(x, cz0 + ((cz1 - cz0) * i) / nz);
  const gate = { x: gx, z: cz1 + GT.out, x0: gx - GT.w / 2, x1: gx + GT.w / 2, z0: cz1 - WL.t, z1: cz1 + GT.out, h: GT.h, arch: GT.arch };
  wall(gate.x0, gate.z0, gate.x1, gate.z1);
  const bars = [];
  for (let x = gx - 2 * GT.block[0]; x <= gx + 2 * GT.block[0] + 0.01; x += GT.block[0] + 0.35) {
    const b = { x0: x - GT.block[0] / 2, x1: x + GT.block[0] / 2, z0: gate.z1 + GT.bar - GT.block[1] / 2, z1: gate.z1 + GT.bar + GT.block[1] / 2 };
    bars.push(b);
    wall(b.x0, b.z0, b.x1, b.z1);
  }
  const TS = C.towers, towers = [], apartFrom = (a, b, gap) => a.x0 > b.x1 + gap || a.x1 < b.x0 - gap || a.z0 > b.z1 + gap || a.z1 < b.z0 - gap;
  const mega = { x0: gx - TS.mega[0] / 2, x1: gx + TS.mega[0] / 2, z0: mid.z + 60 - TS.mega[0] / 2, z1: mid.z + 60 + TS.mega[0] / 2, h: TS.mega[1], spire: TS.spire, tint: 7, seed: 1, mega: true };
  towers.push(mega);
  for (let tries = 0; towers.length < TS.n && tries < TS.n * 40; tries++) {
    const w = TS.w[0] + luck() * (TS.w[1] - TS.w[0]), d = TS.w[0] + luck() * (TS.w[1] - TS.w[0]);
    const x0 = cx0 + TS.in + luck() * (cx1 - cx0 - 2 * TS.in - w), z0 = cz0 + TS.in + luck() * (cz1 - cz0 - 2 * TS.in - d), t = { x0, z0, x1: x0 + w, z1: z0 + d };
    const k = 1 - Math.min(1, hypot((x0 + w / 2 - mid.x) / (cx1 - cx0), (z0 + d / 2 - mid.z) / (cz1 - cz0)) * 2), tall = (TS.h[0] + (TS.h[1] - TS.h[0]) * k) * (0.6 + 0.7 * luck()), tint = Math.floor(luck() * 8), ts = Math.floor(luck() * 997);
    if (!towers.every(o => apartFrom(t, o, TS.gap))) continue;
    towers.push({ x0: round1(t.x0), z0: round1(t.z0), x1: round1(t.x1), z1: round1(t.z1), h: Math.round(tall), tint, seed: ts });
  }
  for (const t of towers) wall(t.x0, t.z0, t.x1, t.z1);
  const city = { x0: cx0, z0: cz0, x1: cx1, z1: cz1, y: C.y, wall: { ...WL }, wallTowers, gate, bars, towers, storey: C.storey };

  // ---- the creatures: wolves outside the wall, each pack's home off the road; the coast's pack among rocks
  const K = N.packs, rocks = [];
  W.packs = [];
  W.packsLeft = 0;
  K.at.forEach(([s, left, size, lv], i) => {
    const q = spot(s, -left);
    if (i === 0)
      for (let k = 0; k < N.rocks.n; k++) {
        const a = (k / N.rocks.n) * 2 * PI + luck(), d = N.rocks.ring * (0.7 + 0.5 * luck()), r = N.rocks.r[0] + luck() * (N.rocks.r[1] - N.rocks.r[0]), x = q.x + sin(a) * d, z = q.z + cos(a) * d;
        if (!W.roadClear(x, z, r + 2)) continue;
        rocks.push({ x: round1(x), z: round1(z), y: ground(x, z), r: round1(r), h: round1(r * (0.9 + luck())) });
        wall(x - r * 0.7, z - r * 0.7, x + r * 0.7, z + r * 0.7);
      }
    W.packs.push({ x: q.x, z: q.z, out: 0, city: N.key, tier: SPECIES[K.kind].tier, kind: K.kind, members: [], wait: 0, size, lv, layer: 'tract', respawn: Math.max(0.1, K.back - MON.corpse) });
  });
  W.drill = { list: [] };
  W.bossName = () => null;

  // ---- the forest and the trees (none grow on this land yet), and what the big island has and this map has not
  W.sites = [];
  growForest(W);
  growTrees(W);
  kits(W, G, () => {});
  Object.assign(W, { villas: [], glens: [], nooks: [], town: null, hope: null, hopeTown: null, hopeWall: null, stops: [], stopLinks: {}, settlements: [], questPlaces: [], course: null, dailyStone: null, dailyArenas: [] });
  W.props = { list: [], cell: () => NONE };
  W.underAt = () => null;

  const beats = { car: 0, quarantine: FR.quarantine, exit: RL.from, pack: K.at[0][0], sign: N.signs.find(q => q[2] === 'km')[0], over: FR.tract, diner: D.at, gate: Math.round(line.total) };
  W.grapelz = { name: N.name, tract: { len: round1(line.total), at: round1(line.at) }, stone, ring: { x: ring.x, z: ring.z }, houses, ferry, frames, over, ruins, barriers, rails, rubble, lamps, signs, diner, rocks, city, beats };
  if (!isFree(W, W.start.x, W.start.z, 1, ground(W.start.x, W.start.z)) || !isFree(W, ring.to.x, ring.to.z, 1, ground(ring.to.x, ring.to.z))) throw new Error('no room where the game begins in ' + N.name);
  return W;
}
