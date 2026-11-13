// Part of the GTA look of the map (client/gta-scene.js): the gangs' turf and «Форт Змеиный», the military base.
// A step reads from the context C what the ones before it made and adds what is needed later.
import * as THREE from 'three';
import { glowTex } from '../fx.js';
import { buildFort, std } from './util.js';

// ---------- the gangs' turf: the trailer park of the Степные (trailers, a campfire), the tags on the walls ----------
export function gangTurf(C) {
  const { D, add } = C;
  const fires = [];
  for (const T of D.turf || []) {
    if (T.trailers) {
      const cols = [0xe8e2d0, 0xb0bec5, 0xd7ccc8, 0xc5e1a5];
      for (const R of T.trailers) {
        const g = new THREE.Group(), long = Math.max(R.w, R.d), body = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.5, long), std(cols[R.c % 4], 0.7, 0.2));
        body.position.y = 1.65;
        const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, long, 12, 1, false, -Math.PI / 2, Math.PI), std(0x9e9e9e, 0.5, 0.4));
        roof.rotation.x = -Math.PI / 2;
        roof.scale.set(1, 1, 0.25);
        roof.position.y = 2.9;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.3, long + 0.02), std(T.col === '#f9a825' ? 0xf9a825 : 0x43a047, 0.6));
        stripe.position.y = 1.4;
        g.add(body, roof, stripe);
        for (let k = -1; k <= 1; k++) {
          const w = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.7, 1.1), new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.2, emissive: 0xffc870, emissiveIntensity: 0.25 }));
          w.position.set(0, 2.1, k * (long / 3.2));
          g.add(w);
        }
        for (const z of [-long / 4, long / 4]) {
          const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 3, 10), std(0x111111));
          wh.rotation.z = Math.PI / 2;
          wh.position.set(0, 0.4, z);
          g.add(wh);
        }
        body.castShadow = true;
        g.rotation.y = R.w > R.d ? Math.PI / 2 : 0;
        add(g, R.x, R.y, R.z);
      }
    }
    if (T.fire) {
      const F2 = T.fire, logs = std(0x4a2e1a, 1);
      for (let k = 0; k < 3; k++) {
        const l = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.4, 6), logs);
        l.rotation.set(0, k * 1.05, Math.PI / 2);
        add(l, F2.x, F2.y + 0.15, F2.z);
      }
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1, 12), std(0x5d4037, 0.8, 0.3));
      add(barrel, F2.x + 3, F2.y + 0.5, F2.z - 2);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff8a2a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      glow.scale.set(3.5, 3.5, 1);
      add(glow, F2.x, F2.y + 0.8, F2.z);
      fires.push({ x: F2.x, y: F2.y, z: F2.z, glow, big: false });
    }
  }
  Object.assign(C, { fires });
}

// ---------- «Форт Змеиный», the military base ----------
export function fort(C) {
  const { D, W, add, anim, boxM, scene } = C;
  if (D.fort) buildFort(scene, W, D.fort, anim, add, boxM);
}
