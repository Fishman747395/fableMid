// The trees, bushes, reeds and rocks drawn from the Blender models of PLANTS.glb (tools/models/plants.py).
// Thousands stand in sight, each kind drawn instanced (one InstancedMesh a kind per chunk of the map: client/terrain.js,
// client/city-chunks.js), so every one is drawn with the model's low (`_far`) shape, about as many triangles as the old
// three.js primitives. Only round the camera (NEAR_R) the full trees are drawn: NearPlants gathers the instances there into
// one InstancedMesh a kind of the near shapes, and hides them in their chunk's mesh (a zero-sized matrix) meanwhile.
// Until the file has loaded, the old primitives stand in: the model's shapes are then copied into the very same geometries,
// so every mesh already drawing them changes with them.
import * as THREE from 'three';
import { PLANTS } from '../shared/config.js';
import { loadModel } from './hero-model.js';
import { PRIO } from './stream-loader.js';

const NEAR_R = 80; // m: within this of the camera a plant is drawn with its full model
const MOVE = 6; // m: the near plants are gathered anew when the camera has moved this far
const NEAR_MAX = 800; // instances of one kind drawn near at most (a thick forest has ~300 within NEAR_R)
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

// the model's mesh into a geometry the instanced meshes already hold: positions, normals, index, colours as RGB (the
// placeholders' layout: the same shader, nothing compiled anew)
function adopt(dst, src) {
  const c = src.attributes.color, rgb = new Float32Array(c.count * 3);
  for (let i = 0; i < c.count; i++) rgb.set([c.getX(i), c.getY(i), c.getZ(i)], i * 3);
  for (const k of Object.keys(dst.attributes)) dst.deleteAttribute(k);
  dst.setAttribute('position', src.attributes.position);
  dst.setAttribute('normal', src.attributes.normal);
  dst.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  dst.setIndex(src.index);
  dst.boundingSphere = dst.boundingBox = null;
}

let far = null; // kind → geometry (the low shapes; the placeholders until the model has loaded)
const near = {}; // kind → geometry of the full model (empty until loaded)
// the low shapes, one set for every user (placeholders: the old primitives, made by `make`)
export function farShapes(make) {
  if (far) return far;
  far = make();
  loadModel(PLANTS.glb, PRIO.land)
    .then(gl => {
      gl.scene.traverse(o => {
        if (!o.isMesh) return;
        const kind = o.name.replace(/_far$/, '');
        if (o.name.endsWith('_far')) far[kind] && adopt(far[kind], o.geometry);
        else adopt((near[kind] = new THREE.BufferGeometry()), o.geometry);
      });
      nearPlants.dirty = true;
    })
    .catch(e => console.warn('plants', e));
  return far;
}

class NearPlants {
  constructor() {
    this.tracked = new Set(); // the chunks' instanced meshes of plants
    this.meshes = {}; // kind → the near InstancedMesh
    this.at = null; // where the camera was when the near ones were gathered
    this.dirty = true;
  }
  // an instanced mesh of plants of a kind (its instances' matrices are kept, to give them back when they leave the near ring)
  track(im, kind) {
    im.userData.plant = kind;
    im.userData.orig = im.instanceMatrix.array.slice();
    im.userData.hid = new Uint8Array(im.count);
    this.tracked.add(im);
    this.dirty = true;
  }
  mesh(scene, kind) {
    if (!this.meshes[kind] && near[kind]) {
      const im = new THREE.InstancedMesh(near[kind], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), NEAR_MAX);
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NEAR_MAX * 3).fill(1), 3);
      im.frustumCulled = false; // (round the camera: almost always in sight; its instances change)
      im.castShadow = kind !== 'reed';
      im.receiveShadow = true;
      im.count = 0;
      scene.add(im);
      this.meshes[kind] = im;
    }
    return this.meshes[kind];
  }
  // every frame: when the camera has moved enough (or the plants changed), the near ones gathered anew
  update(scene, x, z) {
    if (!this.dirty && this.at && Math.hypot(x - this.at.x, z - this.at.z) < MOVE) return;
    if (!Object.keys(near).length) return;
    this.at = { x, z };
    this.dirty = false;
    const counts = {}, sph = new THREE.Sphere();
    for (const im of this.tracked) {
      let root = im;
      while (root.parent) root = root.parent;
      if (root !== scene) {
        this.tracked.delete(im); // (its chunk is gone)
        continue;
      }
      const kind = im.userData.plant, N = this.mesh(scene, kind), O = im.userData.orig, hid = im.userData.hid;
      if (!im.boundingSphere) im.computeBoundingSphere();
      sph.copy(im.boundingSphere).applyMatrix4(im.matrixWorld);
      const reach = N && Math.hypot(sph.center.x - x, sph.center.z - z) - sph.radius < NEAR_R;
      let changed = false;
      for (let i = 0; i < im.count; i++) {
        const dx = O[i * 16 + 12] - x, dz = O[i * 16 + 14] - z;
        const close = reach && dx * dx + dz * dz < NEAR_R * NEAR_R && (counts[kind] || 0) < NEAR_MAX;
        if (close) {
          const n = (counts[kind] = (counts[kind] || 0) + 1) - 1;
          N.instanceMatrix.array.set(O.subarray(i * 16, i * 16 + 16), n * 16);
          if (im.instanceColor) N.instanceColor.array.set(im.instanceColor.array.subarray(i * 3, i * 3 + 3), n * 3);
          if (!hid[i]) im.setMatrixAt(i, ZERO);
        } else if (hid[i]) im.instanceMatrix.array.set(O.subarray(i * 16, i * 16 + 16), i * 16);
        changed ||= !!hid[i] !== close;
        hid[i] = close ? 1 : 0;
      }
      if (changed) im.instanceMatrix.needsUpdate = true;
    }
    for (const [kind, N] of Object.entries(this.meshes)) {
      N.count = counts[kind] || 0;
      N.instanceMatrix.needsUpdate = true;
      N.instanceColor.needsUpdate = true;
    }
  }
}
export const nearPlants = new NearPlants();
