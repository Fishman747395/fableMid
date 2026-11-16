// The places: the plan's towns, villages, camps, dungeon doors, the portal to Warsaw and МИД's station, each set on
// level dry ground by its point of the plan; then, by rule, what is worth stopping for (side quests, world bosses,
// races, ruins and landmarks, farms, abandoned villages, the rift's oddities, springs, waterfalls), the wrecked cars
// on the roads and the packs of creatures by their lands' tiers.
import { rng } from '../noise.js';
import { DUNGEONS } from '../config/dungeon.js';
import { GEN, STREAM, LAND, LANDS, RIM, WAYS, ROUTE, PLACES, DOORS, PORTAL, STATION, PLACE, POI, WRECKS, PACKS } from '../config/worldgen.js';
import { hypot, sin, cos, TAU } from './det.js';
import { at, cellAt, sample } from './grid.js';

const DRY = new Set([LAND.sea, LAND.rift, LAND.rim]); // nothing stands in these
const dry = (W, c) => !DRY.has(W.land[c]) && !W.stream[c] && !W.lake[c];

/** W.places: the plan's places on the land. at: the plan's point; x, z, y: where it stands; moved: m from the plan's point. */
export function settle(W) {
  const { g } = W, n = g.n, reach = Math.ceil(PLACE.snap / g.cell);
  const list = [
    ...PLACES,
    ...DOORS.map((d, i) => ({ ...d, kind: 'door', n: i + 1, name: DUNGEONS.find(q => q.key === d.key).name, lv: DUNGEONS.find(q => q.key === d.key).lv })),
    { ...PORTAL, kind: 'portal' }, { ...STATION, kind: 'station' },
  ];
  W.places = list.map(pl => {
    const cx = Math.round((pl.at[0] + g.half) / g.cell), cz = Math.round((pl.at[1] + g.half) / g.cell), steep = pl.kind === 'door' ? PLACE.slope * 2 : PLACE.slope; // (a door may stand in a hillside)
    let best = -1, bestD = Infinity;
    for (let dz = -reach; dz <= reach; dz++)
      for (let dx = -reach; dx <= reach; dx++) {
        const ix = cx + dx, iz = cz + dz, d = dx * dx + dz * dz;
        if (ix < 1 || iz < 1 || ix > n - 2 || iz > n - 2 || d >= bestD) continue;
        const c = ix + iz * n;
        if (W.slope[c] <= steep && dry(W, c) && dry(W, c - 1) && dry(W, c + 1) && dry(W, c - n) && dry(W, c + n)) (best = c), (bestD = d);
      }
    if (best < 0) {
      W.issues.push({ what: 'no level dry ground for ' + pl.key, at: pl.at });
      best = cx + cz * n;
    }
    const x = (best % n) * g.cell - g.half, z = Math.floor(best / n) * g.cell - g.half;
    return { ...pl, x, z, y: W.h[best], land: W.land[best], moved: hypot(x - pl.at[0], z - pl.at[1]) };
  });
}

/** W.pois, W.wrecks, W.packs: what the rules lay over the finished land and its ways. */
export function scatter(W, seed) {
  const { g, gc } = W, half = GEN.size / 2;
  const wayFar = (x, z) => at(W.wayFar, gc, x, z), landAt = (x, z) => W.land[cellAt(g, x, z)];
  const lands = LANDS.map((L, id) => id).filter(id => LANDS[id].poi);
  // ---- the side places
  const pois = (W.pois = []), luck = rng(seed ^ STREAM.poi);
  W.rivers.forEach(r => { // a waterfall where a plan's river leaves the rim
    if (r.from >= 0 && W.springs[r.from].fall) pois.push({ kind: 'fall', x: r.pts[0][0], z: r.pts[0][1], land: landAt(r.pts[0][0], r.pts[0][1]) });
  });
  const roadPts = []; // every point of the roads and tracks (not of the railway): a race starts on one
  for (const way of W.ways) if (way.kind !== 'rail' && !way.straight) for (const part of way.parts) for (let i = 0; i < part.pts.length; i += 4) roadPts.push(part.pts[i]);
  const put = (kind, land, count, road, gap, where = null) => { // road: how far from a way it lies, m [from, to]
    for (let tries = 0, done = 0; tries < POI.tries && done < count; tries++) {
      const [x, z] = kind === 'race' ? roadPts[Math.floor(luck() * roadPts.length)] : [(luck() * 2 - 1) * half, (luck() * 2 - 1) * half], c = cellAt(g, x, z);
      if (W.land[c] !== land || (kind !== 'race' && (!dry(W, c) || W.slope[c] > POI.steep))) continue;
      const far = wayFar(x, z);
      if (far < road[0] || far > road[1] || (where && !where(x, z))) continue;
      if (pois.some(q => hypot(q.x - x, q.z - z) < gap) || W.places.some(q => hypot(q.x - x, q.z - z) < POI.town)) continue;
      pois.push({ kind, x, z, land });
      done++;
    }
  };
  for (const id of lands) {
    const [boss, race, quest, mark] = LANDS[id].poi;
    put('boss', id, boss, id === LAND.heart ? POI.road.bossHeart : POI.road.boss, POI.gap);
    put('race', id, race, [0, 1e9], POI.gap);
    put('quest', id, quest, POI.road.quest, POI.gap);
    put('mark', id, mark, POI.road.mark, POI.gap);
  }
  for (const kind of ['farm', 'ghost', 'odd', 'spring'])
    for (const id of lands) put(kind, id, LANDS[id][kind] || 0, POI.road[kind], POI.lesser, kind === 'spring' ? (x, z) => hypot(x, z) - RIM.out < POI.foot : null);

  // ---- no long quiet stretch on the Tract: where nothing lies within POI.near of it for POI.quiet m, a landmark is set
  // by the middle of the stretch (the pass's long climb gets its viewpoints this way)
  const tract = W.ways.find(w => w.id === 'tract').parts.flatMap(part => part.pts), things = () => [...W.places, ...pois];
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

  // ---- the packs: how thick the wild is; a land's kinds, those of the coast only by the sea, those of the foothills by the mountains
  const packs = (W.packs = []), odds = rng(seed ^ STREAM.packs);
  for (let tries = 0; tries < PACKS.tries; tries++) {
    const x = (odds() * 2 - 1) * half, z = (odds() * 2 - 1) * half, pick = odds(), c = cellAt(g, x, z), L = LANDS[W.land[c]];
    if (!L.kinds || !dry(W, c) || W.slope[c] > PACKS.steep) continue;
    if (W.places.some(q => hypot(q.x - x, q.z - z) < (q.kind === 'start' ? PACKS.start : q.kind === 'door' ? PACKS.door : PACKS.town))) continue;
    if (packs.some(q => hypot(q.x - x, q.z - z) < PACKS.gap) || pois.some(q => hypot(q.x - x, q.z - z) < PACKS.poi)) continue;
    const kinds = L.kinds.filter(([, where]) => !where || (where === 'coast' ? W.shore[c] < PACKS.coast : hypot(x, z) - RIM.out < PACKS.foot));
    packs.push({ x, z, land: W.land[c], tier: L.tier, kind: kinds[Math.floor(pick * kinds.length)][0] });
  }
}
/** A number of a grid at a place, for the tools (the heights: W.h on W.g). */
export const heightAt = (W, x, z) => sample(W.h, W.g.n, (x + W.g.half) / W.g.cell, (z + W.g.half) / W.g.cell);
