// Part of the GTA look of the map (client/gta-scene.js): the stunt ramps and the hidden packages.
// A step reads from the context C what the ones before it made and adds what is needed later.
import * as THREE from 'three';
import { basic, chevronTex, parcelTex, std, stripeTex } from './util.js';

// ---------- stunt ramps: built from the very ground the cars drive on (W.groundAt rises over them), so they match the physics ----------
export function ramps(C) {
  const { D, W, add, boxM, scene } = C;
  if (D.ramps && D.ramps.length) {
    const top = new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.6, metalness: 0.2 }), side = std(0x3a3f45, 0.7, 0.4);
    const S = 8;
    for (const r of D.ramps) {
      const px = r.uz, pz = -r.ux, P = [];
      const at = (a, o) => [r.x + r.ux * a + px * o, r.z + r.uz * a + pz * o];
      for (let i = 0; i <= S; i++) {
        const a = -r.len + (r.len * i) / S - (i === S ? 0.001 : 0);
        for (const o of [-r.w / 2 + 0.01, r.w / 2 - 0.01]) {
          const [x, z] = at(a, o), g = W.groundAt(x, z);
          P.push({ x, z, y: g + 0.03, b: g - W.rampAt(x, z) - 0.3, u: o > 0 ? 1 : 0, v: i / S });
        }
      }
      // the slope (two triangles a step), the sides and the back down to the ground under it
      const pos = [], uv = [], idx = [], quad = (A, Bq, C, Dq, uvs) => {
        const n = pos.length / 3;
        for (const q of [A, Bq, C, Dq]) pos.push(...q);
        uv.push(...uvs);
        idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
      };
      for (let i = 0; i < S; i++) {
        const l0 = P[i * 2], r0 = P[i * 2 + 1], l1 = P[i * 2 + 2], r1 = P[i * 2 + 3];
        quad([l0.x, l0.y, l0.z], [l1.x, l1.y, l1.z], [r1.x, r1.y, r1.z], [r0.x, r0.y, r0.z], [0, l0.v * 3, 0, l1.v * 3, 1, l1.v * 3, 1, r0.v * 3]);
      }
      const sideQ = [];
      for (let i = 0; i < S; i++)
        for (const k of [0, 1]) {
          const a0 = P[i * 2 + k], a1 = P[i * 2 + 2 + k];
          sideQ.push(k ? [[a0.x, a0.b, a0.z], [a1.x, a1.b, a1.z], [a1.x, a1.y, a1.z], [a0.x, a0.y, a0.z]] : [[a0.x, a0.y, a0.z], [a1.x, a1.y, a1.z], [a1.x, a1.b, a1.z], [a0.x, a0.b, a0.z]]);
        }
      const L = P[S * 2], R = P[S * 2 + 1];
      sideQ.push([[L.x, L.y, L.z], [L.x, L.b, L.z], [R.x, R.b, R.z], [R.x, R.y, R.z]]);
      const g1 = new THREE.BufferGeometry();
      g1.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g1.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g1.setIndex(idx);
      g1.computeVertexNormals();
      const m1 = new THREE.Mesh(g1, top);
      m1.castShadow = m1.receiveShadow = true;
      const sp = [], si = [];
      for (const q of sideQ) {
        const n = sp.length / 3;
        for (const v of q) sp.push(...v);
        si.push(n, n + 1, n + 2, n, n + 2, n + 3);
      }
      const g2 = new THREE.BufferGeometry();
      g2.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
      g2.setIndex(si);
      g2.computeVertexNormals();
      const m2 = new THREE.Mesh(g2, side);
      m2.castShadow = true;
      scene.add(m1, m2);
      // two chevron boards at the foot: «here you can fly»
      for (const o of [-1, 1]) {
        const [x, z] = at(-r.len - 3, o * (r.w / 2 + 1.2)), g = new THREE.Group();
        const post = boxM(0.15, 1.6, 0.15, std(0x555555));
        post.position.y = 0.8;
        const board = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), basic(0xffffff, { map: chevronTex(), side: THREE.DoubleSide }));
        board.position.y = 1.7;
        g.add(post, board);
        g.rotation.y = Math.atan2(r.ux, r.uz) + Math.PI;
        add(g, x, W.groundAt(x, z), z);
      }
    }
  }
}

// ---------- hidden packages: a glowing parcel, turning, with a faint beam (the ones the hero has found are not drawn) ----------
export function packages(C) {
  const { D, add } = C;
  const packs = [];
  if (D.packages) {
    const boxG = new THREE.BoxGeometry(0.7, 0.5, 0.7), boxMat = new THREE.MeshStandardMaterial({ color: 0x8d6e3f, emissive: 0x3a2a00, map: parcelTex(), roughness: 0.8 });
    const beamG = new THREE.CylinderGeometry(0.35, 0.35, 6, 10, 1, true), beamM = new THREE.MeshBasicMaterial({ color: 0x7dff6a, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    for (const p of D.packages) {
      const g = new THREE.Group(), b = new THREE.Mesh(boxG, boxMat), beam = new THREE.Mesh(beamG, beamM);
      b.position.y = 0.6;
      beam.position.y = 3;
      g.add(b, beam);
      g.visible = false;
      add(g, p.x, p.y, p.z);
      packs.push({ id: p.id, g, b });
    }
  }
  Object.assign(C, { packs });
}
