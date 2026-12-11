// The abandoned town by the Tract (config/atown.js): Old Brod, open on every side, nobody in it; its houses are
// town-parts.js's. Three steps of island.js: atownLot (its frame, plan and levelled lot), atownWalls and
// atownPacks (last, over the land laid as if it were not there: nothing of the land's moves).
// W.atown {name, sign, x, z, y, r, at, side, j: the junction, U, V: the frame's unit vectors (along the Tract; off it),
// houses, parts: [{kind, x0, z0, x1, z1, y0, y1, house?}] m over y, props: [{kind, x, z, yaw}] for the page, boss, paved()}.
import { ATOWN as A } from './config/atown.js';
import { LANDS } from './config/worldgen.js';
import { SPECIES } from './config/bestiary.js';
import { partsOf, frameOf, doorOf, leastLen } from './town-parts.js';
import { levelsOf, shooterOf } from './island-packs.js';
import { levelIn } from './progress.js';
import { isFree } from './map.js';
import { rng } from './noise.js';
import { hypot, atan2 } from './worldgen/det.js';

const SALT = 0xab0d;
const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const half = v => Math.round(v * 2) / 2;

/** @returns {[number, number]} */
export const toMap = (t, a, b) => [t.j.x + t.U[0] * a + t.V[0] * b, t.j.z + t.U[1] * a + t.V[1] * b];
/** @returns {[number, number]} */
export const toFrame = (t, x, z) => [(x - t.j.x) * t.U[0] + (z - t.j.z) * t.U[1], (x - t.j.x) * t.V[0] + (z - t.j.z) * t.V[1]];
const paved = (a, b, pad) => {
  const M = A.main, Q = A.square, S = A.side;
  return (Math.abs(a) < M.w / 2 + pad && b > 0 && b < M.to + pad) || (Math.abs(a) < Q.side / 2 + pad && Math.abs(b - Q.b) < Q.side / 2 + pad) || (Math.abs(b - Q.b) < S.w / 2 + pad && Math.abs(a) < S.to + pad);
};

/** Its frame, plan and levelled lot. After the places' lots; the roads are laid. */
export function atownLot(W) {
  W.atown = null;
  const road = (W.roads || []).find(r => r.id === A.road);
  if (!A.on || !road) return;
  const F = A.find, R = F.r, pts = road.pts, i = road.len.findIndex(l => l >= F.at);
  if (i < 1) return;
  const best = { nx: -road.tan[i][1] * F.side, nz: road.tan[i][0] * F.side, cx: 0, cz: 0 };
  (best.cx = pts[i][0] + best.nx * F.mid), (best.cz = pts[i][1] + best.nz * F.mid);
  const town = (W.atown = {
    name: A.name, sign: A.sign, x: Math.round(best.cx), z: Math.round(best.cz), y: Math.round(road.hs[i] * 100) / 100, r: R, at: F.at, side: F.side,
    j: { x: pts[i][0], z: pts[i][1] }, U: road.tan[i].slice(), V: [best.nx, best.nz], houses: [], parts: [], props: [], boss: null,
    paved: (x, z, pad = 0) => paved(...toFrame(town, x, z), pad),
  });
  // ---- the houses
  const luck = rng((W.seed ^ SALT) >>> 0);
  for (const [a, b, L, D, n, kind, broken, [da, db]] of A.houses) {
    const [cx, cz] = toMap(town, a, b), fx = town.U[0] * da + town.V[0] * db, fz = town.U[1] * da + town.V[1] * db, seed = Math.floor(luck() * 4294967296);
    const along = Math.abs(fz) >= Math.abs(fx) ? 'x' : 'z', front = (along === 'x' ? fz : fx) > 0 ? 1 : -1, [hx, hz] = along === 'x' ? [L / 2, D / 2] : [D / 2, L / 2];
    const h = { x0: half(cx - hx), z0: half(cz - hz), x1: half(cx + hx), z1: half(cz + hz), n, along, front, kind, broken, seed, a, b };
    if (L >= leastLen() && [[h.x0, h.z0], [h.x1, h.z0], [h.x0, h.z1], [h.x1, h.z1], [cx, cz]].every(([x, z]) => W.roadClear(x, z, A.clear) && !town.paved(x, z, 0.5)) && town.houses.every(o => h.x0 > o.x1 + 1.5 || h.x1 < o.x0 - 1.5 || h.z0 > o.z1 + 1.5 || h.z1 < o.z0 - 1.5)) town.houses.push(h);
  }
  // (no plant of the map in its round: a cross of three rects)
  for (const [a, b] of [[1, 0.72], [0.72, 1], [0.86, 0.86]]) W.clearVeg({ minX: town.x - R * a, maxX: town.x + R * a, minZ: town.z - R * b, maxZ: town.z + R * b });
  const cut = W.lotCut, E = R + F.fade;
  W.lotCut = (x, z, h) => {
    const dd = hypot(x - town.x, z - town.z);
    return dd < E ? h + (town.y - h) * smooth((E - dd) / F.fade) : cut(x, z, h);
  };
}

/** Its boxes into W.solids. */
export function atownWalls(W) {
  const town = W.atown;
  if (!town) return;
  const R = rng((W.seed ^ SALT ^ 0x51) >>> 0), parts = town.parts, props = town.props, at = (a, b) => toMap(town, a, b);
  town.houses.forEach((h, i) => parts.push(...partsOf(h).map(p => ({ ...p, house: i }))));
  const box = (kind, x, z, hx, hz, y1) => parts.push({ kind, x0: x - hx, z0: z - hz, x1: x + hx, z1: z + hz, y0: 0, y1 });
  const free = (x0, z0, x1, z1, pad = 0.4) => town.houses.every(h => x1 < h.x0 - pad || x0 > h.x1 + pad || z1 < h.z0 - pad || z0 > h.z1 + pad) && [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, (z0 + z1) / 2]].every(([x, z]) => W.roadClear(x, z, 0.6) && !W.col.blocked(x, z));
  // ---- the dead fountain
  const Fo = A.fountain, [fx, fz] = at(0, A.square.b);
  for (let k = 0; k < 5; k++) {
    const a0 = (k / 5) * Math.PI, a1 = ((k + 1) / 5) * Math.PI, w = Fo.r * Math.sin((a0 + a1) / 2), z0 = fz - Fo.r * Math.cos(a0), z1 = fz - Fo.r * Math.cos(a1);
    box('basin', fx, (z0 + z1) / 2, w, (z1 - z0) / 2, Fo.rim);
  }
  box('basin', fx, fz, Fo.col / 2, Fo.col / 2, Fo.h);
  props.push({ kind: 'fountain', x: fx, z: fz, yaw: atan2(-town.V[0], -town.V[1]) });
  // ---- the fallen water tower
  const T = A.tower, [wx, wz] = at(...T.at), east = Math.abs(town.x - wx) > Math.abs(town.z - wz), s = Math.sign(east ? town.x - wx : town.z - wz), d = s * (T.tank + T.leg[0]) / 2;
  box('tank', wx, wz, T.tank / 2, T.tank / 2, T.h);
  for (const e of [-1.8, 1.8]) box('legs', wx + (east ? d : e), wz + (east ? e : d), (east ? T.leg[0] : T.leg[1]) / 2, (east ? T.leg[1] : T.leg[0]) / 2, T.leg[2]);
  props.push({ kind: 'tower', x: wx, z: wz, yaw: east ? (s * Math.PI) / 2 : s > 0 ? 0 : Math.PI });
  // ---- the wrecks, the road blocks, the signs, the lamps
  for (const [kind, a, b, [da, db]] of A.things) {
    const [x, z] = at(a, b), wx1 = town.U[0] * da + town.V[0] * db, wz1 = town.U[1] * da + town.V[1] * db, S = kind === 'car' || kind === 'barrier' ? A[kind] : A.post, alongX = Math.abs(wx1) >= Math.abs(wz1), [hx, hz] = alongX ? [S.l / 2, S.w / 2] : [S.w / 2, S.l / 2];
    if (!free(x - hx, z - hz, x + hx, z + hz)) continue;
    box(S === A.post ? 'post' : kind, x, z, hx, hz, kind === 'lamp' ? 4.6 : S.h);
    props.push({ kind, x, z, yaw: S === A.post ? (kind === 'lamp' ? atan2(fx - x, fz - z) : atan2(wx1, wz1)) : alongX ? (wx1 > 0 ? 1 : -1) * (Math.PI / 2) : wz1 > 0 ? 0 : Math.PI, k: R() });
  }
  // ---- the rubble by the walls
  const RB = A.rubble, doors = town.houses.flatMap(h => frameOf(h).doors.map(q => doorOf(h, q)[1])), span = r => r[0] + R() * (r[1] - r[0]);
  for (const h of town.houses)
    for (let k = 0, put = 0, n = Math.floor(span([RB.n[0], RB.n[1] + 1])); k < 14 && put < n; k++) {
      const sx = span(RB.size), sz = span(RB.size), y1 = Math.round(span(RB.h) * 100) / 100, wall = Math.floor(R() * 4), t = R(), off = 0.2 + R() * RB.off;
      const x = wall < 2 ? h.x0 + t * (h.x1 - h.x0) - sx / 2 : wall === 2 ? h.x0 - off - sx : h.x1 + off, z = wall === 0 ? h.z0 - off - sz : wall === 1 ? h.z1 + off : h.z0 + t * (h.z1 - h.z0) - sz / 2;
      if (!free(x, z, x + sx, z + sz, 0.1) || doors.some(([p, q]) => hypot(Math.max(x, Math.min(p, x + sx)) - p, Math.max(z, Math.min(q, z + sz)) - q) < RB.door) || [[x, z], [x + sx, z], [x, z + sz], [x + sx, z + sz]].some(c => town.paved(c[0], c[1], 1))) continue;
      box('rubble', x + sx / 2, z + sz / 2, sx / 2, sz / 2, y1), put++;
      props.push({ kind: 'rubble', x: x + sx / 2, z: z + sz / 2, yaw: 0, s: sx, w: sz, h: y1 });
    }
  for (const p of parts) W.solids.add({ minX: p.x0, maxX: p.x1, minZ: p.z0, maxZ: p.z1, top: town.y + p.y1, small: p.kind === 'post', atown: true, ...(p.y0 > 0 ? { base: town.y + p.y0 } : {}) });
  const names = W.bossName, [bx, bz] = at(...A.boss.at);
  town.boss = { x: bx, z: bz };
  W.bossName = m => (isBoss(W, m) ? A.boss.name : names ? names(m) : null);
  W.darkBoss = m => isBoss(W, m); // (drawn as a land's boss)
}

export const isBoss = (W, m) => !!W.atown && m.grade === A.boss.grade && !!m.home && hypot(m.home.x - W.atown.boss.x, m.home.z - W.atown.boss.z) < 3;

/** Its packs (layer 'atown') and its boss. */
export function atownPacks(W, G) {
  const town = W.atown;
  if (!town) return;
  const levelOf = levelsOf(W, G), y = town.y, n = G.g.n, cell = v => Math.max(0, Math.min(n - 1, Math.round((v + G.g.half) / G.g.cell)));
  const land = G.land[cell(town.x) + cell(town.z) * n], L = LANDS[land];
  if (!L || !L.kinds) return;
  const kinds = L.kinds.filter(([, where]) => !where).map(k => k[0]), B = A.boss, I = A.inside;
  const lvOf = (kind, up) => levelIn(SPECIES[kind].tier, levelOf(land, town.x, town.z, SPECIES[kind].tier) + up);
  // (a land's pack in its round gives its place in the list and its size to one of the town's: no other creature's numbers move)
  const slots = W.packs.filter(p => hypot(p.x - town.x, p.z - town.z) < town.r);
  const far = (x, z, d) => toFrame(town, x, z)[1] > d && W.roadClear(x, z, d - 6) && isFree(W, x, z, 1.2, y);
  let turn = 0;
  const lay = (x, z, kind, up, more) => {
    const p = { out: 0, city: L.key, layer: 'atown', x, z, tier: SPECIES[kind].tier, kind, lv: lvOf(kind, up), far: A.far, ...more }, o = slots.shift();
    if (!o) return void W.packs.push(p);
    for (const k in o) if (k !== 'size') delete o[k];
    Object.assign(o, { ...p, size: o.size });
  };
  const pack = (x, z, more) => {
    const kind = kinds[turn++ % kinds.length];
    lay(x, z, kind, A.up, { size: A.size, respawn: A.respawn, lead: true, ...shooterOf(L, kind), ...more });
  };
  for (const [a, b] of A.streets) {
    const [x, z] = toMap(town, a, b);
    if (far(x, z, A.tract)) pack(x, z, { keep: A.keep });
  }
  town.houses.forEach((h, i) => {
    const [[x, z]] = doorOf(h, frameOf(h).doors[0], 3);
    if (h.kind !== 'frame' && far(x, z, A.room)) pack(x, z, { y, spread: I.spread, keep: { leash: I.leash, aggro: I.aggro, roam: I.roam }, house: i });
  });
  lay(town.boss.x, town.boss.z, kinds.includes(B.kind) ? B.kind : kinds[0], B.up, { size: 1, respawn: B.respawn, grade: B.grade, keep: { leash: B.leash, aggro: B.aggro, roam: B.roam }, chief: true });
}
