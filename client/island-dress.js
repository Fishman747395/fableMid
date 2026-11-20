// The ground the kits wear (the Sim's: shared/island-kits.js W.dress): a place's trodden square and the doorsteps
// before its doors, the paths from the road to a farm's yard and to a pier, the fields with their rows, the trodden
// grass of a camp, the ash under its fire. It decides nothing: which ground lies where is the Sim's.
//   a patch    lies on the land's own mesh, a few centimetres over it, following it; its edge fades out, ragged by
//              a noise (no straight seam between a field and the meadow, a path and the grass)
//   its look   its own colour times the grain of one of the island's grounds' pictures (island-ground.js: the very
//              texture the land wears, read here again: no picture of its own); a field's rows are drawn by the
//              shader along the field (crisp at any distance, fading into the field's mean colour far away)
//   a square   the patches of a square of the map (KITS.cell m) are ONE thing of the scene, laid in the order the
//              Sim laid them (a path over a square's earth); made when the camera comes within reach, a square a
//              frame, only where the land's own mesh is loaded (further off the far land is a coarse one: a patch
//              would hang over it)
// One material, built with the game; a seed is drawn from the first frame: no shader is built later.
import * as THREE from 'three';
import { KITS } from '../shared/config/kits.js';
import { GROUNDS } from '../shared/island-ground.js';
import { groundOf } from './island-ground.js';

// (the picture's own numbers, not the game's)
// kinds: a ground's colour (sRGB), the island's ground whose picture gives it its grain, a: how much it covers the
// land under it, worn: how much of it is worn through in patches (the grass under it shows: a village's square is
// not a disc of one colour), rows: a field's rows: m from one to the next, the colour between them, how much of a
// row's width the crop takes; far: m: how far the patches are drawn (times the graphics' reach; never past the
// loaded land); lift: m over the land; step: m between a patch's points; soft: m: its edge fades over this;
// ragged: m: and wanders by this; grain: how strong the picture's grain is; keep: m past its reach a square is kept
export const DRESS = {
  kinds: {
    earth: { c: 0xa38c63, grain: 'dune', a: 1, worn: 0.62 },
    cobble: { c: 0x8f8a80, grain: 'marble', a: 1, worn: 0.2 },
    trod: { c: 0x8d8446, grain: 'steppe', a: 0.7, worn: 0.75 },
    ash: { c: 0x3b3733, grain: 'ash', a: 0.92, worn: 0 },
    tilled: { c: 0x6f5238, grain: 'sand', a: 1, worn: 0, rows: { every: 1.2, c: 0x54402c, share: 0.5 } },
    crop: { c: 0x4f8a2e, grain: 'meadow', a: 1, worn: 0, rows: { every: 1.2, c: 0x624a31, share: 0.5 } },
    wheat: { c: 0xd6b354, grain: 'steppe', a: 1, worn: 0, rows: { every: 0.9, c: 0xb8923c, share: 0.7 } },
    lush: { c: 0x4f8a36, grain: 'turf', a: 0.42, worn: 0.55 },
    sun: { c: 0xa9b552, grain: 'meadow', a: 0.4, worn: 0.5 },
    rape: { c: 0xe2c93c, grain: 'meadow', a: 1, worn: 0, rows: { every: 0.6, c: 0x8a9a3a, share: 0.72 } },
    flax: { c: 0x8e8ccc, grain: 'meadow', a: 1, worn: 0, rows: { every: 0.6, c: 0x6a8048, share: 0.62 } },
    hay: { c: 0xd3bb68, grain: 'steppe', a: 1, worn: 0, rows: { every: 3.6, c: 0xa3a85e, share: 0.26 } },
    // a glen's banks: a deep, wet green; its stream's bed: wet pebbles (shared/glen-kits.js)
    glen: { c: 0x3d7a33, grain: 'turf', a: 0.5, worn: 0.35 },
    creek: { c: 0x7d7867, grain: 'granite', a: 0.95, worn: 0.12 },
  },
  far: 760, lift: 0.045, step: 2.2, soft: KITS.dress.soft, ragged: 0.55, grain: 0.85, keep: 200, budget: 1.5, piece: 96,
};
const KEYS = Object.keys(DRESS.kinds), TAU = Math.PI * 2;
const f = v => (Number.isInteger(v) ? v.toFixed(1) : String(v));

const HEAD = `
uniform mediump sampler2DArray uGPic;
uniform float uGOn, uGMetres;
uniform vec3 uGMean[${GROUNDS.length}];
uniform vec4 uDress[${KEYS.length}]; // a kind's: its ground's layer, how much it covers, its rows' step (0: none), the crop's share of a row
uniform vec4 uDressRow[${KEYS.length}]; // the colour between a kind's rows; how much of the kind is worn through
varying vec3 dWP;
varying vec3 dInfo;
float dHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float dNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(dHash(i), dHash(i + vec2(1.0, 0.0)), u.x), mix(dHash(i + vec2(0.0, 1.0)), dHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
`;
// (dInfo: the patch's kind, how far inside its edge a point is (0 at the edge .. 1 a `soft` m in), which way its rows run)
const BODY = `
{
  vec2 p = dWP.xz;
  int kind = int(dInfo.x + 0.5);
  vec4 K = uDress[kind];
  vec3 col = diffuseColor.rgb;
  if (K.z > 0.0) {
    float c = (dInfo.z > 0.5 ? p.x : p.y) / K.z, wide = fwidth(c);
    float row = 1.0 - smoothstep(K.w * 0.5 - wide, K.w * 0.5 + wide, abs(fract(c) - 0.5) + 0.04 * (dNoise(p * 2.3) - 0.5));
    col = mix(uDressRow[kind].rgb, col, mix(row, K.w, smoothstep(0.25, 0.7, wide)));
  }
  if (uGOn > 0.5) col *= mix(vec3(1.0), texture(uGPic, vec3(p / uGMetres * 1.6, K.x)).rgb / uGMean[int(K.x + 0.5)], ${f(DRESS.grain)} * (1.0 - smoothstep(60.0, 240.0, distance(cameraPosition, dWP)) * 0.6));
  float edge = dInfo.y * 1.25 - (dNoise(p * 0.7) * 0.7 + dNoise(p * 2.9) * 0.3) * ${f(DRESS.ragged)};
  // (worn through in patches: big soft ones, their rims ragged)
  float hole = smoothstep(0.5, 0.68, dNoise(p * 0.19 + 11.7) * 0.62 + dNoise(p * 0.61 + 3.1) * 0.26 + dNoise(p * 2.3) * 0.12);
  diffuseColor = vec4(col, K.y * smoothstep(0.0, 0.45, edge) * (1.0 - uDressRow[kind].a * hole));
}
`;

export class IslandDress {
  /** @param scene  the three.js scene @param W  the island (W.dress: shared/island-kits.js) */
  constructor(scene, W) {
    this.scene = scene;
    this.W = W;
    this.size = KITS.cell;
    this.root = new THREE.Group();
    this.root.name = 'island-dress';
    scene.add(this.root);
    this.blocks = new Map();
    this.farR = DRESS.far;
    this.built = 0;
    const G = groundOf(W), lin = hex => new THREE.Color(hex);
    this.colors = KEYS.map(k => lin(DRESS.kinds[k].c));
    const uniforms = {
      uGPic: G.uniforms.uGPic, uGOn: G.uniforms.uGOn, uGMetres: G.uniforms.uGMetres, uGMean: G.uniforms.uGMean,
      uDress: { value: KEYS.map(k => { const D = DRESS.kinds[k]; return new THREE.Vector4(GROUNDS.indexOf(D.grain), D.a, D.rows ? D.rows.every : 0, D.rows ? D.rows.share : 1); }) },
      uDressRow: { value: KEYS.map(k => { const D = DRESS.kinds[k], c = lin(D.rows ? D.rows.c : 0); return new THREE.Vector4(c.r, c.g, c.b, D.worn); }) },
    };
    // (the land's own kind of material: a patch is lit as the land under it)
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 dress;\nvarying vec3 dWP;\nvarying vec3 dInfo;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ndWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\ndInfo = dress;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + HEAD).replace('#include <color_fragment>', '#include <color_fragment>\n' + BODY);
    };
    this.mat.customProgramCacheKey = () => 'island-dress';
    // the patches of each square, each patch in one square (a long path in pieces: a piece is drawn with the square it lies in)
    this.cells = new Map();
    const into = (x, z, p) => {
      const key = Math.floor(x / this.size) * 4096 + Math.floor(z / this.size);
      (this.cells.get(key) || this.cells.set(key, []).get(key)).push(p);
    };
    for (const p of W.dress ? W.dress.list : []) {
      if (!DRESS.kinds[p.kind]) continue; // (not drawn: it only says what grows there)
      if (p.t === 'disc') into(p.x, p.z, p);
      else if (p.t === 'rect') into((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, p);
      else {
        const pts = walked(p.pts, DRESS.step);
        for (let i = 0; i < pts.length - 1; i += DRESS.piece / DRESS.step) {
          const piece = pts.slice(i, i + DRESS.piece / DRESS.step + 1), m = piece[piece.length >> 1];
          if (piece.length > 1) into(m[0], m[1], { t: 'path', kind: p.kind, pts: piece, w: p.w, head: i === 0, tail: i + DRESS.piece / DRESS.step >= pts.length - 1 });
        }
      }
    }
    // the seed: one tiny patch under the camera, from the first frame (the shader is built on the start screen)
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.01, 0, 0, 0, 0, 0.01], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1], 3));
    g.setAttribute('dress', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    this.seed = new THREE.Mesh(g, this.mat);
    this.seed.frustumCulled = false;
    this.root.add(this.seed);
  }

  /** The graphics setting: how far the patches are drawn. */
  setQuality(q) {
    this.farR = DRESS.far * q.fog;
  }

  // a square's patches as one shape
  make(b, list) {
    const W = this.W, pos = [], nor = [], col = [], info = [], idx = [], L = DRESS.lift;
    // a point of a patch: on the land, lit as the land; e: how far inside the patch's edge (0 .. 1)
    const point = (x, z, kind, e, rows) => {
      const y = W.groundAt(x, z), nx = W.groundAt(x - 1, z) - W.groundAt(x + 1, z), nz = W.groundAt(x, z - 1) - W.groundAt(x, z + 1), l = Math.hypot(nx, 2, nz), c = this.colors[kind];
      pos.push(x, y + L, z);
      nor.push(nx / l, 2 / l, nz / l);
      col.push(c.r, c.g, c.b);
      info.push(kind, e, rows);
      return pos.length / 3 - 1;
    };
    const quad = (a, b2, c, d) => idx.push(a, b2, c, b2, d, c);
    for (const p of list) {
      const kind = KEYS.indexOf(p.kind), S = DRESS.soft;
      if (p.t === 'disc') {
        // rings from the middle out: whole to `soft` m inside its edge, gone a little past it
        const n = Math.max(12, Math.min(48, Math.round((TAU * p.r) / DRESS.step))), rings = [];
        for (let r = Math.min(p.r - S, DRESS.step * 1.5); r < p.r - S - 0.01; r += DRESS.step * 1.6) rings.push([r, 1]);
        rings.push([Math.max(0.3, p.r - S), 1], [p.r + S * 0.5, 0]);
        const mid = point(p.x, p.z, kind, 1, 0);
        let last = null;
        for (const [r, e] of rings) {
          const ring = [];
          for (let i = 0; i < n; i++) ring.push(point(p.x + Math.sin((i / n) * TAU) * r, p.z + Math.cos((i / n) * TAU) * r, kind, e, 0));
          for (let i = 0; i < n; i++) {
            const j = (i + 1) % n;
            if (last) quad(last[j], last[i], ring[j], ring[i]); // (its face up: anticlockwise seen from above)
            else idx.push(mid, ring[i], ring[j]);
          }
          last = ring;
        }
      } else if (p.t === 'rect') {
        // a grid over it and a border past it; a point's place inside the edge by how far it is from the nearest side
        const w = p.x1 - p.x0, d = p.z1 - p.z0, nx = Math.max(1, Math.min(40, Math.round(w / DRESS.step))), nz = Math.max(1, Math.min(40, Math.round(d / DRESS.step))), rows = p.rows === 'x' ? 0 : 1, out = S * 0.5;
        const xs = [p.x0 - out], zs = [p.z0 - out];
        for (let i = 0; i <= nx; i++) xs.push(p.x0 + (w * i) / nx);
        for (let j = 0; j <= nz; j++) zs.push(p.z0 + (d * j) / nz);
        xs.push(p.x1 + out);
        zs.push(p.z1 + out);
        const grid = zs.map(z => xs.map(x => point(x, z, kind, Math.max(0, Math.min(1, (Math.min(x - p.x0, p.x1 - x, z - p.z0, p.z1 - z) + out) / (S + out))), rows)));
        for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) quad(grid[j][i], grid[j + 1][i], grid[j][i + 1], grid[j + 1][i + 1]);
      } else {
        // a ribbon: four points across (gone, whole, whole, gone); its ends fade too
        const half = p.w / 2, n = p.pts.length;
        let last = null;
        for (let i = 0; i < n; i++) {
          const a = p.pts[Math.max(0, i - 1)], c = p.pts[Math.min(n - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, tx = (c[0] - a[0]) / l, tz = (c[1] - a[1]) / l;
          const end = (p.head && i === 0) || (p.tail && i === n - 1) ? 0 : 1, [x, z] = p.pts[i];
          const row = [-half - S * 0.4, -Math.max(0.2, half - S * 0.6), Math.max(0.2, half - S * 0.6), half + S * 0.4].map((o, k) => point(x - tz * o, z + tx * o, kind, k === 0 || k === 3 ? 0 : end, 0));
          if (last) for (let k = 0; k < 3; k++) quad(last[k + 1], row[k + 1], last[k], row[k]);
          last = row;
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('dress', new THREE.Float32BufferAttribute(info, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    b.mesh = new THREE.Mesh(g, this.mat);
    b.mesh.receiveShadow = true;
    b.mesh.renderOrder = -1; // (before the other see-through things: the water, the smoke)
    this.root.add(b.mesh);
    this.built++;
  }

  /**
   * Once a frame.
   * @param eye  the camera's place @param {number} loaded  m round the camera the land's own mesh is loaded
   */
  update(eye, loaded) {
    const B = this.size, half = B * 0.7072, far = Math.min(this.farR, loaded - B * 0.5);
    const ci = Math.floor(eye.x / B), cj = Math.floor(eye.z / B), n = Math.ceil((far + half) / B);
    let best = null, bd = Infinity;
    for (let bi = ci - n; bi <= ci + n; bi++)
      for (let bj = cj - n; bj <= cj + n; bj++) {
        const key = bi * 4096 + bj, list = this.cells.get(key);
        if (!list || this.blocks.has(key)) continue;
        const d = Math.hypot((bi + 0.5) * B - eye.x, (bj + 0.5) * B - eye.z);
        if (d < far + half && d < bd) (bd = d), (best = { key, bi, bj, list });
      }
    if (best) {
      const b = { x: (best.bi + 0.5) * B, z: (best.bj + 0.5) * B, mesh: null };
      this.blocks.set(best.key, b);
      this.make(b, best.list);
    }
    for (const [key, b] of this.blocks) {
      const d = Math.hypot(b.x - eye.x, b.z - eye.z);
      if (d > far + half + DRESS.keep) {
        this.root.remove(b.mesh);
        b.mesh.geometry.dispose();
        this.blocks.delete(key);
      } else b.mesh.visible = d < far + half;
    }
    this.seed.position.set(eye.x, eye.y - 40, eye.z);
  }
}

// a line's points every `step` m along it (its own corners kept)
function walked(pts, step) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}
