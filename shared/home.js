// The game's home: the real city it is played in (HOME.city: Warsaw, laid past the west edge of the copied world by
// shared/world/real-city.js, one to one from OpenStreetMap: a house there is a house's size beside her). The copied
// map knows the city's ground, its houses, bridges and streets; this file finds in it what the GAME needs there, once,
// when the map is built (old-map.js buildMap), the same from the same seed:
//   W.home.city    the city (one of W.realCities)
//   W.home.tower   the tallest house by the city's square, the Palace of Culture: {x, z, h: m from the ground to its top}
//   W.home.start   where she comes into the world, and rises: {x, z, yaw, name}: on the square, free ground, facing the tower
//   W.home.car     where her own car waits: {x, z, yaw}, by her right side
//   W.home.packs   the creatures' packs (monsters.js fills them): in the parks, on the lawns and the squares, the tier
//                  by how far from where she starts; the starter pack near her; the show, one of every kind in a row
//                  in plain sight from where she rises (as the old world's show stood by the runway)
//   W.home.cars    the cars parked along its streets: [{x, z, yaw, type, color}]; W.home.lots: their numbers by the
//                  cell they stand in (lotKey): only those round her are cars of the game (traffic.js parkedLife)
// A place is taken for what it is, not by a number typed in: the city's ground is cut into cells of the houses' own
// grid, each marked with what is in it (a wall, a street's asphalt, water, a lawn), and flooded from where she
// starts: what the flood reached, she can walk to (a lawn in a closed yard or on an island of the river, she cannot:
// no pack stands there).
// Plain functions of the world: no DOM, no three.js, no Math.random, no clock.
import { rng } from './noise.js';
import { roadsOf } from './roads.js';
import { HOME, DRIVERS, CRASH } from './config/core.js';
import { CARS, CORE_CAR } from './config/vehicles.js';
import { MON, SPECIES, TIER, TIERS, WILDS } from './config/bestiary.js';

// a cell of the city's ground: a house stands in it; a street's asphalt or a bridge's deck; water; a lawn or a park;
// she can walk to it; a lane cars take to a yard or a car park (no street of the traffic's)
const WALL = 1, ROAD = 2, WATER = 4, LAWN = 8, OPEN = 16, LANE = 32;
const STREAM = 3; // m: half the width of a stream (the map has it as a line; the page draws it 4 m wide)
const SLOPE = 0.3; // rise per metre: a pack and the show stand on ground no steeper (as the old world's packs)

// ---- the map's shapes (decimetres, x east, y north) ----
// is a point inside a shape: its outer ring less its holes (even-odd over all the rings)
function inside(rings, x, y) {
  let hit = false;
  for (const r of rings)
    for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2)
      if (r[i + 1] > y !== r[j + 1] > y && x < r[i] + ((y - r[i + 1]) / (r[j + 1] - r[i + 1])) * (r[j] - r[i])) hit = !hit;
  return hit;
}
// a ring's box: [x0, y0, x1, y1]
function boxOf(l) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < l.length; i += 2) {
    b[0] = Math.min(b[0], l[i]);
    b[1] = Math.min(b[1], l[i + 1]);
    b[2] = Math.max(b[2], l[i]);
    b[3] = Math.max(b[3], l[i + 1]);
  }
  return b;
}
// a ring's area, m²
function areaOf(r) {
  let a = 0;
  for (let i = 0, n = r.length; i < n; i += 2) a += r[i] * r[(i + 3) % n] - r[(i + 2) % n] * r[i + 1];
  return Math.abs(a) / 200;
}

// The city's ground in cells of m.cell m (the grid its houses' walls are cut on: a wall fills whole cells): what is
// in each, and whether one can walk to it from (x, z) without wading (over water only by a street or a bridge).
// clear(x, z, r, not): is every cell within r m of a place walked to, and none of them what `not` names?
function groundOf(W, m, x, z) {
  const c = m.cell, n = Math.round((2 * m.half) / c), cells = new Uint8Array(n * n), D = m.map;
  const col = v => Math.floor((v - m.x0) / c), row = v => Math.floor((v - m.z0) / c), mid = k => (k + 0.5) * c;
  const at = (px, pz) => (px < m.x0 || pz < m.z0 || px >= m.x1 || pz >= m.z1 ? -1 : row(pz) * n + col(px));
  // a shape of the map: every cell whose middle is in it (a row's crossings with its rings, paired)
  const paint = (rings, bit) => {
    const b = boxOf(rings[0]);
    for (let j = Math.max(0, row(m.z - b[3] / 10)); j <= Math.min(n - 1, row(m.z - b[1] / 10)); j++) {
      const y = (m.z - m.z0 - mid(j)) * 10, xs = [];
      for (const r of rings)
        for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) if (r[i + 1] > y !== r[k + 1] > y) xs.push(r[i] + ((y - r[i + 1]) / (r[k + 1] - r[i + 1])) * (r[k] - r[i]));
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const i0 = Math.max(0, Math.ceil((m.x + xs[k] / 10 - m.x0) / c - 0.5)), i1 = Math.min(n - 1, Math.floor((m.x + xs[k + 1] / 10 - m.x0) / c - 0.5));
        for (let i = i0; i <= i1; i++) cells[j * n + i] |= bit;
      }
    }
  };
  // a line r m wide to either side (its points: the world's [x, z]): every cell whose middle is on it
  const stamp = (pts, r, bit) => {
    for (let k = 0; k + 1 < pts.length; k++) {
      const [ax, az] = pts[k], [bx, bz] = pts[k + 1], steps = Math.ceil(Math.hypot(bx - ax, bz - az) / c) || 1;
      for (let s = 0; s <= steps; s++) {
        const px = ax + ((bx - ax) * s) / steps, pz = az + ((bz - az) * s) / steps;
        for (let j = Math.max(0, row(pz - r)); j <= Math.min(n - 1, row(pz + r)); j++)
          for (let i = Math.max(0, col(px - r)); i <= Math.min(n - 1, col(px + r)); i++) if (Math.hypot(m.x0 + mid(i) - px, m.z0 + mid(j) - pz) <= r) cells[j * n + i] |= bit;
      }
    }
  };
  for (const b of W.solids.boxes) {
    if (b.small || b.maxX <= m.x0 || b.minX >= m.x1 || b.maxZ <= m.z0 || b.minZ >= m.z1) continue;
    if (b.base !== undefined && b.top < W.surfaceAt((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2)) continue; // (the underground's: under the land, no wall on it)
    const i1 = Math.min(n - 1, Math.ceil((b.maxX - m.x0) / c) - 1), j1 = Math.min(n - 1, Math.ceil((b.maxZ - m.z0) / c) - 1);
    for (let j = Math.max(0, row(b.minZ)); j <= j1; j++) cells.fill(WALL, j * n + Math.max(0, col(b.minX)), j * n + i1 + 1);
  }
  for (const g of D.green) paint(g.slice(1), LAWN);
  for (const w of D.water) paint(w, WATER);
  for (const l of D.streams) stamp(l.reduce((pts, v, i) => (i % 2 ? pts : [...pts, [m.x + v / 10, m.z - l[i + 1] / 10]]), []), STREAM, WATER);
  for (const rd of W.roads) if (rd.real === m.id) stamp(rd.pts, rd.w / 2, ROAD); // (the streets the traffic drives)
  for (const [w, k, l] of D.r) if (D.roadKinds[k] === 'service') stamp(l.reduce((pts, v, i) => (i % 2 ? pts : [...pts, [m.x + v / 10, m.z - l[i + 1] / 10]]), []), w / 20, LANE);
  for (const d of m.decks) stamp(d.xs.map((dx, i) => [m.x + dx, m.z + d.zs[i]]), d.half, ROAD); // (every bridge, a footbridge too)
  // the flood, from the cell she starts in to every cell beside a reached one that is no wall and no open water
  const stack = new Int32Array(n * n);
  let top = 0;
  const reach = k => {
    if (cells[k] & (WALL | OPEN) || (cells[k] & (WATER | ROAD)) === WATER) return;
    cells[k] |= OPEN;
    stack[top++] = k;
  };
  if (at(x, z) >= 0) reach(at(x, z));
  while (top) {
    const k = stack[--top], i = k % n;
    if (i > 0) reach(k - 1);
    if (i < n - 1) reach(k + 1);
    if (k >= n) reach(k - n);
    if (k < n * (n - 1)) reach(k + n);
  }
  return {
    clear(px, pz, r, not) {
      for (let dz = -r; dz <= r; dz += c)
        for (let dx = -r; dx <= r; dx += c) {
          const k = at(px + dx, pz + dz);
          if (k < 0 || !(cells[k] & OPEN) || cells[k] & not) return false;
        }
      return true;
    },
  };
}

/** The cell of W.home.lots a place is in. */
export const lotKey = (x, z) => Math.floor(x / HOME.parked.cell) * 4096 + Math.floor(z / HOME.parked.cell);

/** Finds the game's places in a map just built: W.home. */
export function settle(W) {
  const m = W.realCities.find(c => c.key === HOME.city);
  if (!m) throw new Error(`the map has no city «${HOME.city}» to play in`);
  const D = m.map, R = rng(W.seed ^ 0x7a25a), S = WILDS;
  const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const ahead = (p, yaw, d) => ({ x: p.x + Math.sin(yaw) * d, z: p.z + Math.cos(yaw) * d }); // (yaw 0 looks along +z)

  // the tower: the tallest house round the city's own square (its hub: «plac Defilad, before the Palace of Culture»)
  let tower = null;
  for (const b of D.b) {
    const l = b[3];
    let x = 0, y = 0;
    for (let i = 0; i < l.length; i += 2) (x += l[i] / l.length), (y += l[i + 1] / l.length);
    const at = m.toWorld(x / 5, y / 5); // (the mean of its corners: decimetres, and half as many corners as numbers)
    if (far(at, m.hub) <= HOME.tower && (!tower || b[0] / 10 > tower.h)) tower = { ...at, h: b[0] / 10 };
  }

  const G = groundOf(W, m, m.hub.x, m.hub.z);
  // open ground: walked to, no wall, no asphalt and no water within r m (nor `not`), and not steep
  const open = (x, z, r, not = 0) => G.clear(x, z, r, WALL | ROAD | WATER | not) && W.slopeAt(x, z).s < SLOPE;
  const facing = p => Math.atan2(tower.x - p.x, tower.z - p.z);
  // (the ways round a place are tried from the one that looks at the tower outwards, left and right in turn: 2n ways in all)
  const round = (p, k, n) => facing(p) + (((k + 1) >> 1) * (k & 1 ? 1 : -1) * Math.PI) / n;
  const packs = [];

  // The show and the start. The show is the old world's (it stands by the runway; its spacing is this one's:
  // MON.show.gap): one creature of every kind in a row, the row nearest to the square's hub that has the room, each
  // on open ground with no car's lane and no lawn (a wood of trees is drawn on a lawn). She comes into the world
  // before its middle, WILDS.show.before m from it, facing the tower, on the side from which the row is on her left
  // (her right is the dummies': sim.js); the row is in plain sight from there: no wall between her and any of it,
  // all of it near enough to live as she comes in (MON.wake), its last, the strongest, at the end she looks to.
  // They look to the side she is on. No such row with lawns left out: lawns too.
  const kinds = Object.keys(SPECIES), gap = MON.show.gap, mid = (kinds.length - 1) / 2, row = (c, u) => kinds.map((kind, i) => ({ x: c.x + u.x * (i - mid) * gap, z: c.z + u.z * (i - mid) * gap }));
  const before = (c, u) => {
    for (const side of [1, -1]) {
      const p = { x: c.x - u.z * side * S.show.before, z: c.z + u.x * side * S.show.before }, yaw = facing(p);
      if ((c.x - p.x) * Math.cos(yaw) - (c.z - p.z) * Math.sin(yaw) > 0) return { ...p, yaw }; // (the row's middle is on her left)
    }
    return null;
  };
  const seen = (p, q) => Math.abs(p.x - q.x) < MON.wake && Math.abs(p.z - q.z) < MON.wake && W.col.ray(q.x, q.z, (p.x - q.x) / far(p, q), (p.z - q.z) / far(p, q), far(p, q)) >= far(p, q);
  const show = () => {
    for (const not of [LAWN | LANE, LANE])
      for (let d = S.show.far[0]; d <= S.show.far[1]; d += S.show.far[2])
        for (let k = 0; k < 2 * S.show.ways; k++) {
          const c = ahead(m.hub, round(m.hub, k, S.show.ways), d);
          for (let t = 0; t < S.show.ways; t++) {
            const a = (t * Math.PI) / S.show.ways, at = before(c, { x: Math.sin(a), z: Math.cos(a) });
            if (!at || !open(at.x, at.z, HOME.room, not)) continue;
            const on = Math.cos(a - at.yaw) < 0 ? -1 : 1, u = { x: Math.sin(a) * on, z: Math.cos(a) * on }, list = row(c, u);
            if (list.every(p => open(p.x, p.z, HOME.room, not) && seen(p, at))) return { list, at, stand: Math.atan2(at.x - c.x, at.z - c.z) };
          }
        }
    return null;
  };
  // (no room for a show anywhere by the square: she comes in on the free ground nearest to its hub)
  const line = show(), spare = () => {
    for (let d = 0; d < HOME.tower; d += m.cell) for (let a = 0; a < 8; a++) if (G.clear(m.hub.x + Math.sin((a * Math.PI) / 4) * d, m.hub.z + Math.cos((a * Math.PI) / 4) * d, HOME.room, WALL)) return ahead(m.hub, (a * Math.PI) / 4, d);
    return m.hub;
  };
  const at = line ? line.at : spare(), start = { x: at.x, z: at.z, yaw: facing(at), name: m.name };
  if (line) line.list.forEach((p, i) => packs.push({ ...p, out: far(p, start), city: 'show', tier: SPECIES[kinds[i]].tier, kind: kinds[i], size: 1, stand: line.stand }));

  // her car: by her right side (the show is on her left: the car is not between her and it; the dummies stand ahead
  // of it: sim.js), its nose her way; no room there: further, then behind her
  const half = Math.max(CARS.sport.len, CORE_CAR.width) / 2, right = start.yaw - Math.PI / 2;
  const spots = [1, 1.6, 2.2].map(k => ahead(start, right, HOME.car * k)).concat([1, 1.6].map(k => ahead(start, start.yaw + Math.PI, HOME.car * k)));
  const car = { ...(spots.find(p => G.clear(p.x, p.z, half, WALL) && packs.every(q => far(p, q) > HOME.car)) || spots[0]), yaw: start.yaw };

  // the starter pack: WILDS.starter.far m from her, the way nearest to where she looks that has the room, clear of
  // the show (who looks at the show is not in a fight)
  for (let k = 0; k < 16; k++) {
    const p = ahead(start, round(start, k, 8), S.starter.far);
    if (!open(p.x, p.z, S.clear) || packs.some(q => far(p, q) < S.starter.off)) continue;
    packs.push({ ...p, out: S.starter.far, city: 'start', tier: SPECIES[S.starter.kind].tier, kind: S.starter.kind, size: S.starter.size });
    break;
  }

  // the city's packs: in every park, lawn and square big enough, a place every WILDS.grid m of it (the middle of the
  // cell, else its quarters), apart from each other; the tier by how far it is from where she starts
  const turn = {}, patches = [...D.green.map(g => g.slice(1)), ...D.areas.filter(a => D.areaKinds[a[0]] === 'plaza').map(a => a.slice(1))];
  const TRY = [[0.5, 0.5], [0.25, 0.25], [0.75, 0.75], [0.25, 0.75], [0.75, 0.25]];
  for (const rings of patches) {
    if (areaOf(rings[0]) < S.green) continue;
    const b = boxOf(rings[0]), nx = Math.max(1, Math.round((b[2] - b[0]) / (S.grid * 10))), ny = Math.max(1, Math.round((b[3] - b[1]) / (S.grid * 10)));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++)
        for (const [fx, fy] of TRY) {
          const lx = b[0] + ((i + fx) * (b[2] - b[0])) / nx, ly = b[1] + ((j + fy) * (b[3] - b[1])) / ny, p = m.toWorld(lx / 10, ly / 10), out = far(p, start);
          if (!inside(rings, lx, ly) || out < S.keep || !open(p.x, p.z, S.clear) || packs.some(q => Math.abs(q.x - p.x) < S.grid && Math.abs(q.z - p.z) < S.grid && far(q, p) < S.grid)) continue;
          const tier = [...TIERS].reverse().find(t => out >= S.tiers[t]), all = Object.keys(SPECIES).filter(q => SPECIES[q].tier === tier);
          const kind = all[(turn[tier] = (turn[tier] || 0) + 1) % all.length]; // (the kinds of a tier in turn: every kind is somewhere)
          packs.push({ ...p, out, city: m.id, tier, kind, size: Math.round(TIER[tier].pack[0] + R() * (TIER[tier].pack[1] - TIER[tier].pack[0])) });
          break;
        }
  }

  // is a place on the asphalt of a street the traffic drives?
  const X = roadsOf(W);
  const asphalt = (x, z) => {
    let on = false;
    X.near(x, z, 40, (ri, i) => {
      const rd = W.roads[ri], a = rd.pts[i], b = rd.pts[Math.min(i + 1, rd.pts.length - 1)], sx = b[0] - a[0], sz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / (sx * sx + sz * sz || 1)));
      on = on || Math.hypot(x - a[0] - sx * t, z - a[1] - sz * t) < rd.w / 2;
    });
    return on;
  };
  // the cars parked along the streets: on the pavement's edge, on either side, clear of every wall and of the places above
  // (lots: which of them stand where, the cells of HOME.parked.cell m, each with the numbers of its cars; no two cars
  // stand within CRASH.reach of each other: two ways side by side would park one car into another)
  const lots = new Map(), cells = [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => [i * HOME.parked.cell, j * HOME.parked.cell]));
  const crowded = p => cells.some(([dx, dz]) => (lots.get(lotKey(p.x + dx, p.z + dz)) || []).some(i => far(cars[i], p) < CRASH.reach));
  const P = HOME.parked, cars = [], taken = [start, car, ...packs.filter(p => p.city !== m.id)], body = [-1, -0.5, 0, 0.5, 1].flatMap(f => [-1, 0, 1].map(s => [f, s])); // (a car's body: points along it and across it)
  D.r.forEach(([w, k, l, br]) => {
    if (br || !P.kinds.includes(D.roadKinds[k])) return;
    let total = 0, run = 0, next = P.step * (1 + Math.floor(R() * P.every));
    for (let i = 0; i + 3 < l.length; i += 2) total += Math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1]) / 10;
    for (let i = 0; i + 3 < l.length; i += 2) {
      const ax = l[i] / 10, ay = l[i + 1] / 10, sx = l[i + 2] / 10 - ax, sy = l[i + 3] / 10 - ay, L = Math.hypot(sx, sy);
      for (; L && next <= run + L; next += P.step * P.every) {
        const side = R() < 0.5 ? 1 : -1, type = DRIVERS.types[Math.floor(R() * DRIVERS.types.length)], color = DRIVERS.colors[Math.floor(R() * DRIVERS.colors.length)];
        if (next < P.ends || next > total - P.ends) continue;
        // (to the right of the way it stands along it, to the left against it: the map's y is north, the world's z south)
        const u = (next - run) / L, o = (w / 20 + P.off) * side, p = m.toWorld(ax + sx * u + (sy / L) * o, ay + sy * u - (sx / L) * o);
        const yaw = Math.atan2(sx * side, -sy * side), fx = Math.sin(yaw), fz = Math.cos(yaw), len = CARS[type].len / 2, wide = CORE_CAR.width / 2;
        // (no wall under it, and none of it on a street's asphalt: a driver's lane stays free)
        const fits = body.every(([f, s]) => G.clear(p.x + fx * len * f + fz * wide * s, p.z + fz * len * f - fx * wide * s, 0, WALL) && !asphalt(p.x + fx * len * f + fz * wide * s, p.z + fz * len * f - fx * wide * s));
        if (!fits || !taken.every(q => far(q, p) > HOME.car + len) || crowded(p)) continue;
        const key = lotKey(p.x, p.z);
        (lots.get(key) || lots.set(key, []).get(key)).push(cars.push({ x: p.x, z: p.z, yaw, type, color }) - 1);
      }
      run += L;
    }
  });


  W.home = { city: m, tower, start, car, packs, cars, lots };
}
