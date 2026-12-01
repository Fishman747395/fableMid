// The village of Hope alive (config/village.js HOPE): the other would-be heroes about it (LORE.md: she is one of many
// newcomers, all of them out to free МИД and become legends), its notice board on the square and its signpost where
// its way meets the road.
//   settleHope(W)     the board and the signpost: where they stand and what they say, and their walls (W.solids),
//                     once, as the island is built (island.js): W.hope {board, post}
//   hopefulsOf(W)     the would-be heroes: each a round of the village's spots (the board, the fire, the dummies, the
//                     well, the stall, the elder, a door), staying at each a while, walking between them on ways
//                     found once for a map round every wall
//   hopefulAt(H, i, t)   where one of them is at the time t (s of the game: the step's), what she does there
// They are the map's and the game's time's, not the Sim's: they decide nothing (no blow, no task, no wall: she walks
// through them, and the page steps one aside: client/hope-village.js), so they are a pure function of the map and the
// step, with no state. Alone the Sim's step, online the room's (as the hour: shared/daytime.js): every player of a
// room sees the same people at the same places, and nothing of them goes on the wire.
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { HOPE } from './config/village.js';
import { ISLE } from './config/island.js';
import { isFree, floorAt } from './map.js';
import { npcAt } from './quests.js';
import { rng } from './noise.js';

const B = HOPE.board, P = HOPE.post, F = HOPE.folk;
const hyp = Math.hypot;
const wallOf = (x, z, hx, hz) => ({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, small: true });
// m from (x, z) to the segment a–b
const toSeg = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l));
  return hyp(x - ax - dx * t, z - az - dz * t);
};
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
// a heap of [cost, cell], the cheapest on top
const push = (h, e) => {
  h.push(e);
  for (let j = h.length - 1; j > 0; ) {
    const up = (j - 1) >> 1;
    if (h[up][0] <= h[j][0]) break;
    [h[up], h[j]] = [h[j], h[up]];
    j = up;
  }
};
const pop = h => {
  const top = h[0], last = h.pop();
  if (h.length) {
    h[0] = last;
    for (let j = 0; ; ) {
      const l = 2 * j + 1, r = l + 1;
      let m = j;
      if (l < h.length && h[l][0] < h[m][0]) m = l;
      if (r < h.length && h[r][0] < h[m][0]) m = r;
      if (m === j) break;
      [h[m], h[j]] = [h[j], h[m]];
      j = m;
    }
  }
  return top;
};
const placeOf = W => (W.sites || []).find(s => s.key === HOPE.place) || null;
const thingsOf = (W, s) => (W.kits ? W.kits.list.filter(p => hyp(p.x - s.x, p.z - s.z) < s.r + 4) : []);

/** The board and the signpost of the village of Hope, and their walls. As the island is built, after its dress (they keep clear of it). */
export function settleHope(W) {
  const s = placeOf(W);
  W.hope = null;
  if (!s) return;
  const things = thingsOf(W, s), elder = npcAt(W, 'elder');
  // ---- the board: on the square, looking at its middle, off her way to the road and clear of all that stands there
  // (in the town of Hope (hope-town.js) the board stands on its square, where the town put it)
  let board = W.hopeTown ? W.hopeTown.board : null, best = Infinity;
  for (let i = 0; i < 48 && !(W.hopeTown && W.hopeTown.board); i++)
    for (let r = B.r[0]; r <= B.r[1]; r += 0.5) {
      const a = (i * Math.PI * 2) / 48, x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r, g = W.groundAt(x, z);
      if (toSeg(x, z, s.x, s.z, s.qx, s.qz) < B.way + B.w / 2 || !isFree(W, x, z, B.w / 2 + B.room, g) || W.waterAt(x, z) > g) continue;
      if (things.some(p => hyp(p.x - x, p.z - z) < B.w / 2 + B.room) || (elder && hyp(elder.x - x, elder.z - z) < 4)) continue;
      // (seen as she comes in: the nearer the way, past its own room, and the nearer the middle the better)
      const score = toSeg(x, z, s.x, s.z, s.qx, s.qz) + r * 0.5;
      // (it looks at the middle as near as a quarter turn lets it: along the map's axes its wall is its own box)
      if (score < best) (best = score), (board = { x, z, y: g, yaw: (Math.round(Math.atan2(s.x - x, s.z - z) / (Math.PI / 2)) * Math.PI) / 2 });
    }
  // ---- the signpost: by where her way from the road meets it, on the other side of the way from the kit's (further along, if that is taken)
  let ex = 0, ez = 0;
  for (let k = 0; k < 6; k++) {
    ex = s.qx + s.nx * (s.half + P.out) + s.tx * P.side * (1 + k * 0.3);
    ez = s.qz + s.nz * (s.half + P.out) + s.tz * P.side * (1 + k * 0.3);
    if (isFree(W, ex, ez, P.post + 0.4, W.groundAt(ex, ez)) && things.every(p => hyp(p.x - ex, p.z - ez) > 1)) break;
  }
  const arms = [{ to: { x: s.x, z: s.z }, name: s.name, far: 0 }];
  for (const road of W.roads || []) {
    // (each way a road leaves the meeting: the next place along it, within `far` m)
    let at = -1, bd = 60;
    road.pts.forEach((p, i) => {
      const d = hyp(p[0] - s.qx, p[1] - s.qz);
      if (d < bd) (bd = d), (at = i);
    });
    for (const dir of at < 0 ? [] : [1, -1]) {
      const ahead = road.pts[at + dir * 8];
      for (let i = at; ahead && i >= 0 && i < road.pts.length && Math.abs(road.len[i] - road.len[at]) < P.far; i += dir) {
        const q = W.sites.find(o => o !== s && hyp(o.x - road.pts[i][0], o.z - road.pts[i][1]) < P.by);
        if (!q) continue;
        arms.push({ to: { x: ahead[0], z: ahead[1] }, name: q.name, far: Math.abs(road.len[i] - road.len[at]) });
        break;
      }
    }
  }
  const post = { x: ex, z: ez, y: W.groundAt(ex, ez), arms: arms.map(a => ({ yaw: Math.atan2(a.to.x - ex, a.to.z - ez), name: a.name, km: Math.round(a.far / 100) / 10 })) };
  // ---- the tavern's sign: over the door of the house with a table before it (hope-dress.js), on the door's other
  // side, hanging from an arm out of the wall (no wall: it is over her head)
  let tavern = null;
  const table = things.find(p => p.kind === 'table');
  const inn = table && s.houses.find(h => hyp(h.door.x + h.door.nx * 2.6 - table.x, h.door.z + h.door.nz * 2.6 - table.z) < HOPE.tavern.by);
  if (inn) {
    const d = inn.door, tx = -d.nz, tz = d.nx, side = (table.x - d.x) * tx + (table.z - d.z) * tz > 0 ? -1 : 1;
    const x = d.x + tx * side * HOPE.tavern.side, z = d.z + tz * side * HOPE.tavern.side;
    tavern = { x, z, y: W.groundAt(x, z), nx: d.nx, nz: d.nz, yaw: Math.atan2(tx, tz) };
  }
  W.hope = { key: s.key, board, post, tavern };
  if (board) {
    const along = Math.abs(Math.sin(board.yaw)) < 0.5; // (it looks along z: its width lies along x)
    W.solids.add(wallOf(board.x, board.z, along ? B.w / 2 : B.deep / 2, along ? B.deep / 2 : B.w / 2));
  }
  W.solids.add(wallOf(post.x, post.z, P.post, P.post));
}

// ---------------------------------------------------------------- the would-be heroes
const folk = new WeakMap(); // the map → its would-be heroes, worked out once (the map never changes)

/**
 * The would-be heroes of the village of Hope: each her class (its model), the legs of her round (walks and stays),
 * the round's length in s and where in it she is at the time 0. Null: the map has no such village.
 * @returns {{people:{cls:string, legs:any[], T:number, at:number}[], spots:any[]} | null}
 */
export function hopefulsOf(W) {
  if (folk.has(W)) return folk.get(W);
  const s = placeOf(W);
  const H = s && W.hope ? make(W, s) : null;
  folk.set(W, H);
  return H;
}

function make(W, s) {
  const A = HOPE.at, things = thingsOf(W, s), elder = npcAt(W, 'elder');
  // ---- the grid of free ground over the lot and round it, and the ways on it
  const C = F.cell, R = s.r + F.pad + ISLE.sites.zone, n = Math.ceil((2 * R) / C) + 1, x0 = s.x - R, z0 = s.z - R;
  const free = new Uint8Array(n * n); // 0: not asked, 1: free, 2: not
  const ok = (i, k) => {
    if (i < 0 || k < 0 || i >= n || k >= n) return false;
    const j = i + k * n;
    if (!free[j]) {
      const x = x0 + i * C, z = z0 + k * C, g = W.groundAt(x, z);
      free[j] = isFree(W, x, z, F.r, g) && W.waterAt(x, z) < g ? 1 : 2;
    }
    return free[j] === 1;
  };
  const cellOf = p => [Math.round((p.x - x0) / C), Math.round((p.z - z0) / C)];
  const near = p => {
    const [i0, k0] = cellOf(p);
    for (let r = 0; r < 8; r++) for (let i = i0 - r; i <= i0 + r; i++) for (let k = k0 - r; k <= k0 + r; k++) if (ok(i, k)) return [i, k];
    return null;
  };
  // ---- the spots: where one stands at each, looking at what it is (the board, a dummy...), and what she does there
  const spots = [], spot = (kind, x, z, lx, lz, act = 'idle') => {
    const c = near({ x, z });
    if (c) spots.push({ kind, x: x0 + c[0] * C, z: z0 + c[1] * C, yaw: Math.atan2(lx - (x0 + c[0] * C), lz - (z0 + c[1] * C)), act });
  };
  const b = W.hope.board;
  if (b) for (const o of [-0.7, 0, 0.7]) spot('board', b.x + Math.sin(b.yaw) * A.board + Math.cos(b.yaw) * o, b.z + Math.cos(b.yaw) * A.board - Math.sin(b.yaw) * o, b.x + Math.cos(b.yaw) * o, b.z - Math.sin(b.yaw) * o);
  const fire = things.find(p => p.kind === 'campfire');
  if (fire) {
    const logs = things.filter(p => p.kind === 'log' && hyp(p.x - fire.x, p.z - fire.z) < 3).map(p => Math.atan2(p.x - fire.x, p.z - fire.z));
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 3) if (logs.every(l => Math.abs(Math.atan2(Math.sin(a - l), Math.cos(a - l))) > 0.5)) spot('fire', fire.x + Math.sin(a) * A.fire, fire.z + Math.cos(a) * A.fire, fire.x, fire.z);
  }
  for (const d of things.filter(p => p.kind === 'dummy')) spot('dummy', d.x + Math.sin(d.yaw) * A.dummy, d.z + Math.cos(d.yaw) * A.dummy, d.x, d.z, 'attack');
  for (const w of things.filter(p => p.kind === 'well')) {
    const u = hyp(s.x - w.x, s.z - w.z) || 1;
    spot('well', w.x + ((s.x - w.x) / u) * A.well, w.z + ((s.z - w.z) / u) * A.well, w.x, w.z);
  }
  for (const t of things.filter(p => p.kind === 'stall' || p.kind === 'stall-cart')) spot('stall', t.x + Math.sin(t.yaw) * A.stall, t.z + Math.cos(t.yaw) * A.stall, t.x, t.z);
  // (the smithy's anvil: one strikes it as at a dummy; the tavern's table: one stands at its end)
  for (const a of things.filter(p => p.kind === 'anvil')) for (const e of [-1, 1]) spot('forge', a.x + e * A.forge, a.z, a.x, a.z, 'attack');
  for (const t of things.filter(p => p.kind === 'table')) for (const e of [-1, 1]) spot('tavern', t.x + Math.cos(t.yaw) * e * A.tavern, t.z - Math.sin(t.yaw) * e * A.tavern, t.x, t.z); // (at its ends: its frame's x)
  if (elder) for (const e of [-1, 1]) spot('elder', elder.x + Math.sin(elder.yaw + e * A.elder[1]) * A.elder[0], elder.z + Math.cos(elder.yaw + e * A.elder[1]) * A.elder[0], elder.x, elder.z);
  for (const h of s.houses) spot('door', h.door.x + h.door.nx * A.door, h.door.z + h.door.nz * A.door, h.door.x + h.door.nx * 5, h.door.z + h.door.nz * 5, 'in');
  // ---- a way between two spots: A* over the grid, then straightened (each point on to the furthest it sees)
  const ways = new Map();
  const line = (a, b) => {
    const d = hyp(b.x - a.x, b.z - a.z), m = Math.ceil(d / (C / 2));
    for (let j = 1; j < m; j++) {
      const [i, k] = cellOf({ x: a.x + ((b.x - a.x) * j) / m, z: a.z + ((b.z - a.z) * j) / m });
      if (!ok(i, k)) return false;
    }
    return true;
  };
  const wayOf = (a, b) => {
    const key = spots.indexOf(a) * 1000 + spots.indexOf(b);
    if (ways.has(key)) return ways.get(key);
    const [si, sk] = cellOf(a), [gi, gk] = cellOf(b), g = new Float64Array(n * n).fill(Infinity), from = new Int32Array(n * n).fill(-1), heap = [[0, si + sk * n]];
    g[si + sk * n] = 0;
    while (heap.length) {
      const [, j] = pop(heap), i = j % n, k = (j - i) / n;
      if (i === gi && k === gk) break;
      for (const [di, dk] of STEPS) {
        const ni = i + di, nk = k + dk;
        if (!ok(ni, nk) || (di && dk && (!ok(i + di, k) || !ok(i, k + dk)))) continue;
        const c = g[j] + (di && dk ? Math.SQRT2 : 1) * C, nj = ni + nk * n;
        if (c < g[nj]) (g[nj] = c), (from[nj] = j), push(heap, [c + hyp(ni - gi, nk - gk) * C, nj]);
      }
    }
    let pts = null;
    if (from[gi + gk * n] >= 0 || (si === gi && sk === gk)) {
      const cells = [];
      for (let j = gi + gk * n; j >= 0; j = from[j]) cells.push({ x: x0 + (j % n) * C, z: z0 + Math.floor(j / n) * C });
      cells.reverse();
      pts = [cells[0]];
      for (let i = 0; i < cells.length - 1; ) {
        let j = cells.length - 1;
        while (j > i + 1 && !line(cells[i], cells[j])) j--;
        pts.push(cells[j]);
        i = j;
      }
    }
    ways.set(key, pts);
    return pts;
  };
  // ---- the people: a round of spots each (no two of a kind running), its stays, a pace and a place in it of her own
  const people = [];
  for (let i = 0; i < F.n && spots.length > 1; i++) {
    const luck = rng((W.seed ^ 0x40be5 ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0), speed = F.walk[0] + luck() * (F.walk[1] - F.walk[0]);
    const kinds = [...new Set(spots.map(p => p.kind))], round = [];
    for (let k = 0; k < F.stops; k++) {
      const pool = kinds.filter(q => !round.length || q !== round[round.length - 1].kind), kind = pool[Math.floor(luck() * pool.length)];
      const of = spots.filter(p => p.kind === kind);
      round.push(of[(i + k) % of.length]);
    }
    if (round[0] === round[round.length - 1]) round.pop();
    // (a spot she has no way to from the one before is left out of her round: nobody jumps)
    for (let k = 0; round.length > 1 && k < round.length; ) wayOf(round[k], round[(k + 1) % round.length]) ? k++ : round.splice((k + 1) % round.length, 1);
    const legs = [];
    let t = 0;
    round.forEach((p, k) => {
      const stay = F.stay[p.kind], dt = stay[0] + luck() * (stay[1] - stay[0]);
      legs.push({ t0: t, t1: t + dt, at: p });
      t += dt;
      const way = round.length > 1 && wayOf(p, round[(k + 1) % round.length]);
      if (!way) return;
      const len = [0];
      for (let j = 1; j < way.length; j++) len.push(len[j - 1] + hyp(way[j].x - way[j - 1].x, way[j].z - way[j - 1].z));
      legs.push({ t0: t, t1: t + len[len.length - 1] / speed, way, len, speed });
      t += len[len.length - 1] / speed;
    });
    people.push({ cls: F.classes[i % F.classes.length], legs, T: t, at: luck() * t });
  }
  return { people, spots };
}

/**
 * Where the would-be hero `i` is at the time `t` (s), and what she does: walks, stands (idle), strikes a dummy
 * (attack), or is in a house (in: not seen). speed: m/s she walks at. Null: there is no such one.
 * @returns {{x:number, y:number, z:number, yaw:number, act:'walk'|'idle'|'attack'|'in', speed:number} | null}
 */
export function hopefulAt(H, i, t, W) {
  const p = H && H.people[i];
  if (!p || !p.legs.length) return null;
  const u = (((t + p.at) % p.T) + p.T) % p.T, leg = p.legs.find(l => u < l.t1) || p.legs[p.legs.length - 1];
  if (leg.at) return { x: leg.at.x, y: floorAt(W, leg.at.x, leg.at.z, W.groundAt(leg.at.x, leg.at.z) + 0.5), z: leg.at.z, yaw: leg.at.yaw, act: leg.at.act, speed: 0 };
  const d = (u - leg.t0) * leg.speed, L = leg.len;
  let j = 1;
  while (j < L.length - 1 && L[j] < d) j++;
  const a = leg.way[j - 1], b = leg.way[j], f = Math.min(1, Math.max(0, (d - L[j - 1]) / (L[j] - L[j - 1] || 1))), x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f;
  return { x, y: floorAt(W, x, z, W.groundAt(x, z) + 0.5), z, yaw: Math.atan2(b.x - a.x, b.z - a.z), act: 'walk', speed: leg.speed };
}
