// The mine's look on the page (client/mine-view.js, mine-props.js): its numbers, the light baked into its rock and
// things, the pictures of its stone and timber. The picture's own: the Sim knows nothing of it.
import * as THREE from 'three';
import { rng } from '../shared/noise.js';

// The look (the picture's numbers, not the game's). rock, ground: the stone's own colours; ambient: the share of it a
// stone keeps far from every light; lamp, crystal, day: a light's colour (linear), m it reaches, how strong at its
// heart; wall: rows from under the floor to over the ceiling, m it bulges into the rock [least, most], m of its waves;
// roofUp: m the ceiling rises at most over its plan; air: the dark under the rock (colours linear; m of the fog;
// the sun's and the sky's light on her and the creatures: a dim warm fill)
export const LOOK = {
  rock: 0x7b6a5a, ground: 0x6a5a48, wet: 0x3c3a36, vein: [0.25, 0.55, 0.95], ambient: 0.12,
  lamp: { c: [1.0, 0.62, 0.3], r: 15, k: 1.25 },
  crystal: { c: [0.3, 0.68, 1.0], r: 7, k: 0.5 },
  day: { c: [0.8, 0.88, 1.0], r: 20, k: 1.1 },
  wall: { rows: 5, out: [0.1, 0.6], wave: 1.8 },
  roofUp: 0.8,
  air: { bg: [0.008, 0.007, 0.006], fog: [0.016, 0.013, 0.011], near: 10, far: 85, sun: 0.4, sunC: [1, 0.8, 0.6], hemi: 1.0, hemiC: [1, 0.85, 0.68], back: 0.2 },
};

/**
 * The lights the rock is lit by, baked (lamps, crystals, daylight), kept in squares of 16 m.
 * @param S  the plan (W.shaft) @returns {(x:number, y:number, z:number, base:THREE.Color, out:THREE.Color) => THREE.Color}
 */
export function bakeOf(S) {
  const list = [], SQ = 16, grid = new Map(), add = (x, y, z, L) => list.push({ x, y, z, c: L.c, r: L.r, k: L.k });
  for (const l of S.lamps) add(l.x, l.y, l.z, LOOK.lamp);
  for (const c of S.crystals) add(c.x, c.y + 0.6, c.z, LOOK.crystal);
  add(S.rubble.x, S.rubble.y + 3, S.rubble.z, LOOK.day); // (the daylight down the shaft, on its heap)
  add(S.mouth.x + 1, S.mouth.y + 2, S.mouth.z, LOOK.day); // (and in the adit's mouth)
  for (const L of list) {
    const key = Math.floor(L.x / SQ) * 100000 + Math.floor(L.z / SQ);
    (grid.get(key) || grid.set(key, []).get(key)).push(L);
  }
  return (x, y, z, base, out) => {
    let r = LOOK.ambient, gr = LOOK.ambient, b = LOOK.ambient;
    const gx = Math.floor(x / SQ), gz = Math.floor(z / SQ);
    for (let a = -1; a <= 1; a++)
      for (let c = -1; c <= 1; c++)
        for (const L of grid.get((gx + a) * 100000 + gz + c) || []) {
          const d = Math.hypot(L.x - x, (L.y - y) * 0.8, L.z - z);
          if (d >= L.r) continue;
          const f = L.k * (1 - d / L.r) ** 1.7;
          r += L.c[0] * f;
          gr += L.c[1] * f;
          b += L.c[2] * f;
        }
    return out.setRGB(base.r * r, base.g * gr, base.b * b);
  };
}

/** A shape of triangles from flat lists of places, colours and pictures' places. */
export function shape(pos, cols, uvs) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeBoundingSphere();
  return geo;
}

// ---- the pictures, drawn once on a canvas each: the rock (layers, cracks, a seam of ore), the floor (grit and
// stones in trodden earth), the timber (grain): light grey, the colours are the light's and the stone's
const pics = {};
function canvasTex(key, draw) {
  if (pics[key]) return pics[key];
  const N = 256, c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d');
  draw(x, N, rng(key.length * 977 + 13));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return (pics[key] = t);
}
// (a blotch drawn again across each edge: the picture repeats without a seam)
const blot = (x, N, px, py, rx, ry, fill) => {
  x.fillStyle = fill;
  for (const [ox, oy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N]]) {
    x.beginPath();
    x.ellipse(px + ox, py + oy, rx, ry, 0, 0, 6.283);
    x.fill();
  }
};
export const rockTex = () =>
  canvasTex('rock', (x, N, R) => {
    x.fillStyle = '#a8a8a8';
    x.fillRect(0, 0, N, N);
    for (let k = 0; k < 700; k++) {
      const v = (120 + R() * 110) | 0;
      blot(x, N, R() * N, R() * N, 4 + R() * 22, 2 + R() * 7, `rgba(${v},${v - 6},${v - 14},0.22)`);
    }
    x.strokeStyle = 'rgba(40,34,28,0.32)';
    for (let k = 0; k < 26; k++) {
      x.lineWidth = 0.6 + R() * 1.2;
      x.beginPath();
      let px = R() * N, py = R() * N;
      x.moveTo(px, py);
      for (let m = 0; m < 6; m++) x.lineTo((px += (R() - 0.35) * 36), (py += (R() - 0.5) * (k % 3 ? 10 : 30)));
      x.stroke();
    }
  });
export const groundTex = () =>
  canvasTex('ground', (x, N, R) => {
    x.fillStyle = '#9a9a9a';
    x.fillRect(0, 0, N, N);
    for (let k = 0; k < 1600; k++) {
      const v = (90 + R() * 130) | 0, r = 0.8 + R() * (k % 7 ? 3 : 9);
      blot(x, N, R() * N, R() * N, r, r * (0.6 + R() * 0.4), `rgba(${v},${v - 4},${v - 10},${k % 7 ? 0.5 : 0.25})`);
    }
  });
export const woodTex = () =>
  canvasTex('wood', (x, N, R) => {
    x.fillStyle = '#b8b0a4';
    x.fillRect(0, 0, N, N);
    for (let k = 0; k < 90; k++) {
      const v = (110 + R() * 90) | 0, y = R() * N;
      x.fillStyle = `rgba(${v},${v - 10},${v - 22},0.35)`;
      x.fillRect(0, y, N, 1 + R() * 3);
    }
    for (let k = 0; k < 14; k++) blot(x, N, R() * N, R() * N, 2 + R() * 4, 1 + R() * 2, 'rgba(50,36,24,0.5)');
  });

