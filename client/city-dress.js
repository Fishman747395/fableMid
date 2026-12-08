// The neon city's walls dressed (the town of Hope's houses, W.hopeTown): air conditioners' outdoor units under the
// windows, columns of balconies, drainpipes down the corners, cables slung across the streets. Only the picture's:
// all of it is over the ground storey, where she does not walk, so the Sim has no wall of it. Where each thing hangs
// comes from the houses' own numbers (their seeds), so every page dresses the town the same. Each kind is one
// instanced mesh (one draw for all of a kind); the models: tools/blender/city-props.py.
import * as THREE from 'three';
import { HOPE_TOWN as T } from '../shared/config/hope-town.js';
import { toMap } from '../shared/hope-town.js';

// The picture's numbers. bay: m of wall a window's bay takes; gap: below; ac: the share of bays of a storey with a unit, m to the
// side of the bay's middle, m over the storey's floor; balcony: the share of bays that are a column of balconies,
// from which storey up; pipe: the share of houses with a pipe down a corner, m in from it; cable: the share of fronts
// that sling one across the street, from which storey to which, m it sags a 10 m of span, m thick; the rows that
// are dressed (not the hall and its tower, not the park's café)
const DRESS = {
  bay: 3.3,
  gap: 2, // m before a side's middle that must be free of another house for it to be dressed
  ac: { share: 0.25, side: 0.75, up: 0.12 },
  balcony: { share: 0.1, from: 2 },
  pipe: { share: 0.4, in: 0.35 },
  cable: { share: 0.35, from: 3, to: 6, sag: 0.45, r: 0.025, color: 0x0b0d12 },
  rows: ['main', 'cross', 'back', 'out'],
};
// a street's width between its fronts (m), by the row of houses that faces it
const ACROSS = {
  main: 2 * (T.main.road + T.main.walk),
  cross: 2 * (T.cross.road + T.cross.walk),
  back: 2 * (T.back.road + T.back.walk),
  out: 0,
};

// (a number of 0..1 from a house's seed and two more: the same on every page)
const hash = (a, b, c) => {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/**
 * Where each thing hangs: for each kind a list of [x, z, y, yaw] (map metres; yaw turns the model's +z, out of its
 * wall, to the street), and the cables as pairs of ends. Pure: the town's numbers in, the places out.
 * @param {any} t  the town (W.hopeTown)
 */
export function dressOf(t) {
  const out = {
    ac: /** @type {number[][]} */ ([]),
    balcony: /** @type {number[][]} */ ([]),
    pipe: /** @type {number[][]} */ ([]),
    cables: /** @type {number[][][]} */ ([]),
  };
  const dressed = t.houses.filter(h => DRESS.rows.includes(h.row) && h.n >= 2);
  // (a side of a house is open when no other house stands within `gap` m before its middle: a street, an alley or a
  // yard; a side against its neighbour in a row is not dressed)
  const inside = (a, b) => t.houses.some(o => a > o.a0 && a < o.a1 && b > o.b0 && b < o.b1);
  for (const h of dressed)
    for (const f of ['a-', 'a+', 'b-', 'b+']) {
      const ma = (h.a0 + h.a1) / 2,
        mb = (h.b0 + h.b1) / 2,
        g = DRESS.gap;
      const open =
        f === 'a-' ? !inside(h.a0 - g, mb) : f === 'a+' ? !inside(h.a1 + g, mb) : f === 'b-' ? !inside(ma, h.b0 - g) : !inside(ma, h.b1 + g);
      if (open) side(out, t, h, f);
    }
  return out;
}

// one open side `f` of a house dressed: its units, balconies, a pipe, maybe a cable across the street before it
function side(out, t, h, f) {
  // the side: along it from `s0` to `s1` (the frame's a or b), its normal
  const alongA = f[0] === 'b',
    s0 = alongA ? h.a0 : h.b0,
    s1 = alongA ? h.a1 : h.b1,
    front = f === h.face,
    seed = h.seed * 4 + ['a-', 'a+', 'b-', 'b+'].indexOf(f);
  const edge = f === 'b-' ? h.b0 : f === 'b+' ? h.b1 : f === 'a-' ? h.a0 : h.a1,
    sign = f[1] === '-' ? -1 : 1;
  const at = (s, off = 0) => (alongA ? toMap(t, s, edge + sign * off) : toMap(t, edge + sign * off, s));
  const [nx0, nz0] = at(s0),
    [nx1, nz1] = at(s0, 1),
    yaw = Math.atan2(nx1 - nx0, nz1 - nz0);
  const len = s1 - s0,
    bays = Math.max(1, Math.floor(len / DRESS.bay)),
    bay = len / bays;
  const cols = new Set();
  for (let j = 0; j < bays; j++) if (hash(seed, j, 1) < DRESS.balcony.share) cols.add(j);
  for (let k = 1; k < h.n; k++) {
    const y = h.y + k * T.house.storey;
    for (let j = 0; j < bays; j++) {
      const s = s0 + (j + 0.5) * bay;
      if (cols.has(j)) {
        if (k >= DRESS.balcony.from) out.balcony.push([...at(s).slice(0, 2), y, yaw]);
        continue;
      }
      if (hash(seed, j, 10 + k) < DRESS.ac.share)
        out.ac.push([...at(s + (hash(seed, j, 50 + k) < 0.5 ? -1 : 1) * DRESS.ac.side).slice(0, 2), y + DRESS.ac.up, yaw]);
    }
  }
  if (hash(seed, 0, 2) < DRESS.pipe.share) {
    const s = hash(seed, 0, 3) < 0.5 ? s0 + DRESS.pipe.in : s1 - DRESS.pipe.in;
    for (let k = 0; k < h.n; k++) out.pipe.push([...at(s).slice(0, 2), h.y + k * T.house.storey, yaw]);
  }
  const across = front ? ACROSS[h.row] : 0; // (a cable only across a street: before its front)
  if (across && hash(seed, 0, 4) < DRESS.cable.share) {
    const k = Math.min(h.n - 1, DRESS.cable.from + Math.floor(hash(seed, 0, 5) * (DRESS.cable.to - DRESS.cable.from + 1)));
    const s = s0 + hash(seed, 0, 6) * len,
      y = h.y + k * T.house.storey + 0.6;
    const [ax, az] = at(s),
      [bx, bz] = at(s + (hash(seed, 0, 7) - 0.5) * 6, across);
    out.cables.push([
      [ax, y, az],
      [bx, y + (hash(seed, 0, 8) - 0.5) * 2, bz],
    ]);
  }
}

// the cables as one mesh: each a thin tube along a sagging curve between its ends
function cablesOf(list) {
  const parts = [];
  for (const [a, b] of list) {
    const A = new THREE.Vector3(...a),
      B = new THREE.Vector3(...b),
      span = A.distanceTo(B);
    const mid = A.clone().lerp(B, 0.5);
    mid.y -= (DRESS.cable.sag * span) / 10;
    const curve = new THREE.QuadraticBezierCurve3(A, mid.clone().multiplyScalar(2).sub(A.clone().lerp(B, 0.5)), B);
    parts.push(new THREE.TubeGeometry(curve, 10, DRESS.cable.r, 3, false));
  }
  if (!parts.length) return null;
  const g = merge(parts);
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: DRESS.cable.color }));
}

// (a few geometries of one kind as one: their positions, normals and indices end to end)
function merge(list) {
  let nv = 0,
    ni = 0;
  for (const g of list) ((nv += g.attributes.position.count), (ni += g.index.count));
  const pos = new Float32Array(nv * 3),
    nor = new Float32Array(nv * 3),
    idx = new Uint32Array(ni);
  let v = 0,
    i = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, v * 3);
    nor.set(g.attributes.normal.array, v * 3);
    for (let k = 0; k < g.index.count; k++) idx[i + k] = g.index.array[k] + v;
    ((v += g.attributes.position.count), (i += g.index.count));
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/**
 * The town's dress as meshes in map coordinates, its models fetched by the page's loader.
 * @param {any} t  the town (W.hopeTown) @param {{glb:(path:string) => Promise<any>}} stream  client/stream-loader.js
 * @returns {Promise<any[]>}
 */
export async function cityDress(t, stream) {
  const D = dressOf(t),
    meshes = [],
    m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    one = new THREE.Vector3(1, 1, 1);
  for (const kind of /** @type {const} */ (['ac', 'balcony', 'pipe'])) {
    const list = D[kind];
    if (!list.length) continue;
    const g = await stream.glb(`assets/models/city/${kind}.glb`);
    let src = null;
    g.scene.traverse(o => o.isMesh && !src && (src = o));
    if (!src) continue;
    const im = new THREE.InstancedMesh(src.geometry, src.material, list.length);
    list.forEach(([x, z, y, yaw], i) => im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, yaw), one)));
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    meshes.push(im);
  }
  const c = cablesOf(D.cables);
  if (c) meshes.push(c);
  return meshes;
}
