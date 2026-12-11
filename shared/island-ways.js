// The island's ways made lines a car can drive (island-roads.js lays them into the land): the generator's ways
// (worldgen/roads.js: a point every 10 m, a height at each, 0 ground / 1 bridge) become
//   * bends of a road's radius: a sharp corner is rounded, and where the way climbs through it (a hairpin of the
//     pass) the corner grows a loop, as long as the climb needs, so that the grade is the kind's still;
//   * heights evened out along the way (a hump's top is round, not a ridge);
//   * ends that meet the ways they met (a corner rounded at a meeting moves the meeting);
//   * the railway's embankment, down at the height of a road it crosses.
// Only + - * / and square roots (worldgen/det.js): the page and its server build the same roads. No clock, no luck.
import { WAYS } from './config/worldgen.js';
import { ISLE } from './config/island.js';
import { sin, cos, atan2, hypot, PI } from './worldgen/det.js';

const R = ISLE.roads;
const cross = (ax, az, bx, bz) => ax * bz - az * bx;
const GAP = 3; // m from a bend's end to the old line's next point (no stretch of a hand's length)

/** A line under work: its points, its heights, what it lies on at each (0 ground, 1 a deck). */
const lineOf = part => ({ x: part.pts.map(p => p[0]), z: part.pts.map(p => p[1]), y: part.y.slice(), on: Array.from(part.deck) });

// how far along a line each point is, m
function farOf(L) {
  const s = [0];
  for (let i = 1; i < L.x.length; i++) s.push(s[i - 1] + hypot(L.x[i] - L.x[i - 1], L.z[i] - L.z[i - 1]));
  return s;
}

/**
 * The sharp corners of a line: [{i, j: its first and last sharp point, ax, az: its apex (where its two legs' lines
 * meet), ux, uz: the way into it, vx, vz: the way out of it, turn: rad, + to the side of the positive cross}].
 */
function cornersOf(L, s) {
  const n = L.x.length, turn = new Float64Array(n), sharp = (i, share) => Math.abs(turn[i]) * 2 * R.radius > share * (s[i + 1] - s[i - 1]);
  for (let i = 1; i < n - 1; i++) {
    const ax = L.x[i] - L.x[i - 1], az = L.z[i] - L.z[i - 1], bx = L.x[i + 1] - L.x[i], bz = L.z[i + 1] - L.z[i];
    turn[i] = atan2(cross(ax, az, bx, bz), ax * bx + az * bz);
  }
  const out = [];
  for (let seed = 1, done = 0; seed < n - 1; seed++) {
    if (!sharp(seed, 1)) continue;
    // (the points by it that turn the same way are of the same corner: a corner cut twice is a few points)
    let i = seed, j = seed;
    for (let k = seed - 1; k > done && s[i] - s[k] < R.join; k--) if (turn[k] * turn[seed] > 0 && sharp(k, 0.35)) i = k;
    for (let k = seed + 1; k < n - 1 && s[k] - s[j] < R.join; k++) if (turn[k] * turn[seed] > 0 && sharp(k, 0.35)) j = k;
    const l0 = s[i] - s[i - 1], l1 = s[j + 1] - s[j], ux = (L.x[i] - L.x[i - 1]) / l0, uz = (L.z[i] - L.z[i - 1]) / l0, vx = (L.x[j + 1] - L.x[j]) / l1, vz = (L.z[j + 1] - L.z[j]) / l1;
    const c = cross(ux, uz, vx, vz), all = atan2(c, ux * vx + uz * vz);
    let ax = L.x[i], az = L.z[i];
    if (j > i) {
      // (two legs all but side by side have no apex to speak of: the middle of the corner's points)
      const t = Math.abs(c) > 0.15 ? cross(L.x[j] - L.x[i], L.z[j] - L.z[i], vx, vz) / c : NaN;
      if (t > 0 && t < 4 * R.join) (ax += ux * t), (az += uz * t);
      else (ax = (L.x[i] + L.x[j]) / 2), (az = (L.z[i] + L.z[j]) / 2);
    }
    out.push({ i, j, ax, az, ux, uz, vx, vz, turn: all });
    seed = done = j;
  }
  return out;
}

// the points of an arc round (cx, cz) from the point (cx + rx, cz + rz), turned by `sweep` rad (its sign: its side): every R.arc m, the last one too, not the first
function arc(out, cx, cz, rx, rz, sweep, rad) {
  const n = Math.max(1, Math.ceil((Math.abs(sweep) * rad) / R.arc));
  for (let k = 1; k <= n; k++) {
    const a = (sweep * k) / n, c = cos(a), q = sin(a);
    out.push([cx + rx * c - rz * q, cz + rx * q + rz * c]);
  }
}

/**
 * A corner as a bend of radius `rad`, whose middle arc's centre lies `m` m inside the corner's legs (m = rad: the
 * plain arc between the two legs; less: the legs first swing out, then the arc goes round further: a loop):
 * {pts: its points from where it leaves the first leg to where it joins the second, d: m from the apex to both, len}.
 */
function bend(c, rad, m) {
  const side = c.turn > 0 ? 1 : -1, th = Math.abs(c.turn), a = Math.sqrt(4 * rad * rad - (rad + m) * (rad + m)), swing = atan2(a, rad + m);
  const half = sin(th / 2), d = (m * half) / cos(th / 2) + a, bl = 2 * half; // (|v - u| = 2 sin(turn / 2))
  const cx = c.ax + ((c.vx - c.ux) / bl) * (m / cos(th / 2)), cz = c.az + ((c.vz - c.uz) / bl) * (m / cos(th / 2));
  const t1x = c.ax - c.ux * d, t1z = c.az - c.uz * d, t2x = c.ax + c.vx * d, t2z = c.az + c.vz * d;
  // (the outer side of a leg: away from the turn; a way's left is (-uz, ux) by the cross's sign)
  const o1x = side * c.uz, o1z = -side * c.ux, o2x = side * c.vz, o2z = -side * c.vx, pts = [[t1x, t1z]];
  if (swing > 1e-6) arc(pts, t1x + o1x * rad, t1z + o1z * rad, -o1x * rad, -o1z * rad, -side * swing, rad);
  const from = pts[pts.length - 1];
  arc(pts, cx, cz, from[0] - cx, from[1] - cz, side * (th + 2 * swing), rad);
  if (swing > 1e-6) {
    const k = pts[pts.length - 1], kx = t2x + o2x * rad, kz = t2z + o2z * rad;
    arc(pts, kx, kz, k[0] - kx, k[1] - kz, -side * swing, rad);
  }
  pts[pts.length - 1] = [t2x, t2z];
  return { pts, d, len: rad * (th + 4 * swing) };
}

/**
 * A line with its sharp corners made bends (bend): the same line elsewhere. grade: its kind's; apart: m: a hairpin's
 * two legs are this far apart where its bend leaves them. notes gets what could not be done.
 */
function rounded(L, grade, apart, id, notes) {
  const s = farOf(L), corners = cornersOf(L, s), n = L.x.length;
  if (!corners.length) return L;
  const yAt = at => {
    let i = 1;
    while (i < n - 1 && s[i] < at) i++;
    return L.y[i - 1] + (L.y[i] - L.y[i - 1]) * Math.max(0, Math.min(1, (at - s[i - 1]) / (s[i] - s[i - 1] || 1)));
  };
  // how far a leg is straight: back from the corner's first point (dir -1), on from its last (dir 1), no further than `most`
  const room = (c, dir, most) => {
    const px = dir < 0 ? c.ux : c.vx, pz = dir < 0 ? c.uz : c.vz;
    let far = 0;
    for (let k = dir < 0 ? c.i - 1 : c.j + 1; k >= 0 && k < n; k += dir) {
      const dx = L.x[k] - c.ax, dz = L.z[k] - c.az, along = (dx * px + dz * pz) * dir;
      if (Math.abs(cross(dx, dz, px, pz)) > R.straight || along > most) break;
      far = along;
    }
    return far;
  };
  const out = { x: [], z: [], y: [], on: [] }, put = (x, z, y, on) => (out.x.push(x), out.z.push(z), out.y.push(y), out.on.push(on));
  // A point of the old line by a bend: a leg is only nearly straight, so over R.ease m from where the bend leaves
  // it the old line is led onto the leg's own line (no step aside where they join). lead: the bend ahead; trail: the one behind
  let trail = null;
  const old = (k, lead) => {
    let x = L.x[k], z = L.z[k];
    for (const e of [trail, lead]) {
      if (!e || s[k] < e.from || s[k] > e.to) continue;
      const a = (x - e.ax) * e.dx + (z - e.az) * e.dz;
      if (a >= e.d + R.ease) continue;
      const t = Math.max(0, (a - e.d) / R.ease), fx = e.ax + e.dx * a, fz = e.az + e.dz * a;
      (x = fx + (x - fx) * t), (z = fz + (z - fz) * t);
    }
    put(x, z, L.y[k], L.on[k]);
  };
  let next = 0, used = 0; // next: the first point of the old line not yet taken; used: m of the leg behind the corner the bend before it took
  corners.forEach((c, q) => {
    const before = q ? s[c.i] - s[corners[q - 1].j] - used : s[c.i], after = q < corners.length - 1 ? (s[corners[q + 1].i] - s[c.j]) / 2 : s[n - 1] - s[c.j];
    const e1 = hypot(L.x[c.i] - c.ax, L.z[c.i] - c.az), e2 = hypot(L.x[c.j] - c.ax, L.z[c.j] - c.az), th = Math.abs(c.turn);
    const r1 = room(c, -1, before + e1 - 1), r2 = room(c, 1, after + e2 - 1);
    let best = null;
    // (a hairpin whose legs are too short to part by a bed's width: its bend as it can be, the two beds run into each other there)
    for (const wide of th < 2.9 ? [apart, 0] : [])
      for (const size of best ? [] : R.sizes)
        for (let rad = R.radius * size, m = rad; m >= -0.5 * rad - 1e-9 && !best; m -= rad / 8) {
          const b = bend(c, rad, m);
          if (b.d > r1 || b.d > r2 || b.d < Math.max(e1, e2) + 0.5) continue;
          // (a hairpin's two legs run side by side at two heights: where the bend leaves them they are a bed's width apart)
          if (th > R.hairpin && 2 * b.d * cos(th / 2) < wide) continue;
          const y0 = yAt(s[c.i] - (b.d - e1)), y1 = yAt(s[c.j] + (b.d - e2));
          if (b.len * grade * R.keep >= Math.abs(y1 - y0)) best = { ...b, y0, y1 };
        }
    if (!best) {
      notes.push({ what: `${id}: a corner of ${Math.round((th * 180) / PI)} degrees stays sharp (its legs are too short for a bend)`, at: [c.ax, c.az] });
      used = 0;
      return;
    }
    // the old line up to where the bend leaves it, the bend, and on from where it joins
    let last = c.i - 1; // the last point of the old line before the bend
    while (last >= next && (c.ax - L.x[last]) * c.ux + (c.az - L.z[last]) * c.uz < best.d + GAP) last--;
    const lead = { ax: c.ax, az: c.az, dx: -c.ux, dz: -c.uz, d: best.d, from: s[c.i] - best.d - 2 * R.ease, to: s[c.i] };
    for (; next <= last; next++) old(next, lead);
    let run = 0;
    best.pts.forEach((p, k) => {
      if (k) run += hypot(p[0] - best.pts[k - 1][0], p[1] - best.pts[k - 1][1]);
      put(p[0], p[1], best.y0 + ((best.y1 - best.y0) * run) / best.len, L.on[run < best.len / 2 ? c.i : c.j] === 1 ? 1 : 0);
    });
    next = c.j + 1;
    while (next < n && (L.x[next] - c.ax) * c.vx + (L.z[next] - c.az) * c.vz < best.d + GAP) next++;
    used = best.d - e2;
    trail = { ax: c.ax, az: c.az, dx: c.vx, dz: c.vz, d: best.d, from: s[c.j], to: s[c.j] + best.d + 2 * R.ease };
  });
  for (; next < n; next++) old(next, null);
  return out;
}

// a line's heights evened out along it: each point goes half the way to the straight line between its neighbours (its two ends stay)
function evened(L, grade = Infinity) {
  const s = farOf(L), n = L.x.length;
  for (let pass = 0; pass < R.smooth; pass++) {
    const y = L.y.slice();
    for (let i = 1; i < n - 1; i++) L.y[i] = (y[i] + y[i - 1] + ((y[i + 1] - y[i - 1]) * (s[i] - s[i - 1])) / (s[i + 1] - s[i - 1])) / 2;
  }
  // (an end on a top stays as its neighbours sink: it comes down with them, to within the kind's grade of the next point)
  for (const [e, k] of n > 2 ? [[0, 1], [n - 1, n - 2]] : []) {
    const most = grade * Math.abs(s[e] - s[k]);
    L.y[e] = Math.max(L.y[k] - most, Math.min(L.y[k] + most, L.y[e]));
  }
}

// the point of a line nearest a place: {d, i: its stretch, t: how far along it, x, z, y}
function nearestOn(L, x, z) {
  let best = { d: Infinity, i: 0, t: 0, x: 0, z: 0, y: 0 };
  for (let i = 0; i + 1 < L.x.length; i++) {
    const sx = L.x[i + 1] - L.x[i], sz = L.z[i + 1] - L.z[i], ll = sx * sx + sz * sz || 1, t = Math.max(0, Math.min(1, ((x - L.x[i]) * sx + (z - L.z[i]) * sz) / ll));
    const px = L.x[i] + sx * t, pz = L.z[i] + sz * t, d = hypot(x - px, z - pz);
    if (d < best.d) best = { d, i, t, x: px, z: pz, y: L.y[i] + (L.y[i + 1] - L.y[i]) * t };
  }
  return best;
}
// a line's box, m (to pass by the lines that are nowhere near)
function boxOf(L) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < L.x.length; i++) (x0 = Math.min(x0, L.x[i])), (x1 = Math.max(x1, L.x[i])), (z0 = Math.min(z0, L.z[i])), (z1 = Math.max(z1, L.z[i]));
  return [x0, x1, z0, z1];
}
const by = (b, x, z, pad) => x > b[0] - pad && x < b[1] + pad && z > b[2] - pad && z < b[3] + pad;

/**
 * An end of a line that came up to another line, and whose meeting has moved (the other's corner there was rounded),
 * or which runs on beside the other and crosses it: led onto it. Where its own last stretches cross the other line it
 * ends at the crossing; else it goes straight on to it; else onto it a little ahead (a fork). Its height there is the
 * other's.
 */
function attach(lines, boxes, li, atEnd, notes) {
  const L = lines[li], n = L.x.length, e = atEnd ? n - 1 : 0, ex = L.x[e], ez = L.z[e];
  let near = nearestOn(L, Infinity, 0), of = L; // (the line nearest its end: none yet)
  lines.forEach((o, k) => {
    if (k === li || !by(boxes[k], ex, ez, R.snap)) return;
    const p = nearestOn(o, ex, ez);
    if (p.d < near.d) (near = p), (of = o);
  });
  if (of === L || !(near.d <= R.snap)) return;
  const step = atEnd ? -1 : 1, s = farOf(L), still = near.d < 0.05; // still: the meeting has not moved
  let to = null, cut = e; // to: where on the other line it ends; cut: its last own point kept
  // 1. its own last stretches cross the other line (near its end; or further off, having run beside it all the way
  // from its end: two ways side by side that cross are one way up to the crossing)
  for (let k = e; k !== e + step * (n - 1) && Math.abs(s[k] - s[e]) < R.twin[1] && !to; k += step) {
    const ax = L.x[k + step], az = L.z[k + step], bx = L.x[k], bz = L.z[k];
    if (Math.abs(s[k] - s[e]) >= R.snap && nearestOn(of, bx, bz).d > R.twin[0]) break;
    if (still && k === e) continue; // (its own end's stretch touches the line it ends on)
    for (let i = 0; i + 1 < of.x.length && !to; i++) {
      const rx = bx - ax, rz = bz - az, sx = of.x[i + 1] - of.x[i], sz = of.z[i + 1] - of.z[i], den = cross(rx, rz, sx, sz);
      if (Math.abs(den) < 1e-9) continue;
      const t = cross(of.x[i] - ax, of.z[i] - az, sx, sz) / den, u = cross(of.x[i] - ax, of.z[i] - az, rx, rz) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) (to = { x: ax + rx * t, z: az + rz * t, y: of.y[i] + (of.y[i + 1] - of.y[i]) * u }), (cut = k + step);
    }
  }
  if (!to && still) return void level(L, of, atEnd);
  const l = hypot(ex - L.x[e + step], ez - L.z[e + step]) || 1, dx = (ex - L.x[e + step]) / l, dz = (ez - L.z[e + step]) / l; // (its own way at its end)
  // 2. straight on from its end
  if (!to) {
    let bestT = R.snap;
    for (let i = 0; i + 1 < of.x.length; i++) {
      const sx = of.x[i + 1] - of.x[i], sz = of.z[i + 1] - of.z[i], den = cross(dx, dz, sx, sz);
      if (Math.abs(den) < 1e-9) continue;
      const t = cross(of.x[i] - ex, of.z[i] - ez, sx, sz) / den, u = cross(of.x[i] - ex, of.z[i] - ez, dx, dz) / den;
      if (t > 0 && t < bestT && u >= 0 && u <= 1) (bestT = t), (to = { x: ex + dx * t, z: ez + dz * t, y: of.y[i] + (of.y[i + 1] - of.y[i]) * u });
    }
  }
  // 3. it runs along the other line (two ways that part at a fork): onto it a little ahead
  if (!to) {
    to = nearestOn(of, ex + dx * R.fork, ez + dz * R.fork);
    if (!(to.d < R.snap)) (to = near), notes.push({ what: `${L.id}: its end is led to the nearest point of ${of.id} (a kink)`, at: [ex, ez] });
  }
  // the new end (a point too near the last one kept takes its place), and its height spread back
  const keep = atEnd ? cut + 1 : n - cut, drop = hypot(to.x - L.x[cut], to.z - L.z[cut]) < 1 ? 1 : 0;
  const take = a => (atEnd ? a.slice(0, keep - drop) : a.slice(n - keep + drop));
  const add = (a, v) => (atEnd ? a.push(v) : a.unshift(v));
  (L.x = take(L.x)), (L.z = take(L.z)), (L.y = take(L.y)), (L.on = take(L.on));
  add(L.x, to.x), add(L.z, to.z), add(L.y, to.y), add(L.on, 0);
  level(L, of, atEnd);
}
/**
 * Where a line's end lies on another line's bed (they meet there) its heights are the other's: one ground for both.
 * From there on its own heights are held within its kind's grade of the one before, until they are its own again.
 */
function level(L, of, atEnd) {
  const m = L.x.length, step = atEnd ? -1 : 1, s = farOf(L), G = WAYS[L.kind].grade, on = R.w[of.kind] / 2 + R.shoulder;
  let k = atEnd ? m - 1 : 0;
  for (; k >= 0 && k < m; k += step) {
    const p = nearestOn(of, L.x[k], L.z[k]);
    if (p.d > on) break;
    L.y[k] = p.y;
  }
  for (; k >= 0 && k < m && k - step >= 0 && k - step < m; k += step) { // (to its far end, whichever way it is walked: a lane that climbs at its grade all its way)
    const most = G * Math.abs(s[k] - s[k - step]), y = Math.max(L.y[k - step] - most, Math.min(L.y[k - step] + most, L.y[k]));
    if (y === L.y[k]) break;
    L.y[k] = y;
  }
}

/**
 * A way that goes to a place off its line and back the same way is its line and a spur: [the line without the
 * spur, the spur (from the line out to its end)...].
 */
function unspurred(L) {
  const out = [], n = L.x.length, same = (a, b) => hypot(L.x[a] - L.x[b], L.z[a] - L.z[b]) < 3;
  const cut = (a, b) => ({ x: L.x.slice(a, b + 1), z: L.z.slice(a, b + 1), y: L.y.slice(a, b + 1), on: L.on.slice(a, b + 1) });
  let main = null, from = 0;
  const add = piece => {
    if (!main) return void (main = piece);
    for (const k of ['x', 'z', 'y', 'on']) main[k] = main[k].concat(piece[k].slice(1));
  };
  for (let k = 1; k < n - 1; k++) {
    if (!same(k - 1, k + 1)) continue;
    let m = 1;
    while (k - m - 1 >= from && k + m + 1 < n && same(k - m - 1, k + m + 1)) m++;
    add(cut(from, k - m));
    if (m >= 2) out.push(cut(k - m, k));
    from = k + m;
    k = from;
  }
  if (!main && !from) return [L];
  add(cut(from, n - 1));
  return [main, ...out];
}

/**
 * A walled town (`walls`: [{x, z, r, way, ring: {id, name, kind}}]): no way but its own way in (`way`, through its gate)
 * comes nearer its middle than `r`. A way that began in the town (the west and the east way left Город Надежды from
 * its middle) is cut where it crosses that round: it begins there now. A ring road (`ring`) leads to it: from where
 * the town's own way crosses the round (the meeting before the gate) along the round, past each cut way, to the
 * furthest (a ring road each way round, if ways were cut on both sides). Any other way with an end inside (a lane that
 * met a cut stretch) ends on the round, where the ring road passes. The cut lines are changed in place (lineOf's) and
 * say what was taken of them (`cut`: island-roads.js keeps their marks along them); the ring roads are returned.
 */
function walled(pieces, walls, groundAt, notes) {
  const rings = [];
  for (const T of walls) {
    const far = L => L.x.map((x, i) => hypot(x - T.x, L.z[i] - T.z)), own = pieces.find(q => q.way.id === T.way && far(q.L).some(d => d < T.r));
    if (!own) continue;
    // where a line crosses the round between its points i and i + 1
    const cross = (L, i) => {
      const d = far(L), k = (T.r - d[i]) / (d[i + 1] - d[i]);
      return { x: L.x[i] + (L.x[i + 1] - L.x[i]) * k, z: L.z[i] + (L.z[i + 1] - L.z[i]) * k, y: L.y[i] + (L.y[i + 1] - L.y[i]) * k };
    };
    const od = far(own.L), J = cross(own.L, od.findIndex((d, i) => i + 1 < od.length && d >= T.r !== od[i + 1] >= T.r)), aj = atan2(J.z - T.z, J.x - T.x);
    const cut = [];
    for (const q of pieces) {
      if (q === own || q.way.kind === 'rail') continue;
      const L = q.L, d = far(L), n = d.length;
      if (!d.some(v => v < T.r)) continue;
      const ins = [d[0] < T.r, d[n - 1] < T.r];
      if (ins[0] === ins[1]) {
        notes.push({ what: `${q.way.id}: it runs through the wall of a town (${ins[0] ? 'both its ends inside' : 'through and out'})`, at: [L.x[0], L.z[0]] });
        continue;
      }
      // (kept: from where it last leaves the round to its outer end; worked on as a line that begins in the town)
      if (ins[1]) for (const k of ['x', 'z', 'y', 'on']) L[k].reverse();
      const e = far(L), s0 = farOf(L);
      let i = e.length - 2;
      while (i > 0 && !(e[i] < T.r)) i--;
      const C = cross(L, i), gone = s0[i] + hypot(C.x - L.x[i], C.z - L.z[i]);
      // (what is taken of it: `gone` m of its line, from its end in the town (`end`: its last points) to the round)
      q.cut = { end: ins[1], gone };
      for (const k of ['x', 'z']) L[k].splice(0, i + 1, C[k]);
      L.y.splice(0, i + 1, groundAt(C.x, C.z)); // (on the round: the ground's own height, as the ring road's)
      L.on.splice(0, i + 1, 0);
      let turn = atan2(C.z - T.z, C.x - T.x) - aj;
      turn -= 2 * PI * Math.round(turn / (2 * PI));
      if (Math.min(...e) < T.r / 4) cut.push({ turn, q, L, back: ins[1] }); // (it began in the town's middle: the ring road leads to it)
      else if (ins[1]) for (const k of ['x', 'z', 'y', 'on']) L[k].reverse();
    }
    // the ring road: from the meeting before the gate round to the furthest cut way, each way round there is one. It
    // leaves the round `R.ease` m before that way and bends into it (the two are one road there: the cut way begins
    // where the bend ends, `R.ease` m along it); a cut way it passes on its way begins on it, a meeting
    for (const side of [1, -1]) {
      const mine = cut.filter(c => (c.turn >= 0 ? 1 : -1) === side).sort((p, q) => Math.abs(q.turn) - Math.abs(p.turn)), last = mine[0];
      if (!last) continue;
      const W0 = last.L, sw = farOf(W0);
      let b = 1;
      while (b < sw.length - 1 && sw[b] < R.ease) b++;
      const sweep = last.turn - (side * Math.min(R.ease, (Math.abs(last.turn) * T.r) / 2)) / T.r, n = Math.max(1, Math.round((Math.abs(sweep) * T.r) / 10)), L = { x: [], z: [], y: [], on: [] };
      for (let k = 0; k <= n; k++) {
        const a = aj + (sweep * k) / n, x = T.x + cos(a) * T.r, z = T.z + sin(a) * T.r;
        L.x.push(x), L.z.push(z), L.y.push(k ? groundAt(x, z) : J.y), L.on.push(0);
      }
      // (the bend: from where it leaves the round, by the corner the round and the way make, to the way's point b)
      const ax = L.x[n], az = L.z[n], cx = W0.x[0], cz = W0.z[0], bx = W0.x[b], bz = W0.z[b], m = Math.max(2, Math.round((hypot(cx - ax, cz - az) + hypot(bx - cx, bz - cz)) / 8));
      for (let k = 1; k <= m; k++) {
        const t = k / m, x = (1 - t) * (1 - t) * ax + 2 * t * (1 - t) * cx + t * t * bx, z = (1 - t) * (1 - t) * az + 2 * t * (1 - t) * cz + t * t * bz;
        L.x.push(x), L.z.push(z), L.y.push(k < m ? groundAt(x, z) : W0.y[b]), L.on.push(0);
      }
      last.q.cut.gone += sw[b];
      for (const k of ['x', 'z', 'y', 'on']) W0[k].splice(0, b);
      rings.push({ way: { id: T.ring.id + (rings.length ? '-' + rings.length : ''), kind: T.ring.kind, name: T.ring.name }, L });
    }
    for (const c of cut) if (c.back) for (const k of ['x', 'z', 'y', 'on']) c.L[k].reverse();
  }
  return rings;
}

/**
 * The island's ways as the lines of its roads.
 * @param G  the generated world (worldgen/index.js generate)
 * @param {(x: number, z: number) => number} groundAt  the land's height with no road in it
 * @param {{x:number, z:number, r:number, way:string, ring:{id:string, name:string, kind:string}}[]} [walls]  the walled towns: no way but its own comes nearer than r (walled)
 * @returns {{lines: {id: string, name: string, kind: string, x: number[], z: number[], y: number[], on: number[], cut?: {end: boolean, gone: number}}[], notes: {what: string, at: number[]}[]}}
 *   lines: a road each (on: 0 ground, 1 a deck at each point; cut: a way cut at a walled town's round, walled);
 *   notes: what could not be done as it should (a corner left sharp, a way left out)
 */
export function linesOf(G, groundAt, walls = []) {
  const lines = [], notes = [], raw = [];
  const pieces = G.ways.flatMap(way => way.parts.map(part => ({ way, part, L: lineOf(part) })));
  const rings = walls.length ? walled(pieces, walls, groundAt, notes) : [];
  const lineBy = new Map(pieces.map(q => [q.part, q.L]));
  for (const way of G.ways) {
    way.parts.forEach((part, k) => {
      const id = way.parts.length > 1 ? `${way.id}:${k}` : way.id;
      (way.straight ? [lineBy.get(part)] : unspurred(lineBy.get(part))).forEach((piece, q) => {
        const L = way.straight ? piece : rounded(piece, WAYS[way.kind].grade, R.w[way.kind] + 2 * R.shoulder + R.apart, way.id, notes);
        if (!way.straight) evened(L, WAYS[way.kind].grade);
        const cut = !q && (pieces.find(o => o.part === part) || {}).cut;
        lines.push({ id: q ? `${id}:spur${q}` : id, name: way.name, kind: way.kind, ...L, ...(cut ? { cut } : {}) });
        raw.push(piece);
      });
    });
  }
  // (a walled town's ring roads, after every way of the plan: each of those keeps its place in the list)
  for (const { way, L } of rings) {
    evened(L, WAYS[way.kind].grade);
    lines.push({ id: way.id, name: way.name, kind: way.kind, ...L });
    raw.push(L);
  }
  // (which ends came up to another way, as the generator laid them)
  const rawBoxes = raw.map(boxOf), met = raw.map((L, li) => [0, L.x.length - 1].map(e => raw.some((o, k) => k !== li && by(rawBoxes[k], L.x[e], L.z[e], 1) && nearestOn(o, L.x[e], L.z[e]).d < 0.5)));
  // (a short way that runs beside one other way all along, weaving over it, is that way: not a road of its own)
  for (let li = lines.length - 1; li >= 0; li--) {
    const L = raw[li], twin = !met[li][0] || !met[li][1] ? -1 : raw.findIndex((o, k) => k !== li && L.x.every((x, i) => by(rawBoxes[k], x, L.z[i], R.twin[0]) && nearestOn(o, x, L.z[i]).d < R.twin[0]));
    if (twin < 0) continue;
    notes.push({ what: `${lines[li].id}: left out (it runs beside ${lines[twin].id} all its way)`, at: [L.x[0], L.z[0]] });
    lines.splice(li, 1), raw.splice(li, 1), rawBoxes.splice(li, 1), met.splice(li, 1);
  }
  // ---- the ends that met another way meet it still
  const boxes = lines.map(boxOf);
  for (let li = 0; li < lines.length; li++)
    for (const atEnd of [false, true]) {
      if (!met[li][atEnd ? 1 : 0]) continue;
      attach(lines, boxes, li, atEnd, notes);
      boxes[li] = boxOf(lines[li]);
    }
  // ---- the railway's embankment: up, but down at the road's own height where it crosses or meets a road (a level
  // crossing: the two ways' lines were laid each by its own grade over the hills, and may cross a metre apart, or
  // aslant, one climbing as the other runs level). Where the railway is within `lo` m of a road it lies at the road's
  // height; from there it rises to its embankment over `span` m along it, or over more where it has further to go:
  // no steeper than the embankment's own rise
  const roads = lines.filter(L => L.kind !== 'rail'), rb = roads.map(boxOf);
  for (const L of lines) {
    if (L.kind !== 'rail') continue;
    const [lo, span] = R.level, n = L.x.length, s = [0], own = L.y.slice(), at = new Array(n).fill(null), meets = [];
    for (let i = 1; i < n; i++) s.push(s[i - 1] + hypot(L.x[i] - L.x[i - 1], L.z[i] - L.z[i - 1]));
    roads.forEach((o, k) => {
      let from = -1;
      for (let i = 0; i <= n; i++) {
        const q = i < n && by(rb[k], L.x[i], L.z[i], lo) ? nearestOn(o, L.x[i], L.z[i]) : null;
        if (q && q.d < lo) {
          if (from < 0) from = i;
          if (!at[i] || q.d < at[i].d) at[i] = q;
        } else if (from >= 0) (meets.push([from, i - 1]), (from = -1));
      }
    });
    for (let i = 0; i < n; i++) {
      if (at[i]) {
        L.y[i] = at[i].y;
        continue;
      }
      let y = own[i] + R.rail, k = 1;
      for (const [a, b] of meets) {
        const e = i < a ? a : b, rise = own[e] + R.rail - at[e].y, t = Math.min(1, Math.abs(s[i] - s[e]) / Math.max(span, (Math.abs(rise) * span) / R.rail));
        if (t < k) (k = t), (y = at[e].y + (own[i] + R.rail - at[e].y) * t);
      }
      L.y[i] = y;
    }
  }
  // ---- a bridge whose line runs into a hillside is a road in a cut there, not a deck
  for (const L of lines) for (let i = 0; i < L.x.length; i++) if (L.on[i] === 1 && groundAt(L.x[i], L.z[i]) > L.y[i] - R.sunk) L.on[i] = 0;
  return { lines, notes };
}
