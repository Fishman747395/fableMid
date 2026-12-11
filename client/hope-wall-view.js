// Город Надежды's wall and gate drawn (the Sim's: shared/hope-wall.js W.hopeWall says where every stretch, tower and
// thing of it stands; this decides nothing). To the owner's references 225 (the main gate) and 231 (the wall):
//   the models   assets/models/hope/wall.glb (tools/blender/hope-wall.py): a stretch of wall, a pylon, a corner's
//                tower, the gate, the checkpoint's booth, barrier and lamp. Every part is put where the plan says and
//                all are welded into ONE mesh a material (five draws for some three hundred things); its concrete and
//                steel are the port's photographs (assets/tex/harbour, CC0), its signs a sheet of its own
//   the light    no three.js light. What is lit from inside (the pylons' slits, the arch's coffers, the town's name,
//                the booths' windows) is its own unlit material, faint by day and bright by night; the lamps' glass
//                the same. By night their halos are of what glows (client/glow.js), and pools of their light lie on
//                the road before the gate and under the arch: the way to safety is the lit one
//   the watch    the gate's defenders (client/hope-guards-view.js)
// Fetched after the game's code (client/hope-late.js), in the scene once its shaders are built and its pictures sent.
import * as THREE from 'three';
import { HOPE_WALL as K } from '../shared/config/hope-town.js';
import { stream, PRIO } from './stream-loader.js';
import { glowTex } from './fx.js';
import { Heap } from './harbour-view.js';
import { GuardsView } from './hope-guards-view.js';

// The picture's numbers (not the game's). module: m, the stretch of wall modelled; concrete: its photograph's own
// colour, times this (a dirty slab: the wall is pale by day); lit: how bright what is lit from
// inside is drawn [by day, by night]; lamp: a lamp's glass the same, its colour (linear), m its head hangs out over
// the road; halo: m across a lamp's halo, the arch's; pool: m across a lamp's light on the road, how strong, m over
// the ground it lies (the road's bed is drawn a hand over the land); arch: the pool under the gate, m [across, along]
export const LOOK = {
  module: 10, concrete: [1.55, 1.55, 1.62], lit: [0.5, 1.9], lamp: { glass: [0.12, 2.6], c: [1.0, 0.7, 0.36], out: 2.25 },
  halo: { lamp: 3.4, arch: 10 }, pool: { size: 17, k: 0.85, lift: 0.5 }, arch: { size: [22, 36], k: 0.62 },
};
const DIR = 'assets/', MODEL = DIR + 'models/hope/wall.glb';
const PICS = { concrete: ['tex/harbour/concrete.jpg', 1], concreteN: ['tex/harbour/concrete-n.jpg', 0], rust: ['tex/harbour/rust.jpg', 1], signs: ['tex/hope/gate-signs.webp', 1] };

export class HopeWallView {
  /** @param W  the map (W.hopeWall) @param sim  her game (its defenders: sim.guards, or none) @param {Record<string, THREE.Texture | null>} pics @param gltf  the model's file */
  constructor(W, sim, pics, gltf) {
    const H = W.hopeWall, G = H.gate, L = LOOK;
    this.H = H;
    this.root = new THREE.Group(); // (the wall's things: of the scene)
    this.root.name = 'hope-wall';
    this.root.position.set(H.x, 0, H.z);
    this.glow = new THREE.Group(); // (what glows by night: of client/glow.js's root)
    this.glow.position.copy(this.root.position);
    this.night = -1;
    this.guards = new GuardsView(W, sim, this.root, this.glow);

    // ---- the materials: the pictures by what a face is made of, a face's tint from the model
    this.litMat = new THREE.MeshBasicMaterial({ map: pics.signs, color: 0xffffff });
    this.lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const mats = {
      concrete: new THREE.MeshStandardMaterial({ map: pics.concrete, normalMap: pics.concreteN, vertexColors: true, roughness: 0.94, metalness: 0, color: new THREE.Color(...L.concrete) }),
      rust: new THREE.MeshStandardMaterial({ map: pics.rust, vertexColors: true, roughness: 0.72, metalness: 0.25 }),
      signs: new THREE.MeshStandardMaterial({ map: pics.signs, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.86 }),
      glow: this.litMat, lamp: this.lampMat,
    };
    const parts = {};
    gltf.scene.updateMatrixWorld(true);
    for (const top of gltf.scene.children) top.traverse(o => o.isMesh && (parts[top.name] = parts[top.name] || []).push(o));
    const heaps = Object.fromEntries(Object.keys(mats).map(k => [k, new Heap()]));
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S = new THREE.Vector3();
    /** A part of the model at a place of the map, looking along `yaw`, `sx` times as long across its look. */
    const put = (name, x, z, yaw, sx = 1, y = W.groundAt(x, z)) => {
      E.set(0, yaw, 0);
      M.compose(V.set(x - H.x, y, z - H.z), Q.setFromEuler(E), S.set(sx, 1, 1));
      for (const o of parts[name] || []) heaps[o.material.name in heaps ? o.material.name : 'concrete'].add(o.geometry, M);
    };
    // ---- the ring: each stretch a whole number of the modelled one, a pylon every so far along it, a tower at each corner
    for (const e of H.edges) {
      if (e.gate) continue;
      const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], len = Math.hypot(dx, dz), mx = (e.a[0] + e.b[0]) / 2 - H.x, mz = (e.a[1] + e.b[1]) / 2 - H.z;
      const side = mx * (-dz) + mz * dx > 0 ? 1 : -1, yaw = Math.atan2((-dz / len) * side, (dx / len) * side); // (it looks out of the town)
      const n = Math.max(1, Math.round(len / L.module)), py = Math.max(1, Math.round(len / K.pylon));
      for (let i = 0; i < n; i++) put('wall', e.a[0] + (dx * (i + 0.5)) / n, e.a[1] + (dz * (i + 0.5)) / n, yaw, len / n / L.module);
      for (let i = 0; i < py; i++) put('pylon', e.a[0] + (dx * (i + 0.5)) / py, e.a[1] + (dz * (i + 0.5)) / py, yaw);
    }
    for (const t of H.towers) put('tower', t.x, t.z, Math.atan2(t.x - H.x, t.z - H.z));
    put('gate', G.x, G.z, G.yaw, 1, G.y);
    for (const b of H.booths) put('booth', b.x, b.z, b.yaw);
    for (const b of H.barriers) put('barrier', b.x, b.z, b.yaw);
    // (a lamp's arm hangs out over the road: towards the gate's own line)
    const lamps = H.lamps.map(p => {
      const s = (p.x - G.x) * G.rx + (p.z - G.z) * G.rz > 0 ? -1 : 1, ux = G.rx * s, uz = G.rz * s;
      put('lamp', p.x, p.z, Math.atan2(ux, uz));
      return { x: p.x + ux * L.lamp.out, y: p.y + K.lamps.h - 0.3, z: p.z + uz * L.lamp.out, g: W.groundAt(p.x + ux * L.lamp.out, p.z + uz * L.lamp.out) };
    });
    for (const k in heaps) {
      if (!heaps[k].i.length) continue;
      const m = heaps[k].mesh(mats[k], 'hope-wall-' + k);
      m.castShadow = m.receiveShadow = k === 'concrete' || k === 'rust';
      this.root.add(m);
    }

    // ---- what glows by night: the lamps' halos, the arch's; the pools of light on the road
    const halo = (pts, size, color, opacity) => {
      const m = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)), new THREE.PointsMaterial({ map: glowTex, color, size, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.frustumCulled = false;
      m.userData.k = opacity;
      this.glow.add(m);
      return m.material;
    };
    const amber = new THREE.Color(...L.lamp.c), rel = (x, y, z) => [x - H.x, y, z - H.z];
    this.halos = [halo(lamps.map(l => rel(l.x, l.y - 0.1, l.z)), L.halo.lamp, amber, 0.6), halo([-1, 0, 1].map(e => rel(G.x + G.rx * e * 3.4, G.y + K.gate.h * 0.72, G.z + G.rz * e * 3.4)), L.halo.arch, amber, 0.13)];
    // (a pool: a patch of light laid on the ground, tilted as the ground is at its middle; one shape for them all)
    const pool = new THREE.BufferGeometry(), pp = [], pu = [], pi = [];
    const lay = (x, z, w, d, yaw, k) => {
      const c = Math.cos(yaw), s = Math.sin(yaw), b = pp.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const px = x + (u * w * c) / 2 + (v * d * s) / 2, pz = z - (u * w * s) / 2 + (v * d * c) / 2;
        pp.push(px - H.x, W.groundAt(px, pz) + L.pool.lift, pz - H.z);
        pu.push((u + 1) / 2, (v + 1) / 2);
      }
      pi.push(b, b + 2, b + 1, b, b + 3, b + 2);
      return k;
    };
    for (const l of lamps) lay(l.x, l.z, L.pool.size, L.pool.size, 0);
    lay(G.x + G.ox * 2, G.z + G.oz * 2, L.arch.size[0], L.arch.size[1], G.yaw);
    pool.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
    pool.setAttribute('uv', new THREE.Float32BufferAttribute(pu, 2));
    pool.setIndex(pi);
    this.poolMat = new THREE.MeshBasicMaterial({ map: glowTex, color: amber, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const pools = new THREE.Mesh(pool, this.poolMat);
    pools.name = 'hope-wall-pools';
    pools.frustumCulled = false;
    pools.renderOrder = 2;
    this.root.add(pools);
    this.update(0, 0, null, 0);
  }

  /** All that is drawn (for the shaders' building: stream-loader.js built). */
  get things() {
    return [this.root, this.glow];
  }

  /** A class's model has come: the defenders of that class stand at their posts. */
  add(cls, g) {
    this.guards.add(cls, g);
  }

  /** @param {number} dt  s since the last frame @param {number} t  s @param her  the heroine (where she is), or none @param {number} night  0 day … 1 night (the sky's) */
  update(dt, t, her, night) {
    const L = LOOK, n = night * night * (3 - 2 * night);
    if (Math.abs(n - this.night) > 0.004) {
      this.night = n;
      const lit = L.lit[0] + (L.lit[1] - L.lit[0]) * n, glass = L.lamp.glass[0] + (L.lamp.glass[1] - L.lamp.glass[0]) * n;
      this.litMat.color.setScalar(lit);
      this.lampMat.color.setRGB((L.lamp.c[0] + 0.3) * glass, (L.lamp.c[1] + 0.2) * glass, (L.lamp.c[2] + 0.25) * glass);
      for (const m of this.halos) m.opacity = this.glow.children.find(o => o.material === m).userData.k * n;
      this.poolMat.opacity = L.pool.k * n;
      for (const o of this.glow.children) if (o.isPoints) o.visible = n > 0.03;
    }
    // (what glows is hidden by day, but for a fight at the gate: while any of it is seen the glow's pass is drawn)
    this.glow.visible = this.guards.update(dt, t, her) || n > 0.03;
  }
}

/** The wall's view, its files fetched: null on a map with no walled town. @param W  the map @param sim  her game */
export async function hopeWallView(W, sim) {
  if (!W.hopeWall) return null;
  const pics = {}, wait = [];
  for (const [k, [file, colour]] of Object.entries(PICS))
    wait.push(stream.pic(DIR + file, PRIO.near).then(tex => {
      tex.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.flipY = false; // (the model's own way of counting a picture's rows: glTF's)
      if (k !== 'signs') tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 4;
      pics[k] = tex;
    }, () => (pics[k] = null)));
  const gltf = await stream.glb(MODEL, PRIO.near);
  await Promise.all(wait);
  const view = new HopeWallView(W, sim, pics, gltf);
  await Promise.all(Object.values(pics).map(tex => (tex ? stream.send(tex) : null)));
  return view;
}
