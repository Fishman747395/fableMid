// The land before the water runs over it: the continent's shore and the isles' (plan v8: worldgen/plan.js), the lands
// by the plan's regions, the ridge down its middle with its two passes, the crater behind its half-ring of mountains
// with one pass, the rift and МИД's peak, and the hills of each land. Every shape is a number of config/worldgen.js; the seed only makes
// the borders wander and the hills differ. Round МИД means round config/worldgen.js MID, not the world's middle.
import { makeNoise, hash2, smooth, rng } from '../noise.js';
import { GEN, STREAM, MID, ISLAND, WANDER, RIM, PASS, FOOT, FLOOR, RIFT, PEAK, MOUNTS, RIDGE, HILLS, ROUGH, ROLL, LAND, LANDS, SALT, PLACES, BY_HOPE, LAKES } from '../config/worldgen.js';
import { shoreAt, regionAt, ridgeAt, RIDGE_LEN, PASS_AT } from './plan.js';
import { sin, RAD, bearing, apart, clamp, lerp, hypot } from './det.js';
import { gridOf, blur, sample, spread } from './grid.js';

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

// Gradient noise (Perlin's), about -0.7..0.7, one unit a lattice cell: each lattice point has a slope of its own (one
// of eight ways, exact: 3-4-5 triangles), so that its hills are about as steep everywhere (value noise lies flat at
// every lattice point and is steep only between two values far apart: a farm's fields find no room by such a bank)
const EIGHT = [[1, 0], [0, 1], [-1, 0], [0, -1], [0.6, 0.8], [-0.8, 0.6], [-0.6, -0.8], [0.8, -0.6]];
function gradient(seed) {
  const dot = (ix, iz, x, z) => {
    const w = EIGHT[Math.floor(hash2(ix, iz, seed) * 8)];
    return w[0] * x + w[1] * z;
  };
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fade(fx), v = fade(fz);
    const a = dot(ix, iz, fx, fz), b = dot(ix + 1, iz, fx - 1, fz), c = dot(ix, iz + 1, fx, fz - 1), d = dot(ix + 1, iz + 1, fx - 1, fz - 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
/**
 * The rolling land's shape (ROLL) at a point: 0 at a valley's bottom, about 1 at a usual hill's top (more where the
 * swell is high, less where it is low). Each wave is turned (by 3-4-5 and 7-24-25 triangles: exact), so that no hill
 * lines up with the map's axes or with the other wave's.
 */
export function rollOf(seed) {
  const s = seed ^ STREAM.roll, a = gradient(s), b = gradient(s + 1), swell = waves(seed ^ STREAM.swell, ROLL.swell[0], 2);
  const w = ROLL.wave, f = ROLL.wave * ROLL.fine[0], share = ROLL.fine[1], e = ROLL.soft, top = Math.sqrt(ROLL.top * ROLL.top + e * e) - e;
  return (x, z) => {
    const v = (a((0.8 * x + 0.6 * z) / w, (0.8 * z - 0.6 * x) / w) + share * b((0.28 * x - 0.96 * z) / f, (0.96 * x + 0.28 * z) / f)) / (1 + share);
    return ((Math.sqrt(v * v + e * e) - e) / top) * lerp(ROLL.swell[1], ROLL.swell[2], clamp(0.5 + 2 * swell(x, z), 0, 1));
  };
}
const SPOTS = [...PLACES.map(q => q.at), ...Object.values(BY_HOPE)];
/** How much of its land's rolling hills a place has, 0..1: none by the plan's places and on its lakes' shores. */
export function rollFree(x, z) {
  let k = 1;
  for (const [px, pz] of SPOTS) k = Math.min(k, smooth(ROLL.place[0], ROLL.place[1], hypot(x - px, z - pz)));
  for (const L of LAKES) k = Math.min(k, smooth(1 + ROLL.lake[0], 1 + ROLL.lake[1], hypot((x - L.at[0]) / L.a, (z - L.at[1]) / L.b)));
  return Math.min(k, smooth(1.05, 1.5, hypot((x - SALT.at[0]) / SALT.a, (z - SALT.at[1]) / SALT.b))); // (the frozen lake is level ice)
}
/**
 * The rolling hills (ROLL), laid over the land once the water is done: what it made lies under them (its valleys, and
 * the plains it filled up where it stood: such a floor rolls now), and a dip between two hills holds no water (the
 * lakes were found before). A land's `roll`, blurred over its borders as its `hilly` is; none by the shore (the beach
 * is level), by the plan's places and on its lakes' shores; a lake's own cells and their water's level are left as
 * they are, and on dry land the water's level stays the ground's.
 */
export function rollHills(W, seed) {
  const { g, gc, h, land, shore } = W, n = g.n, nc = gc.n, k = GEN.coarse, shape = rollOf(seed);
  let amp = new Float32Array(nc * nc);
  for (let i = 0; i < nc * nc; i++) amp[i] = LANDS[land[(i % nc) * k + Math.floor(i / nc) * k * n]].roll || 0;
  amp = blur(amp, nc, Math.round(120 / gc.cell));
  for (let i = 0; i < nc * nc; i++) if (amp[i] > 0) amp[i] *= rollFree((i % nc) * gc.cell - gc.half, Math.floor(i / nc) * gc.cell - gc.half);
  for (let iz = 0; iz < n; iz++)
    for (let ix = 0; ix < n; ix++) {
      const i = ix + iz * n, a = land[i] === LAND.sea || land[i] === LAND.rift || W.lake[i] ? 0 : sample(amp, nc, ix / k, iz / k) * smooth(ROLL.coast[0], ROLL.coast[1], shore[i]);
      if (a > 0) W.level[i] = h[i] += a * shape(ix * g.cell - g.half, iz * g.cell - g.half); // (dry: the ground is its own water's level)
    }
}

/**
 * How high the half-ring's crest is raised at each tenth of a degree round МИД (MOUNTS), m, before the pass's own
 * rule: the raise of all of it and its summits, kind over kind (each summit its own height by where it stands, by the
 * pass or far from it, and by luck, its flanks falling along the ring to the saddles beside it); less where a view
 * crosses the ring towards МИД's spire (a notch).
 */
function crestLift(seed) {
  const M = MOUNTS, top = new Float32Array(3600), along = RIM.crest * RAD; // (m along the crest a degree)
  const far = a => smooth(M.far[0], M.far[1], apart(a, PASS.at)); // (0: the range by the pass .. 1: the far range)
  M.summits.forEach((S, kind) => {
    const luck = rng((seed ^ STREAM.peaks) + kind), one = new Float32Array(3600);
    for (let a = luck() * S.every[0]; a < 360; a += S.every[0] * (1 + S.every[1] * (luck() - 0.5))) {
      const tall = lerp(S.tall[0], S.tall[1], far(a)) * (1 + S.luck * (luck() - 0.5)), reach = (tall * S.wide) / along;
      for (let k = Math.ceil((a - reach) * 10); k <= (a + reach) * 10; k++) {
        const u = Math.abs(k / 10 - a) / reach, j = (k + 3600) % 3600, v = tall * (1 - u) * (1 - S.sharp * u);
        if (v > one[j]) one[j] = v;
      }
    }
    for (let j = 0; j < 3600; j++) top[j] += one[j];
  });
  const gaps = M.gaps.map(q => {
    const [x, z] = PLACES.find(p => p.key === q.from).at;
    return { at: bearing(x - MID[0], z - MID[1]), half: q.half, keep: q.keep };
  });
  for (let j = 0; j < 3600; j++) {
    top[j] += lerp(M.lift[0], M.lift[1], far(j / 10));
    for (const q of gaps) top[j] *= lerp(q.keep, 1, smooth(q.half[0], q.half[1], apart(j / 10, q.at)));
  }
  const most = top.reduce((m, v) => Math.max(m, v), 0);
  if (most > M.most) for (let j = 0; j < 3600; j++) top[j] *= M.most / most; // (a ring luckier than that is lowered whole, its shapes as they are: МИД's spire stands over every summit)
  return top;
}
/**
 * The half-ring's mountains (MOUNTS), laid over the rim's wall once the water is done, as the rolling hills are, and
 * only inside the rim: from its edge in, `margin` m of it are as they were, so that every cell beside the rim keeps its
 * height and its slope (nothing outside the rim moves: the lands' forests, ways, places and creatures are as they were).
 * From there up to the crest, where the rim is furthest from its edges (its middle, as the wall's own crest), the
 * wall is raised by the crest's lift (crestLift), rounded at both ends: the crest stays a crest when the far land takes
 * a point of it every 40 m (client/island.js). Spurs and gullies run down its faces. By the pass only the wall's top
 * is raised (MOUNTS.pass, crown), and in the pass nothing.
 */
export function raiseRim(W, seed) {
  const { g, h, land, level } = W, n = g.n, M = MOUNTS, top = crestLift(seed), spur = makeNoise(seed ^ STREAM.spurs);
  const d = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) d[i] = land[i] === LAND.rim ? Infinity : 0;
  spread(d, n, g.cell); // (m from the rim's edge: the lands on either side, the pass, the sea)
  for (let i = 0; i < n * n; i++) {
    if (d[i] <= M.margin[0]) continue;
    const dx = (i % n) * g.cell - g.half - MID[0], dz = Math.floor(i / n) * g.cell - g.half - MID[1], at = bearing(dx, dz), off = apart(at, PASS.at);
    // by the pass: the whole wall from `pass` on; nearer, only what of it stood over `crown`'s height (its crest: the
    // cliffs' belt and its ledges under it are as they were), and that from the pass's shoulders on
    const whole = smooth(M.pass[0], M.pass[1], off), share = whole + (1 - whole) * smooth(M.crown[0], M.crown[1], off) * smooth(M.crown[2], M.crown[3], h[i]);
    const lift = top[Math.floor(at * 10) % 3600] * share;
    if (lift <= 0) continue;
    const t = clamp((d[i] - M.margin[0]) / (M.margin[1] - M.margin[0]), 0, 1), up = t * t * (3 - 2 * t);
    // the spurs: a noise drawn out down the face (its waves `spurs[1]` m long that way, `spurs[0]` m across), taken
    // without its sign: a gully cut in where it is 0 (sharp, as water cuts), the spurs between them rounded; deepest
    // low on the face, on the crest they only break its line (and nowhere is the wall lower than it was); read round
    // МИД, so that it closes on itself
    const r = hypot(dx, dz), far = RIM.crest / M.spurs[0] + (r - RIM.crest) / M.spurs[1], ridge = 2 * Math.abs(spur((dx / r) * far, (dz / r) * far)) - 0.6;
    h[i] += up * lift * (1 + (M.spurs[2] / 1000) * ridge * (3.6 * (1 - up) + 0.1));
    level[i] = h[i]; // (dry: the ground is its own water's level)
  }
}

/**
 * The ridge's mountains (RIDGE.mounts), laid over its wall once the water is done, as the half-ring's are and by the
 * same rule: summits kind over kind along its length (each its own height by luck, its flanks falling along the ridge
 * to the saddles beside it), none by a pass nor at the ridge's two ends; from the ridge's foot in, `margin` m of it
 * are as they were (the land beside it keeps every height and slope), and spurs and gullies run down its faces.
 */
export function raiseRidge(W, seed) {
  const { g, h, land, level } = W, n = g.n, M = RIDGE.mounts, STEP = 10, m = Math.ceil(RIDGE_LEN / STEP) + 1, top = new Float32Array(m), spur = makeNoise(seed ^ STREAM.spurs ^ STREAM.ridge);
  M.summits.forEach((S, kind) => {
    const luck = rng((seed ^ STREAM.ridge) + kind), one = new Float32Array(m);
    for (let a = luck() * S.every[0]; a < RIDGE_LEN; a += S.every[0] * (1 + S.every[1] * (luck() - 0.5))) {
      const tall = S.tall * (1 + S.luck * (luck() - 0.5)), reach = tall * S.wide;
      for (let k = Math.max(0, Math.ceil((a - reach) / STEP)); k <= Math.min(m - 1, (a + reach) / STEP); k++) {
        const u = Math.abs(k * STEP - a) / reach, v = tall * (1 - u) * (1 - S.sharp * u);
        if (v > one[k]) one[k] = v;
      }
    }
    for (let k = 0; k < m; k++) top[k] += one[k];
  });
  let most = 0;
  for (let k = 0; k < m; k++) {
    let share = smooth(0, 1, Math.min(k * STEP, RIDGE_LEN - k * STEP) / RIDGE.ends);
    for (const at of PASS_AT) share = Math.min(share, smooth(M.clear[0], M.clear[1], Math.abs(k * STEP - at)));
    top[k] = (top[k] + M.lift) * share;
    most = Math.max(most, top[k]);
  }
  if (most > M.most) for (let k = 0; k < m; k++) top[k] *= M.most / most;
  const d = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) d[i] = land[i] === LAND.ridge ? Infinity : 0;
  spread(d, n, g.cell); // (m from the ridge's foot: the lands on either side, a pass)
  for (let i = 0; i < n * n; i++) {
    if (d[i] <= M.margin[0]) continue;
    const x = (i % n) * g.cell - g.half, z = Math.floor(i / n) * g.cell - g.half, R = ridgeAt(x, z), lift = top[Math.min(m - 1, Math.round(R.s / STEP))];
    if (lift <= 0) continue;
    const t = clamp((d[i] - M.margin[0]) / (M.margin[1] - M.margin[0]), 0, 1), up = t * t * (3 - 2 * t);
    const ridge = 2 * Math.abs(spur(R.s / M.spurs[0], R.d / M.spurs[1])) - 0.6;
    h[i] += up * lift * (1 + (M.spurs[2] / 1000) * ridge * (3.6 * (1 - up) + 0.1));
    level[i] = h[i]; // (dry: the ground is its own water's level)
  }
}

/** How far from МИД the rift's middle runs at a bearing, m. */
export function riftAt(deg) {
  let r = RIFT.r;
  for (const [times, far] of RIFT.waves) r += far * sin(deg * times * RAD);
  return r;
}
const RIFT_FAR = RIFT.r + RIFT.waves.reduce((sum, w) => sum + w[1], 0) + RIFT.half + 1; // m from МИД: the rift is nearer than this
// What landOf() found out about a point on its way (heightOf() reads it: the two are called one after the other).
// dx, dz: the point from МИД; open: 0 in the pass .. 1 away from it; wall: how far up the rim's wall the point is,
// 0 (its foot, and off it) .. 1 (the crest). The ridge's the same: rwall, ropen; rend: 0 at the ridge's end .. 1 where
// it is whole; rs: m along it; rpass: the pass nearest along it.
const T = { dx: 0, dz: 0, r0: 0, rr: 0, rc: 0, coast: 0, rift: 0, open: 1, wall: 0, rwall: 0, ropen: 1, rend: 0, rs: 0, rpass: 0 };

/** The land a point lies in (LAND). n1, n2, n3: the rings', the borders' and the shore's noise there. */
function landOf(x, z, n1, n2, n3) {
  const dx = x - MID[0], dz = z - MID[1], r0 = hypot(dx, dz), rr = r0 + n1 * WANDER.r;
  // the shore: how far inland the point is, m (below 0: the sea): the plan's shore, wandering. By МИД all is land;
  // the half-ring's ends reach out into the sea as capes
  const S = shoreAt(x, z), isle = S.isle;
  let coast = S.d + n3 * ISLAND.wander;
  if (!isle) coast = Math.max(coast, ISLAND.mid - r0) + ISLAND.cape * clamp(1 - Math.abs(rr - RIM.crest) / ((RIM.out - RIM.in) / 2), 0, 1);
  T.coast = coast;
  if (coast <= 0) return LAND.sea;
  const th0 = bearing(dx, dz);
  T.dx = dx;
  T.dz = dz;
  T.r0 = r0;
  T.rr = rr;
  T.rc = r0 + n1 * WANDER.core;
  T.rift = r0 < RIFT_FAR ? riftAt(th0) : RIFT.r; // (far from the rift only that the point is outside it matters)
  // the rim's wall; at the pass it is a trough with a long ramp on each side
  const u = rr - RIM.crest;
  T.open = smooth(PASS.half, PASS.half + PASS.shoulder, apart(th0, PASS.at));
  T.wall = isle ? 0 : Math.max(0, 1 - Math.abs(u) / (u < 0 ? lerp(PASS.in, RIM.wallIn, T.open) : lerp(PASS.out, RIM.wallOut, T.open)));
  T.rwall = 0;
  if (isle) return LAND.isle;
  if (T.rc < PEAK.top) return LAND.peak;
  if (Math.abs(r0 - T.rift) < RIFT.half) return LAND.rift;
  if (r0 < T.rift) return LAND.heart;
  if (rr >= RIM.in && rr < RIM.out) return apart(th0, PASS.at) < PASS.half ? LAND.pass : LAND.rim;
  if (T.wall > 0 && T.open > PASS.side) return LAND.rim; // (the pass's shoulders: the wall is wider there than the ring)
  if (rr < RIM.in) return LAND.heart; // (the crater is one land)
  // the ridge: a wall along its line, narrower and lower towards its two ends; at a pass a trough through it
  const R = ridgeAt(x, z);
  if (R.end > 0) {
    // (its line wanders east and west, and it is here wider, there narrower)
    T.rwall = Math.max(0, 1 - Math.abs(R.d + 2 * n3 * RIDGE.wander) / (RIDGE.half * (0.45 + 0.55 * R.end) * (1 + RIDGE.swell * 2 * n1)));
    T.ropen = R.open;
    T.rend = R.end;
    T.rs = R.s;
    T.rpass = R.pass;
    if (T.rwall > 0 && R.end > 0.15) return R.open > RIDGE.side ? LAND.ridge : LAND.pass;
  }
  return regionAt(x + n2 * WANDER.xy, z + n1 * WANDER.xy); // (the lands' borders wander)
}

/**
 * The height of the point (x, z) landOf() was just asked about, m over the sea. hills: its hills' noise 0..1; hilly,
 * lift: its land's (blurred over the borders); rough: the small noise -0.5..0.5; N: the mountains' noises {crest, crag}.
 */
function heightOf(land, x, z, hills, hilly, lift, rough, N) {
  const { coast } = T;
  if (land === LAND.sea) return Math.max(-ISLAND.sea.deep, coast * ISLAND.sea.slope);
  const { dx, dz, r0, rr, rc, rift, open, wall: s } = T;
  const ramp = smooth(0, ISLAND.ramp, coast);
  // the ground without the mountains: the heart and the peak, the crater's floor (down to the north sea's shore), the lands outside
  let g;
  if (r0 < rift) {
    const u = clamp((rc - PEAK.top) / (PEAK.foot - PEAK.top), 0, 1);
    g = PEAK.heart + (PEAK.h - PEAK.heart) * (1 - (PEAK.sharp * u + (1 - PEAK.sharp) * u * u * (3 - 2 * u)));
  } else if (rr < RIM.crest) g = lerp(FLOOR.rift, FLOOR.rim, clamp((r0 - rift) / (RIM.in - rift), 0, 1)) * ramp;
  else {
    const d = Math.max(0, rr - RIM.out), t = d / (d + coast + 1); // 0 at the rim's foot .. 1 at the shore
    g = FOOT.h * (1 - t) * (1 - FOOT.bow * t);
  }
  g += (lift + HILLS.h * hilly * hills) * ramp;
  const off = Math.abs(r0 - rift);
  if (off < RIFT.half) g = lerp(g, RIFT.h, smooth(0, 1 - RIFT.floor, 1 - off / RIFT.half));
  let h = g;
  if (s > 0) { // the rim's wall, with crags on its sides only (so that its crest keeps its height: -1..1, sharp-ridged)
    const far = r0 || 1, sharp = lerp(1, RIM.sharp, open), top = lerp(PASS.h, RIM.h + RIM.vary * N.crest((dx / far) * RIM.wave, (dz / far) * RIM.wave), open), crag = 1 - 4 * Math.abs(N.crag(x, z));
    h = g + (top - g) * (sharp * s + (1 - sharp) * s * s * (3 - 2 * s)) * (1 + RIM.crag * crag * 4 * s * (1 - s) * open);
  }
  if (T.rwall > 0) { // the ridge's wall, the same way; its crest's height wanders along it and falls to the land at its ends
    const w = T.rwall, crest = RIDGE.h + RIDGE.vary * N.crest(T.rs / 420, 7.5), top = g + (lerp(RIDGE.passes[T.rpass].h, crest, T.ropen) - g) * T.rend, crag = 1 - 4 * Math.abs(N.crag(x, z));
    const sharp = lerp(1, RIDGE.sharp, T.ropen);
    h = Math.max(h, g + (top - g) * (sharp * w + (1 - sharp) * w * w * (3 - 2 * w)) * (1 + RIM.crag * crag * 4 * w * (1 - w) * T.ropen));
  }
  h += ROUGH.h * 2 * rough * ramp * (1 + ROUGH.crag * clamp((h - g) / 100, 0, 1)) * open;
  return land === LAND.rift ? h : Math.max(ISLAND.least, h);
}

/**
 * The land as the seed and the plan make it, before any water.
 * @returns {{g: import('./grid.js').Grid, gc: import('./grid.js').Grid, h: Float32Array, land: Uint8Array, shore: Float32Array, soft: Float32Array}}
 *   g, gc: the fine and the coarse grid; h: heights, m; land: LAND of each cell; shore: m inland (below 0: the sea);
 *   soft: on the coarse grid, how easily water cuts the ground.
 */
export function buildTerrain(seed) {
  const g = gridOf(1), gc = gridOf(GEN.coarse), n = g.n, nc = gc.n, k = GEN.coarse;
  const rings = waves(seed ^ STREAM.rings, WANDER.wave, WANDER.octaves), borders = waves(seed ^ STREAM.borders, WANDER.wave, WANDER.octaves);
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
      n2[i] = borders(x, z);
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
      h[i] = id === LAND.sea ? heightOf(id, x, z, 0, 0, 0, 0, N)
        : heightOf(id, x, z, hl[j] * a + hl[j + 1] * b + hl[j + nc] * c + hl[j + nc + 1] * d, hilly[j] * a + hilly[j + 1] * b + hilly[j + nc] * c + hilly[j + nc + 1] * d,
          lift[j] * a + lift[j + 1] * b + lift[j + nc] * c + lift[j + nc + 1] * d, roughOf(x, z), N);
    }
  }
  const W = { g, gc, h, land, shore, soft };
  levelSalt(W);
  return W;
}

/** The frozen lake: level ice, at the mean height of what lay there (once as the land is made, once more after the water has cut it). */
export function levelSalt(W) {
  const { g, h } = W, n = g.n, [sx, sz] = SALT.at, cells = [];
  let sum = 0, count = 0;
  for (let iz = 0; iz < n; iz++)
    for (let ix = 0; ix < n; ix++) {
      const rho = hypot((ix * g.cell - g.half - sx) / SALT.a, (iz * g.cell - g.half - sz) / SALT.b);
      if (rho >= 1.3 || W.land[ix + iz * n] === LAND.sea) continue; // (the sea's floor stays the sea's)
      cells.push([ix + iz * n, smooth(1.3, 1, rho)]); // (level inside it, a soft edge round it)
      if (rho < 1) {
        sum += h[ix + iz * n];
        count++;
      }
    }
  for (const [i, share] of cells) h[i] = lerp(h[i], sum / count, share);
}
/** Whether a point lies on the frozen lake. */
export const onSalt = (x, z) => hypot((x - SALT.at[0]) / SALT.a, (z - SALT.at[1]) / SALT.b) < 1;
