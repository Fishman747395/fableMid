// The small happenings by the first zone's roads, drawn (shared/road-events.js sim.roadEvents.it): their things as
// grey boxes for now, as the town's (town-view.js), until their dress: a broken-down car with its bonnet up, a cart
// with its load, the man who sits wounded by the road or hides by his cart. Made once as the game begins and given
// to the video card in its first frames (fx-parts.js heat), then only moved, shown and hidden: one draw a thing.
import * as THREE from 'three';
import { HEAT, heat, free } from './fx-parts.js';

// The numbers of the picture: each thing's boxes [m: x0, y0, z0, x1, y1, z1 of its own frame (+z along the road),
// colour]; the man stands, or sits (`sit`: his boxes lowered and his legs ahead)
export const LOOK = {
  wreck: [[-0.95, 0.3, -2.2, 0.95, 1.0, 2.2, '#4a4642'], [-0.85, 1.0, -1.0, 0.85, 1.45, 0.9, '#3c3936'], [-0.9, 1.0, 1.25, 0.9, 1.15, 2.6, '#57524c'], ...[[-1, -1.4], [1, -1.4], [-1, 1.4], [1, 1.4]].map(([x, z]) => [x * 0.95 - 0.12, 0, z - 0.35, x * 0.95 + 0.12, 0.62, z + 0.35, '#1e1d1c'])],
  cart: [[-0.8, 0.55, -1.5, 0.8, 0.95, 1.5, '#7a6248'], [-0.7, 0.95, -1.2, 0.7, 1.6, 0.6, '#9b8a6a'], [-1.05, 0, -0.6, -0.85, 1.1, 0.6, '#3e3328'], [0.85, 0, -0.6, 1.05, 1.1, 0.6, '#3e3328'], [-0.1, 0.6, 1.5, 0.1, 0.75, 3.2, '#5a4836']],
  man: [[-0.22, 0, -0.14, 0.22, 0.9, 0.14, '#4f5560'], [-0.25, 0.9, -0.15, 0.25, 1.45, 0.15, '#8a6f55'], [-0.13, 1.45, -0.12, 0.13, 1.72, 0.12, '#d2b49a']],
  sit: { down: 0.45, legs: [-0.22, 0, 0, 0.22, 0.25, 0.75, '#4f5560'] },
};

function shapeOf(boxes) {
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (const [x0, y0, z0, x1, y1, z1, colour] of boxes) {
    c.set(colour);
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).toNonIndexed();
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export class RoadView {
  /** @param {THREE.Scene} scene */
  constructor(scene) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), S = LOOK.sit;
    const mesh = boxes => {
      const m = free(new THREE.Mesh(shapeOf(boxes), mat));
      m.castShadow = m.receiveShadow = true;
      m.visible = false;
      scene.add(m);
      return m;
    };
    this.wreck = mesh(LOOK.wreck);
    this.cart = mesh(LOOK.cart);
    this.man = mesh(LOOK.man);
    this.sitting = mesh([...LOOK.man.map(([a, b, c, d, e, f, k]) => /** @type {any} */ ([a, b - (b > 0 ? S.down : 0), c, d, e - S.down, f, k])).slice(1), S.legs]);
    this.things = [this.wreck, this.cart, this.man, this.sitting];
    this.warm = HEAT.frames; // (frames left in which they are given to the video card: fx-parts.js HEAT)
  }

  /** Shows the happening that is on (or won and lingering), hides the rest. @param {import('../shared/sim.js').Sim} sim */
  update(sim) {
    if (this.warm > 0) return void heat(this.things, --this.warm > 0);
    const it = sim.roadEvents && sim.roadEvents.it, put = (o, x, y, z, yaw) => (o.position.set(x, y, z), (o.rotation.y = yaw), (o.visible = true));
    for (const o of this.things) o.visible = false;
    if (!it) return;
    const W = sim.world, at = it.at || it;
    if (it.kind === 'wreck') (put(this.wreck, it.x, it.y, it.z, it.yaw + 0.35), (this.wreck.rotation.z = 0.06)); // (on a flat tyre: a little askew)
    if (it.kind === 'ambush') put(this.cart, it.x, it.y, it.z, it.yaw);
    if (it.kind !== 'wreck') put(it.kind === 'wounded' ? this.sitting : this.man, at.x, W.floorAt(at.x, at.z, it.y + 1), at.z, it.at ? it.at.yaw : it.yaw);
  }
}
