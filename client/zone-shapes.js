// The kits' things drawn by code, not by a file (KITS.things with `code`): plain shapes a picture would not make
// better, as the task for the zone's dress allows: a camp's canvas tents and its banner poles, a log to sit on, a
// woodpile, a rowboat pulled up on the sand, a net hung to dry, a wayside shrine, a ruined wall, driftwood, a
// scarecrow. Each is made as kit.glb's meshes are (tools/blender/zone-kit.py): its points' place, normal, uv (metres
// over the picture's side), colour (four bytes, light as it is counted) and `kit` (four bytes: the layer of the kit's
// one texture it wears, how much it sways, how much it shines by night, 1: it wears only its picture's grain, the
// colour its own: a layer named `~plaster` here, a light canvas of the plaster's grain), so it is drawn by the kits' one
// material with every other thing of the kits (client/zone-kit.js) and is ONE instanced thing a kind.
// Plain arrays, no three.js: the page wraps them (zone-kit.js loadKit), the tests measure them (tools/zone-test.js:
// a thing's wall is no bigger than its shape). A shape stands on 0 with its middle over 0, 0, looking along +z.
// `<name>-far`: what is seen of it from afar (its small parts left out); a kind with none is gone past the near reach.

import { MORE_SHAPES, MORE_FAR } from './zone-shapes-more.js'; // (the second filling's shapes: the forest's, the shores', the meadows' stories)
import { SETTLE_SHAPES, SETTLE_FAR } from './zone-shapes-settle.js'; // (the settlements' and the quest places' shapes)

const TAU = Math.PI * 2;
// sRGB hex → [r, g, b] bytes as light is counted (a point's colour is multiplied by its picture's, linear)
const lin = hex => [16, 8, 0].map(s => Math.round(255 * Math.pow(((hex >> s) & 255) / 255, 2.2)));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mixC = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));

// the colours of the shapes (sRGB): canvas, hide, the poles' wood, a banner's red, a boat's paint, stone, moss, rope
const C = {
  canvas: lin(0xeee3c6), canvasLow: lin(0xcdb994), dirt: lin(0x8a7652), door: lin(0x2b241c), hide: lin(0xd9b88a), hideLow: lin(0xa9865c), stripe: lin(0x8c3a28),
  pole: lin(0x5a4330), bark: lin(0x7a5c3e), cut: lin(0xdcbc8c), red: lin(0xc83c2c), redDark: lin(0x8e2a1f), bone: lin(0xeee6d2),
  paint: lin(0x6f9aa2), tar: lin(0x4a3a2c), plank: lin(0xb8996e), stone: lin(0xc2bbaa), moss: lin(0x7f8f55), net: lin(0x4d463a),
  white: lin(0xf2ece0), drift: lin(0xd6ccb8), straw: lin(0xd9bd6a), coat: lin(0x5b6a8a),
  // a town's wall and gate (the concept's Southern Gates): grey stone, darker at its foot, the arch's ring lighter; a
  // tower's timbered storey, its slate roof; the town's blue banners with a gold sign
  wall: lin(0xa7a296), wallLow: lin(0x77736a), wallTop: lin(0xbcb7aa), ring: lin(0xcfc8b8), beam: lin(0x4a3626),
  slate: lin(0x4b4f58), slateLow: lin(0x3a3d44), blue: lin(0x2d4f9a), blueDark: lin(0x223c78), gold: lin(0xd9b24c), iron: lin(0x2b2b2e),
  water: lin(0x4d6f7a),
};

/** A shape being made: its points and triangles, in the arrays kit.glb's meshes have. */
class Shape {
  /** @param {(name: string) => number} layerOf  a layer's number in the kit's texture */
  constructor(layerOf) {
    this.layerOf = layerOf;
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
    this.kit = [];
    this.idx = [];
  }
  /** A layer's number and whether only its grain is worn ('~plaster'). */
  lay(layer) {
    return layer[0] === '~' ? [this.layerOf(layer.slice(1)), 1] : [this.layerOf(layer), 0];
  }
  point(p, n, u, v, c, [layer, grain]) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.uv.push(u, v);
    this.col.push(c[0], c[1], c[2], 255);
    this.kit.push(layer, 0, 0, grain);
    return this.pos.length / 3 - 1;
  }
  /**
   * A flat polygon (convex; its points in order, anticlockwise seen from its front), lit by its own normal; its
   * picture laid on its plane, `tile` m a picture. col: one colour, or one a point.
   */
  poly(pts, layer, col, tile = 1.6) {
    const n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))), U = unit(sub(pts[1], pts[0])), V = cross(n, U), L = this.lay(layer);
    const first = this.pos.length / 3;
    pts.forEach((p, i) => {
      const d = sub(p, pts[0]);
      this.point(p, n, dot(d, U) / tile, dot(d, V) / tile, Array.isArray(col[0]) ? col[i] : col, L);
    });
    for (let i = 1; i < pts.length - 1; i++) this.idx.push(first, first + i, first + i + 1);
    return this;
  }
  /** A box: its middle, its half sides; its top's and its foot's colours; turned by `yaw` round its middle. */
  box(m, h, layer, top, foot = top, yaw = 0, tile = 1.6) {
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (x, y, z) => [m[0] + x * c + z * s, m[1] + y, m[2] - x * s + z * c];
    const [a, b, d] = h, q = [P(-a, -b, -d), P(a, -b, -d), P(a, -b, d), P(-a, -b, d), P(-a, b, -d), P(a, b, -d), P(a, b, d), P(-a, b, d)];
    const faces = [[3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4], [7, 6, 5, 4]];
    for (const f of faces) this.poly(f.map(i => q[i]), layer, f.map(i => (i < 4 ? foot : top)), tile);
    return this;
  }
  /**
   * A tube from a to b (a pole, a log, a rope): `n` sides, radius r0 at a and r1 at b, smooth; caps: its ends closed
   * in `capCol` (a log's cut ends). Its picture: round it and along it, `tile` m a picture.
   */
  tube(a, b, r0, r1, n, layer, col, o = {}) {
    const ax = unit(sub(b, a)), up = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], e1 = unit(cross(ax, up)), e2 = cross(e1, ax), len = Math.hypot(...sub(b, a)), L = this.lay(layer), tile = o.tile || 1.2;
    const c0 = o.col0 || col, ring = (p, r, v, c) => {
      const out = [];
      for (let i = 0; i <= n; i++) {
        const t = (i / n) * TAU, d = [e1[0] * Math.cos(t) + e2[0] * Math.sin(t), e1[1] * Math.cos(t) + e2[1] * Math.sin(t), e1[2] * Math.cos(t) + e2[2] * Math.sin(t)];
        out.push(this.point([p[0] + d[0] * r, p[1] + d[1] * r, p[2] + d[2] * r], d, (i / n) * ((TAU * Math.max(r0, r1)) / tile + 0.5), v, c, L));
      }
      return out;
    };
    const A = ring(a, r0, 0, c0), B = ring(b, r1, len / tile, col);
    for (let i = 0; i < n; i++) this.idx.push(A[i], A[i + 1], B[i + 1], A[i], B[i + 1], B[i]);
    if (o.caps) {
      for (const [p, r, s] of [[a, r0, -1], [b, r1, 1]]) {
        if (r <= 0) continue;
        const pts = [];
        for (let i = 0; i < n; i++) {
          const t = (s * i * TAU) / n;
          pts.push([p[0] + (e1[0] * Math.cos(t) + e2[0] * Math.sin(t)) * r, p[1] + (e1[1] * Math.cos(t) + e2[1] * Math.sin(t)) * r, p[2] + (e1[2] * Math.cos(t) + e2[2] * Math.sin(t)) * r]);
        }
        this.poly(pts, layer, o.caps, 0.5);
      }
    }
    return this;
  }
  /** The arrays: position, normal, uv, color (bytes, RGBA), kit (bytes), index. */
  done() {
    const n = this.pos.length / 3;
    return {
      position: new Float32Array(this.pos), normal: new Float32Array(this.nor), uv: new Float32Array(this.uv),
      color: new Uint8Array(this.col), kit: new Uint8Array(this.kit), index: n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx),
    };
  }
}

// ---------------------------------------------------------------- the shapes
// A canvas tent with a ridge (as the concept's camp): its door looks along +z. near: its poles, ropes and pegs too.
function tentA(S, near) {
  const L = 2.15, W = 1.7, H = 2.4, e = 0.1, sag = 0.1, ops = 0.62, top = 1.75;
  // the roof, each side two strips, sagging a little between the ridge and the eave; darker and dirtier at its foot
  for (const s of [-1, 1]) {
    const mid = [s * (W / 2 + sag * 0.6), (H + e) / 2 - sag, 0];
    const rows = [[[0, H, -L], [0, H, L], C.canvas], [[mid[0], mid[1], -L], [mid[0], mid[1], L], C.canvas], [[s * W, e, -L - 0.08], [s * W, e, L + 0.08], C.canvasLow]];
    for (let r = 0; r < 2; r++) {
      const [a0, a1, ca] = rows[r], [b0, b1, cb] = rows[r + 1], quad = s < 0 ? [a0, b0, b1, a1] : [a1, b1, b0, a0];
      S.poly(quad, '~plaster', [ca, cb, cb, ca], 1.4);
    }
    // a dirty band where the canvas meets the ground
    S.poly(s < 0 ? [[-W, e, -L - 0.08], [-W - 0.05, 0, -L - 0.08], [-W - 0.05, 0, L + 0.08], [-W, e, L + 0.08]] : [[W, e, L + 0.08], [W + 0.05, 0, L + 0.08], [W + 0.05, 0, -L - 0.08], [W, e, -L - 0.08]], '~plaster', C.dirt);
  }
  // the back, shut; the front: a doorway between two flaps tied back, its dark inside
  S.poly([[W, e, -L], [-W, e, -L], [0, H, -L]], '~plaster', [C.canvasLow, C.canvasLow, C.canvas]);
  S.poly([[-W, e, L], [-ops, 0, L], [0, top, L], [0, H, L]], '~plaster', [C.canvasLow, C.canvasLow, C.canvas, C.canvas]);
  S.poly([[ops, 0, L], [W, e, L], [0, H, L], [0, top, L]], '~plaster', [C.canvasLow, C.canvasLow, C.canvas, C.canvas]);
  S.poly([[-ops, 0, L - 0.6], [ops, 0, L - 0.6], [0, top, L - 0.6]], 'flat', C.door);
  S.poly([[-ops, 0, L], [-ops, 0, L - 0.6], [0, top, L - 0.6], [0, top, L]], 'flat', C.door);
  S.poly([[ops, 0, L - 0.6], [ops, 0, L], [0, top, L], [0, top, L - 0.6]], 'flat', C.door);
  for (const s of [-1, 1]) S.poly(s < 0 ? [[-ops, 0, L + 0.01], [0, top, L + 0.01], [-ops - 0.42, 0.05, L + 0.3]] : [[0, top, L + 0.01], [ops, 0, L + 0.01], [ops + 0.42, 0.05, L + 0.3]], '~plaster', s < 0 ? [C.canvasLow, C.canvas, C.canvasLow] : [C.canvas, C.canvasLow, C.canvasLow]);
  // the poles: one at each end, the ridge pole through them
  S.tube([0, 0, L + 0.03], [0, H + 0.38, L + 0.03], 0.055, 0.045, 6, 'planks', C.pole);
  S.tube([0, 0, -L - 0.03], [0, H + 0.38, -L - 0.03], 0.055, 0.045, 6, 'planks', C.pole);
  if (!near) return;
  S.tube([0, H + 0.03, -L - 0.32], [0, H + 0.03, L + 0.32], 0.045, 0.045, 6, 'planks', C.pole);
  // guy ropes to pegs
  for (const z of [-1, 1]) {
    S.tube([0, H + 0.3, z * (L + 0.03)], [0, 0, z * (L + 1.25)], 0.014, 0.014, 3, 'plaster', C.net);
    for (const s of [-1, 1]) S.tube([s * W * 0.5, (H + e) / 2 + 0.1, z * L * 0.8], [s * (W + 0.9), 0, z * L * 0.8], 0.012, 0.012, 3, 'plaster', C.net);
  }
}
// A round tent of hide, the chief's: a low wall, a cone, a striped band, its pole through the top with a pennant.
function tentBell(S, near) {
  const R = 2.75, wall = 0.6, H = 3.7, n = 14, rings = [[R + 0.04, 0, C.hideLow], [R, wall, C.hide], [R * 0.62, wall + (H - wall) * 0.38, C.hide], [R * 0.56, wall + (H - wall) * 0.44, C.stripe], [R * 0.47, wall + (H - wall) * 0.53, C.stripe], [R * 0.41, wall + (H - wall) * 0.59, C.hide], [0.14, H - 0.05, C.hide]];
  for (let k = 0; k < rings.length - 1; k++) {
    const [r0, y0, c0] = rings[k], [r1, y1, c1] = rings[k + 1];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU;
      S.poly([[Math.sin(a) * r0, y0, Math.cos(a) * r0], [Math.sin(b) * r0, y0, Math.cos(b) * r0], [Math.sin(b) * r1, y1, Math.cos(b) * r1], [Math.sin(a) * r1, y1, Math.cos(a) * r1]], '~plaster', [c0, c0, c1, c1], 1.5);
    }
  }
  // the door: on the wall, then up the cone (rc: the cone's radius where the door's top is)
  const r0 = R + 0.05, rc = R - ((R - R * 0.62) * (1.65 - wall)) / ((H - wall) * 0.38);
  S.poly([[-0.62, 0, r0], [0.62, 0, r0], [0.6, wall, R + 0.03], [-0.6, wall, R + 0.03]], 'flat', C.door);
  S.poly([[-0.6, wall, R + 0.03], [0.6, wall, R + 0.03], [0, 1.65, rc + 0.04]], 'flat', C.door);
  S.tube([0, H - 0.4, 0], [0, H + 1.1, 0], 0.07, 0.05, 6, 'planks', C.pole);
  S.poly([[0, H + 1.05, 0.03], [0, H + 0.62, 0.03], [0.85, H + 0.86, 0.03]], '~plaster', C.red);
  if (!near) return;
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * TAU;
    if (Math.abs(Math.sin(a / 2)) < 0.3) continue; // (none across the door)
    S.tube([Math.sin(a) * R * 0.66, wall + (H - wall) * 0.33, Math.cos(a) * R * 0.66], [Math.sin(a) * (R + 1.0), 0, Math.cos(a) * (R + 1.0)], 0.014, 0.014, 3, 'plaster', C.net);
  }
}
// A banner pole: a crossbar with a red banner hung from it, horns on its top (the orcs' sign)
function totem(S, near) {
  S.tube([0, 0, 0], [0, 5.0, 0], 0.09, 0.07, 7, 'planks', C.pole);
  S.tube([-0.62, 4.35, 0.02], [0.62, 4.35, 0.02], 0.05, 0.05, 6, 'planks', C.pole);
  S.poly([[-0.52, 4.3, 0.08], [-0.52, 2.65, 0.08], [0, 2.3, 0.08], [0.52, 2.65, 0.08], [0.52, 4.3, 0.08]], '~plaster', [C.red, C.redDark, C.redDark, C.redDark, C.red], 1.2);
  S.poly([[-0.18, 3.85, 0.09], [-0.18, 3.0, 0.09], [0.18, 3.0, 0.09], [0.18, 3.85, 0.09]], '~plaster', C.bone, 1.2);
  for (const s of [-1, 1]) S.tube([s * 0.05, 4.9, 0], [s * 0.42, 5.35, 0], 0.07, 0.01, 6, '~plaster', C.bone);
  if (near) S.tube([-0.55, 4.33, 0.03], [-0.55, 3.9, 0.04], 0.01, 0.01, 3, 'plaster', C.net);
}
// A log to sit on by the fire, its cut ends light
function log(S) {
  S.tube([-1.15, 0.21, 0], [1.15, 0.19, 0.04], 0.22, 0.19, 9, '~planks', C.bark, { caps: C.cut, tile: 0.9 });
  S.tube([0.3, 0.3, 0.12], [0.55, 0.48, 0.32], 0.06, 0.03, 5, '~planks', C.bark);
}
// A woodpile: logs in rows, fewer up, a stake at each end
function woodpile(S) {
  const r = 0.13;
  for (let row = 0, y = r; row < 4; row++, y += r * 1.72)
    for (let i = 0; i < 4 - row; i++) {
      const z = (i - (3 - row) / 2) * r * 2.02;
      S.tube([-0.85 + ((i * 0.07 + row * 0.05) % 0.12), y, z], [0.85 - ((i * 0.05) % 0.1), y, z + 0.02], r, r * 0.92, 6, '~planks', C.bark, { caps: C.cut, tile: 0.9 });
    }
  for (const s of [-1, 1]) S.tube([s * 0.95, 0, -0.5], [s * 0.95, 0.95, -0.5], 0.045, 0.04, 5, 'planks', C.pole), S.tube([s * 0.95, 0, 0.5], [s * 0.95, 0.95, 0.5], 0.045, 0.04, 5, 'planks', C.pole);
}
// A rowboat pulled up on the sand, a little over on its side: painted strakes, tarred keel, two thwarts and the oars
function rowboat(S, near) {
  const secs = [[-2.0, 0.5, 0.62], [-1.2, 0.68, 0.56], [0, 0.72, 0.52], [1.1, 0.55, 0.58], [1.85, 0.1, 0.76]]; // [z, half beam, gunwale's height]
  const roll = 0.16, R = ([x, y, z]) => [x * Math.cos(roll) - y * Math.sin(roll), x * Math.sin(roll) + y * Math.cos(roll) + 0.12, z];
  for (let i = 0; i < secs.length - 1; i++) {
    const [z0, w0, g0] = secs[i], [z1, w1, g1] = secs[i + 1];
    for (const s of [-1, 1]) {
      const strake = [[s * w0, g0, z0], [s * w0 * 0.82, 0.16, z0], [s * w1 * 0.82, 0.16, z1], [s * w1, g1, z1]].map(R), keel = [[s * w0 * 0.82, 0.16, z0], [0, 0, z0], [0, 0, z1], [s * w1 * 0.82, 0.16, z1]].map(R);
      S.poly(s < 0 ? strake : strake.reverse(), '~planks', C.paint, 0.8);
      S.poly(s < 0 ? keel : keel.reverse(), '~planks', C.tar, 0.8);
    }
  }
  S.poly([[0.41, 0.16, -2.0], [0, 0, -2.0], [-0.41, 0.16, -2.0], [-0.5, 0.62, -2.0], [0.5, 0.62, -2.0]].map(R), '~planks', C.plank, 0.8);
  for (const z of [-0.9, 0.6]) S.box(R([0, 0.4, z]), [0.6, 0.03, 0.13], '~planks', C.plank, C.plank, 0, 0.8);
  if (near) for (const s of [-1, 1]) S.tube(R([s * 0.25, 0.45, -1.5]), R([s * 0.15, 0.47, 1.4]), 0.03, 0.03, 5, '~planks', C.plank);
}
// A net hung to dry between two posts, sagging, its floats along the top
function netRack(S, near) {
  for (const s of [-1, 1]) S.tube([s * 1.4, 0, 0], [s * 1.4, 2.15, 0], 0.065, 0.055, 6, 'planks', C.pole);
  S.tube([-1.55, 2.0, 0], [1.55, 2.0, 0], 0.045, 0.045, 6, 'planks', C.pole);
  const sag = x => 0.25 * (1 - (x / 1.3) * (x / 1.3)), w = 0.018;
  for (let x = -1.3; x <= 1.31; x += 0.26) S.poly([[x - w, 1.97, 0.03], [x - w, 0.55 + sag(x), 0.03 + sag(x) * 0.4], [x + w, 0.55 + sag(x), 0.03 + sag(x) * 0.4], [x + w, 1.97, 0.03]], 'flat', C.net);
  if (!near) return;
  for (let y = 0.7; y < 1.95; y += 0.26)
    for (let x = -1.3; x < 1.3; x += 0.26) {
      const k = Math.max(0, Math.min(1, (y - 0.55) / 1.42)), d0 = sag(x) * (1 - k), d1 = sag(x + 0.26) * (1 - k);
      S.poly([[x, y - w + d0 * 0.2, 0.03 + d0 * 0.4], [x + 0.26, y - w + d1 * 0.2, 0.03 + d1 * 0.4], [x + 0.26, y + w + d1 * 0.2, 0.03 + d1 * 0.4], [x, y + w + d0 * 0.2, 0.03 + d0 * 0.4]], 'flat', C.net);
    }
  for (let x = -1.2; x <= 1.21; x += 0.4) S.box([x, 1.94, 0.05], [0.07, 0.05, 0.05], 'flat', C.straw);
}
// A wayside shrine: a stone foot, a post, a little roofed niche with its dark inside
function shrine(S) {
  S.box([0, 0.2, 0], [0.42, 0.2, 0.42], '~stone', C.stone, C.moss, 0, 1.2);
  S.box([0, 0.85, 0], [0.09, 0.45, 0.09], 'planks', C.pole, C.pole);
  S.box([0, 1.55, 0], [0.32, 0.3, 0.24], '~plaster', C.white, C.white, 0, 1);
  S.poly([[-0.22, 1.3, 0.245], [0.22, 1.3, 0.245], [0.22, 1.74, 0.245], [-0.22, 1.74, 0.245]], 'flat', C.door);
  // its roof: two slopes and their gables (the roof's picture: the kit's tiles, the colour a house's roof would have)
  for (const s of [-1, 1]) S.poly(s < 0 ? [[0, 2.15, 0.4], [0, 2.15, -0.38], [-0.46, 1.78, -0.38], [-0.46, 1.78, 0.4]] : [[0, 2.15, -0.38], [0, 2.15, 0.4], [0.46, 1.78, 0.4], [0.46, 1.78, -0.38]], 'tiles', C.white, 0.7);
  for (const z of [-0.37, 0.39]) S.poly(z > 0 ? [[-0.4, 1.83, z], [0.4, 1.83, z], [0, 2.13, z]] : [[0.4, 1.83, z], [-0.4, 1.83, z], [0, 2.13, z]], 'planks', C.pole);
}
// A ruined wall: a stretch of stone, broken along its top, mossy at its foot, a few of its stones fallen before it
function wallRuin(S, near) {
  const xs = [-2.6, -1.9, -1.1, -0.4, 0.5, 1.3, 2.0, 2.6], hs = [0.9, 1.7, 2.5, 2.2, 2.7, 1.9, 1.2, 0.8], d = 0.36;
  const col = y => mixC(C.moss, C.stone, Math.min(1, y / 0.9));
  for (let i = 0; i < xs.length - 1; i++) {
    const [x0, x1, h0, h1] = [xs[i], xs[i + 1], hs[i], hs[i + 1]];
    S.poly([[x0, 0, d], [x1, 0, d], [x1, h1, d], [x0, h0, d]], '~stone', [col(0), col(0), col(h1), col(h0)], 1.6);
    S.poly([[x1, 0, -d], [x0, 0, -d], [x0, h0, -d], [x1, h1, -d]], '~stone', [col(0), col(0), col(h0), col(h1)], 1.6);
    S.poly([[x0, h0, d], [x1, h1, d], [x1, h1, -d], [x0, h0, -d]], '~stone', col(3), 1.6);
  }
  S.poly([[xs[0], 0, -d], [xs[0], 0, d], [xs[0], hs[0], d], [xs[0], hs[0], -d]], '~stone', [col(0), col(0), col(hs[0]), col(hs[0])], 1.6);
  const e = xs.length - 1;
  S.poly([[xs[e], 0, d], [xs[e], 0, -d], [xs[e], hs[e], -d], [xs[e], hs[e], d]], '~stone', [col(0), col(0), col(hs[e]), col(hs[e])], 1.6);
  if (!near) return;
  S.box([1.0, 0.22, 1.1], [0.38, 0.22, 0.3], '~stone', C.stone, C.moss, 0.4, 1.2);
  S.box([-1.6, 0.17, 0.95], [0.3, 0.17, 0.26], '~stone', C.stone, C.moss, -0.7, 1.2);
  S.box([0.2, 0.15, -1.0], [0.28, 0.15, 0.24], '~stone', C.stone, C.moss, 1.1, 1.2);
}
// Driftwood: a bleached trunk, bent, a stub of a branch
function driftwood(S) {
  S.tube([-1.4, 0.12, -0.1], [0.2, 0.16, 0.12], 0.16, 0.13, 7, '~planks', C.drift, { caps: C.drift });
  S.tube([0.2, 0.16, 0.12], [1.3, 0.1, -0.2], 0.13, 0.06, 7, '~planks', C.drift);
  S.tube([-0.4, 0.18, 0.0], [-0.1, 0.32, 0.55], 0.05, 0.02, 5, '~planks', C.drift);
}
// A scarecrow in a field: a post, a crossbar, a coat of sacking, a straw hat
function scarecrow(S) {
  S.tube([0, 0, 0], [0, 2.3, 0], 0.05, 0.045, 6, 'planks', C.pole);
  S.tube([-0.8, 1.65, 0], [0.8, 1.65, 0], 0.04, 0.04, 5, 'planks', C.pole);
  S.box([0, 1.35, 0], [0.3, 0.42, 0.14], '~plaster', C.coat, C.coat, 0, 1);
  for (const s of [-1, 1]) S.box([s * 0.55, 1.63, 0], [0.26, 0.09, 0.09], '~plaster', C.coat, C.coat, 0, 1);
  S.box([0, 1.98, 0], [0.13, 0.15, 0.12], 'straw', C.straw, C.straw, 0, 0.6);
  S.tube([0, 2.12, 0], [0, 2.42, 0], 0.36, 0.02, 10, 'straw', C.straw, { caps: C.straw, tile: 0.6 });
}

// ---- a town's wall and its gate (Южные Врата; shared/island-gate.js lays them): stone in courses, a foot that goes
// on down into the ground (a stretch stands on the lowest of the land under it), battlements along its top
const STONE = 3.2; // m: the stone's picture on a wall (its blocks as big as the concept's)
const course = y => mixC(C.wallLow, C.wall, Math.max(0, Math.min(1, (y + 0.5) / 1.6))); // (darker at the foot: earth and moss)
// a block of wall: x0..x1 along it, z0..z1 across it, from y0 up to y1, its six faces but the foot (stone)
function block(S, x0, x1, z0, z1, y0, y1, top = C.wallTop) {
  const P = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
  for (const f of [[3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4]]) S.poly(f.map(i => P[i]), '~stone', f.map(i => course(P[i][1])), STONE);
  S.poly([P[7], P[6], P[5], P[4]], '~stone', top, STONE);
}
// merlons along a wall's top from x0 to x1 on both its edges (z: its half thickness)
function merlons(S, x0, x1, z, y) {
  const n = Math.max(1, Math.round((x1 - x0) / 1.6)), w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) for (const e of [-1, 1]) block(S, x0 + i * w + w * 0.2, x0 + i * w + w * 0.8, e > 0 ? z - 0.42 : -z, e > 0 ? z : -z + 0.42, y, y + 1.05);
}
// a banner of the town: blue cloth hung flat on a face (at z, looking along `face`: +1 or -1), a gold shield on it
function banner(S, x, y, z, face, h = 3.4) {
  const w = 0.62, pts = [[x - w, y, z], [x - w, y - h + 0.4, z], [x, y - h, z], [x + w, y - h + 0.4, z], [x + w, y, z]], col = [C.blue, C.blueDark, C.blueDark, C.blueDark, C.blue];
  S.poly(face > 0 ? pts : pts.slice().reverse(), '~plaster', face > 0 ? col : col.slice().reverse(), 1.2);
  const sh = [[x - 0.3, y - 0.8, z + face * 0.01], [x - 0.3, y - 1.5, z + face * 0.01], [x, y - 1.85, z + face * 0.01], [x + 0.3, y - 1.5, z + face * 0.01], [x + 0.3, y - 0.8, z + face * 0.01]];
  S.poly(face > 0 ? sh : sh.slice().reverse(), '~plaster', C.gold, 1.2);
  S.tube([x - w - 0.12, y + 0.05, z + face * 0.06], [x + w + 0.12, y + 0.05, z + face * 0.06], 0.045, 0.045, 5, 'planks', C.pole);
}
// A stretch of the town's wall, 6 m along x, 1.8 m thick, its walk 6 m up, battlements on both edges
function townWall(S, near) {
  const L = 3.02, T = 0.9, H = 6;
  block(S, -L, L, -T, T, -2, H);
  if (near) merlons(S, -L, L, T, H);
  else block(S, -L, L, -T, T, H, H + 0.8);
}
// A gate tower: a stone foot, a timbered storey that juts out a little over it, a steep roof of slate, a pennant
function gateTower(S, near) {
  const R = 2.5, F = 8.2, J = 0.3, U = 12, E = 0.55, top = 19.5;
  block(S, -R, R, -R, R, -2, F);
  // the timbered storey: white plaster, dark beams at its corners, along its foot and its top, braces between
  const r = R + J;
  for (let k = 0; k < 4; k++) {
    const turn = (k * Math.PI) / 2, c = Math.cos(turn), sn = Math.sin(turn), P = (a, y, b) => [a * c + b * sn, y, -a * sn + b * c];
    S.poly([P(-r, F, r), P(r, F, r), P(r, U, r), P(-r, U, r)], '~plaster', C.white, 1.4);
    S.poly([P(-r, F, r), P(-r, F, r - J - 0.02), P(r, F, r - J - 0.02), P(r, F, r)], '~stone', C.wallLow, STONE); // (its underside, where it juts out)
    S.poly([P(-0.55, F + 1.2, r + 0.02), P(0.55, F + 1.2, r + 0.02), P(0.55, F + 2.9, r + 0.02), P(-0.55, F + 2.9, r + 0.02)], 'flat', C.door);
    // (the stone foot's arrow slit)
    S.poly([P(-0.16, 3.6, R + 0.02), P(0.16, 3.6, R + 0.02), P(0.16, 5.4, R + 0.02), P(-0.16, 5.4, R + 0.02)], 'flat', C.door);
    if (!near) continue;
    for (const [a0, y0, a1, y1] of [[-r, F, r, F + 0.22], [-r, U - 0.22, r, U], [-r, F, -r + 0.22, U], [r - 0.22, F, r, U], [-1.3, F, -1.08, U], [1.08, F, 1.3, U]])
      S.poly([P(a0, y0, r + 0.05), P(a1, y0, r + 0.05), P(a1, y1, r + 0.05), P(a0, y1, r + 0.05)], 'planks', C.beam, 1);
    for (const e of [-1, 1]) S.tube(P(e * 1.3, F + 0.2, r + 0.06), P(e * r * 0.95, U - 0.25, r + 0.06), 0.09, 0.09, 4, 'planks', C.beam);
  }
  // the roof: four steep slopes from the eaves to a point, a pennant on its pole
  const e = r + E, eaves = U - 0.15, low = [[-e, eaves, e], [e, eaves, e], [e, eaves, -e], [-e, eaves, -e]];
  for (let k = 0; k < 4; k++) S.poly([low[k], low[(k + 1) % 4], [0, top, 0]], '~tiles', [C.slateLow, C.slateLow, C.slate], 1.4);
  S.poly([[-e, eaves, -e], [e, eaves, -e], [e, eaves, e], [-e, eaves, e]], 'planks', C.beam, 1.2);
  S.tube([0, top - 0.3, 0], [0, top + 2.4, 0], 0.06, 0.04, 5, 'iron', C.iron);
  S.poly([[0, top + 2.35, 0.02], [0, top + 1.6, 0.02], [1.5, top + 2.0, 0.02]], '~plaster', C.blue, 1.2);
  S.poly([[0, top + 1.6, -0.02], [0, top + 2.35, -0.02], [1.5, top + 2.0, -0.02]], '~plaster', C.blue, 1.2);
  if (near) banner(S, 0, F - 0.5, R + 0.06, 1, 3.6);
}
// The gate's arch: the road runs through it along z. Its gateway 14.8 m wide under a round arch (8.4 m at its
// crown), a pier of stone either side, a ring of lighter stones round the arch, battlements along its top, its two
// wooden leaves swung open against the piers, banners on its faces
function gateArch(S, near) {
  const A = 7.4, P = 10, D = 2.2, H = 10.5, spring = 5.2, crown = 8.4, R = (A * A + (crown - spring) * (crown - spring)) / (2 * (crown - spring)), cy = crown - R, n = 14;
  const arc = Array.from({ length: n + 1 }, (_, i) => {
    const x = -A + (2 * A * i) / n;
    return [x, cy + Math.sqrt(R * R - x * x)];
  });
  for (const e of [-1, 1]) block(S, e > 0 ? A : -P, e > 0 ? P : -A, -D, D, -1.6, H);
  // the span over the road: its two faces from the arch up to the top, its top, and the arch's underside
  for (const z of [-D, D])
    for (let i = 0; i < n; i++) {
      const [x0, y0] = arc[i], [x1, y1] = arc[i + 1], q = [[x0, y0, z], [x1, y1, z], [x1, H, z], [x0, H, z]];
      S.poly(z > 0 ? q : q.slice().reverse(), '~stone', [C.wall, C.wall, C.wallTop, C.wallTop], STONE);
      // (the ring of lighter stones round the arch, a little out of the face)
      const t = 0.75 / R, o0 = [x0 * (1 + t), cy + (y0 - cy) * (1 + t)], o1 = [x1 * (1 + t), cy + (y1 - cy) * (1 + t)], zz = z + Math.sign(z) * 0.06;
      const ring = [[x0, y0, zz], [x1, y1, zz], [o1[0], o1[1], zz], [o0[0], o0[1], zz]];
      S.poly(z > 0 ? ring : ring.slice().reverse(), '~stone', C.ring, 1.2);
    }
  S.poly([[-P, H, D], [P, H, D], [P, H, -D], [-P, H, -D]], '~stone', C.wallTop, STONE);
  for (let i = 0; i < n; i++) {
    const [x0, y0] = arc[i], [x1, y1] = arc[i + 1];
    S.poly([[x0, y0, -D], [x1, y1, -D], [x1, y1, D], [x0, y0, D]], '~stone', C.wallLow, STONE);
  }
  if (near) merlons(S, -P, P, D, H);
  else block(S, -P, P, -D, D, H, H + 0.8);
  // the leaves: swung open, flat against the piers' inner faces; planks, two iron bands
  for (const e of [-1, 1]) {
    const x = e * (A - 0.1);
    S.box([x, 2.6, 0], [0.1, 2.6, 1.8], 'planks', C.pole, C.pole, 0, 1);
    if (!near) continue;
    for (const y of [1.0, 4.0]) S.box([x - e * 0.1, y, 0], [0.03, 0.09, 1.82], 'flat', C.iron, C.iron);
  }
  if (!near) return;
  for (const z of [-D - 0.04, D + 0.04]) for (const e of [-1, 1]) banner(S, e * (A + 1.3), H - 0.6, z, Math.sign(z), 4);
}

// ---- a farm's beasts' things (shared/island-fences.js)
// A lean-to shelter for a pen's beasts: four posts, a roof of planks sloping to the back, a back wall of planks, its
// front open (it looks along +z)
function shelter(S, near) {
  const W = 2.1, D = 1.45, hi = 2.55, lo = 1.9;
  for (const [x, z, h] of [[-W, D, hi], [W, D, hi], [-W, -D, lo], [W, -D, lo]]) S.tube([x, 0, z], [x, h + 0.1, z], 0.09, 0.08, 6, 'planks', C.pole);
  for (const s of [1, -1]) S.poly(s > 0 ? [[-W - 0.3, lo - 0.05, -D - 0.4], [W + 0.3, lo - 0.05, -D - 0.4], [W + 0.3, hi + 0.1, D + 0.45], [-W - 0.3, hi + 0.1, D + 0.45]] : [[-W - 0.3, hi + 0.06, D + 0.45], [W + 0.3, hi + 0.06, D + 0.45], [W + 0.3, lo - 0.09, -D - 0.4], [-W - 0.3, lo - 0.09, -D - 0.4]], '~planks', s > 0 ? C.bark : C.pole, 1.2);
  S.poly([[W, 0, -D], [-W, 0, -D], [-W, lo, -D], [W, lo, -D]], '~planks', C.plank, 1.2);
  S.poly([[-W, 0, -D + 0.02], [W, 0, -D + 0.02], [W, lo, -D + 0.02], [-W, lo, -D + 0.02]], '~planks', C.bark, 1.2);
  if (!near) return;
  for (const s of [-1, 1]) S.poly(s < 0 ? [[-W, 0, -D], [-W, 0, D * 0.2], [-W, lo + 0.3, D * 0.2], [-W, lo, -D]] : [[W, 0, D * 0.2], [W, 0, -D], [W, lo, -D], [W, lo + 0.3, D * 0.2]], '~planks', C.plank, 1.2);
  S.box([0.6, 0.35, -D + 0.5], [0.5, 0.35, 0.4], 'straw', C.straw, C.straw, 0, 0.6);
}
// A trough: a long box of planks, water in it
function trough(S) {
  const L = 1.0, Wd = 0.3, H = 0.5;
  S.box([0, H / 2, 0], [L, H / 2, Wd], '~planks', C.plank, C.bark, 0, 0.9);
  S.poly([[-L + 0.06, H - 0.08, Wd - 0.06], [L - 0.06, H - 0.08, Wd - 0.06], [L - 0.06, H - 0.08, -Wd + 0.06], [-L + 0.06, H - 0.08, -Wd + 0.06]], 'flat', C.water);
}
// A farm's gate in its fence by the road: two stout posts, a beam over them, its leaf swung open towards +z
function farmGate(S, near) {
  for (const s of [-1, 1]) S.tube([s * 2.03, 0, 0], [s * 2.03, 1.75, 0], 0.11, 0.1, 6, 'planks', C.pole);
  S.tube([-2.2, 1.68, 0], [2.2, 1.68, 0], 0.08, 0.08, 6, 'planks', C.pole);
  // (the leaf: hinged on the right post, three rails and a brace)
  const x = 1.9, L = 1.85;
  for (const y of [0.3, 0.7, 1.1]) S.box([x, y, L / 2], [0.04, 0.06, L / 2], '~planks', C.plank, C.plank, 0, 0.9);
  if (!near) return;
  S.box([x, 0.7, 0.05], [0.05, 0.48, 0.05], '~planks', C.plank, C.plank);
  S.box([x, 0.7, L - 0.05], [0.05, 0.48, 0.05], '~planks', C.plank, C.plank);
  S.tube([x, 0.32, 0.1], [x, 1.08, L - 0.1], 0.04, 0.04, 4, '~planks', C.plank);
}

/** The shapes, by the name of their kind. */
const MAKE = { 'tent-a': tentA, 'tent-bell': tentBell, totem, log, woodpile, rowboat, 'net-rack': netRack, 'wayside-shrine': shrine, 'wall-ruin': wallRuin, driftwood, scarecrow, 'town-wall': townWall, 'gate-tower': gateTower, 'gate-arch': gateArch, shelter, trough, 'farm-gate': farmGate };
/** Which shapes have a far look (what is seen across the meadow; a small thing is gone past the near reach). */
const FAR = new Set(['tent-a', 'tent-bell', 'totem', 'wall-ruin', 'net-rack', 'rowboat', 'town-wall', 'gate-tower', 'gate-arch', 'shelter', 'farm-gate']);
export const CODE_SHAPES = Object.keys(MAKE);

/**
 * Every code shape: name → {near, far} as plain arrays (far: null if it has none).
 * @param {(layer: string) => number} layerOf  a layer's number in the kit's texture (client/zone-kit.js LAYERS)
 */
export function codeShapes(layerOf) {
  const out = new Map();
  for (const [name, make] of Object.entries({ ...MAKE, ...MORE_SHAPES, ...SETTLE_SHAPES })) {
    const near = new Shape(layerOf), far = new Shape(layerOf), seen = FAR.has(name) || MORE_FAR.has(name) || SETTLE_FAR.has(name);
    make(near, true);
    if (seen) make(far, false);
    out.set(name, { near: near.done(), far: seen ? far.done() : null });
  }
  return out;
}
/** A shape's size, m: [width (x), depth (z), height] (as zone-kit.json gives a model's). */
export function sizeOf(arrays) {
  const p = arrays.position, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) (lo[k] = Math.min(lo[k], p[i + k])), (hi[k] = Math.max(hi[k], p[i + k]));
  return [hi[0] - lo[0], hi[2] - lo[2], hi[1]];
}
