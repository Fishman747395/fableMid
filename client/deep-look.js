// The deep dungeons' look on the page (client/deep-view.js, deep-props.js, deep-door.js): each dungeon's stone, light,
// air and things, by its key (config/deep.js DEEP), the light baked into its rock as it is built (no real light: a
// light each would weigh on every shader, CLAUDE.md), and the pictures of its stone. The picture's own: the Sim knows
// nothing of it.
import * as THREE from 'three';
import { rng } from '../shared/noise.js';

// A dungeon's look. rock, ground: the stone's own colours (its walls and ceiling; its floor); pic: the walls' picture
// ('brick': laid courses, else the mine's rock); ambient: the share of its colour a stone keeps far from every light;
// lamp: its lamps' light (colour, linear; m it reaches; how strong at its heart), one on its walls every `every` m;
// glow: the light of its own things (crystals, embers, caps: colour, m, strength); things: what stands in it
// (deep-props.js); air: the dark under the rock (colours linear; m of the fog; the sun's and the sky's light on her and
// the creatures: a dim fill of its own colour); door: the island's door's stone and the glow in its mouth
export const DEEP_LOOK = {
  bobr: {
    rock: 0x9a5a46, ground: 0x7a6a5a, pic: 'brick', ambient: 0.2, every: 12,
    lamp: { c: [1.0, 0.6, 0.28], r: 19, k: 1.3 }, glow: { c: [1.0, 0.5, 0.2], r: 6, k: 0.5 },
    things: ['kegs', 'crates', 'cannons'],
    air: { bg: [0.012, 0.008, 0.006], fog: [0.03, 0.02, 0.014], near: 10, far: 90, sun: 0.42, sunC: [1, 0.78, 0.58], hemi: 1.0, hemiC: [1, 0.84, 0.66], back: 0.2 },
    door: { stone: 0x8a4a3a, mouth: 0xff9a4a },
  },
  wars: {
    rock: 0x9a7444, ground: 0xb8925a, pic: 'rock', ambient: 0.24, every: 14,
    lamp: { c: [1.0, 0.72, 0.32], r: 19, k: 1.15 }, glow: { c: [1.0, 0.62, 0.15], r: 9, k: 0.85 },
    things: ['amber', 'resin', 'urns'],
    air: { bg: [0.02, 0.012, 0.004], fog: [0.06, 0.035, 0.012], near: 12, far: 100, sun: 0.5, sunC: [1, 0.8, 0.5], hemi: 1.05, hemiC: [1, 0.85, 0.6], back: 0.22 },
    door: { stone: 0xb08a4a, mouth: 0xffb43a },
  },
  minsk: {
    rock: 0x5a665e, ground: 0x56625c, pic: 'rock', ambient: 0.18, every: 13,
    lamp: { c: [1.0, 0.74, 0.42], r: 18, k: 1.2 }, glow: { c: [0.3, 1.0, 0.6], r: 7, k: 0.6 },
    things: ['pools', 'timber', 'caps', 'carts'],
    air: { bg: [0.006, 0.012, 0.012], fog: [0.012, 0.026, 0.026], near: 8, far: 80, sun: 0.38, sunC: [0.8, 1, 0.9], hemi: 0.95, hemiC: [0.75, 0.95, 0.9], back: 0.2 },
    door: { stone: 0x5a6a62, mouth: 0x5affb0 },
  },
  msk: {
    rock: 0x8aa2b8, ground: 0xc8d8e6, pic: 'rock', ambient: 0.24, every: 15,
    lamp: { c: [0.5, 0.78, 1.0], r: 19, k: 1.1 }, glow: { c: [0.4, 0.8, 1.0], r: 9, k: 0.9 },
    things: ['ice', 'icicles', 'bones'],
    air: { bg: [0.008, 0.014, 0.024], fog: [0.03, 0.05, 0.08], near: 12, far: 95, sun: 0.5, sunC: [0.75, 0.88, 1], hemi: 1.05, hemiC: [0.72, 0.86, 1], back: 0.22 },
    door: { stone: 0x9ab4cc, mouth: 0x8ad8ff },
  },
  kiev: {
    rock: 0x5e5854, ground: 0x7a7470, pic: 'rock', ambient: 0.18, every: 13,
    lamp: { c: [1.0, 0.45, 0.18], r: 18, k: 1.25 }, glow: { c: [1.0, 0.36, 0.12], r: 6, k: 0.7 },
    things: ['bones', 'idols', 'embers'],
    air: { bg: [0.012, 0.01, 0.01], fog: [0.04, 0.034, 0.032], near: 8, far: 80, sun: 0.4, sunC: [1, 0.7, 0.55], hemi: 0.95, hemiC: [0.95, 0.82, 0.74], back: 0.2 },
    door: { stone: 0x6a6460, mouth: 0xff6a2a },
  },
  throne: {
    rock: 0x4a3a3a, ground: 0x56403a, pic: 'rock', ambient: 0.16, every: 12,
    lamp: { c: [1.0, 0.34, 0.14], r: 19, k: 1.35 }, glow: { c: [1.0, 0.22, 0.06], r: 8, k: 0.9 },
    things: ['braziers', 'bones', 'lava'],
    air: { bg: [0.016, 0.004, 0.004], fog: [0.05, 0.012, 0.01], near: 8, far: 85, sun: 0.42, sunC: [1, 0.55, 0.45], hemi: 0.95, hemiC: [1, 0.62, 0.52], back: 0.2 },
    door: { stone: 0x3a2a2a, mouth: 0xff3a1a },
  },
};
/** The look of a dungeon by its key; one it does not know looks as the Casemates. @param {string} key */
export const lookOf = key => DEEP_LOOK[key] || DEEP_LOOK.bobr;

/**
 * The lights a dungeon's rock is lit by, baked: its lamps and its things' glows, kept in squares of 16 m.
 * @param look  its DEEP_LOOK @param {{x:number, y:number, z:number, glow?:boolean}[]} lights
 * @returns {(x:number, y:number, z:number, base:THREE.Color, out:THREE.Color) => THREE.Color}
 */
export function bakeOf(look, lights) {
  const SQ = 16, grid = new Map();
  for (const p of lights) {
    const L = p.glow ? look.glow : look.lamp, key = Math.floor(p.x / SQ) * 100000 + Math.floor(p.z / SQ);
    (grid.get(key) || grid.set(key, []).get(key)).push({ x: p.x, y: p.y, z: p.z, c: L.c, r: L.r, k: L.k });
  }
  return (x, y, z, base, out) => {
    let r = look.ambient, g = look.ambient, b = look.ambient;
    const gx = Math.floor(x / SQ), gz = Math.floor(z / SQ);
    for (let a = -1; a <= 1; a++)
      for (let c = -1; c <= 1; c++)
        for (const L of grid.get((gx + a) * 100000 + gz + c) || []) {
          const d = Math.hypot(L.x - x, (L.y - y) * 0.8, L.z - z);
          if (d >= L.r) continue;
          const f = L.k * (1 - d / L.r) ** 1.7;
          r += L.c[0] * f;
          g += L.c[1] * f;
          b += L.c[2] * f;
        }
    return out.setRGB(base.r * r, base.g * g, base.b * b);
  };
}

// ---- the walls' picture of laid brick (the Casemates'), drawn once on a canvas: light grey, the colours are the light's
// and the stone's (as the mine's rock: client/mine-look.js)
let brick = null;
export function brickTex() {
  if (brick) return brick;
  const N = 256, c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d'), R = rng(4057);
  x.fillStyle = '#7a7a7a'; // (the mortar)
  x.fillRect(0, 0, N, N);
  const rows = 8, h = N / rows, w = N / 4;
  for (let j = 0; j < rows; j++)
    for (let i = -1; i < 5; i++) {
      const v = (150 + R() * 70) | 0, off = j % 2 ? w / 2 : 0;
      x.fillStyle = `rgb(${v},${v - 6},${v - 10})`;
      x.fillRect(i * w + off + 2, j * h + 2, w - 4, h - 4);
      for (let k = 0; k < 6; k++) {
        const s = (90 + R() * 80) | 0;
        x.fillStyle = `rgba(${s},${s},${s},0.25)`;
        x.fillRect(i * w + off + 2 + R() * (w - 8), j * h + 2 + R() * (h - 8), 2 + R() * 6, 1 + R() * 3);
      }
    }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return (brick = t);
}
