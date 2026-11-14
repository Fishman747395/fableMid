// What the healer's bolt and spells put into the picture: the bolt of light, a lightning that flies at its creature
// from her sceptre and stands a moment between the two as it lands; the pillar of light and the rising motes of a
// heal, with the number it gave; the circle under her and the light at her sceptre while she gathers the great
// heal; the leaves of light about a friend that is being renewed; the golden bubble of a shield, which swells at a
// blow and bursts when it is broken; the wave of the cleansing; the wings over the raised and over one her
// sanctuary has kept; the sanctuary's seal on the ground. It decides nothing: it reads what the Sim has
// (sim.healer, her spell, the blows noted in sim.monsters.hits, what was told in sim.events) and where her model's
// hand holds the sceptre in this frame (views.js `held`), and shows it. The plain sparks and the numbers of every
// blow are fight-fx.js's.
// Everything here is made once, when the module is made, and shown or hidden: nothing is built in a frame. It goes
// into the group of what glows (glow.js `root`): with the glow on, it shines. But for what is metres wide (the
// sanctuary's seal, the cleansing's wave): the glow of such a thing whitens the whole picture, so these two lie in
// the scene itself, as they are painted.
import * as THREE from 'three';
import { HERO } from '../shared/config/core.js';
import { HEALER } from '../shared/config/classes.js';
import { bright } from './glow.js';
import { Sparks, softDot } from './archer-fx.js';
import { STREAK, HEAT, Streaks, beamShape, free, heat, layBeam, loadPic, over, plainStreak } from './fx-parts.js';
import { lay } from './monster-views.js';

// (the picture's own numbers, not the game's)
const LOOK = {
  // what her things are painted with: [the thing, its brightest, its darkest]
  gold: [0xffd76a, 0xfff1c8, 0xffa82a], light: [0xfff0c0, 0xffffff, 0xffd98a], green: [0x7dffa0, 0xe0ffd8, 0x3fd07a],
  // a lightning: `parts` pieces of the lightning's picture end to end, each `wide` m wide, through points thrown
  // up to `sway` m off the straight way (no more than this share of a piece's length), thrown anew every `crackle` s.
  // Seen from behind her, where a straight line of light is all but a dot, its zigzag is still a lightning
  zap: { parts: 6, wide: 0.9, sway: 0.8, share: 0.35, crackle: 0.045 },
  // the bolt: a lightning from her sceptre to where it has flown, with a glowing head `head` m across; how many are
  // drawn at once; it leaves a spark every `every` m (`most` a frame), each living `life` s and drifting at `drift` m/s
  bolt: { n: 3, head: 1, every: 0.45, most: 12, life: [0.2, 0.45], drift: 1.2 },
  // as a bolt lands the lightning stands between her sceptre and the struck: how many at once, s, how well it is seen
  arc: { n: 3, life: 0.16, see: 0.95 },
  // where a bolt lands: a burst m across, sparks, their speed m/s, their life s, their weight; at her sceptre as
  // one leaves: a star m across and sparks
  hit: { size: 2, sparks: 18, speed: [1.5, 6], life: [0.25, 0.6], g: 4 },
  loose: { size: 0.9, sparks: 7 },
  // What is big and solid (a burst, a pillar, the wings) is painted in a deep tone and seen through: with its own
  // glow laid over it, a white one would be a white blot that hides her. `tint`: its paint; `see`: how well it is
  // seen at its most
  solid: { tint: 0xffc060, heal: 0x9dffa0, see: 0.5 },
  // a burst (the picture that grows and goes out): how many at once, s it lives, it begins at this share of its size
  burst: { n: 10, life: 0.32, from: 0.4 },
  // a pillar of light on the healed: [m wide, m tall] of a quick heal, of the great one, of a raising; s it is
  // seen; it grows taller by this share as it goes out; how many at once
  pillar: { n: 4, mend: [1.5, 4], grace: [2.4, 7.5], raise: [2.6, 8], life: 0.75, rise: 0.3 },
  // a heal: motes that rise about the healed (so many, and so many of the great one), within r m of it, at these
  // m/s, living s; a burst m across over the head of the one the great heal is for
  heal: { sparks: 22, great: 60, r: 0.8, up: [1.2, 3.2], life: [0.5, 1.1], greatBurst: 2.4 },
  // gathering the great heal: the circle under her grows from..to m, how well it is seen; sparks a second come to
  // her sceptre from r m about it in `life` s; the light there is `flare` m across at the end
  charge: { from: 0.9, to: 2.6, see: 0.95, rate: 70, r: 1.5, life: 0.34, flare: 2.2 },
  // a renewal: the circle under the friend, m wider than its body, how well it is seen; motes a second rising
  // about it at these m/s, living s
  renew: { r: 0.9, see: 0.8, rate: 10, up: [0.7, 1.6], life: [0.7, 1.3], laid: 22 },
  // the shield: a bubble this many times the friend's height across; how well it is seen worn out and whole; it
  // beats `beat` rad/s by the share `swell`; struck, it is bright and bigger by `hit` for `struck` s; broken: a burst
  // m across and shards
  ward: { size: 1.45, see: [0.5, 0.95], beat: 3, swell: 0.04, hit: 0.16, struck: 0.25, laid: 2, broke: 2.6, shards: 46 },
  // the cleansing: the wave grows from this share of its reach to the whole of it in `life` s; sparks on each
  // creature it cleansed
  purge: { n: 2, from: 0.12, life: 0.55, see: 0.95, sparks: 16 },
  // the wings over the raised and the kept: m across, they rise m in s
  wings: { n: 2, size: 3.2, rise: 1.1, life: 1.2, over: 0.75 },
  raise: { sparks: 110, burst: 2.4 },
  // the sanctuary: how well its seal is seen; it comes in `open` s and goes out over its last `close` s; it turns
  // rad/s; motes a second rise from it at these m/s, living s; laid: a burst m across and sparks round its edge
  haven: { see: 0.92, open: 0.35, close: 1, turn: 0.12, rate: 46, up: [0.8, 2.4], life: [0.8, 1.7], burst: 3, laid: 70 },
  // her dash: a streak of light, m wide; how many at once, s one is seen after its end, m its tail is longer than the way
  streak: { n: 2, wide: 1.3, life: 0.35, tail: 1 },
  spin: 0.55, // rad/s a circle turns
  low: 0.5, // on the lowest graphics: this share of the sparks
};
// The pictures Higgsfield drew (tools/hf/), made .png whose black is see-through (tools/hf/light-pic.py): they are
// drawn over the world, so that they show on bright sand as on dark tarmac. The star is the archer's (light on
// black, added). Until one has come, or if it never does, the plain shape it stands for is drawn.
const PICS = {
  bolt: 'assets/fx/bolt-light.png', burst: 'assets/fx/burst-light.png', haven: 'assets/fx/circle-haven.png', heal: 'assets/fx/circle-heal.png',
  ward: 'assets/fx/ward.png', pillar: 'assets/fx/pillar.png', wave: 'assets/fx/wave-light.png', wings: 'assets/fx/wings.png', flare: 'assets/fx/flare.jpg',
};
// the lightning in its picture: it runs from the share `tail` of the picture's width to its point at `tip`
const BOLT = { tail: 0.05, tip: 0.94 };

const between = ([lo, hi]) => lo + Math.random() * (hi - lo);
const pick = list => list[(Math.random() * list.length) | 0];
const hot = list => list.map(c => bright(c));
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); // (a square lying on the ground, a unit from its middle to its side)
// (a picture keeps its own colours, or is painted in a tone: painted brighter, its glow whitens the whole screen)
const paint = (map, tint = 0xffffff) => ({ ...over(map, 0xffffff), color: new THREE.Color(tint), opacity: 0 });
const mid = new THREE.Vector3(), step = new THREE.Vector3();

/**
 * A lightning between two places: pieces of the lightning's picture end to end, through points thrown off the
 * straight way and thrown anew again and again, so that it crackles (the numbers: LOOK.zap).
 */
class Lightning {
  /** @param add  puts a thing among those that glow, hidden, and returns it @param shape  a beam's (fx-parts.js) @param mat  its paint: one for all its pieces */
  constructor(add, shape, mat) {
    const n = LOOK.zap.parts;
    this.mat = mat;
    this.parts = Array.from({ length: n }, () => add(new THREE.Mesh(shape, mat)));
    this.off = new Float32Array((n + 1) * 3); // how far each point between two pieces is thrown off the straight way
    this.turn = -1; // the number of the last throw
  }

  hide() {
    for (const p of this.parts) p.visible = false;
  }

  /** It stands from `from` to `to`, seen this well. @param {number} turn  the number of the throw now (it grows as time goes) @param eye  where the camera is */
  lay(from, to, see, turn, eye) {
    const Z = LOOK.zap, n = this.parts.length, far = from.distanceTo(to), sway = Math.min(Z.sway, (far / n) * Z.share), off = this.off;
    if (turn !== this.turn) {
      this.turn = turn;
      for (let i = 3; i < n * 3; i++) off[i] = Math.random() * 2 - 1; // (its two ends stay where they are)
    }
    this.mat.opacity = see;
    mid.copy(from);
    this.parts.forEach((p, i) => {
      const t = (i + 1) / n, j = (i + 1) * 3;
      step.lerpVectors(from, to, t);
      step.set(step.x + off[j] * sway, step.y + off[j + 1] * sway * 0.7, step.z + off[j + 2] * sway);
      p.visible = true;
      layBeam(p, step.x, step.y, step.z, step.x - mid.x, step.y - mid.y, step.z - mid.z, mid.distanceTo(step) / (BOLT.tip - BOLT.tail), Z.wide * ((turn + i) % 2 ? 1 : -1), eye);
      mid.copy(step);
    });
  }
}

// a soft ring of light: what a circle on the ground is drawn with until its picture has come
function softRing() {
  const n = 64, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x - (n - 1) / 2, y - (n - 1) / 2) / (n / 2), a = Math.max(0, 1 - Math.abs(r - 0.88) / 0.1) ** 2;
      data.set([255, 255, 255, Math.round(a * 255)], (y * n + x) * 4);
    }
  const tex = new THREE.DataTexture(data, n, n);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export class HealerFx {
  /**
   * @param root  where its things go: the group of what glows (glow.js `root`)
   * @param {import('../shared/sim.js').Sim} sim @param W  the map (the ground's slope under what lies on it)
   * @param {import('./views.js').HeroView} [heroView]  her model: it says where her sceptre is
   * @param {(x:number, y:number, z:number, text:string, kind:string) => void} [say]  a number over a place (fight-fx.js): what a heal gave
   */
  constructor(root, sim, W, heroView, say) {
    const L = LOOK, add = o => (root.add(free(o)), (o.visible = false), o);
    const wide = o => ((root.parent || root).add(free(o)), (o.visible = false), o); // (into the scene: what is metres wide does not glow)
    this.W = W;
    this.heroView = heroView;
    this.say = say || (() => {});
    this.k = 1; // the share of the sparks thrown (the graphics setting)
    this.clock = 0;
    this.warm = HEAT.frames; // frames left in which everything here is given to the video card (fx-parts.js HEAT)
    this.seen = sim.monsters.struck; // the number of the last blow shown
    this.told = sim.told; // the number of the last event shown
    this.hot = { gold: hot(L.gold), light: hot(L.light), green: hot(L.green) };
    this.ends = [new THREE.Vector3(), new THREE.Vector3()]; // the two ends of her sceptre
    this.tip = new THREE.Vector3(); // its head, or the place before her chest when her model holds nothing
    this.was = { x: 0, y: 0, z: 0 }; // where she was drawn a frame ago
    this.left = new WeakMap(); // a bolt → where its trail ends; a shield → what it could take a frame ago
    this.dot = softDot();
    this.ring = softRing();
    this.line = plainStreak();
    this.sparks = new Sparks(root, this.dot);
    this.streaks = new Streaks(add, L.streak.n, L.light[0], { y: HEALER.bolt.chest, life: L.streak.life, tail: L.streak.tail });
    const sprite = (map, tint) => add(new THREE.Sprite(new THREE.SpriteMaterial(paint(map, tint))));
    const star = () => add(new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color: bright(L.light[0]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    // a circle on the ground: a group that is laid as the ground lies, and in it the picture, which turns. It is
    // drawn after the other see-through things (the runway's marks are such: they would be drawn over it)
    const circle = (map, put = add) => {
      const pic = new THREE.Mesh(flat, new THREE.MeshBasicMaterial(paint(map)));
      pic.renderOrder = 1;
      const g = put(new THREE.Group().add(pic)); // (the picture is in the group before it is put: `free` must reach it, or it is culled in the frames of the heat and first sent at the first cast)
      return { g, pic, mat: pic.material };
    };

    // the bolts: each a lightning from her sceptre to where it has flown, and a glowing head
    const shape = beamShape(BOLT.tip), zap = () => new Lightning(add, shape, new THREE.MeshBasicMaterial(over(this.line, L.light[0])));
    this.headPaint = new THREE.SpriteMaterial({ map: this.dot, color: bright(L.light[1]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.bolts = Array.from({ length: L.bolt.n }, () => ({ zap: zap(), head: add(new THREE.Sprite(this.headPaint)) }));
    // the lightning that stands between her sceptre and the struck as a bolt lands (each goes out by itself)
    this.arcs = Array.from({ length: L.arc.n }, () => ({ zap: zap(), left: 0, from: new THREE.Vector3(), to: new THREE.Vector3() }));
    this.zaps = [...this.bolts, ...this.arcs].map(o => o.zap);
    // the bursts: a picture that faces the camera, grows and goes out
    this.bursts = Array.from({ length: L.burst.n }, () => ({ s: sprite(this.dot, L.solid.tint), left: 0, size: 1, see: L.solid.see }));
    // the stars: at her sceptre as a bolt leaves, and the light there while she gathers the great heal
    this.stars = Array.from({ length: 2 }, () => ({ s: star(), left: 0, size: 1, see: 1 }));
    this.charge = star();
    // the pillars of light: pictures that stand on the ground and face the camera
    this.pillars = Array.from({ length: L.pillar.n }, () => {
      const s = sprite(this.dot, L.solid.tint);
      s.center.set(0.5, 0);
      return { s, left: 0, w: 1, h: 1 };
    });
    // the wings
    this.wings = Array.from({ length: L.wings.n }, () => ({ s: sprite(this.dot, L.solid.tint), left: 0, x: 0, y: 0, z: 0 }));
    // the circles of healing: under her while she gathers the great heal, and under each friend that is renewed
    this.gather = circle(this.ring);
    this.renews = Array.from({ length: 2 }, () => circle(this.ring));
    // the shields: a bubble about each friend
    this.wards = Array.from({ length: 2 }, () => ({ s: sprite(this.dot), struck: 0 }));
    // the waves of the cleansing
    this.waves = Array.from({ length: L.purge.n }, () => ({ ...circle(this.ring, wide), left: 0, r: 1 }));
    // the sanctuary's seal
    this.haven = circle(this.ring, wide);
    /** Everything here that is drawn and is made hidden: given to the video card in the frames of the heat. */
    this.things = [
      ...this.zaps.flatMap(z => z.parts), ...this.bolts.map(b => b.head), ...this.bursts.map(b => b.s), ...this.stars.map(b => b.s), this.charge, ...this.pillars.map(p => p.s), ...this.wings.map(w => w.s),
      this.gather.g, ...this.renews.map(c => c.g), ...this.wards.map(w => w.s), ...this.waves.map(w => w.g), this.haven.g, ...this.streaks.list.map(s => s.mesh),
    ];

    // the pictures, each put where its plain shape was as soon as it has come
    const load = (url, put) => loadPic(url, tex => (put(tex), (this.warm = HEAT.frames)));
    const on = mats => tex => mats.forEach(m => (m.map = tex));
    load(PICS.bolt, tex => this.zaps.forEach(z => ((z.mat.map = tex), z.mat.color.set(0xffffff)))); // (its own colours from now on)
    load(PICS.burst, on(this.bursts.map(b => b.s.material)));
    load(PICS.flare, on([this.headPaint, this.charge.material, ...this.stars.map(b => b.s.material)]));
    load(PICS.pillar, on(this.pillars.map(p => p.s.material)));
    load(PICS.wings, on(this.wings.map(w => w.s.material)));
    load(PICS.heal, on([this.gather.mat, ...this.renews.map(c => c.mat)]));
    load(PICS.ward, on(this.wards.map(w => w.s.material)));
    load(PICS.wave, on(this.waves.map(w => w.mat)));
    load(PICS.haven, on([this.haven.mat]));
    load(STREAK.pic, on(this.streaks.list.map(s => s.mesh.material)));
  }

  /** The graphics setting: on the lowest one, fewer sparks. */
  setQuality(q) {
    this.k = q.shadows ? 1 : LOOK.low;
  }

  // a burst at a place, `size` m across
  burst(x, y, z, size) {
    const b = this.bursts.find(o => o.left <= 0) || this.bursts[0];
    b.left = LOOK.burst.life;
    b.size = size;
    b.s.position.set(x, y, z);
    b.s.material.rotation = Math.random() * Math.PI;
  }

  // a pillar of light that stands on a place, [m wide, m tall], of a paint
  pillar(x, y, z, [w, h], tint = LOOK.solid.tint) {
    const p = this.pillars.find(o => o.left <= 0) || this.pillars[0];
    Object.assign(p, { left: LOOK.pillar.life, w, h });
    p.s.position.set(x, y, z);
    p.s.material.color.set(tint);
  }

  // the wings open over a body
  spread(at) {
    const w = this.wings.find(o => o.left <= 0) || this.wings[0];
    Object.assign(w, { left: LOOK.wings.life, x: at.x, y: at.y + at.h * LOOK.wings.over, z: at.z });
  }

  // motes of light rise about a body
  motes(at, n, colors, up, life, r = LOOK.heal.r) {
    for (let i = Math.round(n); i > 0; i--) {
      const a = Math.random() * Math.PI * 2, d = (at.r + r) * Math.sqrt(Math.random());
      this.sparks.add(at.x + Math.cos(a) * d, at.y + Math.random() * at.h * 0.6, at.z + Math.sin(a) * d, 0, between(up), 0, between(life), pick(colors));
    }
  }

  /**
   * @param {import('../shared/sim.js').Sim} sim
   * @param camera  the three.js camera (a bolt's picture turns its face to it)
   * @param {{x:number, y:number, z:number, yaw:number}} at  where she is drawn
   * @param {number} dt  s of this frame (0: the game is paused)
   */
  update(sim, camera, at, dt) {
    const H = sim.healer, L = LOOK, h = sim.hero, hot = this.hot, sparks = this.sparks, k = this.k, eye = camera.position, chest = HEALER.bolt.chest;
    const mine = h.cls === 'healer' && !h.inCar && !h.dead;
    this.clock += dt;
    if (this.warm > 0) {
      // (the frames of the heat: nothing of hers is shown, and what was being shown is dropped)
      heat(this.things, --this.warm > 0);
      for (const o of [...this.bursts, ...this.stars, ...this.pillars, ...this.wings, ...this.waves, ...this.arcs, ...this.streaks.list]) o.left = 0;
      return;
    }
    // her sceptre's head: where her model holds it in this frame (no model to ask: before her, at her chest)
    if (mine && this.heroView && this.heroView.held(this.ends[0], this.ends[1])) this.tip.copy(this.ends[1]);
    else this.tip.set(at.x + Math.sin(at.yaw) * 0.5, at.y + chest, at.z + Math.cos(at.yaw) * 0.5);
    const tip = this.tip, pet = sim.pet.it;
    // a friend as it is drawn: where, how tall, how wide (null: her pet is not there)
    const friend = who => (who === 'hero' ? { x: at.x, y: at.y, z: at.z, h: HERO.h, r: HERO.r } : pet && !pet.riding ? { x: pet.x, y: pet.y, z: pet.z, h: pet.h, r: pet.r } : null);

    // what she has just done (sim.events)
    for (const e of sim.events) {
      if (e.n <= this.told) continue;
      const who = e.who ? friend(e.who) : null;
      if (e.kind === 'bolt') {
        const s = this.stars.find(o => o.left <= 0) || this.stars[0];
        Object.assign(s, { left: L.burst.life, size: L.loose.size });
        s.s.position.copy(tip);
        sparks.puff(tip.x, tip.y, tip.z, L.loose.sparks * k, hot.light, [1, 4], [0.15, 0.35]);
      } else if (e.kind === 'heal' && who) {
        // (a part of the great heal, or nothing given: no pillar; what was given is said over the healed)
        if (e.great) (this.pillar(who.x, who.y, who.z, L.pillar.grace), this.spread(who), this.burst(who.x, who.y + who.h + 0.8, who.z, L.heal.greatBurst));
        else if (e.hp > 0) this.pillar(who.x, who.y, who.z, L.pillar.mend, L.solid.heal);
        if (e.hp > 0) (this.motes(who, (e.great ? L.heal.great : L.heal.sparks) * k, [...hot.green, hot.gold[1]], L.heal.up, L.heal.life), this.say(who.x, who.y + who.h + 0.3, who.z, '+' + e.hp, 'heal'));
      } else if (e.kind === 'renew' && who) this.motes(who, L.renew.laid * k, hot.green, L.heal.up, L.heal.life);
      else if (e.kind === 'ward' && who) this.burst(who.x, who.y + who.h * 0.5, who.z, L.ward.laid);
      else if (e.kind === 'wardEnd' && e.broke) {
        this.burst(e.x, e.y + HERO.h * 0.5, e.z, L.ward.broke);
        sparks.puff(e.x, e.y + HERO.h * 0.5, e.z, L.ward.shards * k, hot.gold, [2, 7], [0.3, 0.7], 9);
      } else if (e.kind === 'purge') {
        const w = this.waves.find(o => o.left <= 0) || this.waves[0];
        Object.assign(w, { left: L.purge.life, r: HEALER.purge.r });
        lay(w.g, this.W, e.x, e.y, e.z);
        // (the creatures it cleansed: those in its circle, weak from this step)
        for (const m of sim.monsters.near)
          if (!m.dead && !m.gone && m.ail.weak > 0 && Math.hypot(m.x - e.x, m.z - e.z) <= HEALER.purge.r + m.r) sparks.puff(m.x, m.y + m.h * 0.6, m.z, L.purge.sparks * k, hot.light, [1, 4], [0.3, 0.7], -2);
      } else if (e.kind === 'raised' || e.kind === 'kept') {
        const b = e.kind === 'raised' || e.who === 'pet' ? friend('pet') : friend('hero');
        if (!b) continue;
        this.spread(b);
        this.burst(b.x, b.y + b.h * 0.6, b.z, L.raise.burst);
        if (e.kind === 'raised') (this.pillar(b.x, b.y, b.z, L.pillar.raise), this.motes(b, L.raise.sparks * k, [...hot.gold, hot.light[1]], L.heal.up, L.heal.life, 1.2));
      } else if (e.kind === 'haven') {
        this.burst(e.x, e.y + 1, e.z, L.haven.burst);
        for (let i = 0; i < L.haven.laid * k; i++) {
          const a = (i / L.haven.laid) * Math.PI * 2, r = HEALER.haven.r;
          sparks.add(e.x + Math.cos(a) * r, e.y + 0.2, e.z + Math.sin(a) * r, 0, between(L.haven.up) * 1.5, 0, between(L.haven.life), pick(hot.gold));
        }
      }
    }
    this.told = sim.told;

    // where her bolts have landed (sim.monsters.hits): a burst, sparks, and the lightning from her sceptre to the struck
    for (const b of sim.monsters.hits) {
      if (b.n <= this.seen || b.by !== 'hero' || b.kind !== 'bolt') continue;
      this.burst(b.x, b.y, b.z, L.hit.size * (b.crit ? 1.5 : 1));
      sparks.puff(b.x, b.y, b.z, L.hit.sparks * k, hot.light, L.hit.speed, L.hit.life, L.hit.g);
      if (!mine) continue;
      const a = this.arcs.find(o => o.left <= 0) || this.arcs[0];
      a.left = L.arc.life;
      a.from.copy(tip);
      a.to.set(b.x, b.y, b.z);
    }
    this.seen = sim.monsters.struck;

    // what flies: a lightning from her sceptre to where the bolt is, thrown anew again and again, its glowing head,
    // and sparks left along the way it came since the last frame
    const turned = Math.floor(this.clock / L.zap.crackle);
    this.bolts.forEach(({ zap, head }, i) => {
      const b = H.bolts[i];
      head.visible = !!b;
      if (!b) return zap.hide();
      const y = b.y + chest;
      head.position.set(b.x, y, b.z);
      head.scale.setScalar(L.bolt.head * (0.85 + 0.3 * Math.random()));
      if (mine) zap.lay(tip, head.position, 1, turned + i, eye);
      else zap.hide(); // (she is no healer any more: the bolt flies on, a light alone)
      const from = this.left.get(b) || { x: b.x - b.dx, y, z: b.z - b.dz }, far = Math.hypot(b.x - from.x, b.z - from.z);
      const n = dt > 0 ? Math.min(L.bolt.most, Math.round((far / L.bolt.every) * k)) : 0;
      for (let j = 0; j < n; j++) {
        const t = (j + Math.random()) / n, d = L.bolt.drift;
        sparks.add(from.x + (b.x - from.x) * t, y + (Math.random() - 0.5) * 0.3, from.z + (b.z - from.z) * t, (Math.random() - 0.5) * d, (Math.random() - 0.5) * d, (Math.random() - 0.5) * d, between(L.bolt.life), pick(hot.light));
      }
      if (dt > 0) this.left.set(b, Object.assign(from, { x: b.x, z: b.z }));
    });
    this.arcs.forEach((a, i) => {
      if (a.left <= 0) return a.zap.hide();
      a.zap.lay(a.from, a.to, L.arc.see * clamp01(a.left / L.arc.life) ** 0.5, turned + i, eye);
      a.left = Math.max(0, a.left - dt);
    });
    // carried by her dash: a streak of light from where it began to where she is
    this.streaks.follow(mine && !!h.rush && dt > 0, L.streak.wide, this.was, at);
    Object.assign(this.was, { x: at.x, y: at.y, z: at.z });
    this.streaks.update(dt, eye);

    // gathering the great heal: the circle under her grows and turns, sparks come to her sceptre, the light there grows
    const sp = mine && h.spell && h.spell.kind === 'grace' ? h.spell : null, C = L.charge;
    this.gather.g.visible = this.charge.visible = !!sp;
    if (sp) {
      const full = Math.min(1, sp.t / HEALER.grace.time);
      lay(this.gather.g, this.W, at.x, at.y, at.z);
      this.gather.g.scale.setScalar(C.from + (C.to - C.from) * full);
      this.gather.pic.rotation.y = this.clock * L.spin * 2;
      this.gather.mat.opacity = C.see * Math.min(1, full * 3);
      this.charge.position.copy(tip);
      this.charge.scale.setScalar(0.4 + C.flare * full);
      for (let n = dt > 0 ? Math.round(C.rate * dt * (0.4 + full) * k + Math.random() * 0.5) : 0; n > 0; n--) {
        const a = Math.random() * Math.PI * 2, up = Math.random() * 2 - 1, side = Math.sqrt(1 - up * up), ux = Math.cos(a) * side, uz = Math.sin(a) * side, v = C.r / C.life;
        sparks.add(tip.x + ux * C.r, tip.y + up * C.r, tip.z + uz * C.r, -ux * v, -up * v, -uz * v, C.life, pick(hot.gold));
      }
    }

    // the renewals: a circle of leaves under the friend, turning, and motes that rise about it
    this.renews.forEach((c, i) => {
      const r = H.renews[i], b = r ? friend(r.who) : null;
      c.g.visible = !!b;
      if (!b) return;
      lay(c.g, this.W, b.x, b.y, b.z);
      c.g.scale.setScalar(b.r + L.renew.r);
      c.pic.rotation.y = -this.clock * L.spin;
      c.mat.opacity = L.renew.see * Math.min(1, r.left); // (it goes out over its last second)
      if (dt > 0 && Math.random() < L.renew.rate * dt * k) this.motes(b, 1, hot.green, L.renew.up, L.renew.life, 0.3);
    });

    // the shields: a bubble about the friend, the fainter the less it can still take; struck, it flares
    this.wards.forEach((v, i) => {
      const w = H.wards[i], b = w ? friend(w.who) : null;
      v.s.visible = !!b;
      v.struck = Math.max(0, v.struck - dt);
      if (!b) return;
      const had = this.left.get(w);
      if (had !== undefined && w.hp < had) v.struck = L.ward.struck;
      this.left.set(w, w.hp);
      const hit = v.struck / L.ward.struck, size = Math.max(b.h, b.r * 2) * L.ward.size * (1 + Math.sin(this.clock * L.ward.beat) * L.ward.swell + hit * L.ward.hit);
      v.s.position.set(b.x, b.y + b.h * 0.5, b.z);
      v.s.scale.setScalar(size);
      v.s.material.opacity = Math.min(1, (L.ward.see[0] + (L.ward.see[1] - L.ward.see[0]) * (w.hp / w.max) + hit * 0.4) * Math.min(1, w.left * 2));
    });

    // the wave of the cleansing: it runs out from her and goes out
    for (const w of this.waves) {
      w.g.visible = w.left > 0;
      if (!w.g.visible) continue;
      const gone = 1 - w.left / L.purge.life;
      w.g.scale.setScalar(w.r * (L.purge.from + (1 - L.purge.from) * (1 - (1 - gone) ** 2)));
      w.mat.opacity = L.purge.see * (1 - gone ** 2);
      w.left = Math.max(0, w.left - dt);
    }

    // the sanctuary: its seal on the ground, turning slowly, and motes that rise from it
    const S = H.haven, V = L.haven;
    this.haven.g.visible = !!S;
    if (S) {
      const r = HEALER.haven.r;
      lay(this.haven.g, this.W, S.x, S.y, S.z);
      this.haven.g.scale.setScalar(r * Math.min(1, 0.6 + (0.4 * S.t) / V.open));
      this.haven.pic.rotation.y = this.clock * V.turn;
      this.haven.mat.opacity = V.see * Math.min(1, S.t / V.open, (HEALER.haven.life - S.t) / V.close);
      for (let n = dt > 0 ? Math.round(V.rate * dt * k + Math.random() * 0.5) : 0; n > 0; n--) {
        const a = Math.random() * Math.PI * 2, d = r * (Math.random() < 0.5 ? 1 : Math.sqrt(Math.random()));
        sparks.add(S.x + Math.cos(a) * d, S.y + 0.2, S.z + Math.sin(a) * d, 0, between(V.up), 0, between(V.life), pick(hot.gold));
      }
    }

    // the bursts and the stars grow and go out; the pillars rise and go out; the wings rise and go out
    for (const b of [...this.bursts, ...this.stars]) {
      b.left = Math.max(0, b.left - dt);
      b.s.visible = b.left > 0;
      if (!b.s.visible) continue;
      const gone = 1 - b.left / L.burst.life;
      b.s.scale.setScalar(b.size * (L.burst.from + (1 - L.burst.from) * gone));
      b.s.material.opacity = b.see * (1 - gone * gone);
    }
    for (const p of this.pillars) {
      p.left = Math.max(0, p.left - dt);
      p.s.visible = p.left > 0;
      if (!p.s.visible) continue;
      const gone = 1 - p.left / L.pillar.life;
      p.s.scale.set(p.w * (1 - 0.35 * gone), p.h * (1 + L.pillar.rise * gone), 1);
      p.s.material.opacity = L.solid.see * Math.min(1, gone * 8) * (1 - gone) ** 0.7;
    }
    for (const w of this.wings) {
      w.left = Math.max(0, w.left - dt);
      w.s.visible = w.left > 0;
      if (!w.s.visible) continue;
      const gone = 1 - w.left / L.wings.life, open = Math.min(1, gone * 5);
      w.s.position.set(w.x, w.y + L.wings.rise * gone, w.z);
      w.s.scale.set(L.wings.size * (0.5 + 0.5 * open), L.wings.size * 0.67, 1);
      w.s.material.opacity = L.solid.see * 1.3 * Math.min(1, gone * 6) * (1 - gone ** 2);
    }
    sparks.update(dt);
  }
}
