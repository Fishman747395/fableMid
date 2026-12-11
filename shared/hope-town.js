// Город Надежды, a small town of today on the edge of the zone (config/hope-town.js HOPE_TOWN; drawn by
// client/hope-town-view.js): its main street with shops along it, the square with the town hall, two cross streets
// and back streets, blocks of houses of three to fifteen storeys round their yards (the neon centre), a park by the way in, lamps, benches,
// trees in beds, a bus stop, cars parked at the kerbs, bins, vending machines and dumpsters in the alleys. Three steps of island.js buildIsland:
//   hopeLot     after the places' lots, before a height is asked of the mesh: where it stands (hopeAt), its lot
//               levelled into the land (W.lotCut), the old village's lot taken (its houses and its dress are not laid)
//   hopeWalls   once the map has its walls and where the game begins: its plan, every house a box of W.solids (a
//               wall of any height), its posts and benches small ones, its parked cars cars of the map (W.cars); no
//               plant of the map on it
//   hopeTrees   after the trees: the street trees in their beds and the park's (W.trees.plant)
//   W.hopeTown  {key, name, x, z, y, r, keep, q, U, V: the frame (U along the main street, V across it: unit vectors along
//               the map's axes); streets, paved, yards: [a0, b0, a1, b1, kind] rects of the frame; walks: the
//               pavements {r: rect, street, kerb, dir, along}; houses: [{a0, b0, a1, b1, x0, z0, x1, z1, y, h, n, face,
//               row, roof, front, tint, seed}]; props: [{kind, x, z, y, yaw}]; places: [{key, x, z, nx?, nz?, tx?, tz?,
//               spots?}] (quest-places.js finds them by key); board: the notice board on the square (hope-village.js);
//               court: {x, z, yaw}: the middle of the portals' line in their court, looking at the main street;
//               loops: the rounds the townsfolk walk (hope-folk.js), each its corners in the map; alleys: [{mouth,
//               end}] where each alley with its things is entered from the pavement and a place past them, in the map}
// Where it stands: W.cities.hope when the world names it ({x, z, r, yaw}: hopeAt), else by today's village of Hope.
// Everything is laid by the town's middle and its frame, so when the world moves the town, all of it moves.
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock; its luck is a stream of its own.
import { HOPE_TOWN as T, HOPE_WALL as WALL } from './config/hope-town.js';
import { MAP_WAYS } from './config/map-ways.js';
import { rng } from './noise.js';
import { atan2, hypot, sin, cos, PI } from './worldgen/det.js';

const SALT = 0x40e71;
const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
// the frame of a quarter turn: U (along the main street), V (across it)
const FRAMES = [[[0, 1], [1, 0]], [[1, 0], [0, -1]], [[0, -1], [-1, 0]], [[-1, 0], [0, 1]]];

/**
 * Where the town stands: the world's word (W.cities.hope) or, with none, by the village of Hope of the plan: its
 * round `fallback.r` m, off the road its place stands by, its main street from that road inwards. Null: neither.
 * @returns {{key:string, name:string, x:number, z:number, r:number, yaw:number} | null}
 */
export function hopeAt(W) {
  const c = W.cities && W.cities.hope;
  if (c) return { key: c.key || T.key, name: c.name || T.name, x: c.x, z: c.z, r: c.r, yaw: c.yaw || 0 };
  const s = (W.sites || []).find(q => q.key === T.key);
  if (!s) return null;
  const F = T.fallback, d = s.half + F.gap + F.r;
  return { key: s.key, name: s.name, x: s.qx + s.nx * d, z: s.qz + s.nz * d, r: F.r, yaw: atan2(s.nx, s.nz) };
}

/** A place of the town's frame in the map. @returns {[number, number]} */
export const toMap = (t, a, b) => [t.x + t.U[0] * a + t.V[0] * b, t.z + t.U[1] * a + t.V[1] * b];
/** A place of the map in the town's frame. @returns {[number, number]} */
export const toFrame = (t, x, z) => [(x - t.x) * t.U[0] + (z - t.z) * t.U[1], (x - t.x) * t.V[0] + (z - t.z) * t.V[1]];
/** A rect of the frame [a0, b0, a1, b1] as the map's box {x0, z0, x1, z1} (the frame lies along the map's axes). */
export function boxOf(t, a0, b0, a1, b1) {
  const [xa, za] = toMap(t, a0, b0), [xb, zb] = toMap(t, a1, b1);
  return { x0: Math.min(xa, xb), z0: Math.min(za, zb), x1: Math.max(xa, xb), z1: Math.max(za, zb) };
}
/** The yaw of a way of the frame (da along the main street, db across it). */
export const yawOf = (t, da, db) => atan2(t.U[0] * da + t.V[0] * db, t.U[1] * da + t.V[1] * db);

/**
 * The town's place, frame and lot: after the places' lots, before a height is asked of the mesh. The old village's
 * lot under it gives up its houses and its dress (island-kit-plans.js layKits passes a site marked `town`).
 */
export function hopeLot(W) {
  W.hopeTown = null;
  const at = hopeAt(W);
  if (!at) return;
  const q = ((Math.round(at.yaw / (PI / 2)) % 4) + 4) % 4, [U, V] = FRAMES[q], L = T.level;
  const t = { key: at.key, name: at.name, x: at.x, z: at.z, y: W.heightAt(at.x, at.z), r: at.r, keep: at.r + WALL.keep, q, U, V }; // (keep: m from its middle the land's own things keep off: its wall stands there, hope-wall.js)
  // the land under it: level at its mean, if it is nearly level already (a hill keeps its shape: the houses stand on it)
  let lo = Infinity, hi = -Infinity, sum = 0, n = 0;
  for (let a = -t.r; a <= t.r; a += L.sample)
    for (let b = -t.r; b <= t.r; b += L.sample) {
      if (a * a + b * b > t.r * t.r) continue;
      const h = W.heightAt(t.x + a, t.z + b);
      (lo = Math.min(lo, h)), (hi = Math.max(hi, h)), (sum += h), n++;
    }
  if (hi - lo <= L.most) {
    t.y = Math.round((sum / n) * 100) / 100;
    const flat = t.r + WALL.gap + WALL.tower.r + 2; // (level under the wall and its towers too)
    const cut = W.lotCut, R = flat + L.fade, rest = (x, z, h) => (cut ? cut(x, z, h) : h);
    W.lotCut = (x, z, h) => {
      const dx = x - t.x, dz = z - t.z;
      if (dx > R || dx < -R || dz > R || dz < -R) return rest(x, z, h);
      const d = Math.sqrt(dx * dx + dz * dz);
      return d < R ? h + (t.y - h) * smooth((R - d) / L.fade) : rest(x, z, h);
    };
  }
  for (const s of W.sites || []) if (s.key === t.key || hypot(s.x - t.x, s.z - t.z) < t.r) (s.houses = []), (s.town = true);
  W.hopeTown = t;
}

// ---------------------------------------------------------------- the plan
/** The town's plan, its walls and its parked cars: once the map has its walls and where the game begins. */
export function hopeWalls(W) {
  const t = W.hopeTown;
  if (!t) return;
  const luck = rng((W.seed ^ SALT) >>> 0), R = t.r, H = T.house, M = T.main, C = T.cross, B = T.back, S = T.square;
  const reach = b => Math.sqrt(Math.max(0, R * R - b * b)); // (how far along a line `b` off the middle the round reaches)
  Object.assign(t, { streets: [], walks: [], paved: [], yards: [], houses: [], props: [], places: [], loops: [], trees: [], alleys: [], board: null, access: null, court: null });
  // ---- the carriageways (the main one and the back ones along a, the cross ones along b), and their pavements cut
  // where another street's carriageway crosses them
  /** @type {[number, {road:number, walk:number}, string, boolean][]} */
  const lines = [[0, M, 'main', true]];
  for (const o of B.at) lines.push([-o, B, 'back', true], [o, B, 'back', true]);
  for (const o of C.at) lines.push([-o, C, 'cross', false], [o, C, 'cross', false]);
  for (const [o, D, street, along] of lines) {
    const end = reach(Math.abs(o) + D.road + D.walk);
    t.streets.push(along ? [-end, o - D.road, end, o + D.road, street] : [o - D.road, -end, o + D.road, end, street]);
    const cuts = lines.filter(l => l[3] !== along).map(l => [l[0] - l[1].road, l[0] + l[1].road]);
    for (const e of [-1, 1]) {
      const kerb = o + e * D.road, outer = kerb + e * D.walk, w0 = Math.min(kerb, outer), w1 = Math.max(kerb, outer);
      let from = -end;
      for (const [c0, c1] of [...cuts, [end, end]]) {
        const to = Math.min(c0, end);
        if (to - from > 1) t.walks.push({ r: along ? [from, w0, to, w1] : [w0, from, w1, to], street, kerb, dir: e, along });
        from = Math.max(from, c1);
      }
    }
  }
  // the way in: from the main street's near end to the nearest road of the map there, if one is near
  const [ex, ez] = toMap(t, -R, 0), near = W.roadNear(ex, ez, R * 0.8);
  if (near) t.access = { x0: ex, z0: ez, x1: near.x, z1: near.z, w: 2 * M.road };

  // ---- may a box of the frame stand? inside the round, dry, off the map's roads, its walls, the start and her car
  const keep = [W.start, W.carStart].filter(Boolean);
  const free = (a0, b0, a1, b1, pad = 0) => {
    const e = H.edge;
    if ([[a0, b0], [a1, b0], [a0, b1], [a1, b1]].some(([a, b]) => a * a + b * b > (R - e) * (R - e))) return false;
    const w = boxOf(t, a0, b0, a1, b1);
    if (keep.some(p => Math.max(w.x0 - p.x, 0, p.x - w.x1) ** 2 + Math.max(w.z0 - p.z, 0, p.z - w.z1) ** 2 < T.keep * T.keep)) return false;
    let hit = false;
    W.solids.near(w.x0 - pad, w.z0 - pad, w.x1 + pad, w.z1 + pad, b => (hit = b.maxX > w.x0 - pad && b.minX < w.x1 + pad && b.maxZ > w.z0 - pad && b.minZ < w.z1 + pad));
    if (hit) return false;
    const nx = Math.ceil((w.x1 - w.x0) / 4), nz = Math.ceil((w.z1 - w.z0) / 4);
    for (let i = 0; i <= nx; i++)
      for (let k = 0; k <= nz; k++) {
        const x = w.x0 + ((w.x1 - w.x0) * i) / nx, z = w.z0 + ((w.z1 - w.z0) * k) / nz;
        if (!W.roadClear(x, z, H.road) || W.waterAt(x, z) > W.groundAt(x, z) - 0.3) return false;
      }
    return true;
  };
  const house = (row, face, a0, b0, a1, b1) => {
    if (!free(a0, b0, a1, b1, 0.3)) return null;
    const N = H.n[row], n = N[0] + Math.floor(luck() * (N[1] - N[0] + 1)), pitched = luck() < T.pitched[row] && n <= 3;
    const w = boxOf(t, a0, b0, a1, b1), y = Math.min(...[[w.x0, w.z0], [w.x1, w.z0], [w.x0, w.z1], [w.x1, w.z1]].map(([x, z]) => W.groundAt(x, z)));
    const hs = { a0, b0, a1, b1, ...w, y, n, h: n * H.storey + (pitched ? 0 : H.roof), face, row, roof: pitched ? 'pitched' : 'flat', front: frontOf(row, n, luck), tint: Math.floor(luck() * 10), seed: Math.floor(luck() * 997) };
    t.houses.push(hs);
    return hs;
  };
  // a row of houses along the edge `face` of a block ('b-': its edge at b0, which looks towards -b; 'a+': its edge
  // at a1...), over [from, to] along that edge; the row's depth
  const rowOf = (k, face, row, from, to) => {
    const d = H.d[row];
    for (let s = from; to - s >= H.least; ) {
      let w = H.w[0] + luck() * (H.w[1] - H.w[0]);
      if (to - s - w < H.least) w = to - s; // (the last of a row takes what is left)
      const p0 = s, p1 = s + w;
      if (face === 'b-') house(row, face, p0, k.b0, p1, k.b0 + d);
      else if (face === 'b+') house(row, face, p0, k.b1 - d, p1, k.b1);
      else if (face === 'a-') house(row, face, k.a0, p0, k.a0 + d, p1);
      else house(row, face, k.a1 - d, p0, k.a1, p1);
      s += w + (luck() < H.gaps ? H.alley : 0);
    }
    return d;
  };

  // ---- the blocks between the streets' building lines: [from, to, what its low edge faces, what its high edge faces]
  // (along a: the cross streets' building lines from one end of the town to the other; along b: the back streets' and
  // the main street's)
  const mainLine = M.road + M.walk, cw = C.road + C.walk, bw = B.road + B.walk, crossIn = C.at[0] - cw;
  const bands = (cuts, edge) => {
    const out = [];
    let from = -R, was = edge;
    for (const [lo, hi, what] of [...cuts].sort((p, q) => p[0] - q[0])) out.push([from, lo, was, what]), (from = hi), (was = what);
    out.push([from, R, was, edge]);
    return out;
  };
  const as = bands(C.at.flatMap(o => [[-o - cw, -o + cw, 'cross'], [o - cw, o + cw, 'cross']]), 'out');
  const bs = bands([...B.at.flatMap(o => [[-o - bw, -o + bw, 'back'], [o - bw, o + bw, 'back']]), [-mainLine, mainLine, 'main']], 'out');
  for (const [aFrom, a1, aLo, aHi] of as)
    for (const [b0, b1, bLo, bHi] of bs) {
      let a0 = aFrom;
      const k = { a0, a1, b0, b1 };
      if (a0 === -R && b1 === -mainLine) {
        t.paved.push([-reach(Math.abs(b0)) + 4, b0, a1, b1, 'park']); // (the block by the way in, across the main street from the square's side: the park)
        a0 = t.paved[t.paved.length - 1][0];
        // (its café: a pavilion of one storey on the lawn, open ground `room` m round it: at its place in the park, or
        // the place nearest it whose lawn no road of the map crosses: the map's roads cross the town where they run)
        const P = T.pavilion, c0 = [(a0 + a1) / 2 + P.off[0], (b0 + b1) / 2 + P.off[1]], spots = [];
        const lawn = (ca, cb) => {
          for (let a = ca - P.w / 2 - P.room; a <= ca + P.w / 2 + P.room; a += 2)
            for (let b = cb - P.d / 2 - P.room; b <= cb + P.d / 2 + P.room; b += 2) if (!W.roadClear(...toMap(t, a, b), 0)) return false;
          return true;
        };
        for (let ca = a0 + P.w / 2; ca <= a1 - P.w / 2; ca += 2) for (let cb = b0 + P.d / 2; cb <= b1 - P.d / 2; cb += 2) spots.push([ca, cb]);
        spots.sort((p, q) => hypot(p[0] - c0[0], p[1] - c0[1]) - hypot(q[0] - c0[0], q[1] - c0[1]));
        const pv = spots.map(([ca, cb]) => [ca - P.w / 2, cb - P.d / 2, ca + P.w / 2, cb + P.d / 2]).find(v => lawn((v[0] + v[2]) / 2, (v[1] + v[3]) / 2) && free(...v));
        if (pv) {
          const w = boxOf(t, ...pv);
          t.houses.push({ a0: pv[0], b0: pv[1], a1: pv[2], b1: pv[3], ...w, y: W.groundAt((w.x0 + w.x1) / 2, (w.z0 + w.z1) / 2), n: 1, h: H.storey + H.roof, face: 'b-', row: 'park', roof: 'flat', front: 'glass', tint: 6, seed: 13 });
        }
        continue;
      }
      if (a0 === -R && b0 === mainLine) {
        // the block by the way in, on the square's side (the gate's road comes through it to the main street): the court
        // of the portals to the other worlds, between that road and the main street (map-ways.js islandWays stands
        // them on its line; W.byHope.portals: where, looking at the main street). The pair's middle is its place, the
        // two rings beside it stand to its right: the line's own middle `along` m in
        const K = T.court, [px, pz] = toMap(t, a1 - K.along, b0 + K.in), yaw = yawOf(t, 0, -1);
        t.paved.push([-reach(b1) + 4, b0, a1, b1, 'court']);
        t.court = { x: px + cos(yaw) * MAP_WAYS.apart, z: pz - sin(yaw) * MAP_WAYS.apart, yaw };
        continue;
      }
      if (a0 === -crossIn && b0 === mainLine) {
        // the square: paved, the hall at its back looking out over it to the main street; a corner house either side
        const sa = S.w / 2, hall = [-S.hw / 2, b1 - S.hd, S.hw / 2, b1];
        t.paved.push([-sa, b0, sa, b1, 'square']);
        if (free(...hall)) {
          const w = boxOf(t, ...hall), y = W.groundAt((w.x0 + w.x1) / 2, (w.z0 + w.z1) / 2), tb = hall[1] + 1;
          t.houses.push({ a0: hall[0], b0: hall[1], a1: hall[2], b1: hall[3], ...w, y, n: S.hn, h: S.hn * H.storey + H.roof, face: 'b-', row: 'hall', roof: 'flat', front: 'office', tint: 3, seed: 7 });
          t.houses.push({ a0: -S.tw / 2, b0: tb, a1: S.tw / 2, b1: tb + S.tw, ...boxOf(t, -S.tw / 2, tb, S.tw / 2, tb + S.tw), y, n: S.hn + S.tn, h: (S.hn + S.tn) * H.storey, face: 'b-', row: 'tower', roof: 'pitched', front: 'office', tint: 3, seed: 11 });
        }
        rowOf(k, 'b-', 'main', a0, -sa);
        rowOf(k, 'b-', 'main', sa, a1);
        rowOf(k, 'a-', 'cross', b0 + H.d.main + 0.5, b1);
        rowOf(k, 'a+', 'cross', b0 + H.d.main + 0.5, b1);
        continue;
      }
      let lo = b0, hi = b1;
      // (the main street's row first, then the back street's (a block past it faces it with houses of the edge of
      // the town), then the cross streets' between them)
      if (bLo !== 'out') lo += rowOf(k, 'b-', bLo === 'back' && bHi === 'out' ? 'out' : bLo, a0, a1) + 0.5;
      if (bHi !== 'out') hi -= rowOf(k, 'b+', bHi === 'back' && bLo === 'out' ? 'out' : bHi, a0, a1) + 0.5;
      if (aLo === 'cross') rowOf(k, 'a-', 'cross', lo, hi);
      if (aHi === 'cross') rowOf(k, 'a+', 'cross', lo, hi);
      if (hi - lo > 4) t.yards.push([a0 + (aLo === 'cross' ? H.d.cross : 0), lo, a1 - (aHi === 'cross' ? H.d.cross : 0), hi, 'yard']);
    }

  // ---- the walls: a house is one box of the Sim's along the map's axes, a wall of any height (as a place's house:
  // no way in, no roof to stand on)
  for (const h of t.houses) W.solids.add({ minX: h.x0, maxX: h.x1, minZ: h.z0, maxZ: h.z1, small: false });
  // (no plant of the map on its ground)
  const all = boxOf(t, -R, -R, R, R);
  W.clearVeg({ minX: all.x0, maxX: all.x1, minZ: all.z0, maxZ: all.z1 });
  streetThings(W, t, luck);
}

// a house's front (client/real-city-facade.js FRONT_KINDS) by the street it faces and its storeys
function frontOf(row, n, luck) {
  const k = luck();
  // (the neon centre: concrete panels, glass offices and old brick; no house of a village's front)
  if (row === 'main') return k < 0.45 ? 'panel' : k < 0.75 ? 'office' : 'brick';
  if (row === 'cross') return k < 0.5 ? 'panel' : k < 0.8 ? 'brick' : 'plaster';
  return k < 0.55 ? 'panel' : k < 0.85 ? 'brick' : 'plaster';
}

// ---------------------------------------------------------------- the street's things
// What stands in the streets and their walls, the parked cars, the places the town's people stand at, the rounds
// they walk (hope-folk.js) and the notice board
function streetThings(W, t, luck) {
  const M = T.main, C = T.cross, B = T.back, S = T.square, P = t.props;
  const at = (a, b) => toMap(t, a, b);
  // (a small wall: a post, a bench; `top` m high or as high as the sky)
  const wall = (x, z, hx, hz, top = 0) => W.solids.add({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, small: true, ...(top && { top: W.groundAt(x, z) + top }) });
  const half = (yaw, along, across) => (Math.abs(Math.sin(yaw)) > 0.5 ? [along, across] : [across, along]); // (a thing `along` m wide across its look: its box along the map's axes)
  const put = (kind, a, b, yaw, more = {}) => {
    const [x, z] = at(a, b);
    P.push({ kind, x, z, y: W.groundAt(x, z), yaw, ...more });
    return [x, z];
  };
  // (the map's roads cross the town where they run, the houses already stand off them: nothing of its streets stands
  // on one, `pad` m round)
  const offRoads = (a, b, pad) => W.roadClear(...at(a, b), pad);
  // (the bus stop: on the main street across from the square, the nearest place there off the roads)
  const stopB = -(M.road + 1.05), mainLine = M.road + M.walk;
  const stopA = [1, -1, 2, -2, 3, -3].map(k => (k * S.w) / 4).find(a => [-2, 0, 2].every(d => offRoads(a + d, stopB, T.road))) ?? S.w / 4;
  // the townsfolk's rounds (hope-folk.js), in the frame: rects on the pavements' inner lines (a metre or so off the
  // houses), round the block across from the square, round the square's, along both sides of the main street, along
  // both sides of each cross street. One crosses a street only where its round does, and nothing of the street stands
  // within `r` m of a round's side across it: a thing by a kerb of a way along a (`along`) is in the way only of a side
  // along b, and the other way round
  const wm = mainLine - 1.1, wc0 = C.at[0] - C.road - C.walk + 1.1, wc1 = C.at[0] + C.road + C.walk - 1.1, wb = B.at[0] - B.road - B.walk + 1.0, far = Math.min(t.r - 14, 66);
  const rounds = [
    [[-wc0, -wm], [wc0, -wm], [wc0, -wb], [-wc0, -wb]],
    [[-wc0, wm], [-wc0, wb], [wc0, wb], [wc0, wm]],
    [[-far, -wm], [far, -wm], [far, wm], [-far, wm]],
    [[wc0, -wb], [wc0, wb], [wc1, wb], [wc1, -wb]],
    [[-wc1, -wb], [-wc1, wb], [-wc0, wb], [-wc0, -wb]],
  ];
  const crossed = (along, a, b, r) =>
    rounds.some(pts =>
      pts.some((p, i) => {
        const q = pts[(i + 1) % pts.length], k = along ? 0 : 1; // (k: the coordinate a side across the way keeps)
        if (p[k] !== q[k]) return false;
        const u = along ? [a, b] : [b, a], lo = Math.min(p[1 - k], q[1 - k]), hi = Math.max(p[1 - k], q[1 - k]);
        return Math.hypot(u[0] - p[k], Math.max(0, lo - u[1], u[1] - hi)) < r;
      }),
    );
  // ---- the bus stop: on the main street across from the square, its back to the houses
  put('bus-stop', stopA, stopB, yawOf(t, 0, 1));
  const sw = boxOf(t, stopA - 2, stopB - 0.7, stopA + 2, stopB + 0.6);
  W.solids.add({ minX: sw.x0, maxX: sw.x1, minZ: sw.z0, maxZ: sw.z1, small: true });
  // ---- the lamps by the kerbs, and on the cross streets a tree in its bed half a span on from each lamp (the main
  // street and the back streets are the neon city's: walls of shops, no green)
  for (const w of t.walks) {
    const [a0, b0, a1, b1] = w.r, from = w.along ? a0 : b0, len = w.along ? a1 - a0 : b1 - b0, green = w.street === 'cross';
    const off = w.kerb + w.dir * T.kerb, bed = w.kerb + w.dir * (T.bed / 2 + 0.1), look = w.along ? yawOf(t, 0, -w.dir) : yawOf(t, -w.dir, 0);
    const busy = (p, q, r) => (w.along ? Math.hypot(p - stopA, q - stopB) < r || crossed(true, p, q, r) || !offRoads(p, q, T.road) : crossed(false, q, p, r) || !offRoads(q, p, T.road)); // (the bus stop; where a round crosses the street; the map's roads)
    for (let u = T.lamp / 2; u < len - 1; u += green ? T.lamp : T.lamp * 1.5) {
      const p = from + u, [la, lb] = w.along ? [p, off] : [off, p];
      if (!busy(p, off, 4)) {
        const [x, z] = put('lamp', la, lb, look);
        wall(x, z, 0.12, 0.12);
      }
      // (a bin halfway to the next lamp, on the neon streets)
      const pb = p + (T.lamp * 1.5) / 2;
      if (!green && pb < from + len - 1 && !busy(pb, off, 4)) {
        const [x, z] = put('bin', ...(w.along ? [pb, off] : [off, pb]), look);
        wall(x, z, T.bin.r, T.bin.r, T.bin.h);
      }
      const q = p + T.tree / 2, [ta, tb] = w.along ? [q, bed] : [bed, q];
      if (!green || u + T.tree / 2 > len - 2 || busy(q, bed, 5.5)) continue;
      t.trees.push(at(ta, tb));
      put('bed', ta, tb, 0);
      if (w.street === 'main' && Math.round(q / T.tree) % 2) {
        const [bx, bz] = put('bench', ta + 2.6, tb, look + PI);
        wall(bx, bz, ...half(look, 0.9, 0.3), 0.5);
      }
    }
  }
  // ---- the alleys: vending machines at a mouth against one house's side, looking across it, a dumpster further in
  // against the other's
  for (const y of alleysOf(t)) {
    const V = T.vending, D = T.dumpster, pt = (s, k) => (y.byA ? [s, y.edge + y.dir * k] : [y.edge + y.dir * k, s]);
    const box = (s0, k0, s1, k1, top) => {
      const [a0, b0] = pt(s0, k0), [a1, b1] = pt(s1, k1), w = boxOf(t, Math.min(a0, a1), Math.min(b0, b1), Math.max(a0, a1), Math.max(b0, b1));
      const [x, z] = toMap(t, (a0 + a1) / 2, (b0 + b1) / 2);
      W.solids.add({ minX: w.x0, maxX: w.x1, minZ: w.z0, maxZ: w.z1, small: true, top: W.groundAt(x, z) + top });
    };
    const across = y.byA ? yawOf(t, 1, 0) : yawOf(t, 0, 1); // (looking from its first house to its second)
    if (!offRoads(...pt(y.s0 + 1, V.in), T.road) || !offRoads(...pt(y.s1 - 1, D.in + D.w), T.road)) continue;
    for (let i = 0; i < V.n; i++) put('vending', ...pt(y.s0 + V.d / 2, V.in + V.w * (i + 0.5)), across, { c: (y.s0 * 7 + i) & 3 });
    box(y.s0, V.in, y.s0 + V.d, V.in + V.n * V.w, V.h);
    put('dumpster', ...pt(y.s1 - D.d / 2, D.in + D.w / 2), across + PI);
    box(y.s1 - D.d, D.in, y.s1, D.in + D.w, D.h);
    // (its mouth on the pavement and a place past the dumpster, along its middle: a way in that stays open)
    const mid = (y.s0 + y.s1) / 2;
    t.alleys.push({ mouth: at(...pt(mid, -1)), end: at(...pt(mid, D.in + D.w + 1)) });
  }
  // ---- the square: the fountain in its middle, benches round it, trees in beds at its corners, the notice board
  const sq = t.paved.find(p => p[4] === 'square'), mid = [0, sq ? (sq[1] + sq[3] - S.hd) / 2 : mainLine + 10];
  const [fx, fz] = put('fountain', mid[0], mid[1], 0);
  wall(fx, fz, 3.2, 3.2, 0.6);
  for (const [da, db, la, lb] of [[-7, 0, 1, 0], [7, 0, -1, 0], [0, -6.5, 0, 1]]) {
    const yaw = yawOf(t, la, lb), [bx, bz] = put('bench', mid[0] + da, mid[1] + db, yaw);
    wall(bx, bz, ...half(yaw, 0.9, 0.3), 0.5);
  }
  for (const [da, db] of [[-S.w / 2 + 3, mainLine + 3], [S.w / 2 - 3, mainLine + 3], [-S.w / 2 + 3, mid[1] + 6], [S.w / 2 - 3, mid[1] + 6]]) {
    t.trees.push(at(da, db));
    put('bed', da, db, 0, { s: 1.5 });
  }
  const [nx, nz] = at(-S.w / 2 + 8, mainLine + 1.2);
  t.board = { x: nx, z: nz, y: W.groundAt(nx, nz), yaw: Math.round(yawOf(t, 0, -1) / (PI / 2)) * (PI / 2) };
  // ---- the park by the way in: its trees, benches and the playground (the child's toy is lost there)
  const pk = t.paved.find(p => p[4] === 'park'), cafe = t.houses.find(h => h.row === 'park'), room = T.pavilion.room;
  if (pk) {
    // (the playground by the main street's end of the park; the trees off it, off the café's lawn)
    const pa = pk[2] - 9, pb = pk[1] + 9, lawn = (a, b) => cafe && a > cafe.a0 - room && a < cafe.a1 + room && b > cafe.b0 - room && b < cafe.b1 + room;
    for (let k = 0, n = 0; k < 60 && n < 7; k++) {
      const a = pk[0] + 3 + luck() * (pk[2] - pk[0] - 6), b = pk[1] + 3 + luck() * (pk[3] - pk[1] - 6);
      if (a * a + b * b < (t.r - 4) ** 2 && Math.hypot(a - pa, b - pb) > 8 && !lawn(a, b) && offRoads(a, b, 3) && t.trees.every(([x, z]) => Math.hypot(...at(a, b).map((v, i) => v - [x, z][i])) > 6)) t.trees.push(at(a, b)), n++;
    }
    const [gx, gz] = put('playground', pa, pb, yawOf(t, 0, -1)), [ix, iz] = at(pa + 3.5, pb + 1);
    wall(gx, gz, 1.6, 1.6, 2.4);
    t.places.push({ key: 'hope-park', x: gx, z: gz, spots: [{ name: 'item', x: ix, z: iz, y: W.groundAt(ix, iz) }] });
    for (const e of [-1, 1]) {
      const yaw = yawOf(t, -1, 0), [bx, bz] = put('bench', pa + 6, pb + e * 5, yaw);
      wall(bx, bz, ...half(yaw, 0.9, 0.3), 0.5);
    }
  }
  // ---- the parked cars: at the main street's kerbs, nose along the way; `most` of its places, taken by luck
  const slots = [], cars = [];
  for (const e of [-1, 1])
    for (let a = -t.r + 12; a < t.r - 12; a += T.cars.every) {
      const b = e * (M.road - T.park / 2), crossing = C.at.some(o => Math.abs(Math.abs(a) - o) < C.road + 4) || crossed(true, a, b, T.cars.walk) || !offRoads(a, b, T.cars.road), stop = e < 0 && Math.abs(a - stopA) < 7, [x, z] = at(a, b);
      if (!crossing && !stop && ![W.start, W.carStart].some(p => p && Math.hypot(x - p.x, z - p.z) < T.keep)) slots.push([x, z, e]);
    }
  while (slots.length && cars.length < T.cars.most) {
    const [x, z, e] = slots.splice(Math.floor(luck() * slots.length), 1)[0], k = cars.length;
    cars.push({ type: T.cars.types[k % T.cars.types.length], color: T.cars.colors[k % T.cars.colors.length], x, z, yaw: yawOf(t, e > 0 ? 1 : -1, 0) });
  }
  W.cars.push(...cars);
  t.cars = cars.length;
  // ---- the places of the town's people (quest-places.js finds them by key): the square before the hall, beside
  // the fountain (the elder: he looks out over it to the main street, the way to him open), the workshop on a back
  // street (the smith at its door, his anvil)
  const [qx, qz] = at(S.elder, (sq ? sq[3] : B.at[0]) - S.hd - 3);
  t.places.push({ key: 'hope-square', x: qx, z: qz, nx: t.V[0], nz: t.V[1], tx: t.U[0], tz: t.U[1] });
  const shop = t.houses.filter(h => h.row === 'back' && h.face === 'b-' && h.b1 < 0).sort((p, r) => Math.abs(p.a0 + p.a1) - Math.abs(r.a0 + r.a1))[0];
  if (shop) {
    shop.front = 'hall';
    shop.work = true;
    const wa = (shop.a0 + shop.a1) / 2 + 2.6, wb = shop.b0 - 1.5, [wx, wz] = at(wa, wb);
    t.places.push({ key: 'hope-smithy', x: wx, z: wz, nx: t.V[0], nz: t.V[1], tx: t.U[0], tz: t.U[1] });
    const [ax, az] = put('anvil', wa - 1.5, wb - 0.3, yawOf(t, 1, 0));
    wall(ax, az, 0.35, 0.35, 0.8);
  }
  // ---- the townsfolk's rounds, each its corners in the map
  t.loops = rounds.map(pts => pts.map(([a, b]) => at(a, b)));
  // ---- where one who fell by the town rises (island-places.js W.riseAt: the old village's lot is the town's, and its
  // middle may be under a house or the fountain now): on the square, the place nearest its front free `rise` m round
  if (sq) {
    const clear = (x, z) => [0, T.rise / 2, T.rise].every(r => [...Array(16).keys()].every(k => !W.col.blocked(x + sin((k * PI) / 8) * r, z + cos((k * PI) / 8) * r)));
    const spots = [];
    for (let a = sq[0] + 2; a <= sq[2] - 2; a += 2) for (let b = sq[1] + 2; b <= sq[3] - 2; b += 2) spots.push([a, b]);
    spots.sort((p, q) => Math.hypot(p[0], p[1] - sq[1]) - Math.hypot(q[0], q[1] - sq[1]));
    const spot = spots.map(([a, b]) => at(a, b)).find(([x, z]) => clear(x, z));
    if (spot) for (const s of W.sites || []) if (s.town) s.rise = { x: spot[0], z: spot[1], yaw: yawOf(t, 0, 1), name: t.name };
  }
}

// The town's alleys: a gap of HOPE_TOWN.alley m between two houses of one row (the houses along one building line),
// deep enough for a dumpster; each {byA: the row runs along a, edge: its building line, dir: the way in from the
// street (+1, -1), s0, s1: where the gap begins and ends along the row}
function alleysOf(t) {
  const rows = new Map(), out = [], D = T.dumpster;
  for (const h of t.houses) {
    if (!(h.row in T.house.d)) continue; // (the hall, its tower, the café stand alone)
    const byA = h.face[0] === 'b', dir = h.face[1] === '-' ? 1 : -1;
    const edge = byA ? (dir > 0 ? h.b0 : h.b1) : dir > 0 ? h.a0 : h.a1, key = `${h.face}${edge.toFixed(2)}`;
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key).push({ byA, dir, edge, s0: byA ? h.a0 : h.b0, s1: byA ? h.a1 : h.b1, deep: byA ? h.b1 - h.b0 : h.a1 - h.a0 });
  }
  for (const row of rows.values()) {
    row.sort((p, q) => p.s0 - q.s0);
    for (let i = 1; i < row.length; i++) {
      const p = row[i - 1], q = row[i], gap = q.s0 - p.s1;
      if (gap >= T.alley[0] && gap <= T.alley[1] && Math.min(p.deep, q.deep) > D.in + D.w + 0.5) out.push({ byA: p.byA, edge: p.edge, dir: p.dir, s0: p.s1, s1: q.s0 });
    }
  }
  return out;
}

/**
 * Is a place of the map on the town's paving (a street, a pavement, the square, the way in), `pad` m round it? What
 * grows on the ground grows only off it (island-flora.js). @param t  W.hopeTown
 */
export function pavedAt(t, x, z, pad = 0.5) {
  if (!t || !t.streets) return false;
  const [a, b] = toFrame(t, x, z), on = r => a > r[0] - pad && a < r[2] + pad && b > r[1] - pad && b < r[3] + pad;
  if (t.streets.some(on) || t.walks.some(w => on(w.r)) || t.paved.some(p => p[4] !== 'park' && on(p))) return true;
  const A = t.access;
  if (!A) return false;
  const dx = A.x1 - A.x0, dz = A.z1 - A.z0, l = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((x - A.x0) * dx + (z - A.z0) * dz) / l));
  return Math.hypot(x - A.x0 - dx * k, z - A.z0 - dz * k) < A.w / 2 + pad;
}

/** The street trees in their beds and the park's: after the map's trees (W.trees.plant). */
export function hopeTrees(W) {
  const t = W.hopeTown;
  if (t && t.trees.length) W.trees.plant(t.trees.map(([x, z], i) => ({ x, z, kind: i % 5 === 4 ? 'birch' : 'lime' })));
}
