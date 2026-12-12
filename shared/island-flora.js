// What grows and lies round her feet in the first zone (ROADMAP B5): flowers, clover, ferns, tall grass, bushes,
// pebbles and stones; the wheat of a field and the plants of a crop's rows. Thick along the roads and the paths,
// round the places and the kits, by a field's edge and at the forest's edge, thinner on the open meadow, never bare.
// Not walls: a body goes through them all. They are no part of the Sim's state and nothing of the game asks for
// them but the page, which draws them only near (client/island-flora.js); they live here because where they stand is
// a plain function of the map: the same on every page of a room, and never on a road, in water or on a kit's yard.
//   floraOf(W).cell(ix, iz)   the plants of a square of FLORA.cell m, made when asked for: {n, kind: Uint8Array (a
//                             kind's number in FLORA_KINDS), at: Float32Array (x, z, s: its size, yaw, a plant
//                             each), own: Float32Array (0..1: its own number: who is seen from furthest; the
//                             plants lie in the order of it, the furthest-seen first)}
// A place of the grid has its own stream of numbers (the forest's way): the same plants whatever square asks.
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { FLORA, KITS } from './config/kits.js';
import { LANDS, BIOME } from './config/worldgen.js';
import { hash2, rng, makeNoise } from './noise.js';
import { pavedAt } from './hope-town.js';

const SALT = 0x3c6ef372; // the plants' own stream of numbers
const TAU = 6.283185307179586;
/** The kinds of plants, in the order of their numbers (the models: tools/blender/zone-kit.py). */
export const FLORA_KINDS = ['grass-tall', 'grass-wispy', 'flower-a', 'flower-b', 'daisy', 'buttercup', 'poppy', 'pink', 'violet', 'clover', 'fern', 'plant', 'rosette', 'bush', 'bush-red', 'pebble', 'pebble-b', 'stone', 'mushroom', 'wheat', 'bed-red', 'bed-gold', 'bed-blue', 'crop', 'cabbage', 'bush-big', 'tuft'];
/** A kind drawn with another kind's model, at its own size: a hedge's big bushes, a low tuft of the meadow. */
export const FLORA_ALIAS = { 'bush-big': 'bush', tuft: 'grass-tall' };
const N = Object.fromEntries(FLORA_KINDS.map((k, i) => [k, i]));
// a kind's own size (times FLORA.size), and how near a road's carriageway it may stand, m
const SIZE = { 'bush-big': [1.15, 1.75], tuft: [0.3, 0.52], 'bed-red': [0.9, 1.2], 'bed-gold': [0.9, 1.2], 'bed-blue': [0.9, 1.2], crop: [0.95, 1.25], cabbage: [0.9, 1.2], bush: [0.6, 1.1], 'bush-red': [0.6, 1.05], stone: [0.4, 1.2], pebble: [0.5, 1.25], 'pebble-b': [0.5, 1.25], wheat: [1.0, 1.35], fern: [1.4, 2.6], mushroom: [0.7, 1.5], 'grass-tall': [0.5, 0.88], 'grass-wispy': [0.55, 0.95] };
const BIG = new Set([N.bush, N['bush-red'], N['bush-big'], N.stone]);
// what grows on a kit's ground (W.dress.at): a flower bed's clumps in a `bloom`, wild flowers in a `glade`, pebbles and a dry tuft on trodden
// earth and between a square's setts, mushrooms and ferns in a `shroom`; none on ash and tilled soil; a field's own
const ON = {
  bloom: { thick: 0.95, mix: [['bed-red', 4], ['bed-gold', 4], ['bed-blue', 3], ['daisy', 2], ['buttercup', 2], ['pink', 1.5], ['violet', 1.5], ['flower-a', 1], ['flower-b', 1], ['clover', 1.5]] },
  glade: { thick: 0.6, mix: [['daisy', 4], ['buttercup', 4], ['violet', 2.5], ['pink', 2], ['clover', 3], ['fern', 2], ['grass-tall', 3], ['flower-a', 1], ['flower-b', 1]] },
  shroom: { thick: 0.7, mix: [['mushroom', 5], ['fern', 5], ['rosette', 2], ['clover', 2]] },
  lush: { thick: 0.55, mix: [['clover', 5], ['tuft', 6], ['grass-tall', 3], ['daisy', 2], ['plant', 1.5], ['violet', 1], ['fern', 1]] }, // (the meadow's deeper swards)
  sun: { thick: 0.42, mix: [['grass-wispy', 2], ['tuft', 5], ['buttercup', 5], ['flower-b', 1.5], ['daisy', 2], ['poppy', 1], ['pebble', 0.6]] }, // (its sunnier, drier ones)
  buttercups: { thick: 0.8, mix: [['buttercup', 10], ['tuft', 2], ['daisy', 1], ['flower-b', 0.6]] },
  daisies: { thick: 0.8, mix: [['daisy', 10], ['tuft', 2], ['clover', 1.5], ['pink', 0.6]] },
  scrub: { thick: 0.5, mix: [['bush-big', 3], ['bush', 4], ['bush-red', 0.6], ['fern', 2.5], ['grass-tall', 3], ['plant', 1.5], ['flower-a', 1], ['daisy', 1]] }, // (a copse's edge, a hedge under its trees)
  sand: { thick: 0.09, mix: [['grass-wispy', 6], ['tuft', 3], ['pebble', 3], ['pebble-b', 2], ['stone', 0.5]] }, // (the beach: tufts of dune grass and pebbles, no meadow on the sand)
  trod: { thick: 0.09, mix: [['pebble', 3], ['pebble-b', 2], ['grass-wispy', 2.5], ['stone', 0.5]] },
  earth: { thick: 0.085, mix: [['pebble', 4], ['pebble-b', 3], ['grass-wispy', 1.6], ['stone', 0.35]] },
  cobble: { thick: 0.03, mix: [['pebble', 3], ['pebble-b', 2], ['grass-wispy', 2]] },
  // a glen's banks (tall feathery grass, ferns and flowers, thick) and its stream's bed (pebbles and stones): glen-kits.js
  glen: { thick: 0.55, mix: [['grass-wispy', 7], ['grass-tall', 5], ['fern', 4], ['daisy', 3], ['buttercup', 2], ['violet', 2.5], ['pink', 2], ['flower-a', 2], ['flower-b', 2], ['clover', 1.5], ['bush', 0.7], ['rosette', 1], ['stone', 0.5]] },
  creek: { thick: 0.34, mix: [['pebble', 5], ['pebble-b', 4], ['stone', 2.2], ['grass-wispy', 1.2], ['rosette', 0.6]] },
};
// a field's crop, by the field's own number: what its rows are made of; a flowering field's flowers
const CROPS = ['crop', 'cabbage', 'crop', 'grass-tall'];
const BLOOM = { rape: ['buttercup', 'buttercup', 'flower-b'], flax: ['violet', 'violet', 'pink'] };
const ROWS = new Set(['wheat', 'crop', 'rape', 'flax']); // (the fields whose plants stand in its rows; a mown one, `hay`, has none)

/** The plants of a map. @param W  the island (shared/island.js buildIsland) */
export function floraOf(W) {
  const C = FLORA.cell, step = FLORA.step, per = Math.round(C / step), G = W.island, g = G.g, last = g.n - 1, cells = new Map();
  const drift = makeNoise(W.seed * 31 + 77), patch = makeNoise(W.seed * 31 + 78);
  const cellOf = (x, z) => Math.max(0, Math.min(last, Math.round((x + g.half) / g.cell))) + Math.max(0, Math.min(last, Math.round((z + g.half) / g.cell))) * g.n;
  const sandAt = (x, z) => G.biome[cellOf(x, z)] === BIOME.beach; // (the generator's beach: the ground's sand, island-ground.js)
  const landAt = (x, z) => LANDS[G.land[Math.max(0, Math.min(last, Math.round((x + g.half) / g.cell))) + Math.max(0, Math.min(last, Math.round((z + g.half) / g.cell))) * g.n]].key;
  // a mix as a ladder of shares: [[kind's number, the share up to it]]
  const ladder = mix => {
    const sum = mix.reduce((n, q) => n + q[1], 0);
    let up = 0;
    return mix.map(([kind, share]) => [N[kind], (up += share / sum)]);
  };
  const MIX = {}, on = {};
  for (const land in FLORA.lands) MIX[land] = { thick: FLORA.lands[land].thick, open: ladder(FLORA.lands[land].open), edge: ladder(FLORA.lands[land].edge), wood: ladder(FLORA.lands[land].wood) };
  for (const kind in ON) on[kind] = { thick: ON[kind].thick, mix: ladder(ON[kind].mix) };
  const pick = (mix, roll) => {
    for (const [kind, up] of mix) if (roll < up) return kind;
    return mix[mix.length - 1][0];
  };

  const make = (ix, iz) => {
    const x0 = ix * C, z0 = iz * C, out = [];
    // (a square with none of the dressed lands at its corners and its middle has no plants: most of the island)
    const lands = [[0, 0], [C, 0], [0, C], [C, C], [C / 2, C / 2]].map(([a, b]) => landAt(x0 + a, z0 + b));
    if (!lands.some(l => MIX[l]) || Math.abs(x0) > W.edge || Math.abs(z0) > W.edge) return null;
    // what the square has near it, asked once: a road, water, a kit's ground, walls
    const mid = [x0 + C / 2, z0 + C / 2], reach = C * 0.71 + FLORA.near;
    const road = !!W.roadNear(mid[0], mid[1], reach + 12), dressed = W.dress.by(mid[0], mid[1], reach) < reach;
    let wet = false;
    for (const [a, b] of [[0, 0], [C, 0], [0, C], [C, C], [C / 2, C / 2]]) wet = wet || W.waterAt(x0 + a, z0 + b) > W.heightAt(x0 + a, z0 + b) - 2.6;
    const boxes = [];
    W.solids.near(x0 - 4, z0 - 4, x0 + C + 4, z0 + C + 4, b => void (b.small && !b.kit && b.maxX - b.minX < 1.5 ? 0 : boxes.push(b))); // (a tree's trunk and a board's post: plants stand right by them; a kit's barrel is its wall)
    const put = (x, z, kind, R) => {
      const S = SIZE[FLORA_KINDS[kind]] || [1, 1], s = (FLORA.size[0] + (FLORA.size[1] - FLORA.size[0]) * R()) * (S[0] + (S[1] - S[0]) * R());
      out.push([x, z, s, R() * TAU, kind, R()]);
    };
    // (the town's paving is bare: town.js, client/town-view.js)
    const T = W.town, paved = T && Math.hypot(mid[0] - T.x, mid[1] - T.z) < T.r + C ? (x, z) => (x - T.x) * (x - T.x) + (z - T.z) * (z - T.z) < T.r * T.r : null;
    // (and the town of Hope's streets, pavements and square: hope-town.js)
    const H = W.hopeTown, hope = H && Math.hypot(mid[0] - H.x, mid[1] - H.z) < H.r + 40 + C ? (x, z) => pavedAt(H, x, z) : null;
    const O = W.atown, old = O && Math.hypot(mid[0] - O.x, mid[1] - O.z) < O.r + C ? (x, z) => O.paved(x, z, 0.3) : null;
    for (let i = 0; i < per; i++)
      for (let j = 0; j < per; j++) {
        const gi = ix * per + i, gj = iz * per + j, R = rng(((hash2(gi, gj, W.seed * 31 + 61) * 4294967296) | 0) ^ SALT);
        const x = (gi + 0.5 + (R() - 0.5) * 0.9) * step, z = (gj + 0.5 + (R() - 0.5) * 0.9) * step, roll = R(), which = R();
        const land = MIX[landAt(x, z)];
        if (!land || (paved && paved(x, z)) || (hope && hope(x, z)) || (old && old(x, z)) || (W.infra && W.infra.paved(x, z, 0.2))) continue; // (…; the infrastructure's laid ground: infra.js)
        let laid = (dressed ? W.dress.at(x, z) : null) || (sandAt(x, z) ? 'sand' : null);
        if (laid === 'scrub' && sandAt(x, z)) laid = 'sand'; // (no hedge's bushes on the beach)
        if (ROWS.has(laid)) continue; // (a field's own plants: below)
        if (laid && !on[laid]) continue; // (ash, tilled soil, a mown field: bare)
        if (wet) {
          const h = W.heightAt(x, z);
          if (W.waterAt(x, z) > h - 0.25) continue; // (water)
          // (the sand by the sea: bare where the waves reach, tufts of dune grass and pebbles higher up)
          if (h < 2.2 && W.seaAt(x - 40, z) | W.seaAt(x + 40, z) | W.seaAt(x, z - 40) | W.seaAt(x, z + 40)) {
            if (h < W.sea + FLORA.dune) continue;
            laid = 'sand';
          }
        }
        let edge = false, far = Infinity;
        if (road) {
          const by = W.roadNear(x, z, FLORA.near + 8);
          if (by) {
            far = by.edge;
            if (far < 0.9) continue;
            edge = far < FLORA.near;
          }
        }
        let inWall = false;
        for (const b of boxes) {
          const dx = Math.max(b.minX - x, 0, x - b.maxX), dz = Math.max(b.minZ - z, 0, z - b.maxZ);
          if (dx + dz === 0) inWall = true;
          else if (dx * dx + dz * dz < 12) edge = true;
        }
        if (inWall) continue;
        const wood = W.biomeW(x, z).forest;
        if (!laid && dressed && W.dress.by(x, z, FLORA.near * 0.6) < FLORA.near * 0.6) edge = true;
        if (wood > 0.12 && wood <= 0.5) edge = true; // (the forest's edge)
        const where = laid ? on[laid] : null, mix = where ? where.mix : wood > 0.5 ? land.wood : edge ? land.edge : land.open;
        // (drifts: the ground is thicker here and thinner there, and a drift is mostly of one kind)
        const n = 0.5 + 0.5 * patch(x / 11, z / 11), thick = (where ? where.thick : wood > 0.5 ? land.thick[2] : edge ? land.thick[1] : land.thick[0]) * (where ? 1 : 0.25 + 1.5 * n * n);
        if (roll >= thick) continue;
        const kind = pick(mix, (which * 0.5 + (0.5 + 0.5 * drift(x / 13, z / 13)) * 0.9) % 1);
        if (BIG.has(kind) && far < 3) continue; // (a bush stands back from the carriageway)
        put(x, z, kind, R);
      }
    // the fields of this square: wheat in tufts, a crop's plants along its rows (the rows the page draws: island-dress.js)
    if (dressed)
      for (const p of W.dress.cell(Math.floor(mid[0] / KITS.cell), Math.floor(mid[1] / KITS.cell))) {
        if (p.t !== 'rect' || !ROWS.has(p.kind) || p.x1 < x0 || p.x0 > x0 + C || p.z1 < z0 || p.z0 > z0 + C) continue;
        const along = p.rows === 'x', [da, db] = p.kind === 'wheat' ? FLORA.wheat : p.kind === 'crop' ? FLORA.crop : FLORA.bloom; // (da: along a row, db: from row to row)
        const u0 = along ? p.x0 : p.z0, u1 = along ? p.x1 : p.z1, v0 = along ? p.z0 : p.x0, v1 = along ? p.z1 : p.x1, c0 = along ? x0 : z0, d0 = along ? z0 : x0;
        for (let b = Math.ceil((Math.max(v0 + 0.5, d0) - db / 2) / db); (b + 0.5) * db < Math.min(v1 - 0.5, d0 + C); b++)
          for (let a = Math.ceil(Math.max(u0 + 0.5, c0) / da); a * da < Math.min(u1 - 0.5, c0 + C); a++) {
            const R = rng(((hash2(a, b, W.seed * 31 + 62) * 4294967296) | 0) ^ SALT), u = a * da + (R() - 0.5) * da * 0.5, v = (b + 0.5) * db + (R() - 0.5) * db * (p.kind === 'wheat' ? 0.6 : 0.12);
            const kind = p.kind === 'wheat' ? N.wheat : BLOOM[p.kind] ? N[BLOOM[p.kind][Math.floor(R() * 3)]] : N[CROPS[Math.floor(hash2(Math.round(p.x0), Math.round(p.z0), W.seed * 31 + 63) * CROPS.length)]];
            put(along ? u : v, along ? v : u, kind, R);
          }
      }
    if (!out.length) return null;
    out.sort((p, q) => q[5] - p[5]);
    const n = out.length, kind = new Uint8Array(n), at = new Float32Array(n * 4), own = new Float32Array(n);
    out.forEach((p, i) => {
      at.set(p.slice(0, 4), i * 4);
      kind[i] = p[4];
      own[i] = p[5];
    });
    return { n, kind, at, own };
  };
  const NONE = Object.freeze({ n: 0, kind: new Uint8Array(0), at: new Float32Array(0), own: new Float32Array(0) });
  return {
    cell(ix, iz) {
      const key = ix * 8192 + iz;
      let c = cells.get(key);
      if (c === undefined) {
        if (cells.size > 6000) cells.clear();
        cells.set(key, (c = make(ix, iz) || NONE));
      }
      return c;
    },
  };
}
