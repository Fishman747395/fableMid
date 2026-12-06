// The villas of the first zone (config/villa.js; tools/worldgen/VILLAS-TASK.md): a big modern mansion at the end of a
// lane of its own (the generator set the spot and the lane: config/worldgen.js VILLA_STOPS, worldgen/stops.js), taken
// by the land's creatures: a crowd of them on its grounds (packs of 4–5, a little stronger than the land's, back soon:
// a place to stand and fight instead of driving from pack to pack), stronger ones in its rooms, a boss on its top
// floor. She walks in through its door and up its stairs: the villa is a building of the map, not a place apart.
// Four steps of island.js buildIsland:
//   villaLots   after the places' lots: where each villa stands, its lot levelled into the land (before a height is asked of the mesh)
//   villaWalls  once the map has its walls: every part of the villa (villa-parts.js) a box of W.solids, turned by
//               quarters as the villa is. A floor of an upper storey is a box with a foot (`base`) and a top, a stair a
//               row of boxes each a step higher: a body walks under, onto or round them by the rules every box has
//               (grid.js). Nothing of the Sim knows what a villa is but the three questions below
//   villaTrees  after the trees: the palms of its garden
//   villaPacks  last of the packs: its crowd, its rooms' packs, its boss (W.packs: monsters.js stands them; the room's herd the same)
//   W.villas          [{key: 'villa-1', name, x, z, y: its lot's level, q: its quarter turns, r, land, lv, way: its
//                     lane's id, gate: {x, z}, door: {x, z}, boss: its boss's name}]
//   W.storeyOf(b)     the storey a body is on in a villa (0..), -1: in none
//   W.wayTo(m, to)    where a body goes next to get to another one: that one itself, or a place on the way to it
//                     through the villa's door and up or down its stairs (villa-ways.js; a creature goes straight at
//                     its foe and slides along a wall, monster-walk.js goTo: that finds no door and no stair)
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock; the villas' luck is their own stream.
import { VILLA, VILLAS } from './config/villa.js';
import { LANDS } from './config/worldgen.js';
import { SPECIES } from './config/bestiary.js';
import { partsOf, floorOf } from './villa-parts.js';
import { known, nextOn } from './villa-ways.js';
import { quarterTo } from './island-places.js';
import { levelsOf, shooterOf } from './island-packs.js';
import { levelIn } from './progress.js';
import { rng } from './noise.js';
import { hypot, sin, cos, TAU } from './worldgen/det.js';

const V = VILLA, C = [1, 0, -1, 0], S = [0, 1, 0, -1]; // (cos and sin of a quarter turn)
/** A point of a villa's own frame on the map: [x, z]. */
export const outOf = (v, a, b) => [v.x + a * C[v.q] + b * S[v.q], v.z - a * S[v.q] + b * C[v.q]];
/** A point of the map in a villa's own frame: [x, z]. */
export const into = (v, x, z) => [(x - v.x) * C[v.q] - (z - v.z) * S[v.q], (x - v.x) * S[v.q] + (z - v.z) * C[v.q]];
const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
// the reach of its rooms and terraces from its middle, m (what is further is not in the villa)
const REACH = Math.max(...V.storeys.flatMap(s => [s.rect, ...(s.more || [])]).map(r => hypot(Math.max(-r[0], r[2]), Math.max(-r[1], r[3])))) + 1;

/** Where a way of the map ends by a point, and which way it comes in: {x, z, dx, dz}, or null. */
function endOf(W, stop) {
  const rd = W.roads.find(r => r.id === stop.way);
  if (!rd || rd.pts.length < 3) return null;
  const n = rd.pts.length, first = hypot(rd.pts[0][0] - stop.x, rd.pts[0][1] - stop.z) < hypot(rd.pts[n - 1][0] - stop.x, rd.pts[n - 1][1] - stop.z);
  const e = rd.pts[first ? 0 : n - 1], b = rd.pts[first ? Math.min(3, n - 1) : Math.max(0, n - 4)], l = hypot(e[0] - b[0], e[1] - b[1]) || 1;
  return { x: e[0], z: e[1], dx: (e[0] - b[0]) / l, dz: (e[1] - b[1]) / l };
}

/**
 * Where the villas stand: each at its lane's end, its gate on the lane's last point, its front (by quarters) looking
 * back down the lane; its lot levelled into the land at the lane's end's height. A spot whose land does not let a
 * lot lie (water, too uneven) is left: its lane leads to open ground. After the places' lots (island-places.js sites).
 */
export function villaLots(W, G) {
  const L = VILLAS.lot, out = (W.villas = []);
  for (const s of G.stops || []) {
    const e = s.kind === 'villa' && VILLAS.boss.kinds[LANDS[s.land].key] && endOf(W, s); // (a spot whose lane's end is over the zone's border: none)
    if (!e) continue;
    const q = quarterTo(-e.dx, -e.dz), x = e.x - S[q] * V.gate.z, z = e.z - C[q] * V.gate.z, y = W.heightAt(e.x, e.z);
    let ok = true;
    for (let a = -L.r; a <= L.r && ok; a += 8)
      for (let b = -L.r; b <= L.r && ok; b += 8) {
        if (a * a + b * b > L.r * L.r) continue;
        const h = W.heightAt(x + a, z + b);
        if (Math.abs(h - y) > L.lift || W.waterAt(x + a, z + b) > h - 0.5 || W.seaAt(x + a, z + b)) ok = false;
      }
    if (!ok || W.sites.some(o => hypot(o.x - x, o.z - z) < o.r + L.r + L.fade)) continue;
    const n = out.length;
    out.push({ key: `villa-${n + 1}`, name: VILLAS.names[n % VILLAS.names.length], x, z, y, q, r: L.r, land: LANDS[s.land].key, lv: 0, way: s.way, gate: { x: e.x, z: e.z }, door: { x: 0, z: 0 }, boss: VILLAS.boss.names[n % VILLAS.boss.names.length] });
  }
  for (const v of out) [v.door.x, v.door.z] = outOf(v, ...doorOf().out);
  // (the lots in the land, as the places': level inside, meeting the land over `fade` m past it)
  const cut = W.lotCut;
  W.lotCut = (x, z, h) => {
    for (const v of out) {
      const dx = x - v.x, dz = z - v.z, far = L.r + L.fade;
      if (dx > far || dx < -far || dz > far || dz < -far) continue;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < far) return h + (v.y - h) * smooth((far - d) / L.fade);
    }
    return cut(x, z, h);
  };
}

/** The villas' walls, floors and stairs into W.solids; the three questions the Sim asks of them. Once the map has its walls. */
export function villaWalls(W) {
  const list = W.villas || [];
  for (const v of list) {
    for (const p of partsOf()) {
      const [ax, az] = outOf(v, p.x0, p.z0), [bx, bz] = outOf(v, p.x1, p.z1);
      const box = { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz), small: p.of === 'lamp', storey: true };
      // (what stands on the lot is a box from the ground up, as every box of the map; what is higher hangs)
      if (p.y0 > 0) box.base = v.y + p.y0;
      if (!(p.of === 'lamp')) box.top = v.y + p.y1;
      W.solids.add(box);
    }
    W.clearVeg({ minX: v.x - VILLAS.clear, maxX: v.x + VILLAS.clear, minZ: v.z - VILLAS.clear, maxZ: v.z + VILLAS.clear });
  }
  const at = b => {
    for (const v of list) if (Math.abs(b.x - v.x) < REACH && Math.abs(b.z - v.z) < REACH) return v;
    return null;
  };
  /** The villa a body is in or on (within its rooms' and terraces' reach), or null. */
  W.villaAt = at;
  W.storeyOf = b => {
    const v = at(b);
    return v ? Math.max(0, Math.min(V.storeys.length, Math.floor((b.y - v.y + V.h * 0.45) / V.h))) : -1;
  };
  W.bossName = m => bossName(W, m);
  // ---- the way of a body to another one through a villa: by its door and its stairs (villa-ways.js knows them)
  W.wayTo = (m, to) => {
    const v = at(m) || at(to);
    if (!v) return to;
    const [a, b] = into(v, m.x, m.z);
    if (!known(a, b)) return to;
    const [ta, tb] = into(v, to.x, to.z), n = nextOn(a, b, m.y - v.y, ta, tb, at(to) === v ? to.y - v.y : 0);
    if (!n) return to;
    const [x, z] = outOf(v, n[0], n[1]);
    return { x, z, y: to.y };
  };
}

// The front door: the way through the ground storey's front wall (what its walls leave open): a point inside it, one outside, half its width.
function doorOf() {
  const S0 = V.storeys[0], w = /** @type {number[][]} */ (S0.walls.s.map(q => [q[0], q[1]])).sort((p, q) => p[0] - q[0]);
  let x0 = S0.rect[0], best = [0, 0];
  for (const [a, b] of [...w, [S0.rect[2], S0.rect[2]]]) {
    if (a - x0 > best[1] - best[0]) best = [x0, a];
    x0 = Math.max(x0, b);
  }
  const x = (best[0] + best[1]) / 2, z = S0.rect[3];
  return { in: [x, z - 1.8], out: [x, z + 1.8], half: (best[1] - best[0]) / 2 - 0.3 };
}

/** The palms of a villa's garden: along its drive and by its pool. After the trees (W.trees.plant). */
export function villaTrees(W) {
  const list = [];
  for (const v of W.villas || [])
    for (const [a, b] of VILLAS.palms) {
      const [x, z] = outOf(v, a, b);
      list.push({ x, z, kind: 'palm' });
    }
  if (list.length) W.trees.plant(list);
  W.trees.villa = list; // (which trees are the villas' own: a test of the forest leaves them out)
}

/**
 * The villas' packs (W.packs, layer 'villa'; last of the packs: no pack laid before them gets other numbers): the
 * crowd on the grounds, the rooms' packs, the boss. A pack's words besides the usual: size; respawn; far: m nobody
 * may be within for it to come back; band: its creatures notice as one (hollows of a pack are pulled together);
 * and of those inside: y (the floor they stand on), grade, keep: {leash, aggro} (as a dungeon's creature's place),
 * wake: m from the villa's middle somebody must be for them to live; name: a boss's.
 */
export function villaPacks(W, G) {
  const levelOf = levelsOf(W, G), P = VILLAS.packs, I = VILLAS.inside, B = VILLAS.boss;
  (W.villas || []).forEach((v, n) => {
    const luck = rng((W.seed ^ 0x71c1a ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0), land = LANDS.findIndex(L => L.key === v.land), L = LANDS[land];
    const kinds = L.kinds.filter(([, where]) => !where).map(k => k[0]), size = r => r[0] + Math.floor(luck() * (r[1] - r[0] + 1));
    const lvOf = (kind, up) => levelIn(SPECIES[kind].tier, levelOf(land, v.x, v.z, SPECIES[kind].tier) + up);
    const base = { out: 0, city: v.land, layer: 'villa', villa: n };
    // ---- the crowd: round the villa on its grounds, from a ring of points: off the house, the pool, the drive and
    // each other, on dry land a creature stands on
    const taken = [];
    for (let k = 0; k < 60 && taken.length < P.n; k++) {
      const a = luck() * TAU, d = P.ring[0] + luck() * (P.ring[1] - P.ring[0]), x = v.x + cos(a) * d, z = v.z + sin(a) * d, [ox, oz] = into(v, x, z);
      const onDrive = Math.abs(ox) < P.drive && oz > 0, onLane = !W.roadClear(x, z, P.drive);
      if (onDrive || onLane || W.waterAt(x, z) > W.heightAt(x, z) || W.seaAt(x, z) || W.col.blocked(x, z) || taken.some(q => hypot(q.x - x, q.z - z) < P.apart)) continue;
      taken.push({ x, z });
    }
    taken.forEach((q, i) => {
      const kind = kinds[i % kinds.length];
      W.packs.push({ ...base, x: q.x, z: q.z, tier: SPECIES[kind].tier, kind, lv: lvOf(kind, P.up), size: size(P.size), respawn: P.respawn, far: P.far, band: true, hp: P.hp, dmg: P.dmg, worth: P.worth, ...shooterOf(L, kind) });
    });
    // ---- inside: the rooms' packs, the boss on the top floor
    const keep = { leash: I.leash, aggro: I.aggro, roam: I.roam };
    I.at.forEach(([k, a, b], i) => {
      const kind = kinds[(i + 1) % kinds.length], [x, z] = outOf(v, a, b);
      W.packs.push({ ...base, x, z, y: v.y + floorOf(k), tier: SPECIES[kind].tier, kind, lv: lvOf(kind, I.up), size: size(I.size), respawn: I.respawn, far: P.far, band: true, grade: I.grade, keep, wake: I.wake, spread: I.spread, ...shooterOf(L, kind) });
    });
    const kind = B.kinds[v.land] || B.kind, [x, z] = outOf(v, B.at[1], B.at[2]);
    W.packs.push({ ...base, x, z, y: v.y + floorOf(B.at[0]), tier: SPECIES[kind].tier, kind, lv: lvOf(kind, B.up), size: 1, respawn: B.respawn, far: P.far, grade: B.grade, keep: { leash: B.leash, aggro: I.aggro, still: true }, wake: I.wake, name: v.boss });
    v.lv = lvOf(kinds[0], P.up);
  });
}

/** A villa's boss's own name, by where it is; or null. @param W  the map @param {{grade:number, x:number, z:number}} m */
export function bossName(W, m) {
  if (m.grade !== VILLAS.boss.grade || !W.villas) return null;
  const v = W.villas.find(q => hypot(q.x - m.x, q.z - m.z) < REACH + VILLAS.boss.leash);
  return v ? v.boss : null;
}
