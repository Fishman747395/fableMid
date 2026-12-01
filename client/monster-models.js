// The creatures' looks, put together from plain shapes (boxes, balls, cones, cylinders) until real models are made:
// one function a kind (config/bestiary.js SPECIES), each a look of this game's own.
// Every part of every creature is one of four unit shapes, scaled: four shapes go up to the video card for all of
// them, and a creature is a copy of its kind's model (the copies share the shapes and the paints).
// A model stands with its feet at 0 and looks along +z. What the view moves is found by name: leg0.., arm0..,
// wing0.. (they swing from the top), spin (it turns).
import * as THREE from 'three';

const SHAPES = {
  box: new THREE.BoxGeometry(1, 1, 1),
  ball: new THREE.SphereGeometry(0.5, 10, 8),
  cone: new THREE.ConeGeometry(0.5, 1, 8),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
};
const paints = new Map();
// a paint by its colour; glow: it shines by itself (eyes, fire, a spirit); see: how see-through, 0..1
function paint(color, glow = false, see = 1) {
  const key = `${color}:${glow}:${see}`;
  if (!paints.has(key)) {
    const o = { color, transparent: see < 1, opacity: see, depthWrite: see === 1 };
    paints.set(key, glow ? new THREE.MeshBasicMaterial(o) : new THREE.MeshStandardMaterial({ ...o, roughness: 0.9, flatShading: true }));
  }
  return paints.get(key);
}

/** A part: a unit shape of a colour, its size s [x, y, z], its middle at p, turned by r. */
function P(g, shape, color, s, p, r = [0, 0, 0], glow = false, see = 1) {
  const m = new THREE.Mesh(SHAPES[shape], paint(color, glow, see));
  m.scale.set(s[0], s[1], s[2]);
  m.position.set(p[0], p[1], p[2]);
  m.rotation.set(r[0], r[1], r[2]);
  m.castShadow = !glow && see === 1;
  g.add(m);
  return m;
}
/** A limb that swings from its top at p: `len` long down from there, w thick. */
function limb(g, name, color, len, w, p, shape = 'cyl') {
  const top = new THREE.Group();
  top.name = name;
  top.position.set(p[0], p[1], p[2]);
  P(top, shape, color, [w, len, w], [0, -len / 2, 0]);
  g.add(top);
  return top;
}
const eyes = (g, color, dx, y, z, d = 0.07) => [-1, 1].forEach(s => P(g, 'ball', color, [d, d, d], [dx * s, y, z], [0, 0, 0], true));
// a body on four legs: its trunk len long, w wide, h high, its back at `top`
function quad(g, color, { len, w, h, top, legW = 0.14, legs = color }) {
  P(g, 'box', color, [w, h, len], [0, top - h / 2, 0]);
  const up = top - h * 0.6;
  [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sz], i) => limb(g, 'leg' + i, legs, up, legW, [sx * (w / 2 - legW / 2), up, sz * (len / 2 - legW)]));
}
// a body on two legs: legs `leg` long, a trunk [w, h, d] on them, arms `arm` long, a head `head` across
function biped(g, skin, { leg, legW = 0.2, trunk, arm, armW = 0.16, head, cloth = skin }) {
  const [w, h, d] = trunk, sh = leg + h;
  [1, -1].forEach((s, i) => limb(g, 'leg' + i, cloth, leg, legW, [s * w * 0.25, leg, 0]));
  P(g, 'box', cloth, [w, h, d], [0, leg + h / 2, 0]);
  [1, -1].forEach((s, i) => limb(g, 'arm' + i, skin, arm, armW, [s * (w / 2 + armW / 2), sh - 0.05, 0]));
  P(g, 'ball', skin, [head, head, head], [0, sh + head * 0.45, 0]);
  return sh; // the height of its shoulders
}
// a horse: the nightmare, the unicorn, the centaur's body
function horse(g, coat, mane, glowMane = false) {
  quad(g, coat, { len: 1.5, w: 0.5, h: 0.55, top: 1.35, legW: 0.13 });
  P(g, 'box', coat, [0.3, 0.75, 0.34], [0, 1.6, 0.72], [0.6, 0, 0]); // the neck
  P(g, 'box', coat, [0.26, 0.3, 0.6], [0, 1.98, 1.02], [0.25, 0, 0]); // the head
  [-1, 1].forEach(s => P(g, 'cone', coat, [0.08, 0.16, 0.08], [0.09 * s, 2.2, 0.84]));
  for (let i = 0; i < 4; i++) P(g, 'cone', mane, [0.16, 0.34, 0.2], [0, 2.02 - i * 0.2, 0.62 - i * 0.14], [-0.5, 0, 0], glowMane);
  P(g, 'cone', mane, [0.22, 0.8, 0.22], [0, 1.05, -0.95], [2.5, 0, 0], glowMane); // the tail
}
// a spirit: a shining ball in a haze, sparks circling it, a wisp trailing under it
function wisp(g, core, haze) {
  P(g, 'ball', 0xffffff, [0.3, 0.3, 0.3], [0, 0.5, 0], [0, 0, 0], true);
  P(g, 'ball', core, [0.52, 0.52, 0.52], [0, 0.5, 0], [0, 0, 0], true, 0.75);
  P(g, 'ball', haze, [0.95, 0.95, 0.95], [0, 0.5, 0], [0, 0, 0], true, 0.22);
  P(g, 'cone', core, [0.3, 0.5, 0.3], [0, 0.02, 0], [Math.PI, 0, 0], true, 0.5);
  const spin = new THREE.Group();
  spin.name = 'spin';
  spin.position.y = 0.5;
  for (let i = 0; i < 3; i++) P(spin, 'ball', haze, [0.1, 0.1, 0.1], [Math.cos(i * 2.1) * 0.55, Math.sin(i * 1.3) * 0.2, Math.sin(i * 2.1) * 0.55], [0, 0, 0], true);
  g.add(spin);
}

const BUILD = {
  wolf(g) {
    quad(g, 0x7d8088, { len: 1.1, w: 0.4, h: 0.4, top: 0.82, legW: 0.11 });
    P(g, 'box', 0x8b8e96, [0.36, 0.34, 0.4], [0, 0.86, 0.68]);
    P(g, 'box', 0x5d6068, [0.18, 0.16, 0.3], [0, 0.8, 0.96]);
    [-1, 1].forEach(s => P(g, 'cone', 0x5d6068, [0.12, 0.2, 0.12], [0.11 * s, 1.1, 0.6]));
    P(g, 'cone', 0x6d7078, [0.16, 0.6, 0.16], [0, 0.72, -0.78], [-1.9, 0, 0]);
    eyes(g, 0xffd23a, 0.1, 0.92, 0.89);
  },
  orc(g) {
    const sh = biped(g, 0x5c8a3a, { leg: 0.75, legW: 0.26, trunk: [0.85, 0.75, 0.5], arm: 0.85, armW: 0.24, head: 0.46, cloth: 0x5a4632 });
    [-1, 1].forEach(s => P(g, 'cone', 0xf2ead8, [0.08, 0.2, 0.08], [0.11 * s, sh + 0.14, 0.2])); // the tusks
    P(g, 'ball', 0x6b5a48, [0.42, 0.3, 0.42], [0.55, sh + 0.02, 0]); // a shoulder plate
    const club = g.getObjectByName('arm0');
    P(club, 'cyl', 0x6e4a2a, [0.14, 1.0, 0.14], [0, -0.85, 0.35], [1.2, 0, 0]);
    P(club, 'ball', 0x55504a, [0.34, 0.34, 0.34], [0, -0.68, 0.82]);
    eyes(g, 0xff4a2a, 0.1, sh + 0.26, 0.2);
  },
  yeti(g) {
    const sh = biped(g, 0xe9eef2, { leg: 0.7, legW: 0.34, trunk: [1.15, 1.05, 0.8], arm: 1.25, armW: 0.3, head: 0.6 });
    P(g, 'box', 0x7fa6c9, [0.36, 0.3, 0.1], [0, sh + 0.28, 0.27]); // the face
    [-1, 1].forEach(s => P(g, 'cone', 0x9aa7b5, [0.1, 0.26, 0.1], [0.22 * s, sh + 0.62, 0], [0, 0, -0.4 * s]));
    P(g, 'ball', 0xdfe6ec, [1.25, 0.6, 0.9], [0, sh - 0.1, -0.05]); // the shoulders' fur
    eyes(g, 0x1a2a3a, 0.09, sh + 0.33, 0.33, 0.06);
  },
  skeleton(g) {
    const bone = 0xe8e2cf, sh = biped(g, bone, { leg: 0.85, legW: 0.09, trunk: [0.12, 0.62, 0.1], arm: 0.7, armW: 0.07, head: 0.3 });
    for (let i = 0; i < 3; i++) P(g, 'box', bone, [0.5 - i * 0.07, 0.06, 0.26], [0, sh - 0.12 - i * 0.16, 0.02]); // the ribs
    P(g, 'box', bone, [0.5, 0.07, 0.12], [0, sh - 0.02, 0]);
    P(g, 'box', bone, [0.34, 0.1, 0.16], [0, 0.88, 0]); // the hips
    P(g, 'box', bone, [0.18, 0.08, 0.14], [0, sh + 0.0, 0.07]); // the jaw
    P(g.getObjectByName('arm0'), 'box', 0x8a8f96, [0.06, 0.95, 0.03], [0, -0.75, 0.45], [1.3, 0, 0]); // a rusty sword
    eyes(g, 0x6ef0ff, 0.07, sh + 0.16, 0.13, 0.05);
  },
  pirate(g) {
    BUILD.skeleton(g);
    const sh = 0.85 + 0.62; // its shoulders, as the skeleton's (its leg and trunk)
    P(g, 'ball', 0xb8382e, [0.33, 0.16, 0.33], [0, sh + 0.24, -0.01]); // the bandana
    P(g, 'cone', 0xb8382e, [0.07, 0.24, 0.05], [0.06, sh + 0.16, -0.18], [-2.4, 0, 0]); // its knot's ends
    P(g, 'box', 0x3b2f26, [0.54, 0.3, 0.3], [0, sh - 0.12, 0.01]); // the vest over its ribs
    P(g, 'box', 0x5a3a22, [0.4, 0.08, 0.2], [0, 0.95, 0]); // the belt
    P(g.getObjectByName('arm1'), 'box', 0x2e2a28, [0.06, 0.09, 0.34], [0, -0.72, 0.14]); // the pistol
  },
  // the ice band's sorts (config/bestiary.js SUBS): a wolf and a yeti of the snow
  ice(g) {
    quad(g, 0xcfe2f2, { len: 1.15, w: 0.42, h: 0.42, top: 0.86, legW: 0.11 });
    P(g, 'box', 0xdcebf7, [0.38, 0.36, 0.42], [0, 0.9, 0.7]);
    P(g, 'box', 0x9db8d2, [0.18, 0.16, 0.32], [0, 0.84, 1.0]);
    [-1, 1].forEach(s => P(g, 'cone', 0x9db8d2, [0.12, 0.22, 0.12], [0.11 * s, 1.16, 0.62]));
    P(g, 'cone', 0xbdd4e8, [0.18, 0.66, 0.18], [0, 0.76, -0.82], [-1.9, 0, 0]);
    for (let i = 0; i < 4; i++) P(g, 'cone', 0xe9f6ff, [0.07, 0.3 - i * 0.04, 0.07], [0, 1.12, 0.36 - i * 0.26], [-0.5, 0, 0]); // a mane of ice along its back
    eyes(g, 0x6ee6ff, 0.1, 0.96, 0.93);
  },
  snow(g) {
    const sh = biped(g, 0xf4f8fb, { leg: 0.74, legW: 0.36, trunk: [1.25, 1.1, 0.86], arm: 1.32, armW: 0.32, head: 0.62 });
    P(g, 'box', 0x5f89b4, [0.38, 0.3, 0.1], [0, sh + 0.28, 0.28]); // the face
    [-1, 1].forEach(s => P(g, 'cone', 0xcfe9ff, [0.11, 0.36, 0.11], [0.24 * s, sh + 0.68, 0], [0, 0, -0.5 * s])); // horns of ice
    P(g, 'ball', 0xffffff, [1.36, 0.66, 0.96], [0, sh - 0.1, -0.05]); // the shoulders' fur
    for (const s of [-1, 1]) P(g, 'cone', 0xdff2ff, [0.09, 0.3, 0.09], [0.5 * s, sh + 0.18, -0.08], [0, 0, -0.3 * s]); // icicles on its shoulders
    eyes(g, 0x7af0ff, 0.09, sh + 0.33, 0.34, 0.06);
  },
  wispBlue: g => wisp(g, 0x4aa3ff, 0xa9d8ff),
  wispRed: g => wisp(g, 0xff4a3a, 0xffb08a),
  kraken(g) {
    P(g, 'ball', 0x7a3f9e, [1.2, 1.15, 1.3], [0, 0.72, -0.1]); // the mantle
    P(g, 'ball', 0x8d52b3, [0.8, 0.5, 0.7], [0, 0.35, 0.45]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4, arm = limb(g, 'arm' + i, 0x8d52b3, 1.1, 0.16, [Math.sin(a) * 0.45, 0.3, Math.cos(a) * 0.45], 'cone');
      arm.rotation.set(Math.cos(a) * 1.25, 0, -Math.sin(a) * 1.25);
      arm.userData.rest = [arm.rotation.x, arm.rotation.z];
    }
    eyes(g, 0xffe04a, 0.32, 0.62, 0.52, 0.16);
    eyes(g, 0x1a1020, 0.32, 0.62, 0.6, 0.07);
  },
  salamander(g) {
    quad(g, 0xe2622a, { len: 1.5, w: 0.5, h: 0.3, top: 0.5, legW: 0.12 });
    g.children.filter(o => o.name.startsWith('leg')).forEach(l => (l.position.x *= 1.7));
    P(g, 'box', 0xf07a34, [0.42, 0.26, 0.55], [0, 0.42, 0.98]);
    P(g, 'cone', 0xc94f1e, [0.3, 1.3, 0.24], [0, 0.34, -1.35], [-Math.PI / 2, 0, 0]);
    for (let i = 0; i < 6; i++) P(g, 'cone', 0xffc93a, [0.14, 0.34 - Math.abs(i - 2) * 0.04, 0.14], [0, 0.66, 0.7 - i * 0.32], [0, 0, 0], true);
    eyes(g, 0xfff07a, 0.16, 0.52, 1.2);
  },
  predator(g) {
    quad(g, 0x1f5a5e, { len: 1.4, w: 0.46, h: 0.46, top: 1.02, legW: 0.14 });
    P(g, 'box', 0x24686c, [0.42, 0.4, 0.5], [0, 1.08, 0.85]);
    [-1, 1].forEach(s => P(g, 'cone', 0xf4f0e0, [0.07, 0.36, 0.07], [0.12 * s, 0.82, 1.04], [Math.PI, 0, 0])); // the long fangs
    [-1, 1].forEach(s => P(g, 'cone', 0x163f42, [0.13, 0.2, 0.1], [0.15 * s, 1.36, 0.74]));
    for (let i = 0; i < 5; i++) P(g, 'cone', 0x8ff0d0, [0.1, 0.3, 0.1], [0, 1.14, 0.5 - i * 0.28], [-0.4, 0, 0], true); // the spines of its back
    P(g, 'cone', 0x1f5a5e, [0.14, 1.1, 0.14], [0, 1.0, -1.15], [-1.75, 0, 0]);
    eyes(g, 0xb6ff3a, 0.12, 1.16, 1.1);
  },
  nightmare(g) {
    horse(g, 0x17141c, 0x8a4dff, true);
    [0, 1, 2, 3].forEach(i => P(g.getObjectByName('leg' + i), 'cone', 0xb07cff, [0.24, 0.3, 0.24], [0, -1.0, 0], [0, 0, 0], true, 0.8)); // its hooves burn
    eyes(g, 0xff3a3a, 0.14, 2.02, 1.12, 0.08);
  },
  unicorn(g) {
    horse(g, 0xf4f1ea, 0xf2a6d0);
    P(g, 'cone', 0xffd76a, [0.09, 0.55, 0.09], [0, 2.36, 1.12], [0.5, 0, 0], true); // the horn
    eyes(g, 0x3a2a5a, 0.14, 2.02, 1.12, 0.06);
  },
  centaur(g) {
    quad(g, 0x8a5a34, { len: 1.5, w: 0.52, h: 0.55, top: 1.35, legW: 0.13 });
    P(g, 'cone', 0x3a2a1c, [0.22, 0.8, 0.22], [0, 1.05, -0.95], [2.5, 0, 0]);
    P(g, 'box', 0xc99a72, [0.5, 0.7, 0.32], [0, 1.68, 0.62]); // the man's trunk
    P(g, 'ball', 0xc99a72, [0.32, 0.32, 0.32], [0, 2.2, 0.62]);
    P(g, 'ball', 0x3a2a1c, [0.34, 0.2, 0.34], [0, 2.32, 0.58]);
    [1, -1].forEach((s, i) => limb(g, 'arm' + i, 0xc99a72, 0.62, 0.12, [0.32 * s, 1.98, 0.62]));
    const bow = g.getObjectByName('arm1');
    bow.rotation.x = -1.2;
    P(bow, 'box', 0x5a3a1e, [0.05, 1.2, 0.06], [0, -0.6, 0], [Math.PI / 2, 0, 0]);
    eyes(g, 0x2a1a0e, 0.07, 2.22, 0.77, 0.05);
  },
  naga(g) {
    for (let i = 0; i < 9; i++) {
      const a = i * 0.75, r = 0.75 - i * 0.05, d = 0.55 - i * 0.045;
      P(g, 'ball', i % 2 ? 0x2f8f5a : 0x3aa56a, [d, d, d], [Math.sin(a) * r, 0.22 + (i > 6 ? (i - 6) * 0.28 : 0), Math.cos(a) * r - 0.4]); // the coils
    }
    P(g, 'box', 0x3aa56a, [0.5, 0.95, 0.34], [0, 1.25, 0.1], [0.15, 0, 0]);
    P(g, 'ball', 0x3aa56a, [0.34, 0.36, 0.34], [0, 1.98, 0.2]);
    P(g, 'ball', 0x2a7a4a, [0.85, 0.75, 0.16], [0, 1.9, 0.02]); // the hood
    [1, -1].forEach((s, i) => {
      const arm = limb(g, 'arm' + i, 0x3aa56a, 0.7, 0.12, [0.33 * s, 1.68, 0.14]);
      P(arm, 'box', 0xd8dde4, [0.05, 0.8, 0.12], [0, -0.75, 0.35], [1.2, 0, 0]); // a curved blade in each hand
    });
    eyes(g, 0xffe04a, 0.09, 2.02, 0.36);
  },
  cerberus(g) {
    quad(g, 0x2a2226, { len: 1.9, w: 0.95, h: 0.85, top: 1.6, legW: 0.24 });
    [-0.5, 0, 0.5].forEach(x => {
      P(g, 'box', 0x2a2226, [0.3, 0.5, 0.4], [x * 0.9, 1.75, 0.95], [0.5, x * 0.5, 0]);
      P(g, 'box', 0x3a2f34, [0.42, 0.42, 0.55], [x, 1.98, 1.28]);
      P(g, 'box', 0x1c1618, [0.24, 0.18, 0.3], [x, 1.88, 1.66]);
      [-1, 1].forEach(s => P(g, 'cone', 0x1c1618, [0.12, 0.22, 0.12], [x + 0.13 * s, 2.3, 1.14]));
      [-1, 1].forEach(s => P(g, 'ball', 0xff5a1e, [0.09, 0.09, 0.09], [x + 0.11 * s, 2.06, 1.56], [0, 0, 0], true));
    });
    for (let i = 0; i < 7; i++) P(g, 'cone', 0xb8bcc4, [0.12, 0.26, 0.12], [-0.6 + i * 0.2, 1.72, 0.84], [1.2, 0, 0]); // the spiked collar
    P(g, 'cone', 0x2a2226, [0.2, 1.3, 0.2], [0, 1.5, -1.5], [-1.9, 0, 0]);
  },
  djinn(g) {
    for (let i = 0; i < 5; i++) P(g, 'ball', 0x6ad0e8, [0.25 + i * 0.2, 0.4, 0.25 + i * 0.2], [Math.sin(i * 1.3) * 0.08, 0.15 + i * 0.3, 0], [0, 0, 0], true, 0.55); // the smoke it rises from
    P(g, 'box', 0x2f7fd0, [1.25, 0.95, 0.6], [0, 2.05, 0]);
    P(g, 'ball', 0x2f7fd0, [0.5, 0.52, 0.5], [0, 2.8, 0.02]);
    P(g, 'cone', 0x1a1a2a, [0.16, 0.42, 0.16], [0, 3.14, -0.08]); // the topknot
    P(g, 'box', 0xffd76a, [1.3, 0.14, 0.64], [0, 1.6, 0]); // the belt
    [1, -1].forEach((s, i) => {
      const arm = limb(g, 'arm' + i, 0x2f7fd0, 0.95, 0.26, [0.78 * s, 2.45, 0]);
      P(arm, 'cyl', 0xffd76a, [0.3, 0.14, 0.3], [0, -0.75, 0]);
    });
    P(g, 'cone', 0x1a1a2a, [0.2, 0.3, 0.12], [0, 2.6, 0.26], [Math.PI, 0, 0]); // the beard
    eyes(g, 0xfff07a, 0.11, 2.86, 0.24, 0.08);
  },
  angel(g) {
    P(g, 'cone', 0xf6f4ee, [1.0, 1.6, 0.8], [0, 0.8, 0]); // the robe
    P(g, 'box', 0xf6f4ee, [0.6, 0.6, 0.36], [0, 1.82, 0]);
    P(g, 'box', 0xffd76a, [0.64, 0.1, 0.4], [0, 1.52, 0]);
    P(g, 'ball', 0xf0d2b8, [0.36, 0.38, 0.36], [0, 2.3, 0]);
    P(g, 'cyl', 0xffe58a, [0.5, 0.04, 0.5], [0, 2.62, 0], [0, 0, 0], true, 0.9); // the halo
    [1, -1].forEach((s, i) => {
      const wing = new THREE.Group();
      wing.name = 'wing' + i;
      wing.position.set(0.2 * s, 2.0, -0.2);
      for (let f = 0; f < 4; f++) P(wing, 'box', 0xffffff, [1.3 - f * 0.25, 0.3, 0.05], [s * (0.65 - f * 0.1), -f * 0.3 + 0.3, 0], [0, 0, s * (0.5 - f * 0.12)]);
      g.add(wing);
      const arm = limb(g, 'arm' + i, 0xf6f4ee, 0.7, 0.13, [0.38 * s, 2.05, 0]);
      if (i === 0) P(arm, 'box', 0xfff4b0, [0.07, 1.4, 0.12], [0, -0.9, 0.55], [1.25, 0, 0], true); // a sword of light
    });
    eyes(g, 0x6ad0ff, 0.08, 2.34, 0.17, 0.05);
  },
  dragon(g) {
    quad(g, 0xa8231c, { len: 2.6, w: 1.5, h: 1.3, top: 2.1, legW: 0.4 });
    P(g, 'box', 0xe8b04a, [1.2, 0.3, 2.3], [0, 0.82, 0]); // the belly
    P(g, 'box', 0xa8231c, [0.6, 1.5, 0.6], [0, 2.7, 1.5], [0.7, 0, 0]); // the neck
    P(g, 'box', 0xb92a20, [0.7, 0.6, 1.1], [0, 3.25, 2.25]);
    P(g, 'box', 0x8a1a14, [0.5, 0.2, 0.9], [0, 2.9, 2.3], [0.2, 0, 0]); // the jaw
    [-1, 1].forEach(s => P(g, 'cone', 0xe8dcc0, [0.16, 0.6, 0.16], [0.25 * s, 3.7, 1.85], [-0.6, 0, 0]));
    for (let i = 0; i < 6; i++) P(g, 'cone', 0x6e1410, [0.24, 0.46, 0.24], [0, 2.3 - (i > 3 ? (i - 3) * 0.3 : 0), 0.9 - i * 0.55]);
    P(g, 'cone', 0xa8231c, [0.7, 2.6, 0.6], [0, 1.5, -2.5], [-1.75, 0, 0]);
    [1, -1].forEach((s, i) => {
      const wing = new THREE.Group();
      wing.name = 'wing' + i;
      wing.position.set(0.7 * s, 2.2, 0.2);
      P(wing, 'box', 0x7a1812, [2.4, 0.08, 1.6], [1.25 * s, 0.45, -0.2], [0, 0, 0.35 * s]);
      P(wing, 'box', 0x5e120e, [2.6, 0.12, 0.14], [1.3 * s, 0.52, 0.55], [0, 0, 0.35 * s]);
      g.add(wing);
    });
    eyes(g, 0xffe04a, 0.3, 3.4, 2.62, 0.14);
    P(g, 'ball', 0xffa02a, [0.3, 0.16, 0.2], [0, 3.02, 2.82], [0, 0, 0], true);
  },
  // (a look of this game's own: a king of the dead in iron, taller than any man, a cold fire where his heart was)
  deathTyrant(g) {
    P(g, 'cone', 0x1a1622, [2.0, 2.3, 1.6], [0, 1.15, 0]); // the ragged cloak down to the ground
    P(g, 'box', 0x3a3f4a, [1.3, 1.0, 0.75], [0, 2.6, 0]); // the cuirass
    P(g, 'ball', 0x5cffb0, [0.42, 0.42, 0.3], [0, 2.65, 0.3], [0, 0, 0], true); // the cold fire in his chest
    [-1, 1].forEach(s => P(g, 'ball', 0x2a2e38, [0.75, 0.6, 0.75], [0.85 * s, 3.1, 0]));
    [-1, 1].forEach(s => P(g, 'cone', 0x8a8f9a, [0.2, 0.5, 0.2], [0.95 * s, 3.5, 0], [0, 0, -0.5 * s]));
    P(g, 'ball', 0xd8d2c0, [0.5, 0.56, 0.5], [0, 3.42, 0.04]); // the skull
    P(g, 'cyl', 0x2a2e38, [0.6, 0.2, 0.6], [0, 3.68, 0]);
    for (let i = 0; i < 5; i++) P(g, 'cone', 0x8a8f9a, [0.1, 0.42, 0.1], [Math.sin((i - 2) * 0.6) * 0.27, 3.94, Math.cos((i - 2) * 0.6) * 0.27 - 0.05]); // the crown
    [1, -1].forEach((s, i) => {
      const arm = limb(g, 'arm' + i, 0x3a3f4a, 1.3, 0.24, [0.95 * s, 2.95, 0]);
      if (i === 0) {
        P(arm, 'box', 0x23262e, [0.16, 2.6, 0.3], [0, -1.5, 0.9], [1.25, 0, 0]); // a sword as long as a man
        P(arm, 'box', 0x5cffb0, [0.04, 2.5, 0.32], [0, -1.5, 0.9], [1.25, 0, 0], true, 0.7);
      }
    });
    eyes(g, 0x5cffb0, 0.11, 3.46, 0.26, 0.09);
  },
};

const models = new Map();
/** A creature of a kind: a copy of its kind's model (built the first time it is asked for). */
export function monsterModel(kind) {
  if (!models.has(kind)) {
    const g = new THREE.Group();
    BUILD[kind](g);
    models.set(kind, g);
  }
  return models.get(kind).clone(true);
}
/** The kinds there are looks for. */
export const MODEL_KINDS = Object.keys(BUILD);
