// What she wears is seen on her: her armour (the third slot) makes her own model glow in its rarity's colour, with a
// soft halo round her from WEAR.aura.from; her weapon (the first slot) glows in its rarity's colour on the very thing
// her model holds (the blade's katana, the bow, the sceptre: hero-grip.js finds it). A white thing glows not at all,
// as it has no heart (tools/style/ITEM-STYLE.md).
// No light is made: the glow is her materials' own light (a colour and a strength every material has from the start:
// changing them builds no shader), and the halo is one sprite, made once and given to the video card in the frames of
// the heat (fx-parts.js HEAT). The halo stands in the scene BEHIND her, as the camera sees her, and not among what
// glows: the glow is laid over the picture with no walls and no bodies in it (glow.js), so a halo there lies over her
// too and paints her whole in its colour (seen: a gold statue). It decides nothing: it reads sim.loot.worn.
import * as THREE from 'three';
import { LOOT } from '../shared/config/bestiary.js';
import { HEAT, free, heat } from './fx-parts.js';
import { softDot } from './archer-fx.js';

// (the picture's own numbers, not the game's; a list is by the thing's tier 0..5: nothing, white, green, blue, red, gold)
export const WEAR = {
  armor: [0, 0, 0.04, 0.06, 0.08, 0.1], // her model's own light, × its armour's colour (little: more paints her over)
  weapon: [0, 0, 0.25, 0.4, 0.55, 0.75], // her weapon's own light, × its colour
  aura: { from: 3, see: [0, 0, 0, 0.3, 0.36, 0.42], size: 2.8, up: 1, back: 0.6 }, // the halo: from this tier; how well seen; m across; m over her feet; m behind her from the camera
  breath: { beat: 2.2, share: 0.2 }, // the glow breathes: rad/s, by this share of itself
  // a rare thing has just become hers (loot-fx.js `flash`, 0..1): her model's own light at its height, × the thing's
  // colour, and the halo's, by the thing's tier
  pulse: { glow: [0, 0, 0, 0.05, 0.05, 0.05], aura: [0, 0, 0, 0.16, 0.17, 0.18] }, // (no more, gold neither: at night, lit little, she would be painted whole, a statue)
};
const ARMOR = 2, WEAPON = 0; // (config/bestiary.js SLOTS)

/** The tiers of what she wears that show on her: 0, none. @param {(import('../shared/loot.js').Item | null)[]} worn */
export const wearOf = worn => ({ armor: worn[ARMOR] ? worn[ARMOR].tier : 0, weapon: worn[WEAPON] ? worn[WEAPON].tier : 0 });

// a model's materials that take a glow: its weapon's, and the rest (one that has no light of its own, or a picture of
// its own light, is left as it is)
function matsOf(rig) {
  const body = new Set(), weapon = new Set(), held = rig.grip ? rig.grip.mesh : null;
  rig.root.traverse(o => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) if (m.emissive && !m.emissiveMap) (o === held ? weapon : body).add(m);
  });
  for (const m of weapon) body.delete(m);
  return { body: [...body], weapon: [...weapon] };
}

export class WearFx {
  /** @param {THREE.Object3D} scene @param {import('./views.js').HeroView} heroView */
  constructor(scene, heroView) {
    this.heroView = heroView;
    this.aura = free(new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })));
    this.aura.scale.setScalar(WEAR.aura.size);
    this.aura.visible = false;
    scene.add(this.aura);
    this.warm = HEAT.frames;
    /** A model of hers → its materials that glow. @type {WeakMap<object, {body:any[], weapon:any[]}>} */
    this.mats = new WeakMap();
    this.now = { armor: 0, weapon: 0 }; // the tiers shown now (for the page's test and the pictures)
    /** A rare thing taken a moment ago: its tier and how strong its glow on her is now, 0..1; set for one frame by loot-fx.js. @type {{tier:number, k:number} | null} */
    this.flash = null;
  }

  /**
   * @param {import('../shared/sim.js').Sim} sim @param {{x:number, y:number, z:number}} at  where she is drawn
   * @param {number} t  s of the page's clock @param {{x:number, z:number}} eye  where the camera is
   */
  update(sim, at, t, eye) {
    if (this.warm > 0) return void heat([this.aura], --this.warm > 0);
    const rig = this.heroView.rig, L = WEAR, breath = 1 + Math.sin(t * L.breath.beat) * L.breath.share; // (never `W`: that is the map's name, tools/map-asks-test.js)
    if (!rig) return; // (her model not come yet: another's, online)
    let M = this.mats.get(rig);
    if (!M) this.mats.set(rig, (M = matsOf(rig)));
    const w = (this.now = wearOf(sim.loot.worn)), F = this.flash;
    this.flash = null; // (for this frame: loot-fx.js says it again while it lasts)
    // (a thing just taken outshines her armour's own glow while it is the brighter)
    const flash = F && F.k * L.pulse.glow[F.tier] > L.armor[w.armor] * breath ? F : null;
    for (const [list, tier, glow] of /** @type {[any[], number, number[]][]} */ ([[M.body, w.armor, L.armor], [M.weapon, w.weapon, L.weapon]]))
      for (const m of list) {
        if (flash && list === M.body) {
          m.emissive.set(LOOT.colors[flash.tier]);
          m.emissiveIntensity = flash.k * L.pulse.glow[flash.tier];
          continue;
        }
        if (tier) m.emissive.set(LOOT.colors[tier]);
        m.emissiveIntensity = glow[tier] * breath;
      }
    const worn = L.aura.see[w.armor] * breath, lit = F ? F.k * L.pulse.aura[F.tier] : 0;
    const see = rig.root.visible && !sim.hero.dead ? Math.max(worn, lit) : 0;
    this.aura.visible = see > 0;
    if (!this.aura.visible) return;
    const dx = at.x - eye.x, dz = at.z - eye.z, far = Math.hypot(dx, dz) || 1;
    this.aura.position.set(at.x + (dx / far) * L.aura.back, at.y + L.aura.up, at.z + (dz / far) * L.aura.back);
    this.aura.material.color.set(LOOT.colors[lit > worn && F ? F.tier : w.armor]);
    this.aura.material.opacity = see;
  }
}
