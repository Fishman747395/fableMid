// The land before the water runs over it: the island's shore, the lands by the plan's bearings, the crater with its
// rim, pass, rift and peak, the spurs, the west cliffs, the hills of each land, and a valley cut where the plan drew
// a river. Every shape is a number of config/worldgen.js; the seed only makes the borders wander and the hills differ.
import { makeNoise, smooth } from '../noise.js';
import { GEN, STREAM, ISLAND, WANDER, RIM, PASS, FOOT, FLOOR, RIFT, PEAK, SPURS, CLIFFS, HILLS, ROUGH, LAND, LANDS, RIVERS, VALLEY, SALT } from '../config/worldgen.js';
import { sin, RAD, bearing, apart, inArc, clamp, lerp, hypot } from './det.js';
import { gridOf, blur, at, cellAt, finer, rounded, walked } from './grid.js';

/** Noise of several waves, each half as wide and half as strong as the one before: about -0.5..0.5. `wave`: m. */
export function waves(seed, wave, octaves) {
  const ns = [], fs = [], as = [];
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    ns.push(makeNoise(seed + o));
    fs.push((1 << o) / wave);
    as.push(1 / (1 << o));
    total += as[o];
  }
  return (x, z) => {
    let v = 0;
    for (let o = 0; o < octaves; o++) v += ns[o](x * fs[o], z * fs[o]) * as[o];
    return (0.5 * v) / total;
  };
}

/** How far from МИД the rift's middle runs at a bearing, m. */
export function riftAt(deg) {
  let r = RIFT.r;
  for (const [times, far] of RIFT.waves) r += far * sin(deg * times * RAD);
  return r;
}
const RIFT_FAR = RIFT.r + RIFT.waves.reduce((sum, w) => sum + w[1], 0) + RIFT.half + 1; // m from МИД: the rift is nearer than this
const OUTER = [1, 2, 3, 4, 5, 6, 7], INNER = [9, 10, 11];
const landIn = (ids, th, none) => {
  for (const id of ids) if (inArc(th, LANDS[id].arc[0], LANDS[id].arc[1])) return id;
  return none;
};

// What landOf() found out about a point on its way (heightOf() reads it: the two are called one after the other).
// open: 0 in the pass .. 1 away from it; wall: how far up the rim's wall the point is, 0 (its foot, and off it) .. 1 (the crest).
const T = { r0: 0, rr: 0, rc: 0, th0: 0, th: 0, coast: 0, rift: 0, isle: 0, open: 1, wall: 0 };

/** The land a point lies in (LAND). n1, n2, n3: the rings', the arcs' and the shore's noise there. */
function landOf(x, z, n1, n2, n3) {
  // the shore: how far inland the point is, m (below 0: the sea)
  let coast = Math.min(x + ISLAND.w, ISLAND.e - x, z + ISLAND.n, ISLAND.s - z);
  if (!(x > 0 && z > 0)) coast = Math.min(coast, (ISLAND.corner - Math.abs(x) - Math.abs(z)) * ISLAND.cut);
  coast += n3 * ISLAND.wander;
  const b0 = ISLAND.box[0], b1 = ISLAND.box[1];
  if (x > b0 && x < b1 && z > b0 && z < b1) coast = Math.max(coast, Math.min(x - b0, b1 - x, z - b0, b1 - z));
  const sx = (x - SALT.at[0]) / SALT.a, sz = (z - SALT.at[1]) / SALT.b;
  if (sx > -2 && sx < 2 && sz > -2 && sz < 2) coast = Math.max(coast, SALT.shore * (2 - hypot(sx, sz))); // (the salt flat is never the sea)
  let isle = 0;
  if (coast <= 0)
    for (const q of ISLAND.isles) {
      const d = q[2] - hypot(x - q[0], z - q[1]) - n3 * ISLAND.isleWander;
      if (d > 0) {
        coast = d;
        isle = q[2];
      }
    }
  T.coast = coast;
  T.isle = isle;
  if (coast <= 0) return LAND.sea;
  const r0 = hypot(x, z), th0 = bearing(x, z);
  let th = (th0 + n2 * WANDER.a) % 360;
  if (th < 0) th += 360;
  T.r0 = r0;
  T.rr = r0 + n1 * WANDER.r;
  T.rc = r0 + n1 * WANDER.core;
  T.th0 = th0;
  T.th = th;
  T.rift = r0 < RIFT_FAR ? riftAt(th0) : RIFT.r; // (far from the rift only that the point is outside it matters)
  // the rim's wall; at the pass it is a trough with a long ramp on each side
  const u = T.rr - RIM.crest;
  T.open = smooth(PASS.half, PASS.half + PASS.shoulder, apart(th0, PASS.at));
  T.wall = Math.max(0, 1 - Math.abs(u) / (u < 0 ? lerp(PASS.in, RIM.wallIn, T.open) : lerp(PASS.out, RIM.wallOut, T.open)));
  if (T.rc < PEAK.top) return LAND.peak;
  if (Math.abs(r0 - T.rift) < RIFT.half) return LAND.rift;
  if (r0 < T.rift) return LAND.heart;
  if (T.rr >= RIM.in && T.rr < RIM.out) return apart(th0, PASS.at) < PASS.half ? LAND.pass : LAND.rim;
  if (T.wall > 0 && T.open > PASS.side) return LAND.rim; // (the pass's shoulders: the wall is wider there than the ring)
  if (T.rr < RIM.in) return landIn(INNER, th, LAND.sky);
  if (!isle && spurAt(r0, th0, n3) > 0) return LAND.spur;
  return landIn(OUTER, th, LAND.cliffs);
}
/** How deep inside a spur a point is: 0 at its side (and outside it) .. 1 on its ridge; the spur's ridge height in SPUR. */
const SPUR = { top: 0 };
function spurAt(r0, th0, n3) {
  for (const spur of SPURS.list) {
    const a0 = spur[0], end = spur[1];
    if (r0 <= SPURS.from || r0 >= end) continue;
    const across = apart(th0, a0) * RAD * r0 + n3 * SPURS.wander, half = SPURS.w * (1 - (r0 - SPURS.shoulder) / (end - SPURS.shoulder)) + SPURS.tip;
    if (across >= half) continue;
    SPUR.top = SPURS.h * lerp(1, SPURS.low, clamp((r0 - RIM.out) / (end - RIM.out), 0, 1)) * smooth(0, SPURS.tip * 2, end - r0);
    return 1 - across / half;
  }
  return 0;
}

/**
 * The height of the point (x, z) landOf() was just asked about, m over the sea. hills: its hills' noise 0..1; hilly,
 * lift: its land's (blurred over the borders); rough: the small noise -0.5..0.5; N: the mountains' noises {crest, crag}.
 */
function heightOf(land, x, z, n3, hills, hilly, lift, rough, N) {
  const { coast, isle } = T;
  if (land === LAND.sea) return Math.max(-ISLAND.sea.deep, coast * ISLAND.sea.slope);
  const { r0, rr, rc, th0, th, rift, open, wall: s } = T;
  if (isle) return ISLAND.least + ISLAND.isleH * smooth(0, isle * 0.7, coast) * (1 + rough);
  const ramp = smooth(0, ISLAND.ramp, coast);
  // the ground without the mountains: the heart and the peak, the crater's floor, the lands outside
  let g;
  if (r0 < rift) {
    const u = clamp((rc - PEAK.top) / (PEAK.foot - PEAK.top), 0, 1);
    g = PEAK.heart + (PEAK.h - PEAK.heart) * (1 - (PEAK.sharp * u + (1 - PEAK.sharp) * u * u * (3 - 2 * u)));
  } else if (rr < RIM.crest) g = lerp(FLOOR.rift, FLOOR.rim, clamp((r0 - rift) / (RIM.in - rift), 0, 1));
  else {
    const d = Math.max(0, rr - RIM.out), t = d / (d + coast + 1); // 0 at the rim's foot .. 1 at the shore
    g = FOOT.h * (1 - t) * (1 - FOOT.bow * t);
  }
  g += (lift + HILLS.h * hilly * hills) * ramp;
  const off = Math.abs(r0 - rift);
  if (off < RIFT.half) g = lerp(g, RIFT.h, smooth(0, 1, 1 - off / RIFT.half));
  let h = g;
  const ridge = spurAt(r0, th0, n3), c0 = CLIFFS.arc[0], c1 = CLIFFS.arc[1], cliff = rr > RIM.crest && th > c0 && th < c1;
  // (crags: -1..1, sharp-ridged; on a mountain's sides only, so that a crest keeps its height)
  const crag = s > 0 || ridge > 0 || cliff ? 1 - 4 * Math.abs(N.crag(x, z)) : 0;
  if (s > 0) {
    const far = r0 || 1, sharp = lerp(1, RIM.sharp, open), top = lerp(PASS.h, RIM.h + RIM.vary * N.crest((x / far) * RIM.wave, (z / far) * RIM.wave), open);
    h = g + (top - g) * (sharp * s + (1 - sharp) * s * s * (3 - 2 * s)) * (1 + RIM.crag * crag * 4 * s * (1 - s) * open);
  }
  if (ridge > 0) h = Math.max(h, g + (SPUR.top - g) * ridge * (2 - ridge) * (1 + RIM.crag * crag * (1 - ridge)));
  if (cliff) {
    const rise = smooth(0, CLIFFS.edge, Math.min(th - c0, c1 - th) * RAD * r0) * smooth(0, CLIFFS.shore, coast);
    h = Math.max(h, g + (CLIFFS.h * (1 + CLIFFS.rough * (2 * hills - 1)) + CLIFFS.crag * crag - g) * rise);
  }
  h += ROUGH.h * 2 * rough * ramp * (1 + ROUGH.crag * clamp((h - g) / 100, 0, 1)) * open;
  return land === LAND.rift ? h : Math.max(ISLAND.least, h);
}

/**
 * The land as the seed and the plan make it, before any water.
 * @returns {{g: import('./grid.js').Grid, gc: import('./grid.js').Grid, h: Float32Array, land: Uint8Array, shore: Float32Array, soft: Float32Array, springs: {x:number, z:number, river:number, fall:boolean}[]}}
 *   g, gc: the fine and the coarse grid; h: heights, m; land: LAND of each cell; shore: m inland (below 0: the sea);
 *   soft: on the coarse grid, how easily water cuts the ground; springs: where the plan's rivers begin.
 */
export function buildTerrain(seed) {
  const g = gridOf(1), gc = gridOf(GEN.coarse), n = g.n, nc = gc.n, k = GEN.coarse;
  const rings = waves(seed ^ STREAM.rings, WANDER.wave, WANDER.octaves), arcs = waves(seed ^ STREAM.arcs, WANDER.wave, WANDER.octaves);
  const shores = waves(seed ^ STREAM.shore, ISLAND.wave, WANDER.octaves), hillsOf = waves(seed ^ STREAM.hills, HILLS.wave, HILLS.octaves);
  const roughOf = waves(seed ^ STREAM.rough, ROUGH.wave, ROUGH.octaves), N = { crest: makeNoise(seed ^ STREAM.crest), crag: waves(seed ^ STREAM.crag, RIM.cragWave, 2) };
  // the wide noises on the coarse grid (they are smooth: between its cells they are drawn straight), and there each
  // land's own numbers, blurred so that a border is not a step
  const n1 = new Float32Array(nc * nc), n2 = new Float32Array(nc * nc), n3 = new Float32Array(nc * nc), hl = new Float32Array(nc * nc);
  let hilly = new Float32Array(nc * nc), lift = new Float32Array(nc * nc), soft = new Float32Array(nc * nc);
  for (let iz = 0; iz < nc; iz++)
    for (let ix = 0; ix < nc; ix++) {
      const i = ix + iz * nc, x = ix * gc.cell - gc.half, z = iz * gc.cell - gc.half;
      n1[i] = rings(x, z);
      n2[i] = arcs(x, z);
      n3[i] = shores(x, z);
      hl[i] = Math.min(1, Math.max(0, hillsOf(x, z) + HILLS.more) * 2);
      const L = LANDS[landOf(x, z, n1[i], n2[i], n3[i])];
      hilly[i] = L.hilly || 0;
      lift[i] = L.lift || 0;
      soft[i] = L.soft || 1;
    }
  const r = Math.round(120 / gc.cell);
  hilly = blur(hilly, nc, r);
  lift = blur(lift, nc, r);
  soft = blur(soft, nc, r);

  const h = new Float32Array(n * n), land = new Uint8Array(n * n), shore = new Float32Array(n * n);
  for (let iz = 0; iz < n; iz++) {
    const cz = Math.min(nc - 2, Math.floor(iz / k)), tz = iz / k - cz;
    for (let ix = 0; ix < n; ix++) {
      // (between four coarse cells: the same four shares for every field)
      const cx = Math.min(nc - 2, Math.floor(ix / k)), tx = ix / k - cx, j = cx + cz * nc, a = (1 - tx) * (1 - tz), b = tx * (1 - tz), c = (1 - tx) * tz, d = tx * tz;
      const i = ix + iz * n, x = ix * g.cell - g.half, z = iz * g.cell - g.half, m3 = n3[j] * a + n3[j + 1] * b + n3[j + nc] * c + n3[j + nc + 1] * d;
      const id = landOf(x, z, n1[j] * a + n1[j + 1] * b + n1[j + nc] * c + n1[j + nc + 1] * d, n2[j] * a + n2[j + 1] * b + n2[j + nc] * c + n2[j + nc + 1] * d, m3);
      land[i] = id;
      shore[i] = T.coast;
      h[i] = id === LAND.sea ? heightOf(id, x, z, 0, 0, 0, 0, 0, N)
        : heightOf(id, x, z, m3, hl[j] * a + hl[j + 1] * b + hl[j + nc] * c + hl[j + nc + 1] * d, hilly[j] * a + hilly[j + 1] * b + hilly[j + nc] * c + hilly[j + nc + 1] * d,
          lift[j] * a + lift[j + 1] * b + lift[j + nc] * c + lift[j + nc + 1] * d, roughOf(x, z), N);
    }
  }
  const W = { g, gc, h, land, shore, soft, springs: [] };
  cutValleys(W);
  levelSalt(W);
  return W;
}

const WALL = new Set([LAND.rim, LAND.pass]); // a river does not begin in these
const UNCUT = new Set([LAND.sea, LAND.rim, LAND.pass, LAND.rift, LAND.heart, LAND.peak]); // and no valley is cut into these
/** The plan's rivers' valleys: along each line the ground is cut down to a bed that only falls, its sides rising as the
 *  square of the distance; a spring is noted at each line's head. */
function cutValleys(W) {
  const { g, gc, h, land } = W, nc = gc.n, floor = new Float32Array(nc * nc).fill(1e9);
  const gorge = walked(VALLEY.gorge, gc.cell);
  RIVERS.forEach((rv, ri) => {
    let line = walked(rounded(rv.pts, 2), gc.cell);
    if (rv.branch) line = line.slice(Math.round(VALLEY.branch / gc.cell));
    while (line.length > 2 && WALL.has(land[cellAt(g, line[0][0], line[0][1])])) line.shift(); // it springs at the wall's foot
    if (rv.to === 'rift') { // on into the rift, so that its water surely falls in
      const [x, z] = line[line.length - 1], d = hypot(x, z);
      line = line.concat(walked([[x, z], [x - (x / d) * VALLEY.rift, z - (z / d) * VALLEY.rift]], gc.cell).slice(1));
    }
    W.springs.push({ x: line[0][0], z: line[0][1], river: ri, fall: !!rv.fall });
    // its bed: below the land by VALLEY.cut of the land's height, never rising, never flatter than VALLEY.fall
    const m = line.length, bed = new Float64Array(m), wide = new Float64Array(m), far = new Float64Array(m);
    for (let i = 1; i < m; i++) far[i] = far[i - 1] + hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    for (let i = 0; i < m; i++) {
      const b = at(h, g, line[i][0], line[i][1]), want = b > 0 ? b * (1 - VALLEY.cut * smooth(0, VALLEY.head, far[i])) : b;
      bed[i] = i ? Math.min(want, bed[i - 1] - VALLEY.fall * (far[i] - far[i - 1])) : want;
      wide[i] = gorge.some(q => hypot(q[0] - line[i][0], q[1] - line[i][1]) < VALLEY.gorgeNear) ? VALLEY.gorgeW : VALLEY.w;
    }
    const mouth = Math.min(bed[m - 1], rv.to === 'rift' ? bed[m - 1] : 0);
    for (let i = 0; i < m; i++) bed[i] = Math.max(bed[i], mouth + (far[m - 1] - far[i]) * VALLEY.fall);
    for (let i = 0; i < m; i++) { // a valley's width changes over a few cells, not at once
      let sum = 0, cnt = 0;
      for (let j = Math.max(0, i - 6); j <= Math.min(m - 1, i + 6); j++, cnt++) sum += wide[j];
      const w = sum / cnt, reach = Math.ceil((VALLEY.reach * w) / gc.cell);
      const cx = Math.round((line[i][0] + gc.half) / gc.cell), cz = Math.round((line[i][1] + gc.half) / gc.cell);
      for (let dz = -reach; dz <= reach; dz++)
        for (let dx = -reach; dx <= reach; dx++) {
          const ix = cx + dx, iz = cz + dz;
          if (ix < 0 || iz < 0 || ix >= nc || iz >= nc || UNCUT.has(land[ix * GEN.coarse + iz * GEN.coarse * g.n])) continue;
          const d = hypot(ix * gc.cell - gc.half - line[i][0], iz * gc.cell - gc.half - line[i][1]) / w, v = bed[i] + VALLEY.rise * d * d;
          if (v < floor[ix + iz * nc]) floor[ix + iz * nc] = v;
        }
    }
  });
  const fine = finer(floor, nc, GEN.coarse);
  for (let i = 0; i < h.length; i++) if (fine[i] < h[i] && !UNCUT.has(land[i])) h[i] = Math.max(ISLAND.least, fine[i]);
}

/** The salt flat: level ground, at the mean height of what lay there. */
function levelSalt(W) {
  const { g, h } = W, n = g.n, [sx, sz] = SALT.at, cells = [];
  let sum = 0, count = 0;
  for (let iz = 0; iz < n; iz++)
    for (let ix = 0; ix < n; ix++) {
      const rho = hypot((ix * g.cell - g.half - sx) / SALT.a, (iz * g.cell - g.half - sz) / SALT.b);
      if (rho >= 1.3) continue;
      cells.push([ix + iz * n, smooth(1.3, 1, rho)]); // (level inside it, a soft edge round it)
      if (rho < 1) {
        sum += h[ix + iz * n];
        count++;
      }
    }
  for (const [i, share] of cells) h[i] = lerp(h[i], sum / count, share);
}
/** Whether a point lies on the salt flat. */
export const onSalt = (x, z) => hypot((x - SALT.at[0]) / SALT.a, (z - SALT.at[1]) / SALT.b) < 1;
