// The second filling's things drawn by code (shared/config/kits-more.js MORE_THINGS with `code`): what the forest,
// the shores and the meadows' small stories are made of and no pack of models has: a stump (one with an axe in it),
// a fallen trunk with its roots torn up, a sawhorse, a log hut, a hunter's frame with a hide, a toadstool, the mossy
// idol of a hidden shrine, a fisher's hut on stilts, a rack of fish drying, a clump of reeds, a lighthouse, a broken
// cart, a straw beehive, a grave with a sword in it, a bandits' lookout, the stump of a round tower.
// Made as client/zone-shapes.js makes its own (that file calls these with its own Shape: poly, box, tube, and the
// arrays they fill), so they are drawn by the kits' one material, ONE instanced thing a kind. A shape stands on 0
// with its middle over 0, 0, looking along +z; `near`: its small parts too (none past the near reach).
// The page's own numbers: Math.sin here is the picture's, not the Sim's.

const TAU = Math.PI * 2;
// sRGB hex → [r, g, b] bytes as light is counted (as zone-shapes.js)
const lin = hex => [16, 8, 0].map(s => Math.round(255 * Math.pow(((hex >> s) & 255) / 255, 2.2)));
const mixC = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));
// a number of a shape's own, 0..1, the same on every page (where a reed stands, how a stone lies)
const hashOf = i => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// the colours (sRGB)
const C = {
  bark: lin(0x6e5238), barkGrey: lin(0x7c7064), barkMoss: lin(0x66704a), cut: lin(0xd9b57f), cutDark: lin(0xa47c4e), root: lin(0x5a4632), earth: lin(0x6b5841),
  plank: lin(0xa88660), plankOld: lin(0x9a8d78), plankDark: lin(0x5e4630), door: lin(0x4a3424), dark: lin(0x231d17), roof: lin(0x5b4a3c), thatch: lin(0xc9ad6a),
  hide: lin(0xc79a68), hideDark: lin(0x8a6440), rope: lin(0x8c7a5c), steel: lin(0xb9c0c6), iron: lin(0x4b4a48), leather: lin(0x5a3a24),
  stone: lin(0xb5ae9e), stoneDark: lin(0x8e887b), moss: lin(0x6f8a45), mossDeep: lin(0x52693a), grass: lin(0x7a9a48),
  cap: lin(0xc3352a), capDot: lin(0xf4efe2), stem: lin(0xeee2c4), gill: lin(0xdccfae),
  reed: lin(0x5f7d38), reedTip: lin(0xc2b276), cattail: lin(0x5a3e26), fish: lin(0xaeb7ba), fishBack: lin(0x5f6e78),
  white: lin(0xf1ece2), red: lin(0xb8352b), lamp: lin(0xffe9a8), lampRoof: lin(0x6e2f26), straw: lin(0xd8bb6c), strawDark: lin(0xa98a46),
};

// ---------------------------------------------------------------- helpers over the zone-shapes.js Shape
/** A surface turned round the y axis through (cx, cz): its profile [[r, y, colour], ...] from its foot up, n sides. */
function lathe(S, prof, n, layer, tile = 1.2, cx = 0, cz = 0) {
  for (let k = 0; k < prof.length - 1; k++) {
    const [r0, y0, c0] = prof[k], [r1, y1, c1] = prof[k + 1];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, P = (r, y, t) => [cx + Math.sin(t) * r, y, cz + Math.cos(t) * r];
      // (a ring that shrinks to a point: a triangle, its first three points apart)
      S.poly(r1 > 0.0005 ? [P(r0, y0, a), P(r0, y0, b), P(r1, y1, b), P(r1, y1, a)] : [P(r0, y0, a), P(r0, y0, b), P(0, y1, a)], layer, r1 > 0.0005 ? [c0, c0, c1, c1] : [c0, c0, c1], tile);
    }
  }
}
/** A flat round face at height y (its normal up, or down: `down`). */
function cap(S, cx, y, cz, r, n, layer, col, down = false, tile = 0.6) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = ((down ? -i : i) / n) * TAU;
    pts.push([cx + Math.sin(a) * r, y, cz + Math.cos(a) * r]);
  }
  S.poly(pts, layer, col, tile);
}
/** The points made since `from`, moved: f(point) for a place, g(normal) for a normal (none: f without its shift). */
function moved(S, from, f, g) {
  for (let i = from; i < S.pos.length / 3; i++) {
    const p = f([S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]]), n = g([S.nor[i * 3], S.nor[i * 3 + 1], S.nor[i * 3 + 2]]), l = Math.hypot(n[0], n[1], n[2]) || 1;
    S.pos[i * 3] = p[0];
    S.pos[i * 3 + 1] = p[1];
    S.pos[i * 3 + 2] = p[2];
    S.nor[i * 3] = n[0] / l;
    S.nor[i * 3 + 1] = n[1] / l;
    S.nor[i * 3 + 2] = n[2] / l;
  }
}
/** Turns the points made since `from` by `a` round the z axis through (px, py) (x towards y), then shifts them by d. */
function rollZ(S, from, a, px, py, d = [0, 0, 0]) {
  const c = Math.cos(a), s = Math.sin(a);
  moved(S, from, ([x, y, z]) => [px + (x - px) * c - (y - py) * s + d[0], py + (x - px) * s + (y - py) * c + d[1], z + d[2]], ([x, y, z]) => [x * c - y * s, x * s + y * c, z]);
}
/** Turns the points made since `from` by `a` round the x axis through (0, py, pz) (y towards z), then shifts them by d. */
function rollX(S, from, a, py, pz, d = [0, 0, 0]) {
  const c = Math.cos(a), s = Math.sin(a);
  moved(S, from, ([x, y, z]) => [x + d[0], py + (y - py) * c - (z - pz) * s + d[1], pz + (y - py) * s + (z - pz) * c + d[2]], ([x, y, z]) => [x, y * c - z * s, y * s + z * c]);
}
/** The points made since `from` shine by night (a lit pane's light: client/zone-kit.js FRAG_GLOW). */
function shine(S, from) {
  for (let i = from; i < S.kit.length / 4; i++) S.kit[i * 4 + 2] = 255;
}
const mark = S => S.pos.length / 3;

// ---------------------------------------------------------------- the forest's
// A stump: its bark, its cut face with a darker heart, roots into the ground; `axe`: an axe struck into its top
function stump(S, near, axe = false) {
  lathe(S, [[0.52, -0.02, C.root], [0.44, 0.12, C.bark], [0.4, 0.42, C.bark], [0.38, 0.55, C.barkGrey]], 10, '~planks', 0.8);
  cap(S, 0, 0.55, 0, 0.38, 10, '~planks', C.cut, false, 0.5);
  if (near) cap(S, 0, 0.552, 0, 0.16, 8, '~planks', C.cutDark, false, 0.5);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.4;
    S.tube([Math.sin(a) * 0.3, 0.2, Math.cos(a) * 0.3], [Math.sin(a + 0.15) * 0.88, -0.03, Math.cos(a + 0.15) * 0.88], 0.12, 0.03, 5, '~planks', C.root);
  }
  if (!axe) return;
  const from = mark(S);
  S.tube([0, 0.0, 0], [0, 0.72, 0], 0.024, 0.022, 5, '~planks', C.plank); // the handle
  S.box([0, 0.04, 0.09], [0.025, 0.07, 0.11], '~plaster', C.steel, C.iron, 0, 0.4); // the head, its edge in the wood
  rollX(S, from, -0.55, 0, 0, [0.04, 0.5, -0.02]);
}
const stumpAxe = (S, near) => stump(S, near, true);

// A fallen trunk lying along x: its root plate torn up at its foot (-x), a broken top, stubs of its boughs, moss
function trunk(S, near) {
  S.tube([-4.3, 0.44, 0], [4.55, 0.3, 0.08], 0.44, 0.24, 10, '~planks', C.bark, { caps: C.cutDark, col0: C.barkMoss, tile: 1.1 });
  // the root plate: a ragged round of earth and roots, upright at the foot
  const n = 14, mid = [-4.42, 0.95, 0];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, ra = 1.05 + 0.3 * hashOf(i), rb = 1.05 + 0.3 * hashOf((i + 1) % n);
    const P = (t, r) => [mid[0] - 0.05 * Math.cos(t * 3), Math.max(-0.05, mid[1] + Math.cos(t) * r), mid[2] + Math.sin(t) * r];
    S.poly([mid, P(a, ra), P(b, rb)], '~planks', [C.earth, C.root, C.root], 0.7);
  }
  // the boughs' stubs
  S.tube([-1.6, 0.74, 0.1], [-1.05, 1.75, 0.55], 0.11, 0.03, 6, '~planks', C.bark);
  S.tube([1.1, 0.6, -0.18], [1.85, 1.3, -0.95], 0.09, 0.02, 6, '~planks', C.bark);
  S.tube([2.8, 0.42, 0.2], [3.4, 0.25, 1.1], 0.08, 0.02, 5, '~planks', C.barkGrey);
  if (!near) return;
  // a moss cushion along its top, shelf fungi on its side
  S.tube([-3.6, 0.82, 0], [-0.4, 0.74, 0.02], 0.12, 0.06, 6, '~vine', C.moss);
  for (const [x, y] of [[-2.4, 0.5], [-1.9, 0.62], [0.6, 0.48]]) S.poly([[x, y, 0.4], [x + 0.18, y, 0.62], [x - 0.18, y, 0.62]], 'flat', lin(0xd08a3c));
}

// A sawhorse: two crossed pairs of legs, a bar between them, a log laid in their fork
function sawhorse(S, near) {
  for (const x of [-0.6, 0.6]) {
    S.tube([x, 0, -0.4], [x, 0.95, 0.24], 0.045, 0.04, 5, '~planks', C.plank);
    S.tube([x, 0, 0.4], [x, 0.95, -0.24], 0.045, 0.04, 5, '~planks', C.plank);
  }
  S.tube([-0.72, 0.5, 0], [0.72, 0.5, 0], 0.035, 0.035, 5, '~planks', C.plank);
  S.tube([-1.1, 0.86, 0], [1.05, 0.84, 0.03], 0.16, 0.15, 8, '~planks', C.bark, { caps: C.cut, tile: 0.9 });
  if (near) S.box([0.25, 0.86, 0.32], [0.3, 0.06, 0.006], '~plaster', C.steel, C.steel, 0.2, 0.4); // a saw left on it
}

// A log hut: walls of logs (the logs' ends crossing at the corners), a roof of planks, a plank door, a dark window.
// Far: its walls as plain boxes of bark.
function hut(S, near) {
  const X = 2.2, Z = 1.8, r = 0.19, rows = 6, top = rows * 0.36;
  if (near)
    for (let i = 0; i < rows; i++) {
      const y = r + i * 0.36;
      for (const s of [-1, 1]) {
        S.tube([-X - 0.22, y, s * Z], [X + 0.22, y, s * Z], r, r, 6, '~planks', C.bark, { caps: C.cut, tile: 0.9 });
        S.tube([s * X, y + 0.18, -Z - 0.22], [s * X, y + 0.18, Z + 0.22], r, r, 6, '~planks', C.bark, { caps: C.cut, tile: 0.9 });
      }
    }
  else S.box([0, top / 2, 0], [X + 0.12, top / 2, Z + 0.12], '~planks', C.bark, C.bark, 0, 0.9);
  // the gables under the roof's ends
  for (const s of [-1, 1]) S.poly(s < 0 ? [[-X, top, Z], [-X, top, -Z], [-X, 3.5, 0]] : [[X, top, -Z], [X, top, Z], [X, 3.5, 0]], '~planks', C.plankOld, 0.8);
  // the roof: two slopes, its ridge along x
  for (const s of [-1, 1]) {
    const q = [[-X - 0.45, 3.62, 0], [X + 0.45, 3.62, 0], [X + 0.45, top + 0.05, s * (Z + 0.6)], [-X - 0.45, top + 0.05, s * (Z + 0.6)]];
    S.poly(s > 0 ? q.slice().reverse() : q, '~planks', C.roof, 0.7);
  }
  S.tube([-X - 0.5, 3.66, 0], [X + 0.5, 3.66, 0], 0.09, 0.09, 6, '~planks', C.plankDark);
  // the door and a window
  const f = Z + r + 0.01;
  S.poly([[-0.45, 0, f], [0.45, 0, f], [0.45, 1.75, f], [-0.45, 1.75, f]], '~planks', C.door, 0.6);
  if (near) for (const x of [-0.45, 0.45]) S.box([x, 0.88, f], [0.05, 0.9, 0.03], '~planks', C.plankDark, C.plankDark, 0, 0.6);
  S.poly([[X + r + 0.01, 1.15, 0.35], [X + r + 0.01, 1.15, -0.35], [X + r + 0.01, 1.65, -0.35], [X + r + 0.01, 1.65, 0.35]], 'flat', C.dark);
}

// A hunter's frame: two posts and two bars lashed together, a hide stretched in it
function hideFrame(S, near) {
  for (const x of [-1.0, 1.0]) S.tube([x, 0, 0], [x * 0.95, 2.05, 0], 0.05, 0.04, 5, '~planks', C.barkGrey);
  for (const y of [0.32, 1.88]) S.tube([-1.12, y, 0], [1.12, y, 0], 0.035, 0.035, 5, '~planks', C.barkGrey);
  // the hide: a ragged round, light in its middle, darker at its edge
  const mid = [0, 1.1, 0.03], n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, ra = 0.72 + 0.12 * hashOf(i + 40), rb = 0.72 + 0.12 * hashOf(((i + 1) % n) + 40);
    S.poly([mid, [Math.sin(b) * rb * 1.05, 1.1 + Math.cos(b) * rb * 0.92, 0.03], [Math.sin(a) * ra * 1.05, 1.1 + Math.cos(a) * ra * 0.92, 0.03]], '~plaster', [C.hide, C.hideDark, C.hideDark], 1);
  }
  if (near)
    for (let i = 0; i < 8; i++) {
      // (each to the nearest of the frame's poles: a bar above or below it, a post beside it)
      const a = (i / 8) * TAU + 0.2, x = Math.sin(a) * 0.8, y = 1.1 + Math.cos(a) * 0.72, bar = Math.abs(Math.cos(a)) > 0.7;
      S.tube([x, y, 0.03], bar ? [x, Math.cos(a) > 0 ? 1.88 : 0.32, 0] : [Math.sign(x) * 0.98, y, 0], 0.008, 0.008, 3, 'plaster', C.rope);
    }
}

// A toadstool: a pale stem, a red cap with white spots
function toadstool(S, near) {
  lathe(S, [[0.075, 0, C.stem], [0.06, 0.2, C.stem], [0.065, 0.32, C.stem]], 7, '~plaster', 0.5);
  lathe(S, [[0.07, 0.31, C.gill], [0.3, 0.3, C.gill]], 9, '~plaster', 0.5);
  lathe(S, [[0.3, 0.3, C.cap], [0.28, 0.38, C.cap], [0.2, 0.46, C.cap], [0.08, 0.51, C.cap], [0, 0.52, C.cap]], 9, '~plaster', 0.5);
  if (near)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3, r = i % 2 ? 0.17 : 0.24, y = i % 2 ? 0.47 : 0.41;
      S.box([Math.sin(a) * r, y, Math.cos(a) * r], [0.03, 0.012, 0.03], '~plaster', C.capDot, C.capDot, a, 0.5);
    }
}

// The idol of a hidden shrine: a figure of stone on its plinth, its face worn away but for its eyes, moss over its foot
function idol(S, near) {
  const st = y => mixC(C.mossDeep, C.stone, Math.min(1, y / 1.1));
  S.box([0, 0.14, 0], [0.55, 0.14, 0.5], '~stone', st(0.3), C.mossDeep, 0, 1.2);
  S.box([0, 0.9, 0], [0.33, 0.62, 0.25], '~stone', st(1.5), st(0.3), 0, 1.2);
  S.box([0, 1.42, 0], [0.42, 0.1, 0.28], '~stone', st(1.5), st(1.4), 0, 1.2); // its shoulders
  S.box([0, 1.78, 0], [0.24, 0.26, 0.22], '~stone', C.stone, st(1.6), 0, 1.2); // its head
  S.box([0, 2.08, 0], [0.28, 0.05, 0.25], '~stone', C.moss, C.stone, 0, 1.2); // its cap, green with moss
  for (const x of [-0.1, 0.1]) S.poly([[x - 0.05, 1.8, 0.225], [x + 0.05, 1.8, 0.225], [x + 0.05, 1.86, 0.225], [x - 0.05, 1.86, 0.225]], 'flat', C.dark);
  S.poly([[0, 0.85, 0.255], [0.1, 1.0, 0.255], [0, 1.15, 0.255], [-0.1, 1.0, 0.255]], 'flat', C.dark); // a sign carved on its breast
  if (!near) return;
  // ivy hanging down its side
  for (const [x, z, h] of [[0.34, 0.1, 0.9], [0.34, -0.12, 0.6], [-0.34, 0.05, 0.75]]) S.poly([[x, 1.4, z - 0.07], [x, 1.4, z + 0.07], [x, 1.4 - h, z + 0.04], [x, 1.4 - h, z - 0.04]], '~vine', C.moss, 0.4);
}

// ---------------------------------------------------------------- the shores'
// A fisher's hut on a deck on stilts: the deck on nine posts, a hut of planks with a thatched roof, a ladder up at its front
function stiltHut(S, near) {
  const D = 2.45, deck = 1.55;
  for (const x of [-2.25, 0, 2.25]) for (const z of [-2.25, 0, 2.25]) S.tube([x, -0.3, z], [x, deck, z], 0.12, 0.1, 6, '~planks', C.barkGrey);
  S.box([0, deck + 0.08, 0], [D, 0.08, D], '~planks', C.plankOld, C.plankDark, 0, 0.8);
  const y0 = deck + 0.16, y1 = y0 + 2.0, X = 1.75, Z = 1.45;
  S.box([0, (y0 + y1) / 2, -0.35], [X, (y1 - y0) / 2, Z], '~planks', C.plank, C.plankOld, 0, 0.9);
  for (const s of [-1, 1]) {
    S.poly(s < 0 ? [[-X, y1, Z - 0.35], [-X, y1, -Z - 0.35], [-X, y1 + 1.2, -0.35]] : [[X, y1, -Z - 0.35], [X, y1, Z - 0.35], [X, y1 + 1.2, -0.35]], '~planks', C.plank, 0.8);
    const q = [[-X - 0.4, y1 + 1.3, -0.35], [X + 0.4, y1 + 1.3, -0.35], [X + 0.4, y1 - 0.2, s * (Z + 0.5) - 0.35], [-X - 0.4, y1 - 0.2, s * (Z + 0.5) - 0.35]];
    S.poly(s > 0 ? q.slice().reverse() : q, 'straw', C.thatch, 0.6);
  }
  const f = Z - 0.35 + 0.01;
  S.poly([[-0.42, y0, f], [0.42, y0, f], [0.42, y0 + 1.65, f], [-0.42, y0 + 1.65, f]], 'flat', C.dark);
  // the ladder from the sand to the deck's edge
  for (const x of [-0.3, 0.3]) S.tube([x, 0, 3.25], [x, deck + 0.2, D], 0.035, 0.035, 5, '~planks', C.barkGrey);
  if (!near) return;
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    S.tube([-0.3, t * (deck + 0.2), 3.25 + (D - 3.25) * t], [0.3, t * (deck + 0.2), 3.25 + (D - 3.25) * t], 0.022, 0.022, 4, '~planks', C.plank);
  }
  // a rail along the deck's front, a net hung on the hut's side
  for (const x of [-2.3, -1.2, 1.2, 2.3]) S.tube([x, deck + 0.16, D - 0.1], [x, deck + 1.05, D - 0.1], 0.03, 0.03, 4, '~planks', C.barkGrey);
  for (const x of [-1.75, 1.75]) S.tube([x - 0.55, deck + 1.0, D - 0.1], [x + 0.55, deck + 1.0, D - 0.1], 0.025, 0.025, 4, '~planks', C.barkGrey);
  S.poly([[X + 0.03, y0 + 1.7, 0.4], [X + 0.03, y0 + 1.7, -1.4], [X + 0.25, y0 + 0.3, -1.2], [X + 0.25, y0 + 0.2, 0.3]], 'flat', lin(0x4d463a));
}

// A rack of fish drying: two A-frames, a bar between their tops, fish hung along it
function fishRack(S, near) {
  for (const x of [-1.3, 1.3]) for (const z of [-0.45, 0.45]) S.tube([x, 0, z], [x, 1.95, 0], 0.045, 0.04, 5, '~planks', C.barkGrey);
  S.tube([-1.45, 1.86, 0], [1.45, 1.86, 0], 0.035, 0.035, 5, '~planks', C.barkGrey);
  if (!near) return;
  for (let i = 0; i < 8; i++) {
    const x = -1.05 + i * 0.3, y = 1.72 - 0.06 * hashOf(i + 7), w = 0.07, h = 0.26;
    S.poly([[x, y, 0.01], [x + w, y - h / 2, 0.01], [x, y - h, 0.01], [x - w, y - h / 2, 0.01]], 'flat', [C.fishBack, C.fish, C.fish, C.fish]);
    S.poly([[x, y - h, 0.01], [x + 0.06, y - h - 0.09, 0.01], [x - 0.06, y - h - 0.09, 0.01]], 'flat', C.fishBack);
    S.tube([x, 1.84, 0], [x, y, 0.01], 0.006, 0.006, 3, 'plaster', C.rope);
  }
}

// A clump of reeds: blades leaning out from its middle, a few cattails among them
function reeds(S, near) {
  const n = near ? 16 : 9;
  for (let i = 0; i < n; i++) {
    const a = hashOf(i) * TAU, r = 0.1 + 0.3 * hashOf(i + 20), h = 1.1 + 0.9 * hashOf(i + 50), lean = 0.15 + 0.35 * hashOf(i + 80);
    const x = Math.sin(a) * r, z = Math.cos(a) * r, w = 0.035, tx = x + Math.sin(a) * lean, tz = z + Math.cos(a) * lean;
    S.poly([[x - Math.cos(a) * w, 0, z + Math.sin(a) * w], [x + Math.cos(a) * w, 0, z - Math.sin(a) * w], [tx, h, tz]], 'flat', [C.reed, C.reed, C.reedTip]);
  }
  for (let i = 0; i < (near ? 4 : 2); i++) {
    const a = hashOf(i + 200) * TAU, r = 0.15 * hashOf(i + 210), h = 1.5 + 0.4 * hashOf(i + 220), x = Math.sin(a) * r, z = Math.cos(a) * r, tx = x + Math.sin(a) * 0.12, tz = z + Math.cos(a) * 0.12;
    S.tube([x, 0, z], [tx, h, tz], 0.012, 0.01, 3, 'flat', C.reed);
    S.tube([x + (tx - x) * 0.82, h * 0.82, z + (tz - z) * 0.82], [x + (tx - x) * 0.96, h * 0.96, z + (tz - z) * 0.96], 0.035, 0.03, 5, 'flat', C.cattail);
  }
}

// A lighthouse: a tower banded white and red on a plinth of stone, a gallery round its top, the lantern (its panes
// shine by night), a red roof. Some 21 m high: seen from afar.
function lighthouse(S, near) {
  S.box([0, 0.45, 0], [3.0, 0.45, 3.0], '~stone', C.stone, C.mossDeep, 0, 1.4);
  const R = y => 2.5 - (0.8 * (y - 0.9)) / 15.6, bands = [[0.9, 4.2, C.white], [4.2, 6.6, C.red], [6.6, 9.8, C.white], [9.8, 12.2, C.red], [12.2, 16.5, C.white]];
  for (const [y0, y1, c] of bands) lathe(S, [[R(y0), y0, c], [R(y1), y1, c]], 16, '~plaster', 1.6);
  // the door, windows up its side
  const f = R(1) + 0.02;
  S.poly([[-0.5, 0.9, f], [0.5, 0.9, f], [0.5, 2.9, f - 0.05], [-0.5, 2.9, f - 0.05]], '~planks', C.door, 0.6);
  for (const [y, a] of [[5.4, 2.4], [8.2, -0.6], [11, 1.6], [14, -2.2]]) {
    const r = R(y) + 0.02, c = Math.cos(a), s = Math.sin(a), P = (u, v) => [s * r + c * u, y + v, c * r - s * u];
    S.poly([P(-0.25, -0.4), P(0.25, -0.4), P(0.25, 0.4), P(-0.25, 0.4)], 'flat', C.dark);
  }
  // the gallery: a ring of planks, its rail
  lathe(S, [[1.6, 16.5, C.iron], [2.45, 16.5, C.iron], [2.45, 16.72, C.iron], [1.6, 16.72, C.iron]], 16, '~plaster', 0.8);
  lathe(S, [[2.4, 17.55, C.iron], [2.4, 17.68, C.iron]], 16, '~plaster', 0.8);
  if (near) for (let i = 0; i < 16; i++) S.tube([Math.sin((i / 16) * TAU) * 2.4, 16.72, Math.cos((i / 16) * TAU) * 2.4], [Math.sin((i / 16) * TAU) * 2.4, 17.6, Math.cos((i / 16) * TAU) * 2.4], 0.025, 0.025, 3, '~plaster', C.iron);
  // the lantern
  lathe(S, [[1.18, 16.72, C.iron], [1.18, 17.15, C.iron]], 8, '~plaster', 0.8);
  const lit = mark(S);
  lathe(S, [[1.12, 17.15, C.lamp], [1.12, 18.75, C.lamp]], 8, 'flat', 1);
  shine(S, lit);
  if (near) for (let i = 0; i < 8; i++) S.tube([Math.sin((i / 8) * TAU) * 1.14, 17.15, Math.cos((i / 8) * TAU) * 1.14], [Math.sin((i / 8) * TAU) * 1.14, 18.75, Math.cos((i / 8) * TAU) * 1.14], 0.04, 0.04, 4, '~plaster', C.iron);
  lathe(S, [[1.45, 18.75, C.lampRoof], [0.95, 19.45, C.lampRoof], [0.3, 20.05, C.lampRoof], [0, 20.25, C.lampRoof]], 12, '~plaster', 0.8);
  S.tube([0, 20.1, 0], [0, 20.85, 0], 0.06, 0.04, 5, '~plaster', C.iron);
}

// ---------------------------------------------------------------- the meadows'
// A broken cart: one wheel gone, the cart down on that side; the wheel lies beside it, a shaft broken off
function cartBroken(S, near) {
  const from = mark(S);
  S.box([0, 0.75, 0], [0.78, 0.06, 1.4], '~planks', C.plankOld, C.plankDark, 0, 0.8); // the bed
  for (const x of [-0.75, 0.75]) S.box([x, 1.02, 0], [0.04, 0.22, 1.4], '~planks', C.plankOld, C.plankOld, 0, 0.8);
  S.box([0, 1.02, -1.37], [0.75, 0.22, 0.04], '~planks', C.plankOld, C.plankOld, 0, 0.8);
  S.tube([-0.85, 0.55, 0.1], [0.98, 0.55, 0.1], 0.05, 0.05, 5, '~planks', C.plankDark); // the axle
  // the one wheel left (its rim, its hub, four spokes)
  S.tube([0.96, 0.55, 0.1], [1.04, 0.55, 0.1], 0.55, 0.55, 14, '~planks', C.plankDark, { tile: 0.6 });
  S.tube([0.94, 0.55, 0.1], [1.08, 0.55, 0.1], 0.1, 0.1, 6, '~planks', C.plankDark, { caps: C.plankDark });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    S.tube([1.0, 0.55 + Math.cos(a) * 0.52, 0.1 + Math.sin(a) * 0.52], [1.0, 0.55 - Math.cos(a) * 0.52, 0.1 - Math.sin(a) * 0.52], 0.03, 0.03, 4, '~planks', C.plankDark);
  }
  S.tube([-0.35, 0.72, 1.4], [-0.38, 0.6, 2.4], 0.05, 0.045, 5, '~planks', C.plankOld); // a shaft, the other broken off
  // (down on its left side, on the right wheel's foot)
  rollZ(S, from, 0.35, 1.0, 0, [0, 0.02, 0]);
  // the wheel that came off, lying in the grass, and the shaft's broken half
  S.tube([-2.1, 0.0, 0.7], [-2.1, 0.08, 0.7], 0.55, 0.55, 14, '~planks', C.plankDark, { tile: 0.6 });
  S.tube([-2.1, 0.0, 0.7], [-2.1, 0.12, 0.7], 0.1, 0.1, 6, '~planks', C.plankDark, { caps: C.plankDark });
  if (near) for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    S.tube([-2.1 + Math.cos(a) * 0.52, 0.05, 0.7 + Math.sin(a) * 0.52], [-2.1 - Math.cos(a) * 0.52, 0.05, 0.7 - Math.sin(a) * 0.52], 0.03, 0.03, 4, '~planks', C.plankDark);
  }
  S.tube([0.9, 0.05, 1.6], [1.5, 0.05, 2.5], 0.045, 0.04, 5, '~planks', C.plankOld);
}

// A beehive: a straw skep in coils on a little stand, its door at its foot
function beehive(S, near) {
  S.box([0, 0.4, 0], [0.34, 0.04, 0.34], '~planks', C.plankOld, C.plankOld, 0, 0.6);
  for (const x of [-0.26, 0.26]) for (const z of [-0.26, 0.26]) S.tube([x, 0, z], [x, 0.37, z], 0.035, 0.035, 4, '~planks', C.plankDark);
  const coils = [[0.33, 0.44], [0.37, 0.5], [0.35, 0.57], [0.37, 0.63], [0.33, 0.71], [0.33, 0.77], [0.26, 0.86], [0.24, 0.91], [0.14, 0.99], [0.05, 1.03], [0, 1.04]];
  lathe(S, coils.map(([r, y], i) => [r, y, i % 2 ? C.straw : C.strawDark]), near ? 12 : 8, 'straw', 0.35);
  S.poly([[-0.07, 0.445, 0.335], [0.07, 0.445, 0.335], [0.06, 0.52, 0.352], [-0.06, 0.52, 0.352]], 'flat', C.dark);
}

// A grave: a mound grown over with grass, a stone at its head, a sword driven into it
function grave(S, near) {
  const from = mark(S);
  lathe(S, [[0.55, -0.02, C.earth], [0.5, 0.12, C.grass], [0.36, 0.25, C.grass], [0.16, 0.31, C.moss], [0, 0.32, C.moss]], 10, '~grass', 0.6);
  moved(S, from, ([x, y, z]) => [x * 0.85, y, z * 1.7], ([x, y, z]) => [x / 0.85, y, z / 1.7]);
  S.box([0, 0.42, -1.0], [0.34, 0.42, 0.08], '~stone', C.stoneDark, C.mossDeep, 0, 1);
  S.box([0, 0.88, -1.0], [0.24, 0.05, 0.08], '~stone', C.stoneDark, C.stoneDark, 0, 1);
  const sword = mark(S);
  S.box([0, 0.45, 0], [0.035, 0.46, 0.009], '~plaster', C.steel, C.steel, 0, 0.4);
  S.box([0, 0.92, 0], [0.17, 0.025, 0.03], '~plaster', C.iron, C.iron, 0, 0.4);
  S.tube([0, 0.94, 0], [0, 1.13, 0], 0.022, 0.022, 5, '~plaster', C.leather);
  if (near) S.box([0, 1.16, 0], [0.035, 0.035, 0.035], '~plaster', C.iron, C.iron, 0, 0.4);
  rollX(S, sword, 0.14, 0, 0, [0.05, -0.12, -0.55]);
}

// A bandits' lookout: a platform on four poles, a rail round it, a roof of planks over it, a ladder up its front, a rag of a flag
function lookout(S, near) {
  const P = 1.3, deck = 4.2;
  for (const x of [-P, P]) for (const z of [-P, P]) S.tube([x, 0, z], [x * 0.92, 6.0, z * 0.92], 0.1, 0.08, 6, '~planks', C.barkGrey);
  for (const s of [-1, 1]) S.tube([-P, 0.4, s * P], [P, deck - 0.2, s * P], 0.05, 0.05, 5, '~planks', C.barkGrey);
  S.box([0, deck, 0], [1.55, 0.08, 1.55], '~planks', C.plankOld, C.plankDark, 0, 0.8);
  for (const [x, z, hx, hz] of [[0, -1.5, 1.55, 0.04], [-1.5, 0, 0.04, 1.55], [1.5, 0, 0.04, 1.55]]) S.box([x, deck + 0.75, z], [hx, 0.07, hz], '~planks', C.plankOld, C.plankOld, 0, 0.8);
  for (const s of [-1, 1]) {
    const q = [[-1.75, 6.7, 0], [1.75, 6.7, 0], [1.75, 5.75, s * 1.8], [-1.75, 5.75, s * 1.8]];
    S.poly(s > 0 ? q.slice().reverse() : q, '~planks', C.roof, 0.7);
  }
  for (const x of [-0.28, 0.28]) S.tube([x, 0, 2.3], [x, deck + 0.3, 1.5], 0.04, 0.04, 5, '~planks', C.barkGrey);
  S.tube([-P * 0.92, 6.0, P * 0.92], [-P * 0.92, 7.6, P * 0.92], 0.04, 0.03, 4, '~planks', C.barkGrey);
  S.poly([[-P * 0.92, 7.55, P * 0.92 + 0.02], [-P * 0.92, 7.0, P * 0.92 + 0.02], [-P * 0.92 + 0.85, 7.2, P * 0.92 + 0.05]], '~plaster', C.red);
  if (!near) return;
  for (let i = 1; i < 11; i++) {
    const t = i / 11;
    S.tube([-0.28, t * (deck + 0.3), 2.3 - 0.8 * t], [0.28, t * (deck + 0.3), 2.3 - 0.8 * t], 0.025, 0.025, 4, '~planks', C.plank);
  }
}

// The stump of a round tower: its wall broken down on one side, its top ragged, a dark doorway and slits, moss at its foot
function towerRuin(S, near) {
  const n = 16, ro = 3.0, ri = 2.35, H = [10.6, 10.1, 9.2, 7.6, 5.8, 3.9, 2.4, 2.9, 4.6, 6.2, 8.1, 9.6, 10.4, 9.1, 9.9, 10.8];
  const col = y => mixC(C.mossDeep, C.stone, Math.min(1, y / 1.6));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, ha = H[i], hb = H[(i + 1) % n], P = (r, t, y) => [Math.sin(t) * r, y, Math.cos(t) * r];
    S.poly([P(ro, a, 0), P(ro, b, 0), P(ro, b, hb), P(ro, a, ha)], '~stone', [col(0), col(0), col(hb), col(ha)], 1.5);
    S.poly([P(ri, b, 0), P(ri, a, 0), P(ri, a, ha - 0.05), P(ri, b, hb - 0.05)], '~stone', [C.stoneDark, C.stoneDark, col(ha), col(hb)], 1.5);
    S.poly([P(ro, a, ha), P(ro, b, hb), P(ri, b, hb - 0.05), P(ri, a, ha - 0.05)], '~stone', C.moss, 1.5);
  }
  const f = ro + 0.02;
  S.poly([[-0.6, 0, f - 0.05], [0.6, 0, f - 0.05], [0.6, 2.1, f - 0.06], [-0.6, 2.1, f - 0.06]], 'flat', C.dark);
  for (const [y, a] of [[4.8, 1.9], [7.4, -1.3], [8.6, 0.6], [3.4, 2.9]]) {
    const c = Math.cos(a), s = Math.sin(a), Q = (u, v) => [s * f + c * u, y + v, c * f - s * u];
    S.poly([Q(-0.12, -0.5), Q(0.12, -0.5), Q(0.12, 0.5), Q(-0.12, 0.5)], 'flat', C.dark);
  }
  if (!near) return;
  for (let i = 0; i < 6; i++) {
    const a = 1.6 + i * 0.45 + hashOf(i + 300) * 0.3, r = 3.4 + 1.6 * hashOf(i + 310), w = 0.25 + 0.3 * hashOf(i + 320);
    S.box([Math.sin(a) * r, w * 0.6, Math.cos(a) * r], [w, w * 0.6, w * 0.8], '~stone', C.stone, C.mossDeep, a * 3, 1.2);
  }
}

/** The shapes, by the name of their kind (client/zone-shapes.js codeShapes makes them with the others). */
export const MORE_SHAPES = {
  stump, 'stump-axe': stumpAxe, trunk, sawhorse, hut, 'hide-frame': hideFrame, toadstool, idol,
  'stilt-hut': stiltHut, 'fish-rack': fishRack, reeds, lighthouse,
  'cart-broken': cartBroken, beehive, grave, lookout, 'tower-ruin': towerRuin,
};
/**
 * Which of them have a far look (what is seen across the land; a small thing is gone past the near reach). A square of
 * the map with any thing of a far look draws one more mesh out to the kits' far reach: a fallen trunk (in the forest:
 * no one sees it from afar), a rack, a cart have none.
 */
export const MORE_FAR = new Set(['hut', 'stilt-hut', 'lighthouse', 'lookout', 'tower-ruin']);
