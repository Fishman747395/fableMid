// The moment a drop becomes hers (pillar 1: every kill is a loot moment). drops-view.js pulls what she takes to her
// and says when it reaches her (`took`); here that moment is made, by its rarity (config/bestiary.js LOOT: white,
// green, blue, red, gold):
// - every one: a pop of its colour at her chest (a star: juice-fx.js) and its sound by rarity (sound.js `took`);
// - under blue: its name rising over her in its colour (`+name`);
// - from blue (LOOT.told) its own moment: a ring wave of its colour on the ground round her, her model glowing in it
//   a moment (hero-wear.js), and in the stead of the small line a bigger one on the screen: what it is, and its name;
// - gold, the rarest: a fanfare: the edges of the screen glow gold for 0.6 s and the camera is pushed in a little
//   along its own look and back (where she aims stays where it is: nothing turns, nothing fights her mouse).
// The same moment is made for what comes to her with no drop taken from the ground: a blue or rarer thing out of a
// chest (it goes straight into her bag, or onto her: shared/chests.js), and a level won (a red thing's moment in the
// level's gold; with a new spell or a new rank, a gold thing's): the Sim's events `chest`, `noobChest`, `lvlUp`.
// The Sim never waits for any of it: the page draws it while the game goes on. It decides nothing, keeps nothing, and
// makes nothing to draw of its own: the star and the rings are juice-fx.js's (made once, given to the video card as
// the page begins), the glow is her materials' own (hero-wear.js), the lines are the page's. Its numbers are the
// picture's (MOMENT), not the game's.
import * as THREE from 'three';
import { LOOT } from '../shared/config/bestiary.js';
import { nameOf } from './drops-view.js';

// (the picture's own numbers; a list is by the drop's tier 0..5: nothing, white, green, blue, red, gold)
export const MOMENT = {
  rare: LOOT.told, // from this tier (blue) a pickup has its own moment
  pop: [0, 0.7, 0.8, 1, 1.1, 1.1], // m across, the star at her chest (small: it is at her, and its glow lies over her)
  // the ring wave round her: m it widens to, how well seen; a gold one sends a second inside it (as her plunge does)
  wave: { r: [0, 0, 0, 2, 2.4, 3], look: { from: 0.2, to: 1, see: 0.5 }, inner: { from: 0.15, to: 0.55, see: 0.35 } },
  glow: { time: [0, 0, 0, 0.7, 0.8, 1], k: [0, 0, 0, 0.7, 0.85, 1] }, // her model's glow: s it lasts, how strong (hero-wear.js WEAR.pulse)
  // the +name lines: at most at once; s each lives; px it rises; the share of its life in which it goes out; m over
  // her feet it begins; s it comes in bigger, and how much; px between two at once
  line: { n: 4, life: 1.4, rise: 50, fade: 0.4, head: 2.2, pop: 0.14, popK: 1.6, gap: 24 },
  // the bigger line on the screen: s it lives, by tier; s it comes in, and from how much bigger; the share of its life in which it goes out
  call: { life: [0, 0, 0, 2.2, 2.6, 3.4], pop: 0.2, popK: 1.8, fade: 0.25 },
  edge: { from: 5, time: 0.6, see: 0.75, rise: 0.2 }, // the screen's edges glow: from this tier; s; how strong; the share of its time it comes in
  nudge: { from: 5, time: 1, m: 0.5, rise: 0.3 }, // the camera pushed in along its look and back: from this tier; s; m at most; the share of its time it comes in
  level: { color: '#ffd76a', tier: 4, big: 5 }, // a level won: its colour (the feed's own for it); the moment of which tier it is; with a new spell or rank
};
// what the bigger line calls it (its colour's word, in the CSS's capitals; a gold one between stars: index.html)
const CALL = {
  item: ['', '', '', 'Синяя вещь', 'Красная вещь', 'Золотая вещь'],
  card: ['', '', '', 'Синяя карта', 'Красная карта', 'Золотая карта'],
  cube: ['', '', '', 'Синий куб заточки', 'Красный куб заточки', 'Золотой куб заточки'],
};

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = k => 1 - (1 - k) * (1 - k);
// up over its share `rise` of the time, then down: 0 → 1 → 0
const swell = (k, rise) => (k < rise ? ease(k / rise) : 1 - ease((k - rise) / (1 - rise)));

export class LootFx {
  /**
   * @param {import('./drops-view.js').DropsView} drops  what is taken, as it reaches her
   * @param {import('./juice-fx.js').JuiceFx} juice  its stars and its rings
   * @param {{took:(tier:number) => void}} sound
   * @param {HTMLElement | null} hud  where the lines go
   */
  constructor(drops, juice, sound, hud) {
    this.drops = drops;
    this.juice = juice;
    this.sound = sound;
    const div = (cls, id = '') => {
      const el = document.createElement('div');
      el.className = cls;
      if (id) el.id = id;
      el.hidden = true;
      if (hud) hud.append(el);
      return el;
    };
    /** The +name lines over her. @type {{el:HTMLElement, age:number, live:boolean}[]} */
    this.lines = Array.from({ length: MOMENT.line.n }, () => ({ el: div('droppop'), age: 0, live: false }));
    // the bigger line: what it is, then its name
    this.call = { el: div('lootcall', 'lootcall'), head: document.createElement('i'), name: document.createElement('b'), age: 0, life: 0 };
    this.call.el.append(this.call.head, this.call.name);
    this.edge = { el: div('lootglow', 'lootglow'), age: 0, live: false };
    this.nudge = { age: 0, live: false };
    this.glow = { tier: 0, age: 0 }; // her model's glow, while it lasts
    this.p = new THREE.Vector3();
    this.v = new THREE.Vector3();
    /** The moments begun so far, by tier (the page's test and the pictures). */
    this.count = [0, 0, 0, 0, 0, 0];
    this.heard = -1; // the last event of the Sim taken up
  }

  // a drop has just reached her
  begin(o, W) {
    const M = MOMENT, d = o.d, tier = d.tier, color = LOOT.colors[tier];
    this.count[tier]++;
    this.juice.star(o.x, o.y, o.z, M.pop[tier], color);
    this.sound.took(tier);
    if (tier < M.rare) {
      const line = this.lines.find(l => !l.live) || this.lines.reduce((a, b) => (a.age > b.age ? a : b));
      Object.assign(line, { age: 0, live: true });
      line.el.textContent = nameOf(d);
      line.el.style.color = color;
      return;
    }
    this.moment(tier, color, CALL[d.what][tier], nameOf(d), o.x, o.feet, o.z, W);
  }

  /**
   * A moment of a tier from blue (3..5) round her feet: the ring wave, her glow, the bigger line (`head`, then
   * `name`) in `color` (`cls`: a class more for the line, the style sheet's: a level's number is bigger); the rarest:
   * the screen's edges and the camera's push too.
   */
  moment(tier, color, head, name, x, feet, z, W, cls = '') {
    const M = MOMENT;
    this.juice.ring(W, x, feet, z, M.wave.r[tier], M.wave.look, color);
    if (tier >= M.edge.from) this.juice.ring(W, x, feet, z, M.wave.r[tier], M.wave.inner, color);
    this.glow = { tier, age: 0 };
    const C = this.call;
    Object.assign(C, { age: 0, life: M.call.life[tier] });
    C.head.textContent = head;
    C.name.textContent = name;
    C.el.style.color = color;
    C.el.className = `lootcall t${tier}${cls}`;
    if (tier >= M.edge.from) {
      Object.assign(this.edge, { age: 0, live: true });
      this.edge.el.style.background = `radial-gradient(ellipse closest-side, #0000 74%, ${color} 135%)`; // (only the edges: the middle, where she is, clear)
    }
    if (tier >= M.nudge.from) Object.assign(this.nudge, { age: 0, live: true });
  }

  // what came to her with no drop taken: the rarest thing of a chest, from blue; a level won
  told(sim, at) {
    const M = MOMENT, W = sim.world;
    for (const e of sim.events) {
      if (e.n <= this.heard) continue;
      if (e.kind === 'lvlUp') {
        const big = e.rank || (e.spells && e.spells.length);
        this.moment(big ? M.level.big : M.level.tier, M.level.color, 'Новый уровень', `${e.lvl}${e.spells && e.spells.length ? ' · новое заклинание' : e.rank ? ` · ранг ${e.rank}` : ''}`, at.x, at.y, at.z, W, ' lvl');
      } else if (e.kind === 'chest' || e.kind === 'noobChest') {
        const best = (e.kind === 'chest' ? e.got : [{ what: 'item', ...e }]).filter(g => g.what === 'item' && g.tier >= M.rare).sort((a, b) => b.tier - a.tier)[0];
        if (!best) continue;
        this.count[best.tier]++;
        this.sound.took(best.tier);
        this.moment(best.tier, LOOT.colors[best.tier], CALL.item[best.tier], best.name, at.x, at.y, at.z, W);
      }
    }
    this.heard = sim.told;
  }

  /**
   * Once a frame, after the drops are drawn (drops-view.js) and the camera is put.
   * @param {import('../shared/sim.js').Sim} sim @param {THREE.PerspectiveCamera} camera
   * @param {{x:number, y:number, z:number}} at  where she is drawn
   * @param {number} moved  s the picture moves on in this frame (0: the game stands, and so does all of this)
   * @param {{flash:any} | null} [wear]  what she wears seen on her (hero-wear.js; it comes after the page's start)
   */
  update(sim, camera, at, moved, wear = null) {
    const M = MOMENT;
    for (const o of this.drops.took) this.begin(o, sim.world);
    if (this.heard < 0) this.heard = sim.told; // (what was told before the page's first frame is no moment)
    this.told(sim, at);
    // the +name lines: they pop in over her head, rise and go out; two at once one over the other
    let k = 0;
    for (const l of this.lines) {
      if (!l.live) continue;
      l.age += moved;
      if (l.age >= M.line.life) {
        l.live = false;
        l.el.hidden = true;
        continue;
      }
      const p = this.p.set(at.x, at.y + M.line.head, at.z).project(camera), life = l.age / M.line.life;
      l.el.hidden = p.z > 1;
      const x = ((p.x + 1) / 2) * innerWidth, y = ((1 - p.y) / 2) * innerHeight - life * M.line.rise - k++ * M.line.gap;
      const big = 1 + (M.line.popK - 1) * (1 - clamp01(l.age / M.line.pop));
      l.el.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${big.toFixed(3)})`;
      l.el.style.opacity = clamp01((1 - life) / M.line.fade).toFixed(3);
    }
    // the bigger line: it comes in bigger, stays, goes out
    const C = this.call;
    if (C.life > 0) {
      C.age += moved;
      const life = C.age / C.life;
      C.el.hidden = life >= 1;
      if (life >= 1) C.life = 0;
      else {
        const big = 1 + (M.call.popK - 1) * (1 - ease(clamp01(C.age / M.call.pop)));
        C.el.style.transform = `translate(-50%, 0) scale(${big.toFixed(3)})`;
        C.el.style.opacity = clamp01((1 - life) / M.call.fade).toFixed(3);
      }
    }
    // the edges of the screen glow, the rarest
    const E = this.edge;
    if (E.live) {
      E.age += moved;
      E.live = E.age < M.edge.time;
      E.el.hidden = !E.live;
      if (E.live) E.el.style.opacity = (M.edge.see * swell(E.age / M.edge.time, M.edge.rise)).toFixed(3);
    }
    // her model glows in its colour (hero-wear.js reads it this frame)
    const G = this.glow;
    if (G.tier) {
      G.age += moved;
      const time = M.glow.time[G.tier];
      if (G.age >= time) G.tier = 0;
      else if (wear) wear.flash = { tier: G.tier, k: M.glow.k[G.tier] * swell(G.age / time, 0.12) };
    }
    // the camera pushed in along its own look and back (after it is put for this frame: camera.js puts it anew each frame)
    const N = this.nudge;
    if (N.live) {
      N.age += moved;
      N.live = N.age < M.nudge.time;
      if (N.live) camera.position.addScaledVector(camera.getWorldDirection(this.v), M.nudge.m * swell(N.age / M.nudge.time, M.nudge.rise));
    }
  }
}
