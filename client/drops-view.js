// What lies on the ground (shared/drops.js), drawn as in Fortnite: the thing bursts out of the body in an arc
// (DROPS.fly s, from the drop's ox, oy, oz to where it lies: fast out of the body, slowing as it comes down), hops once
// as it lands with a flash of its tier's colour, then lies there turning and bobbing as a shape of its own slot's and
// rarity's model (item-models.js: carved metal lit as the world is, its heart among what glows; until its file has
// come, a plain shape of its slot: a blade, a helmet, armour, boots, a ring, an amulet), a card, or a cube of
// enchanting (shared/enchant.js); a ring of its colour on the ground round it over a dark patch (read on sand and on
// grass alike), a soft light under it, a beam of light straight up that shoots up as it lands: the rarer, the taller,
// the wider and the livelier (a slow pulse from blue up), and never thinner than a few pixels however far (no fog on
// it: a gold one is a column seen from 100 m); and, when she is near (the rarer, the further), its name and rarity
// over it in its tier's colour. Taken (a card walked over, a thing picked up with F), it does not just go: it is pulled
// to her in a fifth of a second, shrinking, and its moment is told to loot-fx.js (`took`). It decides nothing: it reads
// sim.drops.list (and tells a drop taken from one gone by the age it had and how near her it lay).
// A pool of places made once (POOL drops drawn at most: the newest), each a part that glows (glow.js root: the beam's
// core, the card, the cube, the ring, the light under it, the flash) and a part laid in the scene and lit as the world
// is (the beam's soft halo: a wide thing only added would whiten the picture with the glow; the thing's shape: light
// added to it would hide its form). The materials are made once a tier: a drop changes only which it wears, so no
// shader is ever built in a fight. Everything is drawn far under the world in the frames of the heat (fx-parts.js),
// every tier's and shape's.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { LOOT, DROPS, SPECIES } from '../shared/config/bestiary.js';
import { TICK } from '../shared/config/core.js';
import { itemName } from '../shared/loot.js';
import { bright } from './glow.js';
import { HEAT, free, heat } from './fx-parts.js';
import { softDot } from './archer-fx.js';

// (the picture's own numbers, not the game's; a list is by the drop's tier 0..5: nothing, white, green, blue, red, gold)
export const LOOK = {
  pool: 32, // drops drawn at most (the newest)
  // the beam: m tall; m wide near (its core, its halo); how well each is seen; s it takes to shoot up once landed;
  // `far`: its width, m a metre of the camera's distance at least (it stays a few pixels wide however far: a gold one
  // is 0.8 m wide, its halo 3.5 m, seen from 100 m); a white one needs no reading from afar
  beam: {
    // haloTone: the halo's colour, × its tier's (under 1: deeper, so it stays its colour over a bright sky)
    h: [0, 5, 8, 13, 22, 40], core: [0, 0.1, 0.12, 0.15, 0.19, 0.24], halo: [0, 0.4, 0.5, 0.65, 0.8, 1.0], see: 0.95, haloSee: [0, 0.3, 0.36, 0.44, 0.5, 0.56], haloTone: 0.8, grow: 0.25,
    far: { core: [0, 0, 0.0018, 0.003, 0.0045, 0.006], halo: [0, 0, 0.007, 0.013, 0.02, 0.026] },
  },
  pulse: { beat: [0, 0, 0, 1.7, 2.1, 2.5], share: [0, 0, 0, 0.18, 0.24, 0.32] }, // the slow pulse of the rarer: rad/s; ± this share of its brightness (the ring breathes half as much)
  thing: { size: 2.4, card: [0.3, 0.42], cube: 0.22, up: 0.9, bob: 0.08, beat: 3, spin: 1.8, cardSpin: 2.8 }, // a shape's scale ×; m: a card's size, a cube's edge; m over the ground, m up and down, rad/s (a card turns quicker: its face flashes)
  arc: { h: 2.2, tumble: 11 }, // m its arc rises over the straight line from the body; rad/s it tumbles in the air
  hop: { h: 0.25, time: 0.22 }, // m it bounces up once as it lands, s the bounce lasts
  // the flash where it lands: m across at its widest, by tier; s; how well seen. Its tier's colour laid over the
  // picture, never added (added light on a bright meadow is a white disc that hides her and the thing)
  flash: { size: [0, 0.7, 0.9, 1.3, 1.7, 2.2], time: 0.3, see: 0.6 },
  // the ring on the ground round it: m across; how fast it turns (rad/s); m over the floor; as it lands it falls in from
  // `from` times its size in `time` s
  // `bright`: its colour × this (it glows: brighter than 1 bleeds a wide pool of light over sand)
  ring: { size: [0, 1.1, 1.25, 1.5, 1.8, 2.3], spin: [0, 0.3, 0.4, 0.6, 0.8, 1.1], up: 0.15, from: 2.4, time: 0.35, bright: 0.9 },
  base: { size: [0, 0.8, 0.95, 1.15, 1.4, 1.8], far: [0, 0, 0, 0.006, 0.009, 0.013], up: 0.12, see: 0.32 }, // the soft light under it: m across (m a metre of distance at least), m over the ground; laid over, as the flash
  model: { size: [1.8, 1.05, 1.2, 1.0, 0.85, 1.1], lean: [0.35, 0, 0, 0, 0, 0] }, // a thing's model, by its slot: m its longest side as it lies (bigger than in the hand: read from afar), rad it leans
  shape: { metal: 0.25, rough: 0.45, glow: 0.5 }, // the shapes' paint: their tier's colour, a little of it their own light (seen in the shade)
  // m from her within which its name shows over it (the rarer, the further); names at most; m over the thing; px a
  // letter of its name at 13 px, and a line of its words (a name lifted over a nearer one's); px its name's letters
  name: { near: [0, 7, 9, 14, 20, 28], most: 5, up: 0.75, letter: 7.5, line: 30, font: [0, 12, 13, 14, 15, 17] },
  // taken: s it flies to her; m over her feet it flies to; the share of its size it shrinks to; m from where she can
  // reach it within which a drop gone is a drop taken (she moves a little in a frame); s before its end of life past
  // which a drop gone is a drop that went (DROPS.life)
  pull: { time: 0.16, chest: 1.1, shrink: 0.3, slack: 1.2, late: 1 },
};
const TIERS = [1, 2, 3, 4, 5];
const ease = k => 1 - (1 - k) * (1 - k); // (fast, then slowing)

// a beam's picture: bright along its middle, fading to its sides and, slowly, up its height (its foot the brightest;
// its upper half still seen from afar)
function beamPic() {
  const w = 16, h = 64, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const across = Math.max(0, 1 - Math.abs(x / (w - 1) - 0.5) * 2) ** 1.6, up = (1 - y / (h - 1)) ** 0.75;
      data.set([255, 255, 255, Math.round(255 * across * up)], (y * w + x) * 4);
    }
  const tex = new THREE.DataTexture(data, w, h);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// the ring's picture: a band of light broken into eight dashes (so that its turning is seen), a soft rim outside it,
// and inside it a dark patch fading out to the middle: the band keeps its colour over bright sand (CLAUDE.md: a sign
// keeps its own colours over a dark patch), the patch adds nothing to the glow
function ringPic() {
  const n = 96, data = new Uint8Array(n * n * 4), band = [0.74, 0.9], soft = 0.04, dashes = 8, gap = 0.16;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = (x + 0.5) / n * 2 - 1, dy = (y + 0.5) / n * 2 - 1, r = Math.hypot(dx, dy);
      const a = ((Math.atan2(dy, dx) / (Math.PI * 2)) * dashes + dashes) % 1, cut = Math.min(1, Math.max(0, (Math.abs(a - 0.5) * 2 - gap) / 0.08)); // (0 in a dash's gap)
      const inBand = Math.min(1, Math.max(0, (r - band[0]) / soft), Math.max(0, (band[1] - r) / soft)) * cut;
      const rim = r > band[1] ? Math.max(0, 1 - (r - band[1]) / (1 - band[1])) ** 2 * 0.5 : 0;
      const patch = r < band[0] ? 0.42 * (r / band[0]) ** 1.5 : 0;
      const light = Math.max(inBand, rim * cut), alpha = Math.max(light, patch);
      const v = alpha > 0 ? Math.round(255 * light / alpha) : 0; // (the band and the rim white, the patch black: the colour comes from the tier)
      data.set([v, v, v, Math.round(255 * Math.min(1, alpha))], (y * n + x) * 4);
    }
  const tex = new THREE.DataTexture(data, n, n);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// two strips standing on their lower edge, crossed: one shape (one draw call) a beam
const crossStrip = (() => {
  const a = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), b = a.clone().rotateY(Math.PI / 2);
  return mergeGeometries([a, b]);
})();
const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); // (the ring: a unit square lying on the ground)

// The shapes of the six slots (config/bestiary.js SLOTS: blade, helmet, armour, boots, ring, amulet), m, their middle at
// their origin, about half a metre tall: plain stand-ins that say what a thing is at a glance. Each is one shape (one
// draw call), its parts merged.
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
// (an octahedron has no index: every part loses its own, so that they merge)
const oneShape = geos => mergeGeometries(geos.map(g => (g.index ? g.toNonIndexed() : g)));

/** The words over a drop: a thing's name, a card's, a cube's (the page turns them into English: i18n.js). */
export const nameOf = d => (d.what === 'item' ? itemName(d.item) : d.what === 'card' ? `Карта приручения: ${SPECIES[d.kind].name}` : `Куб заточки · ${LOOT.tiers[d.tier]}`);
/** Its rarity in a word under its name (a cube's colour is in its name already). */
const rareOf = d => (d.what === 'cube' ? '' : LOOT.tiers[d.tier]);

export class DropsView {
  /** @param {THREE.Object3D} root  what glows (glow.js root) @param {THREE.Object3D} scene @param {HTMLElement | null} [hud]  where the names go */
  constructor(root, scene, hud = null) {
    this.root = root;
    this.scene = scene;
    /** The things' models, once they have come (`useModels`); until then a thing is its plain shape. @type {import('./item-models.js').ItemModels | null} */
    this.models = null;
    /** The stand-ins of the models' two shaders, in the frames they are given to the video card. @type {{things:THREE.Object3D[], left:number} | null} */
    this.late = null;
    /** The drops taken in this frame, as they reach her chest (x, y, z; her feet's height: `feet`): loot-fx.js makes their moment. @type {{d:import('../shared/drops.js').Drop, x:number, y:number, z:number, feet:number}[]} */
    this.took = [];
    /** The drops being pulled to her. @type {{s:any, d:import('../shared/drops.js').Drop, k:number, from:THREE.Vector3}[]} */
    this.pulls = [];
    const pic = beamPic(), dot = softDot(), ring = ringPic(), L = LOOK;
    const C = LOOT.colors, color = t => new THREE.Color(C[t]);
    const beamMat = (t, see, paint = bright(C[t])) => new THREE.MeshBasicMaterial({ map: pic, color: paint, transparent: true, opacity: see, depthWrite: false, side: THREE.DoubleSide, fog: false });
    /** The paint of a tier's beam at rest (its pulse is laid over it each frame). */
    this.paint = TIERS.map(t => bright(C[t]));
    /** The materials of a tier (1..5). */
    this.mats = TIERS.map(t => ({
      // (the halo is laid over the picture in its tier's own deep colour: a colour brighter than itself would be pale,
      // nearly white, against a bright sky or sand, and every tier would read as one white column)
      core: beamMat(t, L.beam.see), halo: beamMat(t, L.beam.haloSee[t], color(t).multiplyScalar(L.beam.haloTone)),
      gem: new THREE.MeshBasicMaterial({ color: bright(C[t]) }),
      card: new THREE.MeshBasicMaterial({ color: color(t).lerp(new THREE.Color(0xffffff), 0.35), side: THREE.DoubleSide }),
      base: new THREE.SpriteMaterial({ map: dot, color: color(t), transparent: true, opacity: L.base.see, depthWrite: false }),
      shape: new THREE.MeshStandardMaterial({ color: color(t), metalness: L.shape.metal, roughness: L.shape.rough, emissive: color(t), emissiveIntensity: L.shape.glow }),
      // (pulled towards the camera a little: the land drawn is not quite the floor the Sim knows, and a ring a few cm
      // over it would sink into it here and there)
      ring: new THREE.MeshBasicMaterial({ map: ring, color: bright(C[t], L.ring.bright), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    }));
    const shapeGeos = SHAPES.map(make => oneShape(make())), cardShape = new THREE.PlaneGeometry(L.thing.card[0], L.thing.card[1]), cubeShape = new THREE.BoxGeometry(L.thing.cube, L.thing.cube, L.thing.cube);
    const m = this.mats[0];
    const beam = mat => {
      const o = new THREE.Mesh(crossStrip, mat);
      o.renderOrder = 2;
      return o;
    };
    /** The places of the pool. @type {{lit:THREE.Group, soft:THREE.Group, core:THREE.Mesh, halo:THREE.Mesh, card:THREE.Mesh, cube:THREE.Mesh, base:THREE.Sprite, flash:THREE.Sprite, tilt:THREE.Group, ring:THREE.Mesh, shapes:THREE.Mesh[], tag:HTMLElement | null, tagName:HTMLElement | null, tagRare:HTMLElement | null, body:THREE.Mesh, heart:THREE.Mesh, model:any, d:any}[]} */
    this.slots = [];
    for (let i = 0; i < L.pool; i++) {
      const core = beam(m.core), halo = beam(m.halo), card = new THREE.Mesh(cardShape, m.card), cube = new THREE.Mesh(cubeShape, m.gem), base = new THREE.Sprite(m.base);
      // (its flash's own paint: two drops landing together are at two ages of their flash)
      const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: color(1), transparent: true, opacity: 0, depthWrite: false }));
      const ring = new THREE.Mesh(flat, m.ring), tilt = new THREE.Group().add(ring); // (tilt: the ground's slope; the ring turns in it)
      ring.renderOrder = 1;
      tilt.position.y = L.ring.up;
      const shapes = shapeGeos.map(geo => {
        const g = new THREE.Mesh(geo, m.shape);
        g.scale.setScalar(L.thing.size);
        return g;
      });
      base.scale.setScalar(L.base.size[1]);
      base.position.y = L.base.up;
      flash.position.y = L.thing.up;
      // (the flash and the soft light are of the scene, not of what glows: the glow would add them to the picture again)
      const lit = new THREE.Group().add(core, card, cube, tilt), soft = new THREE.Group().add(halo, base, flash, ...shapes);
      root.add(free(lit));
      scene.add(free(soft));
      lit.visible = soft.visible = false;
      let tag = null, tagName = null, tagRare = null;
      if (hud) {
        tag = document.createElement('div');
        tag.className = 'dropname';
        tag.hidden = true;
        tagName = document.createElement('b');
        tagRare = document.createElement('i');
        tag.append(tagName, tagRare);
        hud.append(tag);
      }
      this.slots.push({ lit, soft, core, halo, card, cube, base, flash, tilt, ring, shapes, tag, tagName, tagRare, body: /** @type {any} */ (null), heart: /** @type {any} */ (null), model: /** @type {import('./item-models.js').ItemModel | null} */ (null), d: null });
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
    s.core.material = M.core;
    s.halo.material = M.halo;
    s.cube.material = M.gem;
    s.card.material = M.card;
    s.base.material = M.base;
    s.ring.material = M.ring;
    s.flash.material.color.set(LOOT.colors[d.tier]);
    s.shapes.forEach((g, slot) => {
      g.visible = d.what === 'item' && !!d.item && d.item.slot === slot;
      if (g.visible) g.material = M.shape;
    });
    s.cube.visible = d.what === 'cube';
    s.card.visible = d.what === 'card';
    s.core.scale.y = s.halo.scale.y = LOOK.beam.h[d.tier];
    s.lit.scale.setScalar(1);
    s.soft.scale.setScalar(1);
    s.model = null;
    if (s.body) s.body.visible = s.heart.visible = false; // (its model is put on by update: the heat's dressing asks for no file)
    if (s.tag) {
      s.tag.dataset.of = '';
      s.tag.style.fontSize = LOOK.name.font[d.tier] + 'px';
    }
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

  // the parts of a place that are the thing itself (not its beam, its ring, its lights), shown or not: all go together
  thingOf(s) {
    return s.body ? [s.card, s.cube, ...s.shapes, s.body, s.heart] : [s.card, s.cube, ...s.shapes];
  }

  /**
   * @param {import('../shared/sim.js').Sim} sim
   * @param {number} t  s of the page's clock (the turning and bobbing)
   * @param {THREE.Camera} [camera]  (the names are put on the screen by it; the beams are as wide as its distance asks)
   * @param {{x:number, y:number, z:number}} [her]  where she is drawn (a thing taken flies there)
   * @param {number} [moved]  s the picture moves on in this frame (0: the game stands; none given: what flies to her is there)
   */
  update(sim, t, camera, her, moved = 1) {
    this.took.length = 0;
    if (this.warm > 0) return void heat(this.things, --this.warm > 0);
    if (this.late) {
      heat(this.late.things, --this.late.left > 0);
      if (this.late.left <= 0) this.late = null;
    }
    const list = sim.drops.list, from = Math.max(0, list.length - LOOK.pool), live = new Set();
    const h = sim.hero, near = [], eye = camera ? camera.position : null, W = sim.world;
    this.pulse(t);
    for (let i = from; i < list.length; i++) {
      const d = list[i];
      live.add(d.id);
      let s = this.of.get(d.id);
      if (!s) {
        const back = this.pulls.findIndex(p => p.d.id === d.id); // (taken, and there again: the room said otherwise, online)
        if (back >= 0) {
          s = this.pulls.splice(back, 1)[0].s;
          s.lit.scale.setScalar(1);
          s.soft.scale.setScalar(1);
        } else {
          s = this.free.pop();
          if (!s) continue;
          this.dress(s, d);
          const slope = W.slopeAt(d.x, d.z);
          s.tilt.rotation.set(-Math.atan(slope.sz), 0, Math.atan(slope.sx));
        }
        this.of.set(d.id, s);
        s.lit.visible = s.soft.visible = true;
      }
      s.d = d;
      if (d.what === 'item') this.wear(s, /** @type {any} */ (d));
      this.place(s, d, sim.tick, t, eye);
      if (s.tag && sim.tick - d.at >= DROPS.fly / TICK && !h.dead && !h.inCar) {
        const far = Math.hypot(d.x - h.x, d.z - h.z);
        if (far < LOOK.name.near[d.tier] && Math.abs(d.y - h.y) < DROPS.up) near.push({ d, s, far });
      }
    }
    // (a drop no longer drawn: taken, gone, or, past the pool's count, still there but older than all drawn)
    const there = from > 0 ? new Set(list.map(d => d.id)) : live;
    for (const [id, s] of this.of)
      if (!live.has(id)) {
        this.of.delete(id);
        if (s.tag) s.tag.hidden = true;
        if (!there.has(id) && this.taken(sim, s.d)) this.pullFrom(s);
        else this.drop(s);
      }
    this.pullOn(her || { x: h.x, y: h.y, z: h.z }, moved);
    this.names(near, camera);
  }

  // the beams of a tier breathe together, from blue up: brighter and dimmer, the rarer the more and the quicker
  pulse(t) {
    const P = LOOK.pulse;
    for (const tier of TIERS) {
      if (!P.share[tier]) continue;
      const k = 1 + Math.sin(t * P.beat[tier]) * P.share[tier], M = this.mats[tier - 1];
      M.core.color.copy(this.paint[tier - 1]).multiplyScalar(k);
      M.halo.opacity = LOOK.beam.haloSee[tier] * k;
    }
  }

  // where a drop and its parts are in this frame: in its arc, landing (a hop, a flash, its ring falling in, its beam
  // shooting up), or lying, turning and bobbing
  place(s, d, tick, t, eye) {
    const T = LOOK.thing, A = LOOK.arc, B = LOOK.beam, tier = d.tier, fly = DROPS.fly / TICK;
    s.lit.position.set(d.x, d.y, d.z);
    s.soft.position.set(d.x, d.y, d.z);
    // its arc: from the body's middle to where it lies, high over the straight line, out of the body fast; then it rests
    const k = Math.min(1, (tick - d.at) / fly), rest = 1 - k, out = 1 - ease(k), lift = 4 * A.h * k * rest;
    const landed = k < 1 ? -1 : (tick - d.at - fly) * TICK; // s since it landed
    const hop = landed >= 0 && landed < LOOK.hop.time ? Math.sin((Math.PI * landed) / LOOK.hop.time) * LOOK.hop.h : 0;
    const ox = (d.ox - d.x) * out, oz = (d.oz - d.z) * out, oy = (d.oy - d.y) * rest + T.up * k + lift + hop + (k < 1 ? 0 : Math.sin(t * T.beat + d.id) * T.bob);
    const turn = t * T.spin + d.id, tumble = k < 1 ? t * A.tumble : 0;
    for (const o of this.thingOf(s)) o.position.set(ox, oy, oz);
    for (const g of s.shapes) g.rotation.set(tumble, turn, 0);
    if (s.model)
      for (const o of [s.body, s.heart]) o.rotation.set(tumble, turn, LOOK.model.lean[d.item.slot]);
    s.card.rotation.set(tumble, t * T.cardSpin + d.id, 0);
    s.cube.rotation.set(0.6 + tumble, turn, 0.6); // (on a corner: a cube, not a box)
    // the beam, the ring and the light under it come as it lands: the beam shoots up, the ring falls in
    const grown = landed < 0 ? 0 : Math.min(1, landed / B.grow), far = eye ? Math.hypot(d.x - eye.x, d.y - eye.y, d.z - eye.z) : 0;
    s.core.visible = s.halo.visible = s.base.visible = s.tilt.visible = grown > 0;
    const hi = Math.max(1e-3, B.h[tier] * grown * (2 - grown)), cw = Math.max(B.core[tier], far * B.far.core[tier]), hw = Math.max(B.halo[tier], far * B.far.halo[tier]);
    s.core.scale.set(cw, hi, cw);
    s.halo.scale.set(hw, hi, hw);
    s.core.rotation.y = s.halo.rotation.y = t * 0.3;
    s.base.scale.setScalar(Math.max(LOOK.base.size[tier], far * LOOK.base.far[tier]));
    const R = LOOK.ring, fall = landed < 0 ? 0 : Math.min(1, landed / R.time), breath = 1 + Math.sin(t * LOOK.pulse.beat[tier] + d.id) * LOOK.pulse.share[tier] * 0.5;
    s.ring.scale.setScalar(R.size[tier] * (R.from + (1 - R.from) * ease(fall)) * breath);
    s.ring.rotation.y = t * R.spin[tier] + d.id;
    // the flash where it lands: wide at once, going out
    const F = LOOK.flash, f = landed < 0 ? 1 : landed / F.time;
    s.flash.visible = f < 1;
    if (s.flash.visible) {
      s.flash.scale.setScalar(F.size[tier] * (0.35 + 0.65 * ease(f)));
      s.flash.material.opacity = F.see * (1 - f) * (1 - f);
    }
  }

  // a drop that is no longer on the ground was taken if it had landed, was not at its end of life, and lay in her reach
  taken(sim, d) {
    const P = LOOK.pull;
    return !!d && (sim.tick - d.at) * TICK < DROPS.life - P.late && sim.drops.far(d) <= DROPS.reach + P.slack;
  }

  // its place is given back
  drop(s) {
    s.lit.visible = s.soft.visible = false;
    s.lit.scale.setScalar(1);
    s.soft.scale.setScalar(1);
    this.free.push(s);
  }

  // a drop taken: its beam, its ring and its lights go at once; the thing itself flies to her from where it is
  pullFrom(s) {
    s.core.visible = s.halo.visible = s.base.visible = s.tilt.visible = s.flash.visible = false;
    this.pulls.push({ s, d: s.d, k: 0, from: this.thingOf(s)[0].position.clone() });
  }

  // what is taken flies to her chest, faster and faster, shrinking; there it is hers: its moment is told (`took`)
  pullOn(her, moved) {
    const P = LOOK.pull;
    for (let i = this.pulls.length - 1; i >= 0; i--) {
      const p = this.pulls[i], s = p.s, d = p.d;
      p.k = Math.min(1, p.k + moved / P.time);
      if (p.k >= 1) {
        this.pulls.splice(i, 1);
        this.drop(s);
        this.took.push({ d, x: her.x, y: her.y + P.chest, z: her.z, feet: her.y });
        continue;
      }
      const e = p.k * p.k, sc = 1 - (1 - P.shrink) * e;
      const x = p.from.x + (her.x - d.x - p.from.x) * e, y = p.from.y + (her.y + P.chest - d.y - p.from.y) * e, z = p.from.z + (her.z - d.z - p.from.z) * e;
      s.lit.scale.setScalar(sc);
      s.soft.scale.setScalar(sc);
      for (const o of this.thingOf(s)) o.position.set(x / sc, y / sc, z / sc); // (the groups are shrunk round the drop's place: what is in them by as much)
    }
  }

  // the names of the nearest drops over them, in their tiers' colours, their rarity under them (the others' are
  // hidden); a name that would lie over a nearer one's is lifted above it, so two things side by side never mix their words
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
          s.tagName.textContent = words;
          s.tagRare.textContent = rareOf(d);
          s.tag.style.color = LOOT.colors[d.tier];
        }
        const x = ((p.x + 1) / 2) * innerWidth, w = (words.length * N.letter * N.font[d.tier]) / 13 + N.line;
        let y = ((1 - p.y) / 2) * innerHeight;
        while (put.some(o => Math.abs(o.x - x) * 2 < o.w + w && Math.abs(o.y - y) < N.line)) y -= N.line;
        put.push({ x, y, w });
        s.tag.style.transform = `translate(-50%, -100%) translate(${x}px, ${y}px)`;
      }
    for (const s of this.of.values()) if (s.tag) s.tag.hidden = !shown.has(s);
  }
}
