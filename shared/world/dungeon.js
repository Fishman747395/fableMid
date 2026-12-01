// The dungeons (shared/config/dungeon.js): MID's plans (shared/world/dungeon-data.js) laid past the east edge of the world,
// a flat floor between walls of rock, a portal there and back, the places of their creatures. The last step of the world
// but the real cities: it wraps the ground, the zones and the edge of the world so that every system (her, the creatures,
// the cars, the camera, the browser's prediction) finds the dungeon's floor and walls where it is.
//   W.dungeons      [{id, i, name, sub, lv, x0, z0, x1, z1, y, cell, w, h, floor, seal, ent, spots, chiefs, …}] (layDungeon below)
//   W.dunAt(x, z)   the dungeon there, or null
//   W.portals       + {id, dun, di, name, sub, lv, x, y, z, r, yaw, to: {x, z, yaw}, inner?, seal?}: the rings one walks
//                   into (shared/dungeons.js): a dungeon's own in the row by МИД and its way back by the entrance; in the
//                   Amber Labyrinth the pads between its sectors (`inner`), the last one into the final boss's hall (`seal`)
// A place is found by what it is: the row of portals by the road out of МИД that its shop stands at, never typed in.
// One plan is laid by layDungeon wherever a map wants it: the old world's six here, the deep map's (shared/deep-map.js)
// in a row of their own; their rings are the map's (ringsOf here, the pads by padsOf).
import { DUNGEON, DUNGEONS, DEN } from '../config/dungeon.js';
import { SPECIES, SUBS } from '../config/bestiary.js';
import { BANDS } from '../config/progress.js';
import { DUNGEON_PLANS } from './dungeon-data.js';
import { hyp } from './util.js';
import { rects } from '../grid.js';
import { beastOf } from '../subs.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// MID's grid: runs of rock and floor (rock first, base 36) into one byte a cell
function decode(P) {
  const f = new Uint8Array(P.w * P.h);
  let p = 0, v = 0;
  for (const s of P.g.split(',')) {
    const n = parseInt(s, 36);
    if (v) f.fill(1, p, p + n);
    p += n;
    v ^= 1;
  }
  return f;
}

/** A plan as it is laid: MID's, or its mirror left to right (every x of it → w − 1 − x), its floor decoded. @param {{plan:string, mirror?:boolean}} cfg */
export function planOf(cfg) {
  const P = DUNGEON_PLANS[cfg.plan], f = decode(P);
  if (!cfg.mirror) return { ...P, floor: f };
  const w = P.w, fx = i => w - 1 - i, g = new Uint8Array(f.length);
  for (let j = 0; j < P.h; j++) for (let i = 0; i < w; i++) g[j * w + fx(i)] = f[j * w + i];
  const pairs = l => l.map((v, k) => (k % 2 ? v : fx(v)));
  return {
    ...P, floor: g, ent: [fx(P.ent[0]), P.ent[1]], fin: [fx(P.fin[0]), ...P.fin.slice(1)], minis: P.minis.map(m => [m[0], fx(m[1]), ...m.slice(2)]),
    mobs: P.mobs.map((v, k) => (k % 5 ? v : fx(v))), pats: P.pats.map(p => [...p.slice(0, 4), ...pairs(p.slice(4))]), gates: P.gates.map(pairs),
    portals: P.portals.map(q => [fx(q[0]), q[1], fx(q[2]), ...q.slice(3)]),
  };
}

/**
 * @param C  the world being built: {W, solids}
 * @param {{x0:number, row:{x:number, z:number, yaw:number}[]} | null} [lay]  a map that lays them itself (the island:
 *   island-doors.js): the first one's west edge, and where each one's way in stands (its yaw: the way one comes out)
 */
export function dungeons(C, lay = null) {
  const { W, solids } = C;
  W.dungeons = [];
  W.portals = [];
  const row = lay ? lay.row : portalRow(W, DUNGEONS.length), west = lay ? lay.x0 : DUNGEON.x0;
  let x0 = west;
  DUNGEONS.forEach((cfg, i) => {
    const P = planOf(cfg), at = row[i], d = layDungeon(solids, cfg, P, i, { x0, z0: DUNGEON.z0, y: DUNGEON.y, wall: DUNGEON.wall, roof: DUNGEON.roof });
    W.portals.push(...ringsOf(W, d, P, at), ...padsOf(d, P));
    if (W.clearVeg) W.clearVeg({ minX: at.x - 10, maxX: at.x + 10, minZ: at.z - 10, maxZ: at.z + 10 });
    W.dungeons.push(d);
    x0 += P.w * DUNGEON.cell + DUNGEON.gap;
  });
  // (west of the first dungeon there is none: the open world asks this on every step, and is answered at once)
  W.dunAt = (x, z) => {
    if (x < west) return null;
    for (const d of W.dungeons) if (x >= d.x0 && x < d.x1 && z >= d.z0 && z < d.z1) return d;
    return null;
  };
  // the ground and the rest: a dungeon's floor is flat, there is no water, no road, no city
  const wrap = (name, f) => {
    const was = W[name];
    W[name] = (x, z, ...a) => {
      const d = W.dunAt(x, z);
      return d ? f(d, x, z, ...a) : was(x, z, ...a);
    };
  };
  wrap('groundAt', d => d.y);
  wrap('surfaceAt', d => d.y);
  wrap('heightAt', d => d.y);
  wrap('floorAt', d => d.y);
  wrap('standAt', d => d.y);
  wrap('slopeAt', () => ({ sx: 0, sz: 0, s: 0 }));
  wrap('seaAt', () => false);
  wrap('riverAt', () => false);
  wrap('deckAt', () => null);
  wrap('roadNear', () => null);
  wrap('inCity', () => false);
  wrap('biomeAt', d => d.id);
  wrap('zoneAt', (d, x, z) => (Math.hypot(x - d.ent.x, z - d.ent.z) < DUNGEON.gate ? d.id + '_gate' : d.id));
  const clampEdge = W.clampEdge;
  W.clampEdge = p => {
    if (!W.dunAt(p.x, p.z)) clampEdge(p);
  };
}

// The row of the portals by МИД: the road out of the city that its shop (the kiosk) stands at; from the point of it nearest
// to the shop, `past` m on along it away from the city; `side` m off its middle on the side away from the shop, one portal
// every `gap` m along it on open ground (no wall, no water, not steep), facing the road. [{x, z, yaw}]
function portalRow(W, n) {
  const R = DUNGEON.row, k = W.kiosk;
  let rd = W.roads[0], i0 = 0, bd = Infinity;
  for (const r of W.roads)
    r.pts.forEach((p, i) => {
      const d = hyp(p[0] - k.x, p[1] - k.z);
      if (!W.inCity(p[0], p[1]) && d < bd) (rd = r), (i0 = i), (bd = d);
    });
  const pts = rd.pts;
  const dir = hyp(pts[Math.min(i0 + 1, pts.length - 1)][0], pts[Math.min(i0 + 1, pts.length - 1)][1]) >= hyp(pts[i0][0], pts[i0][1]) ? 1 : -1; // (away from the city's middle)
  // the road's points from the shop on, and the way along it to each
  const way = [];
  for (let i = i0, s = 0; i >= 0 && i < pts.length; i += dir) {
    if (way.length) s += hyp(pts[i][0] - way[way.length - 1].x, pts[i][1] - way[way.length - 1].z);
    way.push({ x: pts[i][0], z: pts[i][1], s });
  }
  const along = s => {
    let j = 1;
    while (j < way.length - 1 && way[j].s < s) j++;
    const a = way[j - 1], b = way[j], L = b.s - a.s || 1, t = clamp((s - a.s) / L, 0, 1), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, ux, uz };
  };
  const at = along(0), side = (k.x - at.x) * -at.uz + (k.z - at.z) * at.ux > 0 ? -1 : 1; // (the shop's side of the road: the other one)
  const open = (x, z) => {
    for (let a = -R.clear; a <= R.clear; a += 3) for (let b = -R.clear; b <= R.clear; b += 3) if (W.col.blocked(x + a, z + b) || W.seaAt(x + a, z + b) || W.riverAt(x + a, z + b)) return false;
    return W.slopeAt(x, z).s < 0.15 && !W.inCity(x, z);
  };
  const out = [];
  for (let s = R.past; out.length < n && s < R.past + 40 * R.gap; s += R.gap / 2) {
    const q = along(s), nx = -q.uz * side, nz = q.ux * side, x = q.x + nx * R.side, z = q.z + nz * R.side;
    if (out.length && hyp(x - out[out.length - 1].x, z - out[out.length - 1].z) < R.gap - 0.01) continue;
    if (open(x, z)) out.push({ x, z, yaw: Math.atan2(-nx, -nz) }); // (it faces the road)
  }
  if (out.length < n) throw new Error('no room for the row of portals by the road ' + rd.id);
  return out;
}

/**
 * One plan laid with its north-west corner at (x0, z0): its floor (flat, at y), its walls (the rock within two cells of
 * the floor; with `solid`, all the rock of its box), its seals (MID's gates, each held by its wardens; with `cage`, one
 * more round a chest by the final boss, held by the boss), how deep each cell lies, and the places of its creatures.
 * Its rings are the map's: ringsOf (the old world's), padsOf (the Labyrinth's, wherever it lies).
 * @param solids  the map's walls (grid.js SparseGrid) @param cfg  its line (config/dungeon.js DUNGEONS, config/deep.js DEEP)
 * @param P  its plan (planOf) @param {number} i  its number in W.dungeons
 * @param {{x0:number, z0:number, y:number, wall:number, roof:number, solid?:boolean, cage?:{r:number, from:number, to:number}}} o
 */
export function layDungeon(solids, cfg, P, i, o) {
  const cell = DUNGEON.cell, x0 = o.x0, z0 = o.z0, floor = P.floor, w = P.w, h = P.h;
  const d = /** @type {any} */ ({ id: cfg.key, i, name: cfg.name, lv: cfg.lv, sub: `ур. ${cfg.lv[0]}–${cfg.lv[1]}`, x0, z0, x1: x0 + w * cell, z1: z0 + h * cell, y: o.y, wall: o.wall, roof: o.roof, cell, w, h, floor });
  const cx = i => x0 + (i + 0.5) * cell, cz = j => z0 + (j + 0.5) * cell;
  const isFloor = (i, j) => i >= 0 && j >= 0 && i < w && j < h && floor[j * w + i] === 1;
  d.isFloor = (x, z) => isFloor(Math.floor((x - x0) / cell), Math.floor((z - z0) / cell));
  d.ent = { x: cx(P.ent[0]), z: cz(P.ent[1]) };
  // The walls: the rock within two cells of the floor (the rock further in nobody reaches), cut into rectangles (runs along a row,
  // stacked while the same run goes on in the next rows); `solid`: the rest of the rock too, not drawn (d.walls are the drawn ones)
  const edge = new Uint8Array(w * h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (floor[j * w + i]) continue;
      let near = false;
      for (let b = -2; b <= 2 && !near; b++) for (let a = -2; a <= 2 && !near; a++) near = isFloor(i + a, j + b);
      if (near) edge[j * w + i] = 1;
    }
  const box = (i0, i1, j0, j1) => solids.add({ minX: x0 + i0 * cell, maxX: x0 + (i1 + 1) * cell, minZ: z0 + j0 * cell, maxZ: z0 + (j1 + 1) * cell, small: false });
  d.walls = [];
  rects(w, h, (i, j) => edge[j * w + i] === 1, () => true, (i0, i1, j0, j1) => (d.walls.push({ i0, i1, j0, j1 }), box(i0, i1, j0, j1)));
  if (o.solid) rects(w, h, (i, j) => !floor[j * w + i] && !edge[j * w + i], () => true, box);
  // The Labyrinth's pads: a pair for each of MID's portals between two sectors (a, the way on; b, the way back); the last pair
  // leads into the final boss's hall: it is the Labyrinth's seal
  const pads = P.portals.map((q, n) => ({ a: [q[0], q[1]], b: [q[2], q[3]], seal: n === P.portals.length - 1 }));
  const links = new Map();
  for (const p of pads) links.set(p.a[1] * w + p.a[0], p.b[1] * w + p.b[0]).set(p.b[1] * w + p.b[0], p.a[1] * w + p.a[0]);
  // The seals: MID's gates, each shut while a warden of its own lives (gmb: their places in the list of wardens), one behind
  // another (Kyiv's three rings); the Labyrinth's seal is its last pad. Each cell of the floor is marked how deep behind them
  // it lies: 2g for the room behind g seals (0: the dungeon's way from the entrance), 2g + 1 for the cells of seal g itself
  const gates = P.gates.slice(), gmb = P.gmb.slice();
  // (the cage: the ring of cells round the chest, the last seal, held by the boss: its place among the wardens follows MID's)
  const cage = o.cage ? cageOf(P, isFloor, o.cage) : null;
  if (cage) {
    while (gates.length < gmb.length) gates.push([]); // (a seal of MID's with no cells of its own: the Labyrinth's last pad)
    gates.push(cage.ring);
    gmb.push([P.minis.length]);
  }
  d.gates = gmb.length;
  d.gmb = gmb;
  const gateOf = new Int8Array(w * h).fill(-1);
  gates.forEach((cells, g) => {
    for (let k = 0; k < cells.length; k += 2) if (isFloor(cells[k], cells[k + 1])) gateOf[cells[k + 1] * w + cells[k]] = g;
  });
  const last = pads.length ? pads[pads.length - 1] : null, cut = last ? new Set([last.a[1] * w + last.a[0], last.b[1] * w + last.b[0]]) : new Set();
  // a walk from the entrance through the floor, the pads a step each; `open` seals let through (the others are walls)
  const walk = open => {
    const far = new Int32Array(w * h).fill(-1), start = P.ent[1] * w + P.ent[0], q = [start];
    far[start] = 0;
    for (let k = 0; k < q.length; k++) {
      const c = q[k], ci = c % w, cj = (c - ci) / w, next = [];
      if (ci > 0) next.push(c - 1);
      if (ci < w - 1) next.push(c + 1);
      if (cj > 0) next.push(c - w);
      if (cj < h - 1) next.push(c + w);
      if (links.has(c) && (open > 0 || !cut.has(c))) next.push(links.get(c));
      for (const n of next) if (far[n] < 0 && floor[n] && gateOf[n] < open) (far[n] = far[c] + 1), q.push(n);
    }
    return far;
  };
  d.seal = new Uint8Array(w * h).fill(2 * d.gates); // (what no walk reaches: as deep as it goes)
  for (let g = d.gates; g >= 0; g--) {
    const far = walk(g);
    for (let k = 0; k < w * h; k++) if (far[k] >= 0 && gateOf[k] < 0) d.seal[k] = 2 * g;
  }
  for (let k = 0; k < w * h; k++) if (gateOf[k] >= 0) d.seal[k] = 2 * gateOf[k] + 1;
  /** How deep behind the seals a place lies (d.seal); -1: not this dungeon's floor. */
  d.sealAt = (x, z) => {
    const i = Math.floor((x - x0) / cell), j = Math.floor((z - z0) / cell);
    return isFloor(i, j) ? d.seal[j * w + i] : -1;
  };
  // how deep each cell is: the walk to it from the entrance (a pad a step), as a share of the farthest
  const depth = walk(d.gates);
  let deepest = 1;
  for (let k = 0; k < w * h; k++) if (depth[k] > deepest) deepest = depth[k];
  const share = (i, j) => Math.max(0, depth[j * w + i]) / deepest;

  // The places of its creatures (shared/dungeons.js stands them there): MID's single creatures (a share of them: DUNGEON.keep),
  // its patrols, its wardens and its final boss. A creature's level: by how deep it stands, in the dungeon's levels, as far as its
  // tier's band allows; a warden at least DEN.deep of the way up, the boss at the top. A kind may be a kind's sort ('wolf/ice')
  const kindOf = v => {
    const k = pickKind(v);
    if (!k) throw new Error(`${d.id}: no kind of this game for ${v}`);
    return k;
  };
  const famOf = f => kindOf(cfg.fams[P.fams[f]]);
  const lvOf = (k, f) => {
    const B = BANDS[beastOf(k.kind, k.sub).tier];
    if (B[0] > cfg.lv[0] || B[1] < cfg.lv[0]) throw new Error(`${d.id}: a ${k.kind} is not of a tier a hero of level ${cfg.lv[0]} has opened`);
    return clamp(Math.round(cfg.lv[0] + (cfg.lv[1] - cfg.lv[0]) * clamp(f, 0, 1)), B[0], B[1]);
  };
  const spot = (i, j, k, f, grade, more = {}) => ({ x: cx(i), z: cz(j), kind: k.kind, ...(k.sub ? { sub: k.sub } : {}), lv: lvOf(k, f), grade, ...more });
  d.spots = [];
  for (let k = 0, s = 0; k < P.mobs.length; k += 5, s++) {
    const [mi, mj, f, , flags] = P.mobs.slice(k, k + 5);
    if ((s * DUNGEON.keep) % 1 >= DUNGEON.keep - 1e-9 && DUNGEON.keep < 1) continue; // (every other one by a fixed rule: the same on every machine)
    if (!isFloor(mi, mj) || hyp(cx(mi) - d.ent.x, cz(mj) - d.ent.z) < DUNGEON.gate + 6 || d.seal[mj * w + mi] % 2) continue; // (nobody at the door, nobody in the gate)
    if (cage && d.seal[mj * w + mi] === 2 * d.gates) continue; // (nobody in the cage with the chest)
    const kind = famOf(f);
    // (a pack stands where MID had one creature: PACK.size of them, in turn; MID's seasoned one is its pack's leader)
    d.spots.push(spot(mi, mj, kind, share(mi, mj), 1, { n: DEN.pack[0] + (d.spots.length % (DEN.pack[1] - DEN.pack[0] + 1)), ...(flags & 1 ? { lead: true } : {}), ...(flags & 4 ? { still: true } : {}) }));
  }
  for (const p of P.pats) {
    const [f, , count, loop] = p, cells = [];
    for (let k = 4; k + 1 < p.length; k += 2) if (isFloor(p[k], p[k + 1])) cells.push([p[k], p[k + 1]]);
    const way = cells.filter((q, k) => k % DEN.every === 0 || k === cells.length - 1).map(([a, b]) => [cx(a), cz(b)]);
    if (way.length < 2) continue;
    const kind = famOf(f);
    d.spots.push(spot(cells[0][0], cells[0][1], kind, share(cells[0][0], cells[0][1]), 1, { n: Math.max(1, Math.min(count, DEN.most)), way, loop: !!loop }));
  }
  if (P.minis.length !== cfg.minis.length) throw new Error(`${d.id}: MID has ${P.minis.length} wardens, the config ${cfg.minis.length}`);
  P.minis.forEach((m, k) => d.spots.push(spot(m[1], m[2], kindOf(cfg.minis[k][0]), Math.max(DEN.deep, share(m[1], m[2])), 3, { warden: true, name: cfg.minis[k][1] })));
  d.spots.push(spot(P.fin[0], P.fin[1], kindOf(cfg.boss[0]), 1, 4, { boss: true, name: cfg.boss[1], ...(cage ? { warden: true } : {}) }));
  d.chiefs = d.spots.filter(s => s.warden || s.boss); // (the named ones: their names for the page, shared/dungeons.js titleOf)
  if (cage) Object.assign(d, { vault: d.gates - 1, chest: { x: cx(cage.at[0]), z: cz(cage.at[1]), yaw: Math.atan2(cx(P.fin[0]) - cx(cage.at[0]), cz(P.fin[1]) - cz(cage.at[1])) } }); // (it looks at the boss)
  return d;
}

/**
 * The cage of the chest by the final boss: the free square of floor of side 2r + 3 cells whose middle is nearest to the
 * boss's cell but `from` cells from it at least (`to` at most), out of every gate of MID's; its ring of cells (r from the
 * middle) the seal, the cells inside it behind it. Searched in a fixed order: the same on every machine.
 */
function cageOf(P, isFloor, C) {
  const [fx, fz] = P.fin, inGate = new Set();
  for (const cells of P.gates) for (let k = 0; k < cells.length; k += 2) inGate.add(cells[k + 1] * P.w + cells[k]);
  let best = null, bd = Infinity;
  for (let j = fz - C.to; j <= fz + C.to; j++)
    for (let i = fx - C.to; i <= fx + C.to; i++) {
      const dd = Math.hypot(i - fx, j - fz);
      if (dd < C.from || dd > C.to || dd >= bd) continue;
      let ok = true;
      for (let b = -C.r - 1; b <= C.r + 1 && ok; b++) for (let a = -C.r - 1; a <= C.r + 1 && ok; a++) ok = isFloor(i + a, j + b) && !inGate.has((j + b) * P.w + i + a);
      if (ok) (best = [i, j]), (bd = dd);
    }
  if (!best) throw new Error('no room for the chest\'s cage by the boss of a plan');
  const ring = [];
  for (let b = -C.r; b <= C.r; b++) for (let a = -C.r; a <= C.r; a++) if (Math.max(Math.abs(a), Math.abs(b)) === C.r) ring.push(best[0] + a, best[1] + b);
  return { at: best, ring };
}

/**
 * A kind of this game for a family of MID's, as the config names it: a kind ('wolf'), a kind's sort ('wolf/ice'), or a
 * list of them, the first this game has (a sort another part of the game brings: config/deep.js). Null: none.
 * @param {string | string[]} v @returns {{kind:string, sub?:string} | null}
 */
export function pickKind(v) {
  for (const name of [v].flat()) {
    const [kind, sub] = name.split('/');
    if (SPECIES[kind] && (!sub || (SUBS[kind] && SUBS[kind][sub]))) return sub ? { kind, sub } : { kind };
  }
  return null;
}

/** A spot of open floor `m` m from a cell of a dungeon, the first of eight ways that has it (a 3 × 3 of floor round it): where one comes out of a ring. */
export function besideOf(d, i, j, m) {
  const isFloor = (a, b) => a >= 0 && b >= 0 && a < d.w && b < d.h && d.floor[b * d.w + a] === 1;
  const free = (a, b, r) => {
    for (let q = -r; q <= r; q++) for (let p = -r; p <= r; p++) if (!isFloor(a + p, b + q)) return false;
    return true;
  };
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4, ii = Math.round(i + (Math.sin(a) * m) / d.cell), jj = Math.round(j + (Math.cos(a) * m) / d.cell);
    if (free(ii, jj, 1)) return { x: d.x0 + (ii + 0.5) * d.cell, z: d.z0 + (jj + 0.5) * d.cell, yaw: a };
  }
  return { x: d.x0 + (i + 0.5) * d.cell, z: d.z0 + (j + 0.5) * d.cell, yaw: 0 };
}

// The old world's (and the island's) two rings of a dungeon: one in the row by МИД (it takes one to the entrance), one by
// the entrance (back beside the first)
function ringsOf(W, d, P, at) {
  const ring = { dun: d.id, di: d.i, r: DUNGEON.r, lv: d.lv };
  const back = besideOf(d, P.ent[0], P.ent[1], 5 * d.cell);
  // (in: by the entrance, the portal back behind her; out: beside the portal she went in by, towards the road)
  const pIn = { ...ring, id: d.id + '_in', name: d.name, sub: d.sub, x: at.x, z: at.z, y: W.groundAt(at.x, at.z), yaw: at.yaw, to: { x: d.ent.x, z: d.ent.z, yaw: back.yaw + Math.PI } };
  const pOut = { ...ring, id: d.id + '_out', name: 'Наверх', sub: '', x: back.x, z: back.z, y: d.y, yaw: back.yaw + Math.PI, to: { x: at.x + Math.sin(at.yaw) * DUNGEON.out, z: at.z + Math.cos(at.yaw) * DUNGEON.out, yaw: at.yaw } };
  return [pIn, pOut];
}

/** The Labyrinth's pads (none in another plan): a pair a portal of MID's between two of its sectors, the last into the final boss's hall (its seal). */
export function padsOf(d, P) {
  const ring = { dun: d.id, di: d.i, r: DUNGEON.r, lv: d.lv }, cx = i => d.x0 + (i + 0.5) * d.cell, cz = j => d.z0 + (j + 0.5) * d.cell, out = [];
  P.portals.forEach((q, n) => {
    const seal = n === P.portals.length - 1, a = [q[0], q[1]], b = [q[2], q[3]];
    const A = { ...ring, id: `${d.id}_pad${n}a`, inner: true, name: seal ? 'К последнему залу' : 'Дальше', sub: '', x: cx(a[0]), z: cz(a[1]), y: d.y, yaw: 0, to: besideOf(d, b[0], b[1], 4.5), ...(seal ? { seal: 0 } : {}) };
    const B = { ...ring, id: `${d.id}_pad${n}b`, inner: true, name: 'Назад', sub: '', x: cx(b[0]), z: cz(b[1]), y: d.y, yaw: 0, to: besideOf(d, a[0], a[1], 4.5) };
    out.push(A, B);
  });
  return out;
}
