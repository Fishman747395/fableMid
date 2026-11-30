// What lies on the ground (shared/drops.js), drawn as in Fortnite: the thing bursts out of the body in an arc
// (DROPS.fly s, from the drop's ox, oy, oz to where it lies), then lies there turning and bobbing as a shape of its own
// slot's and rarity's model (item-models.js: carved metal lit as the world is, its heart among what glows; until its
// file has come, a plain shape of its slot: a blade, a helmet, armour, boots, a ring, an amulet), a
// card, or a cube of enchanting (shared/enchant.js); a soft light under it, a beam of light straight up in its tier's
// colour that shoots up as it lands, the rarer the taller, seen from afar (no fog on it); and, when she is near, its name
// over it in its tier's colour. It decides nothing: it reads sim.drops.list.
// A pool of places made once (POOL drops drawn at most: the newest), each a part that glows (glow.js root: the beam's
// core, the card, the cube, the light under it) and a part laid in the scene and lit as the world is (the beam's soft
// halo: a wide thing only added would whiten the picture with the glow; the thing's shape: light added to it would hide
// its form). The materials are made once a tier: a drop changes only which it wears, so no shader is ever built in a
// fight. Everything is drawn far under the world in the frames of the heat (fx-parts.js), every tier's and shape's.
import * as THREE from 'three';
import { LOOT, DROPS, SPECIES } from '../shared/config/bestiary.js';
import { TICK } from '../shared/config/core.js';
import { itemName } from '../shared/loot.js';
import { bright } from './glow.js';
import { HEAT, free, heat } from './fx-parts.js';
import { softDot } from './archer-fx.js';

// (the picture's own numbers, not the game's)
export const LOOK = {
  pool: 32, // drops drawn at most (the newest)
  // the beam: m tall by the drop's tier 1..5; m wide (its core, its halo); how well each is seen; s it takes to shoot up once landed
  beam: { h: [0, 7, 9, 12, 16, 22], core: 0.22, halo: 0.9, see: 0.95, haloSee: 0.32, grow: 0.25 },
  thing: { size: 2.4, card: [0.3, 0.42], cube: 0.22, up: 0.9, bob: 0.08, beat: 3, spin: 1.8 }, // a shape's scale ×; m: a card's size, a cube's edge; m over the ground, m up and down, rad/s
  arc: { h: 2.2, tumble: 11 }, // m its arc rises over the straight line from the body; rad/s it tumbles in the air
  base: { size: 1.3, up: 0.12, see: 0.7 }, // the soft light under it: m across, m over the ground
  model: { size: [1.8, 1.05, 1.2, 1.0, 0.85, 1.1], lean: [0.35, 0, 0, 0, 0, 0] }, // a thing's model, by its slot: m its longest side as it lies (bigger than in the hand: read from afar), rad it leans
  shape: { metal: 0.25, rough: 0.45, glow: 0.35 }, // the shapes' paint: their tier's colour, a little of it their own light (seen in the shade)
  name: { near: 7, most: 4, up: 0.75, letter: 7.5, line: 18 }, // m from her within which its name shows over it; names at most; m over the thing; px a letter and a line of its words (a name lifted over a nearer one's)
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

// The shapes of the six slots (config/bestiary.js SLOTS: blade, helmet, armour, boots, ring, amulet), m, their middle at
// their origin, about half a metre tall: plain stand-ins that say what a thing is at a glance.
const part = (geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const SHAPES = [
  // a blade: its edge, its guard, its grip, its pommel; a little aslant
  () => [part(new THREE.BoxGeometry(0.07, 0.5, 0.02), 0, 0.1), part(new THREE.ConeGeometry(0.035, 0.08, 4), 0, 0.39, 0, 0, Math.PI / 4), part(new THREE.BoxGeometry(0.22, 0.04, 0.05), 0, -0.17), part(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 8), 0, -0.26), part(new THREE.SphereGeometry(0.035, 10, 8), 0, -0.35)].map(g => g.rotateZ(0.35)),
  // a helmet: its dome, its rim, its nose guard, its crest
  () => [part(new THREE.SphereGeometry(0.2, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), 0, -0.06), part(new THREE.CylinderGeometry(0.215, 0.215, 0.05, 18), 0, -0.07), part(new THREE.BoxGeometry(0.035, 0.14, 0.03), 0, -0.13, 0.2), part(new THREE.BoxGeometry(0.03, 0.08, 0.3), 0, 0.15)],
  // armour: a chest wider at the shoulders, two pauldrons
  () => [part(new THREE.CylinderGeometry(0.17, 0.13, 0.38, 14), 0, -0.03), part(new THREE.SphereGeometry(0.09, 12, 8), 0.17, 0.13), part(new THREE.SphereGeometry(0.09, 12, 8), -0.17, 0.13)],
  // boots: a pair, each a shaft and a foot
  () => [-0.08, 0.08].flatMap(x => [part(new THREE.BoxGeometry(0.11, 0.24, 0.12), x, 0.03, -0.03), part(new THREE.BoxGeometry(0.11, 0.08, 0.22), x, -0.12, 0.02)]),
  // a ring: its band standing up, a gem on it
  () => [part(new THREE.TorusGeometry(0.15, 0.035, 10, 24), 0, -0.04), part(new THREE.OctahedronGeometry(0.075), 0, 0.15)],
  // an amulet: its chain, its frame, its stone
  () => [part(new THREE.TorusGeometry(0.17, 0.01, 6, 28), 0, 0.12), part(new THREE.TorusGeometry(0.1, 0.022, 8, 20), 0, -0.08), part(new THREE.OctahedronGeometry(0.075), 0, -0.08)],
];

/** The words over a drop: a thing's name, a card's, a cube's (the page turns them into English: i18n.js). */
const nameOf = d => (d.what === 'item' ? itemName(d.item) : d.what === 'card' ? `Карта приручения: ${SPECIES[d.kind].name}` : `Куб заточки · ${LOOT.tiers[d.tier]}`);

export class DropsView {
  /** @param {THREE.Object3D} root  what glows (glow.js root) @param {THREE.Object3D} scene @param {HTMLElement | null} [hud]  where the names go */
  constructor(root, scene, hud = null) {
    this.root = root;
    this.scene = scene;
    /** The things' models, once they have come (`useModels`); until then a thing is its plain shape. @type {import('./item-models.js').ItemModels | null} */
    this.models = null;
    /** The stand-ins of the models' two shaders, in the frames they are given to the video card. @type {{things:THREE.Object3D[], left:number} | null} */
    this.late = null;
    const pic = beamPic(), dot = softDot(), L = LOOK;
    const C = LOOT.colors, color = t => new THREE.Color(C[t]);
    const beamMat = (t, see) => new THREE.MeshBasicMaterial({ map: pic, color: bright(C[t]), transparent: true, opacity: see, depthWrite: false, side: THREE.DoubleSide, fog: false });
    /** The materials of a tier (1..5). */
    this.mats = TIERS.map(t => ({
      core: beamMat(t, L.beam.see), halo: beamMat(t, L.beam.haloSee),
      gem: new THREE.MeshBasicMaterial({ color: bright(C[t]) }),
      card: new THREE.MeshBasicMaterial({ color: color(t).lerp(new THREE.Color(0xffffff), 0.35), side: THREE.DoubleSide }),
      base: new THREE.SpriteMaterial({ map: dot, color: color(t), transparent: true, opacity: L.base.see, depthWrite: false, blending: THREE.AdditiveBlending }),
      shape: new THREE.MeshStandardMaterial({ color: color(t), metalness: L.shape.metal, roughness: L.shape.rough, emissive: color(t), emissiveIntensity: L.shape.glow }),
    }));
    const shapeGeos = SHAPES.map(make => make()), cardShape = new THREE.PlaneGeometry(L.thing.card[0], L.thing.card[1]), cubeShape = new THREE.BoxGeometry(L.thing.cube, L.thing.cube, L.thing.cube);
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
    /** The places of the pool. @type {{lit:THREE.Group, soft:THREE.Group, core:THREE.Group, halo:THREE.Group, card:THREE.Mesh, cube:THREE.Mesh, base:THREE.Sprite, shapes:THREE.Group[], tag:HTMLElement | null, body:THREE.Mesh, heart:THREE.Mesh, model:any}[]} */
    this.slots = [];
    for (let i = 0; i < L.pool; i++) {
      const core = cross(m.core, L.beam.core), halo = cross(m.halo, L.beam.halo), card = new THREE.Mesh(cardShape, m.card), cube = new THREE.Mesh(cubeShape, m.gem), base = new THREE.Sprite(m.base);
      const shapes = shapeGeos.map(geos => {
        const g = new THREE.Group();
        for (const geo of geos) g.add(new THREE.Mesh(geo, m.shape));
        g.scale.setScalar(L.thing.size);
        return g;
      });
      base.scale.setScalar(L.base.size);
      base.position.y = L.base.up;
      const lit = new THREE.Group().add(core, card, cube, base), soft = new THREE.Group().add(halo, ...shapes);
      root.add(free(lit));
      scene.add(free(soft));
      lit.visible = soft.visible = false;
      let tag = null;
      if (hud) {
        tag = document.createElement('div');
        tag.className = 'dropname';
        tag.hidden = true;
        hud.append(tag);
      }
      this.slots.push({ lit, soft, core, halo, card, cube, base, shapes, tag, body: /** @type {any} */ (null), heart: /** @type {any} */ (null), model: /** @type {import('./item-models.js').ItemModel | null} */ (null) });
    }
    this.free = [...this.slots].reverse(); // the places not in use
    /** A drop's number → its place. @type {Map<number, typeof this.slots[number]>} */
    this.of = new Map();
    this.p = new THREE.Vector3(); // (a name's place, projected to the screen)
    this.warm = HEAT.frames; // frames left in which everything here is given to the video card (fx-parts.js HEAT)
    // (each tier's materials and each slot's shape worn once in the heat)
    this.things = this.slots.flatMap(s => [s.lit, s.soft]);
    let k = 0;
    for (let slot = 0; slot < SHAPES.length; slot++) this.dress(this.slots[k++], { what: 'item', tier: TIERS[slot % TIERS.length], item: /** @type {any} */ ({ slot }) });
    for (const t of TIERS) this.dress(this.slots[k++], { what: 'item', tier: t, item: /** @type {any} */ ({ slot: t % SHAPES.length }) });
    for (const t of TIERS) this.dress(this.slots[k++], { what: 'card', tier: t });
    for (const t of TIERS) this.dress(this.slots[k++], { what: 'cube', tier: t });
  }

  /**
   * The things' models have come (things.js, after the page's start): every place gets a body, lit as the world is,
   * and a heart, among what glows; they wear the stand-ins of the models' two recipes (item-models.js `warm`) until a
   * drop's model is put on, and one pair of stand-ins is drawn far under the world for the frames of the heat: the two
   * shaders are built then, not when the first thing falls.
   * @param {import('./item-models.js').ItemModels} models @param {() => THREE.Mesh[]} warm
   */
  useModels(models, warm) {
    this.models = models;
    for (const s of this.slots) {
      [s.body, s.heart] = warm();
      s.body.visible = s.heart.visible = false;
      s.soft.add(free(s.body));
      s.lit.add(free(s.heart));
    }
    const [body, heart] = warm();
    this.scene.add(free(body));
    this.root.add(free(heart));
    this.late = { things: [body, heart], left: HEAT.frames };
  }

  // a place is made to show a drop: its tier's materials, its slot's shape, a card or a cube, its beam's height
  /** @param {{what:string, tier:number, item?:{slot:number}}} d */
  dress(s, d) {
    const M = this.mats[d.tier - 1];
    for (const o of s.core.children) /** @type {THREE.Mesh} */ (o).material = M.core;
    for (const o of s.halo.children) /** @type {THREE.Mesh} */ (o).material = M.halo;
    s.cube.material = M.gem;
    s.card.material = M.card;
    s.base.material = M.base;
    s.shapes.forEach((g, slot) => {
      g.visible = d.what === 'item' && !!d.item && d.item.slot === slot;
      if (g.visible) for (const o of g.children) /** @type {THREE.Mesh} */ (o).material = M.shape;
    });
    s.cube.visible = d.what === 'cube';
    s.card.visible = d.what === 'card';
    s.core.scale.y = s.halo.scale.y = LOOK.beam.h[d.tier];
    s.model = null;
    if (s.body) s.body.visible = s.heart.visible = false; // (its model is put on by update: the heat's dressing asks for no file)
  }

  // a thing's model is put on its place in the stead of its plain shape, if it has come (asked every frame: that
  // also says it is in use)
  /** @param {{tier:number, item:{slot:number}}} d */
  wear(s, d) {
    const m = this.models ? this.models.get(d.tier, d.item.slot) : null;
    if (!m || m === s.model) return;
    s.model = m;
    s.shapes[d.item.slot].visible = false;
    for (const [o, part] of [[s.body, m.body], [s.heart, m.heart]]) {
      o.visible = !!part;
      if (!part) continue;
      o.geometry = part.geo;
      o.material = part.mat;
      o.scale.setScalar(LOOK.model.size[d.item.slot] / m.size);
    }
  }

  /**
   * @param {import('../shared/sim.js').Sim} sim
   * @param {number} t  s of the page's clock (the turning and bobbing)
   * @param {THREE.Camera} [camera]  (the names are put on the screen by it)
   */
  update(sim, t, camera) {
    if (this.warm > 0) return void heat(this.things, --this.warm > 0);
    if (this.late) {
      heat(this.late.things, --this.late.left > 0);
      if (this.late.left <= 0) this.late = null;
    }
    const list = sim.drops.list, from = Math.max(0, list.length - LOOK.pool), T = LOOK.thing, A = LOOK.arc, live = new Set(), fly = DROPS.fly / TICK;
    const h = sim.hero, near = [];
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
      if (d.what === 'item') this.wear(s, /** @type {any} */ (d));
      s.lit.position.set(d.x, d.y, d.z);
      s.soft.position.set(d.x, d.y, d.z);
      // its arc: from the body's middle to where it lies, high over the straight line; then it rests, turning and bobbing
      const k = Math.min(1, (sim.tick - d.at) / fly), rest = 1 - k, lift = 4 * A.h * k * rest;
      const ox = (d.ox - d.x) * rest, oz = (d.oz - d.z) * rest, oy = (d.oy - d.y) * rest + T.up * k + lift + (k < 1 ? 0 : Math.sin(t * T.beat + d.id) * T.bob);
      const turn = t * T.spin + d.id, tumble = k < 1 ? t * A.tumble : 0;
      for (const o of [s.card, s.cube, ...s.shapes]) o.position.set(ox, oy, oz);
      for (const g of s.shapes) g.rotation.set(tumble, turn, 0);
      if (s.model)
        for (const o of [s.body, s.heart]) {
          o.position.set(ox, oy, oz);
          o.rotation.set(tumble, turn, LOOK.model.lean[d.item.slot]);
        }
      s.card.rotation.set(tumble, turn, 0);
      s.cube.rotation.set(0.6 + tumble, turn, 0.6); // (on a corner: a cube, not a box)
      // the beam and the light under it come as it lands: the beam shoots up
      const grown = k < 1 ? 0 : Math.min(1, ((sim.tick - d.at - fly) * TICK) / LOOK.beam.grow);
      s.core.visible = s.halo.visible = s.base.visible = grown > 0;
      s.core.scale.y = s.halo.scale.y = Math.max(1e-3, LOOK.beam.h[d.tier] * grown * (2 - grown));
      s.core.rotation.y = s.halo.rotation.y = t * 0.3;
      if (s.tag && k >= 1 && !h.dead && !h.inCar) {
        const far = Math.hypot(d.x - h.x, d.z - h.z);
        if (far < LOOK.name.near && Math.abs(d.y - h.y) < DROPS.up) near.push({ d, s, far });
      }
    }
    for (const [id, s] of this.of)
      if (!live.has(id)) {
        s.lit.visible = s.soft.visible = false;
        if (s.tag) s.tag.hidden = true;
        this.of.delete(id);
        this.free.push(s);
      }
    this.names(near, camera);
  }

  // the names of the nearest drops over them, in their tiers' colours (the others' are hidden); a name that would lie
  // over a nearer one's is lifted above it, so two things side by side never mix their words
  names(near, camera) {
    near.sort((a, b) => a.far - b.far);
    const shown = new Set(), put = [], N = LOOK.name;
    if (camera)
      for (const { d, s } of near.slice(0, N.most)) {
        const p = this.p.set(d.x, d.y + LOOK.thing.up + N.up, d.z).project(camera);
        if (p.z > 1) continue;
        shown.add(s);
        const words = nameOf(d);
        if (s.tag.dataset.of !== String(d.id)) {
          s.tag.dataset.of = String(d.id);
          s.tag.textContent = words;
          s.tag.style.color = LOOT.colors[d.tier];
        }
        const x = ((p.x + 1) / 2) * innerWidth, w = words.length * N.letter + N.line;
        let y = ((1 - p.y) / 2) * innerHeight;
        while (put.some(o => Math.abs(o.x - x) * 2 < o.w + w && Math.abs(o.y - y) < N.line)) y -= N.line;
        put.push({ x, y, w });
        s.tag.style.transform = `translate(-50%, -100%) translate(${x}px, ${y}px)`;
      }
    for (const s of this.of.values()) if (s.tag) s.tag.hidden = !shown.has(s);
  }
}
