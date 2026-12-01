// The places: the plan's towns, villages, posts, the mine's door and the dungeons' doors, each set on level dry ground
// by its point of the plan (a town's footprint levelled round it); then, by rule, what is worth stopping for (side quests, world bosses, races, ruins and
// landmarks, farms, abandoned villages, the rift's oddities, springs), the wrecked cars on the roads and the packs of
// creatures by their lands' tiers.
import { rng } from '../noise.js';
import { DUNGEONS } from '../config/dungeon.js';
import { GEN, STREAM, LAND, LANDS, BIOME, RIM, WAYS, ROUTE, PLACES, DOORS, PLACE, POI, WRECKS, PACKS, WAY_LIST, STOPS, fromMid } from '../config/worldgen.js';
import { SETTLEMENTS, HAMLET } from '../config/settlements.js';
import { beastOf } from '../subs.js';
import { hypot, sin, cos, TAU } from './det.js';
import { at, cellAt, sample } from './grid.js';

const DRY = new Set([LAND.sea, LAND.rift, LAND.rim, LAND.ridge]); // nothing stands in these
const dry = (W, c) => !DRY.has(W.land[c]) && !W.lake[c];

/** W.places: the plan's places on the land. at: the plan's point; x, z, y: where it stands; moved: m from the plan's point. */
export function settle(W) {
  const { g } = W, n = g.n, reach = Math.ceil(PLACE.snap / g.cell);
  /** @type {any[]} */
  const list = [
    ...PLACES,
    ...DOORS.map((d, i) => ({ ...d, kind: 'door', n: i + 1, name: DUNGEONS.find(q => q.key === d.key).name, lv: DUNGEONS.find(q => q.key === d.key).lv })),
  ];
  W.places = list.map(pl => {
    const cx = Math.round((pl.at[0] + g.half) / g.cell), cz = Math.round((pl.at[1] + g.half) / g.cell), steep = pl.kind === 'door' || pl.kind === 'pit' ? PLACE.slope * 2 : PLACE.slope; // (a door may stand in a hillside)
    let best = -1, bestD = Infinity;
    for (let dz = -reach; dz <= reach; dz++)
      for (let dx = -reach; dx <= reach; dx++) {
        const ix = cx + dx, iz = cz + dz, d = dx * dx + dz * dz;
        if (ix < 1 || iz < 1 || ix > n - 2 || iz > n - 2 || d >= bestD) continue;
        const c = ix + iz * n;
        if (pl.shore && (W.shore[c] < pl.shore[0] || W.shore[c] > pl.shore[1])) continue; // (a port: by the sea)
        if (W.slope[c] <= steep && dry(W, c) && dry(W, c - 1) && dry(W, c + 1) && dry(W, c - n) && dry(W, c + n)) (best = c), (bestD = d);
      }
    if (best < 0) {
      W.issues.push({ what: 'no level dry ground for ' + pl.key, at: pl.at });
      best = cx + cz * n;
    }
    const x = (best % n) * g.cell - g.half, z = Math.floor(best / n) * g.cell - g.half;
    if (pl.flat) levelLot(W, best, pl.flat);
    return { ...pl, x, z, y: W.h[best], land: W.land[best], moved: hypot(x - pl.at[0], z - pl.at[1]) };
  });
  settleHamlets(W);
}

/**
 * A town's footprint: the dry land within `r` m of the cell `c` brought to one height (the mean of what lay there),
 * meeting the land over PLACE.fade m past it; the slopes there are measured anew. The sea and a lake are left as they are.
 */
function levelLot(W, c, r) {
  const { g, h } = W, n = g.n, cx = c % n, cz = (c - cx) / n, reach = Math.ceil((r + PLACE.fade) / g.cell) + 1, cells = [];
  let sum = 0, count = 0;
  for (let iz = Math.max(1, cz - reach); iz <= Math.min(n - 2, cz + reach); iz++)
    for (let ix = Math.max(1, cx - reach); ix <= Math.min(n - 2, cx + reach); ix++) {
      const i = ix + iz * n, d = hypot(ix - cx, iz - cz) * g.cell;
      if (d >= r + PLACE.fade || !dry(W, i)) continue;
      cells.push(i, d);
      if (d < r) (sum += h[i]), count++;
    }
  const y = sum / count;
  for (let k = 0; k < cells.length; k += 2) {
    const i = cells[k], t = Math.max(0, (cells[k + 1] - r) / PLACE.fade), share = 1 - t * t * (3 - 2 * t);
    W.level[i] = h[i] = h[i] + (y - h[i]) * share;
  }
  for (let iz = Math.max(1, cz - reach - 1); iz <= Math.min(n - 2, cz + reach + 1); iz++)
    for (let ix = Math.max(1, cx - reach - 1); ix <= Math.min(n - 2, cx + reach + 1); ix++) {
      const i = ix + iz * n;
      W.slope[i] = hypot((h[i + 1] - h[i - 1]) / (2 * g.cell), (h[i + n] - h[i - n]) / (2 * g.cell));
    }
}

/**
 * W.hamlets: the zone's settlements (config/settlements.js SETTLEMENTS), each on level dry ground of its land within
 * HAMLET.snap m of its plan point, the best for its want, HAMLET.apart m from every place and every hamlet before it:
 * {key, name, face, at, x, z, y, land, taken?}. One that finds no such ground is not laid (no issue: a hamlet is the
 * zone's dress, not the plan's). After the places, before the ways (a hamlet no way reaches gets a side road).
 */
export function settleHamlets(W) {
  const { g } = W, n = g.n, H = HAMLET, step = 2, reach = Math.ceil(H.snap / g.cell);
  const cellOf = (x, z) => Math.max(0, Math.min(n - 1, Math.round((x + g.half) / g.cell))) + Math.max(0, Math.min(n - 1, Math.round((z + g.half) / g.cell))) * n;
  const tract = WAY_LIST.filter(w => w.kind === 'tract' && !w.straight).map(w => w.pts);
  const offTract = (x, z) => {
    let best = Infinity;
    for (const pts of tract)
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, hypot(x - ax - dx * t, z - az - dz * t));
      }
    return best;
  };
  // (the samples round a cell: on each ring, 12 of them)
  const round = (x, z, f) => {
    for (const r of H.ring) for (let k = 0; k < 12; k++) f(cellOf(x + sin((k * TAU) / 12) * r, z + cos((k * TAU) / 12) * r), r);
  };
  const EDGE = 0.3 * 255; // (the generator's forest map: half forest at this, island.js ISLE.forest.edge)
  // what a cell's want costs: 0 at best, more the worse
  const WANT = {
    edge: (c, x, z) => {
      let wood = 0, all = 0;
      round(x, z, (q, r) => r < 500 && (all++, (wood += W.forest[q] > EDGE ? 1 : 0)));
      return W.forest[c] > EDGE / 2 ? 9 : Math.abs(wood / all - 0.45) * 2;
    },
    open: (c, x, z) => {
      let wood = 0, all = 0;
      round(x, z, q => (all++, (wood += W.forest[q] > EDGE ? 1 : 0)));
      return (wood / all) * 2 + (W.forest[c] > EDGE / 2 ? 9 : 0) + (W.shore[c] < 320 ? 3 : 0); // (a meadow, not a beach)
    },
    hill: (c, x, z) => {
      let sum = 0, all = 0;
      round(x, z, (q, r) => r > 200 && (all++, (sum += W.h[q])));
      return Math.max(-2, -(W.h[c] - sum / all) / 12);
    },
    rocks: (c, x, z) => {
      let most = 0;
      round(x, z, (q, r) => r < 500 && (most = Math.max(most, W.slope[q])));
      return Math.max(0, 0.45 - most) * 4;
    },
    border: (c, x, z) => {
      let by = 0;
      round(x, z, q => (by += W.land[q] !== W.land[c] && W.land[q] !== LAND.sea ? 1 : 0));
      return by ? 0 : 1.5;
    },
    shore: c => (W.shore[c] < 40 ? 9 : Math.abs(W.shore[c] - 140) / 140),
    road: (c, x, z) => Math.max(0, offTract(x, z) - 110) / 150,
  };
  W.hamlets = [];
  for (const h of SETTLEMENTS) {
    const land = LAND[h.land], cx = Math.round((h.at[0] + g.half) / g.cell), cz = Math.round((h.at[1] + g.half) / g.cell);
    let best = -1, cost = Infinity;
    for (let dz = -reach; dz <= reach; dz += step)
      for (let dx = -reach; dx <= reach; dx += step) {
        const ix = cx + dx, iz = cz + dz, far = hypot(dx, dz) * g.cell;
        if (ix < 2 || iz < 2 || ix > n - 3 || iz > n - 3 || far > H.snap) continue;
        const c = ix + iz * n;
        if (W.land[c] !== land || W.slope[c] > H.slope || W.slope[c - 1] > H.slope * 1.5 || W.slope[c + 1] > H.slope * 1.5 || W.slope[c - n] > H.slope * 1.5 || W.slope[c + n] > H.slope * 1.5) continue;
        if (!dry(W, c) || !dry(W, c - 2) || !dry(W, c + 2) || !dry(W, c - 2 * n) || !dry(W, c + 2 * n)) continue;
        const x = ix * g.cell - g.half, z = iz * g.cell - g.half;
        if (W.places.some(q => hypot(q.x - x, q.z - z) < H.apart) || W.hamlets.some(q => hypot(q.x - x, q.z - z) < H.apart)) continue;
        const k = far / H.snap + 2 * WANT[h.want](c, x, z);
        if (k < cost) (cost = k), (best = c);
      }
    if (best < 0) continue;
    const x = (best % n) * g.cell - g.half, z = Math.floor(best / n) * g.cell - g.half;
    W.hamlets.push({ key: h.key, name: h.name, face: h.face, kind: h.face, at: [x, z], x, z, y: W.h[best], land: W.land[best], ...(h.taken ? { taken: true } : {}) });
  }
}

/** W.pois, W.wrecks, W.packs: what the rules lay over the finished land and its ways. */
export function scatter(W, seed) {
  const { g, gc } = W, half = GEN.size / 2;
  const wayFar = (x, z) => at(W.wayFar, gc, x, z), landAt = (x, z) => W.land[cellAt(g, x, z)];
  const lands = LANDS.map((L, id) => id).filter(id => LANDS[id].poi);
  // ---- the side places
  const pois = (W.pois = []), luck = rng(seed ^ STREAM.poi), hamlets = W.hamlets || [];
  const roadPts = []; // every point of the roads and tracks (not of the railway): a race starts on one
  for (const way of W.ways) if (way.kind !== 'rail' && way.kind !== 'lane' && !way.straight && !way.hamlet) for (const part of way.parts) for (let i = 0; i < part.pts.length; i += 4) roadPts.push(part.pts[i]);
  const put = (kind, land, count, road, gap, where = null) => { // road: how far from a way it lies, m [from, to]
    for (let tries = 0, done = 0; tries < POI.tries && done < count; tries++) {
      const [x, z] = kind === 'race' ? roadPts[Math.floor(luck() * roadPts.length)] : [(luck() * 2 - 1) * half, (luck() * 2 - 1) * half], c = cellAt(g, x, z);
      if (W.land[c] !== land || (kind !== 'race' && (!dry(W, c) || W.slope[c] > POI.steep))) continue;
      const far = wayFar(x, z);
      if (far < road[0] || far > road[1] || (where && !where(x, z))) continue;
      if (pois.some(q => hypot(q.x - x, q.z - z) < gap) || W.places.some(q => hypot(q.x - x, q.z - z) < POI.town)) continue; // (not off the hamlets: a side place kept off one would shift every one laid after it; on the island a kit keeps off a place)
      pois.push({ kind, x, z, land });
      done++;
    }
  };
  for (const id of lands) {
    const [boss, race, quest, mark] = LANDS[id].poi, B = LANDS[id].boss;
    // (a land's field boss stands at the plan's place: the dry, gentle ground of its land nearest to it; a land the plan gives no place, by the rule)
    let lair = null;
    if (boss && B) {
      const c0 = cellAt(g, B[0], B[1]), n = g.n, reach = Math.ceil(PLACE.snap / g.cell);
      let bd = Infinity;
      for (let dz = -reach; dz <= reach; dz++)
        for (let dx = -reach; dx <= reach; dx++) {
          const ix = (c0 % n) + dx, iz = Math.floor(c0 / n) + dz, c = ix + iz * n, d = dx * dx + dz * dz;
          if (ix < 1 || iz < 1 || ix > n - 2 || iz > n - 2 || d >= bd || W.land[c] !== id || !dry(W, c) || W.slope[c] > POI.steep || at(W.wayFar, gc, ix * g.cell - g.half, iz * g.cell - g.half) < POI.road.boss[0] / 2) continue;
          (bd = d), (lair = { kind: 'boss', x: ix * g.cell - g.half, z: iz * g.cell - g.half, land: id });
        }
    }
    if (lair) pois.push(lair);
    else put('boss', id, boss, id === LAND.heart ? POI.road.bossHeart : POI.road.boss, POI.gap);
    put('race', id, race, [0, 1e9], POI.gap);
    put('quest', id, quest, POI.road.quest, POI.gap);
    put('mark', id, mark, POI.road.mark, POI.gap);
  }
  for (const kind of ['farm', 'ghost', 'odd', 'spring'])
    for (const id of lands) put(kind, id, LANDS[id][kind] || 0, POI.road[kind], POI.lesser, kind === 'spring' ? (x, z) => fromMid(x, z) - RIM.out < POI.foot : null);

  // ---- no long quiet stretch on the Tract: where nothing lies within POI.near of it for POI.quiet m, a landmark is set
  // by the middle of the stretch (the pass's long climb gets its viewpoints this way)
  const tract = tractOf(W), things = () => [...W.places, ...pois];
  for (let round = 0; round < 40; round++) {
    const all = things(), quiet = tract.map(q => !all.some(t => hypot(t.x - q[0], t.z - q[1]) < POI.near));
    let best = 0, at0 = -1;
    for (let i = 0, from = -1; i <= tract.length; i++) {
      if (i < tract.length && quiet[i]) from = from < 0 ? i : from;
      else if (from >= 0) {
        if (i - from > best) (best = i - from), (at0 = (i + from) >> 1);
        from = -1;
      }
    }
    if (at0 < 0 || best * ROUTE.step <= POI.quiet) break;
    let spot = null;
    for (let tries = 0; tries < 60 && !spot; tries++) {
      const r = POI.by[0] + (POI.by[1] - POI.by[0]) * luck(), a = luck() * TAU, x = tract[at0][0] + r * sin(a), z = tract[at0][1] + r * cos(a), c = cellAt(g, x, z);
      if (dry(W, c) && W.slope[c] <= POI.steep && wayFar(x, z) >= POI.by[0] / 2) spot = { kind: 'mark', x, z, land: W.land[c] };
    }
    pois.push(spot || { kind: 'mark', x: tract[at0][0], z: tract[at0][1], land: landAt(tract[at0][0], tract[at0][1]) }); // (no level ground by the road: a viewpoint on it)
  }

  // ---- the wrecked cars on the paved roads: the nearer to МИД, the more of them
  const wrecks = (W.wrecks = []), dice = rng(seed ^ STREAM.wrecks);
  for (const way of W.ways) {
    if (!WAYS[way.kind].paved || way.straight) continue;
    for (const part of way.parts) {
      let run = 0, want = 1000;
      for (let i = 1; i < part.pts.length; i++) {
        const [x, z] = part.pts[i], every = LANDS[landAt(x, z)].wreck;
        run += hypot(x - part.pts[i - 1][0], z - part.pts[i - 1][1]);
        if (!every || run <= want) continue;
        wrecks.push({ x, z, y: part.y[i] });
        run = 0;
        want = every * (WRECKS.vary[0] + WRECKS.vary[1] * dice());
      }
    }
  }

  // ---- the packs: how thick the wild is; a land's kinds, those of the coast only by the sea, those of the foothills on its upland
  const packs = (W.packs = []), odds = rng(seed ^ STREAM.packs);
  for (let tries = 0; tries < PACKS.tries; tries++) {
    const x = (odds() * 2 - 1) * half, z = (odds() * 2 - 1) * half, pick = odds(), c = cellAt(g, x, z), L = LANDS[W.land[c]];
    if (!L.kinds || !dry(W, c) || W.slope[c] > PACKS.steep) continue;
    if (W.places.some(q => hypot(q.x - x, q.z - z) < (q.kind === 'start' ? PACKS.start : q.kind === 'door' ? PACKS.door : PACKS.town))) continue;
    if (packs.some(q => hypot(q.x - x, q.z - z) < PACKS.gap) || pois.some(q => hypot(q.x - x, q.z - z) < PACKS.poi) || hamlets.some(q => hypot(q.x - x, q.z - z) < HAMLET.pack) || (W.stops || []).some(q => hypot(q.x - x, q.z - z) < STOPS.pack)) continue;
    const kinds = L.kinds.filter(([, where]) => !where || (where === 'coast' ? W.shore[c] < PACKS.coast : W.biome[c] === BIOME.high));
    const [kind, , sub] = kinds[Math.floor(pick * kinds.length)];
    packs.push({ x, z, land: W.land[c], tier: beastOf(kind, sub).tier, kind, ...(sub ? { sub } : {}) });
  }
}
/** The Tract's points from the start to its end, every ROUTE.step m: its pieces on the land, in their order (not its bridges). */
export const tractOf = W => W.ways.filter(w => w.kind === 'tract' && !w.straight).flatMap(w => w.parts.flatMap(part => part.pts));
/** A number of a grid at a place, for the tools (the heights: W.h on W.g). */
export const heightAt = (W, x, z) => sample(W.h, W.g.n, (x + W.g.half) / W.g.cell, (z + W.g.half) / W.g.cell);
