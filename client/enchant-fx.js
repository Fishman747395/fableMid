// Her weapon glows by its enchanting, as in Rappelz (shared/enchant.js): the weapon she wears (her first slot) at +1
// and over is wrapped in a sheath of light in its tier's colour along what her model holds (heroView.held: the
// blade's pommel to its tip, the bow's two tips, the staff), the wider and the brighter the higher its level, with a
// core of light along it and sparks rising off it from LOOK.sparks.from. Drawn, no light: the sheath is painted in the
// scene in the tier's own colour (light only added is lost on a bright sky), the core and the sparks glow (glow.js
// root), the core whiter by level. Made once as the page begins and given to the video card in the frames of the heat
// (fx-parts.js HEAT), so nothing of it is first shown in a fight. It decides nothing: it reads sim.loot.worn.
import * as THREE from 'three';
import { LOOT } from '../shared/config/bestiary.js';
import { ENCHANT } from '../shared/config/enchant.js';
import { HEAT, free, heat, beamShape, layBeam } from './fx-parts.js';
import { softDot } from './archer-fx.js';

// (the picture's own numbers, not the game's; a pair is [at +1, at +10])
export const LOOK = {
  sheath: { wide: [0.1, 0.28], see: [0.5, 0.95], deep: 0.75, over: 0.12 }, // m wide, how well seen, × its colour (deeper: seen on a bright sky); a share of its length past each end
  core: { wide: [0.025, 0.055], see: [0.35, 1], white: [0, 0.2], k: 1.4 }, // the core: whiter (a share of white) and brighter (× its colour) by level
  sparks: { from: 3, rate: [4, 40], max: 64, size: 0.15, life: [0.35, 0.9], rise: [0.25, 0.9], drift: 0.25 }, // a second; m/s
  breath: { beat: 3.2, share: 0.18 }, // the glow breathes: rad/s, by this share of itself
};
const mix = (r, t) => r[0] + (r[1] - r[0]) * t;
const WHITE = new THREE.Color(1, 1, 1);

// the sheath's picture: bright along its middle line, fading to its sides and to its two ends
function sheathPic() {
  const w = 64, h = 16, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const across = Math.max(0, 1 - Math.abs(y / (h - 1) - 0.5) * 2) ** 1.4, along = Math.sin((Math.PI * x) / (w - 1)) ** 0.5;
      data.set([255, 255, 255, Math.round(255 * across * along)], (y * w + x) * 4);
    }
  const tex = new THREE.DataTexture(data, w, h);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export class EnchantFx {
  /** @param {THREE.Object3D} root  what glows (glow.js root) @param {THREE.Object3D} scene @param {import('./views.js').HeroView} heroView */
  constructor(root, scene, heroView) {
    this.heroView = heroView;
    const pic = sheathPic(), shape = beamShape(1);
    this.sheath = free(new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map: pic, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })));
    this.core = free(new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map: pic, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })));
    const S = LOOK.sparks;
    this.pos = new THREE.BufferAttribute(new Float32Array(S.max * 3), 3);
    this.col = new THREE.BufferAttribute(new Float32Array(S.max * 4), 4);
    const cloud = new THREE.BufferGeometry().setAttribute('position', this.pos).setAttribute('color', this.col);
    this.cloud = free(new THREE.Points(cloud, new THREE.PointsMaterial({ size: S.size, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    /** The sparks alive. @type {{x:number, y:number, z:number, vx:number, vy:number, vz:number, life:number, max:number}[]} */
    this.sparks = [];
    this.owed = 0; // sparks due and not yet let fly (a share of one)
    this.seed = 1; // the page's own luck for where a spark leaves the weapon (never the Sim's)
    this.a = new THREE.Vector3();
    this.b = new THREE.Vector3();
    this.color = new THREE.Color();
    this.things = [this.sheath, this.core, this.cloud];
    scene.add(this.sheath);
    root.add(this.core, this.cloud);
    for (const o of this.things) o.visible = false;
    this.warm = HEAT.frames; // frames left in which everything here is given to the video card
    this.level = 0; // the level drawn now (for the page's test and the pictures)
  }

  rand() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  /**
   * @param {import('../shared/sim.js').Sim} sim  @param {{x:number, y:number, z:number}} eye  the camera's place
   * @param {number} dt  s since the last frame @param {number} t  s of the page's clock
   */
  update(sim, eye, dt, t) {
    if (this.warm > 0) return void heat(this.things, --this.warm > 0);
    const it = sim.loot.worn[0], en = it && it.en ? it.en : 0, A = this.a, B = this.b;
    const on = en > 0 && !sim.hero.dead && this.heroView.held(A, B);
    this.level = on ? en : 0;
    this.sheath.visible = this.core.visible = on;
    if (on) this.draw(/** @type {import('../shared/loot.js').Item} */ (it), en, eye, t);
    this.fly(on ? en : 0, dt);
  }

  // the sheath and its core laid along the weapon, their faces to the eye
  draw(it, en, eye, t) {
    const L = LOOK, q = (en - 1) / (ENCHANT.most - 1), A = this.a, B = this.b, breath = 1 + Math.sin(t * L.breath.beat) * L.breath.share;
    const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, len = Math.hypot(dx, dy, dz) || 1, o = L.sheath.over;
    const tip = [B.x + dx * o, B.y + dy * o, B.z + dz * o], long = len * (1 + 2 * o);
    layBeam(this.sheath, tip[0], tip[1], tip[2], dx, dy, dz, long, mix(L.sheath.wide, q) * breath, eye);
    const m = /** @type {THREE.MeshBasicMaterial} */ (this.sheath.material);
    m.color.set(LOOT.colors[it.tier]).multiplyScalar(L.sheath.deep);
    m.opacity = mix(L.sheath.see, q) * breath;
    layBeam(this.core, tip[0], tip[1], tip[2], dx, dy, dz, long, mix(L.core.wide, q), eye);
    const k = /** @type {THREE.MeshBasicMaterial} */ (this.core.material);
    k.color.set(LOOT.colors[it.tier]).lerp(WHITE, mix(L.core.white, q)).multiplyScalar(L.core.k);
    k.opacity = mix(L.core.see, q) * breath;
    this.color.copy(k.color);
  }

  // the sparks: new ones leave the weapon by its level, the living ones rise and go out
  fly(en, dt) {
    const S = LOOK.sparks, L = this.sparks;
    if (en >= S.from) {
      this.owed += mix(S.rate, (en - S.from) / (ENCHANT.most - S.from)) * dt;
      for (; this.owed >= 1 && L.length < S.max; this.owed--) {
        const at = this.rand(), A = this.a, B = this.b, life = mix(S.life, this.rand());
        L.push({ x: A.x + (B.x - A.x) * at, y: A.y + (B.y - A.y) * at, z: A.z + (B.z - A.z) * at, vx: (this.rand() - 0.5) * S.drift, vy: mix(S.rise, this.rand()), vz: (this.rand() - 0.5) * S.drift, life, max: life });
      }
      this.owed = Math.min(this.owed, 1);
    } else this.owed = 0;
    let n = 0;
    for (const s of L) {
      if ((s.life -= dt) <= 0) continue;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const fade = s.life / s.max, c = this.color;
      this.pos.setXYZ(n, s.x, s.y, s.z);
      this.col.setXYZW(n, Math.min(1, c.r * 0.6 + 0.4), Math.min(1, c.g * 0.6 + 0.4), Math.min(1, c.b * 0.6 + 0.4), fade);
      L[n++] = s;
    }
    L.length = n;
    this.cloud.visible = n > 0;
    this.cloud.geometry.setDrawRange(0, n);
    this.pos.needsUpdate = this.col.needsUpdate = true;
  }
}
