// How far, on foot, the nearest thing worth stopping for is from every place she can reach (the road map's stage 2,
// «hunt, don't commute»: tools/density-bot.js). A plain function of a map and a list of things: the land is a grid of
// `cell` m; a cell she can stand in is dry land with no wall on it (a trunk is not a wall here: she steps round it); she
// reaches it from where the game begins over cells no steeper than `slope` to each other (a cliff, the rim's rock is no
// way); the way to a thing goes round walls, water and cliffs (Dijkstra on the grid, eight neighbours), and is counted
// in seconds at her run.

/**
 * @param {{groundAt(x:number,z:number):number, waterAt(x:number,z:number):number, col:{blocked(x:number,z:number,big?:boolean):boolean}}} W
 * @param {{x:number, z:number, r:number}[]} things  what is worth stopping for: within r m of one, she is there
 * @param {{x:number, z:number}} from  where the game begins (what is reached is reached from here)
 * @param {{half:number, cell:number, slope:number, run:number, most:number}} o  the grid's half side (m, round 0, 0), its
 *   cell (m), the steepest rise per metre between two cells, her run (m/s), the seconds past which nothing is counted
 * @returns {{n:number, cell:number, half:number, reach:Uint8Array, secs:Float32Array}}  by cell (row z, column x): whether
 *   she reaches it, and the seconds to the nearest thing (Infinity: none within `most`)
 */
export function density(W, things, from, o) {
  const { half, cell } = o, n = Math.round((2 * half) / cell), N = n * n;
  const at = (i, j) => [-half + (i + 0.5) * cell, -half + (j + 0.5) * cell];
  const h = new Float32Array(N), ok = new Uint8Array(N);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const [x, z] = at(i, j), g = W.groundAt(x, z), c = j * n + i;
      h[c] = g;
      ok[c] = W.waterAt(x, z) <= g && !W.col.blocked(x, z, true) ? 1 : 0;
    }
  const STEP = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  const goes = (c, d, len) => ok[d] && Math.abs(h[d] - h[c]) <= o.slope * cell * len;
  // where she can be: from the start, cell by cell
  const reach = new Uint8Array(N), cellOf = (x, z) => Math.floor((z + half) / cell) * n + Math.floor((x + half) / cell);
  const s0 = cellOf(from.x, from.z), queue = new Int32Array(N);
  let head = 0, tail = 0;
  if (ok[s0]) (reach[s0] = 1), (queue[tail++] = s0);
  while (head < tail) {
    const c = queue[head++], i = c % n, j = (c - i) / n;
    for (const [di, dj, len] of STEP) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= n || b >= n) continue;
      const d = b * n + a;
      if (!reach[d] && goes(c, d, len)) (reach[d] = 1), (queue[tail++] = d);
    }
  }
  // the way to the nearest thing: Dial's buckets (a straight step 10, a slanted one 14), from every thing at once
  const most = Math.ceil((o.most * o.run) / cell) * 10, dist = new Int32Array(N).fill(-1), best = new Int32Array(N).fill(2 ** 30);
  const buckets = Array.from({ length: most + 15 }, () => []);
  for (const t of things) {
    const r = Math.max(t.r, cell / 2), i0 = Math.floor((t.x - r + half) / cell), i1 = Math.floor((t.x + r + half) / cell), j0 = Math.floor((t.z - r + half) / cell), j1 = Math.floor((t.z + r + half) / cell);
    for (let j = Math.max(0, j0); j <= Math.min(n - 1, j1); j++)
      for (let i = Math.max(0, i0); i <= Math.min(n - 1, i1); i++) {
        const [x, z] = at(i, j), c = j * n + i;
        if (reach[c] && Math.hypot(x - t.x, z - t.z) <= r && best[c] > 0) (best[c] = 0), buckets[0].push(c);
      }
  }
  for (let k = 0; k <= most; k++)
    for (const c of buckets[k]) {
      if (dist[c] >= 0) continue;
      dist[c] = k;
      const i = c % n, j = (c - i) / n;
      for (const [di, dj, len] of STEP) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= n || b >= n) continue;
        const d = b * n + a, nk = k + (len > 1 ? 14 : 10);
        if (dist[d] < 0 && reach[d] && nk < best[d] && nk <= most && goes(c, d, len)) (best[d] = nk), buckets[nk].push(d);
      }
    }
  const secs = new Float32Array(N);
  for (let c = 0; c < N; c++) secs[c] = dist[c] < 0 ? Infinity : ((dist[c] / 10) * cell) / o.run;
  return { n, cell, half, reach, secs };
}
