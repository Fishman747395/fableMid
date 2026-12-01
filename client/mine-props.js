// The things of the mine on the page (the Sim's plan: shared/mine-map.js W.shaft; the rock and the light: mine-view.js):
//   the timber sets across the tunnels, the lamps on them and on the chambers' walls (each a glow: no real light),
//   the depot's rails and carts, the vein's crystals, the flooded gallery's water with the lamps in it, the collapsed
//   shaft (its rock rising to daylight, the beam down it, the heap of rock and broken timber under it), the grates of
//   the seals (there while shut: the Sim's word), the ways out (the adit's mouth to daylight, the lift in the vault).
// Each thing is lit as it is built by the same baked light as the rock; all of a kind is one shape (few draw calls).
// It decides nothing: every place is the Sim's map. Everything is made once, with the game.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { makeNoise } from '../shared/noise.js';
import { glowTex, grateTex, nameSprite } from './dungeon-scene.js';
import { rockTex, woodTex, shape } from './mine-look.js';

// The look (m, colours): the timber (a post's thickness, the cap's), the lamps (their glass, their halo's size, its
// flicker), the rails (gauge, height), the carts', the crystals', the water's (colour, see-through), the shaft's
// daylight (its colour, the beam's share seen, the motes in it), the grates' bars
const P = {
  wood: 0x8a6a48, post: 0.3, cap: 0.34, iron: 0x4a4440, rust: 0x7a4a2e,
  lamp: { glass: 0xffc070, halo: 2.8, color: 0xffa64a, flicker: [0.1, 0.06] },
  rail: { gauge: 0.55, h: 0.12, sleeper: 0.75 },
  ore: 0x3a3430, crystal: 0x4aa6ff, crystalGlow: 1.15, crystalHalo: 2.2,
  water: { c: 0x0f2a30, a: 0.78, glint: 3.6 },
  sky: 0xdfeeff, beam: 0.08, motes: 70,
};

/**
 * Gathers the things of a kind (wood, iron, glass, rock), each placed and lit as it is put, into one shape a kind.
 * @param {(x:number, y:number, z:number, base:THREE.Color, out:THREE.Color) => THREE.Color} lit
 */
function gatherer(lit) {
  const lists = new Map(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), base = new THREE.Color(), out = new THREE.Color();
  return {
    /** A shape at a place: turned (yaw, then pitch, then roll), sized, its colour lit there (`own`: light of its own, times its colour; `dark`: none but that). */
    put(kind, geo, x, y, z, { yaw = 0, pitch = 0, roll = 0, s = [1, 1, 1], tone = 0xffffff, own = 0, dark = false } = {}) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      e.set(pitch, yaw, roll, 'YXZ');
      q.setFromEuler(e);
      g.applyMatrix4(m4.compose(v.set(x, y, z), q, sc.set(s[0], s[1], s[2])));
      const p = g.attributes.position, c = new Float32Array(p.count * 3);
      base.set(tone);
      for (let i = 0; i < p.count; i++) {
        if (dark) out.setRGB(0, 0, 0);
        else lit(p.getX(i), p.getY(i), p.getZ(i), base, out);
        c.set([out.r + base.r * own, out.g + base.g * own, out.b + base.b * own], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g.deleteAttribute('normal');
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2));
      (lists.get(kind) || lists.set(kind, []).get(kind)).push(g);
    },
    /** Each kind's things as one thing of the scene. @param {Record<string, THREE.Material>} mats */
    meshes(mats, group) {
      for (const [kind, list] of lists) {
        const m = new THREE.Mesh(mergeGeometries(list), mats[kind]);
        m.name = 'mine-' + kind;
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        group.add(m);
      }
    },
  };
}

/** A cloud of glows (each a soft spot of light, drawn by adding, in the scene: a wall hides it). */
function glows(points, color, size, opacity = 0.85) {
  const g = new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(p.x, p.y, p.z)));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: glowTex(), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.frustumCulled = false;
  return m;
}

/**
 * The things of the mine, put into the scene. @param {THREE.Scene} scene @param S  the plan (W.shaft) @param W  the map
 * @param lit  the baked light (mine-view.js bakeOf) @returns {{group:THREE.Group, update:(t:number, shut:(g:number) => boolean) => void}}
 */
export function mineProps(scene, S, W, lit) {
  const group = new THREE.Group(), G = gatherer(lit), box = new THREE.BoxGeometry(1, 1, 1), floor = (x, z) => W.groundAt(x, z);
  group.name = 'mine-props';
  // ---- the timber sets: a post either side at the rock, a cap across, a brace under each end of it
  for (const t of S.sets) {
    const lx = Math.cos(t.yaw), lz = -Math.sin(t.yaw), top = t.y + t.roof - P.cap / 2 - 0.2, span = t.left + t.right;
    const mx = t.x + (lx * (t.left - t.right)) / 2, mz = t.z + (lz * (t.left - t.right)) / 2;
    for (const [d, side] of [[t.left, 1], [-t.right, -1]]) {
      const px = t.x + lx * d, pz = t.z + lz * d;
      G.put('wood', box, px, (t.y - 0.3 + top) / 2, pz, { yaw: t.yaw, s: [P.post, top - t.y + 0.3, P.post], tone: P.wood });
      G.put('wood', box, px - lx * side * 0.45, top - 0.55, pz - lz * side * 0.45, { yaw: t.yaw, roll: side * 0.75, s: [0.18, 1.2, 0.18], tone: P.wood });
    }
    G.put('wood', box, mx, top, mz, { yaw: t.yaw, s: [span + 0.5, P.cap, P.cap], tone: P.wood });
  }
  // ---- the lamps: a lantern (its glass lit from within), hung from a set's cap on a chain, or on a bracket from the rock
  for (const l of S.lamps) {
    G.put('iron', box, l.x, l.y + 0.2, l.z, { s: [0.26, 0.08, 0.26], tone: P.iron });
    G.put('glass', box, l.x, l.y, l.z, { s: [0.2, 0.3, 0.2], tone: P.lamp.glass, own: 1.4 });
    if (l.on === 'set') G.put('iron', box, l.x, l.y + 0.72, l.z, { s: [0.04, 0.95, 0.04], tone: P.iron });
    else G.put('iron', box, l.x - Math.sin(l.yaw) * 0.28, l.y + 0.25, l.z - Math.cos(l.yaw) * 0.28, { yaw: l.yaw, s: [0.06, 0.06, 0.6], tone: P.iron });
  }
  const halos = glows(S.lamps.map(l => ({ x: l.x, y: l.y, z: l.z })), P.lamp.color, P.lamp.halo);
  // ---- the rails: sleepers across, two rails along (pieces a metre long, following the floor down the ramp)
  const R = P.rail;
  for (const r of S.rails) {
    const L = Math.hypot(r.b.x - r.a.x, r.b.z - r.a.z), ux = (r.b.x - r.a.x) / L, uz = (r.b.z - r.a.z) / L, yaw = Math.atan2(ux, uz), lx = uz, lz = -ux;
    for (let s = 0; s < L; s += R.sleeper) {
      const x = r.a.x + ux * s, z = r.a.z + uz * s;
      G.put('wood', box, x, floor(x, z) + 0.05, z, { yaw, s: [1.5, 0.1, 0.22], tone: 0x6a5038 });
    }
    for (let s = 0; s < L; s += 1) {
      const a = Math.min(1, L - s), x = r.a.x + ux * (s + a / 2), z = r.a.z + uz * (s + a / 2), pitch = -Math.atan2(floor(r.a.x + ux * (s + a), r.a.z + uz * (s + a)) - floor(r.a.x + ux * s, r.a.z + uz * s), a);
      for (const side of [-1, 1]) G.put('iron', box, x + lx * side * R.gauge, floor(x, z) + 0.1 + R.h / 2, z + lz * side * R.gauge, { yaw, pitch, s: [0.07, R.h, a + 0.02], tone: 0x5e5853 });
    }
  }
  // ---- the carts: a bucket wider at its top, an iron band, four wheels; most full of ore
  const bucket = new THREE.CylinderGeometry(0.98, 0.72, 0.95, 4, 1).rotateY(Math.PI / 4), wheel = new THREE.CylinderGeometry(0.27, 0.27, 0.12, 10).rotateZ(Math.PI / 2), lump = new THREE.DodecahedronGeometry(0.32, 0);
  S.carts.forEach((c, k) => {
    const s = Math.sin(c.yaw), co = Math.cos(c.yaw), at = (a, b) => [c.x + co * a + s * b, c.z - s * a + co * b]; // (a: across, b: along)
    G.put('iron', bucket, c.x, c.y + 0.86, c.z, { yaw: c.yaw, s: [0.78, 1, 1.12], tone: k % 2 ? P.rust : P.iron });
    for (const [a, b] of [[-0.6, -0.68], [0.6, -0.68], [-0.6, 0.68], [0.6, 0.68]]) {
      const [x, z] = at(a, b);
      G.put('iron', wheel, x, c.y + 0.27, z, { yaw: c.yaw, tone: 0x2a2624 });
    }
    if (k % 3 !== 2) for (let o = 0; o < 6; o++) {
      const [x, z] = at(((o % 3) - 1) * 0.38, (o < 3 ? -0.3 : 0.3));
      G.put('rock', lump, x, c.y + 1.3 + (o % 2) * 0.08, z, { yaw: o, s: [1, 0.8, 1], tone: P.ore });
    }
  });
  // ---- the vein's crystals: three shards out of the rock each, lit from within
  const shard = new THREE.OctahedronGeometry(0.4, 0);
  for (const c of S.crystals)
    for (let k = 0; k < 3; k++) {
      const a = c.yaw + (k - 1) * 0.5, out = 0.25 + k * 0.08;
      G.put('glass', shard, c.x + Math.sin(a) * out * 0.6, c.y + 0.4 + k * 0.15, c.z + Math.cos(a) * out * 0.6, { yaw: a, pitch: 0.7 + k * 0.15, s: [c.s * 0.38, c.s * (k === 1 ? 1.5 : 0.95), c.s * 0.38], tone: P.crystal, own: P.crystalGlow, dark: true });
    }
  const sparks = glows(S.crystals.map(c => ({ x: c.x, y: c.y + 0.7, z: c.z })), 0x6fc8ff, P.crystalHalo, 0.7);
  // ---- the collapsed shaft: its rock up to daylight, the sky at its top, the beam down it, the heap of rock and timber
  const H = S.hole, up = makeNoise(41), heap = new THREE.IcosahedronGeometry(1, 2), hp = heap.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), y = Math.max(0, hp.getY(i)), z = hp.getZ(i), k = 1 + 0.22 * up(x * 2.1 + 3, z * 2.1 + y);
    hp.setXYZ(i, x * k, y * k, z * k);
  }
  G.put('rock', heap, S.rubble.x, S.rubble.y - 0.2, S.rubble.z, { s: [S.rubble.r * 1.25, 2.8, S.rubble.r * 1.25], tone: 0x5e5246 });
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9, d = 1 + (k % 3) * 0.9;
    G.put('wood', box, S.rubble.x + Math.sin(a) * d, S.rubble.y + 0.9 + (k % 2) * 0.7, S.rubble.z + Math.cos(a) * d, { yaw: a + 1.2, pitch: 0.4 - (k % 3) * 0.25, roll: 0.3, s: [0.3, 0.3, 3 + (k % 3)], tone: P.wood });
  }
  {
    const N = 18, rows = 8, pos = [], cols = [], uvs = [], c = new THREE.Color(), rock = new THREE.Color(0x7b6a5a), sky = new THREE.Color(P.sky);
    const at = (a, r) => {
      const t = r / rows, y = H.y - 0.8 + (H.up + 0.8) * t, x = H.x + Math.sin(a) * H.r, z = H.z + Math.cos(a) * H.r;
      pos.push(x, y, z);
      uvs.push((a * H.r) / 3, y / 3);
      lit(x, y, z, rock, c).lerp(sky, Math.min(0.9, t * t * 1.1)); // (the higher, the more of the daylight)
      cols.push(c.r, c.g, c.b);
    };
    for (let r = 0; r < rows; r++) for (let k = 0; k < N; k++) for (const [a, b] of [[k, r], [k + 1, r], [k, r + 1], [k, r + 1], [k + 1, r], [k + 1, r + 1]]) at((a / N) * Math.PI * 2, b);
    const tube = new THREE.Mesh(shape(pos, cols, uvs), new THREE.MeshBasicMaterial({ vertexColors: true, map: rockTex(), side: THREE.DoubleSide }));
    tube.name = 'mine-shaft';
    group.add(tube);
  }
  const skyDisc = new THREE.Mesh(new THREE.CircleGeometry(H.r * 1.05, 20).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(P.sky).multiplyScalar(1.6), fog: false, side: THREE.DoubleSide }));
  skyDisc.position.set(H.x, H.y + H.up, H.z);
  // (the beam: brightest at its top, gone at its foot: its colours by its height, added to the picture)
  const beamH = H.y + H.up - S.rubble.y, beamGeo = new THREE.CylinderGeometry(H.r * 0.8, H.r * 1.05, beamH, 20, 4, true), bp = beamGeo.attributes.position, bc = new Float32Array(bp.count * 3), sky = new THREE.Color(P.sky);
  for (let i = 0; i < bp.count; i++) {
    const k = (bp.getY(i) / beamH + 0.5) ** 1.6;
    bc.set([sky.r * k, sky.g * k, sky.b * k], i * 3);
  }
  beamGeo.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: P.beam, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beam.position.set(H.x, S.rubble.y + beamH / 2, H.z);
  beam.name = 'mine-beam';
  const mote = [];
  for (let k = 0; k < P.motes; k++) mote.push({ x: H.x + Math.sin(k * 2.4) * H.r * 0.8 * ((k * 0.37) % 1), y: S.rubble.y + 2 + ((k * 0.618) % 1) * (H.y - S.rubble.y + 4), z: H.z + Math.cos(k * 2.4) * H.r * 0.8 * ((k * 0.53) % 1) });
  const motes = glows(mote, 0xfff4e0, 0.16, 0.6);
  motes.material.sizeAttenuation = true;
  group.add(skyDisc, beam, motes);
  // ---- the flooded gallery: still dark water, the lamps' light lying on it
  const water = S.water.map(o => {
    const n = Math.ceil((o.x1 - o.x0) / 2), m = Math.ceil((o.z1 - o.z0) / 2), pos = [], cols = [], uvs = [], c = new THREE.Color(), base = new THREE.Color(P.water.c);
    const at = (i, j) => {
      const x = o.x0 + ((o.x1 - o.x0) * i) / n, z = o.z0 + ((o.z1 - o.z0) * j) / m;
      pos.push(x, o.y, z);
      uvs.push(x / 4, z / 4);
      lit(x, o.y + 1.2, z, base, c);
      cols.push(c.r * 1.6, c.g * 1.6, c.b * 1.6);
    };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) for (const [a, b] of [[i, j], [i, j + 1], [i + 1, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) at(a, b);
    const mesh = new THREE.Mesh(shape(pos, cols, uvs), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: P.water.a, depthWrite: false }));
    mesh.name = 'mine-water';
    mesh.renderOrder = 1;
    group.add(mesh);
    return o;
  });
  const inWater = l => water.some(o => l.x > o.x0 - 2 && l.x < o.x1 + 2 && l.z > o.z0 - 2 && l.z < o.z1 + 2);
  const glints = glows(S.lamps.filter(inWater).map(l => ({ x: l.x - Math.sin(l.yaw || 0) * 1.2, y: water[0].y + 0.03, z: l.z - Math.cos(l.yaw || 0) * 1.2 })), P.lamp.color, P.water.glint, 0.5);
  // ---- the grates of the seals: iron bars across a gate from rock to rock, there while it is shut
  const grates = S.gates.map((g, k) => {
    const [x0, z0, x1, z1] = g.box, across = x1 - x0 < z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, wide = (across ? z1 - z0 : x1 - x0) + 2, y = floor(mx, mz), tall = 9;
    const t = grateTex().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(wide / 1.1, tall / 1.1);
    t.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, color: lit(mx, y + 2, mz, new THREE.Color(0xd8c0a8), new THREE.Color()).multiplyScalar(1.4) }));
    m.position.set(mx, y + tall / 2 - 0.3, mz);
    m.rotation.y = across ? Math.PI / 2 : 0;
    m.name = 'mine-grate' + k;
    group.add(m);
    return m;
  });
  // ---- the ways out: the adit's mouth (a frame in the rock with daylight in it), the lift in the vault (a cage, its
  // ropes up into the dark); their names over them
  const mouth = S.mouth, lift = S.lift;
  {
    let d = 0;
    while (d < 8 && W.col && !W.col.blocked(mouth.x - Math.sin(mouth.yaw) * d, mouth.z - Math.cos(mouth.yaw) * d)) d += 0.25; // (back to the rock behind it)
    const fx = mouth.x - Math.sin(mouth.yaw) * (d - 0.35), fz = mouth.z - Math.cos(mouth.yaw) * (d - 0.35), lx = Math.cos(mouth.yaw), lz = -Math.sin(mouth.yaw);
    for (const s of [-1, 1]) G.put('wood', box, fx + lx * s * 2.3, mouth.y + 2.1, fz + lz * s * 2.3, { yaw: mouth.yaw, s: [0.4, 4.6, 0.4], tone: P.wood });
    G.put('wood', box, fx, mouth.y + 4.4, fz, { yaw: mouth.yaw, s: [5.4, 0.45, 0.45], tone: P.wood });
    const day = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(P.sky).multiplyScalar(1.3), fog: false }));
    day.position.set(fx - Math.sin(mouth.yaw) * 0.12, mouth.y + 2.1, fz - Math.cos(mouth.yaw) * 0.12);
    day.rotation.y = mouth.yaw;
    day.name = 'mine-daylight';
    const sign = nameSprite(mouth.name);
    sign.position.set(fx + Math.sin(mouth.yaw) * 0.6, mouth.y + 5.6, fz + Math.cos(mouth.yaw) * 0.6);
    group.add(day, sign);
  }
  {
    const s = Math.sin(lift.yaw), c = Math.cos(lift.yaw), at = (a, b) => [lift.x + c * a + s * b, lift.z - s * a + c * b]; // (a: across, b: along its look)
    for (const [a, b] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) {
      const [x, z] = at(a, b);
      G.put('iron', box, x, lift.y + 1.7, z, { yaw: lift.yaw, s: [0.16, 3.4, 0.16], tone: P.iron });
    }
    G.put('iron', box, lift.x, lift.y + 3.45, lift.z, { yaw: lift.yaw, s: [2.8, 0.18, 2.8], tone: P.iron });
    G.put('wood', box, lift.x, lift.y + 0.08, lift.z, { yaw: lift.yaw, s: [2.6, 0.16, 2.6], tone: P.wood });
    for (const a of [-0.5, 0.5]) G.put('iron', box, lift.x + c * a, lift.y + 3.5 + 3, lift.z - s * a, { s: [0.05, 6, 0.05], tone: 0x6a6460 });
    const cage = new THREE.MeshBasicMaterial({ map: grateTex(), alphaTest: 0.5, side: THREE.DoubleSide, color: lit(lift.x, lift.y + 2, lift.z, new THREE.Color(0xc8b8a8), new THREE.Color()).multiplyScalar(1.5) });
    for (const [a, b, turn] of [[0, -1.3, 0], [-1.3, 0, Math.PI / 2], [1.3, 0, Math.PI / 2]]) {
      const [x, z] = at(a, b), side = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.3), cage);
      side.position.set(x, lift.y + 1.7, z);
      side.rotation.y = lift.yaw + turn;
      group.add(side);
    }
    const sign = nameSprite(lift.name);
    sign.position.set(lift.x, lift.y + 4.6, lift.z);
    group.add(sign);
  }
  G.meshes({ wood: new THREE.MeshBasicMaterial({ vertexColors: true, map: woodTex() }), iron: new THREE.MeshBasicMaterial({ vertexColors: true }), glass: new THREE.MeshBasicMaterial({ vertexColors: true }), rock: new THREE.MeshBasicMaterial({ vertexColors: true, map: rockTex() }) }, group);
  group.add(halos, sparks, glints);
  scene.add(group);
  return {
    group,
    update(t, shut) {
      halos.material.size = P.lamp.halo * (1 + Math.sin(t * 7.3) * P.lamp.flicker[0] + Math.sin(t * 17.9) * P.lamp.flicker[1]);
      sparks.material.opacity = 0.6 + Math.sin(t * 1.4) * 0.12;
      glints.material.opacity = 0.42 + Math.sin(t * 2.3) * 0.1;
      const p = motes.geometry.attributes.position;
      for (let k = 0; k < p.count; k++) p.setY(k, mote[k].y + ((t * 0.25 + k * 0.37) % 1) * 1.5 - 0.75);
      p.needsUpdate = true;
      grates.forEach((g, k) => (g.visible = shut(k)));
    },
  };
}
