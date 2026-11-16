// The island's roads in its land (island.js buildIsland): the generator's ways, made lines a car can drive
// (island-ways.js), become the roads the game asks a map for, as the old map answers them (world/roads.js,
// world/new-lands.js, world/ground.js):
//   W.roads               [{id, name, kind, w, closed, pts, tan, len, hs: its height at each point, deck: is it on a
//                         bridge there, bed: is the ground its bed there (1; 0 under a deck), ford: through water
//                         there, paved, rail, mouth: a fallen-in tunnel's dead way in}]
//   W.bedAt(x, z, h)      the land's height h with the roads' beds in it: level across a carriageway and its
//                         shoulders at the road's own height, then a cut's or a bank's slope out to where the land
//                         meets it (island-land.js heightAt asks it: the mesh's triangles follow by themselves)
//   W.deckAt, W.floorAt, W.standAt   the bridges' decks, as on the old map: a car rolls and she walks on a deck;
//                         under it is the ground
//   W.roadNear, W.roadClear          the nearest road; no road's surface within so many metres
//   W.decks               the bridges, for the drawing: {ri, i0, i1, kind: 'river', 'gorge' or 'rift'}
//   W.tunnels             the fallen-in tunnels: {id, name, kind, w, mouths: [{x, z, y, dx, dz: the way in}]}
//   W.street              false: no traffic lives on these roads yet (traffic.js streetLife)
//   W.roadNotes           what of the ways could not be made as it should ({what, at}): a corner left sharp, a way left out
// Plain functions of the generated world: no DOM, no three.js, no Math.random, no clock; only + - * / and square
// roots go into a road's place (the page and its server build the same roads).
import { WAYS } from './config/worldgen.js';
import { ISLE } from './config/island.js';
import { hypot } from './worldgen/det.js';
import { linesOf } from './island-ways.js';

const R = ISLE.roads, RC = 32; // m: the squares the roads' stretches are kept in
const smooth = (a, b, v) => {
  const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a);
  return t * t * (3 - 2 * t);
};

// The rivers' beds under the ways (island-rivers.js; the generator's river is a cell of 20 m, its bridge that long):
// a bridge reaches over the whole bed and `span` m of each bank, so that no abutment stands in the water; a track
// goes through the bed as a ford, `ford` m under the water (a track that comes to a bridge's head over the river is
// a deck there too). Past the bed nothing fords.
function overRivers(W, lines) {
  const V = ISLE.river;
  for (const L of lines)
    for (let i = 0; i < L.x.length; i++) {
      const r = W.riverAt(L.x[i], L.z[i], V.bank + V.span), low = r && L.kind === 'dirt' && L.y[i] < r.wl + V.high;
      if (L.on[i] === 1) continue;
      if (!r || (low && r.d >= r.half)) L.on[i] = 0;
      else if (low) (L.on[i] = 2), (L.y[i] = Math.min(L.y[i], r.wl - V.ford));
      else L.on[i] = W.heightAt(L.x[i], L.z[i]) < L.y[i] - R.sunk ? 1 : 0;
    }
}

/** Gives the map W its roads, from the generated world G (after its ground: island-land.js land). */
export function roads(W, G) {
  const { lines, tunnels, notes } = linesOf(G, W.heightAt);
  overRivers(W, lines);
  W.roadNotes = notes;
  W.street = false;
  W.roads = lines.map(L => {
    const n = L.x.length, pts = L.x.map((x, i) => [x, L.z[i]]), len = [0];
    const tan = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    });
    for (let i = 1; i < n; i++) len.push(len[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    // a bridge begins a point back on the bank, as the old map's do; under it the ground is the land's own, but
    // for its two ends: there the bed comes up to the road (the abutment)
    const on = i => i >= 0 && i < n && L.on[i] === 1, deck = L.on.map((_, i) => on(i) || on(i - 1) || on(i + 1));
    // (a way that ends on a deck over a river, at another way's bridge, has no abutment there: it would stand in the water)
    const wet = i => on(i) && !!W.riverAt(pts[i][0], pts[i][1], ISLE.river.bank), bed = deck.map((d, i) => (d && (deck[i - 1] || (i === 0 && wet(0))) && (deck[i + 1] || (i === n - 1 && wet(i))) ? 0 : 1));
    const ford = L.on.map(v => v === 2);
    return { id: L.id, name: L.name || '', kind: L.kind, w: R.w[L.kind], closed: false, pts, tan, len, hs: L.y, deck, bed, ford, paved: !!WAYS[L.kind].paved, rail: L.kind === 'rail', mouth: !!L.mouth };
  });
  W.tunnels = tunnels.map(t => ({ ...t, w: R.w[t.kind] }));
  W.decks = [];
  W.roads.forEach((rd, ri) => {
    for (let i = 0; i < rd.pts.length; i++) {
      if (!rd.deck[i] || rd.deck[i - 1]) continue;
      let j = i;
      while (rd.deck[j + 1]) j++;
      if (j > i) W.decks.push({ ri, i0: i, i1: j, kind: rd.id === 'bridge' ? 'rift' : rd.id === 'gorge' ? 'gorge' : 'river' });
      i = j;
    }
  });

  // ---- the roads' stretches by squares: those whose bed may reach a square; those that are decks over it
  const beds = new Map(), decks = new Map(), far = R.shoulder + R.reach;
  const add = (grid, a, b, pad, e) => {
    for (let ix = Math.floor((Math.min(a[0], b[0]) - pad) / RC); ix <= Math.floor((Math.max(a[0], b[0]) + pad) / RC); ix++)
      for (let iz = Math.floor((Math.min(a[1], b[1]) - pad) / RC); iz <= Math.floor((Math.max(a[1], b[1]) + pad) / RC); iz++) {
        const key = ix * 4096 + iz;
        let l = grid.get(key);
        if (!l) grid.set(key, (l = []));
        l.push(e);
      }
  };
  W.roads.forEach((rd, ri) => {
    for (let i = 0; i + 1 < rd.pts.length; i++) {
      add(beds, rd.pts[i], rd.pts[i + 1], rd.w / 2 + far, ri * 100000 + i);
      if (rd.deck[i] && rd.deck[i + 1]) add(decks, rd.pts[i], rd.pts[i + 1], rd.w / 2 + 8, ri * 100000 + i);
    }
  });
  const listAt = (grid, x, z) => grid.get(Math.floor(x / RC) * 4096 + Math.floor(z / RC));

  // ---- the beds. A place belongs to the stretch between whose two ends' lines (each across the road at its point,
  // by the road's own way there) it lies: so a road's height is one and the same on both sides of every point of it,
  // in a bend too. Near several roads (a meeting, a hairpin's two legs) each has its say by how near its carriageway
  // is; on a carriageway that road alone.
  const belt = ISLE.cliff.from;
  W.bedAt = (x, z, h) => {
    const l = listAt(beds, x, z);
    if (!l || h >= belt - R.belt[1]) return h;
    const under = 1 - smooth(belt - R.belt[0], belt - R.belt[1], h);
    let sw = 0, sh = 0;
    for (const e of l) {
      const rd = W.roads[(e / 100000) | 0], i = e % 100000, a = rd.pts[i], b = rd.pts[i + 1], ta = rd.tan[i], tb = rd.tan[i + 1];
      let ua = (x - a[0]) * ta[0] + (z - a[1]) * ta[1], ub = (b[0] - x) * tb[0] + (b[1] - z) * tb[1];
      if (ua < 0) {
        if (i > 0) continue;
        ua = 0; // (past the road's own end: its end's)
      }
      if (ub < 0) {
        if (i < rd.pts.length - 2) continue;
        ub = 0;
      }
      const sx = b[0] - a[0], sz = b[1] - a[1], ll = sx * sx + sz * sz || 1, q = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / ll));
      const dx = x - a[0] - sx * q, dz = z - a[1] - sz * q, over = Math.sqrt(dx * dx + dz * dz) - rd.w / 2 - R.shoulder;
      if (over >= R.reach) continue;
      const t = ua + ub > 0 ? ua / (ua + ub) : 0, y = rd.hs[i] + (rd.hs[i + 1] - rd.hs[i]) * t, b0 = rd.bed[i], b1 = rd.bed[i + 1];
      // under a deck the land is its own, but: where it stands over the deck it is cut down to it; and at a deck's
      // end the bank comes up to the road (the abutment: whole for the first half of the stretch, gone by its end)
      const k = (h > y ? 1 : b0 === b1 ? b0 : b0 ? 1 - smooth(0.5, 1, t) : smooth(0, 0.5, t)) * under;
      if (k <= 0) continue;
      let c = y, share = k;
      if (over > 0) {
        c = h > y ? Math.min(h, y + over * R.slope) : Math.max(h, y - over * R.slope);
        share *= 1 - smooth(R.reach * 0.6, R.reach, over);
      }
      // (how near: from the carriageway's edge, so that on a carriageway its own road has all the say)
      const near = Math.max(over + R.shoulder, 0.05), w = share / (near * near);
      sw += w;
      sh += w * share * (c - h);
    }
    return sw > 0 ? h + sh / sw : h;
  };

  // ---- the decks, as the old map's (world/ground.js): the deck one stands on at a place with the feet at y (the
  // highest not higher than y + reach; pad: this far past its edges too, for the rails)
  W.deckAt = (x, z, y, reach = 1.6, pad = 0) => {
    if (y === undefined) return null;
    const l = listAt(decks, x, z);
    if (!l) return null;
    let best = null;
    for (const e of l) {
      const rd = W.roads[(e / 100000) | 0], i = e % 100000, half = rd.w / 2 + R.deck;
      const a = rd.pts[i], b = rd.pts[i + 1], sx = b[0] - a[0], sz = b[1] - a[1], ll = sx * sx + sz * sz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / ll));
      const L = Math.sqrt(ll), tx = sx / L, tz = sz / L, off = (x - a[0]) * -tz + (z - a[1]) * tx; // + to the left
      // (a deck is its stretches and no more: past its last point, and before its first, is the road on its bed)
      if (Math.abs(off) > half + pad || t >= 1 || (t <= 0 && !rd.deck[i - 1])) continue;
      // (before this stretch's start the place is the stretch's before it, if the place is over that one)
      if (t <= 0) {
        const p = rd.pts[i - 1], px = a[0] - p[0], pz = a[1] - p[1];
        if ((x - p[0]) * px + (z - p[1]) * pz < px * px + pz * pz) continue;
      }
      const h = rd.hs[i] + (rd.hs[i + 1] - rd.hs[i]) * t;
      if (h > y + reach) continue;
      if (!best || h > best.h) best = { h, off, half, tx, tz, rd, i };
    }
    return best;
  };
  // (y: the highest the feet may be: a deck higher than that is over one's head)
  W.floorAt = (x, z, y) => {
    const g = W.groundAt(x, z);
    if (y === undefined) return g;
    const d = W.deckAt(x, z, y, 0);
    return d && d.h > g ? d.h : g;
  };
  W.standAt = W.floorAt;

  // ---- the nearest point of any road within r m (null: none): {d, x, z, tx, tz, road, edge: d - road.w / 2}
  // (y: only the roads near that height, not the bridge over one's head)
  W.roadNear = (x, z, r, highwaysOnly = false, y) => {
    let best = null;
    for (let ix = Math.floor((x - r) / RC); ix <= Math.floor((x + r) / RC); ix++)
      for (let iz = Math.floor((z - r) / RC); iz <= Math.floor((z + r) / RC); iz++) {
        const l = beds.get(ix * 4096 + iz);
        if (!l) continue;
        for (const e of l) {
          const rd = W.roads[(e / 100000) | 0], i = e % 100000;
          if (y !== undefined && Math.abs(rd.hs[i] - y) > 5) continue;
          const a = rd.pts[i], b = rd.pts[i + 1], sx = b[0] - a[0], sz = b[1] - a[1], ll = sx * sx + sz * sz || 1;
          const t = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / ll));
          const px = a[0] + sx * t, pz = a[1] + sz * t, d = hypot(x - px, z - pz);
          if (d <= r && (!best || d - rd.w / 2 < best.edge)) {
            const l2 = Math.sqrt(ll);
            best = { d, x: px, z: pz, tx: sx / l2, tz: sz / l2, road: rd, edge: d - rd.w / 2 };
          }
        }
      }
    return best;
  };
  /** No road's surface within `pad` m of a place. */
  W.roadClear = (x, z, pad) => {
    const near = W.roadNear(x, z, pad + 10);
    return !near || near.edge > pad;
  };
}

/**
 * The fallen-in tunnels' mouths are shut: rock across the way where it goes under the mountain, a wall to her, to a
 * car and to a creature (boxes of W.solids, in rows across the way: a wall askew to the map's axes).
 */
export function shutTunnels(W) {
  const M = R.mouth;
  for (const t of W.tunnels)
    for (const m of t.mouths) {
      const half = t.w / 2 + M.wide, step = 1.5;
      for (let back = 0; back < M.thick; back += step)
        for (let side = -half; side <= half; side += step) {
          const x = m.x + m.dx * (back + 1) - m.dz * side, z = m.z + m.dz * (back + 1) + m.dx * side;
          W.solids.add({ minX: x - 1, maxX: x + 1, minZ: z - 1, maxZ: z + 1, small: false });
        }
    }
}

/** A print of a map's roads: two maps with the same print have the same roads (their lines, heights and decks). */
export function roadsPrint(W) {
  let h = 2166136261;
  const mix = v => {
    h ^= Math.round(v * 1000) | 0;
    h = Math.imul(h, 16777619) >>> 0;
  };
  for (const rd of W.roads) {
    mix(rd.pts.length), mix(rd.w);
    for (let i = 0; i < rd.pts.length; i++) mix(rd.pts[i][0]), mix(rd.pts[i][1]), mix(rd.hs[i]), mix(rd.deck[i] ? 1 : 0);
  }
  return W.roads.length + ':' + h.toString(16);
}
