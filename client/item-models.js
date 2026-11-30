// The things' models (tools/blender/items.py: a file a slot and a rarity, assets/models/item/<rarity>/<slot>.glb), as
// the page wears them: on the ground (drops-view.js) and in a thing's card (item-card.js).
// Thirty files of some 120 KB, each with three 512 px pictures: none is fetched as the page starts. A model is asked
// for the first time a thing of its slot and rarity is to be drawn (a drop, a thing of her bag pointed at); until it
// has come the caller draws its stand-in. It comes through the page's queue (stream-loader.js), which gives its
// pictures to the video card one a frame before anybody draws it. Only ITEM.keep of them are kept on the video card:
// the ones longest unused give their pictures back (they go up again, one a frame, when asked for anew).
// No shader is built when a model comes: every body wears a material of one recipe and every heart of another, and a
// stand-in of each recipe (`warm`) is drawn once as the page begins by those who draw things.
import * as THREE from 'three';
import { SLOTS } from '../shared/config/bestiary.js';
import { bright } from './glow.js';
import { stream, PRIO } from './stream-loader.js';

export const ITEM = {
  rarities: ['', 'white', 'green', 'blue', 'red', 'gold'], // the folder of a tier 1..5 (config/bestiary.js LOOT.colors, in its order)
  keep: 10, // models kept on the video card at most (each: three pictures of 512 px)
  heart: 1.25, // a heart's own light, × its picture (brighter than white: it shines through the glow)
};
/** A model's pictures, each once. @param {ItemModel} m @returns {THREE.Texture[]} */
export const picsOf = m => [...new Set([m.body.mat.map, m.body.mat.normalMap, m.body.mat.roughnessMap, m.heart && m.heart.mat.map].filter(Boolean))];

/** Where a thing's model is. @param {number} tier 1..5 @param {number} slot */
export const itemPath = (tier, slot) => `assets/models/item/${ITEM.rarities[tier]}/${SLOTS[slot].k}.glb`;

// the two recipes (a material made by another recipe would take another shader, built in the frame it is first drawn)
const bodyMat = (map, normal, mr) => new THREE.MeshStandardMaterial({ map, normalMap: normal, roughnessMap: mr, metalnessMap: mr, side: THREE.DoubleSide });
const heartMat = map => new THREE.MeshBasicMaterial({ map, color: bright(0xffffff, ITEM.heart), side: THREE.DoubleSide });

/** @typedef {{body:{geo:THREE.BufferGeometry, mat:any}, heart:{geo:THREE.BufferGeometry, mat:any} | null, size:number}} ItemModel
 *   its body (carved metal) and its heart (what glows; a white thing has none); m: its longest side (its middle is its origin) */

/** What a loaded file gives the page. @returns {ItemModel} */
export function partsOf(g) {
  let body = null, heart = null;
  g.scene.traverse(o => {
    if (!o.isMesh) return;
    if (o.name.startsWith('heart')) heart = { geo: o.geometry, mat: heartMat(o.material.emissiveMap) };
    else body = { geo: o.geometry, mat: bodyMat(o.material.map, o.material.normalMap, o.material.roughnessMap) };
  });
  if (!body) throw new Error('a thing\'s model has no body');
  const box = new THREE.Box3().setFromBufferAttribute(body.geo.attributes.position), size = box.getSize(new THREE.Vector3());
  return { body, heart, size: Math.max(size.x, size.y, size.z) };
}

const pixel = (r, g, b, srgb) => {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};

/**
 * A stand-in of each recipe, for the heat of whoever draws things: a body and a heart of one triangle, with every
 * attribute a model has (its tangents too: they choose the shader). @returns {THREE.Mesh[]}
 */
export function warm() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.01, 0, 0, 0, 0.01, 0], 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
  geo.setAttribute('tangent', new THREE.Float32BufferAttribute([1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1], 4));
  return [new THREE.Mesh(geo, bodyMat(pixel(128, 128, 128, true), pixel(128, 128, 255, false), pixel(255, 128, 128, false))), new THREE.Mesh(geo, heartMat(pixel(255, 255, 255, true)))];
}

export class ItemModels {
  /** @param {(path:string) => Promise<any>} [fetch]  brings a model's file (the page's queue; a test gives its own) */
  constructor(fetch = path => stream.glb(path, PRIO.near)) {
    this.fetch = fetch;
    /** tier * 8 + slot → what is known of its model. @type {Map<number, {model:ItemModel | null, used:number, failed:boolean}>} */
    this.of = new Map();
    this.frame = 0; // the page's frames, counted (who was used last)
  }

  /** Once a frame. */
  tick() {
    this.frame++;
  }

  /**
   * The model of a thing of a tier and a slot, if it has come; asked for if it was not (and counted as used now).
   * @param {number} tier 1..5 @param {number} slot @returns {ItemModel | null}
   */
  get(tier, slot) {
    const key = tier * 8 + slot;
    let e = this.of.get(key);
    if (!e) {
      const made = (e = { model: null, used: this.frame, failed: false });
      this.of.set(key, made);
      this.fetch(itemPath(tier, slot)).then(g => this.came(made, g), () => (made.failed = true)); // (a file that never comes: its stand-in stays)
    }
    e.used = this.frame;
    return e.model;
  }

  // a file has come: it may be drawn (the page's queue has given its pictures to the video card, one a frame). One
  // that gave its pictures back and is wanted anew sends them up again the same way first.
  async came(e, g) {
    const again = !!g.userData.item, model = (g.userData.item = g.userData.item || partsOf(g));
    if (again) for (const pic of picsOf(model)) await stream.send(pic);
    e.model = model;
    this.trim();
  }

  // more than ITEM.keep on the video card: those longest unused give their pictures back, and are asked for anew when wanted
  trim() {
    const live = [...this.of].filter(([, e]) => e.model).sort((a, b) => a[1].used - b[1].used);
    for (let i = 0; live.length - i > ITEM.keep && live[i][1].used < this.frame - 1; i++) {
      const [key, e] = live[i], m = /** @type {ItemModel} */ (e.model);
      for (const pic of picsOf(m)) pic.dispose();
      m.body.geo.dispose();
      if (m.heart) m.heart.geo.dispose();
      this.of.delete(key);
    }
  }
}
