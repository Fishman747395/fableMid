// The mine, «Шахта», as a map of the game (its plan and numbers: config/mine.js MINE; the map `mine` of island.js
// loadMap): tunnels and chambers cut into rock on two levels joined by a ramp, its way out the adit's mouth to daylight
// (and, past its boss, a lift), both back to its door on the big island (map-ways.js mineWay). A map of its own, as the
// trainee island is (noob-island.js): an island's shell (a small flat land deep under it, never seen; the island's
// layers answer every question the big island's are asked) with the mine laid over it, as the old world lays its
// dungeons over its land (world/dungeon.js): inside the mine's box the ground is the mine's floor.
//   W.shaft     {name, lv, x0, z0, cell, w, h, floor, roofs, rooms, gates, water, hole, rubble, rails, carts, sets,
//               lamps, crystals, mouth, lift, chest}: the plan as the page draws it (client/mine-view.js); `floor`
//               1 a cell of floor, `roofs` m from its floor to its ceiling
//   W.dungeons  [the mine as a dungeon]: its creatures a den (stood when somebody first comes in, stepped only while
//               somebody is in: dungeons.js), its seals (the boss's hall shut while its two elites stand, the vault
//               while its boss does), the names of its chiefs; W.dunAt answers it anywhere in the mine's box
//   W.portals   its two ways out (map-ways.js: `map` 'island', `key` MINE.key): the adit's mouth and the lift
//   W.chestSpots(x0, z0, side)   the vault's chest, a chest of the map (chests.js): each player's own to open, once
//   W.start, W.carStart   where one comes in: before the adit's mouth, looking into the mine; her car in the hall
// Walls: all the rock of the mine's box (boxes of W.solids, merged along the rows); the ceiling: boxes
// that hang (`base`, grid.js) over every square of floor, as low as its lowest floor wants: the camera and a jump stay
// under it, and a ray at a height under it passes (`storey`: a spell's, an arrow's, a creature's shot). Plain functions of a seed: no DOM, no three.js, no Math.random, no clock.
import { MINE as M } from './config/mine.js';
import { GRADES } from './config/dungeon.js';
import { MAP_WAYS } from './config/map-ways.js';
import { SparseGrid, Collision, rects } from './grid.js';
import { makeNoise, rng } from './noise.js';
import { sin, cos, atan2, hypot, PI } from './worldgen/det.js';
import { underShell, bareRest } from './under-shell.js';

const NONE = Object.freeze([]);
const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** @param {number[]} b @param {number} x @param {number} z */
const inBox = (b, x, z) => x >= b[0] && x < b[2] && z >= b[1] && z < b[3];

// ---- the plan: how far inside a shape a point is (less than 0: inside), and the rock's wander
/** @typedef {{key:string, box?:number[], round?:number[], way?:{pts:number[][], w:number, ramp?:boolean}}} Shape */
/** @returns {Shape[]} */
function shapes() {
  /** @type {Shape[]} */
  const list = [];
  for (const [key, r] of Object.entries(M.rooms)) list.push({ key, ...r });
  M.ways.forEach((w, i) => list.push({ key: 'way' + i, way: w }));
  return list;
}
/** @param {number} x @param {number} z @param {number[]} a @param {number[]} b */
const segDist = (x, z, a, b) => {
  const sx = b[0] - a[0], sz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / (sx * sx + sz * sz || 1)));
  return hypot(x - a[0] - sx * t, z - a[1] - sz * t);
};
function inside(s, x, z) {
  if (s.box) {
    const [x0, z0, x1, z1] = s.box, dx = Math.max(x0 - x, x - x1), dz = Math.max(z0 - z, z - z1);
    return dx <= 0 && dz <= 0 ? Math.max(dx, dz) : hypot(Math.max(dx, 0), Math.max(dz, 0));
  }
  if (s.round) return hypot(x - s.round[0], z - s.round[1]) - s.round[2];
  let d = Infinity;
  for (let i = 1; i < s.way.pts.length; i++) d = Math.min(d, segDist(x, z, s.way.pts[i - 1], s.way.pts[i]));
  return d - s.way.w / 2;
}

/** The floor's height at a place of the mine: the level by z (the ramp between), the flooded gallery's dip. */
function floorY(x, z) {
  const [top, low] = M.levels, [r0, r1] = M.ramp, E = M.ease;
  let y;
  if (z <= r0) y = top;
  else if (z >= r1) y = low;
  else {
    // (a straight fall with its ends eased: the slope's mean is the band's, its ends round over E m)
    const s = (z - r0) / (r1 - r0), e = E / (r1 - r0), k = s < e ? (s * s) / (2 * e * (1 - e)) : s > 1 - e ? 1 - ((1 - s) * (1 - s)) / (2 * e * (1 - e)) : (s - e / 2) / (1 - e);
    y = top + (low - top) * k;
  }
  const F = M.flood, b = M.rooms.flood.box;
  if (inBox(b, x, z)) y -= F.deep * ease((x - F.x[0]) / F.ease) * ease((F.x[1] - x) / F.ease);
  return y;
}

/** The mine of a seed, as a map of the game: the same from the same seed. */
export function buildMine(seed = M.seed) {
  const { W, G } = underShell(seed, M.edge, M.deep); // (an island's shell, its land deep under the mine: under-shell.js)

  // ---- the plan's cells: floor where a shape is, its edge wandering by the seed's noise; then cleaned: no lone
  // pillar of rock in a tunnel, no pocket of floor in the rock, nothing the entry does not reach
  const S = shapes(), C = M.cell, pad = M.wall, rough = makeNoise((seed * 131) ^ M.rough.seed);
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const s of S) {
    const b = s.box || (s.round ? [s.round[0] - s.round[2], s.round[1] - s.round[2], s.round[0] + s.round[2], s.round[1] + s.round[2]] : null);
    const pts = b ? [[b[0], b[1]], [b[2], b[3]]] : s.way.pts.flatMap(p => [[p[0] - s.way.w, p[1] - s.way.w], [p[0] + s.way.w, p[1] + s.way.w]]);
    for (const [x, z] of pts) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
  }
  x0 = Math.floor(x0 - pad);
  z0 = Math.floor(z0 - pad);
  const w = Math.ceil((x1 + pad - x0) / C), h = Math.ceil((z1 + pad - z0) / C), floor = new Uint8Array(w * h), home = new Int8Array(w * h).fill(-1);
  const cx = i => x0 + (i + 0.5) * C, cz = j => z0 + (j + 0.5) * C, isF = (i, j) => i >= 0 && j >= 0 && i < w && j < h && floor[j * w + i] === 1;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = cx(i), z = cz(j), wander = rough(x / M.rough.wave, z / M.rough.wave) * M.rough.m * 0.5;
      let best = Infinity, by = -1;
      S.forEach((s, k) => {
        const d = inside(s, x, z);
        if (d < best) (best = d), (by = k);
      });
      if (best + wander < 0) (floor[j * w + i] = 1), (home[j * w + i] = by);
    }
  // (the gates are whole: no wander within them)
  for (const g of M.gates) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inBox(g.box, cx(i), cz(j)) && S.some(s => inside(s, cx(i), cz(j)) < 0)) floor[j * w + i] = 1;
  for (let pass = 0; pass < 2; pass++)
    for (let j = 1; j < h - 1; j++)
      for (let i = 1; i < w - 1; i++) {
        const c = j * w + i, n4 = +isF(i + 1, j) + +isF(i - 1, j) + +isF(i, j + 1) + +isF(i, j - 1);
        if (!floor[c] && n4 >= 3) floor[c] = 1;
        else if (floor[c] && n4 <= 1) floor[c] = 0;
      }
  const cellOf = (x, z) => Math.floor((z - z0) / C) * w + Math.floor((x - x0) / C);
  const reach = new Int32Array(w * h).fill(-1), start = cellOf(M.mouth[0] + M.out.ahead, M.mouth[1]), q = [start];
  if (!floor[start]) throw new Error('the mine\'s entry is not on its floor');
  reach[start] = 0;
  for (let k = 0; k < q.length; k++) {
    const c = q[k], i = c % w;
    for (const n of [i > 0 ? c - 1 : -1, i < w - 1 ? c + 1 : -1, c - w, c + w]) if (n >= 0 && n < w * h && floor[n] && reach[n] < 0) (reach[n] = reach[c] + 1), q.push(n);
  }
  for (let c = 0; c < w * h; c++) if (floor[c] && reach[c] < 0) floor[c] = 0;

  // ---- the ceiling's height over each cell: its room's, smooth across where two meet (a vault, not a step)
  const roofOf = k => (k >= 0 && M.roof[S[k].key]) || M.roof.tunnel;
  const raw = new Float32Array(w * h), roofs = new Float32Array(w * h);
  for (let c = 0; c < w * h; c++) raw[c] = roofOf(home[c] >= 0 ? home[c] : -1);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let s = 0, n = 0;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (i + a >= 0 && j + b >= 0 && i + a < w && j + b < h) (s += raw[(j + b) * w + i + a]), n++;
      roofs[j * w + i] = Math.min(raw[j * w + i], s / n);
    }

  // ---- inside the mine's box the ground is its floor (as a dungeon's: world/dungeon.js)
  const X1 = x0 + w * C, Z1 = z0 + h * C, here = (x, z) => x >= x0 && x < X1 && z >= z0 && z < Z1;
  const wrap = (name, f) => {
    const was = W[name];
    W[name] = (x, z, ...a) => (here(x, z) ? f(x, z) : was(x, z, ...a));
  };
  // (not heightAt: the land's mesh is worked out from it, and the page draws that mesh: it lies deep under the floor, unseen)
  for (const name of ['groundAt', 'surfaceAt', 'floorAt', 'standAt']) wrap(name, floorY);
  wrap('slopeAt', (x, z) => {
    const e = 0.25, sx = (floorY(x + e, z) - floorY(x - e, z)) / (2 * e), sz = (floorY(x, z + e) - floorY(x, z - e)) / (2 * e);
    return { sx, sz, s: Math.sqrt(sx * sx + sz * sz) };
  });
  wrap('seaAt', () => false);
  wrap('deckAt', () => null);
  wrap('roadNear', () => null);
  wrap('roadClear', () => true);
  wrap('biomeAt', () => 'mine');
  wrap('zoneAt', () => 'mine');

  // ---- the walls: all the rock of the box, cut into boxes (runs along a row, stacked while the same run goes on in
  // the next rows). All of it, not a shell: a body put past a thin wall (a creature's blink behind her, a free place
  // looked for by her back) would walk free in the rock behind it
  W.solids = new SparseGrid(16);
  W.col = new Collision(W.solids, { cell: W.VC, get: W.vegCell });
  let walls = 0;
  rects(w, h, (i, j) => floor[j * w + i] === 0, () => true, (i0, i1, j0, j1) => (walls++, W.solids.add({ minX: x0 + i0 * C, maxX: x0 + (i1 + 1) * C, minZ: z0 + j0 * C, maxZ: z0 + (j1 + 1) * C, small: false })));
  // the ceiling: a hanging box over each square of RC cells that has floor (none under the shaft's hole), its foot
  // the lowest of its floor's ceilings; squares of one foot side by side along a row are one box
  const RC = Math.round(M.roofCell / C), sw = Math.ceil(w / RC), sh = Math.ceil(h / RC), base = new Float32Array(sw * sh).fill(NaN), hole = M.rooms.shaft.round;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (!floor[j * w + i]) continue;
      const s = Math.floor(j / RC) * sw + Math.floor(i / RC), top = floorY(cx(i), cz(j)) + roofs[j * w + i];
      if (!(base[s] <= top)) base[s] = Math.round(top * 100) / 100;
    }
  for (let sj = 0; sj < sh; sj++)
    for (let si = 0; si < sw; si++) {
      const mx = x0 + (si + 0.5) * RC * C, mz = z0 + (sj + 0.5) * RC * C;
      if (hypot(mx - hole[0], mz - hole[1]) < M.hole.r + RC * C * 0.5) base[sj * sw + si] = NaN;
    }
  rects(sw, sh, (i, j) => base[j * sw + i] === base[j * sw + i], (a, b) => base[a] === base[b], (i0, i1, j0, j1) => W.solids.add({ minX: x0 + i0 * RC * C, maxX: x0 + (i1 + 1) * RC * C, minZ: z0 + j0 * RC * C, maxZ: z0 + (j1 + 1) * RC * C, base: base[j0 * sw + i0], small: false, storey: true }), sw); // (storey: a ray at a height under it does not meet it, grid.js ray: a spell, an arrow, a shot)

  // ---- the plan's things: the shaft's heap (a wall), the carts (she may stand on one), the water, the rails
  const rubble = [], RB = M.rubble;
  for (let a = -RB.r; a <= RB.r; a += RB.step) for (let b = -RB.r; b <= RB.r; b += RB.step) if (hypot(a, b) <= RB.r) rubble.push({ x: hole[0] + a, z: hole[1] + b });
  for (const p of rubble) W.solids.add({ minX: p.x - RB.step / 2, maxX: p.x + RB.step / 2, minZ: p.z - RB.step / 2, maxZ: p.z + RB.step / 2, small: false });
  const carts = M.carts.map(([x, z, yaw]) => {
    const y = floorY(x, z), along = Math.abs(sin(yaw)) > 0.5, [hw, hl] = M.cart.half, ex = along ? hl : hw, ez = along ? hw : hl;
    W.solids.add({ minX: x - ex, maxX: x + ex, minZ: z - ez, maxZ: z + ez, top: y + M.cart.top, small: false });
    return { x, y, z, yaw };
  });
  const F = M.flood, fb = M.rooms.flood.box, pools = [{ x0: fb[0], z0: fb[1], x1: fb[2], z1: fb[3], y: F.water }];
  const rails = M.rails.map(([ax, az, bx, bz]) => ({ a: { x: ax, z: az }, b: { x: bx, z: bz } }));

  // ---- the dress: timber sets across the tunnels (a lamp on every few), lamps along the chambers' walls, the vein's crystals
  const R = rng((seed * 7919) ^ 0x3a11), roomAt = (x, z) => S.find(s => !s.way && inside(s, x, z) < 1);
  /** m from a place to the rock along a way (unit dx, dz), at most `far`. */
  const toRock = (x, z, dx, dz, far = 12) => {
    let d = 0;
    while (d < far && isF(Math.floor((x + dx * (d + 0.25) - x0) / C), Math.floor((z + dz * (d + 0.25) - z0) / C))) d += 0.25;
    return d;
  };
  const sets = [], lamps = [];
  for (const wy of M.ways)
    for (let i = 1; i < wy.pts.length; i++) {
      const a = wy.pts[i - 1], b = wy.pts[i], L = hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, yaw = atan2(ux, uz);
      for (let s = M.sets.every / 2; s < L; s += M.sets.every) {
        const x = a[0] + ux * s, z = a[1] + uz * s;
        if (roomAt(x, z) || M.gates.some(g => inBox(g.box, x, z)) || !isF(Math.floor((x - x0) / C), Math.floor((z - z0) / C))) continue;
        // (her left is (cos yaw, −sin yaw): the posts stand at the rock either side, a little off it)
        const left = toRock(x, z, uz, -ux) - M.sets.inset, right = toRock(x, z, -uz, ux) - M.sets.inset;
        const set = { x, z, y: floorY(x, z), yaw, left, right, roof: roofs[cellOf(x, z)] };
        if (sets.length % M.lamps.every === 0) lamps.push({ x, z, y: set.y + set.roof - 1.2, on: 'set' });
        sets.push(set);
      }
    }
  // (in a box of a chamber: a set across it every M.sets.room m along it, its beam under the ceiling, its posts at the rock)
  for (const s of S) {
    if (!s.box || s.key === 'vault') continue;
    const [bx0, bz0, bx1, bz1] = s.box, long = bx1 - bx0 >= bz1 - bz0, L = long ? bx1 - bx0 : bz1 - bz0, yaw = long ? PI / 2 : 0;
    for (let d = M.sets.room / 2; d < L; d += M.sets.room) {
      const x = long ? bx0 + d : (bx0 + bx1) / 2, z = long ? (bz0 + bz1) / 2 : bz0 + d, lx = cos(yaw), lz = -sin(yaw);
      if (!isF(Math.floor((x - x0) / C), Math.floor((z - z0) / C))) continue;
      sets.push({ x, z, y: floorY(x, z), yaw, left: toRock(x, z, lx, lz, 30) - M.sets.inset, right: toRock(x, z, -lx, -lz, 30) - M.sets.inset, roof: roofs[cellOf(x, z)], room: s.key });
    }
  }
  for (const s of S) {
    if (s.way || s.key === 'vault') continue;
    // (round the room, just inside its edge, one every M.lamps.room m; each on the rock, looking into the room)
    const ring = s.box ? boxRing(s.box) : roundRing(s.round);
    for (let d = M.lamps.room / 2; d < ring.len; d += M.lamps.room) {
      const p = ring.at(d), x = p.x - p.nx * 1.4, z = p.z - p.nz * 1.4;
      if (!isF(Math.floor((x - x0) / C), Math.floor((z - z0) / C))) continue;
      const back = toRock(x, z, p.nx, p.nz, 4), wx = x + p.nx * back, wz = z + p.nz * back;
      lamps.push({ x: wx - p.nx * 0.3, z: wz - p.nz * 0.3, y: floorY(x, z) + 3.4, on: 'wall', yaw: atan2(-p.nx, -p.nz), room: s.key });
    }
  }
  const vb = M.rooms.vault.box;
  lamps.push({ x: (vb[0] + vb[2]) / 2, z: vb[1] + 1, y: floorY(vb[0] + 6, vb[1] + 1) + 3.4, on: 'wall', yaw: 0, room: 'vault' });
  const crystals = [], vein = M.rooms.vein.box, ring = boxRing(vein);
  for (let d = 0; d < ring.len; d += M.crystals.every) {
    const p = ring.at(d), back = toRock(p.x - p.nx * 3, p.z - p.nz * 3, p.nx, p.nz, 6), x = p.x - p.nx * 3 + p.nx * (back - M.crystals.from), z = p.z - p.nz * 3 + p.nz * (back - M.crystals.from);
    if (back > 5 || !isF(Math.floor((x - x0) / C), Math.floor((z - z0) / C))) continue; // (no rock there: a tunnel's mouth)
    crystals.push({ x, z, y: floorY(x, z) + R() * 2.2, yaw: atan2(-p.nx, -p.nz), s: 0.7 + R() * 0.9 });
  }

  // ---- the ways out (map-ways.js: the door on the big island is their twin) and where one comes in
  /** @param {string} id @param {string} name @param {number[]} at @param {number} yaw @param {{x:number, z:number, yaw:number}} to */
  const way = (id, name, at, yaw, to) => ({ id, key: M.key, map: 'island', name, x: at[0], z: at[1], y: floorY(at[0], at[1]), r: MAP_WAYS.r, yaw, to, exit: true });
  const inAt = { x: M.mouth[0] + M.out.ahead, z: M.mouth[1], yaw: PI / 2 };
  W.portals.push(way('mine_out', M.out.name, M.mouth, PI / 2, inAt), way('mine_lift', M.out.lift, M.lift, -PI / 2, { x: M.lift[0] - M.out.ahead, z: M.lift[1], yaw: -PI / 2 }));
  W.start = { x: inAt.x, z: inAt.z, yaw: inAt.yaw, name: M.name, dummies: false };
  W.carStart = { x: M.car[0], z: M.car[1], yaw: M.car[2] };
  W.cars = [{ type: 'sport', color: 0xd93025, x: M.car[0], z: M.car[1], yaw: M.car[2], starter: true }];
  W.riseAt = () => W.start; // (fallen, she rises at the entry)

  // ---- the mine as a dungeon: its seals (a gate is the floor in its box; how deep behind them each cell lies, by a
  // walk from the entry: 2g behind g gates, 2g + 1 in gate g) and its creatures' spots
  const gateOf = new Int8Array(w * h).fill(-1);
  M.gates.forEach((g, k) => {
    for (let c = 0; c < w * h; c++) if (floor[c] && inBox(g.box, cx(c % w), cz(Math.floor(c / w)))) gateOf[c] = k;
  });
  const gates = M.gates.length, seal = new Uint8Array(w * h).fill(2 * gates);
  for (let g = gates; g >= 0; g--) {
    const far = new Int8Array(w * h), wq = [start];
    far[start] = 1;
    for (let k = 0; k < wq.length; k++) {
      const c = wq[k], i = c % w;
      for (const n of [i > 0 ? c - 1 : -1, i < w - 1 ? c + 1 : -1, c - w, c + w]) if (n >= 0 && n < w * h && floor[n] && !far[n] && gateOf[n] < g) (far[n] = 1), wq.push(n);
    }
    for (let c = 0; c < w * h; c++) if (far[c] && gateOf[c] < 0) seal[c] = 2 * g;
  }
  for (let c = 0; c < w * h; c++) if (gateOf[c] >= 0) seal[c] = 2 * gateOf[c] + 1;
  /** @type {any[]} */
  const spots = M.spots.map(s => ({ kind: s.kind, x: s.at[0], z: s.at[1], lv: s.lv, n: s.n, grade: 1, back: s.warden || s.lead ? M.back.elite : M.back.mob, ...(s.lead ? { lead: true } : {}), ...(s.warden ? { warden: true } : {}), ...(s.way ? { way: s.way, loop: false } : {}) }));
  const B = M.boss;
  // (its experience follows its health, as every creature's: a dungeon's boss's grade times its own share of it)
  spots.push({ kind: B.kind, x: B.at[0], z: B.at[1], lv: B.lv, n: 1, grade: GRADES.length - 1, back: M.back.boss, boss: true, warden: true, leader: true, name: B.name, hp: B.hp, dmg: B.dmg, worth: B.hp });
  const wardens = spots.filter(s => s.warden).length, gmb = M.gates.map(g => g.wardens);
  if (gmb.flat().some(k => k >= wardens)) throw new Error('a gate of the mine names a warden it has not');
  const d = {
    id: 'mine', i: 0, own: true, name: M.name, sub: `ур. ${M.lv[0]}–${M.lv[1]}`, lv: M.lv, x0, z0, x1: X1, z1: Z1, cell: C, w, h, floor, gates, gmb, seal, spots,
    vault: M.gates.findIndex(g => g.wardens.includes(wardens - 1)), // (the gate its boss holds: the vault's, dungeons.js sealWords)
    chiefs: spots.filter(s => s.name),
    /** How deep behind the seals a place lies; -1: not the floor. */
    sealAt: (x, z) => (here(x, z) && floor[cellOf(x, z)] ? seal[cellOf(x, z)] : -1),
  };
  W.dungeons = [d];
  W.dunAt = (x, z) => (here(x, z) ? d : null);
  // (no grass, no birds, no rain down here: the page asks W.dunAt)

  // ---- the vault's chest: a chest of the map, the only one (chests.js asks a square of the map for its places)
  const [chx, chz, chyaw] = M.chest, chest = { x: chx, y: floorY(chx, chz), z: chz, yaw: chyaw, by: 'vault', lv: B.lv, tier: /** @type {'D'} */ ('D'), rare: M.vault.rare, wait: M.vault.wait };
  W.chestSpots = (sx, sz, side) => (chest.x >= sx && chest.x < sx + side && chest.z >= sz && chest.z < sz + side ? [chest] : NONE);

  W.shaft = {
    name: M.name, lv: M.lv, x0, z0, cell: C, w, h, floor, roofs, walls, seal,
    rooms: Object.fromEntries(S.filter(s => !s.way).map(s => [s.key, s.box ? { box: s.box } : { round: s.round }])),
    gates: M.gates.map(g => ({ box: g.box })), water: pools, hole: { x: hole[0], z: hole[1], r: M.hole.r, y: floorY(hole[0], hole[1]) + roofOf(S.findIndex(s => s.key === 'shaft')), up: M.hole.up }, rubble: { x: hole[0], z: hole[1], r: RB.r, y: floorY(hole[0], hole[1]) },
    rails, carts, sets, lamps, crystals, mouth: W.portals[0], lift: W.portals[1], chest,
  };

  bareRest(W, G); // (the island's shell: what its drawers and systems ask, all of it none here)
  return W;
}

/** A box's edge as a way round it: its length, and a point d m along it with the way out of the box there (nx, nz). @param {number[]} b */
function boxRing(b) {
  const [x0, z0, x1, z1] = b;
  const sides = [[x0, z0, x1, z0, 0, -1], [x1, z0, x1, z1, 1, 0], [x1, z1, x0, z1, 0, 1], [x0, z1, x0, z0, -1, 0]];
  const len = 2 * (x1 - x0 + z1 - z0);
  return {
    len,
    at(d) {
      for (const [ax, az, bx, bz, nx, nz] of sides) {
        const l = Math.abs(bx - ax) + Math.abs(bz - az);
        if (d <= l) return { x: ax + ((bx - ax) * d) / l, z: az + ((bz - az) * d) / l, nx, nz };
        d -= l;
      }
      return { x: x0, z: z0, nx: -1, nz: 0 };
    },
  };
}
/** A round's edge as a way round it (as boxRing). @param {number[]} c */
function roundRing(c) {
  const [x, z, r] = c;
  return { len: 2 * PI * r, at: d => ({ x: x + sin(d / r) * r, z: z + cos(d / r) * r, nx: sin(d / r), nz: cos(d / r) }) };
}
