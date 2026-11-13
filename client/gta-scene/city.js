// Part of the GTA look of the map (client/gta-scene.js): the city: the hillside sign, billboards, traffic lights, the hospital and the police station, the neon.
// A step reads from the context C what the ones before it made and adds what is needed later.
import * as THREE from 'three';
import { ADS } from '../../shared/gta/decor.js';
import { adTex, basic, letterTex, neonTex, signTex, std } from './util.js';

// ---------- the hillside sign ----------
export function hillSign(C) {
  const { D, add, boxM } = C;
  const signPlates = [];
  for (const L of D.sign) {
    const g = new THREE.Group();
    const p = new THREE.Mesh(new THREE.PlaneGeometry(21, 26), basic(0xffffff, { map: letterTex(L.ch), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, fog: false }));
    p.position.y = 17;
    g.add(p);
    signPlates.push(p);
    // the posts: from the letter down to its own ground (the letters stand on one line, the slope under them does not: decor.js)
    const post = std(0x6b6b6b), down = Math.max(0, L.y - (L.gy != null ? L.gy : L.y)), ph = 17 + down;
    for (const o of [-6, 6]) {
      const s = boxM(0.6, ph, 0.6, post);
      s.position.set(o, 17 - ph / 2, -0.8);
      g.add(s);
    }
    g.rotation.y = L.yaw;
    add(g, L.x, L.y - 1, L.z);
  }
  Object.assign(C, { signPlates });
}

// ---------- billboards ----------
export function billboards(C) {
  const { D, anim, boxM, still } = C;
  const postM = std(0x55595f, 0.6, 0.4), frameM = std(0x2a2d33, 0.6, 0.3), boardMats = (anim.boards = []);
  // one material an ad, not a board: the boards of a square of the map showing the same ad are drawn together (client/still.js)
  const faceM = new Map();
  D.boards.forEach((B, i) => {
    const g = new THREE.Group();
    let fm = faceM.get(B.ad);
    if (!fm) {
      const tex = adTex(ADS[B.ad], i);
      faceM.set(B.ad, (fm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25 })));
      boardMats.push(fm);
    }
    const face = new THREE.Mesh(new THREE.PlaneGeometry(B.w, B.h), fm);
    face.position.set(0, B.up + B.h / 2, 0.16);
    const back = boxM(B.w + 0.4, B.h + 0.4, 0.3, frameM);
    back.position.set(0, B.up + B.h / 2, 0);
    g.add(face, back);
    if (!B.roof)
      for (const o of [-3, 3]) {
        const s = boxM(0.4, B.up, 0.4, postM);
        s.position.set(o, B.up / 2, -0.1);
        g.add(s);
      }
    else {
      for (const o of [-B.w / 2 + 1, B.w / 2 - 1]) {
        const s = boxM(0.3, B.up, 0.3, postM);
        s.position.set(o, B.up / 2, -0.1);
        g.add(s);
      }
    }
    g.rotation.y = B.yaw;
    face.castShadow = back.castShadow = true;
    g.position.set(B.x, B.y, B.z);
    still.add(g);
  });
}

// ---------- traffic lights (instanced) and zebra crossings ----------
export function trafficLights(C) {
  const { D, anim, scene } = C;
  {
    const n = D.lights.length, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.12, 4.8, 8), std(0x2f3237, 0.5, 0.5), n);
    const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 1.25, 0.42), std(0x202226, 0.6, 0.3), n * 2);
    const lamp = new THREE.SphereGeometry(0.15, 8, 6);
    const lampMats = { nsR: basic(0x330000), nsG: basic(0x003300), ewR: basic(0x330000), ewG: basic(0x003300) };
    const lamps = Object.fromEntries(Object.entries(lampMats).map(([k, mm]) => [k, new THREE.InstancedMesh(lamp, mm, n)]));
    D.lights.forEach((L, i) => {
      m4.compose(new THREE.Vector3(L.x, L.y + 2.4, L.z), q, one);
      poles.setMatrixAt(i, m4);
      // a head looking north-south (to the cars on the street along z) and one east-west
      m4.compose(new THREE.Vector3(L.x, L.y + 4.3, L.z + 0.3), q, one);
      heads.setMatrixAt(i * 2, m4);
      m4.compose(new THREE.Vector3(L.x - 0.3, L.y + 4.3, L.z), q, one);
      heads.setMatrixAt(i * 2 + 1, m4);
      m4.compose(new THREE.Vector3(L.x, L.y + 4.7, L.z + 0.52), q, one);
      lamps.nsR.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(L.x, L.y + 3.95, L.z + 0.52), q, one);
      lamps.nsG.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(L.x - 0.52, L.y + 4.7, L.z), q, one);
      lamps.ewR.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(L.x - 0.52, L.y + 3.95, L.z), q, one);
      lamps.ewG.setMatrixAt(i, m4);
    });
    scene.add(poles, heads, ...Object.values(lamps));
    anim.lights = lampMats;
    const zs = [];
    for (const Z of D.zebra) for (let k = -6; k <= 6; k++) zs.push(Z.along === 'x' ? [Z.x + k * 1.2, Z.z, 0] : [Z.x, Z.z + k * 1.2, Math.PI / 2]);
    const zebra = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.6, 2.8), basic(0xf0f0ea), zs.length);
    const qz = new THREE.Quaternion();
    zs.forEach(([x, z, r], i) => {
      qz.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, r));
      m4.compose(new THREE.Vector3(x, 0.045, z), qz, one);
      zebra.setMatrixAt(i, m4);
    });
    scene.add(zebra);
  }
}

// ---------- the hospital, the police station, the paint shop ----------
export function cityServices(C) {
  const { D, add } = C;
  const wallSign = (S, tex, w, h, y) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 }));
    p.rotation.y = S.yaw;
    add(p, S.x + Math.sin(S.yaw) * 0.12, y, S.z + Math.cos(S.yaw) * 0.12);
    return p;
  };
  if (D.hospital) {
    wallSign(D.hospital, signTex('БОЛЬНИЦА', '#ffffff', '#d32f2f', '✚'), 14, 3.5, D.hospital.h - 2.5);
  }
  if (D.police) wallSign(D.police, signTex('ПОЛИЦИЯ', '#0d2a6b', '#ffffff', '★'), 13, 3.2, D.police.h - 2.5);
  if (D.spray) {
    wallSign(D.spray, signTex('ПОКРАСКА «МИД-КОЛОР»', '#ff6f00', '#1a1000', '🎨'), 16, 3.2, Math.max(7, D.spray.h - 2.5));
    // the gate: a dark door the cars drive at
    const door = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.5), std(0x26292e, 0.4, 0.6));
    door.rotation.y = D.spray.yaw;
    add(door, D.spray.x + Math.sin(D.spray.yaw) * 0.1, 2.5, D.spray.z + Math.cos(D.spray.yaw) * 0.1);
  }
}

// ---------- neon signs downtown: dull by day, glowing at night (one of them flickers) ----------
export function neon(C) {
  const { D, add, anim } = C;
  anim.neon = [];
  for (const [i, N] of (D.neon || []).entries()) {
    const tex = neonTex(N.text, N.col, N.vert), w = (N.vert ? 2.4 : Math.max(5, N.text.length * 0.75)) * 1.4, h = (N.vert ? Math.max(5, N.text.length * 0.95) : 2.2) * 1.4;
    const g = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.25, h * 1.35), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false }));
    glow.position.z = 0.05;
    g.add(face, glow);
    g.rotation.y = N.yaw;
    add(g, N.x + Math.sin(N.yaw) * 0.35, N.y + h / 2, N.z + Math.cos(N.yaw) * 0.35);
    anim.neon.push({ face, glow, flick: i === 4 });
  }
}
