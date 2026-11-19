// The settlements' and the quest places' things drawn by code (shared/config/settlements.js SETTLE_THINGS with
// `code`): what the zone's hamlets and the places a side quest sends her to are made of and no pack of models has: a
// house burnt to its walls, a stone chapel with its bell-cote, a bell under a little roof, a low stone wall, a
// palisade, a mine's timbered mouth in its rock, rails, an ore cart, a spoil heap, a pond, a saw-pit, a pile of logs,
// a cave's mouth in a rock, a hero's tomb, a barrow, herbs drying on a frame.
// Made as client/zone-shapes.js makes its own (that file calls these with its own Shape: poly, box, tube, and the
// arrays they fill), so they are drawn by the kits' one material, ONE instanced thing a kind. A shape stands on 0
// with its middle over 0, 0, looking along +z; `near`: its small parts too (none past the near reach). Its wall is no
// bigger than it (tools/zone-test.js measures).
// The page's own numbers: Math.sin here is the picture's, not the Sim's.

const TAU = Math.PI * 2;
// sRGB hex → [r, g, b] bytes as light is counted (as zone-shapes.js)
const lin = hex => [16, 8, 0].map(s => Math.round(255 * Math.pow(((hex >> s) & 255) / 255, 2.2)));
const mixC = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));
// a number of a shape's own, 0..1, the same on every page
const hashOf = i => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// the colours (sRGB)
const C = {
  char: lin(0x3a332d), charLow: lin(0x24201c), soot: lin(0x17130f), ember: lin(0x6b3a22), plaster: lin(0xb9ad98), plasterBurnt: lin(0x6e655a),
  stone: lin(0xb8b0a0), stoneDark: lin(0x857e70), stoneTop: lin(0xcfc8b8), moss: lin(0x6f8a45), roof: lin(0x5e5a58), roofLow: lin(0x47423f),
  wood: lin(0x8a6a48), woodDark: lin(0x5a4330), cut: lin(0xd9b57f), cutDark: lin(0xa47c4e), bark: lin(0x6e5238), log: lin(0x7a5a3a),
  bronze: lin(0xb08a3e), bronzeDark: lin(0x6e5222), iron: lin(0x3d3c3a), steel: lin(0xb9c0c6), rail: lin(0x5b5550), ore: lin(0x6c5f55), copper: lin(0xb0683c),
  rock: lin(0x8f8a80), rockDark: lin(0x6c675e), rockLight: lin(0xaaa498), dark: lin(0x0f0d0b), earth: lin(0x6b5841), spoil: lin(0x8c8478), spoilDark: lin(0x6a645b),
  water: lin(0x3f6470), waterDeep: lin(0x2c4a55), grass: lin(0x7a9a48), grassDark: lin(0x5d7a38), gold: lin(0xd9b24c), white: lin(0xf1ece2),
  herb: lin(0x6f8f43), lavender: lin(0x8a74b0), straw: lin(0xd8bb6c),
};

/** Turns the points made since `from` by `a` round the y axis (x towards -z, as a model turned by yaw), then shifts them by d. */
function yawed(S, from, a, d = [0, 0, 0]) {
  const c = Math.cos(a), s = Math.sin(a);
  for (let i = from; i < S.pos.length / 3; i++) {
    const x = S.pos[i * 3], z = S.pos[i * 3 + 2], nx = S.nor[i * 3], nz = S.nor[i * 3 + 2];
    S.pos[i * 3] = x * c + z * s + d[0];
    S.pos[i * 3 + 1] += d[1];
    S.pos[i * 3 + 2] = -x * s + z * c + d[2];
    S.nor[i * 3] = nx * c + nz * s;
    S.nor[i * 3 + 2] = -nx * s + nz * c;
  }
}
const mark = S => S.pos.length / 3;
/** A heap: a cone of n sides, its foot's radius r (rough by its own numbers), h high, its top's colour and its foot's. */
function heap(S, r, h, n, layer, top, foot, seed, sx = 1, sz = 1) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, rr = r * (0.82 + 0.3 * hashOf(seed + i));
    pts.push([Math.sin(a) * rr * sx, -0.05, Math.cos(a) * rr * sz]);
  }
  const mid = pts.map(([x, , z], i) => [x * 0.55, h * (0.55 + 0.15 * hashOf(seed + 40 + i)), z * 0.55]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    S.poly([pts[i], pts[j], mid[j], mid[i]], layer, [foot, foot, mixC(foot, top, 0.6), mixC(foot, top, 0.6)], 1.4);
    S.poly([mid[i], mid[j], [0, h, 0]], layer, [mixC(foot, top, 0.6), mixC(foot, top, 0.6), top], 1.4);
  }
}
/** A slab: a box between x0..x1, y0..y1, z0..z1 (along the axes), its top's and its foot's colours. */
const slab = (S, x0, x1, y0, y1, z0, z1, layer, top, foot = top, tile = 1.6) => S.box([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], layer, top, foot, 0, tile);

// ---------------------------------------------------------------- the taken village's
// A house burnt to its walls: stone and plaster up to a ragged top, black from the fire, a doorway on its front (+z),
// window holes, charred beams fallen in and leaning, no roof
function houseBurnt(S, near) {
  const X = 3.0, Z = 2.2, T = 0.28, col = y => mixC(C.plasterBurnt, C.char, Math.min(1, y / 2.6));
  // each side: [from, to] along it and the heights at its points (the doorway's gap on the front)
  const sides = [
    { a: [-X, Z], b: [X, Z], cut: [-0.6, 0.6], hs: [2.4, 1.6, 2.9, 3.1, 1.2, 2.6, 2.2] },
    { a: [X, -Z], b: [-X, -Z], hs: [3.0, 2.2, 1.4, 2.5, 3.3, 2.0, 1.7] },
    { a: [X, Z], b: [X, -Z], hs: [2.6, 3.6, 4.2, 3.1, 2.2] },
    { a: [-X, -Z], b: [-X, Z], hs: [1.8, 2.8, 3.9, 2.4, 2.9] },
  ];
  for (const sd of sides) {
    const [ax, az] = sd.a, [bx, bz] = sd.b, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux, n = sd.hs.length - 1;
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * L, t1 = ((i + 1) / n) * L, mid = (t0 + t1) / 2 - L / 2;
      if (sd.cut && mid > sd.cut[0] && mid < sd.cut[1]) continue; // (the doorway)
      const h0 = sd.hs[i], h1 = sd.hs[i + 1], P = (t, y, o) => [ax + ux * t + nx * o, y, az + uz * t + nz * o];
      S.poly([P(t0, 0, T / 2), P(t1, 0, T / 2), P(t1, h1, T / 2), P(t0, h0, T / 2)], '~stone', [col(0), col(0), col(h1), col(h0)], 1.6);
      S.poly([P(t1, 0, -T / 2), P(t0, 0, -T / 2), P(t0, h0, -T / 2), P(t1, h1, -T / 2)], '~stone', [C.char, C.char, C.soot, C.soot], 1.6);
      S.poly([P(t0, h0, T / 2), P(t1, h1, T / 2), P(t1, h1, -T / 2), P(t0, h0, -T / 2)], '~stone', C.charLow, 1.6);
    }
  }
  // the doorway's jambs and a black window hole on each long side
  for (const e of [-1, 1]) slab(S, e * 0.62 - 0.05, e * 0.62 + 0.05, 0, 2.1, Z - 0.16, Z + 0.16, '~planks', C.soot);
  for (const z of [Z + T / 2 + 0.01, -Z - T / 2 - 0.01]) {
    const q = [[-2.1, 0.9, z], [-1.3, 0.9, z], [-1.3, 1.6, z], [-2.1, 1.6, z]];
    S.poly(z > 0 ? q : q.slice().reverse(), 'flat', C.dark);
  }
  // the beams: fallen in, leaning on the walls, one across its top
  S.tube([-2.6, 0.15, 1.6], [1.8, 2.5, -1.9], 0.13, 0.11, 6, '~planks', C.soot, { caps: C.ember });
  S.tube([2.7, 0.1, 1.2], [0.4, 0.2, -1.5], 0.12, 0.1, 6, '~planks', C.charLow);
  S.tube([-2.9, 3.2, 0], [2.9, 3.0, 0.2], 0.12, 0.12, 6, '~planks', C.soot);
  if (!near) return;
  // the gable's stub at one end, ash and rubble inside
  S.poly([[X - 0.05, 3.6, -1.2], [X - 0.05, 3.6, 1.2], [X - 0.05, 4.4, 0]], '~stone', C.char, 1.6);
  for (let i = 0; i < 5; i++) slab(S, -2.2 + i * 1.1, -1.6 + i * 1.1, 0, 0.2 + 0.2 * hashOf(i), -1.4 + hashOf(i + 9), -0.9 + hashOf(i + 9), '~stone', C.charLow, C.soot);
}

// ---------------------------------------------------------------- the abbey's
// A stone chapel: its nave 5 by 7 m, a steep roof, its door on its front (+z) under a round window, a bell-cote over
// the front gable with its bell, a cross on top
function chapel(S, near) {
  const X = 2.5, Z = 3.7, H = 4.2, R = 7.0, E = 0.25;
  const col = y => mixC(C.stoneDark, C.stone, Math.min(1, y / 1.2));
  for (const [ax, az, bx, bz] of [[-X, Z, X, Z], [X, -Z, -X, -Z], [X, Z, X, -Z], [-X, -Z, -X, Z]]) S.poly([[ax, 0, az], [bx, 0, bz], [bx, H, bz], [ax, H, az]], '~stone', [col(0), col(0), col(H), col(H)], 1.8);
  for (const z of [Z, -Z]) S.poly(z > 0 ? [[-X, H, z], [X, H, z], [0, R, z]] : [[X, H, z], [-X, H, z], [0, R, z]], '~stone', [C.stone, C.stone, C.stoneTop], 1.8);
  for (const s of [-1, 1]) {
    const q = [[0, R + 0.1, -Z - E], [0, R + 0.1, Z + E], [s * (X + E), H - 0.2, Z + E], [s * (X + E), H - 0.2, -Z - E]];
    S.poly(s > 0 ? q : [q[1], q[0], q[3], q[2]], '~tiles', [C.roof, C.roof, C.roofLow, C.roofLow], 1.4);
  }
  // its door, the window over it, slits along its sides
  S.poly([[-0.75, 0, Z + 0.02], [0.75, 0, Z + 0.02], [0.75, 2.3, Z + 0.02], [0, 2.75, Z + 0.02], [-0.75, 2.3, Z + 0.02]], '~planks', C.woodDark, 1);
  const win = [];
  for (let i = 0; i < 10; i++) win.push([Math.sin((i / 10) * TAU) * 0.55, 4.9 + Math.cos((i / 10) * TAU) * 0.55, Z + 0.02]);
  S.poly(win.reverse(), 'flat', C.dark);
  for (const x of [X + 0.02, -X - 0.02]) for (const z of [-1.8, 0.4]) S.poly(x > 0 ? [[x, 1.4, z + 0.2], [x, 1.4, z - 0.2], [x, 3.2, z - 0.2], [x, 3.2, z + 0.2]] : [[x, 1.4, z - 0.2], [x, 1.4, z + 0.2], [x, 3.2, z + 0.2], [x, 3.2, z - 0.2]], 'flat', C.dark);
  // the bell-cote: two piers over the front gable, an arch between them, a little roof, the cross
  const z0 = Z - 0.5, top = R + 1.9;
  for (const e of [-1, 1]) slab(S, e * 0.75 - 0.2, e * 0.75 + 0.2, R - 0.6, top, z0 - 0.3, z0 + 0.3, '~stone', C.stoneTop, C.stone);
  slab(S, -0.95, 0.95, top, top + 0.3, z0 - 0.35, z0 + 0.35, '~stone', C.stoneTop);
  for (const s of [-1, 1]) S.poly(s > 0 ? [[0, top + 1.0, z0 - 0.5], [0, top + 1.0, z0 + 0.5], [1.15, top + 0.25, z0 + 0.5], [1.15, top + 0.25, z0 - 0.5]] : [[0, top + 1.0, z0 + 0.5], [0, top + 1.0, z0 - 0.5], [-1.15, top + 0.25, z0 - 0.5], [-1.15, top + 0.25, z0 + 0.5]], '~tiles', C.roof, 1);
  S.box([0, top + 1.55, z0], [0.05, 0.55, 0.05], '~plaster', C.iron, C.iron);
  S.box([0, top + 1.7, z0], [0.28, 0.05, 0.05], '~plaster', C.iron, C.iron);
  S.tube([0, top - 0.05, z0], [0, top - 0.75, z0], 0.12, 0.34, 8, '~plaster', C.bronze, { caps: C.bronzeDark, col0: C.bronzeDark });
  if (!near) return;
  for (const x of [-X - 0.15, X + 0.15]) for (const z of [-Z + 0.4, Z - 0.4]) slab(S, x - 0.22, x + 0.22, 0, 2.4, z - 0.3, z + 0.3, '~stone', C.stone, C.stoneDark);
  S.box([0, 0.08, Z + 0.6], [1.0, 0.08, 0.5], '~stone', C.stoneTop, C.stoneDark);
}

// A bell under a little roof on two posts, its rope down
function bell(S, near) {
  for (const x of [-0.85, 0.85]) S.tube([x, 0, 0], [x, 2.6, 0], 0.1, 0.09, 6, '~planks', C.wood);
  S.tube([-1.05, 2.5, 0], [1.05, 2.5, 0], 0.09, 0.09, 6, '~planks', C.woodDark);
  for (const s of [-1, 1]) S.poly(s > 0 ? [[1.15, 3.2, 0], [-1.15, 3.2, 0], [-1.15, 2.62, 0.55], [1.15, 2.62, 0.55]] : [[-1.15, 3.2, 0], [1.15, 3.2, 0], [1.15, 2.62, -0.55], [-1.15, 2.62, -0.55]], '~planks', C.woodDark, 0.9);
  S.tube([0, 2.42, 0], [0, 1.62, 0], 0.13, 0.4, 10, '~plaster', C.bronze, { caps: C.bronzeDark, col0: C.bronzeDark });
  if (!near) return;
  S.tube([0, 1.66, 0], [0, 1.45, 0], 0.05, 0.06, 5, '~plaster', C.iron);
  S.tube([0.12, 1.7, 0.05], [0.18, 0.5, 0.15], 0.015, 0.015, 4, '~planks', C.straw);
}

// 4 m of a low wall of stone along x: courses darker at its foot, a coping of flat stones, a few stones out of line
function lowWall(S, near) {
  const L = 2.0, T = 0.3, H = 1.75;
  slab(S, -L, L, -0.4, H, -T, T, '~stone', C.stone, C.stoneDark, 1.4);
  slab(S, -L - 0.02, L + 0.02, H, H + 0.22, -T - 0.08, T + 0.08, '~stone', C.stoneTop, C.stone, 1.2);
  if (!near) return;
  for (let i = 0; i < 4; i++) S.box([-1.5 + i, 0.1, (hashOf(i + 3) > 0.5 ? 1 : -1) * (T + 0.08)], [0.2, 0.1, 0.06], '~stone', C.moss, C.moss, hashOf(i) * 0.6, 1);
}

// ---------------------------------------------------------------- the outpost's
// 4 m of a palisade along x: pointed logs side by side, a rail along their back
function palisade(S, near) {
  for (let i = 0; i < 8; i++) {
    const x = -1.75 + i * 0.5, h = 3.0 + 0.45 * hashOf(i + 20), r = 0.23 + 0.03 * hashOf(i + 30);
    S.tube([x, -0.3, 0], [x, h, 0], r, r * 0.95, 7, '~planks', C.log, { col0: C.bark, tile: 1.2 });
    S.tube([x, h, 0], [x, h + 0.55, 0], r * 0.95, 0.01, 7, '~planks', C.cut);
  }
  if (!near) return;
  for (const y of [0.9, 2.3]) S.tube([-2.0, y, -0.3], [2.0, y, -0.3], 0.08, 0.08, 5, '~planks', C.woodDark);
}

// ---------------------------------------------------------------- the mine's
// A rock face with a mine's mouth in it (+z): a dark adit under a frame of timbers, rubble by it
function mineMouth(S, near) {
  rock(S, 2.65, 1.3, 4.3, 70);
  // the frame: two posts and a lintel, out of the rock's face, the dark between them
  const z = 1.32;
  S.poly([[-1.05, 0, z], [1.05, 0, z], [1.05, 2.45, z], [-1.05, 2.45, z]], 'flat', C.dark);
  for (const e of [-1, 1]) S.box([e * 1.18, 1.3, z + 0.12], [0.14, 1.3, 0.14], '~planks', C.wood, C.woodDark, 0, 1);
  S.box([0, 2.62, z + 0.12], [1.45, 0.17, 0.17], '~planks', C.wood, C.wood, 0, 1);
  if (!near) return;
  S.box([0, 3.0, z + 0.2], [0.55, 0.22, 0.04], '~planks', C.cut, C.cut, 0, 0.6); // (its board)
  for (let i = 0; i < 3; i++) S.box([-1.6 + i * 1.5, 0.15, z + 0.5 + 0.4 * hashOf(i)], [0.24, 0.15, 0.2], '~stone', C.rockLight, C.rockDark, hashOf(i + 5), 1);
}
// A lump of rock: a box w by d by h, its corners pushed about, its top bevelled (a mine's, a cave's face)
function rock(S, w, d, h, seed) {
  const j = i => 0.85 + 0.3 * hashOf(seed + i);
  const foot = [[-w * j(1), -0.2, -d * j(2)], [w * j(3), -0.2, -d * j(4)], [w * j(5), -0.2, d], [-w * j(6), -0.2, d]];
  const top = [[-w * 0.7 * j(7), h * j(8), -d * 0.6], [w * 0.75 * j(9), h * 0.9 * j(10), -d * 0.6], [w * 0.8 * j(11), h * 0.85, d * 0.85], [-w * 0.8 * j(12), h * 0.95, d * 0.85]];
  for (let i = 0; i < 4; i++) {
    const k = (i + 1) % 4;
    S.poly([foot[i], foot[k], top[k], top[i]], '~stone', [C.rockDark, C.rockDark, C.rock, C.rock], 2.2);
  }
  S.poly([top[3], top[2], top[1], top[0]], '~stone', C.rockLight, 2.2);
}
// 4 m of a narrow track along z: two rails on sleepers
function rails(S, near) {
  for (const x of [-0.42, 0.42]) S.box([x, 0.12, 0], [0.035, 0.05, 2.0], '~plaster', C.rail, C.iron, 0, 0.8);
  for (let i = 0; i < 7; i++) S.box([0, 0.04, -1.8 + i * 0.6], [0.62, 0.05, 0.1], '~planks', C.woodDark, C.woodDark, 0, 0.8);
  if (near) S.box([0, 0.01, 0], [0.75, 0.012, 2.0], '~stone', C.spoilDark, C.spoilDark, 0, 1);
}
// An ore cart: an iron tub on four wheels, heaped with ore (copper shows in it)
function oreCart(S, near) {
  S.box([0, 0.75, 0], [0.48, 0.32, 0.75], '~plaster', C.iron, C.rail, 0, 0.8);
  heap(S, 0.5, 0.35, 7, '~stone', C.ore, C.ore, 90, 0.9, 1.4);
  const from = mark(S);
  heap(S, 0.2, 0.1, 5, '~stone', C.copper, C.copper, 95);
  yawed(S, from, 0, [0.15, 1.12, 0.2]);
  for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) S.tube([x, 0.24, z], [x * 1.12, 0.24, z], 0.24, 0.24, 9, '~plaster', C.iron, { caps: C.rail });
  if (near) S.tube([0, 0.6, 0.75], [0, 0.65, 1.15], 0.03, 0.03, 4, '~plaster', C.iron);
}
// A heap of spoil from a mine: grey rubble, rough
function spoil(S, near) {
  heap(S, 2.2, 1.6, 11, '~stone', C.spoil, C.spoilDark, 10);
  if (!near) return;
  for (let i = 0; i < 4; i++) {
    const a = hashOf(i + 60) * TAU;
    S.box([Math.sin(a) * 2.3, 0.12, Math.cos(a) * 2.3], [0.2, 0.12, 0.16], '~stone', C.spoil, C.spoilDark, a, 1);
  }
}

// ---------------------------------------------------------------- the herbwife's
// A pond: still dark water in a round of stones and mud (no water of the map: a picture; its rim stops her)
function pond(S, near) {
  const n = 18, rx = 3.7, rz = 2.7, ring = [], inner = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, w = 0.9 + 0.12 * hashOf(i + 100);
    ring.push([Math.sin(a) * rx * w, 0.06, Math.cos(a) * rz * w]);
    inner.push([Math.sin(a) * rx * w * 0.55, 0.04, Math.cos(a) * rz * w * 0.55]);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    S.poly([ring[i], inner[i], inner[j], ring[j]].reverse(), 'flat', C.water);
  }
  S.poly(inner.slice().reverse(), 'flat', C.waterDeep);
  // the mud and the stones of its rim
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, j = (i + 1) % n, o = [ring[i][0] * 1.12, 0.12, ring[i][2] * 1.12], p = [ring[j][0] * 1.12, 0.12, ring[j][2] * 1.12];
    S.poly([o, p, ring[j], ring[i]], '~stone', C.earth, 1.2);
    if (near && i % 2 === 0) S.box([Math.sin(a) * rx * 1.08, 0.12, Math.cos(a) * rz * 1.08], [0.22, 0.12, 0.18], '~stone', C.stone, C.moss, a, 1);
  }
}
// Herbs drying: two posts, a bar, bundles hung from it (green and lavender)
function herbRack(S, near) {
  for (const x of [-0.95, 0.95]) S.tube([x, 0, 0], [x, 1.75, 0], 0.045, 0.04, 5, '~planks', C.wood);
  S.tube([-1.05, 1.68, 0], [1.05, 1.68, 0], 0.03, 0.03, 5, '~planks', C.woodDark);
  for (let i = 0; i < 7; i++) {
    const x = -0.75 + i * 0.25, l = 0.35 + 0.15 * hashOf(i + 70);
    S.box([x, 1.62 - l / 2, 0], [0.07, l / 2, 0.06], '~plaster', i % 3 === 1 ? C.lavender : C.herb, i % 3 === 1 ? C.lavender : C.herb, hashOf(i) * 0.6, 0.5);
    if (near) S.tube([x, 1.68, 0], [x, 1.62, 0], 0.01, 0.01, 3, '~planks', C.straw);
  }
}

// ---------------------------------------------------------------- the woodcutters'
// A saw-pit: a log along x on two trestles over a dark pit, a long two-man saw in its cut
function sawpit(S, near) {
  S.poly([[-1.4, 0.03, 0.55], [1.4, 0.03, 0.55], [1.4, 0.03, -0.55], [-1.4, 0.03, -0.55]], 'flat', C.dark);
  for (const x of [-1.15, 1.15]) {
    S.tube([x, 0, -0.6], [x, 1.25, 0], 0.07, 0.06, 5, '~planks', C.wood);
    S.tube([x, 0, 0.6], [x, 1.25, 0], 0.07, 0.06, 5, '~planks', C.wood);
  }
  S.tube([-1.65, 1.42, 0], [1.65, 1.38, 0.02], 0.22, 0.2, 9, '~planks', C.bark, { caps: C.cut, tile: 0.9 });
  if (!near) return;
  S.box([0.3, 1.3, 0.23], [0.015, 0.75, 0.12], '~plaster', C.steel, C.steel);
  S.tube([0.3, 2.1, 0.23], [0.3, 2.1, 0.0], 0.03, 0.03, 4, '~planks', C.woodDark);
}
// A pile of logs along x, stacked three, two, one, their cut ends out
function logPile(S, near) {
  const r = 0.27;
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 3 - row; i++) {
      const z = (i - (2 - row) / 2) * r * 2.05, y = r + row * r * 1.75, x = 0.15 * hashOf(row * 5 + i);
      S.tube([-1.95 + x, y, z], [1.95 + x, y, z], r, r * 0.92, 8, '~planks', C.log, { caps: C.cut, col0: C.bark, tile: 1.1 });
    }
  if (near) for (const e of [-1, 1]) S.tube([e * 1.3, 0, 0.95], [e * 1.3, 1.0, 0.95], 0.06, 0.05, 5, '~planks', C.woodDark);
}

// ---------------------------------------------------------------- the quest places'
// A cave's mouth in a lump of rock: a dark arch in its face (+z), rocks fallen before it, moss on its top
function caveMouth(S, near) {
  rock(S, 4.4, 2.4, 5.2, 11);
  const from = mark(S);
  rock(S, 1.8, 1.4, 3.0, 23);
  yawed(S, from, 0.5, [-4.0, 0, 0.6]);
  const from2 = mark(S);
  rock(S, 1.5, 1.2, 2.4, 37);
  yawed(S, from2, -0.4, [4.1, 0, 0.7]);
  const pts = [], z = 2.42;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI - (i / 10) * Math.PI;
    pts.push([Math.cos(a) * 1.6, 1.3 + Math.sin(a) * 1.5, z]);
  }
  S.poly([[-1.6, 0, z], [1.6, 0, z], ...pts.slice().reverse()], 'flat', C.dark);
  if (!near) return;
  for (let i = 0; i < 5; i++) {
    const a = -0.8 + i * 0.4, r = 2.9 + 0.8 * hashOf(i + 80), w = 0.25 + 0.25 * hashOf(i + 81);
    S.box([Math.sin(a) * r, w * 0.6, z + Math.cos(a) * 1.2], [w, w * 0.6, w * 0.8], '~stone', C.rockLight, C.rockDark, a * 2, 1.2);
  }
  heap(S, 1.4, 0.35, 7, '~grass', C.moss, C.grassDark, 120, 2.2, 0.9);
}
// A hero's tomb: a plinth, a slab on it with his sword laid along it, a stone at its head
function tomb(S, near) {
  slab(S, -1.0, 1.0, -0.2, 0.45, -1.6, 1.6, '~stone', C.stone, C.stoneDark, 1.4);
  slab(S, -0.85, 0.85, 0.45, 0.78, -1.45, 1.45, '~stone', C.stoneTop, C.stone, 1.4);
  slab(S, -0.6, 0.6, 0.45, 1.6, -1.6, -1.35, '~stone', C.stoneTop, C.stone, 1.2);
  S.poly([[-0.6, 1.6, -1.35], [0.6, 1.6, -1.35], [0, 1.95, -1.35]], '~stone', C.stoneTop, 1.2);
  // the sword along the slab, its hilt towards the head
  S.box([0, 0.81, 0.15], [0.05, 0.02, 0.85], '~plaster', C.steel, C.steel, 0, 0.4);
  S.box([0, 0.83, -0.72], [0.22, 0.025, 0.04], '~plaster', C.gold, C.gold, 0, 0.4);
  S.box([0, 0.83, -0.92], [0.03, 0.03, 0.17], '~plaster', C.woodDark, C.woodDark, 0, 0.4);
  if (!near) return;
  S.box([0, 0.85, -1.1], [0.05, 0.05, 0.05], '~plaster', C.gold, C.gold);
  for (const x of [-1.05, 1.05]) S.box([x, 0.1, 0], [0.06, 0.1, 1.5], '~vine', C.moss, C.moss, 0, 0.8);
}
// A barrow: a grassy mound, a door of three stones and a dark slab in its side (+z)
function barrow(S, near) {
  const n = 14, rings = [[4.6, 0], [4.2, 1.0], [3.3, 1.9], [2.0, 2.55], [0.01, 2.85]];
  for (let k = 0; k < rings.length - 1; k++) {
    const [r0, y0] = rings[k], [r1, y1] = rings[k + 1];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, P = (r, y, t) => [Math.sin(t) * r, y, Math.cos(t) * r];
      const c0 = k === 0 ? C.grassDark : C.grass;
      S.poly(r1 > 0.02 ? [P(r0, y0, a), P(r0, y0, b), P(r1, y1, b), P(r1, y1, a)] : [P(r0, y0, a), P(r0, y0, b), P(0, y1, a)], '~grass', r1 > 0.02 ? [c0, c0, C.grass, C.grass] : [c0, c0, C.grass], 1.6);
    }
  }
  // the door: two uprights and a lintel stood out of the mound's side, the dark slab between them
  const z = 4.15;
  for (const e of [-1, 1]) slab(S, e * 0.85 - 0.25, e * 0.85 + 0.25, 0, 1.7, z - 0.4, z + 0.3, '~stone', C.stoneTop, C.stoneDark, 1.2);
  slab(S, -1.25, 1.25, 1.7, 2.1, z - 0.45, z + 0.3, '~stone', C.stoneTop, C.stone, 1.2);
  S.poly([[-0.6, 0, z + 0.05], [0.6, 0, z + 0.05], [0.6, 1.7, z + 0.05], [-0.6, 1.7, z + 0.05]], '~stone', C.stoneDark, 1);
  if (near) S.poly([[-0.6, 0, z + 0.06], [-0.1, 0, z + 0.06], [-0.1, 1.7, z + 0.06], [-0.6, 1.7, z + 0.06]], 'flat', C.dark);
}

/** The shapes, by the name of their kind (client/zone-shapes.js codeShapes makes them with the others). */
export const SETTLE_SHAPES = {
  'house-burnt': houseBurnt, chapel, bell, 'low-wall': lowWall, palisade, 'mine-mouth': mineMouth, rails, 'ore-cart': oreCart, spoil, pond,
  sawpit, 'log-pile': logPile, 'cave-mouth': caveMouth, tomb, barrow, 'herb-rack': herbRack,
};
/** Which of them have a far look (what is seen across the land). */
export const SETTLE_FAR = new Set(['house-burnt', 'chapel', 'palisade', 'low-wall', 'mine-mouth', 'spoil', 'cave-mouth', 'barrow', 'log-pile']);
