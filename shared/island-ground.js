// What the island's ground IS, for whoever draws it (client/island-ground.js: the land round the camera, the far land).
// The Sim asks the island's ground in the old map's words (island.js: W.biomeW, W.biomeAt, W.zoneAt: ten kinds, the
// forest grows by them, the creatures are put by them): those stay as they are. This is the drawing's own question,
// asked of the same generated world (W.island) and changing nothing in it: every land its own ground (GROUNDS), and
// what a place of it is by its height and wetness (its plain ground, its upland, its wet ground).
// Plain functions of the map: no DOM, no three.js, no luck, no clock.
import { LAND, LANDS, BIOME } from './config/worldgen.js';

/** The island's grounds: a picture each (tools/textures/island-ground.py), a colour each (client/island-ground.js). */
export const GROUNDS = ['turf', 'meadow', 'dune', 'canyon', 'moss', 'steppe', 'swamp', 'crust', 'ash', 'marble', 'obsidian', 'granite', 'snow', 'sand'];
const G = Object.fromEntries(GROUNDS.map((k, i) => [k, i]));
/** What a ground is at a place: its plain self, its upland (over its land's `high`), its wet ground (by water). */
export const VARIANT = { plain: 0, high: 1, wet: 2 };
export const VARIANTS = 3;

// The ground of each land, and what its steep sides are (the desert's are red stone, the crater's black glass;
// everywhere else bare granite). The mountains (the half-ring, the ridge, the passes) are granite; МИД's peak and
// the rift are black glass as all the crater's floor is: the darkest ground of the world (the frozen lake: a crust of ice).
const OF_LAND = {
  sea: 'sand', hope: 'turf', meadows: 'meadow', desert: 'dune', woods: 'moss', tundra: 'steppe', ice: 'snow', swamps: 'swamp', pass: 'granite',
  crags: 'marble', isle: 'turf', heart: 'obsidian', rim: 'granite', peak: 'obsidian', rift: 'obsidian', ridge: 'granite',
};
const STEEP = { desert: 'canyon', heart: 'obsidian', rift: 'obsidian', peak: 'obsidian' };
// what the ground is whatever its land (the generator's BIOME); rock is its land's steep side
const OF_BIOME = { [BIOME.beach]: 'sand', [BIOME.snow]: 'snow', [BIOME.salt]: 'crust' };
const VARIANT_OF = { [BIOME.high]: VARIANT.high, [BIOME.wet]: VARIANT.wet };

/**
 * The island's ground, for drawing.
 * @param {any} W  the island (island.js buildIsland)
 * @returns {{
 *   at: (x: number, z: number) => { n: number, id: Uint8Array, w: Float32Array, forest: number },
 *   flat: Uint8Array, steep: Uint8Array, n: number, cell: number, half: number }}
 *   at: the shares of the grounds round a place, by the four cells round it (the colours run into each other): `n`
 *     of them, each `id` (a ground of GROUNDS times VARIANTS, plus its VARIANT) and its share `w` (they add up to 1);
 *     `forest`: how much of the place is under the forest, 0..1 (W.biomeW's). The answer is one thing, written over
 *     at the next question;
 *   flat, steep: the ground (of GROUNDS) of each of the generator's cells (n a side, `cell` m each, the first at
 *     -half): on its level ground, and on its steep sides
 */
export function islandGround(W) {
  const I = W.island, { n, cell, half } = I.g, N = n * n, flat = new Uint8Array(N), steep = new Uint8Array(N), id = new Uint8Array(N);
  for (let c = 0; c < N; c++) {
    const key = LANDS[I.land[c]].key, b = I.biome[c], rock = G[STEEP[key] || 'granite'];
    flat[c] = b === BIOME.rock ? rock : G[OF_BIOME[b] || OF_LAND[key]];
    steep[c] = I.land[c] === LAND.sea ? flat[c] : rock; // (the sea's floor has no rock of its own)
    id[c] = flat[c] * VARIANTS + (VARIANT_OF[b] || 0);
  }
  const last = n - 1, inside = v => (v < 0 ? 0 : v > last ? last : v);
  const out = { n: 0, id: new Uint8Array(4), w: new Float32Array(4), forest: 0 };
  const add = (c, share) => {
    if (share <= 0) return;
    for (let k = 0; k < out.n; k++) if (out.id[k] === id[c]) return void (out.w[k] += share);
    out.id[out.n] = id[c];
    out.w[out.n++] = share;
  };
  const at = (x, z) => {
    const fx = inside((x + half) / cell), fz = inside((z + half) / cell), ix = Math.min(last - 1, Math.floor(fx)), iz = Math.min(last - 1, Math.floor(fz));
    const tx = fx - ix, tz = fz - iz, c = ix + iz * n;
    out.n = 0;
    add(c, (1 - tx) * (1 - tz));
    add(c + 1, tx * (1 - tz));
    add(c + n, (1 - tx) * tz);
    add(c + n + 1, tx * tz);
    out.forest = W.biomeW(x, z).forest || 0;
    return out;
  };
  return { at, flat, steep, n, cell, half };
}
