// How a player that is a program finds her way on foot (the pace-bot, tools/lib/pace-bot.js; the autopilot,
// shared/autopilot.js): A* over squares of BOT.cell m, each square asked of the map once (free to stand on, not
// under water, not too steep), the way then straightened to the furthest point a straight line reaches free.
// It only reads the map: no luck, no clock; the same map gives the same ways.
import { HERO } from './config/core.js';
import { SLOPE } from './config/vehicles.js';
import { BOT } from './config/bot.js';
import { isFree } from './map.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const CHUNK = 128; // squares a side of a piece of the map whose squares are known (free or not)
export class Ways {
  /** @param W  the map */
  constructor(W) {
    this.W = W;
    this.chunks = new Map(); // a piece's key → Uint8Array: 0 not asked yet, 1 free, 2 not
  }
  /** Can she stand and walk on the square (i, k)? */
  free(i, k) {
    const ci = Math.floor(i / CHUNK), ck = Math.floor(k / CHUNK), key = ci * 100000 + ck;
    let c = this.chunks.get(key);
    if (!c) this.chunks.set(key, (c = new Uint8Array(CHUNK * CHUNK)));
    const j = (i - ci * CHUNK) + (k - ck * CHUNK) * CHUNK;
    if (!c[j]) c[j] = this.ask(i * BOT.cell, k * BOT.cell) ? 1 : 2;
    return c[j] === 1;
  }
  ask(x, z) {
    const W = this.W;
    if (Math.abs(x) > W.edge - 40 || Math.abs(z) > W.edge - 40) return false;
    const g = W.groundAt(x, z);
    if (W.waterAt(x, z) - g > 0.7 || W.slopeAt(x, z).s > SLOPE.walk * 0.9) return false;
    return isFree(this.W, x, z, HERO.r + 0.35, g);
  }
  /** Is the straight way from a to b free (looked at every metre)? */
  clear(a, b) {
    const d = flat(a, b), n = Math.ceil(d);
    for (let s = 1; s <= n; s++) {
      const x = a.x + ((b.x - a.x) * s) / n, z = a.z + ((b.z - a.z) * s) / n;
      if (!this.free(Math.round(x / BOT.cell), Math.round(z / BOT.cell))) return false;
    }
    return true;
  }
  /** Her way from a to b: points to run through (the first straight way that is free), or null. most: squares looked at. */
  find(a, b, most = 400000) {
    const C = BOT.cell;
    // (a square taken: the free one nearest it; she may stand where her square is not free, by a wall: the way begins
    // at the free one nearest her)
    const near = (i0, k0) => {
      if (this.free(i0, k0)) return [i0, k0];
      for (let r = 1; r < 12; r++)
        for (let di = -r; di <= r; di++)
          for (const dk of [-r, r]) for (const [i, k] of [[i0 + di, k0 + dk], [i0 + dk, k0 + di]]) if (this.free(i, k)) return [i, k];
      return [i0, k0];
    };
    const [si, sk] = near(Math.round(a.x / C), Math.round(a.z / C)), [gi, gk] = near(Math.round(b.x / C), Math.round(b.z / C));
    const key = (i, k) => (i + 6000) * 12000 + (k + 6000);
    const h = (i, k) => {
      const dx = Math.abs(i - gi), dz = Math.abs(k - gk);
      return (dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz)) * C;
    };
    const g = new Map([[key(si, sk), 0]]), came = new Map(), heap = [[h(si, sk), si, sk]];
    const push = e => {
      heap.push(e);
      for (let j = heap.length - 1; j > 0; ) {
        const up = (j - 1) >> 1;
        if (heap[up][0] <= heap[j][0]) break;
        [heap[up], heap[j]] = [heap[j], heap[up]];
        j = up;
      }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let j = 0; ; ) {
          const l = 2 * j + 1, r = l + 1;
          let m = j;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === j) break;
          [heap[m], heap[j]] = [heap[j], heap[m]];
          j = m;
        }
      }
      return top;
    };
    let seen = 0, end = null;
    while (heap.length && seen < most) {
      const [, i, k] = pop(), here = g.get(key(i, k));
      if (i === gi && k === gk) {
        end = [i, k];
        break;
      }
      seen++;
      for (let di = -1; di <= 1; di++)
        for (let dk = -1; dk <= 1; dk++) {
          if (!di && !dk) continue;
          const ni = i + di, nk = k + dk;
          if (!this.free(ni, nk) || (di && dk && (!this.free(i + di, k) || !this.free(i, k + dk)))) continue;
          const nkey = key(ni, nk), cost = here + (di && dk ? Math.SQRT2 : 1) * C;
          if (cost < (g.get(nkey) ?? Infinity)) {
            g.set(nkey, cost);
            came.set(nkey, [i, k]);
            push([cost + h(ni, nk), ni, nk]);
          }
        }
    }
    if (!end) return null;
    const pts = [];
    for (let at = end; at; at = came.get(key(at[0], at[1]))) pts.push({ x: at[0] * C, z: at[1] * C });
    pts.reverse();
    // (straightened: from each point on to the furthest one in a straight free line)
    const way = [];
    for (let i = 0; i < pts.length - 1; ) {
      let j = Math.min(pts.length - 1, i + 80);
      while (j > i + 1 && !this.clear(pts[i], pts[j])) j--;
      way.push(pts[j]);
      i = j;
    }
    if (!way.length) way.push({ x: b.x, z: b.z });
    return way;
  }
}

