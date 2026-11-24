// Warsaw's underground, from an OpenStreetMap export (tools/real-city/queries.md «The metro and the Central station»:
// osm/warsaw-metro.json): the Central station's passages and platforms, the metro's halls and platforms, level by level
// (-1, -2, -3), their stairs between the levels, and their entrances from the street → shared/world/warsaw-under.js.
//   node tools/real-city/osm-under.mjs [--pictures]   (--pictures: a top-down picture a level, tools/headless/out/under/)
// The walkable ground of a level is drawn on a grid of a metre: the passages' and halls' outlines (indoor corridor,
// area, a shop's room), the footways mapped under the ground (a passage of their width), the metro's platforms. A stair
// (steps between two levels, its way up from its `incline`) is a run of cells whose floors climb from one level to the
// other. What is left is cut in rectangles: a rectangle is a space of the Sim (shared/under.js), its edges with what is
// not walkable are its walls (shared/world/warsaw-under-build.js builds them).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = path.join(ROOT, 'tools/real-city/osm/warsaw-metro.json'), OUT = path.join(ROOT, 'shared/world/warsaw-under.js');
const LAT0 = 52.239998, LON0 = 21.002299, R = 6378137;
const HALF = 2500; // m: the map's square (WARSAW_MAP.half / 10)
const LEVELS = [-1, -2, -3];
const WAY = 1.6; // m: half a passage's width where only its middle line is mapped
const STAIR = 0.8; // m: half a stair's width (an escalator's; two side by side, up and down, stay two)
const PLATFORM = 4; // m: half a platform's width where only its line is mapped
const ROOMS = /^(corridor|area|hall)$/; // (a room is walked only if it is a shop's or a place's: it has a name, a shop…)
const SMALL = 40; // cells: a piece of a level smaller than this, with no stair and no entrance, is left out
const LINK = 60; // m: an entrance with no stair of its own leads to the walkable ground this near it
const CELLS = (2 * HALF) | 0; // the grid's side, cells of a metre
// the lines' stations in the map's square, in their order (the routes give their platforms in it, but an interchange's,
// Świętokrzyska's, is a relation of its own and not in the export: the order is the lines' own, as the city runs them)
const ORDER = {
  M1: ['Dworzec Gdański', 'Ratusz-Arsenał', 'Świętokrzyska', 'Centrum', 'Politechnika'],
  M2: ['Płocka', 'Rondo Daszyńskiego', 'Rondo ONZ', 'Świętokrzyska', 'Nowy Świat-Uniwersytet', 'Centrum Nauki Kopernik', 'Stadion Narodowy', 'Dworzec Wileński'],
};

const xy = p => [(p.lon - LON0) * (Math.PI / 180) * R * Math.cos((LAT0 * Math.PI) / 180), (p.lat - LAT0) * (Math.PI / 180) * R];
const levels = s => (s === undefined ? [] : String(s).split(';').map(Number).filter(v => Number.isFinite(v)));
const els = JSON.parse(fs.readFileSync(SRC, 'utf8')).elements, T = e => e.tags || {};
// the grid: per level, 1 where walkable; the stairs' cells their floor (m under level 0) apart
const grids = new Map(LEVELS.map(L => [L, new Uint8Array(CELLS * CELLS)]));
const stairs = new Map(); // cell index → {floor: m (negative), lo, hi: the levels it joins}
const at = (x, y) => [Math.floor(x + HALF), Math.floor(y + HALF)];
const idx = (i, j) => (i >= 0 && j >= 0 && i < CELLS && j < CELLS ? j * CELLS + i : -1);

// fill a polygon (m) on a level's grid
function fill(L, poly) {
  const g = grids.get(L);
  if (!g) return;
  let y0 = Infinity, y1 = -Infinity;
  for (const [, y] of poly) (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
  for (let j = Math.floor(y0 + HALF); j <= Math.floor(y1 + HALF); j++) {
    const y = j - HALF + 0.5, xs = [];
    for (let k = 0, n = poly.length, m = n - 1; k < n; m = k++) {
      const [ax, ay] = poly[m], [bx, by] = poly[k];
      if (ay > y !== by > y) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2)
      for (let i = Math.ceil(xs[k] + HALF - 0.5); i <= Math.floor(xs[k + 1] + HALF - 0.5); i++) {
        const c = idx(i, j);
        if (c >= 0) g[c] = 1;
      }
  }
}
// every cell within r of a line (m), with what to do at each (s: 0…1 along the line)
function along(line, r, put) {
  let total = 0;
  const lens = [];
  for (let k = 1; k < line.length; k++) lens.push(Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1])), (total += lens[k - 1]);
  let run = 0;
  for (let k = 1; k < line.length; k++) {
    const [ax, ay] = line[k - 1], [bx, by] = line[k], l = lens[k - 1] || 1e-6;
    const [i0, j0] = at(Math.min(ax, bx) - r, Math.min(ay, by) - r), [i1, j1] = at(Math.max(ax, bx) + r, Math.max(ay, by) + r);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = i - HALF + 0.5, y = j - HALF + 0.5, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (l * l)));
        if (Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t) <= r) put(idx(i, j), (run + t * l) / (total || 1));
      }
    run += l;
  }
}
const closed = g => g.length > 3 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon;

// ---- what is walked, level by level
const entrances = []; // [street x, y, underground x, y, level] (m)
const tunnels = []; // the metro's tracks: {level, line}
for (const e of els) {
  const t = T(e), g = e.geometry, ls = levels(t.level).filter(v => v < 0 && LEVELS.includes(Math.round(v)) && v === Math.round(v));
  if (!g || g.length < 2) continue;
  const line = g.map(xy);
  if (t.railway === 'subway') {
    tunnels.push({ level: ls[0] ?? -2, line });
    continue;
  }
  const lv = levels(t.level);
  // a stair (or a ramp) between two levels: its floor climbs along it; to the street (0), an entrance
  if ((t.highway === 'steps' || t.highway === 'footway' || t.highway === 'corridor' || t.conveying) && lv.length === 2 && lv[0] !== lv[1]) {
    const lo = Math.min(...lv), hi = Math.max(...lv), up = t.incline === 'down' ? false : true; // (its way, followed, climbs: from lo to hi)
    const [a, b] = up ? [line[0], line[line.length - 1]] : [line[line.length - 1], line[0]];
    if (hi >= 0 && lo === -1) {
      entrances.push([b[0], b[1], a[0], a[1], -1]);
      continue;
    }
    if (hi >= 0 || !LEVELS.includes(lo) || !LEVELS.includes(Math.round(hi)) || hi !== Math.round(hi)) continue;
    const ordered = up ? line : [...line].reverse();
    along(ordered, STAIR, (c, s) => c >= 0 && !stairs.has(c) && stairs.set(c, { floor: lo + (hi - lo) * s, lo, hi }));
    continue;
  }
  if (!ls.length) continue;
  if (closed(g) && (ROOMS.test(t.indoor || '') || (t.indoor === 'room' && (t.shop || t.amenity || t.name || t.ref)) || t.railway === 'platform' || t.public_transport === 'platform'))
    for (const L of ls) fill(L, line);
  else if (/^(footway|corridor|pedestrian|path|steps)$/.test(t.highway || '') && ls.length === 1) along(line, WAY, c => c >= 0 && (grids.get(ls[0])[c] = 1));
  else if ((t.railway === 'platform' || t.public_transport === 'platform') && !closed(g)) along(line, PLATFORM, c => c >= 0 && (grids.get(ls[0])[c] = 1));
}
// the metro's platforms with no level of their own: the routes' platforms, at the level of the nearest tunnel
const platformIds = new Set();
for (const r of els) if (r.type === 'relation' && T(r).route === 'subway') for (const m of r.members) if (m.role === 'platform') platformIds.add(m.ref);
for (const e of els) {
  if (!platformIds.has(e.id) || !e.geometry || levels(T(e).level).some(v => v < 0)) continue;
  const line = e.geometry.map(xy), [cx, cy] = line.reduce((a, p) => [a[0] + p[0] / line.length, a[1] + p[1] / line.length], [0, 0]);
  let best = null;
  for (const u of tunnels)
    for (const p of u.line) {
      const d = Math.hypot(p[0] - cx, p[1] - cy);
      if (!best || d < best.d) best = { d, level: u.level };
    }
  const L = best && LEVELS.includes(best.level) ? best.level : -2;
  if (closed(e.geometry)) fill(L, line);
  else along(line, PLATFORM, c => c >= 0 && (grids.get(L)[c] = 1));
}
// the metro's lines: their stations in order (the routes' stop positions), named
const lines = [];
for (const r of els) {
  const t = T(r);
  if (r.type !== 'relation' || t.route !== 'subway' || lines.some(l => l.ref === t.ref)) continue;
  // (its stops' own points are not in the export; its platforms are, in order: each is its nearest station's)
  const stations = els.filter(e => e.type === 'node' && T(e).station === 'subway');
  const ways = new Map(els.filter(e => e.type === 'way').map(e => [e.id, e])), stops = [];
  for (const m of r.members) {
    const w = m.role === 'platform' ? ways.get(m.ref) : null;
    if (!w || !w.geometry) continue;
    const ps = w.geometry.map(xy), [cx, cy] = ps.reduce((a, p) => [a[0] + p[0] / ps.length, a[1] + p[1] / ps.length], [0, 0]);
    const st = stations.reduce((b, n) => {
      const d = Math.hypot(xy(n)[0] - cx, xy(n)[1] - cy);
      return !b || d < b.d ? { d, n } : b;
    }, null);
    if (st && st.d < 300 && !stops.some(s => s[0] === T(st.n).name)) stops.push([T(st.n).name, Math.round(cx), Math.round(cy)]);
  }
  // (an interchange's platform is a relation of its own, not a way: its station is put in its place by ORDER)
  const order = ORDER[t.ref] || [], named = n => stations.find(e => T(e).name === n);
  const all = order.map(n => stops.find(s => s[0] === n) || (named(n) ? [n, ...xy(named(n)).map(v => Math.round(v))] : null)).filter(Boolean);
  lines.push({ ref: t.ref, stops: (all.length ? all : stops).filter(([, x, y]) => Math.abs(x) < HALF && Math.abs(y) < HALF) });
}
// the railway's platforms with no level, under the ground (the Central station's): at the level whose passages run on them
const inPoly = (poly, x, y) => {
  let hit = false;
  for (let k = 0, n = poly.length, m = n - 1; k < n; m = k++) if (poly[k][1] > y !== poly[m][1] > y && x < poly[k][0] + ((y - poly[k][1]) / (poly[m][1] - poly[k][1])) * (poly[m][0] - poly[k][0])) hit = !hit;
  return hit;
};
for (const e of els) {
  const t = T(e);
  if (!(t.railway === 'platform' || t.public_transport === 'platform') || !e.geometry || !closed(e.geometry) || levels(t.level).length || platformIds.has(e.id)) continue;
  const poly = e.geometry.map(xy);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of poly) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
  let best = null;
  for (const L of LEVELS) {
    let n = 0, on = 0;
    for (let y = y0; y <= y1; y += 2)
      for (let x = x0; x <= x1; x += 2) {
        if (!inPoly(poly, x, y)) continue;
        n++;
        const c = idx(...at(x, y));
        if (c >= 0 && grids.get(L)[c]) on++;
      }
    if (n && on / n > 0.05 && (!best || on / n > best.share)) best = { L, share: on / n };
  }
  if (best) fill(best.L, poly);
}
// the street's entrances of the metro (railway=subway_entrance) with no stair of their own: to the nearest walkable
// ground of the first level under the street
for (const e of els) {
  if (T(e).railway !== 'subway_entrance' || e.lat === undefined) continue;
  const [x, y] = xy(e);
  if (entrances.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 15)) continue;
  for (const L of LEVELS) {
    const g = grids.get(L), [ci, cj] = at(x, y);
    let best = null;
    for (let j = cj - LINK; j <= cj + LINK; j++)
      for (let i = ci - LINK; i <= ci + LINK; i++) {
        const c = idx(i, j);
        if (c < 0 || !g[c]) continue;
        const d = Math.hypot(i - ci, j - cj);
        if (d <= LINK && (!best || d < best.d)) best = { d, i, j };
      }
    if (best) {
      entrances.push([x, y, best.i - HALF + 0.5, best.j - HALF + 0.5, L]);
      break;
    }
  }
}
// ---- a piece no entrance leads to (a metro platform under a hall mapped without its escalators): a stair is laid to it
// from the nearest ground that is reached, on a level over it, long enough to be climbed (CLIMB m a level). What is
// reached is found again after each stair: from the entrances, along the levels' ground and the stairs between them.
const CLIMB = 12, REACH = 200; // m
let laid = 0;
function reachedParts() {
  const comp = new Map(LEVELS.map(L => [L, new Int32Array(CELLS * CELLS).fill(-1)])), parts = [];
  for (const L of LEVELS) {
    const g = grids.get(L), id = comp.get(L);
    for (let c0 = 0; c0 < g.length; c0++) {
      if (!g[c0] || id[c0] >= 0 || stairs.has(c0)) continue;
      const n0 = parts.length, cells = [], q = [c0];
      id[c0] = n0;
      while (q.length) {
        const c = q.pop(), i = c % CELLS, j = (c / CELLS) | 0;
        cells.push(c);
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = idx(i + di, j + dj);
          if (n >= 0 && g[n] && id[n] < 0 && !stairs.has(n)) (id[n] = n0), q.push(n);
        }
      }
      parts.push({ L, cells, up: n0 });
    }
  }
  const root = k => (parts[k].up === k ? k : (parts[k].up = root(parts[k].up)));
  const join = (a, b) => (parts[root(a)].up = root(b));
  // a stair joins the pieces its low end and its high end touch
  const seen = new Set();
  for (const [c0] of stairs) {
    if (seen.has(c0)) continue;
    const touch = [], q = [c0];
    seen.add(c0);
    while (q.length) {
      const c = q.pop(), s0 = stairs.get(c), i = c % CELLS, j = (c / CELLS) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = idx(i + di, j + dj);
        if (n < 0) continue;
        if (stairs.has(n) && !seen.has(n)) (seen.add(n), q.push(n));
        for (const L of [s0.lo, s0.hi]) if (LEVELS.includes(L) && Math.abs(s0.floor - L) < 0.35 && comp.get(L)[n] >= 0) touch.push(comp.get(L)[n]);
      }
    }
    for (let k = 1; k < touch.length; k++) join(touch[k], touch[0]);
  }
  const reached = new Set();
  for (const [, , ux, uy, L] of entrances) {
    const k = comp.get(L)[idx(...at(ux, uy))];
    if (k >= 0) reached.add(root(k));
  }
  return parts.map((p, k) => ({ ...p, reached: reached.has(root(k)) }));
}
for (let round = 0; round < 12; round++) {
  const parts = reachedParts(), lost = parts.filter(p => !p.reached && p.cells.length >= SMALL && p.L <= -2);
  if (!lost.length) break;
  let any = false;
  for (const p of lost) {
    for (const U of [p.L + 1, p.L + 2].filter(u => u <= -1)) {
      const up = new Set(parts.filter(q => q.L === U && q.reached).flatMap(q => q.cells)), need = CLIMB * (U - p.L);
      if (!up.size) continue;
      let best = null;
      for (let k = 0; k < p.cells.length; k += 3) {
        const c = p.cells[k], ci = c % CELLS, cj = (c / CELLS) | 0;
        for (let j = cj - REACH; j <= cj + REACH; j += 2)
          for (let i = ci - REACH; i <= ci + REACH; i += 2) {
            const n = idx(i, j);
            if (n < 0 || !up.has(n)) continue;
            const d = Math.hypot(i - ci, j - cj);
            if (d >= need && d <= REACH && (!best || d < best.d)) best = { d, a: [ci - HALF + 0.5, cj - HALF + 0.5], b: [i - HALF + 0.5, j - HALF + 0.5] };
          }
      }
      if (!best) continue;
      along([best.a, best.b], STAIR, (c, t) => c >= 0 && !stairs.has(c) && stairs.set(c, { floor: p.L + (U - p.L) * t, lo: p.L, hi: U }));
      laid++;
      any = true;
      break;
    }
  }
  if (!any) break;
}
// the trains standing at the stations: one on each track by a station's platform, TRAIN m long, its middle where the
// platform's middle is along the track; its bed (BED m from its middle line each way), what of it is not the platform,
// is the pit the rails lie in, under the platform's edge (shared/world/under-build.js digs it)
const TRAIN = 118, BED = 2.4, NEAR_TRACK = 40; // m (six cars of the city's trains, ~19.6 m each)
const trains = []; // [level, x, y of one end, x, y of the other]
const bedCells = new Map(LEVELS.map(L => [L, new Set()])); // a level's cells of the trains' beds (what of them is not the platform's is the pit)
for (const [, sx, sy] of new Map(lines.flatMap(l => l.stops).map(s => [s[0], s])).values())
  for (const u of tunnels) {
    let best = null;
    for (let k = 1; k < u.line.length; k++) {
      const [ax, ay] = u.line[k - 1], [bx, by] = u.line[k], l = Math.hypot(bx - ax, by - ay) || 1e-6;
      const t = Math.max(0, Math.min(1, ((sx - ax) * (bx - ax) + (sy - ay) * (by - ay)) / (l * l))), px = ax + (bx - ax) * t, py = ay + (by - ay) * t;
      const d = Math.hypot(px - sx, py - sy);
      if (!best || d < best.d) best = { d, px, py, dx: (bx - ax) / l, dy: (by - ay) / l };
    }
    if (!best || best.d > NEAR_TRACK || !LEVELS.includes(u.level)) continue;
    // (a track mapped twice, or the same track's other way, near one already laid: one train)
    if (trains.some(([L, ax, ay, bx, by]) => L === u.level && Math.hypot((ax + bx) / 2 - best.px, (ay + by) / 2 - best.py) < 3)) continue;
    // (it stands clear of the stairs: an escalator comes down by a platform's end; slid along its track, or shortened)
    const at2 = (k, h) => [[best.px + best.dx * (k - h), best.py + best.dy * (k - h)], [best.px + best.dx * (k + h), best.py + best.dy * (k + h)]];
    const clear = ([a, b]) => {
      let ok = true;
      along([a, b], BED + 1.5, c => c >= 0 && stairs.has(c) && (ok = false)); // (its body's boxes at a slant reach past its bed)
      return ok;
    };
    let ends = null;
    for (let h = TRAIN / 2; h >= TRAIN / 4 && !ends; h -= 5)
      for (const k of [0, 5, -5, 10, -10, 15, -15, 20, -20]) if (!ends && clear(at2(k, h))) ends = at2(k, h);
    if (!ends) continue;
    const [a, b] = ends;
    trains.push([u.level, ...a, ...b]);
    along([a, b], BED, c => c >= 0 && bedCells.get(u.level).add(c));
  }

const finalParts = reachedParts();
const unreached = finalParts.filter(p => !p.reached && p.cells.length >= SMALL);
// (they are left out: nobody could go there)
for (const p of finalParts) if (!p.reached) for (const c of p.cells) grids.get(p.L)[c] = 0;

// a stair's cells are walkable on both its levels' grids where it meets them (it joins the two); an entrance's foot is walkable
for (const [c, s] of stairs) {
  grids.get(s.lo)[c] = 0;
  if (LEVELS.includes(s.hi)) grids.get(s.hi)[c] = 0;
}
for (const [, , ux, uy, L] of entrances) {
  const [i, j] = at(ux, uy);
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (idx(i + di, j + dj) >= 0 && !stairs.has(idx(i + di, j + dj))) grids.get(L)[idx(i + di, j + dj)] = 1;
}

// ---- small pieces with nothing that leads to them are left out
let dropped = 0;
for (const L of LEVELS) {
  const g = grids.get(L), seen = new Uint8Array(g.length), keep = new Set();
  for (const [, , ux, uy, EL] of entrances) if (EL === L) keep.add(idx(...at(ux, uy)));
  for (let c0 = 0; c0 < g.length; c0++) {
    if (!g[c0] || seen[c0]) continue;
    const part = [c0], q = [c0];
    seen[c0] = 1;
    let joined = false;
    while (q.length) {
      const c = q.pop(), i = c % CELLS, j = (c / CELLS) | 0;
      if (keep.has(c)) joined = true;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = idx(i + di, j + dj);
        if (n < 0) continue;
        if (stairs.has(n)) joined = true;
        if (g[n] && !seen[n]) (seen[n] = 1), part.push(n), q.push(n);
      }
    }
    if (part.length < SMALL && !joined) for (const c of part) (g[c] = 0), dropped++;
  }
}

// ---- the groups: what is joined underground (along a level, and by the stairs between levels) is one group, whose
// floors are reckoned from the ground over its middle (shared/world/under-build.js): a group a number, its middle
const LV = new Map(LEVELS.map((L, k) => [L, k])), group = new Map(); // ('L:cell' | 'S:cell') → group
const groups = [];
const keyL = (L, c) => LV.get(L) * CELLS * CELLS + c, keyS = c => 3 * CELLS * CELLS + c;
for (const L of LEVELS)
  for (let c0 = 0; c0 < CELLS * CELLS; c0++) {
    if (!grids.get(L)[c0] || group.has(keyL(L, c0))) continue;
    const g = groups.length, q = [[L, c0]];
    let sx = 0, sy = 0, n = 0;
    group.set(keyL(L, c0), g);
    while (q.length) {
      const [l, c] = q.pop(), i = c % CELLS, j = (c / CELLS) | 0;
      (sx += i - HALF), (sy += j - HALF), n++;
      const st = l === null ? stairs.get(c) : null;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nb = idx(i + di, j + dj);
        if (nb < 0) continue;
        const to = [];
        if (l !== null && grids.get(l)[nb]) to.push([l, nb]);
        const ns = stairs.get(nb);
        if (ns && (l === null || Math.abs(ns.floor - l) < 0.35)) to.push([null, nb]);
        if (l === null && st) for (const L2 of [st.lo, st.hi]) if (LEVELS.includes(L2) && Math.abs(st.floor - L2) < 0.35 && grids.get(L2)[nb]) to.push([L2, nb]);
        for (const [l2, c2] of to) {
          const k = l2 === null ? keyS(c2) : keyL(l2, c2);
          if (!group.has(k)) (group.set(k, g), q.push([l2, c2]));
        }
      }
    }
    groups.push([Math.round(sx / n), Math.round(sy / n)]);
  }

// ---- cut in rectangles: [level, i0, j0, i1, j1] (cells, i1 j1 past the last); the stairs: [i, j, floor dm]
const rects = [];
const cut = (g, L, out, groupOf) => {
  const used = new Uint8Array(g.length);
  for (let j = 0; j < CELLS; j++)
    for (let i = 0; i < CELLS; i++) {
      const c = j * CELLS + i;
      if (!g[c] || used[c]) continue;
      let w = 1;
      while (i + w < CELLS && g[c + w] && !used[c + w]) w++;
      let h = 1;
      grow: while (j + h < CELLS) {
        for (let k = 0; k < w; k++) if (!g[(j + h) * CELLS + i + k] || used[(j + h) * CELLS + i + k]) break grow;
        h++;
      }
      for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) used[(j + b) * CELLS + i + a] = 1;
      out.push([L, i - HALF, j - HALF, i + w - HALF, j + h - HALF, groupOf(c)]);
    }
};
for (const L of LEVELS) cut(grids.get(L), L, rects, c => group.get(keyL(L, c)) ?? -1);
// the pits of the trains' beds: a piece of a bed is its platform's group's (the first platform cell beside it); a piece
// with no platform beside it is left out
const beds = [];
for (const L of LEVELS) {
  const g = grids.get(L), pit = new Uint8Array(g.length);
  for (const c of bedCells.get(L)) if (!g[c] && !stairs.has(c)) pit[c] = 1; // (never under a stair: an escalator comes down by a train's end)
  const seen = new Uint8Array(g.length), of = new Map();
  for (const c0 of bedCells.get(L)) {
    if (!pit[c0] || seen[c0]) continue;
    const part = [c0];
    let G = -1;
    seen[c0] = 1;
    for (let k = 0; k < part.length; k++) {
      const c = part[k], i = c % CELLS, j = (c / CELLS) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = idx(i + di, j + dj);
        if (n < 0) continue;
        if (pit[n] && !seen[n]) (seen[n] = 1), part.push(n);
        if (G < 0 && g[n] && group.has(keyL(L, n))) G = group.get(keyL(L, n));
      }
    }
    for (const c of part) G < 0 ? (pit[c] = 0) : of.set(c, G);
  }
  cut(pit, L, beds, c => of.get(c));
}
const steps = [...stairs].filter(([c]) => group.has(keyS(c))).map(([c, s]) => [(c % CELLS) - HALF, ((c / CELLS) | 0) - HALF, Math.round(s.floor * 100) / 100, group.get(keyS(c))]);
const doors = entrances.map(([sx, sy, ux, uy, L]) => [sx, sy, ux, uy, L, group.get(keyL(L, idx(...at(ux, uy)))) ?? -1]).filter(e => e[5] >= 0);
const round = v => Math.round(v * 10) / 10;
fs.writeFileSync(
  OUT,
  '// Made by tools/real-city/osm-under.mjs from an OpenStreetMap export (© OpenStreetMap contributors, ODbL). Do not edit.\n' +
    '// Warsaw\'s underground (shared/world/under-build.js digs it): groups [x, y]: what is joined underground, by its middle;\n' +
    '// rects [level, x0, y0, x1, y1, group] (m of the map, x east, y north) walkable, flat; steps [x, y, floor (levels: -1.5 is\n' +
    '// halfway between -1 and -2), group] a metre square each; entrances [street x, y, underground x, y, level, group];\n' +
    '// lines: the metro\'s stations in order [name, x, y]; tracks: the metro\'s tunnels [level, x, y, x, y…];\n' +
    '// trains: a train standing at a station [level, x, y of one end, x, y of the other]; beds [level, x0, y0, x1, y1, group]:\n' +
    '// the pits their rails lie in, under the platforms\' edges.\n' +
    `export const WARSAW_UNDER = ${JSON.stringify({ groups, rects, steps, entrances: doors.map(e => e.map(round)), lines, trains: trains.map(t => t.map(round)), beds, tracks: tunnels.map(u => [u.level, ...u.line.flat().map(v => Math.round(v))]) })};\n`,
);
const cells = LEVELS.map(L => grids.get(L).reduce((a, v) => a + v, 0));
console.log(`walkable: ${LEVELS.map((L, k) => `${L}: ${cells[k]} m²`).join(', ')}; ${rects.length} rectangles, ${steps.length} stair cells (${laid} stairs laid where none was mapped), ${doors.length} entrances (${groups.length} groups), ${trains.length} trains (${beds.length} pieces of their beds); ${unreached.length} pieces no entrance reaches (${unreached.reduce((a, p) => a + p.cells.length, 0)} m²); ${dropped} cells of small pieces left out`);
console.log(`lines: ${lines.map(l => `${l.ref} ${l.stops.map(s => s[0]).join(' · ')}`).join(' | ')}`);
console.log(`${(fs.statSync(OUT).size / 1024).toFixed(0)} kB`);

// ---- the pictures: a level a picture, the walkable white, the stairs red, the entrances green
if (process.argv.includes('--pictures')) {
  const dir = path.join(ROOT, 'tools/headless/out/under');
  fs.mkdirSync(dir, { recursive: true });
  for (const L of LEVELS) {
    const g = grids.get(L);
    let i0 = CELLS, j0 = CELLS, i1 = 0, j1 = 0;
    for (let c = 0; c < g.length; c++) if (g[c] || stairs.has(c)) (i0 = Math.min(i0, c % CELLS)), (i1 = Math.max(i1, c % CELLS)), (j0 = Math.min(j0, (c / CELLS) | 0)), (j1 = Math.max(j1, (c / CELLS) | 0));
    const W = i1 - i0 + 1, H = j1 - j0 + 1, px = Buffer.alloc(W * H * 3);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const c = j * CELLS + i, o = ((j1 - j) * W + (i - i0)) * 3, s = stairs.get(c);
        const v = s && (s.lo === L || s.hi === L) ? [220, 40, 40] : g[c] ? [235, 235, 235] : [25, 25, 30];
        (px[o] = v[0]), (px[o + 1] = v[1]), (px[o + 2] = v[2]);
      }
    for (const [, , ux, uy, EL] of entrances)
      if (EL === L) {
        const [i, j] = at(ux, uy);
        for (let dj = -2; dj <= 2; dj++)
          for (let di = -2; di <= 2; di++) {
            const ii = i + di - i0, jj = j1 - (j + dj);
            if (ii >= 0 && ii < W && jj >= 0 && jj < H) (px[(jj * W + ii) * 3] = 40), (px[(jj * W + ii) * 3 + 1] = 200), (px[(jj * W + ii) * 3 + 2] = 60);
          }
      }
    fs.writeFileSync(path.join(dir, `level${L}.ppm`), Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), px]));
    console.log(`picture: level ${L}, ${W}×${H} m from (${i0 - HALF}, ${j0 - HALF})`);
  }
}
