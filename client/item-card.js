// A thing's card: its 3D model turning, lit, beside its name, its numbers, and how it differs from what she wears
// (thing-words.js). Two places: by a thing on the ground when she walks up to it (the nearest within CARD.near m: a
// small panel at the screen's right, clear of the fight in its middle), and in her bag's window, in the card of the
// thing pointed at (inventory.js leaves a place for the model: `.model`).
// The model is drawn by a renderer of its own into one small canvas, made once as the page begins: its two shaders
// (item-models.js: a body's, a heart's) are built then by their stand-ins, so the first card builds nothing. A model's
// pictures go to this renderer one a frame before it is first drawn here. While no card shows, nothing is drawn and
// nothing is written: the card costs a look through the drops by her.
// It decides nothing: it reads sim.drops and sim.loot.
import * as THREE from 'three';
import { thingLines } from './thing-words.js';
import { warm, picsOf } from './item-models.js';

// (the picture's own numbers, not the game's)
export const CARD = {
  near: 4, // m: the nearest thing on the ground within this of her shows its card
  px: 132, ratio: 2, // the model's picture: CSS px a side; device pixels a CSS px at most
  fov: 30, fill: 0.74, // the camera's angle, degrees; the share of the picture the thing's longest side takes
  spin: 0.9, tilt: 0.3, // rad/s the thing turns; rad the camera looks down at it
  // the light: the sky's (above, below, how strong), the key lamp and the rim lamp (colour, strength, where from)
  sky: [0xffffff, 0x3a3a55, 1.3], key: [0xfff0dd, 3.2, [-1.5, 2.5, 2]], rim: [0x8a78ff, 2.4, [2, 1, -2]],
};

/** The thing on the ground whose card shows: the nearest that has landed, within CARD.near of her; none in a car, dead. @param {import('../shared/sim.js').Sim} sim */
export function thingBy(sim) {
  const h = sim.hero, D = sim.drops;
  if (h.dead || h.inCar || !D.list.length) return null;
  let best = null, bd = CARD.near;
  for (const d of D.list) {
    const f = d.what === 'item' ? D.far(d) : Infinity; // (m to it; one still in its arc, or on another floor: not hers to look at)
    if (f <= bd) (bd = f), (best = d);
  }
  return best;
}

// the model's little picture: a renderer, a scene of three lamps and one thing, made once
class Stage {
  constructor() {
    const C = CARD, canvas = (this.canvas = document.createElement('canvas'));
    canvas.className = 'thingview';
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' }));
    r.setPixelRatio(Math.min(C.ratio, globalThis.devicePixelRatio || 1));
    r.setSize(C.px, C.px, false);
    r.setClearColor(0x000000, 0);
    const scene = (this.scene = new THREE.Scene());
    scene.add(new THREE.HemisphereLight(C.sky[0], C.sky[1], C.sky[2]));
    for (const [color, power, from] of /** @type {[number, number, number[]][]} */ ([C.key, C.rim])) {
      const lamp = new THREE.DirectionalLight(color, power);
      lamp.position.fromArray(from);
      scene.add(lamp);
    }
    const far = 0.5 / (C.fill * Math.tan(THREE.MathUtils.degToRad(C.fov / 2)));
    this.camera = new THREE.PerspectiveCamera(C.fov, 1, 0.05, far * 3);
    this.camera.position.set(0, Math.sin(C.tilt) * far, Math.cos(C.tilt) * far);
    this.camera.lookAt(0, 0, 0);
    [this.body, this.heart] = warm();
    this.pivot = new THREE.Group().add(this.body, this.heart);
    scene.add(this.pivot);
    r.render(scene, this.camera); // (the two shaders, built now by the stand-ins)
    this.model = null; // the model worn now
    /** Its pictures still to go up here, one a frame. @type {THREE.Texture[]} */
    this.todo = [];
  }

  /** A model is put on (its pictures first: one a frame). @param {import('./item-models.js').ItemModel} m */
  wear(m) {
    if (m === this.model) return;
    this.model = m;
    this.todo = picsOf(m);
    this.body.geometry = m.body.geo;
    this.body.material = m.body.mat;
    this.heart.visible = !!m.heart;
    if (m.heart) (this.heart.geometry = m.heart.geo), (this.heart.material = m.heart.mat);
    this.pivot.scale.setScalar(1 / m.size);
  }

  /** One frame: a picture goes up, or the thing is drawn, turned by the page's clock. True: it is drawn. @param {number} t */
  draw(t) {
    if (this.todo.length) return this.renderer.initTexture(/** @type {THREE.Texture} */ (this.todo.pop())), false;
    this.pivot.rotation.y = t * CARD.spin;
    this.renderer.render(this.scene, this.camera);
    return true;
  }
}

export class ItemCard {
  /**
   * @param {HTMLElement} el  the panel by a thing on the ground (index.html #thing)
   * @param {import('./item-models.js').ItemModels} models
   * @param {boolean} [can3d]  there is a video card (a page's test has none: the card is its words)
   */
  constructor(el, models, can3d = false) {
    this.el = el;
    this.models = models;
    this.stage = null;
    try {
      if (can3d) this.stage = new Stage();
    } catch {
      this.stage = null; // (no second picture on this video card: the card is its words)
    }
    this.key = ''; // what the panel says now
    this.html = '';
    /** The thing whose card shows now, and where: for the page's test and the pictures. @type {{it:import('../shared/loot.js').Item, at:'ground' | 'bag'} | null} */
    this.now = null;
    this.drawn = false; // its model is in the picture
    el.hidden = true;
  }

  /**
   * @param {import('../shared/sim.js').Sim} sim @param {number} t  s of the page's clock
   * @param {import('./inventory.js').Inventory} bag  her bag's window (open: its card's thing)
   */
  update(sim, t, bag) {
    const inBag = bag.thing(sim), drop = inBag || !bag.el.hidden ? null : thingBy(sim), it = inBag || (drop && drop.item) || null;
    this.now = it ? { it, at: inBag ? 'bag' : 'ground' } : null;
    if (!drop) {
      if (!this.el.hidden) (this.el.hidden = true), (this.key = '');
    } else {
      const was = sim.loot.worn[drop.item.slot], reach = sim.drops.near() === drop, key = JSON.stringify([drop.id, was, reach]);
      if (key !== this.key) {
        this.key = key;
        this.html = '<div class="model"></div>' + thingLines(drop.item, was) + (reach ? '<div class="note">F — подобрать</div>' : '');
        this.el.innerHTML = this.html;
      }
      this.el.hidden = false;
    }
    this.picture(it, t, inBag ? bag.el : this.el);
  }

  // the thing's model in the place its card left for it; hidden while there is none, or its file has not come
  picture(it, t, card) {
    const S = this.stage;
    if (!S) return;
    const m = it ? this.models.get(it.tier, it.slot) : null;
    if (!m) {
      if (this.drawn) (S.canvas.hidden = true), (this.drawn = false);
      return;
    }
    S.wear(m);
    this.drawn = S.draw(t);
    S.canvas.hidden = !this.drawn;
    const holder = card.querySelector('.model');
    if (holder && S.canvas.parentNode !== holder) holder.append(S.canvas);
  }
}
