// The glens' streams and the nooks' ponds, drawn (the Sim's: shared/glens.js W.glens, W.nooks; config/glens.js). The
// Sim knows a dry bed and a hollow; the water is the picture's alone: a ribbon laid along a glen's bed, following
// the ground's own triangles a hand over them, a round of level water in a pond's hollow. It decides nothing.
// The water is the lakes' own material (island.js: the same recipe, so the same shader, built with the game): a
// thing of the scene a glen and a pond, each with its own round for the camera's view: what is not looked at is not drawn.
import * as THREE from 'three';
import { GLENS } from '../shared/config/glens.js';
import { paintWater } from './paint.js';

// (the picture's own numbers) part: m between two rows of a ribbon's points; across: its points across the stream;
// fan: a pond's round has so many sides; from: m from a glen's upper end its stream begins (its spring)
// wander: the stream's middle wanders this share of the room the bed leaves it, its width changes by `ragged` of
// itself, in waves of `wave` m (two of them, the second finer)
const LOOK = { color: 0x2c6c7c, opacity: 0.56, roughness: 0.12, metalness: 0.05, part: 1.5, across: 4, fan: 28, from: 9, pond: 1.3, wander: 0.8, ragged: 0.28, wave: [23, 7.3] };

/** @param scene @param W  the island (shared/island.js buildIsland) @returns {{meshes: import('three').Mesh[]}} */
export function buildGlens(scene, W) {
  const mat = paintWater(new THREE.MeshStandardMaterial({ color: LOOK.color, roughness: LOOK.roughness, metalness: LOOK.metalness, transparent: true, opacity: LOOK.opacity }));
  const meshes = [], add = (pos, idx) => {
    if (!idx.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'glen-water';
    mesh.receiveShadow = true;
    scene.add(mesh);
    meshes.push(mesh);
  };
  const lift = GLENS.stream.lift, ground = (x, z) => W.groundAt(x, z) + lift;
  // a stream: rows of points across the bed, a row every LOOK.part m of the line
  for (const g of W.glens || []) {
    const pos = [], idx = [], n = LOOK.across;
    let rows = 0;
    for (let i = 0; i < g.line.length - 1; i++) {
      const a = g.line[i], b = g.line[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, m = Math.max(1, Math.round(l / LOOK.part));
      for (let k = i ? 1 : 0; k <= m; k++) {
        const t = k / m, s = a.s + (b.s - a.s) * t;
        if (s < LOOK.from) continue;
        // (it grows from a trickle at its spring to its width)
        const bed = a.b + (b.b - a.b) * t, px = -(b.z - a.z) / l, pz = (b.x - a.x) / l, w1 = Math.sin((s / LOOK.wave[0]) * 6.283 + g.x), w2 = Math.sin((s / LOOK.wave[1]) * 6.283 + g.z);
        const half = bed * GLENS.stream.w * Math.min(1, 0.25 + (s - LOOK.from) / 40) * (1 + LOOK.ragged * (0.6 * w2 + 0.4 * Math.cos((s / LOOK.wave[0]) * 9.1))), off = (bed - half - 0.3) * LOOK.wander * w1;
        const x = a.x + (b.x - a.x) * t + px * off, z = a.z + (b.z - a.z) * t + pz * off;
        for (let j = 0; j <= n; j++) {
          const d = (j / n) * 2 - 1, qx = x + px * d * half, qz = z + pz * d * half;
          pos.push(qx, ground(qx, qz), qz);
        }
        if (rows++) for (let j = 0; j < n; j++) {
          const p = (rows - 2) * (n + 1) + j, q = p + n + 1;
          idx.push(p, p + 1, q, p + 1, q + 1, q); // (its face up)
        }
      }
    }
    add(pos, idx);
  }
  // a pond: a round of level water over its hollow (the land round it hides its rim)
  for (const q of W.nooks || []) {
    if (!q.pond) continue;
    const pos = [q.pond.x, q.pond.level, q.pond.z], idx = [], r = q.pond.r * LOOK.pond;
    for (let k = 0; k < LOOK.fan; k++) {
      const a = (k / LOOK.fan) * Math.PI * 2;
      pos.push(q.pond.x + Math.sin(a) * r, q.pond.level, q.pond.z + Math.cos(a) * r);
      idx.push(0, 1 + k, 1 + ((k + 1) % LOOK.fan));
    }
    add(pos, idx);
  }
  return { meshes };
}
