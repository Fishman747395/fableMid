// Part of the GTA look of the map (client/gta-scene.js): the pier, the Ferris wheel, the beach.
// A step reads from the context C what the ones before it made and adds what is needed later.
import * as THREE from 'three';
import { std } from './util.js';

// ---------- the pier, the Ferris wheel, the beach ----------
export function pier(C) {
  const { D, W, add, anim, boxM, scene } = C;
  if (D.pier) {
    const P = D.pier, wood = std(0x8b6a43, 0.9), len = P.x0 - P.x1;
    const deck = boxM(len, 0.3, P.w, wood);
    deck.receiveShadow = deck.castShadow = true;
    add(deck, (P.x0 + P.x1) / 2, P.y - 0.15, P.z);
    for (let x = P.x0 - 2; x > P.x1; x -= 8)
      for (const s of [-1, 1]) {
        const gy = W.groundAt(x, P.z + s * (P.w / 2 - 0.4)), hh = Math.max(0.5, P.y - gy + 1);
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, hh, 6), wood), x, P.y - 0.3 - hh / 2 + 0.3, P.z + s * (P.w / 2 - 0.4));
      }
    for (const s of [-1, 1]) add(boxM(len, 0.1, 0.1, std(0xeeeeee)), (P.x0 + P.x1) / 2, P.y + 1, P.z + s * (P.w / 2 - 0.1));
    // the wheel
    const Wh = P.wheel, g = new THREE.Group(), steel = std(0xf2f2f2, 0.4, 0.6), red = std(0xd32f2f, 0.5, 0.2);
    for (const s of [-1, 1]) {
      const leg = boxM(0.6, Wh.r + 3, 0.6, steel);
      leg.position.set(s * 5, (Wh.r + 3) / 2, 1.6);
      leg.rotation.z = -s * 0.28;
      g.add(leg);
      const leg2 = leg.clone();
      leg2.position.z = -1.6;
      g.add(leg2);
    }
    const wheel = new THREE.Group();
    wheel.position.y = Wh.r + 3;
    for (const z of [-0.8, 0.8]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(Wh.r, 0.25, 6, 48), steel);
      ring.position.z = z;
      wheel.add(ring);
    }
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, sp = boxM(0.15, Wh.r, 0.15, steel);
      sp.position.set((Math.cos(a) * Wh.r) / 2, (Math.sin(a) * Wh.r) / 2, 0);
      sp.rotation.z = a - Math.PI / 2;
      wheel.add(sp);
      const cab = new THREE.Group(), body = boxM(1.6, 1.4, 1.6, k % 2 ? red : std(0x1976d2, 0.5, 0.2));
      body.position.y = -1;
      cab.add(body);
      cab.position.set(Math.cos(a) * Wh.r, Math.sin(a) * Wh.r, 0);
      wheel.add(cab);
      anim.cabins.push(cab);
    }
    g.add(wheel);
    anim.wheel = wheel;
    add(g, Wh.x, P.y, Wh.z);
    // the beach: sand lying on the shore, umbrellas
    const B = D.beach, RS = 8, SS = 32, pos = [], idx = [];
    for (let r = 0; r <= RS; r++)
      for (let s = 0; s < SS; s++) {
        const a = (s / SS) * Math.PI * 2, rr = (r / RS) * B.r, x = B.x + Math.cos(a) * rr, z = B.z + Math.sin(a) * rr;
        pos.push(x, W.groundAt(x, z) + 0.09, z);
        if (r < RS) {
          const i0 = r * SS + s, i1 = r * SS + ((s + 1) % SS), i2 = i0 + SS, i3 = i1 + SS;
          idx.push(i0, i2, i1, i1, i2, i3);
        }
      }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bg.setIndex(idx);
    bg.computeVertexNormals();
    const sand = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: 0xe8d6a0, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    sand.receiveShadow = true;
    scene.add(sand);
    const UC = [0xe53935, 0xfdd835, 0x1e88e5, 0x43a047, 0xffffff];
    for (const U of B.umbrellas) {
      const g2 = new THREE.Group(), pole = boxM(0.08, 2.4, 0.08, std(0xffffff));
      pole.position.y = 1.2;
      const top = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.7, 8), std(UC[U.c % UC.length], 0.7));
      top.position.y = 2.5;
      const towel = boxM(0.9, 0.04, 1.8, std(UC[(U.c + 2) % UC.length], 1));
      towel.position.set(1.1, 0.05, 0.4);
      g2.add(pole, top, towel);
      top.castShadow = true;
      add(g2, U.x, U.y, U.z);
    }
  }
}
