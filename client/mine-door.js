// The big island's door to the mine (shared/map-ways.js mineWay: a ring of W.portals with `door`, its mouth looking
// out along its yaw): a timber frame in a mound of rock, the dark of the adit behind it with a lamp's glow deep in it,
// the rails coming out of it, a cart left by it, a lantern on the frame and the name over it with its levels. The
// mound's walls are the Sim's (map-ways.js); this draws them. Built once, with the game; drawn only near.
import * as THREE from 'three';
import { MINE } from '../shared/config/mine.js';
import { makeNoise } from '../shared/noise.js';
import { glowTex, nameSprite, stoneTex } from './dungeon-scene.js';

// the look (m): the frame's posts, its beam's height; the mound's size; the rails out of the mouth; how far the door is drawn
const DOOR = { post: 0.34, high: 4.1, rock: 0x7a6d60, wood: 0x6a4a2c, iron: 0x3a3632, lamp: 0xffb35c, rails: 9, far: 900 };

/**
 * The door as a thing of the scene, and its frame's work. @param {THREE.Scene} scene
 * @param {{x:number, y:number, z:number, yaw:number, name:string, lv?:number[]}} p  the ring of the door (map-ways.js)
 */
export function mineDoor(scene, p) {
  const g = new THREE.Group(), D = MINE.door, half = D.wide / 2, mouth = D.mouth / 2;
  const wood = new THREE.MeshLambertMaterial({ color: DOOR.wood }), iron = new THREE.MeshLambertMaterial({ color: DOOR.iron });
  const box = (w, h, d, x, y, z, mat, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  // the mound: a rough half-dome over the walls the Sim has (x: across, z: out of the mouth, here +z), its rock lumpy
  const lump = makeNoise(7), mound = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), pos = mound.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), k = 1 + 0.16 * lump(x * 2.3 + 5, z * 2.3 + y * 1.7);
    const X = x * half * 1.08 * k, Y = y * (DOOR.high + 1.6) * k, Z = z * (D.deep / 2 + 0.6) * k - D.deep / 2 + 0.4;
    // (the mouth is cut into it: what of the dome stands before the adit is pressed back to the adit's end)
    pos.setXYZ(i, X, Y, Math.abs(X) < mouth + 0.15 && Y < DOOR.high + 0.1 && Z > -D.back ? -D.back - 0.15 : Z);
  }
  mound.computeVertexNormals();
  const rock = new THREE.Mesh(mound, new THREE.MeshLambertMaterial({ color: DOOR.rock, map: stoneTex(false), flatShading: true }));
  rock.receiveShadow = rock.castShadow = true;
  g.add(rock);
  // the adit's mouth cut into it: its dark (a box open to the front: its back, sides and roof seen from outside it)
  const dark = new THREE.MeshBasicMaterial({ color: 0x050403, side: THREE.BackSide });
  const hole = new THREE.Mesh(new THREE.BoxGeometry(D.mouth, DOOR.high, D.back + 0.6), dark);
  hole.position.set(0, DOOR.high / 2, -D.back / 2 + 0.3);
  g.add(hole);
  // a lamp's glow deep in the adit (a soft warm spot at its back)
  const deep = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff9a40, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  deep.position.set(0.4, 1.8, -D.back + 0.2);
  deep.scale.setScalar(2.4);
  g.add(deep);
  // the frame: two posts, the beam over them, a brace under each end of it
  for (const s of [-1, 1]) {
    box(DOOR.post, DOOR.high, DOOR.post, s * (mouth + DOOR.post / 2), DOOR.high / 2, 0.35, wood);
    box(DOOR.post * 0.8, 1.1, DOOR.post * 0.8, s * (mouth - 0.32), DOOR.high - 0.5, 0.35, wood, 0, s * 0.78);
  }
  box(D.mouth + DOOR.post * 3, DOOR.post * 1.2, DOOR.post * 1.2, 0, DOOR.high + 0.15, 0.35, wood);
  // the rails out of the mouth onto the ground: sleepers and two rails
  for (let k = 0; k < DOOR.rails / 0.9; k++) box(1.6, 0.12, 0.24, 0, 0.06, -D.back + 0.5 + k * 0.9, wood);
  for (const s of [-1, 1]) box(0.09, 0.12, DOOR.rails + D.back - 0.6, s * 0.55, 0.15, (DOOR.rails - D.back) / 2 + 0.2, iron);
  // a cart left by the door, tipped a little
  const cart = new THREE.Group(), bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.7, 0.9, 4, 1), iron);
  bucket.rotation.y = Math.PI / 4;
  bucket.scale.set(1, 1, 1.4);
  bucket.position.y = 0.85;
  cart.add(bucket);
  for (const [x, z] of [[-0.62, -0.7], [0.62, -0.7], [-0.62, 0.7], [0.62, 0.7]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 10), iron);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 0.28, z);
    cart.add(wheel);
  }
  cart.position.set(mouth + 2.6, 0, 3.2);
  cart.rotation.set(0, 0.5, 0.06);
  cart.traverse(o => (o.castShadow = true));
  g.add(cart);
  // the lantern on the frame, its glow (a light drawn, not a light: client/night-lights.js)
  box(0.22, 0.32, 0.22, -mouth + 0.2, DOOR.high - 0.75, 0.6, new THREE.MeshBasicMaterial({ color: DOOR.lamp }));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: DOOR.lamp, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.set(-mouth + 0.2, DOOR.high - 0.75, 0.65);
  halo.scale.setScalar(1.6);
  g.add(halo);
  // its name and levels over it
  const label = nameSprite(p.name, p.lv || null);
  label.position.set(0, DOOR.high + 2.4, 0.8);
  g.add(label);
  g.position.set(p.x, p.y, p.z);
  g.rotation.y = p.yaw;
  g.name = 'mine-door';
  scene.add(g);
  return {
    group: g,
    /** @param {number} t  s @param {{x:number, z:number}} cam */
    update(t, cam) {
      const near = Math.abs(cam.x - p.x) < DOOR.far && Math.abs(cam.z - p.z) < DOOR.far;
      g.visible = near;
      if (!near) return;
      halo.scale.setScalar(1.6 + Math.sin(t * 8.3) * 0.08 + Math.sin(t * 19) * 0.05);
      deep.material.opacity = 0.5 + Math.sin(t * 2.1) * 0.06;
    },
  };
}
