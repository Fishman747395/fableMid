// What makes a blow felt (the owner's video: a heroine on a meadow, each blow a burst of light): a star of sharp rays
// where a blow of hers lands (gold for a heavy one, cyan and white for a critical one or a spell's), a shock ring on
// the ground where her plunge lands and where a creature thrown up leaves the ground and comes down, a ribbon behind
// what she holds as she swings (the classes whose module draws none, and her plunge), a short streak behind her
// arrows; at a heavy blow the whole picture holds for a few hundredths of a second while the camera trembles (the
// Sim never stops: the page holds what it draws, game.js `keep`). The player may turn the holding and the shaking off.
// It decides nothing: it reads the blows the Sim has noted (sim.monsters.hits), its events (her plunge's `slam`), the
// creatures thrown (monsters.js `knock`), her swing, and where her model holds its weapon in this frame (views.js
// `held`). Everything is made once, as the module is made, and given to the video card in the first frames (HEAT).
import * as THREE from 'three';
import { ARCHER } from '../shared/config/classes.js';
import { bright } from './glow.js';
import { STREAK, HEAT, free, heat, beamShape, layBeam, loadPic, over, plainStreak } from './fx-parts.js';
import { Ribbon } from './blade-fx.js';
import { lay } from './monster-views.js';

// (the picture's own numbers, not the game's)
export const JUICE = {
  // a star burst: rays a star, s it lives, s it takes to open, rad/s it turns; m across by what the blow was;
  // `most`: m of a star for each metre it is from the camera at most (one by the camera never fills the picture: a
  // creature felled between her and the camera whited out a quarter of it); `tone`: its paint × this (its own
  // colour, not white: glow.js `bright` is 1.6), `see`: how well seen
  star: { n: 10, rays: 12, life: 0.24, open: 0.06, spin: 1.2, size: { light: 1.1, heavy: 2.4, crit: 2.8, spell: 2.2, slam: 3, fell: 2.6 }, most: 0.13, tone: 1, see: 0.85 },
  // its paint: a heavy blow's, a plain one's (gold); a critical one's and a spell's (cyan, white)
  gold: 0xffc04a, pale: 0xffe7b0, cyan: 0x7fe6ff,
  // a shock ring on the ground: s it lives, its band's width (a share of its radius); m from and to, how well seen:
  // her plunge's (times its reach), a creature leaving the ground, landing
  ring: { n: 8, life: 0.42, band: 0.14, slam: { from: 0.25, to: 1.3, see: 0.7 }, lift: { from: 0.2, to: 1.4, see: 0.6 }, land: { from: 0.4, to: 2.2, see: 0.8 } },
  // s the whole picture holds at a blow of hers: heavy, critical, her plunge landing, one that fells; most at once
  hold: { heavy: 0.07, crit: 0.06, slam: 0.09, fell: 0.05, most: 0.09 },
  shake: { slam: 0.55 }, // what her plunge adds to the camera's shake (fight-fx.js FX.shake)
  tremble: { m: 0.05, rate: 70 }, // m and how fast the camera trembles while the picture holds
  // the ribbon of what she holds, for the classes whose own module draws none: drawn while her swing is between the
  // shares `from` and `to`, and all through her plunge; its paint by class
  trail: { from: 0.2, to: 0.95, life: 0.16, plunge: 0.22, color: { assassin: 0xc08cff, healer: 0xffe6a0, warlock: 0xa6ff7a, archer: 0xbfe4ff, blade: 0xbfe4ff } },
  arrow: { n: 12, len: 3.6, wide: 0.45, color: 0xfff1c8 }, // the streak behind an arrow of hers: m long, m wide
};
const HEAVY = new Set(['heavy', 'plunge', 'car', 'lunge', 'phantom', 'aimed', 'pierce', 'finisher', 'doom', 'reap', 'surge', 'push']); // the blows that are heavy ones (hold the picture)
const GOLD = new Set(['slash', 'heavy', 'stab', 'arrow', 'bolt', 'shade', 'plunge', 'car', 'rain', 'trap']); // her plain blows and the heavy ones of steel: gold; the rest are spells'
const LIGHT = new Set(['slash', 'stab', 'arrow', 'bolt', 'shade', 'rain', 'trap', 'burn', 'curse', 'leech', 'storm']); // small stars
const OWN_RIBBON = new Set(['blade', 'assassin', 'kinetic']); // (blade-fx.js draws the katana's own ribbon through her cuts, Лерони's too; assassin-fx.js her daggers' crescents)
const KEY = 'gtamidfable.jolt'; // the player's choice: '0', the picture never holds nor shakes

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const seeded = i => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1; // (the same star every time: its rays' lengths)
const stored = () => {
  try {
    return localStorage.getItem(KEY) !== '0';
  } catch {
    return true;
  }
};

// A star of sharp rays lying in its own plane (it is turned to the camera): each ray a thin triangle from the middle,
// white there and gone at its tip.
function starShape(rays, seed) {
  const pos = [], col = [];
  for (let i = 0; i < rays; i++) {
    const a = ((i + seeded(seed + i) * 0.5) / rays) * Math.PI * 2, len = 0.45 + 0.55 * seeded(seed * 7 + i), w = 0.035 + 0.05 * seeded(seed * 3 + i);
    const cs = Math.cos(a), sn = Math.sin(a);
    pos.push(-sn * w, cs * w, 0, sn * w, -cs * w, 0, cs * len, sn * len, 0);
    col.push(1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  return g;
}

export class JuiceFx {
  /**
   * @param root  where its things go: the group of what glows (glow.js `root`)
   * @param {import('../shared/sim.js').Sim} sim
   * @param {import('./views.js').HeroView} heroView  says where what she holds is
   * @param {import('./fight-fx.js').FightFx} fightFx  its shake and its stillness follow the player's choice
   */
  constructor(root, sim, heroView, fightFx) {
    const J = JUICE, add = o => (root.add(free(o)), (o.visible = false), o);
    this.heroView = heroView;
    this.fightFx = fightFx;
    this.on = stored(); // the picture holds and shakes at a heavy blow
    fightFx.jolt = this.on;
    this.seen = sim.monsters.struck; // the last blow shown
    this.told = sim.told; // the last event heard
    this.hold = 0; // s the picture still holds
    this.began = false; // the hold has begun in this frame (what is drawn now is what it holds)
    this.kept = {}; // what is drawn while it holds
    this.clock = 0;
    this.flying = new Set(); // the creatures that were in the air a frame ago
    this.warm = HEAT.frames;
    this.a = new THREE.Vector3();
    this.b = new THREE.Vector3();
    // the stars: a few shapes, each star one of them with its own paint
    const shapes = [0, 1, 2].map(s => starShape(J.star.rays - s * 2, 11 + s * 5));
    this.stars = Array.from({ length: J.star.n }, (_, i) => ({
      mesh: add(new THREE.Mesh(shapes[i % shapes.length], new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, color: bright(J.gold) }))),
      left: 0, size: 1, turn: 0,
    }));
    // the shock rings: a band lying flat, a unit out to its edge
    const band = new THREE.RingGeometry(1 - J.ring.band, 1, 64).rotateX(-Math.PI / 2);
    this.rings = Array.from({ length: J.ring.n }, () => ({ mesh: add(new THREE.Mesh(band, new THREE.MeshBasicMaterial({ color: bright(J.pale), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }))), left: 0, from: 1, to: 1, see: 1 }));
    // the streaks behind her arrows, and the ribbon of what she holds (the streak's picture, as the blade's)
    const line = plainStreak(), shape = beamShape(STREAK.head);
    this.streaks = Array.from({ length: J.arrow.n }, () => add(new THREE.Mesh(shape, new THREE.MeshBasicMaterial(over(line, J.arrow.color, 0.85)))));
    this.ribbon = new Ribbon(root, line);
    this.paint = Object.fromEntries(Object.entries(J.trail.color).map(([k, c]) => [k, bright(c)])); // (the ribbon's, by class)
    /** Everything here that is drawn and is made hidden: given to the video card in the frames of the heat. */
    this.things = [...this.stars.map(s => s.mesh), ...this.rings.map(r => r.mesh), ...this.streaks];
    loadPic(STREAK.pic, tex => {
      for (const m of [this.ribbon.mesh.material, ...this.streaks.map(s => s.material)]) m.map = tex;
      this.warm = HEAT.frames;
    });
  }

  /** The player's choice on the start screen: whether the picture holds and shakes at a heavy blow. @param {HTMLElement | null} el */
  mount(el) {
    if (!el) return;
    el.innerHTML = '<label><input type="checkbox"> Стоп-кадр и тряска при ударах</label>';
    const box = /** @type {HTMLInputElement} */ (el.querySelector('input'));
    box.checked = this.on;
    for (const o of [box, el.querySelector('label')]) o.onclick = e => e.stopPropagation();
    box.onchange = () => this.choose(box.checked);
  }

  choose(on) {
    this.on = this.fightFx.jolt = on;
    if (!on) this.hold = 0;
    try {
      localStorage.setItem(KEY, on ? '1' : '0');
    } catch {}
  }

  /** Whether the picture holds now (game.js draws what it kept). */
  get holding() {
    return this.on && this.hold > 0;
  }

  /** What is drawn of a thing (her place, the cars'): while the picture holds, what was drawn as it began. */
  keep(key, now) {
    if (this.holding && !this.began && key in this.kept) return this.kept[key];
    return (this.kept[key] = now);
  }

  // a star where a blow landed (and where a thing taken reaches her: loot-fx.js)
  star(x, y, z, size, color) {
    const s = this.stars.find(o => o.left <= 0) || this.stars[0];
    Object.assign(s, { left: JUICE.star.life, size, turn: Math.random() * Math.PI * 2 });
    s.mesh.position.set(x, y, z);
    s.mesh.material.color.copy(bright(color, JUICE.star.tone));
  }

  // a shock ring on the ground; `r` m: the scale of its widening (JUICE.ring.slam, lift, land); its paint pale, or a
  // colour of its own (a rare thing taken: loot-fx.js)
  ring(W, x, y, z, r, look, color = JUICE.pale) {
    const o = this.rings.find(q => q.left <= 0) || this.rings[0];
    Object.assign(o, { left: JUICE.ring.life, from: look.from * r, to: look.to * r, see: look.see, W, x, y, z });
    o.mesh.material.color.copy(bright(color));
  }

  // the picture holds a while (the longest asked for, `most` at most)
  stand(s) {
    if (!this.on || s <= this.hold) return;
    this.began = this.hold <= 0;
    this.hold = Math.min(JUICE.hold.most, s);
  }

  /**
   * The blows that landed since the last frame, her plunge, the creatures thrown: stars, rings, the hold. Called
   * right after the Sim's steps of the frame, before anything is drawn (what holds is what is drawn now).
   * @param {import('../shared/sim.js').Sim} sim
   */
  take(sim) {
    const J = JUICE, W = sim.world;
    for (const b of sim.monsters.hits) {
      if (b.n <= this.seen || b.by !== 'hero') continue;
      const heavy = HEAVY.has(b.kind), gold = GOLD.has(b.kind) && !b.crit;
      const size = b.kind === 'plunge' ? J.star.size.heavy : b.crit ? J.star.size.crit : heavy ? J.star.size.heavy : b.fell ? J.star.size.fell : LIGHT.has(b.kind) ? J.star.size.light : J.star.size.spell;
      this.star(b.x, b.y, b.z, size, gold ? (heavy ? J.gold : J.pale) : J.cyan);
      if (heavy || b.crit || b.fell) this.stand(heavy ? J.hold.heavy : b.crit ? J.hold.crit : J.hold.fell);
    }
    this.seen = sim.monsters.struck;
    for (const e of sim.events) {
      if (e.n <= this.told || e.kind !== 'slam') continue;
      this.ring(W, e.x, e.y, e.z, e.r, J.ring.slam);
      this.ring(W, e.x, e.y, e.z, e.r * 0.6, J.ring.lift); // (a second, smaller one inside it: two of one width would be one white disc)
      this.star(e.x, e.y + 0.4, e.z, J.star.size.slam, J.gold);
      this.stand(J.hold.slam);
      if (this.on) this.fightFx.trauma = Math.min(1, this.fightFx.trauma + J.shake.slam);
    }
    this.told = sim.told;
    // the creatures thrown up: a ring where one leaves the ground, a wider one where it comes down
    const now = new Set();
    for (const m of sim.monsters.near) {
      if (!m.knock || !m.knock.air || m.gone) continue;
      now.add(m.id);
      if (!this.flying.has(m.id)) this.ring(W, m.x, m.y, m.z, Math.max(1, m.r * 1.5), J.ring.lift);
    }
    for (const id of this.flying) {
      const m = now.has(id) ? null : sim.monsters.near.find(o => o.id === id);
      if (m) this.ring(W, m.x, m.y, m.z, Math.max(1, m.r * 1.5), J.ring.land);
    }
    this.flying = now;
  }

  /**
   * One frame of what is seen.
   * @param {import('../shared/sim.js').Sim} sim @param camera  the three.js camera (put for this frame: it trembles while the picture holds)
   * @param {{x:number, y:number, z:number, yaw:number}} at  where she is drawn
   * @param {number} dt  s of this frame @param {number} moved  s the picture moves on in it (0: it stands, or the game is paused)
   */
  update(sim, camera, at, dt, moved) {
    const J = JUICE, h = sim.hero, eye = camera.position;
    this.began = false;
    this.hold = Math.max(0, this.hold - dt);
    this.clock += dt;
    if (this.holding) {
      const c = this.clock * J.tremble.rate, m = J.tremble.m;
      camera.position.set(eye.x + Math.sin(c * 1.3) * m, eye.y + Math.sin(c * 1.7 + 1) * m * 0.7, eye.z + Math.sin(c * 1.1 + 2) * m);
    }
    if (this.warm > 0) {
      heat(this.things, --this.warm > 0);
      for (const o of [...this.stars, ...this.rings]) o.left = 0;
      return;
    }
    // the stars open fast, turn a little and go out
    for (const s of this.stars) {
      s.mesh.visible = s.left > 0;
      if (!s.mesh.visible) continue;
      const age = 1 - s.left / J.star.life, open = clamp01((J.star.life - s.left) / J.star.open);
      s.mesh.quaternion.copy(camera.quaternion);
      s.mesh.rotateZ(s.turn + age * J.star.spin);
      s.mesh.scale.setScalar(Math.min(s.size, s.mesh.position.distanceTo(eye) * J.star.most) * (0.35 + 0.65 * open) * (1 + age * 0.25));
      s.mesh.material.opacity = J.star.see * (1 - age * age);
      s.left = Math.max(0, s.left - moved);
    }
    // the rings widen and fade, lying as the ground lies
    for (const r of this.rings) {
      r.mesh.visible = r.left > 0;
      if (!r.mesh.visible) continue;
      const age = 1 - r.left / J.ring.life, k = 1 - (1 - age) ** 3;
      lay(r.mesh, r.W, r.x, r.y, r.z);
      r.mesh.scale.setScalar(r.from + (r.to - r.from) * k);
      r.mesh.material.opacity = r.see * (1 - age);
      r.left = Math.max(0, r.left - moved);
    }
    // the ribbon of what she holds: through her swing (the classes with none of their own), and her plunge
    const T = J.trail, p = h.swing >= 0 ? h.swing / h.cast : -1, mine = !h.inCar && !h.dead;
    const live = mine && (h.plunge || (!OWN_RIBBON.has(h.cls) && h.cls !== 'archer' && !h.spell && p >= T.from && p <= T.to));
    if (live && moved > 0 && this.heroView.held(this.a, this.b)) this.ribbon.add(this.a, this.b);
    if (!mine) this.ribbon.clear();
    this.ribbon.update(moved, h.plunge ? T.plunge : T.life);
    this.ribbon.mesh.material.color.copy(h.plunge ? this.paint.blade : this.paint[h.cls] || this.paint.blade);
    // a streak behind each arrow of hers in flight (the piercing one has its beam: archer-fx.js)
    const arrows = sim.archer.arrows.filter(a => a.kind !== 'pierce');
    this.streaks.forEach((s, i) => {
      const a = arrows[i];
      s.visible = !!a && a.flown > 0.3;
      if (s.visible) layBeam(s, a.x, a.y + ARCHER.arrow.chest, a.z, a.dx, 0, a.dz, Math.min(J.arrow.len, a.flown) / (STREAK.head - STREAK.tail), J.arrow.wide, eye);
    });
  }
}
