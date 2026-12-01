// The ways: the Tract with its bridges over the bay and the rift, the side roads to the places off it, the abandoned
// railway. The plan says which points a way goes through; between two of them it is a path found over the land, with
// a price for slope and for turning. A finished way has a height of its own at every point (cuts, banks, decks),
// never steeper than its kind's grade.
import { BRIDGE } from '../config/world.js';
import { GEN, LAND, WAYS, WAY_LIST, ROUTE, PLACE, VILLA_STOPS, PEAK, fromMid } from '../config/worldgen.js';
import { RAD, atan2, hypot, clamp } from './det.js';
import { Heap, gridOf, at, cellAt, rounded, walked, spread } from './grid.js';
import { layStops } from './stops.js';

// The steps a path may take: every direction of whole cells up to ROUTE.reach long that is not a shorter one repeated.
// sector: which sixteenth of a round it points to (for the price of a turn); mids: the cells it passes, and how far along.
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const MOVES = [];
for (let dz = -ROUTE.reach; dz <= ROUTE.reach; dz++)
  for (let dx = -ROUTE.reach; dx <= ROUTE.reach; dx++) {
    const m = Math.max(Math.abs(dx), Math.abs(dz));
    if (!m || gcd(Math.abs(dx), Math.abs(dz)) !== 1) continue;
    const mids = [];
    for (let k = 1; k < m; k++) mids.push([Math.round((dx * k) / m), Math.round((dz * k) / m), k / m]);
    MOVES.push({ dx, dz, len: hypot(dx, dz), sector: Math.round((atan2(dz, dx) / RAD + 360) / 22.5) & 15, mids, short: m <= 2 });
  }
const SHORT = MOVES.filter(m => m.short), MIDDLE = MOVES.filter(m => Math.max(Math.abs(m.dx), Math.abs(m.dz)) <= 3);
// The search's own memory, kept from one path to the next (a state's numbers count only if its mark is this search's).
const MEM = { cost: new Float32Array(0), from: new Int32Array(0), mark: new Int32Array(0), search: 0 };
const key = pt => pt[0] + ',' + pt[1];

/**
 * The ground as a way sees it, on the coarse grid: dh: heights, m (each the mean of the fine cells round it: a way does
 * not follow every bump); sl: its slope; ban: no way here (the sea, a lake, the rift, the rim but for the pass, land
 * too steep); used: a way lies here (1 + its kind's place in WAYS).
 */
function groundOf(W) {
  const { g, gc, h, land } = W, n = g.n, nc = gc.n, k = GEN.coarse, N = nc * nc;
  const R = { nc, cell: gc.cell, half: gc.half, dh: new Float32Array(N), sl: new Float32Array(N), ban: new Uint8Array(N), used: new Uint8Array(N), edges: new Set() };
  for (let iz = 0; iz < nc; iz++)
    for (let ix = 0; ix < nc; ix++) {
      const i = ix + iz * nc;
      let sum = 0, cnt = 0, ban = 0;
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const fx = ix * k + dx, fz = iz * k + dz;
          if (fx < 0 || fz < 0 || fx >= n || fz >= n) continue;
          const f = fx + fz * n, l = land[f];
          sum += h[f];
          cnt++;
          if (l === LAND.sea || l === LAND.rift || l === LAND.rim || l === LAND.ridge || W.lake[f]) ban = 1;
        }
      R.dh[i] = sum / cnt;
      R.ban[i] = ban || fromMid(ix * R.cell - R.half, iz * R.cell - R.half) < PEAK.spire ? 1 : 0; // (nor through МИД's spire)
    }
  for (let iz = 0; iz < nc; iz++)
    for (let ix = 0; ix < nc; ix++) {
      const i = ix + iz * nc, x0 = ix > 0 ? i - 1 : i, x1 = ix < nc - 1 ? i + 1 : i, z0 = iz > 0 ? i - nc : i, z1 = iz < nc - 1 ? i + nc : i;
      R.sl[i] = hypot((R.dh[x1] - R.dh[x0]) / ((x1 - x0) * R.cell), (R.dh[z1] - R.dh[z0]) / (((z1 - z0) / nc) * R.cell));
      if (R.sl[i] > ROUTE.steep) R.ban[i] = 1;
    }
  return R;
}
const xOf = (R, c) => (c % R.nc) * R.cell - R.half, zOf = (R, c) => Math.floor(c / R.nc) * R.cell - R.half;

/** The cell nearest a point that passes `ok`, within `most` m (-1: none). The nearer first; of two as near, the lower number. */
function nearest(R, x, z, most, ok) {
  const { nc, cell, half } = R, cx = Math.round((x + half) / cell), cz = Math.round((z + half) / cell), reach = Math.ceil(most / cell);
  let best = -1, bestD = most * most;
  for (let dz = -reach; dz <= reach; dz++)
    for (let dx = -reach; dx <= reach; dx++) {
      const ix = cx + dx, iz = cz + dz;
      if (ix < 0 || iz < 0 || ix >= nc || iz >= nc || !ok(ix + iz * nc)) continue;
      const ex = ix * cell - half - x, ez = iz * cell - half - z, d = ex * ex + ez * ez;
      if (d < bestD) {
        bestD = d;
        best = ix + iz * nc;
      }
    }
  return best;
}

/**
 * The cheapest path from cell a to cell b for a way of a kind, as the cells it turns at; null: there is none within
 * `corridor` m of the straight line. A state of the search is a cell and the sixteenth one came into it by, so that a
 * turn has a price and a climb is a few long legs, not a saw. `loose`: thrice the grade and any cut (the last resort).
 * `short`: if b cannot be come to, the path to the cell nearest it that can (if that is some of the way).
 */
function route(R, a, b, kind, corridor, loose = false, short = false) {
  const { nc, cell, dh, sl, ban, used } = R, G = WAYS[kind].grade, most = G * (loose ? 3 : ROUTE.safe), dig = loose ? 1e9 : ROUTE.dig;
  const ax = a % nc, az = (a - ax) / nc, bx = b % nc, bz = (b - bx) / nc, pad = Math.ceil(corridor / cell), sx = bx - ax, sz = bz - az, ss = sx * sx + sz * sz || 1;
  const x0 = Math.max(0, Math.min(ax, bx) - pad), x1 = Math.min(nc - 1, Math.max(ax, bx) + pad), z0 = Math.max(0, Math.min(az, bz) - pad), z1 = Math.min(nc - 1, Math.max(az, bz) + pad), bw = x1 - x0 + 1;
  const size = bw * (z1 - z0 + 1) * 16, heap = new Heap(4096), wideMost = (corridor / cell) * (corridor / cell), eager = cell * ROUTE.eager;
  if (MEM.cost.length < size) (MEM.cost = new Float32Array(size)), (MEM.from = new Int32Array(size)), (MEM.mark = new Int32Array(size)), (MEM.search = 0);
  const { cost, from, mark } = MEM, open = (MEM.search += 2), shut = open + 1; // (a state's mark: `open` once it has a cost, `shut` once it is done)
  const start = (ax - x0 + (az - z0) * bw) * 16;
  for (let s = 0; s < 16; s++) {
    cost[start + s] = 0;
    from[start + s] = -1;
    mark[start + s] = open;
    heap.push(hypot(ax - bx, az - bz) * eager, start + s);
  }
  const back = st => {
    const path = [];
    for (let s = st; s >= 0; s = from[s]) path.push(((s >> 4) % bw) + x0 + (Math.floor((s >> 4) / bw) + z0) * nc);
    return path.reverse();
  };
  let nearest = start, least = hypot(ax - bx, az - bz); // the state nearest b that the search has come to
  while (heap.size) {
    const st = heap.pop();
    if (mark[st] === shut) continue;
    mark[st] = shut;
    const lc = st >> 4, s0 = st & 15, ix = (lc % bw) + x0, iz = Math.floor(lc / bw) + z0, c = ix + iz * nc;
    if (c === b) return back(st);
    if (hypot(ix - bx, iz - bz) < least) (least = hypot(ix - bx, iz - bz)), (nearest = st);
    const moves = loose ? MOVES : sl[c] < ROUTE.flat ? SHORT : sl[c] < ROUTE.hilly ? MIDDLE : MOVES;
    for (let mi = 0; mi < moves.length; mi++) {
      const m = moves[mi], jx = ix + m.dx, jz = iz + m.dz;
      if (jx < x0 || jx > x1 || jz < z0 || jz > z1) continue;
      const j = jx + jz * nc;
      if (ban[j]) continue;
      let turn = s0 > m.sector ? s0 - m.sector : m.sector - s0;
      if (turn > 8) turn = 16 - turn;
      if (turn === 8) continue;
      const t = clamp(((jx - ax) * sx + (jz - az) * sz) / ss, 0, 1), ex = jx - ax - sx * t, ez = jz - az - sz * t;
      if (ex * ex + ez * ez > wideMost) continue;
      const len = m.len * cell, rise = dh[j] - dh[c], grade = Math.abs(rise) / len;
      if (grade > most) continue;
      let ok = true;
      for (let q = 0; q < m.mids.length; q++) {
        const mid = m.mids[q], k = c + mid[0] + mid[1] * nc;
        if (ban[k] || Math.abs(dh[k] - dh[c] - rise * mid[2]) > dig) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      let price = len * (1 + ROUTE.slope * (grade / G) * (grade / G)) * (1 + ROUTE.side * 0.5 * (sl[c] + sl[j]));
      if (used[c] && used[j]) price *= ROUTE.old;
      const next = cost[st] + price + ROUTE.turn[turn], ns = (jx - x0 + (jz - z0) * bw) * 16 + m.sector;
      if (mark[ns] < open || (mark[ns] === open && next < cost[ns])) {
        cost[ns] = next;
        from[ns] = st;
        mark[ns] = open;
        heap.push(next + hypot(jx - bx, jz - bz) * eager, ns);
      }
    }
  }
  return short && least < 0.85 * hypot(ax - bx, az - bz) ? back(nearest) : null;
}

/** The cells a straight line from cell a to cell b passes (b among them, a not), each given to `visit(cell, share of the way)`. */
function along(R, a, b, visit) {
  const { nc } = R, ax = a % nc, az = (a - ax) / nc, dx = (b % nc) - ax, dz = Math.floor(b / nc) - az, steps = 2 * Math.max(Math.abs(dx), Math.abs(dz));
  for (let k = 1, last = a; k <= steps; k++) {
    const c = Math.round(ax + (dx * k) / steps) + Math.round(az + (dz * k) / steps) * nc;
    if (c !== last) visit((last = c), k / steps);
  }
}
/**
 * A path with its needless corners taken out (a path over a grid wiggles): where the straight line between two of its
 * cells is as good a way (within the grade, no deeper a cut), the cells between them go.
 */
function straightened(R, cells, kind) {
  const { dh, ban, cell, nc } = R, most = WAYS[kind].grade * ROUTE.safe, out = [cells[0]];
  const good = (i, j) => {
    const a = cells[i], b = cells[j], rise = dh[b] - dh[a], len = hypot((b % nc) - (a % nc), Math.floor(b / nc) - Math.floor(a / nc)) * cell;
    if (Math.abs(rise) / len > most) return false;
    let ok = true;
    along(R, a, b, (c, t) => {
      if (ban[c] || Math.abs(dh[c] - dh[a] - rise * t) > ROUTE.dig / 2) ok = false;
    });
    return ok;
  };
  for (let i = 0; i < cells.length - 1; ) {
    let j = Math.min(cells.length - 1, i + ROUTE.look);
    while (j > i + 1 && !good(i, j)) j--;
    out.push(cells[j]);
    i = j;
  }
  return out;
}

/** The plan's points of a way; a place of the plan that lies on its line is one more (or takes the place of a point by it). */
function pointsOf(spec, places) {
  if (spec.straight) return spec.pts;
  const pts = spec.pts.slice();
  const near = ROUTE.snap / 2;
  for (const pl of places) {
    if (pts.some(q => q[0] === pl.at[0] && q[1] === pl.at[1])) continue;
    const by = pts.findIndex(q => hypot(q[0] - pl.at[0], q[1] - pl.at[1]) < near);
    if (by >= 0) {
      pts[by] = pl.at;
      continue;
    }
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], t = ((pl.at[0] - ax) * (bx - ax) + (pl.at[1] - az) * (bz - az)) / ((bx - ax) * (bx - ax) + (bz - az) * (bz - az));
      if (t <= 0 || t >= 1 || hypot(ax + (bx - ax) * t - pl.at[0], az + (bz - az) * t - pl.at[1]) >= near) continue;
      pts.splice(i + 1, 0, pl.at);
      break;
    }
  }
  return pts;
}

/**
 * Lays every way of the plan, and a road to each place none of them reaches.
 * W.ways: [{id, kind, name, straight, parts}]; a part is a stretch of it that is its own (where a way would run
 * along an older one it joins it instead): {cells: the coarse cells it turns at, pts: [x, z] every ROUTE.step m,
 * y: its height at each, deck: at each 0 on the ground, 1 a bridge; len, grade, cut, bank}.
 * W.wayFar: on the coarse grid, m to the nearest way. W.issues gets what could not be kept.
 */
export function buildRoads(W) {
  const R = groundOf(W), { g } = W, kinds = Object.keys(WAYS), anchors = new Map(), placeAt = new Map(W.places.map(pl => [key(pl.at), pl]));
  const free = c => !R.ban[c], laid = c => R.used[c] > 0, rail = 1 + kinds.indexOf('rail');
  const anchor = (pt, kind) => {
    const k = key(pt);
    if (!anchors.has(k)) {
      const pl = placeAt.get(k), x = pl ? pl.x : pt[0], z = pl ? pl.z : pt[1];
      // an end by an older way joins it: a road a road, the railway the railway (where the two cross they only cross)
      let c = pl ? -1 : nearest(R, x, z, ROUTE.snap, q => laid(q) && (R.used[q] === rail) === (kind === 'rail'));
      if (c < 0) c = nearest(R, x, z, PLACE.snap, free);
      if (c < 0) {
        W.issues.push({ what: 'no ground for a way’s point', at: [x, z] });
        c = cellAt(gridOf(GEN.coarse), x, z);
      }
      anchors.set(k, c);
    }
    return anchors.get(k);
  };
  // a bridge's two ends: moved along its own line to just outside the land (the rift, the bay) it goes over
  for (const spec of WAY_LIST) {
    if (!spec.through) continue;
    const [a, b] = spec.pts, d = hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / d, uz = (b[1] - a[1]) / d;
    let first = Infinity, last = -Infinity;
    for (let s = 0; s <= d; s += g.cell / 2) {
      if (W.land[cellAt(g, a[0] + ux * s, a[1] + uz * s)] !== spec.through) continue;
      first = Math.min(first, s);
      last = Math.max(last, s);
    }
    if (first === Infinity) (first = 0), (last = d);
    const end = (pt, s) => {
      const c = nearest(R, a[0] + ux * s, a[1] + uz * s, PLACE.snap, free);
      if (c < 0) W.issues.push({ what: 'no ground for the end of ' + spec.id, at: pt });
      anchors.set(key(pt), c < 0 ? cellAt(gridOf(GEN.coarse), pt[0], pt[1]) : c);
    };
    end(a, first - ROUTE.abut);
    end(b, last + ROUTE.abut);
  }

  const ways = (W.ways = []);
  const lay = (spec, cells) => { // the cells a way turns at -> its parts: the stretches that are not an older way's
    const way = { id: spec.id, kind: spec.kind, name: spec.name || '', straight: spec.straight || '', parts: [] };
    let run = [cells[0]];
    for (let i = 1; i < cells.length; i++) {
      const a = cells[i - 1], b = cells[i];
      if (a === b) continue;
      if (R.edges.has(a < b ? a * R.nc * R.nc + b : b * R.nc * R.nc + a)) {
        if (run.length > 1) way.parts.push({ cells: run });
        run = [b];
      } else run.push(b);
    }
    if (run.length > 1) way.parts.push({ cells: run });
    for (const part of way.parts)
      for (let i = 0; i < part.cells.length; i++) {
        const a = part.cells[i], b = part.cells[i + 1];
        R.used[a] = 1 + kinds.indexOf(spec.kind);
        if (b !== undefined) R.edges.add(a < b ? a * R.nc * R.nc + b : b * R.nc * R.nc + a);
      }
    ways.push(way);
    return way;
  };
  // (how many ways of the plan go through a point: a way's end that is its own and no place may fall short)
  const shared = new Map();
  for (const spec of WAY_LIST) for (const pt of spec.pts || []) shared.set(key(pt), (shared.get(key(pt)) || 0) + 1);
  const own = pt => shared.get(key(pt)) === 1 && !placeAt.has(key(pt));
  // from cell to cell: in the corridor, then in a wide one; a way whose own last points cannot be come to (an end
  // that the seed put on a cliff) ends where it can; else by any means (an issue)
  const path = (spec, a, b, mayEnd = false) => {
    if (a === b) return [a];
    let cells = route(R, a, b, spec.kind, ROUTE.corridor) || route(R, a, b, spec.kind, ROUTE.wide) || (mayEnd ? route(R, a, b, spec.kind, ROUTE.wide, false, true) : null);
    if (!cells) {
      cells = route(R, a, b, spec.kind, ROUTE.wide, true) || [a, b];
      W.issues.push({ what: `${spec.id}: no way within the grade ${WAYS[spec.kind].grade}`, at: [xOf(R, a), zOf(R, a)], to: [xOf(R, b), zOf(R, b)] });
    }
    return straightened(R, cells, spec.kind);
  };
  for (const spec of WAY_LIST) {
    const pts = pointsOf(spec, W.places), marks = pts.map(pt => anchor(pt, spec.kind));
    if (spec.straight) {
      lay(spec, marks);
      continue;
    }
    let cells = [marks[0]];
    for (let i = 1; i < marks.length; i++) {
      const leg = path(spec, marks[i - 1], marks[i], pts.slice(i).every(own));
      cells = cells.concat(leg.slice(1));
      if (leg[leg.length - 1] !== marks[i]) break; // (it ended short of its own last points)
    }
    lay(spec, cells);
  }
  // a place no road of the plan reaches gets a side road to the nearest road (not to the railway)
  const road = c => laid(c) && R.used[c] !== rail;
  for (const pl of W.places) {
    if (nearest(R, pl.x, pl.z, pl.kind === 'door' ? PLACE.lane : PLACE.reach, road) >= 0) continue; // (a dungeon's door is come to by a lane up to its very ground)
    const a = nearest(R, pl.x, pl.z, PLACE.snap, free), b = a < 0 ? -1 : nearest(R, pl.x, pl.z, ROUTE.wide, road);
    if (b < 0) {
      W.issues.push({ what: 'no way to ' + pl.key, at: [pl.x, pl.z] });
      continue;
    }
    const spec = { id: 'to-' + pl.key, kind: 'side' };
    lay(spec, path(spec, a, b));
  }
  // and so does a hamlet of the zone (worldgen/places.js settleHamlets), after them all: the plan's ways are as they
  // were, and the side places of the plan are laid by them alone (W.wayFar: a hamlet's own road is not counted, so
  // that the plan's side places stand where they stood before the hamlets)
  const before = R.used.slice(), banned = R.ban.slice();
  // (a hamlet's road crosses no railway: a crossing in the hills makes the embankment dip to the road too steeply)
  const railBy = new Uint8Array(R.ban.length);
  for (const w of ways) if (w.kind === 'rail') for (const part of w.parts) for (let i = 1; i < part.cells.length; i++) {
    // (every cell along it, between the cells it turns at, and two round each)
    const [x0, z0, x1, z1] = [xOf(R, part.cells[i - 1]), zOf(R, part.cells[i - 1]), xOf(R, part.cells[i]), zOf(R, part.cells[i])], n = Math.ceil(hypot(x1 - x0, z1 - z0) / (R.cell / 2));
    for (let k = 0; k <= n; k++) {
      const c = cellAt(gridOf(GEN.coarse), x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n);
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (c + dx + dz * R.nc >= 0 && c + dx + dz * R.nc < R.ban.length) R.ban[c + dx + dz * R.nc] = railBy[c + dx + dz * R.nc] = 1;
    }
  }
  for (const pl of W.hamlets || []) {
    const a = nearest(R, pl.x, pl.z, PLACE.snap, free);
    if (a < 0 || nearest(R, pl.x, pl.z, PLACE.reach, road) >= 0) continue; // (one by a road already: its lot lies by it)
    // the nearest road it can come to (on its side of the railway): the nearest first, then those further, a few
    const tried = [];
    for (let k = 0; k < 4; k++) {
      const b = nearest(R, pl.x, pl.z, ROUTE.wide, c => road(c) && !R.ban[c] && tried.every(t => hypot(xOf(R, c) - xOf(R, t), zOf(R, c) - zOf(R, t)) > 700));
      if (b < 0) break;
      tried.push(b);
      // (it comes to the road it meets from the side: no step along a way, that would run beside it, but the meeting)
      // (every cell the ways pass, not only those they turn at: between two of those a hamlet's road would cross a way)
      const off = R.ban.slice();
      for (let c = 0; c < R.used.length; c++) if (R.used[c] && c !== b) R.ban[c] = 1;
      const lines = new Uint8Array(R.ban.length);
      for (const w of ways) for (const part of w.parts) for (let i = 1; i < part.cells.length; i++) along(R, part.cells[i - 1], part.cells[i], c => c !== b && (R.ban[c] = lines[c] = 1));
      const spec = { id: 'to-' + pl.key, kind: 'side' }, cells = route(R, a, b, spec.kind, ROUTE.corridor) || route(R, a, b, spec.kind, ROUTE.wide);
      let way = cells && straightened(R, cells, spec.kind);
      // (a path that runs through the meeting and comes back to it, a hook over the road, ends where it first comes to it)
      for (let i = 1; way && i < way.length - 1; i++) {
        const [x0, z0] = [xOf(R, way[i - 1]), zOf(R, way[i - 1])], [x1, z1] = [xOf(R, way[i]), zOf(R, way[i])], n = Math.ceil(hypot(x1 - x0, z1 - z0) / 10);
        let hit = false;
        for (let j = 1; j <= n && !hit; j++) hit = cellAt(gridOf(GEN.coarse), x0 + ((x1 - x0) * j) / n, z0 + ((z1 - z0) * j) / n) === b;
        if (hit) way = way.slice(0, i).concat([b]);
      }
      R.ban.set(off);
      // (a long step of the path may leap the railway's band: such a way is not laid)
      const leaps = way && way.some((c, i) => {
        if (!i) return false;
        const [x0, z0] = [xOf(R, way[i - 1]), zOf(R, way[i - 1])], [x1, z1] = [xOf(R, c), zOf(R, c)], n = Math.ceil(hypot(x1 - x0, z1 - z0) / 10);
        for (let j = 1; j < n; j++) if (railBy[cellAt(gridOf(GEN.coarse), x0 + ((x1 - x0) * j) / n, z0 + ((z1 - z0) * j) / n)]) return true;
        return false;
      });
      // (nor one that steps over a way on its way to the meeting: a long step slips between two cells of a line aslant)
      const crosses = way && way.some((c, i) => {
        if (!i) return false;
        const [x0, z0] = [xOf(R, way[i - 1]), zOf(R, way[i - 1])], [x1, z1] = [xOf(R, c), zOf(R, c)], n = Math.ceil(hypot(x1 - x0, z1 - z0) / 10);
        for (let j = 0; j <= n; j++) if (lines[cellAt(gridOf(GEN.coarse), x0 + ((x1 - x0) * j) / n, z0 + ((z1 - z0) * j) / n)]) return true;
        return false;
      });
      if (!way || leaps || crosses) continue; // (no way within the grade, or over the railway: the next road; none: no issue)
      lay(spec, way).hamlet = true;
      break;
    }
  }
  // the first zone's stops and their lanes (stops.js), last of all: every way before them is as it was. (A lane crosses
  // no railway either: its band is still banned here.)
  const leaps = way => way.some((c, i) => {
    if (!i) return false;
    const [x0, z0] = [xOf(R, way[i - 1]), zOf(R, way[i - 1])], [x1, z1] = [xOf(R, c), zOf(R, c)], n = Math.ceil(hypot(x1 - x0, z1 - z0) / 10);
    for (let j = 1; j < n; j++) if (railBy[cellAt(gridOf(GEN.coarse), x0 + ((x1 - x0) * j) / n, z0 + ((z1 - z0) * j) / n)]) return true;
    return false;
  });
  layStops(W, R, { route, straightened, lay, nearest, xOf, zOf, leaps });
  layStops(W, R, { route, straightened, lay, nearest, xOf, zOf, leaps }, VILLA_STOPS); // (then the villas' spots and their lanes, by the same walk: shared/villas.js)
  R.ban.set(banned);
  finish(W, R);
  const far = new Float32Array(R.nc * R.nc).fill(Infinity);
  for (let c = 0; c < far.length; c++) if (before[c]) far[c] = 0;
  W.wayFar = spread(far, R.nc, R.cell);
}

/**
 * Rounds every part's corners, walks it in steps and gives it its heights: as near the ground as its grade lets it,
 * over water on a deck. Where two ways meet they have one height; a bridge is a straight line between the heights
 * the roads have at its two ends.
 */
function finish(W, R) {
  const { g, h } = W, meet = new Map(), pins = new Map(), ties = new Map(), lift = new Map();
  // meet: how many parts touch a cell (two or more: the ways meet there, and an end always counts as a meeting)
  for (const way of W.ways)
    for (const part of way.parts) {
      const ends = new Set([part.cells[0], part.cells[part.cells.length - 1]]);
      part.cells.forEach((c, i) => c === part.cells[i + 2] && ends.add(part.cells[i + 1])); // (where it goes to a point and back the same way: an end too)
      for (const c of new Set(part.cells)) meet.set(c, (meet.get(c) || 0) + (ends.has(c) ? 2 : 1));
    }
  // ties: a bridge is straight from end to end, so its two ends' heights may differ by its grade times its length at
  // most; a road that comes to one end is held to that when the other end has its height already
  for (const way of W.ways)
    if (way.straight)
      for (const part of way.parts) {
        const a = part.cells[0], b = part.cells[1], most = 0.98 * WAYS[way.kind].grade * hypot(xOf(R, a) - xOf(R, b), zOf(R, a) - zOf(R, b));
        (ties.get(a) || ties.set(a, []).get(a)).push([b, most]);
        (ties.get(b) || ties.set(b, []).get(b)).push([a, most]);
      }
  /** A line that is at least `low` everywhere and falls from it no steeper than the grade G (far: m along the way). */
  const over = (low, far, G) => {
    for (let i = 1; i < low.length; i++) low[i] = Math.max(low[i], low[i - 1] - G * (far[i] - far[i - 1]));
    for (let i = low.length - 2; i >= 0; i--) low[i] = Math.max(low[i], low[i + 1] - G * (far[i + 1] - far[i]));
  };
  // (the paths first, then the bridges: a straight way takes the heights of the roads that come to its ends)
  const order = [...W.ways.filter(w => !w.straight), ...W.ways.filter(w => w.straight)];

  // 1. every part's line (straight between its cells, its corners cut, but not at a cell where ways meet), the ground
  // under it, and how high it must run to clear the water it crosses (clear). lift: at a meeting, the most any of the
  // ways there needs: all of them are that high there, so that none is held under its own deck
  for (const way of order) {
    const kind = WAYS[way.kind];
    for (const part of way.parts) {
      const pts = [], pinAt = [];
      for (let i = 1, from = 0; i < part.cells.length; i++) {
        if (i < part.cells.length - 1 && meet.get(part.cells[i]) < 2) continue;
        const stretch = part.cells.slice(from, i + 1).map(c => [xOf(R, c), zOf(R, c)]), line = walked(way.straight ? stretch : rounded(stretch, ROUTE.round), ROUTE.step);
        if (!pts.length) (pts.push(line[0]), pinAt.push([0, part.cells[from]]));
        for (let j = 1; j < line.length; j++) pts.push(line[j]);
        pinAt.push([pts.length - 1, part.cells[i]]);
        from = i;
      }
      const m = pts.length, far = new Float64Array(m), ground = new Float64Array(m), deck = new Uint8Array(m), clear = new Float64Array(m).fill(-Infinity);
      for (let i = 0; i < m; i++) {
        const f = cellAt(g, pts[i][0], pts[i][1]), water = W.lake[f] > 0;
        if (i) far[i] = far[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        ground[i] = at(h, g, pts[i][0], pts[i][1]);
        if (water && !way.straight) clear[i] = W.level[f] + ROUTE.over;
        deck[i] = way.straight || water ? 1 : 0;
      }
      over(clear, far, kind.grade);
      for (const [i, c] of pinAt) if (clear[i] > (lift.get(c) ?? -Infinity)) lift.set(c, clear[i]);
      Object.assign(part, { pts, deck, len: far[m - 1], work: { pinAt, far, ground, clear } });
    }
  }

  // 2. the heights
  for (const way of order) {
    const G = WAYS[way.kind].grade;
    for (const part of way.parts) {
      const { pts, deck } = part, { pinAt, far, ground, clear } = part.work, m = pts.length, y = new Float64Array(m);
      delete part.work;
      if (way.straight) {
        const most = G * far[m - 1], mid = (ground[0] + ground[m - 1]) / 2;
        let a = pins.get(part.cells[0]), b = pins.get(part.cells[1]);
        if (a === undefined && b === undefined) (a = mid + clamp((ground[0] - ground[m - 1]) / 2, -most / 2, most / 2)), (b = 2 * mid - a); // (no road at either end: the ground's heights, brought within the grade)
        else if (a === undefined) a = clamp(ground[0], b - most, b + most);
        else if (b === undefined) b = clamp(ground[m - 1], a - most, a + most);
        for (let i = 0; i < m; i++) y[i] = a + ((b - a) * far[i]) / far[m - 1];
      } else {
        // between the lowest line over the ground and the highest under it that keep the grade (half a cut, half a
        // bank), and up to its decks. (The mean of two lines within the grade is within it; so is the higher of two.)
        const hi = Float64Array.from(ground), lo = Float64Array.from(ground);
        for (let i = 1; i < m; i++) hi[i] = Math.min(hi[i], hi[i - 1] + G * (far[i] - far[i - 1]));
        for (let i = m - 2; i >= 0; i--) hi[i] = Math.min(hi[i], hi[i + 1] + G * (far[i + 1] - far[i]));
        over(lo, far, G);
        for (const [i, c] of pinAt) clear[i] = Math.max(clear[i], lift.get(c) ?? -Infinity);
        over(clear, far, G);
        for (let i = 0; i < m; i++) y[i] = Math.max((hi[i] + lo[i]) / 2, clear[i]);
        for (const [i, c] of pinAt) { // through the height an older way has where they meet; within a bridge's reach of its other end's
          const held = pins.has(c) ? [[c, 0]] : (ties.get(c) || []).filter(tie => pins.has(tie[0]));
          for (const [other, loose] of held) {
            const p = pins.get(other);
            for (let j = 0; j < m; j++) y[j] = clamp(y[j], p - loose - G * Math.abs(far[j] - far[i]), p + loose + G * Math.abs(far[j] - far[i]));
          }
        }
        for (const [i, c] of pinAt) { // (two meetings too near each other for the grade: the later one loses)
          const step = pins.has(c) ? Math.abs(y[i] - pins.get(c)) : Math.max(0, ...(ties.get(c) || []).filter(tie => pins.has(tie[0])).map(tie => Math.abs(y[i] - pins.get(tie[0])) - tie[1]));
          if (step > 0.01) W.issues.push({ what: `${way.id}: a step of ${step.toFixed(1)} m where it meets an older way`, at: pts[i] });
        }
        const low = y.findIndex((v, i) => v < clear[i] - 0.01);
        if (low >= 0) W.issues.push({ what: `${way.id}: its deck is ${(clear[low] - y[low]).toFixed(1)} m too low over the water by a meeting of ways`, at: pts[low] });
      }
      for (const [i, c] of pinAt) if (!pins.has(c)) pins.set(c, y[i]);
      let grade = 0, cut = 0, bank = 0;
      for (let i = 0; i < m; i++) {
        if (i) grade = Math.max(grade, Math.abs(y[i] - y[i - 1]) / (far[i] - far[i - 1]));
        if (way.straight) continue;
        cut = Math.max(cut, ground[i] - y[i]);
        if (!deck[i]) {
          bank = Math.max(bank, y[i] - ground[i]);
          if (y[i] - ground[i] > BRIDGE.clear) deck[i] = 1; // (it runs on a deck here, as the game's roads do)
        }
      }
      Object.assign(part, { y: Array.from(y), grade, cut, bank });
      if (!(grade <= G + 1e-9)) W.issues.push({ what: `${way.id}: a grade of ${grade.toFixed(3)}`, at: pts[0] });
      if (cut > BRIDGE.cut) W.issues.push({ what: `${way.id}: a cut ${cut.toFixed(1)} m deep`, at: pts[0] });
      if (bank > ROUTE.deck) W.issues.push({ what: `${way.id}: a deck ${bank.toFixed(0)} m over the land`, at: pts[0] });
    }
  }
}

/**
 * The coarse cells one can come to along the ways from a cell. `not(cell)`: cells one may not step on.
 * @returns {Set<number>}
 */
export function reachOf(W, from, { not = c => false } = {}) {
  const next = new Map(), link = (a, b) => (next.get(a) || next.set(a, []).get(a)).push(b);
  for (const way of W.ways) {
    for (const part of way.parts)
      for (let i = 0; i + 1 < part.cells.length; i++) {
        link(part.cells[i], part.cells[i + 1]);
        link(part.cells[i + 1], part.cells[i]);
      }
  }
  const seen = new Set([from]), todo = [from];
  while (todo.length) for (const c of next.get(todo.pop()) || []) if (!seen.has(c) && !not(c)) (seen.add(c), todo.push(c));
  return seen;
}
