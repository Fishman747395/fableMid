// Part of the world builder (shared/world.js): the ground as the terrain mesh draws it (groundAt, slopeAt, surfaceAt).
// Each step reads what the steps before it made from the context C and adds what the steps after it need.
import { MESH_STEP, hyp } from './util.js';

// ================= the ground as the terrain mesh draws it =================
export function ground(C) {
  const { DKC, MG, W, deckGrid, inner } = C;
  // heights at the mesh's 4 m grid (kept, they are asked for again and again), the same two triangles a cell as the mesh;
  // the stadium draws its own finer ground, so there it is the exact height
  const GS = MESH_STEP, gcache = new Map();
  const gh = (i, j) => {
    const k = i * 100003 + j;
    let h = gcache.get(k);
    if (h === undefined) {
      if (gcache.size > 250000) gcache.clear();
      h = W.meshHeightAt(i * GS, j * GS);
      gcache.set(k, h);
    }
    return h;
  };
  const tri = (x, z) => {
    const gx = x / GS, gz = z / GS, i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
    if (fx + fz <= 1) {
      const h00 = gh(i, j), sx = (gh(i + 1, j) - h00) / GS, sz = (gh(i, j + 1) - h00) / GS;
      return { h: h00 + sx * GS * fx + sz * GS * fz, sx, sz };
    }
    const h11 = gh(i + 1, j + 1), sx = (h11 - gh(i, j + 1)) / GS, sz = (h11 - gh(i + 1, j)) / GS;
    return { h: h11 - sx * GS * (1 - fx) - sz * GS * (1 - fz), sx, sz };
  };
  W.groundAt = (x, z) => (W.stadium.inside(x, z, 12) ? W.heightAt(x, z) : tri(x, z).h);
  // the slope there: sx, sz — the rise per metre along x and z, s — the steepness (rise per metre straight uphill)
  W.slopeAt = (x, z) => {
    let sx, sz;
    if (W.stadium.inside(x, z, 12)) {
      sx = (W.heightAt(x + 0.5, z) - W.heightAt(x - 0.5, z)) / 1;
      sz = (W.heightAt(x, z + 0.5) - W.heightAt(x, z - 0.5)) / 1;
    } else ({ sx, sz } = tri(x, z));
    return { sx, sz, s: hyp(sx, sz) };
  };
  // the height you stand on: the city's sidewalks are blocks a little higher than the street
  W.surfaceAt = (x, z) => {
    if (Math.abs(x) < W.cityR && Math.abs(z) < W.cityR) {
      const c = MG.cellAt(x, z);
      if (c) {
        const b = c.blk;
        if (b.kind === 'stadium') return W.groundAt(x, z);
        return x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ ? 0.25 : 0;
      }
      if (MG.inside(x, z)) return 0;
    }
    if (Math.max(Math.abs(x), Math.abs(z)) > inner)
      for (let i = 1; i < W.cities.length; i++) {
        const c = W.cities[i];
        if (!c.inside(x, z)) continue;
        return c.grid.blockAt(x, z) ? c.y + 0.25 : c.y;
      }
    return W.groundAt(x, z);
  };
  // ---- bridges, flyovers: the decks of the roads. deckAt — the deck one stands on at (x,z) with the feet at y (the highest
  // deck not higher than y + reach; pad: look this far past its edges too, for the rails); floorAt / standAt — the deck or the ground
  W.deckAt = (x, z, y, reach = 1.6, pad = 0) => {
    if (!deckGrid.size || y === undefined) return null;
    let best = null;
    const l = deckGrid.get(Math.floor(x / DKC) * 10000 + Math.floor(z / DKC));
    if (!l) return null;
    for (const e of l) {
      const rd = W.roads[(e / 100000) | 0], i = e % 100000;
      const a = rd.pts[i], b = rd.pts[i + 1], sx = b[0] - a[0], sz = b[1] - a[1], ll = sx * sx + sz * sz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / ll));
      const L = Math.sqrt(ll), tx = sx / L, tz = sz / L, off = (x - a[0]) * -tz + (z - a[1]) * tx; // + to the left
      if (Math.abs(off) > rd.w / 2 + 0.8 + pad || (t >= 1 && rd.deck[i + 1])) continue;
      // Before this span's start, where the span before it is a deck too, the point is that span's. But only if it is
      // really over that span: past its end as well (the joint's own line, the outer side of a bend) it was nobody's, a
      // slit in the deck one fell through (and the sea's edge took a car on the sea bridge for one off it)
      if (t <= 0 && i > 0 && rd.deck[i - 1]) {
        const p = rd.pts[i - 1], px = a[0] - p[0], pz = a[1] - p[1];
        if ((x - p[0]) * px + (z - p[1]) * pz < px * px + pz * pz) continue;
      }
      const h = rd.hs[i] + (rd.hs[i + 1] - rd.hs[i]) * t;
      if (h > y + reach) continue;
      if (!best || h > best.h) best = { h, off, half: rd.w / 2 + 0.8, tx, tz, rd, i };
    }
    return best;
  };
  // (y: the highest the feet may be: a deck higher than that is over one's head)
  W.floorAt = (x, z, y) => {
    const g = W.groundAt(x, z);
    if (!deckGrid.size || y === undefined) return g;
    const d = W.deckAt(x, z, y, 0);
    return d && d.h > g ? d.h : g;
  };
  W.standAt = (x, z, y) => {
    const g = W.surfaceAt(x, z);
    if (!deckGrid.size || y === undefined) return g;
    const d = W.deckAt(x, z, y, 0);
    return d && d.h > g ? d.h : g;
  };
  Object.assign(C, { gcache });
}
