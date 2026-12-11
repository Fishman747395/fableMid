// The ruined port of Тихая Гавань on the island (numbers: config/harbour.js): where the game begins, laid over the
// quay the drill line found (island-drill.js) once everything else of the island stands. It moves nothing laid
// before it but where she begins (W.begin, W.beginCar: the same things, set anew): she stands on the quay road
// looking along the cove's shore towards Город Надежды, the sea on her left, the waystone to her right.
//   harbour(W)   W.harbour {at: {x, z, yaw}, path, line, stone, hall, yard, drums, lamps, signs, barriers, gate,
//                rail, ferry, ruins, blocks, rip, puddles, litter, tufts, hope, paved(x, z, pad)}: the plan as the
//                page draws it (client/harbour-view.js); every wall of it a box of W.solids. A place is {x, z, y:
//                the ground's height, yaw}; path: the paved ground's middle line, [x, z, half its width, m its road's middle line lies to the right of it] every
//                STEP m; paved: is a place on the paved ground (or within `pad` m of it)
//                the harbour site's `stone`: where its waystone stands (waystones.js stonesOf)
// A coast that does not fit (another seed's: no pier, or water where a wall should stand): nothing is laid, the
// game begins as the drill line said.
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { HARBOUR as H } from './config/harbour.js';
import { ISLE } from './config/island.js';
import { rng } from './noise.js';
import { sin, cos, atan2, hypot } from './worldgen/det.js';

const STEP = 2; // m between two points of the paved ground's middle line
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * The boxes (along the map's axes, as W.solids keeps them) that cover a box turned on the ground: `len` m along the
 * way `yaw` and `wide` m across, its middle at (cx, cz); a row of the map's z each, `row` m thick at most.
 * @returns {{minX:number, maxX:number, minZ:number, maxZ:number}[]}
 */
export function rowsOf(cx, cz, yaw, len, wide, row = 1) {
  const ax = (sin(yaw) * len) / 2, az = (cos(yaw) * len) / 2, bx = (-cos(yaw) * wide) / 2, bz = (sin(yaw) * wide) / 2;
  const P = [[cx + ax + bx, cz + az + bz], [cx + ax - bx, cz + az - bz], [cx - ax - bx, cz - az - bz], [cx - ax + bx, cz - az + bz]];
  const z0 = Math.min(...P.map(p => p[1])), z1 = Math.max(...P.map(p => p[1])), n = Math.max(1, Math.ceil((z1 - z0) / row)), out = [];
  for (let k = 0; k < n; k++) {
    const za = lerp(z0, z1, k / n), zb = lerp(z0, z1, (k + 1) / n);
    let lo = Infinity, hi = -Infinity;
    const take = x => ((lo = Math.min(lo, x)), (hi = Math.max(hi, x)));
    for (let i = 0; i < 4; i++) {
      const p = P[i], q = P[(i + 1) % 4];
      if (p[1] >= za && p[1] <= zb) take(p[0]);
      for (const zc of [za, zb]) if ((p[1] - zc) * (q[1] - zc) < 0) take(p[0] + ((q[0] - p[0]) * (zc - p[1])) / (q[1] - p[1]));
    }
    if (hi > lo) out.push({ minX: lo, maxX: hi, minZ: za, maxZ: zb });
  }
  return out;
}

/** Lays the port on the island W (after the drill line: W.begin is the quay). */
export function harbour(W) {
  const Q = W.begin, site = (W.sites || []).find(s => s.key === ISLE.start.place), hope = (W.sites || []).find(s => s.key === ISLE.home);
  const pier = W.kits && W.kits.sets.find(s => s.kind === 'pier' && s.at === ISLE.start.place);
  if (!Q || !site || !hope || !pier || !W.beginCar) return;
  const yaw = atan2(hope.x - Q.x, hope.z - Q.z) - H.begin.look, fx = sin(yaw), fz = cos(yaw), rx = -cos(yaw), rz = sin(yaw); // (her look; her right)
  const ox = Q.x + fx * H.begin.along + rx * H.begin.side, oz = Q.z + fz * H.begin.along + rz * H.begin.side;
  const sea = W.sea ?? 0, ground = (x, z) => W.groundAt(x, z), wet = (x, z) => W.waterAt(x, z) > ground(x, z);
  /** A place [m to her right, m ahead] of where the game begins, on the map: {x, z, y, yaw: her look turned `turn` to the left}. */
  const at = (r, a, turn = 0) => {
    const x = ox + rx * r + fx * a, z = oz + rz * r + fz * a;
    return { x, z, y: ground(x, z), yaw: yaw + turn };
  };
  const dry = (r, a) => {
    const p = at(r, a);
    return p.y - sea >= H.dry && !wet(p.x, p.z);
  };

  // ---- does this coast fit: dry ground under her, her car, the stone, the hall, the gate, the road to it
  const S = H.stone, HL = H.hall, need = [[0, 0], H.car.at, S.at, HL.at, [HL.at[0] + HL.deep, HL.at[1] + HL.len], ...H.gate.legs.map(r => [r, H.gate.ahead])];
  for (let a = H.quay.pts[0][0]; a <= H.gate.ahead + 20; a += 6) need.push([H.quay.mid, a]);
  if (!need.every(([r, a]) => dry(r, a))) return;

  // ---- the paved ground: its middle line every STEP m, with half its width; then the link to the Tract
  const path = [], K = H.quay, pts = K.pts, last = pts[pts.length - 1];
  for (let a = pts[0][0]; a <= last[0]; a += STEP) {
    let i = 0;
    while (i < pts.length - 2 && a > pts[i + 1][0]) i++;
    const t = (a - pts[i][0]) / (pts[i + 1][0] - pts[i][0]), l = lerp(pts[i][1], pts[i + 1][1], t), r = lerp(pts[i][2], pts[i + 1][2], t), p = at((l + r) / 2, a);
    path.push([p.x, p.z, (r - l) / 2, K.mid - (l + r) / 2]);
  }
  const goal = at(...K.link.to), way = W.roadNear ? W.roadNear(goal.x, goal.z, 200) : null, half = (last[2] - last[1]) / 2;
  if (way) {
    const A = at(K.mid, last[0]), C = at(K.mid, last[0] + K.link.bend), n = Math.ceil((hypot(C.x - A.x, C.z - A.z) + hypot(way.x - C.x, way.z - C.z)) / STEP);
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t, x = u * u * A.x + 2 * u * t * C.x + t * t * way.x, z = u * u * A.z + 2 * u * t * C.z + t * t * way.z;
      path.push([x, z, lerp(half, K.link.w / 2, Math.min(1, t * 3)), 0]);
    }
  }
  const paved = (x, z, pad = 0) => {
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i], b = path[i + 1], reach = Math.max(a[2], b[2]) + pad;
      if (Math.abs(x - a[0]) > reach + STEP * 2 || Math.abs(z - a[1]) > reach + STEP * 2) continue;
      const sx = b[0] - a[0], sz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / (sx * sx + sz * sz || 1)));
      if (hypot(x - a[0] - sx * t, z - a[1] - sz * t) <= lerp(a[2], b[2], t) + pad) return true;
    }
    return false;
  };
  // (no grass, no bush of the land on it)
  for (let i = 0; i < path.length; i += 2) W.clearVeg({ minX: path[i][0] - path[i][2] - 1, maxX: path[i][0] + path[i][2] + 1, minZ: path[i][1] - path[i][2] - 1, maxZ: path[i][1] + path[i][2] + 1 });
  const line = { dash: K.lines.dash, gap: K.lines.gap, w: K.lines.w, from: K.lines.from - pts[0][0] }; // (the middle line's dashes, counted along the paving from its first point)

  // ---- the walls
  const wall = (b, more) => W.solids.add({ ...b, ...more });
  const slab = (p, len, wide, more, row) => rowsOf(p.x, p.z, p.yaw, len, wide, row).forEach(b => wall(b, more));
  const post = (p, r, more) => wall({ minX: p.x - r, maxX: p.x + r, minZ: p.z - r, maxZ: p.z + r }, { small: true, ...more });

  // the waystone: it looks at where she begins
  const sp = at(...S.at), stone = { ...sp, yaw: atan2(ox - sp.x, oz - sp.z), h: S.h, r: S.r, base: S.base };
  wall({ minX: sp.x - S.r, maxX: sp.x + S.r, minZ: sp.z - S.r, maxZ: sp.z + S.r }, { small: false, top: sp.y + S.h });
  wall({ minX: sp.x - S.base * 0.23, maxX: sp.x + S.base * 0.23, minZ: sp.z - S.base * 0.23, maxZ: sp.z + S.base * 0.23 }, { small: true, top: sp.y + S.step });
  site.stone = { x: sp.x, z: sp.z, great: true };
  // the hall: its front runs along her look, its body to the right of it
  const hc = at(HL.at[0] + HL.deep / 2, HL.at[1] + HL.len / 2), hall = { ...hc, len: HL.len, deep: HL.deep, h: HL.h };
  slab(hc, HL.len, HL.deep, { small: false });
  // the low wall with its fence
  const Yd = H.yard, y0 = at(...Yd.from), y1 = at(...Yd.to), ym = at((Yd.from[0] + Yd.to[0]) / 2, (Yd.from[1] + Yd.to[1]) / 2, atan2(Yd.from[0] - Yd.to[0], Yd.to[1] - Yd.from[1]));
  const yard = { ...ym, len: hypot(y1.x - y0.x, y1.z - y0.z), w: Yd.w, h: Yd.h, fence: Yd.fence };
  slab(ym, yard.len, Yd.w + 0.2, { small: true, top: ym.y + Yd.fence }, 0.4);
  const drums = H.drums.map(([r, a, t]) => at(r, a, t));
  for (const d of drums) post(d, 0.32, { top: d.y + 0.95 });
  const lamps = H.lamps.list.map(([r, a, t, lit]) => ({ ...at(r, a, t), lit: !!lit, h: H.lamps.h })).filter(l => l.y - sea >= H.dry);
  for (const l of lamps) post(l, H.lamps.post);
  // (a sign's yaw: the way its face looks: back at her, turned)
  const signs = /** @type {[string, number, number, number, number][]} */ (H.signs).map(([kind, r, a, t, tilt]) => ({ kind, ...at(r, a, Math.PI + t), tilt, w: H.boards[kind][0], h: H.boards[kind][1], foot: H.boards[kind][2] }));
  for (const s of signs) slab({ ...s, yaw: s.yaw + Math.PI / 2 }, s.w, 0.3, { small: true, top: s.y + s.foot + s.h }, 0.3);

  // the barriers: the named ones, then the row along the sea side (some gone, some askew: by its own luck)
  const luck = rng((W.seed ^ H.seed) | 0), B = H.barriers, barriers = B.more.map(([r, a, t]) => at(r, a, t));
  for (let a = B.row.from; a <= B.row.to; a += B.row.every) {
    const u = luck(), v = luck(), w = luck();
    if (u < B.row.gone || Math.abs(a - H.gate.ahead) < 3) continue;
    barriers.push(at(B.row.r + (v - 0.5) * 0.8, a + (w - 0.5) * 1.2, v < 0.25 ? (w - 0.5) * 1.4 : (w - 0.5) * 0.16));
  }
  for (const b of barriers) slab(b, B.len, B.wide, { small: true, top: b.y + B.h }, 0.5);
  // the gate's frame
  const G = H.gate, legs = G.legs.map(r => at(r, G.ahead)), gate = { ...at((G.legs[0] + G.legs[1]) / 2, G.ahead), legs, w: G.legs[1] - G.legs[0], h: G.h };
  for (const l of legs) post(l, G.leg / 2);
  const rail = { from: at(H.rail.r, H.rail.from), to: at(H.rail.r, H.rail.to), h: H.rail.h };

  // the ferry: aground, its hull a wall
  const F = H.ferry, fp = at(F.at[0], F.at[1], F.turn), ferry = { ...fp, len: F.len, wide: F.wide, h: F.h, roll: F.roll };
  slab(fp, F.len * 0.94, F.wide * 0.8, { small: false }, 2);
  // the broken overpass: decks on piers, only where the ground is dry and off every road
  const ruins = [];
  for (const [r, a, t, len] of H.ruins.list) {
    const p = at(r, a, t), piers = [];
    for (let s = -len / 2 + 3; s <= len / 2 - 2; s += H.ruins.every) {
      const x = p.x + sin(p.yaw) * s, z = p.z + cos(p.yaw) * s, g = ground(x, z);
      if (g - sea < H.dry || wet(x, z) || !W.roadClear(x, z, H.ruins.pier + 6) || paved(x, z, H.ruins.pier + 1)) continue;
      piers.push({ x, z, y: g });
      wall({ minX: x - H.ruins.pier / 2, maxX: x + H.ruins.pier / 2, minZ: z - H.ruins.pier / 2, maxZ: z + H.ruins.pier / 2 }, { small: false });
    }
    if (piers.length) ruins.push({ ...p, len, piers, top: H.ruins.top, wide: H.ruins.wide });
  }

  // the big blocks by her, then the rocks and blocks tumbled along the shore
  const blocks = H.blocks.map(([r, a, t, len, h], i) => ({ ...at(r, a, t), len, h, k: i % 3 }));
  for (const b of blocks) slab(b, b.len, b.len * 0.62, { small: true, top: b.y + b.h * 0.9 }, 0.6);
  const rip = [], Rp = H.rip;
  for (let a = Rp.from; a <= Rp.to; a += Rp.every) {
    let i = 0;
    while (i < pts.length - 2 && a > pts[i + 1][0]) i++;
    const t = Math.max(0, Math.min(1, (a - pts[i][0]) / (pts[i + 1][0] - pts[i][0]))), edge = lerp(pts[i][1], pts[i + 1][1], t) - Rp.in;
    let shore = edge; // (m to her right where the water begins: looked for seawards from the paving's edge)
    while (shore > edge - 60 && dry(shore, a)) shore -= 1;
    const n = 1 + Math.floor(luck() * 2.4);
    for (let k = 0; k < n; k++) {
      const u = luck(), v = luck(), w = luck(), q = luck(), r = lerp(edge + 2.2, shore - Rp.out, u * u * 0.4 + u * 0.6), p = at(r, a + (v - 0.5) * Rp.every * 1.6, w * 6.283);
      const near = (r - (shore - Rp.out)) / Math.max(1, edge + 2.2 - (shore - Rp.out)); // (0 in the water … 1 by the road)
      const s = lerp(Rp.size[0], Rp.size[1], q * q * (1.15 - 0.5 * near));
      if (paved(p.x, p.z, s * 0.6) || !W.roadClear(p.x, p.z, s)) continue;
      const one = { ...p, s, k: Math.floor(luck() * 3), block: luck() < 0.25 + 0.3 * near };
      rip.push(one);
      if (s >= Rp.wall && p.y > sea - 0.4) wall({ minX: p.x - s * 0.4, maxX: p.x + s * 0.4, minZ: p.z - s * 0.4, maxZ: p.z + s * 0.4 }, { small: true, top: p.y + s * 0.55 });
    }
  }

  // ---- what is only drawn: puddles, litter, the grass in the cracks
  const puddles = H.puddles.map(([r, a, d]) => ({ ...at(r, a), d }));
  for (let a = 62; a < last[0]; a += 9 + luck() * 9) puddles.push({ ...at(K.mid + (luck() - 0.5) * 7, a), d: 1.4 + luck() * 2.2 });
  const litter = { cans: H.litter.cans.map(([r, a, t]) => at(r, a, t)), paper: H.litter.paper.map(([r, a, t]) => at(r, a, t)) };
  const tufts = [], T = H.tufts;
  for (let i = 0; i < T.n; i++) {
    const u = luck(), v = luck(), w = luck(), q = luck(), c = path[Math.floor(u * u * (path.length - 1))], side = v < 0.5 ? -1 : 1;
    const off = w < 0.72 ? c[2] + (q - 0.35) * T.edge : q * c[2] * 0.96, x = c[0] + rx * side * off + (luck() - 0.5) * STEP, z = c[1] + rz * side * off + (luck() - 0.5) * STEP;
    if (wet(x, z) || (W.col && W.col.blocked(x, z)) || !W.roadClear(x, z, 0.5)) continue;
    tufts.push([x, z, luck() * 6.283, 0.35 + luck() * (w < 0.72 ? 0.75 : 0.3)]);
  }

  for (const [r, a, s] of H.clumps)
    for (let k = 0; k < 3; k++) {
      const p = at(r + (luck() - 0.5) * 0.9, a + (luck() - 0.5) * 0.9);
      tufts.push([p.x, p.z, luck() * 6.283, s * (0.7 + 0.3 * luck())]);
    }

  // ---- where the game begins: she, her car, the fisherman, the training posts (the very things the drill line made)
  const car = at(...H.car.at, H.car.turn), man = at(...H.fisher);
  Object.assign(Q, { x: ox, z: oz, yaw, fisher: { x: man.x, z: man.z }, dummies: H.dummies });
  Object.assign(W.beginCar, { x: car.x, z: car.z, yaw: car.yaw });

  W.harbour = { at: { x: ox, z: oz, y: ground(ox, oz), yaw }, path, line, stone, hall, yard, drums, lamps, signs, barriers, gate, rail, ferry, ruins, blocks, rip, puddles, litter, tufts, hope: { x: hope.x, z: hope.z }, paved };
}
