// The glens and the quiet nooks by the place the game begins in (config/glens.js; tools/worldgen/GLENS-TASK.md).
// A glen is a winding trough dug into the island's land down its own slope (as a place's lot is levelled into it:
// W.lotCut), steep banks on its sides, a shallow stream on its bed (the page's alone: the Sim's bed is dry), and the
// land's own creatures in small groups every few steps of it: a run through it is a chain of short fights. A nook is
// a quiet corner off every way: a blind ravine, a pond in a hollow, a hut in the wood, a lone oak on a rise, a spring.
// Both are found by rule on the land as the generator and the ways left it: nothing of the generator's world moves.
// Two steps of island.js buildIsland here (their dress: glen-kits.js, laid with the zone's kits):
//   glenLots    after the villas' lots, before a height is asked of the mesh: where each lies, its trough or its
//               pond's hollow in the land, no tree of the forest on its bed
//   glenPacks   last of the packs: a glen's groups along its bed, a nook's one or two; an older pack of the zone whose
//               home fell into a trough or onto a nook is moved out of it
//   W.glens  [{key: 'glen-1', name, x, z: its middle, len, land, lv: [least, most] of its creatures, entry: {x, z}:
//            its end by the road, line: [{x, z, y: its bed, b: half the bed's width, wl, wr: its banks' widths, s: m
//            along it}], spots: [{x, z, s, size, kind: a place among its land's kinds}] its groups' places}]
//   W.nooks  [{key: 'nook-1', kind: 'ravine' | 'pond' | 'shed' | 'oak' | 'spring', name, x, z, r, land, lv, pond?:
//            {x, z, r, level: its water's, floor}, line?: a ravine's (as a glen's; its upper end is a wall), dx, dz: a ravine's way in}]
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock; their luck is their own stream; only
// + - * / and square roots (and the generator's own sin and cos) go into a place: the page and its server lay the same.
import { GLENS, NOOKS } from './config/glens.js';
import { ISLE } from './config/island.js';
import { LANDS, LAND } from './config/worldgen.js';
import { SPECIES } from './config/bestiary.js';
import { viewAt } from './worldgen/index.js';
import { levelsOf, shooterOf } from './island-packs.js';
import { rng } from './noise.js';
import { hypot, sin, cos, TAU } from './worldgen/det.js';

const step01 = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const mix = (r, k) => r[0] + (r[1] - r[0]) * k;

/**
 * The nearest point of a line to a place: {d: m to it, i: its stretch, t: 0..1 along that, side: 1 on the line's
 * right as it runs (wr), -1 on its left}. @param {{x:number, z:number}[]} line
 */
export function nearOn(line, x, z) {
  let best = Infinity, bi = 0, bt = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], sx = b.x - a.x, sz = b.z - a.z, l = sx * sx + sz * sz || 1;
    let t = ((x - a.x) * sx + (z - a.z) * sz) / l;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = x - a.x - sx * t, dz = z - a.z - sz * t, d = dx * dx + dz * dz;
    if (d < best) (best = d), (bi = i), (bt = t);
  }
  const a = line[bi], b = line[bi + 1];
  return { d: Math.sqrt(best), i: bi, t: bt, side: (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x) > 0 ? 1 : -1 };
}
/** A trough's numbers at a place by it: {d, y: its bed, b: half the bed's width, w: the bank's width on the place's side, s: m along it}. */
export function troughAt(line, x, z) {
  const n = nearOn(line, x, z), a = line[n.i], b = line[n.i + 1], t = n.t;
  return { d: n.d, side: n.side, y: a.y + (b.y - a.y) * t, b: a.b + (b.b - a.b) * t, w: n.side > 0 ? a.wr + (b.wr - a.wr) * t : a.wl + (b.wl - a.wl) * t, s: a.s + (b.s - a.s) * t };
}
// the box round a line and its banks
const boxOf = line => {
  const far = Math.max(...line.map(p => p.b + Math.max(p.wl, p.wr))) + 1;
  return [Math.min(...line.map(p => p.x)) - far, Math.min(...line.map(p => p.z)) - far, Math.max(...line.map(p => p.x)) + far, Math.max(...line.map(p => p.z)) + far];
};

/** Finds the glens and the nooks and digs them into the land. After the places' and the villas' lots (island.js). */
export function glenLots(W, G) {
  const { g } = G, n = g.n, last = n - 1, glens = (W.glens = []), nooks = (W.nooks = []);
  const start = G.places.find(p => p.kind === 'start');
  if (!start) return;
  const cellOf = (x, z) => Math.max(0, Math.min(last, Math.round((x + g.half) / g.cell))) + Math.max(0, Math.min(last, Math.round((z + g.half) / g.cell))) * n;
  const lands = new Set(GLENS.lands.map(k => LAND[k])), H = (x, z) => W.heightAt(x, z); // (the land as it is before any of them is dug)
  const far = Math.max(GLENS.ring[1], NOOKS.ring[1]) + 700, by = p => hypot(p.x - start.x, p.z - start.z) < far;
  const packs = G.packs.filter(by), stops = (G.stops || []).filter(by), pois = G.pois.filter(by), sites = W.sites.filter(by), villas = (W.villas || []).filter(by);
  /** May a point of a glen or a nook lie here (K: GLENS or NOOKS: how far it keeps from what)? */
  const free = (x, z, K) => {
    const c = cellOf(x, z);
    if (!lands.has(G.land[c]) || G.lake[c] || G.shore[c] < K.coast || viewAt(x, z) > -K.view || hypot(x - start.x, z - start.z) < K.ring[0]) return false;
    for (const s of sites) if (hypot(x - s.x, z - s.z) < s.r + K.place) return false;
    for (const s of stops) if (hypot(x - s.x, z - s.z) < K.stop) return false;
    for (const v of villas) if (hypot(x - v.x, z - v.z) < K.villa) return false;
    for (const p of packs) if (hypot(x - p.x, z - p.z) < K.pack) return false;
    for (const p of pois) if (hypot(x - p.x, z - p.z) < K.poi) return false;
    return W.roadClear(x, z, K.road);
  };
  /** m from a place to the nearest thing of the plan (a pack's home, a stop, a place's lot, a villa, a point): how empty it is. */
  const empty = (x, z) => {
    let d = Infinity;
    for (const s of sites) d = Math.min(d, hypot(x - s.x, z - s.z) - s.r);
    for (const l of [stops, villas, packs, pois]) for (const p of l) d = Math.min(d, hypot(x - p.x, z - p.z));
    return d;
  };
  // the way down the land at a place: [dx, dz] (null: level)
  const down = (x, z) => {
    const e = GLENS.grade, gx = H(x + e, z) - H(x - e, z), gz = H(x, z + e) - H(x, z - e), l = hypot(gx, gz);
    return l < 0.02 ? null : [-gx / l, -gz / l];
  };
  /**
   * A line from its upper end down the land, winding: its points with their trough, or null: it leaves the free
   * ground, climbs, or would lie too deep. o: len; depth, most, mouth: its trough's; blind: its upper end is a wall.
   */
  const trace = (hx, hz, R, K, o) => {
    const S = GLENS.seg, phase = R() * TAU, wave = mix(GLENS.wave, R()), pts = [[hx, hz]];
    let base = down(hx, hz);
    if (!base) return null;
    for (let s = 0; s < o.len; s += S) {
      const [x, z] = pts[pts.length - 1], d = down(x, z) || base;
      const bx = base[0] * GLENS.keep + d[0] * (1 - GLENS.keep), bz = base[1] * GLENS.keep + d[1] * (1 - GLENS.keep), bl = hypot(bx, bz) || 1;
      base = [bx / bl, bz / bl];
      const a = GLENS.wind * sin(phase + (TAU * s) / wave), c = cos(a), sn = sin(a);
      const px = x + (base[0] * c - base[1] * sn) * S, pz = z + (base[0] * sn + base[1] * c) * S;
      if (!free(px, pz, K)) return null;
      pts.push([px, pz]);
    }
    // (it ends where the land along it lies lowest, past its least length: a stream runs out at the foot of its slope)
    let nat = pts.map(p => H(p[0], p[1])), end = Math.min(pts.length - 1, Math.ceil(o.least / S));
    for (let i = end; i < pts.length; i++) if (nat[i] < nat[end]) end = i;
    (pts.length = end + 1), (nat.length = end + 1);
    // its bed: under the land by its depth (nothing at an end she walks in at), all but never rising on its way down
    const L = (pts.length - 1) * S, bed = [];
    for (let i = 0; i < pts.length; i++) {
      const s = i * S, y = nat[i] - o.depth * (o.blind ? 1 : step01(s / GLENS.head)) * step01((L - s) / o.mouth);
      bed.push(i ? Math.min(bed[i - 1] + GLENS.rise * S, y) : y);
      if (nat[i] - bed[i] > o.most) return null;
      // (a trough lies IN the land: where the land beside it, past its banks, is under its bed, the hill falls away
      // sideways and it would be a ledge with a wall on one side only: not taken)
      if (i && i < pts.length - 1) {
        const l = hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) || 1, nx = -(pts[i + 1][1] - pts[i][1]) / l, nz = (pts[i + 1][0] - pts[i][0]) / l;
        for (const far of GLENS.beside) if (Math.min(H(pts[i][0] + nx * far, pts[i][1] + nz * far), H(pts[i][0] - nx * far, pts[i][1] - nz * far)) < bed[i]) return null;
      }
    }
    if (nat[0] - nat[pts.length - 1] < (o.fall || 0) || nat[pts.length - 1] - bed[pts.length - 1] > GLENS.sill) return null;
    // its bed's width and its banks, a stretch at a time: a wall or a side she climbs, each side by its own luck
    const B = GLENS.bank, m = Math.ceil(L / B.stretch) + 2, wide = [], left = [], right = [];
    for (let k = 0; k < m; k++) wide.push(mix(GLENS.bed, R())), left.push(o.blind || R() < B.walls ? B.wall : B.easy), right.push(o.blind || R() < B.walls ? B.wall : B.easy);
    const along = (arr, s) => {
      const f = s / B.stretch, k = Math.min(m - 2, Math.floor(f));
      return arr[k] + (arr[k + 1] - arr[k]) * step01(f - k);
    };
    return pts.map((p, i) => {
      const s = i * S, cut = nat[i] - bed[i];
      // (by its lower end both banks are a ramp: where the bed lies under the land there, a pool's shore she walks out by)
      const k = step01((L - s) / B.stretch), l = B.out + (along(left, s) - B.out) * k, r = B.out + (along(right, s) - B.out) * k;
      return { x: p[0], z: p[1], y: bed[i], b: along(wide, s), wl: Math.max(B.least, cut / l), wr: Math.max(B.least, cut / r), s };
    });
  };

  // ---- the glens: the emptiest ground first; a head whose line keeps to free ground and comes out by a road
  const cands = [];
  for (let gz = start.z - GLENS.ring[1]; gz <= start.z + GLENS.ring[1]; gz += GLENS.step)
    for (let gx = start.x - GLENS.ring[1]; gx <= start.x + GLENS.ring[1]; gx += GLENS.step) {
      const d = hypot(gx - start.x, gz - start.z);
      if (d < GLENS.ring[0] || d > GLENS.ring[1] || !free(gx, gz, GLENS)) continue;
      cands.push({ x: gx, z: gz, e: empty(gx, gz), i: cands.length });
    }
  cands.sort((p, q) => q.e - p.e || p.i - q.i);
  const roadBy = (x, z) => {
    const r = W.roadNear(x, z, GLENS.reach);
    return r && !r.road.rail ? r.d : Infinity;
  };
  for (const c of cands) {
    if (glens.length >= GLENS.n) break;
    if (glens.some(q => q.line.some(p => hypot(p.x - c.x, p.z - c.z) < GLENS.apart + GLENS.len[1]))) continue;
    for (let t = 0; t < 3; t++) {
      const R = rng((W.seed ^ GLENS.seed ^ Math.imul(c.i * 4 + t + 1, 0x9e3779b1)) >>> 0), len = GLENS.len[1];
      const line = trace(c.x, c.z, R, GLENS, { len, least: GLENS.len[0], depth: GLENS.depth, most: GLENS.most, mouth: GLENS.mouth, fall: GLENS.fall });
      if (!line) continue;
      const a = line[0], b = line[line.length - 1], da = roadBy(a.x, a.z), db = roadBy(b.x, b.z);
      if (Math.min(da, db) === Infinity || glens.some(q => q.line.some(p => line.some(o => hypot(p.x - o.x, p.z - o.z) < GLENS.apart)))) continue;
      // its groups' places along the bed, a pool round each; the bed is wider there
      const P = GLENS.packs, L = b.s, spots = [];
      for (let s = P.first; s <= L - P.first; s += mix(P.every, R())) {
        const i = Math.min(line.length - 2, Math.floor(s / GLENS.seg)), u = s / GLENS.seg - i, ends = Math.min(s, L - s) < L * P.ends;
        const size = Math.min(ends ? P.few : P.size[1], P.size[0] + Math.floor(R() * (P.size[1] - P.size[0] + 1)));
        spots.push({ x: line[i].x + (line[i + 1].x - line[i].x) * u, z: line[i].z + (line[i + 1].z - line[i].z) * u, s, size, kind: Math.floor(R() * 16) });
      }
      for (const p of line) for (const q of spots) p.b += GLENS.pool * step01(1 - Math.abs(p.s - q.s) / 9);
      const mid = line[line.length >> 1], k = glens.length;
      glens.push({ key: `glen-${k + 1}`, name: GLENS.names[k % GLENS.names.length], x: mid.x, z: mid.z, len: L, land: LANDS[G.land[cellOf(mid.x, mid.z)]].key, lv: [0, 0], entry: da <= db ? { x: a.x, z: a.z } : { x: b.x, z: b.z }, line, spots });
      break;
    }
  }

  // ---- the nooks: each kind's best ground of what is left, off every way
  const offGlens = (x, z) => glens.every(q => q.line.every(p => hypot(p.x - x, p.z - z) > NOOKS.glen)) && nooks.every(q => hypot(q.x - x, q.z - z) > NOOKS.apart);
  const ringOf = (x, z) => {
    let sum = 0, low = Infinity;
    for (let k = 0; k < 8; k++) {
      const h = H(x + [1, 0.7071, 0, -0.7071, -1, -0.7071, 0, 0.7071][k] * NOOKS.round, z + [0, 0.7071, 1, 0.7071, 0, -0.7071, -1, -0.7071][k] * NOOKS.round);
      (sum += h), (low = Math.min(low, h));
    }
    return { mean: sum / 8, low };
  };
  const spots = [];
  for (let gz = start.z - NOOKS.ring[1]; gz <= start.z + NOOKS.ring[1]; gz += NOOKS.step)
    for (let gx = start.x - NOOKS.ring[1]; gx <= start.x + NOOKS.ring[1]; gx += NOOKS.step) {
      const d = hypot(gx - start.x, gz - start.z);
      if (d < NOOKS.ring[0] || d > NOOKS.ring[1] || !free(gx, gz, NOOKS)) continue;
      const c = cellOf(gx, gz), ring = ringOf(gx, gz), h = H(gx, gz);
      spots.push({ x: gx, z: gz, i: spots.length, e: empty(gx, gz), slope: G.slope[c], wood: G.forest[c] / 255, rise: h - ring.mean, h });
    }
  NOOKS.kinds.forEach((K, kn) => {
    const fit = p => (K.want === 'steep' ? p.slope >= NOOKS.ravine.slope[0] && p.slope <= NOOKS.ravine.slope[1] : p.slope <= NOOKS.slope) && (K.want !== 'wood' || p.wood > 0.45) && (K.want !== 'rise' || (p.rise > 1 && p.wood < 0.25)) && (K.want !== 'hollow' || p.wood < 0.5);
    const worth = p => (K.want === 'steep' ? p.slope * 300 : K.want === 'hollow' ? -p.rise * 12 : K.want === 'wood' ? p.wood * 60 : K.want === 'rise' ? p.rise * 12 : 0) + p.e * 0.25;
    const pool = spots.filter(p => fit(p) && offGlens(p.x, p.z)).sort((p, q) => worth(q) - worth(p) || p.i - q.i);
    for (const c of pool.slice(0, 40)) {
      const R = rng((W.seed ^ GLENS.seed ^ Math.imul(0x4000 + kn * 512 + c.i, 0x9e3779b1)) >>> 0), land = LANDS[G.land[cellOf(c.x, c.z)]].key;
      /** @type {any} */
      const nook = { key: `nook-${nooks.length + 1}`, kind: K.kind, name: K.name, x: c.x, z: c.z, r: K.r, land, lv: 0 };
      if (K.blind) {
        // (a ravine: its line from the wall at its upper end down to where she walks in; the nook is its dead end)
        const V = NOOKS.ravine, line = trace(c.x, c.z, R, NOOKS, { len: mix(K.blind, R()), least: K.blind[0], depth: V.depth, most: V.most, mouth: V.mouth, blind: true });
        if (!line) continue;
        const e = line[line.length - 1], l = hypot(c.x - e.x, c.z - e.z) || 1;
        Object.assign(nook, { line, dx: (c.x - e.x) / l, dz: (c.z - e.z) / l });
      }
      if (K.pond) {
        // (its water lies level in a hollow dug under the lowest of the land round it)
        let low = Infinity;
        for (let k = 0; k < 12; k++) low = Math.min(low, H(c.x + sin((k / 12) * TAU) * K.pond[0], c.z + cos((k / 12) * TAU) * K.pond[0]));
        nook.pond = { x: c.x, z: c.z, r: K.pond[0], floor: low - K.pond[1], level: low - 0.18 };
      }
      nooks.push(nook);
      break;
    }
  });

  // ---- into the land: a trough's bed and banks, a pond's hollow (only ever dug, never filled); no tree of the forest on a bed
  const troughs = [...glens, ...nooks.filter(q => q.line)].map(q => ({ line: q.line, box: boxOf(q.line) })), ponds = nooks.filter(q => q.pond).map(q => q.pond);
  if (!troughs.length && !ponds.length) return;
  const cut = W.lotCut;
  W.lotCut = (x, z, h0) => {
    let h = cut ? cut(x, z, h0) : h0;
    for (const T of troughs) {
      if (x < T.box[0] || x > T.box[2] || z < T.box[1] || z > T.box[3]) continue;
      const q = troughAt(T.line, x, z);
      if (h > q.y && q.d < q.b + q.w) h = q.d <= q.b ? q.y : q.y + (h - q.y) * step01((q.d - q.b) / q.w);
    }
    for (const p of ponds) {
      const dx = x - p.x, dz = z - p.z, far = p.r * 1.35;
      if (dx > far || dx < -far || dz > far || dz < -far) continue;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < far && h > p.floor) h = p.floor + (h - p.floor) * step01((d - p.r * 0.5) / (far - p.r * 0.5));
    }
    return h;
  };
  for (const T of troughs) for (let i = 0; i < T.line.length; i += 2) W.clearVeg({ minX: T.line[i].x - T.line[i].b - 5, maxX: T.line[i].x + T.line[i].b + 5, minZ: T.line[i].z - T.line[i].b - 5, maxZ: T.line[i].z + T.line[i].b + 5 });
  for (const p of ponds) W.clearVeg({ minX: p.x - p.r - 2, maxX: p.x + p.r + 2, minZ: p.z - p.r - 2, maxZ: p.z + p.r + 2 });
}

/**
 * The glens' groups and the nooks' few (W.packs, layers 'glen' and 'nook'; last of the packs: no pack laid before
 * them gets other numbers). A pack's words besides the usual: size, respawn, far, spread, hp, worth, keep: {leash,
 * aggro, roam} (monsters.js). An older pack of the zone's own layers whose home lies in a trough or on a nook is
 * moved out of it (its kind, level and creatures as they were).
 */
export function glenPacks(W, G) {
  const levelOf = levelsOf(W, G), P = GLENS.packs, Q = NOOKS.packs;
  const ok = (x, z) => !W.col.blocked(x, z) && W.waterAt(x, z) < W.heightAt(x, z) && !W.seaAt(x, z);
  // ---- the older packs out of the way
  const out = (p, x, z, d) => {
    const l = hypot(p.x - x, p.z - z) || 1, ux = (p.x - x) / l, uz = (p.z - z) / l;
    for (let far = d; far <= d + 40; far += 8) {
      const px = x + ux * far, pz = z + uz * far;
      // (and apart from the other packs as the zone lays them, ISLE.packs.zone.apart: moved, a home stood 58 m from another)
      const apart = W.packs.every(o => o === p || o.layer !== 'zone' || hypot(o.x - px, o.z - pz) > ISLE.packs.zone.apart);
      if (ok(px, pz) && W.roadClear(px, pz, 10) && W.zoneAt(px, pz) !== 'village' && apart) return void ((p.x = px), (p.z = pz));
    }
  };
  for (const p of W.packs) {
    if (p.layer !== 'zone' && p.layer !== 'first' && p.layer !== 'field') continue;
    for (const q of [...W.glens, ...W.nooks.filter(o => o.line)]) {
      if (hypot(p.x - q.x, p.z - q.z) > 400) continue;
      const t = troughAt(q.line, p.x, p.z);
      if (t.d < t.b + t.w + 8) {
        const i = Math.min(q.line.length - 1, Math.round(t.s / GLENS.seg));
        out(p, q.line[i].x, q.line[i].z, t.b + t.w + GLENS.out);
      }
    }
    for (const q of W.nooks) if (hypot(p.x - q.x, p.z - q.z) < q.r + 12) out(p, q.x, q.z, q.r + GLENS.out);
  }
  // ---- theirs
  const kindsOf = L => L.kinds.filter(([, where]) => !where).map(k => k[0]);
  const pack = (land, kind, x, z, o) => {
    const tier = SPECIES[kind].tier, lv = levelOf(land, x, z, tier);
    W.packs.push({ x, z, out: 0, city: LANDS[land].key, tier, kind, lv, ...o, ...shooterOf(LANDS[land], kind) }); // (a group of three has one that shoots, as every pack of its land: MON.shooters)
    return lv;
  };
  W.glens.forEach((q, n) => {
    const land = LANDS.findIndex(L => L.key === q.land), kinds = kindsOf(LANDS[land]), lvs = [];
    for (const s of q.spots) if (ok(s.x, s.z)) lvs.push(pack(land, kinds[s.kind % kinds.length], s.x, s.z, { layer: 'glen', glen: n, size: s.size, respawn: P.respawn, far: P.far, spread: P.spread, hp: P.hp, worth: P.worth, keep: { leash: P.leash, aggro: P.aggro, roam: P.roam } }));
    q.lv = lvs.length ? [Math.min(...lvs), Math.max(...lvs)] : [0, 0];
  });
  W.nooks.forEach((q, n) => {
    const land = LANDS.findIndex(L => L.key === q.land), kinds = kindsOf(LANDS[land]), K = NOOKS.kinds.find(k => k.kind === q.kind);
    q.lv = levelOf(land, q.x, q.z, SPECIES[kinds[0]].tier);
    if (!K.pack) return;
    // (by its middle, off it: the middle is what she comes to look at; a ravine's stands before its dead end)
    const at = (q.line ? [[-q.dx * 14, -q.dz * 14], [-q.dx * 20, -q.dz * 20]] : [[9, 5], [-9, 6], [9, -8], [-10, -7], [0, 13], [0, -14]]).map(([a, b]) => ({ x: q.x + a, z: q.z + b })).find(p => ok(p.x, p.z) && !W.col.resolve({ x: p.x, z: p.z }, 2.5));
    if (at) pack(land, kinds[K.pack[0] % kinds.length], at.x, at.z, { layer: 'nook', nook: n, size: K.pack[1], respawn: Q.respawn, far: Q.far, spread: Q.spread, keep: { leash: Q.leash, aggro: Q.aggro, roam: Q.roam } });
  });
}
