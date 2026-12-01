// A deep dungeon's door on the big island (shared/map-ways.js deepWays: a ring of W.portals with `door` 'deep', its
// mouth looking out along its yaw): a gate of hewn stone in a mound of rock, as the mine's door is a timber frame in
// one (client/mine-door.js), each in its dungeon's stone with its dungeon's light in its mouth (deep-look.js `door`):
// the dark of the stair down behind the gate, the glow deep in it, two braziers by it, the name and the levels over it.
// The mound's walls are the Sim's (map-ways.js); this draws them. Built once, with the game; drawn only near.
import * as THREE from 'three';
import { DEEP_MAP } from '../shared/config/deep.js';
import { makeNoise } from '../shared/noise.js';
import { glowTex, nameSprite, stoneTex } from './dungeon-scene.js';
import { lookOf } from './deep-look.js';

// the look (m): the gate's posts and lintel, its height; the stair down; how far the door is drawn
const GATE = { post: 0.7, high: 4.6, lintel: 0.8, steps: 6, far: 900 };

/**
 * The door as a thing of the scene, and its glow's work. @param {THREE.Scene} scene
 * @param {{x:number, y:number, z:number, yaw:number, name:string, lv?:number[], dun:string}} p  the ring of the door
 */
export function deepDoor(scene, p) {
  const g = new THREE.Group(), D = DEEP_MAP.door, L = lookOf(p.dun).door, half = D.wide / 2, mouth = D.mouth / 2;
  const stone = new THREE.MeshLambertMaterial({ color: L.stone, map: stoneTex(false), flatShading: true });
  const box = (w, h, d, x, y, z, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stone);
    m.position.set(x, y, z);
    m.rotation.z = rz;
    m.castShadow = true;
    g.add(m);
    return m;
  };
  // the mound: a rough half-dome over the walls the Sim has (x: across, z: out of the mouth, here +z), its rock lumpy,
  // the mouth cut into it (as the mine's door: client/mine-door.js)
  const lump = makeNoise(11), mound = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), pos = mound.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), k = 1 + 0.16 * lump(x * 2.3 + 5, z * 2.3 + y * 1.7);
    const X = x * half * 1.08 * k, Y = y * (GATE.high + 2) * k, Z = z * (D.deep / 2 + 0.6) * k - D.deep / 2 + 0.4;
    pos.setXYZ(i, X, Y, Math.abs(X) < mouth + 0.15 && Y < GATE.high + 0.1 && Z > -D.back ? -D.back - 0.15 : Z);
  }
  mound.computeVertexNormals();
  const rock = new THREE.Mesh(mound, new THREE.MeshLambertMaterial({ color: 0x6e665e, map: stoneTex(false), flatShading: true }));
  rock.receiveShadow = rock.castShadow = true;
  g.add(rock);
  // the dark of the stair down behind the gate (a box open to the front), the stair's steps going down into it
  const dark = new THREE.MeshBasicMaterial({ color: 0x050404, side: THREE.BackSide });
  const hole = new THREE.Mesh(new THREE.BoxGeometry(D.mouth, GATE.high, D.back + 0.6), dark);
  hole.position.set(0, GATE.high / 2, -D.back / 2 + 0.3);
  g.add(hole);
  for (let k = 0; k < GATE.steps; k++) box(D.mouth - 0.3, 0.2, D.back / GATE.steps, 0, 0.1 - k * 0.22, -0.2 - (k + 0.5) * (D.back / GATE.steps));
  // its dungeon's light deep in it (a soft spot of its colour at the stair's end, and a faint one on the ground before it)
  const glow = (size, x, y, z, opacity) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: L.mouth, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    g.add(s);
    return s;
  };
  const deep = glow(3.4, 0, 1.4, -D.back + 0.3, 0.75);
  glow(2.2, 0, 0.3, 1.2, 0.3);
  // the gate: two posts, a lintel over them, its keystone
  for (const s of [-1, 1]) box(GATE.post, GATE.high, GATE.post, s * (mouth + GATE.post / 2), GATE.high / 2, 0.35);
  box(D.mouth + GATE.post * 2.6, GATE.lintel, GATE.post * 1.1, 0, GATE.high + GATE.lintel / 2, 0.35);
  box(0.8, 1.0, GATE.post * 1.2, 0, GATE.high + GATE.lintel / 2 + 0.2, 0.45, Math.PI / 4);
  // two braziers before it, their fire of its colour (a light drawn, not a light: client/night-lights.js)
  const iron = new THREE.MeshLambertMaterial({ color: 0x3a3634 }), fires = [];
  for (const s of [-1, 1]) {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.25, 0.4, 8), iron), leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.1, 6), iron);
    bowl.position.set(s * (mouth + 1.8), 1.25, 1.6);
    leg.position.set(s * (mouth + 1.8), 0.55, 1.6);
    g.add(bowl, leg);
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.8, 7), new THREE.MeshBasicMaterial({ color: L.mouth }));
    fire.position.set(s * (mouth + 1.8), 1.8, 1.6);
    g.add(fire);
    fires.push(glow(1.8, s * (mouth + 1.8), 1.9, 1.6, 0.8));
  }
  // its name and levels over it
  const label = nameSprite(p.name, p.lv || null);
  label.position.set(0, GATE.high + 3, 0.8);
  g.add(label);
  g.position.set(p.x, p.y, p.z);
  g.rotation.y = p.yaw;
  g.name = 'deep-door';
  scene.add(g);
  return {
    group: g,
    /** @param {number} t  s @param {{x:number, z:number}} cam */
    update(t, cam) {
      const near = Math.abs(cam.x - p.x) < GATE.far && Math.abs(cam.z - p.z) < GATE.far;
      g.visible = near;
      if (!near) return;
      fires.forEach((f, k) => f.scale.setScalar(1.8 + Math.sin(t * (8.3 + k)) * 0.12 + Math.sin(t * 19 + k) * 0.06));
      deep.material.opacity = 0.7 + Math.sin(t * 1.7) * 0.08;
    },
  };
}
