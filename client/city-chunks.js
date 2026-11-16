// The cities and the roadsides drawn in 256 m chunks (the metropolis): what shared/metro.js (and the roadside places) put
// into W.urb. Three levels, as GTA streams its map:
//   the buildings of every chunk — made once at the start (boxes with windows: few vertices), shown out to `drawR`;
//   the skyline — the tall ones of every city once more, in one mesh, drawn where the fog has thinned the real ones out: a hazy
//   outline that stands on the horizon from anywhere on the map (SKYLINE);
//   the detail — streets with their lines, sidewalks, yards, trees, lamps, fences, benches, parked props — made as the camera
//   comes near (within `detailR`, a time budget a frame) and dropped behind it.
// The windows are drawn by the walls' shader from where the fragment is (no textures): offices, glass towers, flats, shop fronts,
// small old windows, factory strips; at night some of them light up (a different set per building).
import * as THREE from 'three';
import { URB_CH, indexUrb } from '../shared/metro.js';
import { nearPlants } from './plants.js';
import { plantShapes } from './terrain.js';
import { dropPiece } from './drop.js';
import { paintWater } from './paint.js';

const col = new THREE.Color();
const lin = hex => col.setHex(hex); // sRGB hex -> linear (THREE does it in setHex)

// ---------- a geometry put together by hand: positions, normals, colours, the windows' data ----------
class GB {
  constructor(win = false, uv = false) {
    this.p = [];
    this.n = [];
    this.c = [];
    this.w = win ? [] : null;
    this.u = uv ? [] : null;
    this.i = [];
    this.v = 0;
  }
  vert(x, y, z, nx, ny, nz, c, w, u, v) {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.c.push(c.r, c.g, c.b);
    if (this.w) this.w.push(w ? w[0] : 0, w ? w[1] : 3, w ? w[2] : 0, w ? w[3] : 0);
    if (this.u) this.u.push(u || 0, v || 0);
    return this.v++;
  }
  // four corners counter-clockwise as seen from outside; n: the face's normal
  quad(a, b, c, d, n, color, w, uv) {
    const v0 = this.vert(a[0], a[1], a[2], n[0], n[1], n[2], color, w, uv && uv[0], uv && uv[1]);
    this.vert(b[0], b[1], b[2], n[0], n[1], n[2], color, w, uv && uv[2], uv && uv[3]);
    this.vert(c[0], c[1], c[2], n[0], n[1], n[2], color, w, uv && uv[4], uv && uv[5]);
    this.vert(d[0], d[1], d[2], n[0], n[1], n[2], color, w, uv && uv[6], uv && uv[7]);
    this.i.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
  }
  tri(a, b, c, color) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    (nx /= l), (ny /= l), (nz /= l);
    const v0 = this.vert(a[0], a[1], a[2], nx, ny, nz, color);
    this.vert(b[0], b[1], b[2], nx, ny, nz, color);
    this.vert(c[0], c[1], c[2], nx, ny, nz, color);
    this.i.push(v0, v0 + 1, v0 + 2);
  }
  // an axis-aligned box from (x0,y0,z0) to (x1,y1,z1), no bottom; w: the walls' windows [style, floor, seed, base]
  box(x0, y0, z0, x1, y1, z1, color, w = null, top = true) {
    const c = color.isColor ? color : lin(color).clone();
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], c, w);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], c, w);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], c, w);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], c, w);
    if (top) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], w ? c.clone().multiplyScalar(0.72) : c, w ? [0, 3, 0, 0] : null);
  }
  cbox(x, y, z, w, h, d, color, win = null) {
    this.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, color, win);
  }
  // a box turned by yaw about its foot (props): eight corners by hand
  rbox(x, y, z, w, h, d, yaw, color) {
    if (!yaw) return this.cbox(x, y, z, w, h, d, color);
    const c = Math.cos(yaw), s = Math.sin(yaw), cc = color.isColor ? color : lin(color).clone();
    const P = (a, b, yy) => [x + a * c + b * s, yy, z - a * s + b * c];
    const hw = w / 2, hd = d / 2, y1 = y + h;
    const faces = [
      [[hw, hd], [hw, -hd], [1, 0]],
      [[-hw, -hd], [-hw, hd], [-1, 0]],
      [[-hw, hd], [hw, hd], [0, 1]],
      [[hw, -hd], [-hw, -hd], [0, -1]],
    ];
    for (const [A, B, N] of faces) {
      const nx = N[0] * c + N[1] * s, nz = -N[0] * s + N[1] * c;
      this.quad(P(A[0], A[1], y), P(B[0], B[1], y), P(B[0], B[1], y1), P(A[0], A[1], y1), [nx, 0, nz], cc);
    }
    this.quad(P(-hw, hd, y1), P(hw, hd, y1), P(hw, -hd, y1), P(-hw, -hd, y1), [0, 1, 0], cc);
  }
  // a gable roof over the box (x0..x1, z0..z1) at y, the ridge along the longer side, rh high
  gable(x0, z0, x1, z1, y, rh, color) {
    const c = lin(color).clone(), o = 0.45;
    (x0 -= o), (x1 += o), (z0 -= o), (z1 += o);
    if (x1 - x0 >= z1 - z0) {
      const zm = (z0 + z1) / 2, yr = y + rh;
      this.tri([x0, y, z1], [x1, y, z1], [x1, yr, zm], c);
      this.tri([x0, y, z1], [x1, yr, zm], [x0, yr, zm], c);
      this.tri([x1, y, z0], [x0, y, z0], [x0, yr, zm], c);
      this.tri([x1, y, z0], [x0, yr, zm], [x1, yr, zm], c);
      const g = c.clone().multiplyScalar(0.85);
      this.tri([x0 + o, y, z0 + o], [x0 + o, y, z1 - o], [x0 + o, yr, zm], g);
      this.tri([x1 - o, y, z1 - o], [x1 - o, y, z0 + o], [x1 - o, yr, zm], g);
    } else {
      const xm = (x0 + x1) / 2, yr = y + rh;
      this.tri([x1, y, z1], [x1, y, z0], [xm, yr, z0], c);
      this.tri([x1, y, z1], [xm, yr, z0], [xm, yr, z1], c);
      this.tri([x0, y, z0], [x0, y, z1], [xm, yr, z1], c);
      this.tri([x0, y, z0], [xm, yr, z1], [xm, yr, z0], c);
      const g = c.clone().multiplyScalar(0.85);
      this.tri([x0 + o, y, z1 - o], [x1 - o, y, z1 - o], [xm, yr, z1 - o], g);
      this.tri([x1 - o, y, z0 + o], [x0 + o, y, z0 + o], [xm, yr, z0 + o], g);
    }
  }
  cyl(x, y, z, r, h, color, seg = 10) {
    const c = lin(color).clone(), top = c.clone().multiplyScalar(0.8);
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2, am = (a0 + a1) / 2;
      const p0 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r];
      this.quad([p1[0], y, p1[1]], [p0[0], y, p0[1]], [p0[0], y + h, p0[1]], [p1[0], y + h, p1[1]], [Math.cos(am), 0, Math.sin(am)], c);
      this.tri([x, y + h, z], [p1[0], y + h, p1[1]], [p0[0], y + h, p0[1]], top);
    }
  }
  // a beam from point a to point b (a square section t wide): wires, the slanting legs of a pylon
  beam(a, b, t, color) {
    const c = color.isColor ? color : lin(color).clone();
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1, ux = dx / L, uy = dy / L, uz = dz / L;
    // two vectors across the beam
    let px = -uz, py = 0, pz = ux;
    let pl = Math.hypot(px, pz);
    if (pl < 1e-3) (px = 1), (pz = 0), (pl = 1);
    (px /= pl), (pz /= pl);
    const qx = uy * pz - uz * py, qy = uz * px - ux * pz, qz = ux * py - uy * px, h = t / 2;
    const C = (p, s1, s2) => [p[0] + (px * s1 + qx * s2) * h, p[1] + (py * s1 + qy * s2) * h, p[2] + (pz * s1 + qz * s2) * h];
    const sides = [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]];
    for (const [a1, a2, b1, b2] of sides) {
      const nx = (px * (a1 + b1) + qx * (a2 + b2)) / 2, ny = (py * (a1 + b1) + qy * (a2 + b2)) / 2, nz = (pz * (a1 + b1) + qz * (a2 + b2)) / 2;
      this.quad(C(a, a1, a2), C(a, b1, b2), C(b, b1, b2), C(b, a1, a2), [nx, ny, nz], c);
    }
  }
  // a flat plate (only its top) at height y
  plate(x0, z0, x1, z1, y, color, uv) {
    const c = color.isColor ? color : lin(color).clone();
    this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], c, null, uv);
  }
  mesh(mat, cast = true, recv = true) {
    if (!this.v) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.w) g.setAttribute('aWin', new THREE.Float32BufferAttribute(this.w, 4));
    if (this.u) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.v > 65000 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = cast;
    m.receiveShadow = recv;
    m.matrixAutoUpdate = false;
    return m;
  }
}

// ---------- the walls with windows: MeshStandardMaterial plus a few lines of shader ----------
export const cityUniforms = { uNight: { value: 0 } };
// The skyline: the cities seen from afar. minH: m, a building this tall is in it. haze / hazeFar: how much of the sky's colour is
// mixed into it (0 clear, 1 gone) where it begins and at `to` m (from `from` m on it thickens). mist: its foot dissolves by this
// much, up to mistH m over the ground — the ground under it is not drawn out there, so the towers rise out of the mist.
export const SKYLINE = { minH: 22, haze: 0.62, hazeFar: 0.9, from: 1500, to: 8000, mist: 0.85, mistH: 70 };
const glsl = n => n.toFixed(2); // a number as a GLSL float
// The skyline's fog: the same as everything's up to `haze`, and no thicker after (only the distance's own haze). Nearer than
// that it is not drawn: the building itself is there, with the very same fog — the one turns into the other with no seam.
const SKYLINE_FOG = `#ifdef USE_FOG
  float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
  if (fogFactor < ${glsl(SKYLINE.haze)}) discard;
  float haze = mix(${glsl(SKYLINE.haze)}, ${glsl(SKYLINE.hazeFar)}, smoothstep(${glsl(SKYLINE.from)}, ${glsl(SKYLINE.to)}, vFogDepth));
  float mist = smoothstep(${glsl(SKYLINE.haze)}, 1.0, fogFactor) * (1.0 - smoothstep(0.0, ${glsl(SKYLINE.mistH)}, vWP.y - vWin.w)) * ${glsl(SKYLINE.mist)};
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, haze + (1.0 - haze) * mist);
#endif`;
// skyline: the far copy's material (its own fog, see above)
export function windowMaterial(skyline = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uNight = cityUniforms.uNight;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aWin;\nvarying vec4 vWin;\nvarying vec3 vWP;\nvarying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWin = aWin;\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uNight;
varying vec4 vWin;
varying vec3 vWP;
varying vec3 vWN;
// The old hash, fract(sin(big) * 43758), took the seed as
// it came through the varying: off by a hair from pixel to pixel, and sin() of a number in the millions turned that hair into noise.
// Now the seed is rounded to its whole number and the hash has no sin(): one window, one value, on every graphics card
float wHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float wm = 0.0, lit = 0.0, gl = 0.0;
{
  float st = floor(vWin.x + 0.5);
  if (st > 0.5 && abs(vWN.y) < 0.5) {
    float along = abs(vWN.x) > 0.5 ? vWP.z : vWP.x;
    float hy = vWP.y - vWin.w, fl = vWin.y;
    float sp = 3.2, wx = 0.34, wy = 0.3, ly = 0.55;
    if (st < 1.5) { sp = 3.2; wx = 0.36; wy = 0.29; }
    else if (st < 2.5) { sp = 1.6; wx = 0.47; wy = 0.43; gl = 1.0; }
    else if (st < 3.5) { sp = 3.0; wx = 0.2; wy = 0.25; }
    else if (st < 4.5) { sp = 3.4; wx = hy < 4.2 ? 0.44 : 0.2; wy = hy < 4.2 ? 0.0 : 0.25; }
    else if (st < 5.5) { sp = 3.1; wx = 0.17; wy = 0.22; }
    else { sp = 2.0; wx = 0.46; wy = 0.0; }
    vec2 g = vec2(along / sp, hy / fl);
    vec2 f = fract(g), id = floor(g);
    float m = step(abs(f.x - 0.5), wx) * step(abs(f.y - ly), wy);
    // the shop fronts: one big window along the ground floor; the factories: a strip of glass up high
    if (st > 3.5 && st < 4.5 && hy < 4.2) m = step(abs(f.x - 0.5), wx) * step(0.5, hy) * step(hy, 3.4);
    if (st > 5.5) m = step(abs(f.x - 0.5), wx) * step(5.0, hy) * step(hy, 6.6);
    // the towers' lobby: glass all along the bottom
    if (st > 1.5 && st < 2.5 && hy < 4.6) m = step(abs(fract(along / 2.4) - 0.5), 0.47) * step(hy, 4.2);
    if (hy < 0.4) m = 0.0;
    wm = m;
    float sd = floor(vWin.z + 0.5);
    float h = wHash(id + vec2(sd * 7.31, sd * 1.97));
    lit = m * step(0.74, h) * (0.45 + 0.55 * wHash(id.yx + sd));
    if (st > 3.5 && st < 4.5 && hy < 4.2) lit = m * 0.7;
    vec3 glass = gl > 0.5 ? vec3(0.10, 0.17, 0.24) + vec3(0.06, 0.08, 0.1) * h : vec3(0.08, 0.1, 0.13) + 0.05 * h;
    diffuseColor.rgb = mix(diffuseColor.rgb, glass, m);
  }
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, wm);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.55, wm * (0.4 + 0.6 * gl));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.74, 0.4) * lit * uNight * 0.85;');
    if (skyline) sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', SKYLINE_FOG);
  };
  m.customProgramCacheKey = () => (skyline ? 'citywin2-skyline' : 'citywin2');
  return m;
}

// the street: asphalt, the parking lanes' white lines, a dashed yellow middle; u across, v along (one repeat = 8 m)
function streetTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#3c3f44';
  x.fillRect(0, 0, 128, 64);
  for (let i = 0; i < 500; i++) {
    x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.07)';
    x.fillRect(Math.random() * 128, Math.random() * 64, 2, 2);
  }
  x.fillStyle = '#d8d8d8';
  x.fillRect(19, 0, 2, 64);
  x.fillRect(107, 0, 2, 64);
  x.fillStyle = '#f2d24b';
  x.fillRect(61, 0, 2, 34);
  x.fillRect(65, 0, 2, 34);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const signTex = (text, color) => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = '#16161c';
  x.fillRect(0, 0, 512, 96);
  x.fillStyle = color;
  x.font = 'bold 56px system-ui,sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, 256, 50, 490);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const GROUND = { walk: 0xa9a59c, plaza: 0xc4bcae, yard: 0x6f9a52, lot: 0x46494e, grass: 0x5f8f4a, dirt: 0x8f7d5a, path: 0xcfc4a8 };
const FENCE = { wood: 0xc8a878, chain: 0x8f979c, wall: 0xb8b0a0 };

export class CityChunks {
  constructor(scene, W, q = {}) {
    this.scene = scene;
    this.W = W;
    this.idx = indexUrb(W.urb);
    this.detailR = q.detailR || 420;
    this.drawR = q.drawR || 1300;
    this.treeK = q.trees ?? 1;
    this.shadows = q.shadows ?? true;
    this.winMat = windowMaterial();
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    this.groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    // A yard, a lot, a plaza lies on the block's sidewalk slab only
    // 2 cm over it (a lawn 1 cm over the yard): far off the depth buffer cannot tell them apart and they flickered. Each layer is its
    // own mesh pulled toward the camera a step more (in depth only: nothing moves, the feet stay on the ground)
    this.groundMat2 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16 });
    this.groundMat3 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -32 });
    this.streetMat = new THREE.MeshStandardMaterial({ map: streetTex(), roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    this.nodeMat = new THREE.MeshStandardMaterial({ color: 0x3c3f44, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    this.waterMat = paintWater(new THREE.MeshStandardMaterial({ color: 0x3fa9d6, roughness: 0.1, metalness: 0.1 })); // (a painted look: it mirrors the sky)
    this.vegMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
    this.shapes = plantShapes();
    // a sign's material by its words and colour: the same few signs stand all over the cities, and a chunk's detail is made
    // anew every time the camera comes back (a canvas and a texture a sign each time, never freed)
    this.signMats = new Map();
    this.chunks = new Map();
    // the buildings of every chunk and the skyline of them all: made now, once
    const sky = new GB(true);
    for (const [k, list] of this.idx) {
      const { ix, iz } = list;
      const ch = { k, list, cx: (ix + 0.5) * URB_CH, cz: (iz + 0.5) * URB_CH, near: null, bld: this.buildings(list, sky) };
      if (ch.bld) (ch.bld.visible = false), scene.add(ch.bld);
      this.chunks.set(k, ch);
    }
    // The skyline lies exactly on the buildings it copies: drawn after them and a step nearer in depth, it is the one seen
    // where both are drawn. One mesh for the whole map, always in the picture (frustumCulled off also tells client/far-cull.js
    // to leave it: it is meant to be seen through the fog).
    this.skyline = sky.mesh(Object.assign(windowMaterial(true), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), false, false);
    if (this.skyline) {
      this.skyline.frustumCulled = false;
      this.skyline.renderOrder = 1;
      scene.add(this.skyline);
    }
  }
  // the building boxes and the roofs of a chunk; the tall ones go into the skyline too (sky), plain
  buildings(list, sky) {
    const A = new GB(true), tmp = new THREE.Color();
    for (const o of list) {
      if (o.t !== 'b') continue;
      const c = tmp.setHex(o.c).clone(), y = o.y, x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, z0 = o.z - o.d / 2, z1 = o.z + o.d / 2;
      const win = [o.s || 0, o.fl || 3.4, o.seed || 0, y];
      A.box(x0, y, z0, x1, y + o.h, z1, c, win, o.roof !== 'pitch');
      if (o.h > SKYLINE.minH) sky.box(x0, y, z0, x1, y + o.h, z1, c, win);
      const top = y + o.h;
      if (o.roof === 'pitch') A.gable(x0, z0, x1, z1, top, Math.min(o.w, o.d) * 0.32, o.rc || 0x7a3a2a);
      else if (o.roof === 'ridge') A.gable(x0, z0, x1, z1, top, Math.min(o.w, o.d) * 0.12, 0x5f6870);
      else if (o.roof === 'saw') {
        for (let k = 0; k < 4; k++) {
          const a = x0 + ((x1 - x0) * k) / 4, b = a + (x1 - x0) / 4;
          A.gable(a + 0.5, z0 + 1, b - 0.5, z1 - 1, top, 2.2, 0x6a737a);
        }
      } else if (o.k === 'tower' || o.k === 'office' || o.k === 'apt' || o.k === 'crown') {
        // the roof: a parapet's darker top, the boxes of the lifts and the air
        if (o.w > 12 && o.d > 12) {
          A.cbox(o.x - o.w * 0.15, top, o.z, o.w * 0.3, 2.2, o.d * 0.3, 0x5a5e62);
          A.cbox(o.x + o.w * 0.22, top, o.z + o.d * 0.2, 3, 1.4, 3, 0x7a7e82);
        }
      }
      if (o.awn) A.cbox(o.x, y + 3.4, z1 + 0.9, o.w * 0.9, 0.25, 1.8, [0xc0392b, 0x2e86c1, 0x27ae60, 0xf39c12, 0x8e44ad][o.seed % 5]);
      if (o.k === 'house') {
        // the door and a step toward its street
        const f = o.face || 1, dz = f > 0 ? z1 + 0.06 : z0 - 0.06;
        A.cbox(o.x, y, dz, 1.1, 2.1, 0.12, 0x5a3a24);
      }
    }
    return A.mesh(this.winMat, true);
  }
  // the detail of a chunk: streets, sidewalks, yards, props, fences, lamps, trees, signs
  detail(ch) {
    const P = new GB(), G = new GB(), S = new GB(false, true), N = new GB(), Wt = new GB(), trees = {}, g = new THREE.Group();
    const G2 = new GB(), G3 = new GB(); // the yards, lots, plazas on the slab; the lawns and the lots' lines on them
    const signs = [];
    for (const o of ch.list) {
      switch (o.t) {
        case 'g': {
          const x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, z0 = o.z - o.d / 2, z1 = o.z + o.d / 2;
          if (o.k === 'walk') G.box(x0, o.y - 0.125, z0, x1, o.y + 0.125, z1, GROUND.walk);
          else (o.k === 'grass' ? G3 : G2).plate(x0, z0, x1, z1, o.y, GROUND[o.k] || 0x888888);
          if (o.k === 'lot') for (let x = x0 + 4; x < x1 - 2; x += 3) G3.plate(x - 0.06, z0 + 2, x + 0.06, z0 + 7, o.y + 0.01, 0xdddddd);
          break;
        }
        case 'st': {
          const h = o.len / 2, w = o.w / 2, y = o.y;
          if (o.along === 'x') S.quad([o.x - h, y, o.z + w], [o.x + h, y, o.z + w], [o.x + h, y, o.z - w], [o.x - h, y, o.z - w], [0, 1, 0], lin(0xffffff).clone(), null, [1, 0, 1, o.len / 8, 0, o.len / 8, 0, 0]);
          else S.quad([o.x - w, y, o.z + h], [o.x + w, y, o.z + h], [o.x + w, y, o.z - h], [o.x - w, y, o.z - h], [0, 1, 0], lin(0xffffff).clone(), null, [0, o.len / 8, 1, o.len / 8, 1, 0, 0, 0]);
          break;
        }
        case 'node':
          N.plate(o.x - o.w / 2, o.z - o.w / 2, o.x + o.w / 2, o.z + o.w / 2, o.y, 0x3c3f44);
          break;
        case 'tree': {
          if (this.treeK < 1 && ((o.x * 7.13 + o.z * 3.71) % 1 + 1) % 1 > this.treeK) break;
          (trees[o.k] || (trees[o.k] = [])).push(o);
          break;
        }
        case 'f': {
          const c = FENCE[o.k] || 0x999999, th = o.k === 'chain' ? 0.06 : 0.12;
          if (Math.abs(o.x1 - o.x0) > Math.abs(o.z1 - o.z0)) P.box(Math.min(o.x0, o.x1), o.y, o.z - th, Math.max(o.x0, o.x1), o.y + o.h, o.z + th, c);
          else P.box(o.x - th, o.y, Math.min(o.z0, o.z1), o.x + th, o.y + o.h, Math.max(o.z0, o.z1), c);
          break;
        }
        case 'cyl':
          P.cyl(o.x, o.y, o.z, o.r, o.h, o.c, o.k === 'tank' ? 14 : 8);
          if (o.k === 'chimney') P.cyl(o.x, o.y + o.h - 2, o.z, o.r * 1.12, 1.2, 0xc62828, 8);
          break;
        case 'cont':
          for (let n = 0; n < o.n; n++) P.cbox(o.x, o.y + n * 2.6, o.z, 12.2, 2.55, 2.45, n % 2 ? new THREE.Color(o.c).multiplyScalar(0.8).getHex() : o.c);
          break;
        case 'gas': {
          P.cbox(o.x, o.y + 5, o.z, 15, 0.6, 11, 0xf2f2f2);
          P.cbox(o.x, o.y + 4.7, o.z, 15.2, 0.3, 11.2, 0xd32f2f);
          for (const [u, w] of [[-6, -4], [6, -4], [-6, 4], [6, 4]]) P.cbox(o.x + u, o.y, o.z + w, 0.35, 4.8, 0.35, 0xdddddd);
          for (const u of [-3, 3]) P.cbox(o.x + u, o.y, o.z, 0.8, 1.6, 0.6, 0x2e7d32);
          break;
        }
        case 'sign':
          signs.push(o);
          break;
        case 'pole':
          if (o.k === 'tele') {
            P.cbox(o.x, o.y - 0.3, o.z, 0.26, o.h + 0.3, 0.26, 0x6a4a2e);
            P.rbox(o.x, o.y + o.h - 0.4, o.z, 2.2, 0.14, 0.14, (o.yaw || 0) + Math.PI / 2, 0x5a3e26);
          } else P.cbox(o.x, o.y - 0.3, o.z, 0.22, o.h + 0.3, 0.22, 0x555a60);
          break;
        case 'pylon': {
          // a lattice tower: four legs leaning in, cross bars, the arms for the wires
          const H = o.h, c = Math.cos(o.yaw || 0), sn = Math.sin(o.yaw || 0), at = (a, b, y) => [o.x + a * c + b * sn, y, o.z - a * sn + b * c];
          for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.beam(at(a * 2.2, b * 2.2, o.y - 0.3), at(a * 0.6, b * 0.6, o.y + H), 0.22, 0x8a9096);
          for (const f of [0.3, 0.55, 0.8]) {
            const r = 2.2 - 1.6 * f, y = o.y + H * f;
            P.beam(at(-r, -r, y), at(r, -r, y), 0.12, 0x8a9096);
            P.beam(at(-r, r, y), at(r, r, y), 0.12, 0x8a9096);
            P.beam(at(-r, -r, y), at(-r, r, y), 0.12, 0x8a9096);
            P.beam(at(r, -r, y), at(r, r, y), 0.12, 0x8a9096);
          }
          P.beam(at(-7, 0, o.y + H - 1), at(7, 0, o.y + H - 1), 0.3, 0x8a9096);
          P.beam(at(0, 0, o.y + H - 1), at(0, 0, o.y + H + 2), 0.25, 0x8a9096);
          break;
        }
        case 'wire': {
          // a sagging wire: a few straight pieces
          const n = 4;
          let a = o.a;
          for (let k = 1; k <= n; k++) {
            const t = k / n, b = [o.a[0] + (o.b[0] - o.a[0]) * t, o.a[1] + (o.b[1] - o.a[1]) * t - o.sag * 4 * t * (1 - t), o.a[2] + (o.b[2] - o.a[2]) * t];
            P.beam(a, b, 0.05, 0x222222);
            a = b;
          }
          break;
        }
        case 'p':
          this.prop(P, Wt, o);
          break;
      }
    }
    // the lamps of the chunk
    for (const l of this.lampsIn(ch)) {
      P.cbox(l.x, l.y, l.z, 0.2, 6, 0.2, 0x333333);
      P.cbox(l.x - l.ox * 0.6, l.y + 5.9, l.z, 1.4, 0.2, 0.4, 0x333333);
    }
    const add = m => m && g.add(m);
    add(G.mesh(this.groundMat, false));
    add(G2.mesh(this.groundMat2, false));
    add(G3.mesh(this.groundMat3, false));
    add(S.mesh(this.streetMat, false));
    add(N.mesh(this.nodeMat, false));
    add(P.mesh(this.mat, this.shadows));
    add(Wt.mesh(this.waterMat, false));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const k in trees) {
      const shape = this.shapes[k] || this.shapes.oak, L = trees[k], im = new THREE.InstancedMesh(shape, this.vegMat, L.length);
      L.forEach((o, i) => im.setMatrixAt(i, m4.compose(v.set(o.x, o.y - 0.1, o.z), q.setFromAxisAngle(up, o.rot || 0), s.setScalar(o.s || 1))));
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      nearPlants.track(im, this.shapes[k] ? k : 'oak');
      im.castShadow = this.shadows;
      im.receiveShadow = true;
      g.add(im);
    }
    for (const o of signs) {
      const key = o.text + '|' + o.col;
      let sm = this.signMats.get(key);
      if (!sm) this.signMats.set(key, (sm = new THREE.MeshBasicMaterial({ map: signTex(o.text, o.col), side: THREE.DoubleSide })));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), sm);
      m.position.set(o.x, o.y, o.z);
      m.rotation.y = o.yaw || 0;
      g.add(m);
    }
    return g;
  }
  lampsIn(ch) {
    if (!this.lampIdx) {
      this.lampIdx = new Map();
      for (const l of this.W.lamps) {
        const k = Math.floor(l.x / URB_CH) * 1000 + Math.floor(l.z / URB_CH);
        let a = this.lampIdx.get(k);
        if (!a) this.lampIdx.set(k, (a = []));
        a.push(l);
      }
    }
    return this.lampIdx.get(ch.k) || [];
  }
  prop(P, Wt, o) {
    const { x, y, z, yaw } = o;
    switch (o.k) {
      case 'bench':
        P.rbox(x, y + 0.4, z, 1.7, 0.08, 0.5, yaw, 0x8d6e4a);
        P.rbox(x, y, z, 1.6, 0.4, 0.12, yaw, 0x333333);
        break;
      case 'bin':
        P.cbox(x, y, z, 0.5, 0.9, 0.5, 0x2e5e3a);
        break;
      case 'hydrant':
        P.cbox(x, y, z, 0.28, 0.7, 0.28, 0xc62828);
        break;
      case 'mailbox':
        P.cbox(x, y, z, 0.12, 1.0, 0.12, 0x555555);
        P.cbox(x, y + 1, z, 0.4, 0.3, 0.25, 0x1565c0);
        break;
      case 'busstop':
        P.rbox(x, y + 2.4, z, 3.6, 0.12, 1.5, yaw, 0x37474f);
        P.rbox(x, y, z - 0.6, 3.4, 2.4, 0.06, yaw, 0x90a4ae);
        P.rbox(x, y, z, 2, 0.45, 0.4, yaw, 0x546e7a);
        break;
      case 'fountain': {
        const r = o.big ? 4 : 2;
        P.cbox(x, y, z, r * 2, 0.6, r * 2, 0xb0aaa0);
        Wt.plate(x - r + 0.3, z - r + 0.3, x + r - 0.3, z + r - 0.3, y + 0.55, 0x3fa9d6);
        P.cbox(x, y, z, 0.6, o.big ? 2.6 : 1.6, 0.6, 0xc8c2b8);
        break;
      }
      case 'antenna':
        P.cbox(x, y, z, 0.5, o.h, 0.5, 0x999999);
        P.cbox(x, y + o.h, z, 0.8, 0.8, 0.8, 0xd32f2f);
        break;
      case 'helipad':
        P.plate(x - 7, z - 7, x + 7, z + 7, y + 0.6, 0x3a3d42);
        P.plate(x - 1, z - 4, x + 1, z + 4, y + 0.62, 0xf2d24b);
        break;
      case 'playground':
        P.cbox(x, y, z, 3, 0.15, 3, 0xe2c08d);
        P.cbox(x - 1, y, z, 0.15, 2.2, 0.15, 0xd32f2f);
        P.cbox(x + 1, y, z, 0.15, 2.2, 0.15, 0xd32f2f);
        P.cbox(x, y + 2.2, z, 2.3, 0.15, 0.15, 0xd32f2f);
        P.cbox(x + 3, y, z + 1, 1.2, 1.2, 1.2, 0x1e88e5);
        break;
      case 'pool':
        P.plate(x - o.w / 2 - 0.6, z - o.d / 2 - 0.6, x + o.w / 2 + 0.6, z + o.d / 2 + 0.6, y + 0.01, 0xe0dcd2);
        Wt.plate(x - o.w / 2, z - o.d / 2, x + o.w / 2, z + o.d / 2, y + 0.03, 0x3fa9d6);
        break;
      case 'wreck':
        P.rbox(x, y, z, 1.9, 0.8, 4.2, yaw, 0x5a3a2a);
        P.rbox(x, y + 0.8, z, 1.6, 0.5, 2.2, yaw, 0x3a2a20);
        break;
      case 'court':
        P.plate(x - o.w / 2, z - o.d / 2, x + o.w / 2, z + o.d / 2, y, 0xb8643c);
        P.plate(x - 0.08, z - o.d / 2 + 0.5, x + 0.08, z + o.d / 2 - 0.5, y + 0.01, 0xeeeeee);
        for (const s of [-1, 1]) P.cbox(x + s * (o.w / 2 - 0.6), y, z, 0.15, 3, 0.15, 0x444444);
        break;
      case 'graffiti':
        P.cbox(x, y, z, 0.1, 2.2, 6, 0x8e44ad);
        break;
      case 'booth':
        P.cbox(x, y, z, 1.6, 2.4, 1.6, 0xe0dcd2);
        break;
      case 'hay':
        P.cyl(x, y, z, 0.8, 1.2, 0xd8b84a, 8);
        break;
      case 'tires':
        for (let k = 0; k < 3; k++) P.cyl(x, y + k * 0.35, z, 0.55, 0.32, 0x1c1c1c, 8);
        break;
      case 'woodpile':
        for (let k = 0; k < 3; k++) P.rbox(x, y + k * 0.3, z, 2.4, 0.3, 0.9 - k * 0.2, 0, 0x7a5232);
        break;
      case 'logs':
        for (let k = 0; k < 3; k++) P.beam([x - 3, y + 0.35 + k * 0.6, z + (k % 2) * 0.6 - 0.3], [x + 3, y + 0.35 + k * 0.6, z + (k % 2) * 0.6 - 0.3], 0.6, 0x8a6240);
        break;
      case 'boat':
        P.rbox(x, y, z, 1.6, 0.6, 4.4, 0.3, 0x2e6e8e);
        P.rbox(x, y + 0.6, z, 1.4, 0.1, 4, 0.3, 0xe0dcd2);
        break;
      case 'windmill':
        P.beam([x - 1, y, z - 1], [x, y + 11, z], 0.15, 0x777777);
        P.beam([x + 1, y, z - 1], [x, y + 11, z], 0.15, 0x777777);
        P.beam([x, y, z + 1.2], [x, y + 11, z], 0.15, 0x777777);
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          P.beam([x, y + 11.5, z + 0.3], [x + Math.cos(a) * 2.2, y + 11.5 + Math.sin(a) * 2.2, z + 0.3], 0.3, 0xbbbbbb);
        }
        break;
      default:
        P.cbox(x, y, z, 0.4, 0.8, 0.4, 0x777777);
    }
  }
  // the chunks round the camera: show / hide / make / drop; budget: milliseconds a frame for making the detail
  update(cx, cz, budgetMs = 4) {
    const t0 = performance.now(), want = [];
    for (const ch of this.chunks.values()) {
      const d = Math.hypot(ch.cx - cx, ch.cz - cz) - URB_CH * 0.5;
      if (ch.bld) ch.bld.visible = d < this.drawR;
      if (d < this.detailR && !ch.near) want.push([d, ch]);
      else if (ch.near && d > this.detailR + 120) {
        dropPiece(this.scene, ch.near);
        ch.near = null;
      }
    }
    want.sort((a, b) => a[0] - b[0]);
    for (const [, ch] of want) {
      ch.near = this.detail(ch);
      this.scene.add(ch.near);
      if (performance.now() - t0 > budgetMs) break;
    }
    return want.length;
  }
  // the graphics settings changed: the radii, the trees, the shadows (the detail is made again)
  setQuality(q) {
    this.detailR = q.detailR;
    this.drawR = q.drawR;
    const redo = q.trees !== this.treeK || q.shadows !== this.shadows;
    this.treeK = q.trees;
    this.shadows = q.shadows;
    for (const ch of this.chunks.values()) {
      if (ch.bld) ch.bld.castShadow = q.shadows;
      if (redo && ch.near) {
        dropPiece(this.scene, ch.near);
        ch.near = null;
      }
    }
  }
}
