// The MID stadium: its own finer ground (the lane, the high ground, the ramps, the river), the fence with the gate, the stands,
// the bushes, two towers and two ancients — and, during a duel, the creeps and the state of the towers from the snapshot.
import * as THREE from 'three';
import { glowTex } from './fx.js';
import { addStill } from './still.js';

const mat = (c, r = 0.85, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
// the two sides: «Свет» (team 0, west) and «Тьма» (team 1, east)
export const TEAM = [
  { name: 'Свет', color: 0x3e9b52, dark: 0x24603a, glow: 0x7dffa0, css: '#5fd27a' },
  { name: 'Тьма', color: 0xa83232, dark: 0x5e1c1c, glow: 0xff6a4a, css: '#ff6a5a' },
];

function signTexture(lines) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#2a1d10';
  x.fillRect(0, 0, 512, 128);
  x.strokeStyle = '#ffb12b';
  x.lineWidth = 6;
  x.strokeRect(6, 6, 500, 116);
  x.textAlign = 'center';
  x.fillStyle = '#ffb12b';
  x.font = '900 54px system-ui,sans-serif';
  x.fillText(lines[0], 256, 62);
  x.fillStyle = '#f2e6cc';
  x.font = '700 26px system-ui,sans-serif';
  x.fillText(lines[1], 256, 104);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildStadium(scene, W) {
  const S = W.stadium, H = (x, z) => W.heightAt(x, z), add = m => (scene.add(m), m);
  // the fence, the stands and the bushes never move: gathered here and joined into a few meshes at the end (client/still.js)
  const still = new THREE.Group();
  const box = (w, h, d, x, y, z, material, cast = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    still.add(m);
    return m;
  };

  // ---------- the ground: a 0.5 m grid over the stadium and around it (the terrain mesh sinks under it) ----------
  {
    const st = 0.5, U0 = -16, U1 = S.L + 16, V0 = -24, V1 = 24, nu = Math.round((U1 - U0) / st) + 1, nv = Math.round((V1 - V0) / st) + 1;
    const pos = new Float32Array(nu * nv * 3), cs = new Float32Array(nu * nv * 3), idx = new Uint32Array((nu - 1) * (nv - 1) * 6);
    const C = hex => new THREE.Color().setHex(hex);
    const OUT = C(0x6f9a50), HG = C(0x5d8c41), LOW = C(0x6c8a48), PATH = C(0x9a7e5c), RAMP = C(0x7a6650), SAND = C(0x9c9474), WALL = C(0x8a8470);
    const c = new THREE.Color();
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const u = U0 + i * st, v = V0 + j * st, x = S.x0 + u, z = S.z + v, y = H(x, z), k = (j * nu + i) * 3;
        pos[k] = x;
        pos[k + 1] = y;
        pos[k + 2] = z;
        const inside = Math.abs(v) < S.wall + 0.6 && u > -3.6 && u < S.L + 3.6;
        if (!inside) c.copy(OUT);
        else {
          const rel = y - S.h, slope = Math.abs(H(x + 0.5, z) - H(x - 0.5, z));
          c.copy(rel > 1.2 ? HG : LOW);
          if (slope > 0.12) c.lerp(RAMP, Math.min(1, (slope - 0.12) * 4));
          const pathW = 3 + Math.sin(u * 0.21) * 0.4;
          if (Math.abs(v) < pathW + 1) c.lerp(PATH, Math.min(1, (pathW + 1 - Math.abs(v)) / 1.2) * 0.85);
          if (Math.abs(u - S.L / 2) < 3.6) c.lerp(SAND, Math.min(1, (3.6 - Math.abs(u - S.L / 2)) / 0.8));
          if (Math.abs(v) > S.wall - 0.4) c.lerp(WALL, 0.5);
        }
        const nn = 1 + (Math.sin(x * 0.9 + z * 0.37) * Math.sin(z * 0.71 - x * 0.23)) * 0.05;
        cs[k] = c.r * nn;
        cs[k + 1] = c.g * nn;
        cs[k + 2] = c.b * nn;
      }
    let q = 0;
    for (let j = 0; j < nv - 1; j++)
      for (let i = 0; i < nu - 1; i++) {
        const a = j * nu + i, b = a + 1, d = a + nu, e = d + 1;
        idx.set([a, d, b, b, d, e], q);
        q += 6;
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.receiveShadow = true;
    add(m);
  }
  // the river
  {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2 * S.wall), new THREE.MeshStandardMaterial({ color: 0x3d7c96, roughness: 0.1, metalness: 0.05, transparent: true, opacity: 0.82 }));
    w.rotation.x = -Math.PI / 2;
    w.position.set(S.x0 + S.L / 2, S.h - 0.12, S.z);
    add(w);
  }

  // ---------- the fence: segments that follow the ground, pillars, the gate with its sign ----------
  const stone = mat(0x8c8676, 1), trim = mat(0x6e675a, 1);
  const seg = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 4)), along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    for (let k = 0; k < n; k++) {
      const x = x0 + ((x1 - x0) * (k + 0.5)) / n, z = z0 + ((z1 - z0) * (k + 0.5)) / n, y = H(x, z), l = len / n + 0.05;
      box(along ? l : 0.6, 3.4, along ? 0.6 : l, x, y + 0.7, z, stone);
      box(along ? l : 0.75, 0.18, along ? 0.75 : l, x, y + 2.45, z, trim, false);
      if (k % 2 === 0) box(0.9, 3.9, 0.9, x0 + ((x1 - x0) * k) / n, H(x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n) + 0.95, z0 + ((z1 - z0) * k) / n, stone);
    }
  };
  const xa = S.x - S.hw - 0.3, xb = S.x + S.hw + 0.3, zf = S.z - S.hd - 0.3, zn = S.z + S.hd + 0.3, gw = 2.6 / 2;
  seg(xa, zf, xb, zf);
  seg(xa, zn, S.x - gw, zn);
  seg(S.x + gw, zn, xb, zn);
  seg(xa, zf, xa, zn);
  seg(xb, zf, xb, zn);
  {
    const y = H(S.x, zn);
    for (const sx of [-1, 1]) box(0.9, 5, 0.9, S.x + sx * (gw + 0.45), y + 1.5, zn, stone);
    box(2 * gw + 1.8, 0.7, 1.0, S.x, y + 4.2, zn, trim);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshBasicMaterial({ map: signTexture(['MID', 'дуэли 1×1 · F']) }));
    sign.position.set(S.x, y + 5.3, zn + 0.05);
    add(sign);
    const back = sign.clone();
    back.rotation.y = Math.PI;
    back.position.z = zn - 0.05;
    add(back);
    for (const sx of [-1, 1]) {
      const pole = box(0.08, 2.4, 0.08, S.x + sx * (gw + 0.45), y + 5.2, zn, trim, false);
      pole.castShadow = false;
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), new THREE.MeshStandardMaterial({ color: TEAM[sx < 0 ? 0 : 1].color, side: THREE.DoubleSide }));
      flag.position.set(S.x + sx * (gw + 0.45) + 0.6, y + 6, zn);
      add(flag);
    }
  }
  // the stands behind the far side
  {
    const seat = [mat(TEAM[0].color, 0.8), mat(TEAM[1].color, 0.8)], con = mat(0x9a9a96, 1);
    for (let k = 0; k < 4; k++) {
      const z = zf - 1.2 - k * 1.5, y = H(S.x, z), hgt = 0.9 * (k + 1);
      box(80, hgt + 0.6, 1.5, S.x, y + hgt / 2 - 0.3, z, con);
      for (const s of [0, 1]) box(39, 0.12, 1.2, S.x + (s ? 20 : -20), y + hgt + 0.06, z, seat[s], false);
    }
  }

  // ---------- the bushes ----------
  const leaf = new THREE.MeshStandardMaterial({ color: 0x2f5a2a, roughness: 1, flatShading: true });
  for (const b of S.bushes) {
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + b.x, r = k === 0 ? 0 : b.r * (0.45 + ((k * 37) % 10) / 22), s = 0.8 + ((k * 53) % 10) / 18;
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), leaf);
      const x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r;
      m.position.set(x, H(x, z) + s * 0.55, z);
      m.scale.y = 0.8;
      m.castShadow = true;
      still.add(m);
    }
  }

  // ---------- the ancients at the two ends ----------
  for (const t of [0, 1]) {
    const x = S.x0 + (t ? S.L + 1.4 : -1.4), z = S.z, y = H(x, z);
    box(2.2, 1.6, 2.2, x, y + 0.5, z, stone);
    const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshStandardMaterial({ color: TEAM[t].color, emissive: TEAM[t].glow, emissiveIntensity: 0.6, roughness: 0.3 }));
    cr.scale.y = 1.7;
    cr.position.set(x, y + 3, z);
    add(cr);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: TEAM[t].glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 }));
    gl.scale.set(4, 4, 1);
    gl.position.set(x, y + 3, z);
    add(gl);
  }

  // ---------- the towers (their state comes from the duel) ----------
  const towers = S.towers.map((p, t) => {
    const y = H(p.x, p.z), g = new THREE.Group(), whole = new THREE.Group(), rubble = new THREE.Group();
    g.position.set(p.x, y, p.z);
    g.add(whole, rubble);
    const part = (geo, m, py) => {
      const o = new THREE.Mesh(geo, m);
      o.position.y = py;
      o.castShadow = true;
      o.receiveShadow = true;
      whole.add(o);
      return o;
    };
    part(new THREE.CylinderGeometry(1.5, 1.75, 1.0, 8), stone, 0.3);
    part(new THREE.CylinderGeometry(0.85, 1.15, 5.0, 8), stone, 3.2);
    part(new THREE.CylinderGeometry(1.35, 1.0, 0.6, 8), mat(TEAM[t].dark, 0.7), 5.9);
    const crystal = part(new THREE.OctahedronGeometry(0.7, 0), new THREE.MeshStandardMaterial({ color: TEAM[t].color, emissive: TEAM[t].glow, emissiveIntensity: 0.7, roughness: 0.3 }), 6.9);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.2), new THREE.MeshStandardMaterial({ color: TEAM[t].color, side: THREE.DoubleSide }));
    banner.position.set(0, 3.6, t ? -1.12 : 1.12);
    whole.add(banner);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: TEAM[t].glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 }));
    glow.scale.set(3, 3, 1);
    glow.position.y = 6.9;
    whole.add(glow);
    for (let k = 0; k < 7; k++) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4 + (k % 3) * 0.2, 0), stone);
      r.position.set(Math.cos(k * 2.1) * (0.6 + (k % 2) * 0.6), 0.25, Math.sin(k * 2.1) * (0.6 + (k % 2) * 0.6));
      rubble.add(r);
    }
    rubble.visible = false;
    add(g);
    return { g, whole, rubble, crystal, glow };
  });
  addStill(THREE, scene, still);
  return { towers };
}

// ---------- a creep: a small armoured swordsman (melee) or a hooded caster with a glowing orb (ranged) ----------
function makeCreep(k, tm) {
  const T = TEAM[tm], g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const cloth = mat(T.color, 0.8), dark = mat(T.dark, 0.8), skin = mat(0xd9b08c, 0.9), steel = mat(0xb8bcc4, 0.4, 0.6);
  const mk = (geo, m, x, y, z, parent = body) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    parent.add(o);
    return o;
  };
  const v = { g, body, legs: [], arm: null, orb: null, mats: [cloth], phase: Math.random() * 6, k };
  if (k === 'm') {
    for (const sx of [-0.12, 0.12]) {
      const hip = new THREE.Group();
      hip.position.set(sx, 0.62, 0);
      body.add(hip);
      mk(new THREE.BoxGeometry(0.15, 0.6, 0.17), dark, 0, -0.3, 0, hip);
      v.legs.push(hip);
    }
    mk(new THREE.BoxGeometry(0.48, 0.52, 0.3), cloth, 0, 0.88, 0);
    mk(new THREE.SphereGeometry(0.16, 10, 8), skin, 0, 1.3, 0);
    mk(new THREE.CylinderGeometry(0.17, 0.19, 0.16, 10), steel, 0, 1.42, 0);
    mk(new THREE.BoxGeometry(0.07, 0.5, 0.42), cloth, -0.3, 0.88, 0.05);
    const arm = new THREE.Group();
    arm.position.set(0.3, 1.05, 0);
    body.add(arm);
    mk(new THREE.BoxGeometry(0.11, 0.42, 0.11), cloth, 0, -0.18, 0, arm);
    mk(new THREE.BoxGeometry(0.05, 0.05, 0.85), steel, 0, -0.36, 0.38, arm);
    v.arm = arm;
  } else {
    mk(new THREE.ConeGeometry(0.34, 1.1, 10), cloth, 0, 0.55, 0);
    mk(new THREE.SphereGeometry(0.15, 10, 8), skin, 0, 1.18, 0);
    mk(new THREE.ConeGeometry(0.2, 0.36, 10), dark, 0, 1.38, -0.02);
    const arm = new THREE.Group();
    arm.position.set(0.28, 0.95, 0.05);
    body.add(arm);
    mk(new THREE.CylinderGeometry(0.025, 0.025, 1.35, 6), mat(0x6b4a2a), 0, 0.05, 0, arm);
    v.orb = mk(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: T.glow, emissive: T.glow, emissiveIntensity: 1 }), 0, 0.78, 0, arm);
    v.arm = arm;
  }
  return v;
}

// draws a duel from snap.mid: the creeps, the towers' damage, a coloured ring under each hero of the duel
export class MidView {
  constructor(scene, stadium, fx) {
    this.scene = scene;
    this.st = stadium;
    this.fx = fx;
    this.creeps = new Map();
    this.rings = new Map();
    this.ringGeo = new THREE.RingGeometry(0.55, 0.72, 32);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.ringMat = TEAM.map(T => new THREE.MeshBasicMaterial({ color: T.glow, transparent: true, opacity: 0.75, depthWrite: false }));
  }
  sync(snap, dt, stars) {
    const M = snap.mid, seen = new Set();
    if (M)
      for (const u of M.units) {
        if (u.k === 't') {
          const tw = this.st.towers[u.tm];
          tw.whole.visible = !u.dead;
          tw.rubble.visible = u.dead;
          tw.crystal.material.emissiveIntensity = u.atk >= 0 ? 0.7 + u.atk * 2.5 : 0.7;
          tw.crystal.rotation.y += dt * 1.2;
          continue;
        }
        seen.add(u.id);
        let v = this.creeps.get(u.id);
        if (!v) {
          v = makeCreep(u.k, u.tm);
          this.scene.add(v.g);
          this.creeps.set(u.id, v);
        }
        this.updCreep(v, u, dt);
        if (u.stun && !u.dead) stars(u.x, u.y + 1.75, u.z, dt);
      }
    else
      for (const tw of this.st.towers) {
        tw.whole.visible = true;
        tw.rubble.visible = false;
      }
    for (const [id, v] of this.creeps)
      if (!seen.has(id)) {
        this.scene.remove(v.g);
        this.creeps.delete(id);
      }
    // rings under the heroes of the duel
    const rs = new Set();
    for (const h of snap.heroes) {
      if (h.tm < 0 || h.dead) continue;
      rs.add(h.id);
      let r = this.rings.get(h.id);
      if (!r) {
        r = new THREE.Mesh(this.ringGeo, this.ringMat[h.tm]);
        this.scene.add(r);
        this.rings.set(h.id, r);
      }
      r.material = this.ringMat[h.tm];
      r.position.set(h.x, (h.gy ?? h.y) + 0.06, h.z);
    }
    for (const [id, r] of this.rings)
      if (!rs.has(id)) {
        this.scene.remove(r);
        this.rings.delete(id);
      }
  }
  updCreep(v, u, dt) {
    v.g.position.set(u.x, u.y, u.z);
    v.g.rotation.set(0, u.yaw, 0);
    if (u.dead) {
      // falls over, then sinks
      const f = Math.min(1, u.deadT * 3);
      v.body.rotation.x = -f * 1.45;
      v.g.position.y = u.y - Math.max(0, u.deadT - 0.7) * 0.9;
      return;
    }
    v.body.rotation.x = 0;
    if (u.mv) v.phase += dt * 11;
    const sw = u.mv ? Math.sin(v.phase) * 0.6 : 0;
    v.legs.forEach((l, i) => (l.rotation.x = i ? -sw : sw));
    v.body.position.y = u.mv ? Math.abs(Math.sin(v.phase)) * 0.05 : 0;
    if (v.k === 'm') v.arm.rotation.x = u.atk >= 0 ? -2.2 + 2.9 * u.atk : -0.3 + sw * 0.4;
    else {
      v.arm.rotation.x = u.atk >= 0 ? -0.5 * u.atk : 0.1;
      v.orb.material.emissiveIntensity = u.atk >= 0 ? 1 + u.atk * 3 : 1;
    }
    v.mats[0].emissive.setHex(u.hit ? 0x661111 : 0);
  }
}
