// The aircraft models: the helicopter (the police's, the army's, the airfield's) and the jet (the army's, the airfield's). Nose along +z.
import * as THREE from 'three';

const std = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

// a helicopter: a round body, a glass nose, a tail boom with a fin and a tail rotor, skids, the main rotor
export function makeHeli(bodyM, accentM, fly) {
  const g = new THREE.Group(), dark = std(0x23272b, 0.7);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 10), bodyM);
  body.scale.set(1, 0.9, 1.6);
  body.position.y = 1.6;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.35, 3.2), accentM);
  stripe.position.set(0, 1.5, 0.2);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 6), bodyM);
  tail.position.set(0, 1.9, -4.2);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.8), accentM);
  fin.position.set(0, 2.5, -7);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8, 0, Math.PI * 2, 0, 1.2), new THREE.MeshStandardMaterial({ color: 0x1b2a33, roughness: 0.1, metalness: 0.6 }));
  glass.position.set(0, 1.9, 1.3);
  glass.rotation.x = 0.9;
  g.add(body, stripe, tail, fin, glass);
  for (const o of [-0.9, 0.9]) {
    const sk = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 3.4), dark);
    sk.position.set(o, 0.15, 0);
    g.add(sk);
  }
  const rotor = new THREE.Group();
  for (let k = 0; k < 4; k++) {
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 6), dark);
    bl.position.z = 3;
    const a = new THREE.Group();
    a.rotation.y = (k * Math.PI) / 2;
    a.add(bl);
    rotor.add(a);
  }
  rotor.position.y = 3.15;
  const trot = new THREE.Group();
  for (let k = 0; k < 2; k++) {
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.6, 0.18), dark);
    bl.rotation.x = (k * Math.PI) / 2;
    trot.add(bl);
  }
  trot.position.set(0.2, 2.5, -7.1);
  g.add(rotor, trot);
  if (fly) g.traverse(o => o.material && ((o.material = o.material.clone()), (o.material.fog = false)));
  g.traverse(o => o.isMesh && (o.castShadow = true));
  return { g, rotor, tail: trot };
}

// the army's helicopter: the same with rocket pods and a gun under the nose; a blurred disc for a spinning rotor
// (body, accent: the paint — the army's olive by default; the airfield's own is white with an orange stripe)
export function makeGunship(body = 0x4b5320, accent = 0x3d4419) {
  const olive = std(body, 0.8), olive2 = std(accent, 0.8), dark = std(0x23272b, 0.6, 0.3);
  const H = makeHeli(olive, olive2, false);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.5), olive2);
    arm.position.set(s * 2, 1.25, 0.2);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.6, 8), dark);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(s * 2.5, 1.1, 0.3);
    H.g.add(arm, pod);
  }
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 6), dark);
  gun.rotation.x = Math.PI / 2;
  gun.position.set(0, 0.75, 2.6);
  H.g.add(gun);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshBasicMaterial({ color: 0x23272b, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 3.15;
  H.g.add(disc);
  H.disc = disc;
  return H;
}

// the jet: fuselage, nose, delta wings, a fin, the canopy, the gear (hidden in the air), the afterburner's flame
// (paint: the army's grey with a red star by default; the airfield's own is dark blue with a white fin, no star)
export function makeJet(paint = 0x7d8790, army = true) {
  const g = new THREE.Group(), body = std(paint, 0.4, 0.4), dark = std(0x23272b, 0.7);
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 11, 12), body);
  fus.rotation.x = Math.PI / 2;
  fus.position.y = 1.6;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3, 12), body);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.6, 7);
  const wingG = new THREE.BufferGeometry();
  wingG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 3, -5.5, 0, -3.5, 5.5, 0, -3.5], 3));
  wingG.computeVertexNormals();
  const wing = new THREE.Mesh(wingG, new THREE.MeshStandardMaterial({ color: army ? 0x6f7a83 : new THREE.Color(paint).multiplyScalar(0.85).getHex(), roughness: 0.5, side: THREE.DoubleSide }));
  wing.position.y = 1.4;
  const tailG = new THREE.BufferGeometry();
  tailG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -3.2, -2.4, 0, -5.4, 2.4, 0, -5.4], 3));
  tailG.computeVertexNormals();
  const tailW = new THREE.Mesh(tailG, wing.material);
  tailW.position.y = 1.6;
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.2, 2.2), army ? body : std(0xf2f2f2, 0.4, 0.2));
  fin.position.set(0, 2.8, -4.3);
  const can = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc89a2a, roughness: 0.1, metalness: 0.7 }));
  can.scale.set(1, 0.8, 2);
  can.position.set(0, 2.2, 3.6);
  const star = new THREE.Mesh(new THREE.CircleGeometry(0.45, 5), new THREE.MeshBasicMaterial({ color: 0xc62828, side: THREE.DoubleSide }));
  star.position.set(0, 3.2, -4.3);
  star.rotation.y = Math.PI / 2;
  g.add(fus, nose, wing, tailW, fin, can);
  if (army) g.add(star);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 6), dark);
    m.rotation.x = Math.PI / 2;
    m.position.set(s * 3.2, 1.2, -1.2);
    g.add(m);
  }
  const gear = new THREE.Group();
  for (const [x, z] of [[0, 4.2], [-1.3, -1.5], [1.3, -1.5]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), dark);
    leg.position.set(x, 0.75, z);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.25, 8), dark);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.3, z);
    gear.add(leg, w);
  }
  g.add(gear);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.6, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  flame.rotation.x = -Math.PI / 2;
  flame.position.set(0, 1.6, -7.1);
  g.add(flame);
  g.traverse(o => o.isMesh && o !== flame && (o.castShadow = true));
  return { g, gear, flame };
}
