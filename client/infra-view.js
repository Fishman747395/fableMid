// The infrastructure drawn (the Sim's: shared/infra.js W.infra says where every thing stands; this decides nothing):
// the roadside's sites, the farms, the yards and the lines round Город Надежды, to the owner's reference paintings
// (tools/gpt/raw/infra-*.png).
//   the things   assets/models/infra/infra.glb (tools/infra/build-models.py: free models made one look, a flat
//                colour a face, no picture; assets/CREDITS-infra.md), each where the Sim says; a site's things are
//                welded into ONE mesh (a draw a site), what repeats by the hundred (a field's rows, a fence, graves)
//                is one instanced mesh a site; the poles are welded by the square of the map
//   the ground   a site's tarmac, gravel, soil: laid on the land as it lies, worn to the land's colour at its edges
//   the signs    one painted sheet (tools/infra/signs.py), one mesh; lit by their own lamps by night
//   the wires    hanging between the poles and the pylons: one mesh
//   by night     no light of its own (a light each would make every shader dearer): the lamps' and windows' halos
//                are of what glows (client/glow.js), pools of their light lie on the ground, the signs shine
// One material for every model. Fetched after the game has begun, only on a map that has the layer (hope-late.js);
// in the scene once its shaders are built and its pictures sent (stream-loader.js built, send).
import * as THREE from 'three';
import { stream, PRIO } from './stream-loader.js';
import { glowTex } from './fx.js';

// The picture's numbers (not the game's). tint: how far a thing's own light is from its neighbour's; ground: m over
// the land, the grid's step m, a kind's colour and how much its own noise, m its edge wears into the land over;
// sign: m before its board; wire: m thick, pieces a span; lit: a sign's own light [day, night]; halo: a kind's size
// m, colour and strength (small: a wide halo among what glows whitens the whole picture); pool: a kind's size m on
// the ground; beam: the searchlight's, m long and wide, its strength
export const LOOK = {
  tint: 0.07,
  ground: { up: 0.07, step: 3, edge: 2.5, kinds: { tarmac: ['#5a5a5e', 0.1], gravel: ['#7d7468', 0.12], dirt: ['#6e5a42', 0.12], yard: ['#7d6c58', 0.12], soil: ['#5b4630', 0.1], wheat: ['#9a8444', 0.1], grass: ['#5f7a3a', 0.08], water: ['#31566a', 0.04], plot: ['#55583c', 0.12] } },
  sign: 0.16, wire: 0.02, pieces: 6, lit: [0, 0.85],
  halo: { lamp: [2.2, '#ffb866', 0.6], canopy: [3, '#ffc27a', 0.45], window: [1.6, '#ffcf8a', 0.5], sign: [2.2, '#ffd9a0', 0.3], red: [0.9, '#ff3020', 0.8], search: [2, '#e8f4ff', 0.75] },
  pool: { lamp: 12, canopy: 18, window: 6 }, beam: { len: 30, wide: 5, k: 0.1 },
  instanced: /^(crop-|fence$|grave|sheet-)/, least: 6, cell: 256,
};
const DIR = 'assets/', MODEL = DIR + 'models/infra/infra.glb', SIGNS = DIR + 'tex/infra/signs.webp', CELLS = DIR + 'tex/infra/signs.json';

// a number of a thing's own (the picture's, not the game's): by its place in its list
const rnd = i => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Triangles gathered into one mesh: places, flat normals, colours. */
class Heap {
  constructor() {
    this.p = []; this.n = []; this.c = [];
  }
  /** A part's triangles, moved by M, its colours times `k`. */
  add(part, M, k = 1) {
    const P = part.pos, C = part.col, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < P.length; i += 9) {
      a.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(M), b.set(P[i + 3], P[i + 4], P[i + 5]).applyMatrix4(M), c.set(P[i + 6], P[i + 7], P[i + 8]).applyMatrix4(M);
      n.subVectors(b, a).cross(c.clone().sub(a)).normalize();
      this.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      for (let j = 0; j < 3; j++) this.n.push(n.x, n.y, n.z);
      for (let j = i; j < i + 9; j++) this.c.push(C[j] * k);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}

/** The model's parts by name: {pos, col}: three corners a triangle, no index. */
function partsOf(gltf) {
  const out = {};
  for (const top of gltf.scene.children)
    top.traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, C = g.attributes.color, n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) (col[i * 3] = C ? C.getX(i) : 0.6), (col[i * 3 + 1] = C ? C.getY(i) : 0.6), (col[i * 3 + 2] = C ? C.getZ(i) : 0.6);
      out[top.name] = { pos: g.attributes.position.array, col };
    });
  return out;
}

export class InfraView {
  /** @param W  the map (W.infra) @param gltf  the models' file @param {THREE.Texture | null} pic  the signs' sheet @param {Record<string, number[]>} cells  where a sign lies in it */
  constructor(W, gltf, pic, cells) {
    const I = W.infra, L = LOOK, parts = gltf ? partsOf(gltf) : {};
    this.root = new THREE.Group();
    this.root.name = 'infra';
    this.glow = new THREE.Group(); // (what glows by night: of client/glow.js's root)
    this.night = -1;
    const mat = (this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S = new THREE.Vector3();
    const at = t => M.compose(V.set(t.x, t.y, t.z), Q.setFromEuler(E.set(0, t.yaw, 0)), S.set(t.s, t.s, t.s));

    // ---- the things: a mesh a site (the poles and what else is no site's: a mesh a square of the map); what repeats: instanced
    // (a farm's plots are one with its yard, the pylons and the turbines one line: fewer draws)
    const group = s => (s.kind === 'plot' ? 'farm-' + s.farm : s.kind === 'farm' ? 'farm-' + s.name : /^(pylon|powerline|turbine|windfarm)$/.test(s.kind) ? 'line' : 's' + s.n);
    const count = new Map(), keyOf = t => (t.site >= 0 ? group(I.sites[t.site]) : 'c' + Math.floor(t.x / L.cell) + ',' + Math.floor(t.z / L.cell));
    for (const t of I.things) if (L.instanced.test(t.part)) count.set(keyOf(t) + '|' + t.part, (count.get(keyOf(t) + '|' + t.part) || 0) + 1);
    const heaps = new Map(), rows = new Map();
    I.things.forEach((t, i) => {
      const part = parts[t.part];
      if (!part) return;
      const key = keyOf(t), many = key + '|' + t.part;
      if ((count.get(many) || 0) >= L.least) return void (rows.get(many) || rows.set(many, []).get(many)).push(t);
      (heaps.get(key) || heaps.set(key, new Heap()).get(key)).add(part, at(t), 1 + (rnd(i) - 0.5) * 2 * L.tint);
    });
    for (const [key, heap] of heaps) {
      const m = new THREE.Mesh(heap.geometry(), mat);
      m.name = 'infra-' + key;
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
    }
    const geos = {};
    for (const [key, list] of rows) {
      const name = key.split('|')[1], heap = new Heap();
      if (!geos[name]) heap.add(parts[name], M.identity()), (geos[name] = heap.geometry());
      const m = new THREE.InstancedMesh(geos[name], mat, list.length), tint = new THREE.Color();
      list.forEach((t, i) => (m.setMatrixAt(i, at(t)), m.setColorAt(i, tint.setScalar(1 + (rnd(i * 3 + 1) - 0.5) * 3 * L.tint))));
      m.computeBoundingSphere();
      m.name = 'infra-' + key;
      m.castShadow = /^sheet-/.test(name); // (a crop's rows, a rail fence, a gravestone: no shadow worth a draw in every cascade)
      m.receiveShadow = true;
      this.root.add(m);
    }

    // ---- the ground: a rect laid on the land as it lies, its colour worn to nothing at its edges
    const G = L.ground, gp = [], gc = [], gi = [], col = new THREE.Color();
    I.ground.forEach((g, k) => {
      const [hex, noise] = G.kinds[g.kind] || G.kinds.dirt, s = Math.sin(g.yaw), c = Math.cos(g.yaw), na = Math.max(1, Math.round(g.l / G.step)), nb = Math.max(1, Math.round(g.w / G.step)), base = gp.length / 3;
      col.set(hex);
      for (let i = 0; i <= na; i++)
        for (let j = 0; j <= nb; j++) {
          const a = (i / na - 0.5) * g.l, b = (j / nb - 0.5) * g.w, x = g.x + s * a - c * b, z = g.z + c * a + s * b, f = 1 + (rnd(k * 977 + i * 31 + j * 7) - 0.5) * 2 * noise;
          gp.push(x, W.groundAt(x, z) + G.up, z);
          gc.push(col.r * f, col.g * f, col.b * f, i === 0 || j === 0 || i === na || j === nb ? 0 : 1);
        }
      for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
        const p = base + i * (nb + 1) + j;
        gi.push(p, p + 1, p + nb + 2, p, p + nb + 2, p + nb + 1);
      }
    });
    if (gp.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(gc, 4));
      g.setIndex(gi);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.name = 'infra-ground';
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.renderOrder = 1;
      this.root.add(m);
    }

    // ---- the signs: one mesh, their sheet's cells
    const sp = [], su = [], sn = [];
    for (const q of I.signs) {
      const uv = cells[q.name];
      if (!uv) continue;
      const fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), rx = Math.cos(q.yaw), rz = -Math.sin(q.yaw), cx = q.x + fx * L.sign, cz = q.z + fz * L.sign;
      // (seen from before it: its left is the front's right hand turned about)
      const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [cx - (rx * u * q.w) / 2, q.y + (v * q.h) / 2, cz - (rz * u * q.w) / 2]), T = [[uv[2], uv[3]], [uv[0], uv[3]], [uv[0], uv[1]], [uv[2], uv[1]]];
      for (const k of [0, 1, 2, 0, 2, 3]) sp.push(...P[k]), su.push(...T[k]), sn.push(fx, 0, fz);
    }
    this.signMat = new THREE.MeshLambertMaterial({ map: pic, emissiveMap: pic, emissive: new THREE.Color(0, 0, 0), side: THREE.DoubleSide });
    if (sp.length && pic) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2));
      const m = new THREE.Mesh(g, this.signMat);
      m.name = 'infra-signs';
      m.frustumCulled = false;
      this.root.add(m);
    }

    // ---- the wires: a ribbon a wire, hanging
    const wp = [], wi = [];
    for (const w of I.wires) {
      const dx = w[3] - w[0], dz = w[5] - w[2], len = Math.hypot(dx, dz) || 1, nx = (-dz / len) * L.wire, nz = (dx / len) * L.wire, base = wp.length / 3;
      for (let i = 0; i <= L.pieces; i++) {
        const t = i / L.pieces, x = w[0] + dx * t, z = w[2] + dz * t, y = w[1] + (w[4] - w[1]) * t - w[6] * 4 * t * (1 - t);
        wp.push(x - nx, y + L.wire, z - nz, x + nx, y - L.wire, z + nz);
      }
      for (let i = 0; i < L.pieces; i++) wi.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2, base + i * 2 + 3, base + i * 2 + 2);
    }
    if (wp.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
      g.setIndex(wi);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x16161a, side: THREE.DoubleSide }));
      m.name = 'infra-wires';
      m.frustumCulled = false;
      this.root.add(m);
    }

    // ---- what glows by night: halos by kind, pools on the ground, the searchlight's beam
    this.halos = [];
    for (const kind in L.halo) {
      const pts = I.lights.filter(l => l.kind === kind), [size, hex, k] = L.halo[kind];
      if (!pts.length) continue;
      const m = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(l => [l.x, l.y, l.z]), 3)), new THREE.PointsMaterial({ map: glowTex, color: new THREE.Color(hex), size, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.frustumCulled = false;
      m.userData.k = k;
      this.glow.add(m);
      this.halos.push(m);
    }
    const pp = [], pu = [], pi = [];
    for (const l of I.lights) {
      const size = L.pool[l.kind];
      if (!size) continue;
      const b = pp.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = l.x + (u * size) / 2, z = l.z + (v * size) / 2;
        pp.push(x, W.groundAt(x, z) + 0.12, z), pu.push((u + 1) / 2, (v + 1) / 2);
      }
      pi.push(b, b + 2, b + 1, b, b + 3, b + 2);
    }
    this.poolMat = new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(L.halo.lamp[1]), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    if (pp.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(pu, 2));
      g.setIndex(pi);
      const m = new THREE.Mesh(g, this.poolMat);
      m.name = 'infra-pools';
      m.frustumCulled = false;
      m.renderOrder = 2;
      this.root.add(m);
    }
    // (a searchlight's beam: two crossed sheets of light from its lamp, down and out the way it looks)
    const bp = [], bu = [], bi = [], B = L.beam;
    this.beams = I.lights.filter(l => l.kind === 'search');
    for (const l of this.beams) {
      const fx = Math.sin(l.yaw + 0.9), fz = Math.cos(l.yaw + 0.9), ex = l.x + fx * B.len, ez = l.z + fz * B.len, ey = W.groundAt(ex, ez) + 1;
      for (const [ux, uy, uz] of [[-fz, 0, fx], [0, 1, 0]]) {
        const b = bp.length / 3;
        bp.push(l.x, l.y, l.z, l.x, l.y, l.z, ex + (ux * B.wide) / 2, ey + (uy * B.wide) / 2, ez + (uz * B.wide) / 2, ex - (ux * B.wide) / 2, ey - (uy * B.wide) / 2, ez - (uz * B.wide) / 2);
        bu.push(0.5, 0.5, 0.5, 0.5, 0.5, 0.86, 0.5, 0.86);
        bi.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
    }
    this.beamMat = new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(L.halo.search[1]), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    if (bp.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2));
      g.setIndex(bi);
      const m = new THREE.Mesh(g, this.beamMat);
      m.frustumCulled = false;
      m.renderOrder = 3;
      this.root.add(m); // (in the scene, not among what glows: a wide sheet of light there whitens the whole picture)
    }
    this.update(0, 0, null, 0);
  }

  /** All that is drawn (for the shaders' building: stream-loader.js built). */
  get things() {
    return [this.root, this.glow];
  }

  /** @param {number} _dt @param {number} _t @param _her @param {number} night  0 day … 1 night (the sky's) */
  update(_dt, _t, _her, night) {
    const n = night * night * (3 - 2 * night);
    if (Math.abs(n - this.night) < 0.004) return;
    this.night = n;
    const L = LOOK;
    this.signMat.emissive.setScalar(L.lit[0] + (L.lit[1] - L.lit[0]) * n);
    for (const m of this.halos) m.material.opacity = m.userData.k * n;
    this.poolMat.opacity = 0.38 * n;
    this.beamMat.opacity = L.beam.k * n;
    this.glow.visible = n > 0.03; // (hidden by day: while any of it is seen the glow's pass is drawn)
  }
}

/** The layer's view, its files fetched: none on a map with no such layer. @param W  the map @returns {Promise<InfraView | null>} */
export async function infraView(W) {
  if (!W.infra) return null;
  const [gltf, cells, pic] = await Promise.all([stream.glb(MODEL, PRIO.near).catch(() => null), stream.json(CELLS, PRIO.near).catch(() => null), stream.pic(SIGNS, PRIO.near).catch(() => null)]);
  if (pic) {
    pic.colorSpace = THREE.SRGBColorSpace;
    pic.flipY = false; // (the cells count the sheet's rows from its top)
    pic.anisotropy = 4;
  }
  const v = new InfraView(W, gltf, pic, cells || {});
  if (pic) await stream.send(pic);
  return v;
}
