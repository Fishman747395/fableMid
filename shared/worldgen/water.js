// The water. It runs over the land and cuts it (the valleys are the water's own work), then it is let run once more
// over the finished land: where it gathers is a lake, where enough of it runs is a river. A river is the way the
// water takes from cell to lower cell, so it never climbs, and it ends in the sea, in a lake or in the rift.
import { makeNoise } from '../noise.js';
import { GEN, STREAM, ISLAND, LAND, FLOOR, VALLEY, ERODE, RIVER, LAKES, LAKE } from '../config/worldgen.js';
import { hypot, clamp } from './det.js';
import { Heap, NEAR, NEAR_FAR, nearOf, finer, cellAt } from './grid.js';

/**
 * The land filled up to where water would stand, and the way the water takes. From the cells the water leaves by
 * (`sink`: the sea, the rift) the land is climbed, the lowest cell first; a cell lower than the one it was reached
 * from is a hollow, filled to that one's level.
 * @returns {{fill: Float32Array, to: Int32Array, order: Int32Array, count: number}} fill: the water's level, m (the
 *   ground's where no water stands); to: the cell each cell's water runs to (-1: it has left); order: the land's
 *   cells, each after the one its water runs to (count of them).
 */
export function flood(h, n, sink) {
  const N = n * n, fill = new Float32Array(N), to = new Int32Array(N).fill(-1), order = new Int32Array(N), seen = new Uint8Array(N), heap = new Heap(n * 16), off = nearOf(n);
  let count = 0;
  for (let i = 0; i < N; i++) {
    if (!sink[i]) continue;
    fill[i] = h[i];
    seen[i] = 1;
    const ix = i % n, iz = (i - ix) / n;
    if ((ix > 0 && !sink[i - 1]) || (ix < n - 1 && !sink[i + 1]) || (iz > 0 && !sink[i - n]) || (iz < n - 1 && !sink[i + n])) heap.push(h[i], i); // (the water's edge)
  }
  const inside = c => c % n > 0 && c % n < n - 1 && c >= n && c < N - n; // (a cell not on the grid's edge has all eight neighbours)
  while (heap.size) {
    const c = heap.pop(), level = heap.key;
    if (!sink[c]) order[count++] = c;
    if (!inside(c)) continue;
    for (let k = 0; k < 8; k++) {
      const j = c + off[k];
      if (seen[j]) continue;
      seen[j] = 1;
      fill[j] = h[j] > level ? h[j] : level;
      to[j] = c;
      heap.push(fill[j], j);
    }
  }
  steepest(fill, n, { to, order, count }); // down the steepest way where there is one; over level water, the way the flood came
  return { fill, to, order, count };
}
/** Sets each land cell's `to` to its lowest neighbour by the steepest way down (left as it is where no neighbour is lower). */
function steepest(hs, n, F) {
  const off = nearOf(n), N = n * n;
  for (let o = 0; o < F.count; o++) {
    const c = F.order[o];
    if (c % n === 0 || c % n === n - 1 || c < n || c >= N - n) continue;
    let best = 0;
    for (let k = 0; k < 8; k++) {
      const drop = (hs[c] - hs[c + off[k]]) / NEAR_FAR[k];
      if (drop > best) {
        best = drop;
        F.to[c] = c + off[k];
      }
    }
  }
}
/** How much land's water runs through each cell, m²: its own and that of every cell above it. `more`: springs, [cell, m²]. */
function gather(F, n, cell, more, q = new Float32Array(n * n)) {
  q.fill(cell * cell);
  for (const [c, add] of more) q[c] += add;
  for (let o = F.count - 1; o >= 0; o--) {
    const c = F.order[o];
    if (F.to[c] >= 0) q[F.to[c]] += q[c];
  }
  return q;
}
const springsOn = (W, grid) => W.springs.map(s => [cellAt(grid, s.x, s.z), RIVER.spring]);

/** The land's cells from the lowest up (the sinks left out), into `a` (`b`: room to work in); returns how many. Each
 *  comes after every cell lower than it. */
function climb(hc, sink, a, b) {
  // (a float above 0 sorts as its bits do: two rounds of counting by 16 bits, equal heights in the cells' order)
  const N = hc.length, bits = new Uint32Array(hc.buffer, hc.byteOffset, N), count = new Int32Array(65537);
  let m = 0;
  for (let i = 0; i < N; i++) if (!sink[i]) a[m++] = i;
  for (let shift = 0; shift < 32; shift += 16) {
    count.fill(0);
    for (let j = 0; j < m; j++) count[((bits[a[j]] >>> shift) & 65535) + 1]++;
    for (let v = 0; v < 65536; v++) count[v + 1] += count[v];
    for (let j = 0; j < m; j++) b[count[(bits[a[j]] >>> shift) & 65535]++] = a[j];
    [a, b] = [b, a];
  }
  return m; // (after two rounds the sorted cells are in `a` again)
}
/** The water cuts the land: valleys where much of it runs. Worked on the coarse grid; the fine heights take the change. */
export function erode(W) {
  const { g, gc, h, land } = W, n = g.n, nc = gc.n, k = GEN.coarse, N = nc * nc;
  const hc = new Float32Array(N), sink = new Uint8Array(N);
  for (let iz = 0; iz < nc; iz++)
    for (let ix = 0; ix < nc; ix++) {
      const i = ix + iz * nc, l = land[ix * k + iz * k * n];
      sink[i] = l === LAND.sea || l === LAND.rift ? 1 : 0;
      // the water leaves at the sea's level, and over the rift's lip (not at its bottom: that would cut the crater's
      // rivers into gorges as deep as the rift)
      hc[i] = l === LAND.sea ? 0 : l === LAND.rift ? FLOOR.rift - 5 : h[ix * k + iz * k * n];
    }
  const was = Float32Array.from(hc), springs = springsOn(W, gc), q = new Float32Array(N), spare = new Int32Array(N);
  const far = (c, r) => (Math.abs(c - r) === 1 || Math.abs(c - r) === nc ? gc.cell : gc.cell * Math.SQRT2);
  // the first time the hollows are filled and the water's way is the flood's. After a step every cell lies above the
  // cell its water runs to (by VALLEY.fall at least), so there are no hollows any more: the way is simply down
  const F = flood(hc, nc, sink), { order, to } = F;
  for (let i = 0; i < N; i++) if (!sink[i]) hc[i] = F.fill[i];
  for (let step = 0; step < ERODE.steps; step++) {
    gather(F, nc, gc.cell, springs, q);
    for (let o = 0; o < F.count; o++) {
      const c = order[o], r = to[c], d = far(c, r), f = (ERODE.k * W.soft[c] * Math.sqrt(q[c])) / d; // (with one cell's water sqrt(q) is a cell's width: f is ERODE.k)
      hc[c] = Math.max(hc[r] + VALLEY.fall * d, (hc[c] + f * hc[r]) / (1 + f));
    }
    if (step % ERODE.every === ERODE.every - 1) // the slopes creep: a cell goes a part of the way to the mean of those round it
      for (let o = 0; o < F.count; o++) {
        const c = order[o];
        hc[c] = Math.max(hc[to[c]] + VALLEY.fall * far(c, to[c]), hc[c] + ERODE.mix * ((hc[c - 1] + hc[c + 1] + hc[c - nc] + hc[c + nc]) / 4 - hc[c]));
      }
    if (step === ERODE.steps - 1) break;
    climb(hc, sink, order, spare);
    steepest(hc, nc, F);
  }
  for (let i = 0; i < N; i++) hc[i] = sink[i] ? 0 : hc[i] - was[i];
  const change = finer(hc, nc, k);
  for (let i = 0; i < h.length; i++) if (land[i] !== LAND.sea && land[i] !== LAND.rift) h[i] = Math.max(ISLAND.least, h[i] + change[i]);
}

/** The plan's lakes: each is dug where the plan has it, down from the level of its lowest shore. */
export function digLakes(W, seed) {
  const { g, h, land } = W, n = g.n, wander = makeNoise(seed ^ STREAM.lakes);
  LAKES.forEach((lk, li) => {
    const [cx, cz] = lk.at, reach = Math.ceil((Math.max(lk.a, lk.b) * 1.3) / g.cell), ix0 = Math.round((cx + g.half) / g.cell), iz0 = Math.round((cz + g.half) / g.cell), inside = [];
    let level = Infinity;
    for (let iz = iz0 - reach; iz <= iz0 + reach; iz++)
      for (let ix = ix0 - reach; ix <= ix0 + reach; ix++) {
        const i = ix + iz * n, dx = ix * g.cell - g.half - cx, dz = iz * g.cell - g.half - cz, d = hypot(dx, dz) || 1;
        const rho = hypot(dx / lk.a, dz / lk.b) * (1 + LAKE.wander * wander((dx / d) * 1.5 + li * 7.3, (dz / d) * 1.5)); // (its shore wanders by the bearing)
        if (land[i] === LAND.sea || rho > 1.12) continue;
        if (rho < 1) inside.push(i, rho);
        else if (h[i] < level) level = h[i]; // the lowest of the shore: the water will stand up to it
      }
    for (let j = 0; j < inside.length; j += 2) h[inside[j]] = Math.min(h[inside[j]], level - LAKE.dig * (1 - inside[j + 1] * inside[j + 1]));
  });
}

const BARE = new Set([LAND.rim, LAND.spur, LAND.cliffs, LAND.pass, LAND.peak]); // no lake stands on the mountains
/**
 * The water over the finished land: W.lake (each cell's lake, 0: none), W.lakes, W.level (the water's level, m: the
 * ground's where none stands), W.stream (a river's width in a cell, m; 0: none), W.q (m² of land whose water runs
 * through a cell), W.rivers. A hollow too small for a lake is filled with earth.
 */
export function runWater(W) {
  const { g, h, land } = W, n = g.n, N = n * n, sink = new Uint8Array(N);
  for (let i = 0; i < N; i++) sink[i] = land[i] === LAND.sea || land[i] === LAND.rift ? 1 : 0;
  const F = flood(h, n, sink), lake = new Uint16Array(N), lakes = [], stack = [], pool = new Uint8Array(N);
  // lakes: the cells where water stands, gathered into wholes; a puddle is no lake: it is filled with earth
  for (let o = 0; o < F.count; o++) {
    const c0 = F.order[o];
    if (pool[c0] || F.fill[c0] - h[c0] <= LAKE.depth) continue;
    const cells = [c0];
    let sx = 0, sz = 0;
    pool[c0] = 1;
    stack.push(c0);
    while (stack.length) {
      const c = stack.pop(), ix = c % n, iz = (c - ix) / n;
      sx += ix;
      sz += iz;
      for (let k = 0; k < 8; k++) {
        const jx = ix + NEAR[k][0], jz = iz + NEAR[k][1], j = jx + jz * n;
        if (jx < 0 || jz < 0 || jx >= n || jz >= n || pool[j] || sink[j] || F.fill[j] - h[j] <= LAKE.depth) continue;
        pool[j] = 1;
        cells.push(j);
        stack.push(j);
      }
    }
    if (cells.length * g.cell * g.cell < LAKE.area || BARE.has(land[c0])) continue;
    const x = (sx / cells.length) * g.cell - g.half, z = (sz / cells.length) * g.cell - g.half, plan = LAKES.find(l => hypot((x - l.at[0]) / l.a, (z - l.at[1]) / l.b) < 1);
    lakes.push({ id: lakes.length + 1, x, z, level: F.fill[c0], area: cells.length * g.cell * g.cell, name: (plan && plan.name) || '' });
    for (const c of cells) lake[c] = lakes.length;
  }
  for (let o = 0; o < F.count; o++) {
    const c = F.order[o];
    if (!lake[c]) h[c] = F.fill[c];
  }
  W.lakes = lakes;
  W.lake = lake;
  W.level = F.fill;
  W.to = F.to;
  const q = (W.q = gather(F, n, g.cell, springsOn(W, g)));

  // rivers: from every cell where a river begins, down the water's way, until the sea, the rift, a lake or a river
  // that is drawn already; the ones with the most water at their head first, so that the main stream is one line
  const wet = c => !sink[c] && !lake[c] && q[c] >= RIVER.land, fed = new Uint8Array(N), heads = [], drawn = new Uint8Array(N);
  const stream = (W.stream = new Float32Array(N));
  for (let o = 0; o < F.count; o++) {
    const c = F.order[o];
    if (!wet(c)) continue;
    stream[c] = clamp(RIVER.w[0] * Math.sqrt(q[c] / RIVER.land), RIVER.w[0], RIVER.w[1]);
    if (F.to[c] >= 0 && wet(F.to[c])) fed[F.to[c]] = 1;
  }
  for (let o = 0; o < F.count; o++) if (stream[F.order[o]] && !fed[F.order[o]]) heads.push(F.order[o]);
  heads.sort((a, b) => q[b] - q[a] || a - b);
  const spring = new Map(springsOn(W, g).map(([c], i) => [c, i])), lakeSpring = new Map(); // (a spring in a lake is the spring of the river that leaves it)
  for (const [c, i] of spring) if (lake[c]) lakeSpring.set(lake[c], i);
  const leaves = c => {
    for (let k = 0; k < 8; k++) {
      const j = c + NEAR[k][0] + NEAR[k][1] * n;
      if (lakeSpring.has(lake[j])) return lakeSpring.get(lake[j]);
    }
    return -1;
  };
  W.rivers = heads.map(head => {
    const cells = [];
    let c = head, to = 'river', from = leaves(head);
    for (;;) {
      cells.push(c);
      if (spring.has(c) && from < 0) from = spring.get(c);
      if (sink[c]) to = land[c] === LAND.rift ? 'rift' : 'sea';
      else if (lake[c]) to = 'lake';
      else if (!drawn[c]) {
        drawn[c] = 1;
        c = F.to[c];
        continue;
      }
      break;
    }
    return {
      to, from, q: q[cells[cells.length - 2] ?? head], // where it ends; the plan's river it springs as (-1: its own); its water at its end, m²
      pts: cells.map(i => [(i % n) * g.cell - g.half, Math.floor(i / n) * g.cell - g.half]),
      y: cells.map(i => F.fill[i]), w: cells.map(i => stream[i] || stream[cells[cells.length - 2] ?? head]),
    };
  });
}
