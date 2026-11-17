// The island's packs (island.js buildIsland): the generator laid a pack every so far by its rule, of its land's kinds
// and tier (worldgen/places.js: G.packs; config/worldgen.js LANDS, PACKS); here each becomes a place the game's
// creatures stand at (monsters.js place() reads W.packs; the room's herd the same: herd.js), on the land as it is now
// that the roads and the places are in it:
//   - not in a place (W.zoneAt 'village': a town, a camp, a door's clearing), not in water, not on a wall or on steep land;
//   - not by a road (ISLE.packs.clear from its carriageway);
//   - one whose place is taken stands at the free place nearest to it, or is left out.
// A pack's level is its land's (LANDS[].lv): the lands lie in bands by level from the start up to МИД, so within a
// land a pack is the stronger the nearer МИД it stands (between its land's furthest pack and its nearest); in the land
// the game begins in, the further from the start. As far as its tier's band allows (progress.js).
//   W.packs   [{x, z, out: 0, city: its land's key, tier, kind, lv}]
// Plain functions of the generated world: no DOM, no three.js, no Math.random, no clock.
import { ISLE } from './config/island.js';
import { LANDS, fromMid } from './config/worldgen.js';
import { SPECIES } from './config/bestiary.js';
import { levelIn } from './progress.js';
import { hypot } from './worldgen/det.js';

const P = ISLE.packs;

/** Gives the island W its packs. After the map has its roads, places, walls and zones; before the forest (a trunk is no wall to a creature). */
export function packs(W, G) {
  // the land itself, not the mesh (nothing here keeps a square of it)
  const steep = (x, z) => Math.max(Math.abs(W.heightAt(x + 2, z) - W.heightAt(x - 2, z)), Math.abs(W.heightAt(x, z + 2) - W.heightAt(x, z - 2))) / 4;
  const free = (x, z) =>
    Math.abs(x) < W.edge - 60 && Math.abs(z) < W.edge - 60 && !['village', 'water'].includes(W.zoneAt(x, z)) && !W.seaAt(x, z) && W.waterAt(x, z) < W.heightAt(x, z) &&
    W.roadClear(x, z, P.clear) && !W.col.blocked(x, z) && steep(x, z) < P.steep;
  const far = new Map(), near = new Map(); // the furthest from МИД a pack of a land stands, and the nearest
  for (const p of G.packs) far.set(p.land, Math.max(far.get(p.land) || 0, fromMid(p.x, p.z))), near.set(p.land, Math.min(near.get(p.land) ?? Infinity, fromMid(p.x, p.z)));
  // (the land the game begins in: its way leads both ways from the start, so there a pack's level is by how far from the start it stands)
  const first = G.places.find(q => q.kind === 'start').land;
  for (const p of G.packs) if (p.land === first) far.set(-1, Math.max(far.get(-1) || 0, hypot(p.x - W.start.x, p.z - W.start.z)));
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
    const L = LANDS[p.land], tier = SPECIES[p.kind].tier;
    const f = p.land === first ? hypot(at.x - W.start.x, at.z - W.start.z) / (far.get(-1) || 1) : Math.min(1, Math.max(0, (far.get(p.land) - fromMid(at.x, at.z)) / (far.get(p.land) - near.get(p.land) || 1)));
    W.packs.push({ x: at.x, z: at.z, out: 0, city: L.key, tier, kind: p.kind, lv: levelIn(tier, Math.round(L.lv[0] + (L.lv[1] - L.lv[0]) * f)) });
  }
}

const cellOf = (G, x, z) => {
  const g = G.g, last = g.n - 1, ix = Math.max(0, Math.min(last, Math.round((x + g.half) / g.cell))), iz = Math.max(0, Math.min(last, Math.round((z + g.half) / g.cell)));
  return ix + iz * g.n;
};
