// What lies on the ground (shared/drops.js), drawn as in Fortnite: the thing itself (a gem of its tier's colour that
// turns and bobs, a card, or a cube of enchanting: shared/enchant.js), a soft light under it, and a beam of light straight up in its tier's colour, the rarer
// the taller, seen from afar (no fog on it). It decides nothing: it reads sim.drops.list.
// A pool of places made once (POOL drops drawn at most: the newest), each a part that glows (glow.js root: the beam's
// core, the thing, the light under it) and a soft halo round the beam laid in the scene (a wide thing only added would
// whiten the picture with the glow). The materials are made once a tier: a drop changes only which it wears, so no
// shader is ever built in a fight. Everything is drawn far under the world in the frames of the heat (fx-parts.js).
import * as THREE from 'three';
import { LOOT } from '../shared/config/bestiary.js';
import { bright } from './glow.js';
import { HEAT, free, heat } from './fx-parts.js';
import { softDot } from './archer-fx.js';

// (the picture's own numbers, not the game's)
export const LOOK = {
  pool: 32, // drops drawn at most (the newest)
  // the beam: m tall by the drop's tier 1..5; m wide (its core, its halo); how well each is seen
  beam: { h: [0, 7, 9, 12, 16, 22], core: 0.22, halo: 0.9, see: 0.95, haloSee: 0.32 },
  thing: { gem: 0.2, card: [0.3, 0.42], cube: 0.22, up: 0.5, bob: 0.08, beat: 3, spin: 1.8 }, // m: a gem's size, a card's, a cube's edge; m over the ground, m up and down, rad/s
  base: { size: 1.3, up: 0.12, see: 0.7 }, // the soft light under it: m across, m over the ground
};
const TIERS = [1, 2, 3, 4, 5];

// a beam's picture: bright along its middle, fading to its sides and up its height (its foot the brightest)
function beamPic() {
  const w = 16, h = 64, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const across = Math.max(0, 1 - Math.abs(x / (w - 1) - 0.5) * 2) ** 1.6, up = (1 - y / (h - 1)) ** 1.3;
      data.set([255, 255, 255, Math.round(255 * across * up)], (y * w + x) * 4);
    }
  const tex = new THREE.DataTexture(data, w, h);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
const strip = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0); // (a unit square standing on its lower edge)

export class DropsView {
  /** @param {THREE.Object3D} root  what glows (glow.js root) @param {THREE.Object3D} scene */
  constructor(root, scene) {
    const pic = beamPic(), dot = softDot(), L = LOOK;
    const C = LOOT.colors, color = t => new THREE.Color(C[t]);
    const beamMat = (t, see) => new THREE.MeshBasicMaterial({ map: pic, color: bright(C[t]), transparent: true, opacity: see, depthWrite: false, side: THREE.DoubleSide, fog: false });
    /** The materials of a tier (1..5). */
    this.mats = TIERS.map(t => ({
      core: beamMat(t, L.beam.see), halo: beamMat(t, L.beam.haloSee),
      gem: new THREE.MeshBasicMaterial({ color: bright(C[t]) }),
      card: new THREE.MeshBasicMaterial({ color: color(t).lerp(new THREE.Color(0xffffff), 0.35), side: THREE.DoubleSide }),
      base: new THREE.SpriteMaterial({ map: dot, color: color(t), transparent: true, opacity: L.base.see, depthWrite: false, blending: THREE.AdditiveBlending }),
    }));
    const gemShape = new THREE.OctahedronGeometry(L.thing.gem), cardShape = new THREE.PlaneGeometry(L.thing.card[0], L.thing.card[1]), cubeShape = new THREE.BoxGeometry(L.thing.cube, L.thing.cube, L.thing.cube);
    const m = this.mats[0];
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
    /** The places of the pool. @type {{lit:THREE.Group, soft:THREE.Group, core:THREE.Group, halo:THREE.Group, gem:THREE.Mesh, card:THREE.Mesh, cube:THREE.Mesh, base:THREE.Sprite}[]} */
    this.slots = [];
    for (let i = 0; i < L.pool; i++) {
      const core = cross(m.core, L.beam.core), halo = cross(m.halo, L.beam.halo), gem = new THREE.Mesh(gemShape, m.gem), card = new THREE.Mesh(cardShape, m.card), cube = new THREE.Mesh(cubeShape, m.gem), base = new THREE.Sprite(m.base);
      base.scale.setScalar(L.base.size);
      base.position.y = L.base.up;
      const lit = new THREE.Group().add(core, gem, card, cube, base), soft = new THREE.Group().add(halo);
      root.add(free(lit));
      scene.add(free(soft));
      lit.visible = soft.visible = false;
      this.slots.push({ lit, soft, core, halo, gem, card, cube, base });
    }
    this.free = [...this.slots].reverse(); // the places not in use
    /** A drop's number → its place. @type {Map<number, typeof this.slots[number]>} */
    this.of = new Map();
    this.warm = HEAT.frames; // frames left in which everything here is given to the video card (fx-parts.js HEAT)
    // (each tier's materials worn once in the heat: one place a tier, the gem in some, the card in the others)
    this.things = this.slots.flatMap(s => [s.lit, s.soft]);
    TIERS.forEach((t, i) => this.dress(this.slots[i], { what: i % 2 ? 'card' : 'item', tier: t }));
    TIERS.forEach((t, i) => this.dress(this.slots[TIERS.length + i], { what: i % 2 ? 'item' : 'card', tier: t }));
    TIERS.forEach((t, i) => this.dress(this.slots[2 * TIERS.length + i], { what: 'cube', tier: t })); // (the cube's shape too)
  }

  // a place is made to show a drop: its tier's materials, a gem, a card or a cube, its beam's height
  /** @param {{what:string, tier:number}} d */
  dress(s, d) {
    const M = this.mats[d.tier - 1], card = d.what === 'card';
    for (const o of s.core.children) /** @type {THREE.Mesh} */ (o).material = M.core;
    for (const o of s.halo.children) /** @type {THREE.Mesh} */ (o).material = M.halo;
    s.gem.material = s.cube.material = M.gem;
    s.card.material = M.card;
    s.base.material = M.base;
    s.gem.visible = d.what === 'item';
    s.cube.visible = d.what === 'cube';
    s.card.visible = card;
    s.core.scale.y = s.halo.scale.y = LOOK.beam.h[d.tier];
  }

  /**
   * @param {import('../shared/sim.js').Sim} sim
   * @param {number} t  s of the page's clock (the turning and bobbing)
   */
  update(sim, t) {
    if (this.warm > 0) return void heat(this.things, --this.warm > 0);
    const list = sim.drops.list, from = Math.max(0, list.length - LOOK.pool), T = LOOK.thing, live = new Set();
    for (let i = from; i < list.length; i++) {
      const d = list[i];
      live.add(d.id);
      let s = this.of.get(d.id);
      if (!s) {
        s = this.free.pop();
        if (!s) continue;
        this.of.set(d.id, s);
        this.dress(s, d);
        s.lit.visible = s.soft.visible = true;
      }
      s.lit.position.set(d.x, d.y, d.z);
      s.soft.position.set(d.x, d.y, d.z);
      const up = T.up + Math.sin(t * T.beat + d.id) * T.bob;
      s.gem.position.y = s.card.position.y = s.cube.position.y = up;
      s.gem.rotation.y = s.card.rotation.y = t * T.spin + d.id;
      s.cube.rotation.set(0.6, t * T.spin + d.id, 0.6); // (on a corner: a cube, not a box)
      s.core.rotation.y = s.halo.rotation.y = t * 0.3;
    }
    for (const [id, s] of this.of)
      if (!live.has(id)) {
        s.lit.visible = s.soft.visible = false;
        this.of.delete(id);
        this.free.push(s);
      }
  }
}
