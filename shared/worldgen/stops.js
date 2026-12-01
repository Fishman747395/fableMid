// The stops (config/worldgen.js STOPS): places worth turning off the road for, set by rule along the roads of the first
// zone, and a lane to each: a way of kind 'lane' found over the land as every way is (roads.js route), from the stop
// to the road it was set by, meeting it from the side. Laid by roads.js buildRoads after the hamlets' roads and before
// the ways get their heights: the plan's ways are as they were. What stands at a stop is the island's to lay
// (shared/island-stops.js); a stop is only {key, kind, want, x, z, land, way: its lane's id, by: [x, z] of the road, rise}.
// Only + - * / and square roots: the page and its server set the same stops. No luck: a rule of the land alone.
import { STOPS, LAND, DOORS, BY_HOPE, GEN, PLACES } from '../config/worldgen.js';
import { hypot } from './det.js';
import { at, cellAt, spread, gridOf } from './grid.js';

const START = PLACES[0].at; // (where the game begins, Тихая Гавань: the player's way leads from it)
const EDGE = 0.3 * 255; // (the generator's forest map: half forest at this, as places.js)

/**
 * Sets the stops and lays their lanes. R: the ways' ground (roads.js groundOf); T: roads.js's own tools {route,
 * straightened, lay, nearest, xOf, zOf, leaps: a path that leaps the railway}.
 */
export function layStops(W, R, T, S = STOPS) {
  // (S: the rule the stops are set by: the stops' own, or the villas' after them, VILLA_STOPS: the same walk along
  // the same roads with its own numbers; its stops are more of W.stops, the ones before them as they were)
  const { g } = W, n = g.n, nc = R.nc, zone = new Set(S.lands.map(k => LAND[k])), stops = W.stops || (W.stops = []), coarse = gridOf(GEN.coarse);
  const keep = [...W.places, ...(W.hamlets || []), ...DOORS.map(d => ({ x: d.at[0], z: d.at[1] })), ...Object.values(BY_HOPE).map(q => ({ x: q[0], z: q[1] }))];
  const hAt = (x, z) => at(W.h, g, x, z), xy = c => [T.xOf(R, c), T.zOf(R, c)];
  // m to the nearest way, on the coarse grid: every cell a way passes (not only those it turns at), spread
  const far = new Float32Array(nc * nc);
  const ways = W.ways.filter(w => !w.straight);
  const trace = (cells, f) => {
    for (let i = 1; i < cells.length; i++) {
      const [x0, z0] = xy(cells[i - 1]), [x1, z1] = xy(cells[i]), m = Math.max(1, Math.ceil(hypot(x1 - x0, z1 - z0) / (R.cell / 2)));
      for (let k = 0; k <= m; k++) f(x0 + ((x1 - x0) * k) / m, z0 + ((z1 - z0) * k) / m);
    }
  };
  const measure = () => {
    far.fill(Infinity);
    for (const w of W.ways) for (const part of w.parts) trace(part.cells, (x, z) => (far[cellAt(coarse, x, z)] = 0));
    spread(far, nc, R.cell);
  };
  measure();
  const wayFar = (x, z) => at(far, coarse, x, z);
  // is a point (its top `up` m over its ground) seen from a point of the road, her eye over it? the land between hides it, and a wood
  const seen = (px, pz, x, z, up) => {
    const d = hypot(x - px, z - pz), m = Math.ceil(d / g.cell), y0 = hAt(px, pz) + S.eye, y1 = hAt(x, z) + up;
    let wood = 0;
    for (let k = 1; k < m; k++) {
      const t = k / m, qx = px + (x - px) * t, qz = pz + (z - pz) * t;
      if (hAt(qx, qz) > y0 + (y1 - y0) * t) return false;
      if (W.forest[cellAt(g, qx, qz)] > EDGE && ++wood > 2) return false;
    }
    return true;
  };
  const fit = (x, z) => {
    const c = cellAt(g, x, z), ix = c % n, iz = (c - ix) / n;
    if (ix < 3 || iz < 3 || ix > n - 4 || iz > n - 4 || !zone.has(W.land[c]) || W.lake[c] || W.shore[c] < S.coast) return null;
    for (const d of [0, 1, -1, n, -n, 2, -2, 2 * n, -2 * n]) if (W.slope[c + d] > S.slope || W.lake[c + d] || W.land[c + d] === LAND.sea) return null;
    if (wayFar(x, z) < S.way || R.ban[cellAt(coarse, x, z)]) return null;
    if (keep.some(q => hypot(q.x - x, q.z - z) < S.place) || stops.some(q => hypot(q.x - x, q.z - z) < (S.own && q.kind === S.kinds[0][0] ? S.own : S.apart))) return null;
    // (a rule that spreads its stops along the player's way: no two as far from the start within `band` m of each other)
    if (S.band && stops.some(q => q.kind === S.kinds[0][0] && Math.abs(hypot(q.x - START[0], q.z - START[1]) - hypot(x - START[0], z - START[1])) < S.band)) return null;
    // (a rule that wants level ground far round the stop: the land within `flat` m no more than `lift` m over or under it)
    if (S.flat) for (let a = -S.flat; a <= S.flat; a += g.cell) for (let b = -S.flat; b <= S.flat; b += g.cell) {
      if (a * a + b * b > S.flat * S.flat) continue;
      const k = cellAt(g, x + a, z + b);
      if (Math.abs(W.h[k] - W.h[c]) > S.lift || W.lake[k] || W.land[k] === LAND.sea) return null;
    }
    let ring = 0;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) ring += hAt(x + a * S.ring, z + b * S.ring);
    return { x, z, c, slope: W.slope[c], rise: W.h[c] - ring / 8, wood: W.forest[c] > EDGE };
  };
  // the lane of a stop: from it to the road by its point, meeting the road from the side; null: none within the grade
  const laneOf = (q, px, pz, b) => {
    const a = T.nearest(R, q.x, q.z, R.cell * 1.5, c => !R.ban[c] && far[c] > 0);
    if (a < 0 || R.ban[b] || a === b || forks.some(f => hypot(f[0] - xy(b)[0], f[1] - xy(b)[1]) < S.forks)) return null; // (no two meetings of ways side by side)
    const cells = T.route(R, a, b, 'lane', S.reach), way = cells && T.straightened(R, cells, 'lane');
    if (!way || T.leaps(way)) return null;
    // (it runs beside no way and crosses none: all of it but its last stretch keeps off them, and it is no detour)
    let len = 0, ok = true;
    for (let i = 1; i < way.length; i++) len += hypot(xy(way[i])[0] - xy(way[i - 1])[0], xy(way[i])[1] - xy(way[i - 1])[1]);
    trace(way, (x, z) => (hypot(x - xy(b)[0], z - xy(b)[1]) > 2.2 * R.cell && wayFar(x, z) < 1.2 * R.cell ? (ok = false) : 0));
    return ok && len < 2.4 * hypot(q.x - px, q.z - pz) + 3 * R.cell ? { way, a } : null;
  };
  const forks = W.ways.flatMap(w => w.parts.flatMap(part => [xy(part.cells[0]), xy(part.cells[part.cells.length - 1])])); // where a way ends: on another, mostly
  // does a way go all but straight on through its i-th cell (its ends: no)
  const straight = (cells, i) => {
    if (i <= 0 || i >= cells.length - 1) return false;
    const [ax, az] = xy(cells[i - 1]), [bx, bz] = xy(cells[i]), [cx, cz] = xy(cells[i + 1]), ux = bx - ax, uz = bz - az, vx = cx - bx, vz = cz - bz;
    return Math.abs(ux * vz - uz * vx) < 0.2 * hypot(ux, uz) * hypot(vx, vz) && ux * vx + uz * vz > 0;
  };
  let turn = 0, side = 1;
  for (const w of ways) {
    if (w.kind === 'rail') continue;
    for (const part of w.parts) {
      // the part's line, a point every half cell; of each point: the stretch of the part it lies on, and the cell there
      // that a lane may meet the road at: the stretch's own end if that is near, else the cell nearest its straight
      // line (the road is led through that cell: where two ways meet they share a cell and a height, roads.js finish)
      const line = [], segs = part.cells.slice(1).map((c, i) => [{ t: 0, c: part.cells[i] }, { t: 1, c }]);
      for (let s = 0; s < segs.length; s++) {
        const [x0, z0] = xy(part.cells[s]), [x1, z1] = xy(part.cells[s + 1]), len = hypot(x1 - x0, z1 - z0), m = Math.max(1, Math.ceil(len / (R.cell / 2)));
        for (let k = s ? 1 : 0; k <= m; k++) {
          const t = k / m, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
          // (by a stretch's end: that cell itself, if the road goes all but straight on there; where it turns, no lane: a bend's rounding moves the meeting)
          const end = t * len < 1.5 * R.cell ? s : (1 - t) * len < 1.5 * R.cell ? s + 1 : -1;
          let meet = end < 0 ? -1 : straight(part.cells, end) ? part.cells[end] : -2, best = Infinity;
          if (meet === -1)
            for (let dz = -1; dz <= 1; dz++)
              for (let dx = -1; dx <= 1; dx++) {
                const c = cellAt(coarse, x, z) + dx + dz * nc, [cx, cz] = xy(c), off = Math.abs((cx - x0) * (z1 - z0) - (cz - z0) * (x1 - x0)) / len + 0.02 * hypot(cx - x, cz - z);
                if (!R.ban[c] && off < best) (best = off), (meet = c);
              }
          line.push([x, z, s, meet, Math.abs(R.dh[part.cells[s + 1]] - R.dh[part.cells[s]]) / len]);
        }
      }
      let since = S.every - S.first;
      for (let i = 1; i < line.length - 1; i++) {
        since += hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
        const [px, pz] = line[i];
        if (S.most && stops.filter(q => q.kind === S.kinds[0][0]).length >= S.most) break;
        if (since < S.every || line[i][3] < 0 || !zone.has(W.land[cellAt(g, px, pz)]) || line[i][4] > S.meet) continue; // (no lane leaves a road where it climbs: two beds at two slopes do not blend)
        const l = hypot(line[i + 1][0] - line[i - 1][0], line[i + 1][1] - line[i - 1][1]) || 1, tx = (line[i + 1][0] - line[i - 1][0]) / l, tz = (line[i + 1][1] - line[i - 1][1]) / l;
        const found = [];
        for (const sg of [side, -side])
          for (let off = S.off[0]; off <= S.off[1]; off += 30)
            for (let al = -S.along; al <= S.along; al += 40) {
              const q = fit(px + tx * al - tz * sg * off, pz + tz * al + tx * sg * off);
              if (q) found.push({ ...q, off, first: sg === side, vis: seen(px, pz, q.x, q.z, 6) });
            }
        // the next kind whose want finds ground here; its best few grounds are tried for a lane
        let done = false;
        for (let k = 0; k < S.kinds.length && !done; k++) {
          const [kind, want] = S.kinds[(turn + k) % S.kinds.length];
          if (k && want === 'hid') continue;
          const pool = want === 'top' ? found.filter(q => q.vis && !q.wood && q.rise >= S.rise) : want === 'hid' ? found.filter(q => !q.vis) : found.filter(q => !q.wood);
          const cost = q => (want === 'top' ? -q.rise * 12 : want === 'hid' ? Math.abs(q.rise) * 4 : q.slope * 900) + q.off + (q.first ? 0 : 60);
          pool.sort((p, q) => cost(p) - cost(q) || p.c - q.c);
          for (const q of pool.slice(0, 5)) {
            const lane = laneOf(q, px, pz, line[i][3]);
            if (!lane) continue;
            const [x, z] = xy(lane.a), id = 'lane-' + stops.length;
            T.lay({ id, kind: 'lane' }, lane.way).stop = 'stop' + stops.length;
            stops.push({ key: 'stop' + stops.length, kind, want, x, z, land: W.land[cellAt(g, x, z)], way: id, by: [px, pz], rise: Math.round(q.rise) });
            // (the road goes through the cell its lane meets it at)
            const seg = segs[line[i][2]], b = line[i][3], [x0, z0] = xy(seg[0].c), [x1, z1] = xy(seg[seg.length - 1].c), [bx, bz] = xy(b);
            if (!seg.some(e => e.c === b)) (seg.push({ t: ((bx - x0) * (x1 - x0) + (bz - z0) * (z1 - z0)) / ((x1 - x0) * (x1 - x0) + (z1 - z0) * (z1 - z0)), c: b }), seg.sort((p, q) => p.t - q.t));
            forks.push([bx, bz]);
            measure();
            (turn = (turn + k + 1) % S.kinds.length), (side = -side), (since = 0), (done = true);
            break;
          }
        }
        if (!done) since = S.every - 3 * R.cell; // (no ground by this point: the next is tried a little further on)
      }
      // the part's cells with those its lanes meet it at, in their order along it
      const cells = [part.cells[0]];
      for (const seg of segs) for (const e of seg.slice(1)) if (e.c !== cells[cells.length - 1]) cells.push(e.c);
      for (let i = 1; i < cells.length; i++) (R.used[cells[i]] ||= R.used[part.cells[0]]), R.edges.add(cells[i - 1] < cells[i] ? cells[i - 1] * nc * nc + cells[i] : cells[i] * nc * nc + cells[i - 1]);
      part.cells = cells;
    }
  }
}
