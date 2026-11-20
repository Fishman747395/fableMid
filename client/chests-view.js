// The chests of the island (shared/chests.js), drawn: a small wooden chest of the kit (assets/models/prop/chest.glb:
// tools/blender/chest.py), its iron painted by its rarity, a soft light and a few glints over it while it is shut, so
// that it is seen from some thirty metres (the glints are drawn over the picture, not added to it: light only added
// is lost on a meadow at noon). Opened (the Sim's word: the event `chest`), its lid swings back, a beam of
// light of its rarity's colour stands up out of it, and what was in it bursts out as lights that fall round it and
// then fly to her: gold ones for the experience, one of its own colour for each thing. Then the chest sinks away.
// It decides nothing: it reads sim.chests.list and sim.events.
// A pool of places made once; every material is made once a rarity and a place only changes which it wears, so no
// shader is built when a chest opens; everything is drawn far under the world in the frames of the heat
// (fx-parts.js), again when the model has come. What glows is in glow.js's root; the wide halo of the beam lies in
// the scene (a wide thing only added would whiten the picture). No light of its own: a real light makes every shader dearer.
import * as THREE from 'three';
import { LOOT } from '../shared/config/bestiary.js';
import { CHESTS } from '../shared/config/chests.js';
import { bright } from './glow.js';
import { HEAT, free, heat } from './fx-parts.js';
import { softDot } from './archer-fx.js';
import { stream, PRIO } from './stream-loader.js';

// (the picture's own numbers, not the game's)
export const LOOK = {
  file: 'assets/models/prop/chest.glb',
  pool: 6, // chests drawn at most (those in her sight, and one or two still opening)
  size: 1.3, // times the model (a metre long): over the meadow's grass
  metal: [0xb9bec9, 0x58c878, 0x4a9cff, 0xffc93a], // the iron's paint by rarity (times its picture)
  lid: { time: 0.32, turn: 1.95 }, // s the lid takes to swing back; rad
  stay: 2.6, sink: 0.4, // s an opened chest stays; s it then takes to sink away
  // the light over a shut chest: m across by rarity, m over the ground, how well it is seen (it beats a little)
  shine: { size: [1.2, 1.4, 1.7, 2.4], up: 0.75, see: [0.4, 0.5, 0.6, 0.8], beat: 1.7 },
  // its twinkles: how many, m from its middle, m over the ground (from, to), m across (from, to), beats a second
  twinkle: { n: 3, r: 0.75, up: [0.7, 1.7], size: [0.12, 0.85], beat: 0.9, pale: 0.6, near: 12, grow: 4 }, // pale: how much of white is in a glint's colour; from `near` m off the camera a glint grows with the distance (it keeps its size on the screen), `grow` times at most
  // the beam of an opening: m tall by rarity; m wide (its core, its halo); s it rises, stands, goes out
  beam: { h: [6, 8, 11, 16], core: 0.34, halo: 1.5, rise: 0.16, hold: 1.2, fade: 0.7, see: 0.95, haloSee: 0.3 },
  // the burst: lights at most; gold ones for the experience; s between two leaving the chest; s a light flies out and
  // falls, s it then takes to her; m/s out (from, to) and up (from, to); its weight, m/s²; m across (gold, a thing's);
  // m over her feet it flies to
  burst: { n: 32, coins: 9, each: 0.05, fall: 0.7, home: 0.42, out: [1.4, 3.6], up: [5, 8], g: 15, size: 0.34, big: 0.62, to: 1.1 },
  gold: 0xffd24a,
};
const RARE = [0, 1, 2, 3], TINTS = [...LOOT.colors.slice(1), '#ffd24a']; // (a light's paints: a thing's five colours, and gold)
const GOLD = TINTS.length - 1;
const ease = t => 1 - (1 - t) * (1 - t);
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

// a beam's picture: bright along its middle, fading to its sides and up its height (its foot the brightest)
function beamPic() {
  const w = 16, h = 64, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const across = Math.max(0, 1 - Math.abs(x / (w - 1) - 0.5) * 2) ** 1.6, up = (1 - y / (h - 1)) ** 1.2;
      data.set([255, 255, 255, Math.round(255 * across * up)], (y * w + x) * 4);
    }
  const tex = new THREE.DataTexture(data, w, h);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
const strip = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0); // (a unit square standing on its lower edge)
// a glint's picture: a star of four thin rays with a bright middle
function starPic() {
  const n = 64, data = new Uint8Array(n * n * 4), ray = (a, b) => Math.max(0, 1 - a) ** 2 * Math.max(0, 1 - b * 9);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = Math.abs(x / (n - 1) - 0.5) * 2, v = Math.abs(y / (n - 1) - 0.5) * 2, core = Math.max(0, 1 - Math.hypot(u, v) * 3.2) ** 1.5;
      data.set([255, 255, 255, Math.round(255 * Math.min(1, Math.max(ray(u, v), ray(v, u)) + core))], (y * n + x) * 4);
    }
  const tex = new THREE.DataTexture(data, n, n);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export class ChestsView {
  /** @param {THREE.Object3D} root  what glows (glow.js root) @param {THREE.Object3D} scene @param {import('../shared/sim.js').Sim} sim */
  constructor(root, scene, sim) {
    const L = LOOK, pic = beamPic(), dot = softDot(), star = starPic(), C = RARE.map(r => LOOT.colors[CHESTS.paint[r]]);
    const beamMat = (c, see) => new THREE.MeshBasicMaterial({ map: pic, color: bright(c), transparent: true, opacity: see, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const dotMat = (c, see) => new THREE.SpriteMaterial({ map: dot, color: bright(c), transparent: true, opacity: see, depthWrite: false, blending: THREE.AdditiveBlending });
    const glint = c => new THREE.SpriteMaterial({ map: star, color: new THREE.Color(c).lerp(new THREE.Color(0xffffff), L.twinkle.pale), transparent: true, depthWrite: false, fog: false });
    /** The materials of a rarity (0..3); the iron's are made when the model has come. */
    this.mats = RARE.map(r => ({ core: beamMat(C[r], L.beam.see), halo: beamMat(C[r], L.beam.haloSee), shine: dotMat(C[r], L.shine.see[r]), twinkle: glint(C[r]), metal: /** @type {THREE.Material | null} */ (null) }));
    /** A burst's lights by their paint: a thing's five colours, and gold. */
    this.tints = TINTS.map(c => dotMat(c, 1));
    const cross = (mat, wide) => {
      const g = new THREE.Group();
      for (const turn of [0, Math.PI / 2]) {
        const s = new THREE.Mesh(strip, mat);
        s.rotation.y = turn;
        s.renderOrder = 2;
        g.add(s);
      }
      g.scale.set(wide, 1, wide);
      return g;
    };
    this.scene = scene;
    /** The places of the pool. body: the chest itself (the scene's); lit: what glows of it; soft: its beam's halo (the scene's). */
    this.slots = Array.from({ length: L.pool }, () => {
      const M = this.mats[0], body = new THREE.Group(), core = cross(M.core, L.beam.core), halo = cross(M.halo, L.beam.halo), shine = new THREE.Sprite(M.shine);
      const twinkles = Array.from({ length: L.twinkle.n }, () => new THREE.Sprite(M.twinkle));
      const lit = new THREE.Group().add(core, shine, ...twinkles), soft = new THREE.Group().add(halo);
      shine.position.y = L.shine.up;
      scene.add(free(body), free(soft));
      root.add(free(lit));
      body.visible = lit.visible = soft.visible = false;
      return { body, lit, soft, core, halo, shine, twinkles, lid: /** @type {THREE.Object3D | null} */ (null), metal: /** @type {THREE.Mesh[]} */ ([]), id: 0, rare: 0, open: -1, x: 0, y: 0, z: 0 };
    });
    this.free = [...this.slots].reverse(); // the places not in use
    /** A chest's number → its place. @type {Map<number, typeof this.slots[number]>} */
    this.of = new Map();
    /** The lights of the bursts: a sprite each; t: s since it left the chest (under 0: it waits its turn; none: Infinity). */
    this.lights = Array.from({ length: L.burst.n }, () => {
      const sprite = new THREE.Sprite(this.tints[GOLD]);
      root.add(free(sprite));
      sprite.visible = false;
      return { sprite, t: Infinity, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, hx: 0, hy: 0, hz: 0 };
    });
    this.things = [...this.slots.flatMap(s => [s.body, s.lit, s.soft]), ...this.lights.map(l => l.sprite)];
    this.warm = HEAT.frames; // frames left in which everything here is given to the video card (fx-parts.js HEAT)
    this.seen = sim.told; // the number of the last event looked at
    this.ready = false; // has the model come
    // (each rarity's materials and each paint of a light worn once in the heat)
    this.slots.forEach((s, i) => this.wear(s, i % RARE.length));
    this.lights.forEach((l, i) => (l.sprite.material = this.tints[i % TINTS.length]));
    this.coming = stream.glb(L.file, PRIO.land).then(g => this.model(g.scene), e => console.warn('the chest\'s model did not load:', e && e.message));
  }

  // The model has come: its two parts (`base`, `lid`: the lid's place is its hinge), each of wood and iron, are made
  // for every place of the pool; the iron's paint is one material a rarity. Then everything is heated again.
  model(from) {
    const L = LOOK, parts = ['base', 'lid'].map(name => from.getObjectByName(name)), meshes = o => /** @type {THREE.Mesh[]} */ (o.isMesh ? [o] : o.children.filter(c => c.isMesh));
    if (parts.some(p => !p)) return void console.warn('the chest\'s model has no base or no lid');
    const picOf = name => /** @type {THREE.MeshStandardMaterial} */ (parts.flatMap(meshes).map(m => m.material).find(m => /** @type {THREE.Material} */ (m).name === name)).map;
    const wood = new THREE.MeshLambertMaterial({ map: picOf('wood') });
    RARE.forEach(r => (this.mats[r].metal = new THREE.MeshLambertMaterial({ map: picOf('metal'), color: L.metal[r] })));
    for (const s of this.slots) {
      for (const [i, part] of parts.entries()) {
        const g = new THREE.Group();
        g.position.copy(part.position);
        for (const m of meshes(part)) {
          const iron = /** @type {THREE.Material} */ (m.material).name === 'metal', mesh = new THREE.Mesh(m.geometry, iron ? /** @type {THREE.Material} */ (this.mats[s.rare].metal) : wood);
          mesh.castShadow = mesh.receiveShadow = true;
          if (iron) s.metal.push(mesh);
          g.add(mesh);
        }
        if (i === 1) s.lid = g;
        s.body.add(g);
      }
      free(s.body);
    }
    this.ready = true;
    this.warm = HEAT.frames;
  }

  // a place wears a rarity: its iron, its light, its beam
  wear(s, rare) {
    const M = this.mats[rare], L = LOOK;
    s.rare = rare;
    for (const m of s.metal) m.material = /** @type {THREE.Material} */ (M.metal);
    for (const o of s.core.children) /** @type {THREE.Mesh} */ (o).material = M.core;
    for (const o of s.halo.children) /** @type {THREE.Mesh} */ (o).material = M.halo;
    s.shine.material = M.shine;
    s.shine.scale.setScalar(L.shine.size[rare]);
    for (const t of s.twinkles) t.material = M.twinkle;
  }

  // a place is given to a chest, shut
  /** @param {{id:number, x:number, y:number, z:number, yaw?:number, rare:number}} c */
  take(c) {
    const s = this.free.pop();
    if (!s) return null;
    this.of.set(c.id, s);
    Object.assign(s, { id: c.id, open: -1, x: c.x, y: c.y, z: c.z });
    this.wear(s, c.rare);
    for (const o of [s.body, s.lit, s.soft]) o.position.set(c.x, c.y, c.z);
    s.body.rotation.y = c.yaw || 0;
    s.body.scale.setScalar(LOOK.size);
    if (s.lid) s.lid.rotation.x = 0;
    s.body.visible = s.lit.visible = true;
    s.soft.visible = s.core.visible = false;
    return s;
  }

  release(s) {
    s.body.visible = s.lit.visible = s.soft.visible = false;
    this.of.delete(s.id);
    this.free.push(s);
  }

  // A chest was opened: its place opens (a chest not drawn, the pool full: taken from the one opened longest), and
  // its lights are made ready: gold ones for the experience, a bigger one of its colour for each thing
  /** @param {{id:number, rare:number, x:number, y:number, z:number, got:import('../shared/chests.js').Got[]}} e */
  opened(e) {
    let s = this.of.get(e.id);
    if (!s && !this.free.length) {
      const old = this.slots.filter(o => o.open >= 0).sort((a, b) => b.open - a.open)[0];
      if (old) this.release(old);
    }
    if (!s) s = this.take(e);
    if (!s) return;
    s.open = 0;
    const B = LOOK.burst, paints = [];
    for (const g of e.got) g.what === 'xp' ? paints.push(...Array(B.coins).fill(GOLD)) : paints.push(g.tier - 1);
    paints.sort((a, b) => (a === GOLD ? 0 : 1) - (b === GOLD ? 0 : 1)); // (the gold first, the things after: seen apart)
    paints.slice(0, B.n).forEach((paint, i) => {
      const l = this.lights.find(o => o.t === Infinity) || this.lights[i % this.lights.length];
      // (each its own way round the chest: by its place in the burst, no luck)
      const a = i * 2.399963, k = (i * 0.618034) % 1, out = B.out[0] + (B.out[1] - B.out[0]) * k;
      Object.assign(l, { t: -LOOK.lid.time * 0.6 - i * B.each, x: e.x, y: e.y + 0.45 * LOOK.size, z: e.z, vx: Math.sin(a) * out, vy: B.up[0] + (B.up[1] - B.up[0]) * ((i * 0.381966) % 1), vz: Math.cos(a) * out, size: paint === GOLD ? B.size : B.big });
      l.sprite.material = this.tints[paint];
    });
  }

  /**
   * @param {import('../shared/sim.js').Sim} sim
   * @param {{x:number, y:number, z:number}} feet  where she is drawn @param {{x:number, y:number, z:number}} eye  the camera @param {number} dt  s of the frame
   * @param {number} t  s of the page's clock (the twinkles)
   */
  update(sim, feet, eye, dt, t) {
    if (this.warm > 0) {
      heat(this.things, --this.warm > 0);
      if (!this.warm) for (const s of [...this.of.values()]) this.release(s); // (the heat moved and hid them: the chests in her sight take their places anew)
      return;
    }
    for (const e of sim.events) if (e.n > this.seen && e.kind === 'chest') this.opened(/** @type {any} */ (e));
    this.seen = sim.told;
    const L = LOOK, live = new Set();
    for (const c of sim.chests.list) (live.add(c.id), this.of.has(c.id) || this.take(c));
    for (const s of [...this.of.values()]) {
      if (s.open < 0) {
        if (!live.has(s.id)) this.release(s); // (moved on, or out of her sight)
        else this.twinkle(s, t, eye);
        continue;
      }
      // open: the lid back, the beam up, standing, out; then the chest sinks away
      s.open += dt;
      const o = s.open, B = L.beam, k = ease(clamp01(o / L.lid.time)), end = L.stay + L.sink;
      if (s.lid) s.lid.rotation.x = -L.lid.turn * k;
      const up = clamp01(o / B.rise), gone = clamp01((o - B.rise - B.hold) / B.fade), h = B.h[s.rare] * ease(up) * (1 - gone * 0.4), wide = 1 - gone;
      s.core.visible = s.soft.visible = gone < 1;
      s.core.scale.set(B.core * wide, h, B.core * wide);
      s.halo.scale.set(B.halo * wide, h, B.halo * wide);
      s.core.rotation.y = s.halo.rotation.y = t * 0.6;
      s.shine.scale.setScalar(L.shine.size[s.rare] * (1 + 1.2 * (1 - gone)) * (1 - clamp01((o - L.stay) / L.sink)));
      for (const w of s.twinkles) w.visible = false;
      if (o > L.stay) s.body.scale.setScalar(Math.max(0.001, L.size * (1 - clamp01((o - L.stay) / L.sink))));
      if (o >= end) this.release(s);
    }
    this.fly(feet, dt);
  }

  // a shut chest: its light beats, its glints come and go round it, each in its turn; from afar they are drawn bigger
  twinkle(s, t, eye) {
    const T = LOOK.twinkle, S = LOOK.shine, far = Math.min(T.grow, Math.max(1, Math.hypot(eye.x - s.x, eye.y - s.y, eye.z - s.z) / T.near));
    s.shine.scale.setScalar(S.size[s.rare] * (1 + 0.12 * Math.sin(t * S.beat + s.id)));
    s.twinkles.forEach((w, i) => {
      const ph = (t * T.beat + i / T.n + (s.id % 7) / 7) % 1, turn = Math.floor(t * T.beat + i / T.n) * 2.4 + i * 2.1 + s.id, glint = Math.sin(ph * Math.PI);
      w.visible = true;
      w.position.set(Math.sin(turn) * T.r, T.up[0] + (T.up[1] - T.up[0]) * ((turn * 0.37) % 1 + ph * 0.25) * 0.8, Math.cos(turn) * T.r);
      w.scale.setScalar((T.size[0] + (T.size[1] - T.size[0]) * glint * glint) * far);
    });
  }

  // the lights of the bursts: out of the chest and down by their weight, then to her
  fly(feet, dt) {
    const B = LOOK.burst;
    for (const l of this.lights) {
      if (l.t === Infinity) continue;
      l.t += dt;
      const S = l.sprite;
      if (l.t < 0) continue;
      if (l.t >= B.fall + B.home) {
        l.t = Infinity;
        S.visible = false;
        continue;
      }
      if (l.t < B.fall) {
        l.x += l.vx * dt;
        l.y += l.vy * dt;
        l.z += l.vz * dt;
        l.vy -= B.g * dt;
        Object.assign(l, { hx: l.x, hy: l.y, hz: l.z });
        S.position.set(l.x, l.y, l.z);
        S.scale.setScalar(l.size);
      } else {
        const k = (l.t - B.fall) / B.home, e = k * k;
        S.position.set(l.hx + (feet.x - l.hx) * e, l.hy + (feet.y + B.to - l.hy) * e, l.hz + (feet.z - l.hz) * e);
        S.scale.setScalar(l.size * (1 - 0.6 * e));
      }
      S.visible = true;
    }
  }
}
