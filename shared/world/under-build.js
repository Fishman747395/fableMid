// A real city's underground dug into the map (its plan: shared/world/warsaw-under.js, made by tools/real-city/osm-under.mjs
// from OpenStreetMap: the Central station's passages and platforms, the metro's halls): its spaces (shared/under.js), the
// walls round them, their ceilings and the sides of their stairs as the map's solids (grid.js), and its entrances from
// the street (shared/under-ways.js takes her down and up with F).
//   digCity(C, m, U)   W.underDoors [{x, z, y (the street's), ux, uz, uy (the foot's underground), level}] are added to
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { UNDER_CITY as K, TRAIN } from '../config/core.js';
import { underOf } from '../under.js';
import { isFree } from '../map.js';
import { HERO } from '../config/core.js';
import { sin, cos } from '../worldgen/det.js';

/** @typedef {{floor: number, level: number | null, g: number, bed: boolean}} Cell  a walkable metre's floor (a pit's: bed) */

/** @param {any} C the world's builder @param {any} m the real city (world/real-city.js) @param {any} U its underground's plan */
export function digCity(C, m, U) {
  const { W, solids } = C, under = underOf(W);
  W.underDoors ??= [];
  // a group's floors: from the lowest ground over it, a level K.level m down (where the street dips, a passage keeps
  // under it: it is dug from the lowest point of the land over the whole of it)
  const ref = U.groups.map((/** @type {number[]} */ [x, y]) => m.y + m.hAt(x, y));
  const low = (/** @type {number} */ g, /** @type {number} */ x, /** @type {number} */ y) => (ref[g] = Math.min(ref[g], m.y + m.hAt(x, y)));
  for (const [, x0, y0, x1, y1, g] of U.rects) for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) low(g, x, y);
  for (const [i, j, , g] of U.steps) low(g, i + 0.5, j + 0.5);
  m.underGround = ref; // (each group's ground its floors are reckoned from: the page draws them by it)
  const floorOf = (/** @type {number} */ level, /** @type {number} */ g) => ref[g] + level * K.level;
  const X = (/** @type {number} */ x) => m.x + x, Z = (/** @type {number} */ y) => m.z - y;
  // every walkable metre: its floor (a level's or a stair's), by its cell; a level's cells by level
  /** @type {Map<string, {i: number, j: number, list: Cell[]}>} */
  const cells = new Map(), key = (/** @type {number} */ i, /** @type {number} */ j) => i + ',' + j;
  const put = (/** @type {number} */ i, /** @type {number} */ j, /** @type {number} */ floor, /** @type {number | null} */ level, /** @type {number} */ g, bed = false) => {
    const k = key(i, j);
    (cells.get(k) || cells.set(k, { i, j, list: [] }).get(k)).list.push({ floor, level, g, bed });
  };
  for (const [L, x0, y0, x1, y1, g] of U.rects) {
    const y = floorOf(L, g);
    under.add({ x0: X(x0), x1: X(x1), z0: Z(y1), z1: Z(y0), y0: y, y1: y + K.high, roof: roofOf(m, x0, y0, x1, y1, y + K.high) });
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) put(i, j, y, L, g);
    // its ceiling, a slab over it
    solids.add({ minX: X(x0), maxX: X(x1), minZ: Z(y1), maxZ: Z(y0), small: false, base: y + K.high, top: y + K.high + K.slab });
  }
  // the pits the metro's rails lie in, TRAIN.pit under their platforms' floor, up to the platforms' ceiling
  for (const [L, x0, y0, x1, y1, g] of U.beds || []) {
    const top = floorOf(L, g) + K.high, y = top - K.high - TRAIN.pit;
    under.add({ x0: X(x0), x1: X(x1), z0: Z(y1), z1: Z(y0), y0: y, y1: top, roof: roofOf(m, x0, y0, x1, y1, top) });
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) put(i, j, y, L, g, true);
    solids.add({ minX: X(x0), maxX: X(x1), minZ: Z(y1), maxZ: Z(y0), small: false, base: top, top: top + K.slab });
  }
  for (const [i, j, f, g] of U.steps) {
    const y = ref[g] + f * K.level;
    under.add({ x0: X(i), x1: X(i + 1), z0: Z(j + 1), z1: Z(j), y0: y, y1: y + K.high, roof: roofOf(m, i, j, i + 1, j + 1, y + K.high), below: K.level + 1, stair: true });
    put(i, j, y, null, g);
    solids.add({ minX: X(i), maxX: X(i + 1), minZ: Z(j + 1), maxZ: Z(j), small: false, base: y + K.high, top: y + K.high + K.slab });
  }
  // the walls: each walkable metre's side where the next metre has no floor near its own (rock: a wall its height; a
  // floor lower or higher: the side of a stair, from the lower floor to the higher). A run of sides along a row is one box.
  const near = (/** @type {Cell} */ a, /** @type {Cell[] | undefined} */ list) =>
    !!list && list.some(b => (a.level !== null && b.level === a.level && a.bed === b.bed) || (a.level === null && b.level === null) || Math.abs(b.floor - a.floor) <= K.pass);
  const runs = new Map(); // a side's line → its pieces [from, to, base, top]
  for (const { i, j, list } of cells.values()) {
    for (const a of list)
      for (const [di, dj, side] of [[1, 0, 'e'], [-1, 0, 'w'], [0, 1, 'n'], [0, -1, 's']]) {
        const cell = cells.get(key(i + Number(di), j + Number(dj))), next = cell && cell.list;
        if (near(a, next)) continue;
        // (a platform's edge over a pit: no wall, she may step down onto the rails; the pit's side is the edge's face)
        if (!a.bed && next && next.some(c => c.bed && c.level === a.level)) continue;
        // (by a stair, the floor beside that is not its own: the side between the two floors, a railing over the lower;
        // else the rock's wall, its own height: a level over or under it beside it is another room)
        const other = next && (a.level === null || a.bed || next.some(c => c.level === null)) ? next.reduce((b, c) => (!b || Math.abs(c.floor - a.floor) < Math.abs(b.floor - a.floor) ? c : b), null) : null;
        const room = a.bed ? K.high + TRAIN.pit : K.high; // (a pit's rock goes up to its platform's ceiling)
        const base = other && other.floor < a.floor ? other.floor : a.floor, top = other && other.floor > a.floor && other.floor < a.floor + room ? other.floor : a.floor + room;
        const edge = a.bed && !!other && !other.bed && other.floor > a.floor ? 1 : 0; // (a platform's edge, seen from the rails)
        const line = side === 'e' || side === 'w' ? `${side}${i}` : `${side}${j}`, at = side === 'e' || side === 'w' ? j : i;
        (runs.get(line) || runs.set(line, []).get(line)).push([at, base, top, a.g, edge]);
      }
  }
  let walls = 0;
  m.underWalls = []; // (the walls' faces as the page draws them: [x, z of one end, x, z of the other, base, top, the face's way out x, z, group, 1 if a platform's edge], the world's)
  for (const [line, list] of runs) {
    const side = line[0], n = Number(line.slice(1)), t = K.wall;
    list.sort((a, b) => a[3] - b[3] || a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
    for (let s = 0; s < list.length; ) {
      let e = s;
      while (e + 1 < list.length && list[e + 1][0] === list[e][0] + 1 && list[e + 1][1] === list[s][1] && list[e + 1][2] === list[s][2] && list[e + 1][3] === list[s][3] && list[e + 1][4] === list[s][4]) e++;
      const from = list[s][0], to = list[e][0] + 1, base = list[s][1], top = list[s][2];
      const box = side === 'e' ? [n + 1, from, n + 1 + t, to] : side === 'w' ? [n - t, from, n, to] : side === 'n' ? [from, n + 1, to, n + 1 + t] : [from, n - t, to, n];
      solids.add({ minX: X(box[0]), maxX: X(box[2]), minZ: Z(box[3]), maxZ: Z(box[1]), small: false, base, top });
      // (its face is the side towards the walkable metre: e, a wall east of it, faces west…; map y north is the world's -z)
      const face = side === 'e' ? [X(n + 1), Z(from), X(n + 1), Z(to), -1, 0] : side === 'w' ? [X(n), Z(to), X(n), Z(from), 1, 0] : side === 'n' ? [X(to), Z(n + 1), X(from), Z(n + 1), 0, 1] : [X(from), Z(n), X(to), Z(n), 0, -1];
      m.underWalls.push([face[0], face[1], face[2], face[3], base, top, face[4], face[5], list[s][3], list[s][4]]);
      walls++;
      s = e + 1;
    }
  }
  trainsOf(C, m, U, cells, floorOf);
  // the entrances: the street's end where she can stand, the foot's underground
  for (const [sx, sy, ux, uy, level, g] of U.entrances) W.underDoors.push({ x: X(sx), z: Z(sy), y: m.y + m.hAt(sx, sy), ux: X(ux), uz: Z(uy), uy: floorOf(level, g), level });
  return walls;
}

/**
 * The trains standing at the stations (U.trains, along their tracks by the platforms): their bodies, slices of the
 * map's solids (a box is square to the axes: a slice of TRAIN.slice m of a train at a slant is its box), and the
 * metro's lines for the Sim (shared/metro-ride.js):
 *   W.subway {trains: [{ax, az, bx, bz (its middle line's ends), y (its floor), stop (its station's name), spot: {x, z, y}
 *   (where she stands beside it on the platform, and where a ride to its station sets her down)}], lines: [{ref, stops: [names]}]}
 * @param {any} C @param {any} m @param {any} U @param {Map<string, {list: Cell[]}>} cells
 * @param {(level: number, g: number) => number} floorOf
 */
function trainsOf(C, m, U, cells, floorOf) {
  if (!U.trains || !U.trains.length) return;
  const { W, solids } = C, T = TRAIN;
  const X = (/** @type {number} */ x) => m.x + x, Z = (/** @type {number} */ y) => m.z - y;
  const stops = new Map(U.lines.flatMap((/** @type {any} */ l) => l.stops).map((/** @type {any[]} */ s) => [s[0], s]));
  W.subway = { trains: [], lines: U.lines.map((/** @type {any} */ l) => ({ ref: l.ref, stops: l.stops.map((/** @type {any[]} */ s) => s[0]) })) };
  m.underTrains = []; // (the page draws them: the same list)
  for (const [L, ax, ay, bx, by] of U.trains) {
    const len = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / len, dy = (by - ay) / len, mx = (ax + bx) / 2, my = (ay + by) / 2;
    // its platform's floor (the level's of its group), and its pit's, TRAIN.pit lower, where its wheels stand
    const here = cells.get(`${Math.floor(mx)},${Math.floor(my)}`), own = here && here.list.find(c => c.level === L);
    if (!own) continue;
    const y = floorOf(L, own.g), bed = y - T.pit;
    for (let s = 0; s < len; s += T.slice) {
      const e = Math.min(len, s + T.slice), hx = Math.abs(dy) * T.half, hy = Math.abs(dx) * T.half;
      const x0 = Math.min(ax + dx * s, ax + dx * e) - hx, x1 = Math.max(ax + dx * s, ax + dx * e) + hx;
      const y0 = Math.min(ay + dy * s, ay + dy * e) - hy, y1 = Math.max(ay + dy * s, ay + dy * e) + hy;
      solids.add({ minX: X(x0), maxX: X(x1), minZ: Z(y1), maxZ: Z(y0), small: false, base: bed, top: bed + T.high });
    }
    // where she stands by it: on the platform's side (a walkable metre of its level, off the train's box), nearest its middle
    // (its places in order, nearest its middle first: the first free one is taken when the map is built, clearUnderDoors)
    const spots = [];
    for (let k = 0; k <= len / 2; k += 2)
      for (const along of k ? [k, -k] : [0])
        for (const side of [1, -1]) {
          const off = T.half * Math.SQRT2 + T.slice / 2 + T.stand, x = mx + dx * along + dy * off * side, yy = my + dy * along - dx * off * side;
          const c = cells.get(`${Math.floor(x)},${Math.floor(yy)}`);
          if (c && c.list.some(v => v.level === L && !v.bed && Math.abs(v.floor - y) < 0.05)) spots.push({ x: X(x), z: Z(yy), y });
        }
    if (!spots.length) continue;
    const st = [...stops.values()].reduce((/** @type {any} */ b, /** @type {any[]} */ s) => (!b || Math.hypot(s[1] - mx, s[2] - my) < Math.hypot(b[1] - mx, b[2] - my) ? s : b), null);
    const t = { ax: X(ax), az: Z(ay), bx: X(bx), bz: Z(by), y, bed, level: L, stop: st[0], spot: spots[0], spots };
    W.subway.trains.push(t);
    m.underTrains.push(t);
  }
  platforms(C, m, cells);
}

/**
 * The stations' platforms, along their trains: m.underPlatforms [{stop, lines, ax, az, bx, bz (the line along its middle,
 * the world's), y (its floor), posts: [[x, z]…] (its columns: the map's solids), island}] for the page (its columns,
 * benches, the boards with the station's name). An island platform (between two trains of one station, side by side) has
 * its columns down its middle; a side platform, beside one train, has none.
 * @param {any} C @param {any} m @param {Map<string, {list: Cell[]}>} cells
 */
function platforms(C, m, cells) {
  const T = TRAIN, list = m.underTrains, done = new Set();
  /** @type {any[]} */
  const out = (m.underPlatforms = []);
  const lines = (/** @type {string} */ stop) => C.W.subway.lines.filter((/** @type {any} */ l) => l.stops.includes(stop)).map((/** @type {any} */ l) => l.ref);
  // is a point the platform's floor, with room round it: within r no pit, no wall, no stair's foot (a column never
  // stands in the way off an escalator)
  const onIt = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ y, /** @type {number} */ r) => {
    const mx = x - m.x, my = m.z - z;
    for (let oy = -r; oy <= r; oy += 0.5)
      for (let ox = -r; ox <= r; ox += 0.5) {
        const c = cells.get(`${Math.floor(mx + ox)},${Math.floor(my + oy)}`);
        if (!c || !c.list.every(v => !v.bed && v.level !== null && Math.abs(v.floor - y) < 0.05)) return false;
      }
    return true;
  };
  for (let i = 0; i < list.length; i++) {
    if (done.has(i)) continue;
    const t = list[i], len = Math.hypot(t.bx - t.ax, t.bz - t.az), dx = (t.bx - t.ax) / len, dz = (t.bz - t.az) / len;
    const side = Math.sign((t.spot.x - t.ax) * dz - (t.spot.z - t.az) * dx) || 1; // (which side of it its platform is)
    // the other train across an island platform: of its station and level, along it, its middle line T.island m off or less
    let pair = -1, gap = 0;
    for (let k = 0; k < list.length; k++) {
      const o = list[k];
      if (k === i || done.has(k) || o.stop !== t.stop || o.level !== t.level) continue;
      const along = Math.abs(((o.bx - o.ax) * dx + (o.bz - o.az) * dz) / Math.hypot(o.bx - o.ax, o.bz - o.az));
      const off = ((o.ax + o.bx) / 2 - t.ax) * dz - ((o.az + o.bz) / 2 - t.az) * dx;
      if (along > 0.97 && Math.sign(off) === side && Math.abs(off) > T.half * 2 && Math.abs(off) < T.island) (pair = k), (gap = Math.abs(off));
    }
    done.add(i);
    if (pair >= 0) done.add(pair);
    // its middle line: between the two trains, or a side platform's, a little past where she stands by its train
    const off = (pair >= 0 ? gap / 2 : Math.abs((t.spot.x - t.ax) * dz - (t.spot.z - t.az) * dx) + T.side) * side;
    const p = { stop: t.stop, lines: lines(t.stop), ax: t.ax + dz * off, az: t.az - dx * off, bx: t.bx + dz * off, bz: t.bz - dx * off, y: t.y, posts: /** @type {number[][]} */ ([]), island: pair >= 0 };
    if (p.island)
      for (let s = T.posts / 2; s < len; s += T.posts) {
        const x = p.ax + dx * s, z = p.az + dz * s;
        if (!onIt(x, z, p.y, T.clear)) continue;
        p.posts.push([x, z]);
        C.solids.add({ minX: x - T.post, maxX: x + T.post, minZ: z - T.post, maxZ: z + T.post, small: false, base: p.y, top: p.y + K.high });
      }
    out.push(p);
  }
}

/**
 * When the map is built (after every wall and tree): each street end of an entrance moved to where she can stand, a
 * ring at a time; one with no room near (its stair comes up inside a house: a mall's, the station hall's) is left out.
 * A train's place on the platform: the first of its places where she can stand (a train with none is left out).
 */
export function clearUnderDoors(W) {
  if (W.subway) {
    W.subway.trains = W.subway.trains.filter((/** @type {any} */ t) => {
      t.spot = t.spots.find((/** @type {any} */ p) => isFree(W, p.x, p.z, HERO.r, p.y)) || null;
      delete t.spots;
      return !!t.spot;
    });
  }
  if (!W.underDoors) return;
  W.underDoors = W.underDoors.filter(d => {
    if (isFree(W, d.x, d.z, HERO.r, d.y)) return true;
    let done = false;
    for (let r = 0.5; r <= K.clear && !done; r += 0.5)
      for (let k = 0; k < 16 && !done; k++) {
        const a = (k / 16) * Math.PI * 2, x = d.x + cos(a) * r, z = d.z + sin(a) * r, y = W.surfaceAt(x, z);
        if (isFree(W, x, z, HERO.r, y)) (d.x = x), (d.z = z), (d.y = y), (done = true);
      }
    return done;
  });
}

// how far over a space's ceiling it still holds (m): never up to the street over it (a passage just under it)
function roofOf(m, x0, y0, x1, y1, top) {
  let ground = Infinity;
  for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, (y0 + y1) / 2]]) ground = Math.min(ground, m.y + m.hAt(x, y));
  return Math.max(0, Math.min(K.roof, ground - top - K.street));
}
