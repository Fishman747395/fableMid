// Part of the GTA look of the map (client/gta-scene.js): the airfield and what flies over the map.
// A step reads from the context C what the ones before it made and adds what is needed later.
import * as THREE from 'three';
import { ADS } from '../../shared/gta/decor.js';
import { adTex, basic, canvasTex, makePlane, std } from './util.js';

// ---------- the airfield ----------
export function airfield(C) {
  const { D, W, add, boxM, scene } = C;
  if (D.airfield) {
    // a vertex every 4 m along and ~4 m across, as the ground's own mesh (fewer and a bump of the steppe would cover the strip)
    const A = D.airfield, N = Math.round(A.len / 4) + 1, S = 7, pos = [], uv = [], idx = [];
    for (let i = 0; i < N; i++)
      for (let s = 0; s < S; s++) {
        const x = A.x - A.len / 2 + (i / (N - 1)) * A.len, z = A.z + (s / (S - 1) - 0.5) * A.w;
        pos.push(x, W.groundAt(x, z) + 0.12, z);
        uv.push(s / (S - 1), (i / (N - 1)) * (A.len / 12));
        if (i < N - 1 && s < S - 1) {
          const a = i * S + s, b = a + 1, c = a + S, d = c + 1; // (b: across, c: along — so a, b, c faces up; the other way it was
          idx.push(a, b, c, b, d, c); //  seen only from below, and the strip never showed)
        }
      }
    const tex = canvasTex(64, 128, (x, w, h) => {
      x.fillStyle = '#34373c';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#eeeeee';
      x.fillRect(30, 0, 4, 64);
      x.fillRect(2, 0, 2, h);
      x.fillRect(60, 0, 2, h);
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    rg.setIndex(idx);
    rg.computeVertexNormals();
    const rw = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    rw.receiveShadow = true;
    scene.add(rw);
    const H = A.hangar, hy = W.groundAt(H.x, H.z), hm = std(0x9ea7ad, 0.5, 0.5);
    // (walls and a round roof along the hangar: solid by the same shape, shared/gta/decor.js)
    const walls = boxM(H.w, H.wall, H.d, hm);
    add(walls, H.x, hy + H.wall / 2, H.z);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(H.d / 2, H.d / 2, H.w, 20, 1, false, 0, Math.PI), hm);
    roof.rotation.z = Math.PI / 2; // (the cylinder's axis along the hangar, its upper half)
    add(roof, H.x, hy + H.wall, H.z);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(H.w * 0.7, H.h * 0.5), std(0x3a3f45, 0.6, 0.4));
    add(door, H.x, hy + H.h * 0.25, H.z - H.d / 2 - 0.05).rotation.y = Math.PI;
    walls.castShadow = roof.castShadow = true;
    const T = A.tower, ty = W.groundAt(T.x, T.z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2, T.h, 10), std(0xe0e0e0)), T.x, ty + T.h / 2, T.z);
    add(boxM(6, 3, 6, new THREE.MeshStandardMaterial({ color: 0x2b4a66, roughness: 0.1, metalness: 0.5 })), T.x, ty + T.h + 1.5, T.z);
    add(boxM(6.6, 0.4, 6.6, std(0xd32f2f)), T.x, ty + T.h + 3.2, T.z);
    for (const p of A.planes) {
      const pl = makePlane(p.yaw === 0 ? 0xf5f5f5 : 0xffb300);
      pl.rotation.y = p.yaw;
      add(pl, p.x, W.groundAt(p.x, p.z) + 1.3, p.z);
    }
    // a windsock
    const sock = new THREE.Mesh(new THREE.ConeGeometry(0.6, 3, 8, 1, true), std(0xff6d00, 0.8));
    sock.rotation.z = Math.PI / 2;
    add(sock, A.x + 130, W.groundAt(A.x + 130, A.z + 20) + 6, A.z + 20);
    add(boxM(0.15, 6, 0.15, std(0xffffff)), A.x + 131.5, W.groundAt(A.x + 130, A.z + 20) + 3, A.z + 20);
  }
}

// ---------- what flies: a plane round the map, a blimp over the city ----------
export function flyers(C) {
  const { anim, boxM, scene } = C;
  {
    const pl = makePlane(0xffffff, true);
    pl.scale.setScalar(1.6);
    scene.add(pl);
    anim.plane = pl;
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), std(0xdfe3e8, 0.5, 0.1));
    body.scale.set(9, 3.2, 3.2);
    b.add(body);
    for (const s of [-1, 1]) {
      const ad = new THREE.Mesh(new THREE.PlaneGeometry(10, 3), basic(0xffffff, { map: adTex(ADS[3], 1), fog: false, side: THREE.DoubleSide }));
      ad.position.set(0, 0, s * 3.21);
      ad.rotation.y = s > 0 ? 0 : Math.PI;
      b.add(ad);
    }
    const gond = boxM(2.4, 0.9, 1.1, std(0x37474f));
    gond.position.y = -3.4;
    b.add(gond);
    for (const fin of [[-8.5, 1.8, 0, 0], [-8.5, -1.8, 0, 0], [-8.5, 0, 1.8, 1], [-8.5, 0, -1.8, 1]]) {
      const f = boxM(2.2, fin[3] ? 0.2 : 2, fin[3] ? 2 : 0.2, std(0xd32f2f));
      f.position.set(fin[0], fin[1], fin[2]);
      b.add(f);
    }
    b.traverse(o => o.material && (o.material.fog = false));
    scene.add(b);
    anim.blimp = b;
  }
}
