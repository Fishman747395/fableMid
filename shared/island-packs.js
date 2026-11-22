// The island's packs (island.js buildIsland): the generator laid a pack every so far by its rule, of its land's kinds
// and tier (worldgen/places.js: G.packs; config/worldgen.js LANDS, PACKS); here each becomes a place the game's
// creatures stand at (monsters.js place() reads W.packs; the room's herd the same: herd.js), on the land as it is now
// that the roads and the places are in it:
//   - not in a place (W.zoneAt 'village': a town, a camp, a door's clearing), not in water, not on a wall or on steep land;
//   - not by a road (ISLE.packs.clear from its carriageway);
//   - one whose place is taken stands at the free place nearest to it, or is left out.
// A pack's level is its land's (LANDS[].lv): the lands lie in bands by level from the start up to МИД, so within a
// land a pack is the stronger the nearer МИД it stands (between its land's furthest pack and its nearest); in the
// first zone's lands, the further from the start (the way she goes). As far as its tier's band allows (progress.js).
// The generator's packs stand ~800 m apart (PACKS.gap): the first zone's first hour was a run from one to the next
// (tools/pace-bot.js measured it: half of the time running, half waiting for a pack to be back, 3 % fighting). So
// the first zone has two layers of its own over them (zonePacks, after the zone's dress: no camp is laid at their
// homes, they roam between the camps): more packs between the generator's (ISLE.packs.zone), and the young ones round
// the village the game begins in, of levels 1–2, one or two creatures each, the first task's wolves (ISLE.packs.first).
//   W.packs   [{x, z, out: 0, city: its land's key, tier, kind, lv, layer?: 'zone' | 'first', size?}] (the generator's first, in its order)
// Plain functions of the generated world: no DOM, no three.js, no Math.random, no clock.
import { ISLE } from './config/island.js';
import { LANDS, PACKS, BIOME, fromMid } from './config/worldgen.js';
import { SPECIES, MON, WILDS } from './config/bestiary.js';
import { ARRIVE, NPCS } from './config/quests.js';
import { levelIn } from './progress.js';
import { rng } from './noise.js';
import { hypot } from './worldgen/det.js';
import { wallOf } from './island-props.js';

const P = ISLE.packs;

/**
 * The kind that shoots in a pack of `kind` of a land (MON.shooters; monsters.js fill): the land's first kind with a
 * shot that stands anywhere in it, of the pack's own tier (a tier her level has not opened never comes with a pack of
 * one it has); none: the land has no such kind (Южные луга: orcs, skeletons and yetis all strike), or the pack is of it.
 * @returns {{shot?: string}}  the word for the pack
 */
export function shooterOf(L, kind) {
  const k = (L.kinds || []).find(([q, where]) => !where && SPECIES[q].shot && SPECIES[q].tier === SPECIES[kind].tier);
  return k && k[0] !== kind ? { shot: k[0] } : {};
}

// May a pack's home be here? (The land itself, not the mesh: nothing here keeps a square of it.)
const freeOf = W => {
  const steep = (x, z) => Math.max(Math.abs(W.heightAt(x + 2, z) - W.heightAt(x - 2, z)), Math.abs(W.heightAt(x, z + 2) - W.heightAt(x, z - 2))) / 4;
  return (x, z) =>
    Math.abs(x) < W.edge - 60 && Math.abs(z) < W.edge - 60 && !['village', 'water'].includes(W.zoneAt(x, z)) && !W.seaAt(x, z) && W.waterAt(x, z) < W.heightAt(x, z) &&
    W.roadClear(x, z, P.clear) && !W.col.blocked(x, z) && steep(x, z) < P.steep;
};

/**
 * A pack's level by where it stands. In the first zone's lands (ISLE.packs.zone.lands: the way the player goes from
 * the start) by how far from the start: in the land the game begins in from the start to its furthest pack there (its
 * way leads every way from the start), in the next between its nearest pack to the start and its furthest; in another
 * land by how near МИД (between its land's furthest pack and its nearest). Its levels are its land's, as far as its
 * tier's band allows. As the generator laid them: the layers of the first zone follow the same rule.
 */
export function levelsOf(W, G) {
  const first = G.places.find(q => q.kind === 'start').land, zone = new Set(Object.keys(P.zone.lands).map(k => LANDS.findIndex(L => L.key === k)));
  const by = (p, land) => (zone.has(land) ? hypot(p.x - W.start.x, p.z - W.start.z) : -fromMid(p.x, p.z)); // (the further along her way, the more)
  const lo = new Map(), hi = new Map();
  for (const p of G.packs) lo.set(p.land, Math.min(lo.get(p.land) ?? Infinity, by(p, p.land))), hi.set(p.land, Math.max(hi.get(p.land) ?? -Infinity, by(p, p.land)));
  lo.set(first, 0);
  return (land, x, z, tier) => {
    const L = LANDS[land], f = Math.min(1, Math.max(0, (by({ x, z }, land) - lo.get(land)) / (hi.get(land) - lo.get(land) || 1)));
    return levelIn(tier, Math.round(L.lv[0] + (L.lv[1] - L.lv[0]) * f));
  };
}

/** Gives the island W its packs. After the map has its roads, places, walls and zones; before the forest (a trunk is no wall to a creature). */
export function packs(W, G) {
  const free = freeOf(W), levelOf = levelsOf(W, G);
  W.packs = [];
  W.packsLeft = 0; // how many of the generator's packs had no free place near (for the tests)
  for (const p of G.packs) {
    let at = free(p.x, p.z) ? p : null;
    for (let r = P.ring; !at && r <= P.move; r += P.ring)
      for (let k = 0; k < 8 && !at; k++) {
        const x = p.x + [1, 0.7071, 0, -0.7071, -1, -0.7071, 0, 0.7071][k] * r, z = p.z + [0, 0.7071, 1, 0.7071, 0, -0.7071, -1, -0.7071][k] * r;
        if (G.land[cellOf(G, x, z)] === p.land && free(x, z)) at = { x, z };
      }
    if (!at) {
      W.packsLeft++;
      continue;
    }
    const tier = SPECIES[p.kind].tier;
    W.packs.push({ x: at.x, z: at.z, out: 0, city: LANDS[p.land].key, tier, kind: p.kind, ...(p.sub ? { sub: p.sub } : {}), lv: levelOf(p.land, at.x, at.z, tier), ...shooterOf(LANDS[p.land], p.kind) });
  }
}

/**
 * The first zone's own packs, laid over the generator's: the young ones round the village the game begins in, then
 * more between the generator's in the zone's lands (ISLE.packs.first, .zone). After the zone's dress (island-kits.js:
 * a camp or a den stands at a generator's pack's home only) and the lands' own things: a home here keeps its room
 * from their walls. Each from a stream of its own: the generator's packs, and every creature of theirs, are as they were.
 */
export function zonePacks(W, G) {
  const levelOf = levelsOf(W, G), Z = P.zone, F = P.first, free = freeOf(W);
  // (room round a home: no wall within a pack's spread and stroll, no solid thing of a land within its own keep from a
  // pack (they were laid before these packs: ISLE.props.pack); a place's creatures' leash off every place's lot)
  const keep = ISLE.props.pack + 0.5, solid = new Map(), key = (i, k) => i * 4096 + k; // (the solid things by squares of 64 m)
  for (const p of W.props ? W.props.list : []) if (wallOf(W, p)) (solid.get(key(Math.floor(p.x / 64), Math.floor(p.z / 64))) || solid.set(key(Math.floor(p.x / 64), Math.floor(p.z / 64)), []).get(key(Math.floor(p.x / 64), Math.floor(p.z / 64)))).push(p);
  const byThing = (x, z) => {
    for (let i = Math.floor((x - keep) / 64); i <= Math.floor((x + keep) / 64); i++)
      for (let k = Math.floor((z - keep) / 64); k <= Math.floor((z + keep) / 64); k++) for (const p of solid.get(key(i, k)) || []) if (hypot(p.x - x, p.z - z) < keep) return true;
    return false;
  };
  const room = (x, z) => free(x, z) && !W.col.resolve({ x, z }, WILDS.clear + 0.5) && !byThing(x, z); // (a low wall too: a fallen trunk down the slope from it)
  const offSites = (x, z) => W.sites.every(s => hypot(x - s.x, z - s.z) > s.r + ISLE.sites.zone + MON.leash + MON.spread + Z.site);
  const home = W.sites.find(s => s.key === ISLE.start.place); // (the village the game begins in: its young packs' ring is theirs)
  const apart = (x, z, d) => W.packs.every(q => hypot(q.x - x, q.z - z) > d);
  const add = (x, z, kind, layer, size, sub) => {
    const land = G.land[cellOf(G, x, z)], tier = SPECIES[kind].tier;
    W.packs.push({ x, z, out: 0, city: LANDS[land].key, tier, kind, ...(sub ? { sub } : {}), lv: levelOf(land, x, z, tier), layer, ...(size ? { size } : {}), ...shooterOf(LANDS[land], kind) });
  };
  const kindsAt = (L, c) => L.kinds.filter(([, where]) => !where || (where === 'coast' ? G.shore[c] < PACKS.coast : G.biome[c] === BIOME.high));

  // ---- the young ones round the village the game begins in: rings of points round its middle, the one furthest from
  // those taken first (spread all round), none on her way from where she arrives to the elder
  if (home && Object.values(NPCS).some(n => n.at === home.key)) {
    const land = G.land[cellOf(G, home.x, home.z)];
    const S = W.start, ax = S.x + Math.sin(S.yaw) * ARRIVE.far, az = S.z + Math.cos(S.yaw) * ARRIVE.far; // (where she arrives: quests.js begin; the elder stands by the middle)
    const offWay = (x, z) => toSegment(x, z, ax, az, home.x, home.z) > F.way;
    const pts = [];
    for (let r = F.ring[0]; r <= F.ring[1]; r += F.step)
      for (let a = 0, n = Math.round((2 * Math.PI * r) / F.step); a < n; a++) {
        const x = home.x + Math.cos((a / n) * 2 * Math.PI) * r, z = home.z + Math.sin((a / n) * 2 * Math.PI) * r;
        if (G.land[cellOf(G, x, z)] === land && room(x, z) && offSites(x, z) && offWay(x, z) && apart(x, z, F.apart)) pts.push({ x, z });
      }
    const taken = [];
    // (the first: a lone one by her way, seen as she runs to the village: the next task's promise)
    const by = pts.filter(p => toSegment(p.x, p.z, ax, az, home.x, home.z) < F.seen).sort((p, q) => toSegment(p.x, p.z, ax, az, home.x, home.z) - toSegment(q.x, q.z, ax, az, home.x, home.z))[0];
    if (by) taken.push(by);
    // (the others all round the village, each by its own bearing from the first's and at its own distance between the
    // ring's two: the nearest free point to that, apart from those taken)
    const a0 = by ? Math.atan2(by.z - home.z, by.x - home.x) : 0;
    for (let i = 1; i < F.n * 3 && taken.length < F.n; i++) {
      const a = a0 + (i * 2 * Math.PI) / F.n, r = F.ring[0] + ((F.ring[1] - F.ring[0]) * ((i * 3) % F.n)) / (F.n - 1);
      const tx = home.x + Math.cos(a) * r, tz = home.z + Math.sin(a) * r;
      let best = null, bd = Infinity;
      for (const p of pts) {
        const d = hypot(p.x - tx, p.z - tz);
        if (d < bd && taken.every(q => hypot(p.x - q.x, p.z - q.z) > F.apart)) (bd = d), (best = p);
      }
      if (best) taken.push(best);
    }
    taken.forEach((p, i) => add(p.x, p.z, F.kinds[i % F.kinds.length], 'first', i === 0 ? 1 : F.size[i % 2]));
  }

  // ---- the zone's packs: a square of `every` m whose middle is of the zone's lands is tried at `tries` points of it
  // (each land on a grid of its own square: a land's squares are laid all, then the next land's)
  const luck = rng((W.seed ^ 0x9ac5e) >>> 0), keys = Object.keys(Z.lands);
  for (const key of keys) {
    const land = LANDS.findIndex(L => L.key === key), every = Z.lands[key];
    for (let gx = -W.edge; gx < W.edge; gx += every)
      for (let gz = -W.edge; gz < W.edge; gz += every) {
        if (G.land[cellOf(G, gx + every / 2, gz + every / 2)] !== land) continue;
        for (let t = 0; t < Z.tries; t++) {
          const x = gx + luck() * every, z = gz + luck() * every, pick = luck(), c = cellOf(G, x, z), L = LANDS[G.land[c]];
          if (G.land[c] !== land || G.slope[c] > PACKS.steep || !room(x, z) || !offSites(x, z) || !apart(x, z, Z.apart) || (home && hypot(x - home.x, z - home.z) < F.ring[1] + Z.apart / 2)) continue;
          const kinds = kindsAt(L, c), [kind, , sub] = kinds[Math.floor(pick * kinds.length)];
          add(x, z, kind, 'zone', undefined, sub);
          break;
        }
      }
  }
}

// m from (x, z) to the segment a–b
function toSegment(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, len = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len));
  return hypot(x - ax - dx * t, z - az - dz * t);
}

const cellOf = (G, x, z) => {
  const g = G.g, last = g.n - 1, ix = Math.max(0, Math.min(last, Math.round((x + g.half) / g.cell))), iz = Math.max(0, Math.min(last, Math.round((z + g.half) / g.cell)));
  return ix + iz * g.n;
};
