// What the blade's katana and spells put into the picture: the ribbon of light her katana leaves where it goes, the
// wave of each cut flying out to the blow's reach, the whirl of the storm, the streak and the after-images of the
// lunge, of the dash and of the phantom rush, the slashes across those the rush strikes, the burst where a blow of
// hers lands. It decides nothing: it reads what the Sim has (her swing, her spell, her rush, the blows noted in
// sim.monsters.hits) and where her model's hand holds the katana in this frame (views.js `held`), and shows it. The
// plain sparks, the numbers and the shake of every blow are fight-fx.js's. Лерони fights with the blade's chain: her
// cuts are drawn here too, in the colour of her blade of light (saber.js); the blade itself is kinetic-fx.js's.
// Everything here is made once, when the module is made, and shown or hidden: nothing is built in a frame. It goes
// into the group of what glows (glow.js `root`): with the glow on, it shines.
import * as THREE from 'three';
import { SLASH, SPELLS } from '../shared/config/core.js';
import { clone } from '../vendor/addons/utils/SkeletonUtils.js';
import { bright } from './glow.js';
import { Sparks, softDot } from './archer-fx.js';
import { STREAK, HEAT, Streaks, free, heat, loadPic, over } from './fx-parts.js';
import { stream } from './stream-loader.js';
import { saberColor } from './saber.js';
import { CUT } from './cut-curve.js';

// (the picture's own numbers, not the game's)
const LOOK = {
  // what her things are painted with, [the thing, its brightest, its darkest]: a cut, the heavy cut, what is of a rush
  gold: [0xffc46b, 0xfff1c8, 0xff8a2a], ember: [0xff8a3a, 0xffe0a8, 0xff3a1a], pale: [0x9fd0ff, 0xffffff, 0x5fa8ff],
  // the katana's ribbon: between the points at these shares of the way from its pommel to its tip (past 1: beyond
  // the tip); drawn while a swing is between the shares `from` and `to`; a piece of it is seen `life` s (in the
  // storm, carried by the lunge: longer); `n` pieces at most, `cuts` more put between two of them (a bend, not a
  // corner); a move of more than `gap` m in one frame breaks it (the phantom rush: she is somewhere else at once)
  trail: { span: [0.25, 1.3], from: 0.3, to: 0.92, life: 0.16, storm: 0.3, lunge: 0.25, n: 28, cuts: 3, gap: 2.5 },
  // her cut's fan (the blade's and Лерони's chain): the whole sweep of the blade, from by its hilt (`span`) to past
  // its tip, drawn from the moment the cut is let go (cut-curve.js: the end of the wind-up) to `to` of the swing;
  // over it a white edge (`core`: the shares of the blade it lies between, seen `life` × as long as the fan); the
  // heavy third cut: `wide` × as long a blade of light and seen `heavy` × as long
  fan: { span: [0.06, 1.22], to: 0.8, core: { span: [0.88, 1.12], life: 0.6 }, wide: 1.2, heavy: 1.7 },
  // the wave of a cut: let go at this share of the swing, `y` m over her feet, tilted `tilt` rad (it rises to her
  // left, as her katana does), seen `life` s; it flies out from the share `grow` of the blow's reach to all of it;
  // it lies across the blow's own arc and `wider` times that (its thin ends); its band is drawn from the share
  // `inner` of its outer edge to `outer` (past the edge: the picture's glow); the heavy cut's: this many times as
  // long seen, and a burst m across at her blade
  // the wave of a cut her katana sweeps the other way (her clip's name: views.js CHAIN) is its mirror, rising to her right
  wave: { n: 3, at: 0.48, y: 1.15, tilt: 0.24, life: 0.24, grow: 0.5, wider: 1.3, inner: 0.45, outer: 1.07, heavy: 1.5, flare: 3, back: ['cut2'] },
  // the storm's whirl: `y` m over her feet, it turns `spin` rad/s, comes in `open` s and goes in the last `close` s;
  // sparks a second flung from her blade's circle (m from her) at m/s
  storm: { y: 1, spin: 9, see: 0.6, open: 0.12, close: 0.25, sparks: 90, ring: 1.5, fling: [4, 9] },
  // a streak (the way of a lunge, of a dash, between two blows of the phantom rush): `y` m over the floor, m wide by
  // what it is of, seen s after she has gone; the picture's tail is m longer than her way
  streak: { n: 8, y: 1.1, wide: { lunge: 1.8, dash: 1.4, phantom: 1.3 }, life: 0.3, tail: 1.5 },
  // an after-image: her own shape left behind, of one colour, this well seen and gone in `life` s; one every `step`
  // m of a lunge or a dash, one where each blow of the phantom rush was struck from
  ghost: { n: 7, see: 0.4, life: 0.34, step: 2.6 },
  // a slash across a struck creature (the lunge, the phantom rush): a line of light m long, s
  cut: { n: 6, size: 3.2, life: 0.22 },
  // the burst where a blow of hers lands: m across by the blow's kind, s
  hit: { n: 8, life: 0.2, size: { slash: 2, heavy: 3.6, lunge: 1.5, storm: 1.6, phantom: 1.8, surge: 2.4 } },
  jump: 1, // m: moved further than this in one frame of the phantom rush, she has gone to the next creature
  low: 0.5, // on the lowest graphics: this share of the sparks
};
// The pictures Higgsfield drew (tools/hf/), light whose black is see-through. Until one has come, or if it never does, a plain shape
// of light made here stands for it. What of a picture is drawn: `slash`: a crescent round the picture's middle, its
// outer edge at the share `r` of the half-width, lit between the angles `from` and `to` (rad, counted clockwise
// from the picture's right: its thick end is on the left, its thin tail on the right); `whirl`: round, `r` as well
const PICS = { slash: 'assets/fx/slash.png', whirl: 'assets/fx/whirl.png', streak: STREAK.pic, impact: 'assets/fx/impact.png' };
const PIC = { slash: { r: 0.92, from: -3.49, to: 0.7 }, whirl: { r: 0.9 } };

const pick = list => list[(Math.random() * list.length) | 0];
const between = ([lo, hi]) => lo + Math.random() * (hi - lo);
const hot = list => list.map(c => bright(c));
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
// a square lying flat, a unit from its middle to its side, its picture's top to +z (her front) and its left to her left
const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2).rotateY(Math.PI);
// The shape of a cut's wave: a part of a ring lying flat before her (her front is +z, her left +x), a unit to the
// picture's outer edge. The picture's crescent is longer round than a blow's arc: it is laid across the arc, its
// thick end to her left, where her katana ends its way, its thin tail to her right, where it began.
function waveShape() {
  const W = LOOK.wave, P = PIC.slash, half = SLASH.arc * W.wider, N = 32, pos = [], uv = [], index = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, at = half * (1 - 2 * t), a = P.from + (P.to - P.from) * t; // (her left first: the picture's left end)
    for (const r of [W.inner, W.outer]) {
      pos.push(Math.sin(at) * r, 0, Math.cos(at) * r);
      uv.push(0.5 + Math.cos(a) * r * P.r * 0.5, 0.5 - Math.sin(a) * r * P.r * 0.5);
    }
    if (i < N) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  return shape;
}
// what stands for the slash until its picture has come: a crescent of light laid out as the picture is
function plainSlash() {
  const n = 64, data = new Uint8Array(n * n * 4), P = PIC.slash, mid = (P.from + P.to) / 2, half = (P.to - P.from) / 2;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = (x / (n - 1) - 0.5) * 2, dy = (y / (n - 1) - 0.5) * 2, r = Math.hypot(dx, dy) / P.r; // (the first row of the data is the picture's bottom)
      let a = Math.atan2(-dy, dx) - mid;
      a -= Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
      const v = Math.round(255 * clamp01((r - 0.7) / 0.25) * clamp01((1.03 - r) / 0.05) * clamp01(1 - Math.abs(a) / half));
      data.set([255, 255, 255, v], (y * n + x) * 4);
    }
  const tex = new THREE.DataTexture(data, n, n);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
// a bend through four points in a row, at the share t of the way from the second to the third
const bend = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
const KEYS = ['ax', 'ay', 'az', 'bx', 'by', 'bz'];

// The katana's ribbon: a strip through the places its blade was in the last frames, the newest first. Its picture is
// the streak's upper half: the streak's bright middle runs along the blade's tip, its head is where the blade is now.
// (juice-fx.js lays one behind the other classes' weapons and her plunge)
export class Ribbon {
  /** @param {number[]} [span]  the shares of the way from its pommel to its tip it lies between (LOOK.trail's) */
  constructor(root, map, span = LOOK.trail.span) {
    this.span = span;
    const T = LOOK.trail, points = (T.n - 1) * T.cuts + 1, index = [];
    /** Where the blade was: its inner end (a), its outer end (b), s ago. @type {{ax:number, ay:number, az:number, bx:number, by:number, bz:number, age:number}[]} */
    this.list = [];
    this.spare = [];
    this.pos = new THREE.BufferAttribute(new Float32Array(points * 6), 3);
    this.uv = new THREE.BufferAttribute(new Float32Array(points * 4), 2);
    for (let i = 0; i < points - 1; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', this.pos);
    shape.setAttribute('uv', this.uv);
    shape.setIndex(index);
    shape.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial(over(map, LOOK.gold[0], 1)));
    this.mesh.visible = false;
    root.add(free(this.mesh));
  }

  /** The blade is here now. @param a  its pommel @param b  its tip (vectors of the world) @param wide  × its length past its inner end */
  add(a, b, wide = 1) {
    const T = LOOK.trail, [lo, far] = this.span, hi = lo + (far - lo) * wide, first = this.list[0];
    const s = this.list.length >= T.n ? this.list.pop() : this.spare.pop() || { ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, age: 0 };
    Object.assign(s, { ax: a.x + (b.x - a.x) * lo, ay: a.y + (b.y - a.y) * lo, az: a.z + (b.z - a.z) * lo, bx: a.x + (b.x - a.x) * hi, by: a.y + (b.y - a.y) * hi, bz: a.z + (b.z - a.z) * hi, age: 0 });
    if (first && Math.hypot(s.bx - first.bx, s.by - first.by, s.bz - first.bz) > T.gap) this.clear();
    this.list.unshift(s);
  }

  clear() {
    this.spare.push(...this.list);
    this.list.length = 0;
  }

  /** A frame: the pieces grow old, those older than `life` s go, the strip is laid through the rest. */
  update(dt, life) {
    const L = this.list, T = LOOK.trail, P = STREAK;
    for (const s of L) s.age += dt;
    while (L.length && L[L.length - 1].age > life) this.spare.push(L.pop());
    this.mesh.visible = L.length > 1;
    if (!this.mesh.visible) return;
    let n = 0;
    const put = (i, t) => {
      const s0 = L[Math.max(0, i - 1)], s1 = L[i], s2 = L[Math.min(L.length - 1, i + 1)], s3 = L[Math.min(L.length - 1, i + 2)];
      const [ax, ay, az, bx, by, bz] = KEYS.map(k => bend(s0[k], s1[k], s2[k], s3[k], t));
      const u = P.head - clamp01((s1.age + (s2.age - s1.age) * t) / life) * (P.head - P.tail);
      this.pos.setXYZ(2 * n, ax, ay, az);
      this.pos.setXYZ(2 * n + 1, bx, by, bz);
      this.uv.setXY(2 * n, u, 0.8); // (the blade's inner end: the streak's dark edge)
      this.uv.setXY(2 * n + 1, u, 0.5); // (its tip: the streak's bright middle)
      n++;
    };
    for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < T.cuts; j++) put(i, j / T.cuts);
    put(L.length - 1, 0);
    this.mesh.geometry.setDrawRange(0, (n - 1) * 6);
    this.pos.needsUpdate = this.uv.needsUpdate = true;
  }
}

export class BladeFx {
  /**
   * @param root  where its things go: the group of what glows (glow.js `root`)
   * @param {import('../shared/sim.js').Sim} sim
   * @param {import('./views.js').HeroView} heroView  her models: the blade's is copied for the after-images, and it says where the katana is
   */
  constructor(root, sim, heroView) {
    const L = LOOK, add = o => (root.add(free(o)), (o.visible = false), o);
    this.heroView = heroView;
    this.k = 1; // the share of the sparks thrown (the graphics setting)
    this.clock = 0;
    this.warm = HEAT.frames; // frames left in which everything here is given to the video card (fx-parts.js HEAT)
    this.seen = sim.monsters.struck; // the number of the last blow shown
    this.swing = -1; // her swing a frame ago, s
    this.was = { x: 0, y: 0, z: 0, yaw: 0 }; // where she was drawn a frame ago
    this.gone = 0; // m she has been carried since the last after-image
    this.hot = { gold: hot(L.gold), ember: hot(L.ember), pale: hot(L.pale) };
    this.saber = new THREE.Color(); // Лерони's blade's light, this frame (saber.js)
    this.white = bright(0xffffff); // the edge of her cut's fan
    this.cutting = false; // a frame ago, her cut's fan was being drawn
    this.a = new THREE.Vector3();
    this.b = new THREE.Vector3();
    this.dot = softDot();
    this.sparks = new Sparks(root, this.dot);
    // the streaks: the way of a lunge, of a dash, between two blows of the phantom rush
    this.streaks = new Streaks(add, L.streak.n, L.pale[0], L.streak);
    this.ribbon = new Ribbon(root, this.streaks.line);
    this.edge = new Ribbon(root, this.streaks.line, L.fan.core.span); // (the white edge of her cut's fan)
    /** The katana's ribbon, as the page's test and the pictures' scripts look for it. */
    this.trail = this.ribbon.mesh;

    // the waves of her cuts: the picture of a slash lying before her, where it was let go
    const arc = waveShape(), crescent = plainSlash();
    this.waves = Array.from({ length: L.wave.n }, () => {
      const mesh = add(new THREE.Mesh(arc, new THREE.MeshBasicMaterial(over(crescent, L.gold[0]))));
      mesh.rotation.order = 'YXZ';
      return { mesh, left: 0, life: 1, r: 1, side: 1 };
    });
    // the storm's whirl
    this.whirl = add(new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ ...over(this.dot, 0xffffff), color: new THREE.Color(0xffffff) }))); // (its picture's own gold: brighter, it is a white disc)
    // the bursts where her blows land, and the slashes across the struck: pictures that face the camera
    // (their colours as they are, not brighter: a big bright picture near the camera whitens the whole screen with its glow)
    const sprite = color => add(new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color, transparent: true, opacity: 0, depthWrite: false })));
    this.hits = Array.from({ length: L.hit.n }, () => ({ s: sprite(L.gold[1]), left: 0, size: 1 }));
    this.cuts = Array.from({ length: L.cut.n }, () => ({ s: sprite(L.pale[1]), left: 0 }));
    for (const c of this.cuts) c.s.material.map = this.streaks.line;
    // the after-images: her model once more, of one colour, standing as she stood (its own bones, set when it is left).
    // They are made when the blade's model is there: with the game if she is the blade, else when it has come (haunt)
    /** @type {{body:any, paint:any, mixer:any, clips:Record<string, any>, left:number}[]} */
    this.ghosts = [];
    this.haunted = false; // (the after-images are being made, or are)
    this.put = add;

    /** Everything here that is drawn and is made hidden: given to the video card in the frames of the heat. */
    this.things = [this.whirl, ...this.waves.map(w => w.mesh), ...this.streaks.list.map(s => s.mesh), ...this.hits.map(o => o.s), ...this.cuts.map(o => o.s)];
    this.haunt(heroView.rigs.blade);
    // the pictures, each put where its plain shape was as soon as it has come
    const load = (url, mats) => loadPic(url, tex => {
      for (const m of mats) m.map = tex;
      this.warm = HEAT.frames;
    });
    load(PICS.slash, this.waves.map(w => w.mesh.material));
    load(PICS.whirl, [this.whirl.material]);
    load(PICS.streak, [this.ribbon.mesh.material, this.edge.mesh.material, ...this.streaks.list.map(s => s.mesh.material), ...this.cuts.map(o => o.s.material)]);
    load(PICS.impact, this.hits.map(o => o.s.material));
  }

  /** The blade's model is there (late-models.js: it may come after the game began): the after-images are made of it, once. @param model  her view's rig of the blade */
  haunt(model) {
    if (!model || this.haunted) return;
    this.haunted = true;
    const L = LOOK;
    const ghosts = Array.from({ length: L.ghost.n }, () => {
      const body = clone(model.root), paint = new THREE.MeshBasicMaterial({ color: L.pale[0], transparent: true, opacity: 0, depthWrite: false }); // (its colour as it is: brighter, a whole body of light whitens the screen with its glow)
      body.traverse(o => o.isMesh && ((o.material = paint), (o.castShadow = false)));
      const mixer = new THREE.AnimationMixer(body), clips = Object.fromEntries(['attack', 'run'].filter(k => model.clips[k]).map(k => [k, mixer.clipAction(model.clips[k].getClip())]));
      return { body, paint, mixer, clips, left: 0 };
    });
    // (come while she plays, their shader is built beside the frames before they are put in: stream-loader.js built)
    stream.built(ghosts.map(g => g.body)).then(() => {
      for (const g of ghosts) this.put(g.body);
      this.ghosts = ghosts;
      this.things.push(...ghosts.map(g => g.body));
      this.warm = HEAT.frames;
    });
  }

  /** The graphics setting: on the lowest one, fewer sparks. */
  setQuality(q) {
    this.k = q.shadows ? 1 : LOOK.low;
  }

  // an after-image is left where she stood, as she stood: in the pose of her blow, or running
  ghost(x, y, z, yaw, clip) {
    const g = this.ghosts.find(o => o.left <= 0) || this.ghosts[0], a = g && (g.clips[clip] || g.clips.attack);
    if (!a) return;
    g.left = LOOK.ghost.life;
    g.body.position.set(x, y, z);
    g.body.rotation.set(0, yaw, 0);
    g.mixer.stopAllAction();
    a.reset().play();
    a.paused = true;
    a.time = (clip === 'attack' ? SLASH.at : 0.25) * a.getClip().duration;
    g.mixer.update(0);
  }

  /**
   * @param {import('../shared/sim.js').Sim} sim @param camera  the three.js camera (a streak turns its face to it)
   * @param {{x:number, y:number, z:number, yaw:number}} at  where she is drawn
   * @param {number} dt  s of this frame (0: the game is paused)
   */
  update(sim, camera, at, dt) {
    const L = LOOK, h = sim.hero, hot = this.hot, was = this.was, eye = camera.position;
    const light = h.cls === 'kinetic', mine = (h.cls === 'blade' || light) && !h.inCar && !h.dead, kind = mine && h.spell ? h.spell.kind : '';
    const flight = kind === 'lunge' || kind === 'surge'; // (her flight at a creature: the blade's lunge, Лерони's surge)
    const gold = light ? this.saber.copy(bright(saberColor())) : hot.gold[0], ember = light ? gold : hot.ember[0];
    this.clock += dt;
    if (this.warm > 0) {
      // (the frames of the heat: nothing of hers is shown, and what was being shown is dropped)
      heat(this.things, --this.warm > 0);
      for (const list of [this.waves, this.streaks.list, this.hits, this.cuts, this.ghosts]) for (const o of list) o.left = 0;
      return;
    }

    // where her blows have landed: a burst, and for a blow of a rush a slash across the struck
    for (const b of sim.monsters.hits) {
      if (b.n <= this.seen || b.by !== 'hero' || !L.hit.size[b.kind]) continue;
      const o = this.hits.find(q => q.left <= 0) || this.hits[0], rush = b.kind === 'lunge' || b.kind === 'phantom' || b.kind === 'surge';
      o.left = L.hit.life;
      o.size = L.hit.size[b.kind] * (b.crit ? 1.3 : 1);
      o.s.position.set(b.x, b.y, b.z);
      o.s.material.rotation = Math.random() * Math.PI;
      o.s.material.color.set(light ? saberColor() : rush ? L.pale[1] : b.kind === 'heavy' ? L.ember[1] : L.gold[1]);
      if (!rush) continue;
      const c = this.cuts.find(q => q.left <= 0) || this.cuts[0];
      c.left = L.cut.life;
      c.s.position.set(b.x, b.y, b.z);
      c.s.material.rotation = b.n * 2.4; // (each slash its own way)
    }
    this.seen = sim.monsters.struck;

    // her katana's ribbon: through a cut a fan of the whole blade with a white edge, from the moment the cut is let go
    // (the wind-up draws none); round her in the storm, behind her in the lunge: a ribbon of its outer part
    const p = mine && !kind && h.swing >= 0 ? h.swing / h.cast : -1, T = L.trail, F = L.fan, heavy = h.combo === 2;
    const cut = p >= SLASH.at * CUT.hold && p <= F.to, live = cut || kind === 'storm' || flight;
    if (cut && !this.cutting) {
      // (a new cut is let go: what is left of the last one's fan goes, or a strip would join them over the wind-up)
      this.ribbon.clear();
      this.edge.clear();
    }
    this.cutting = cut;
    if (live && dt > 0 && this.heroView.held(this.a, this.b)) {
      if (cut) {
        this.ribbon.span = F.span;
        this.ribbon.add(this.a, this.b, heavy ? F.wide : 1);
        this.edge.add(this.a, this.b, heavy ? F.wide : 1);
      } else {
        this.ribbon.span = T.span;
        this.ribbon.add(this.a, this.b);
      }
    }
    if (!mine) {
      this.ribbon.clear();
      this.edge.clear();
    }
    const life = kind === 'storm' ? T.storm : flight ? T.lunge : T.life * (heavy && !kind ? F.heavy : 1);
    this.ribbon.update(dt, life);
    this.edge.update(dt, life * F.core.life);
    this.ribbon.mesh.material.opacity = this.edge.mesh.material.opacity = 1;
    this.ribbon.mesh.material.color.copy(flight && !light ? hot.pale[0] : heavy && !kind ? ember : gold);
    this.edge.mesh.material.color.copy(this.white); // (a blade of light has a white heart too)

    // the wave of a cut is let go as the swing passes its share, before her, as wide as the blow reaches
    const now = mine && !kind ? h.swing : -1, edge = h.cast * L.wave.at;
    if (now >= edge && (this.swing < edge || this.swing > now) && dt > 0) {
      const w = this.waves.find(o => o.left <= 0) || this.waves[0], heavy = h.combo === 2;
      w.life = w.left = L.wave.life * (heavy ? L.wave.heavy : 1);
      w.r = SLASH.range * SLASH.reach[h.combo];
      w.mesh.position.set(at.x, at.y + L.wave.y, at.z);
      w.side = L.wave.back.includes(this.heroView.rig?.now) ? -1 : 1;
      w.mesh.rotation.set(0, at.yaw, L.wave.tilt * w.side);
      w.mesh.material.color.copy(heavy ? ember : gold);
      if (heavy && this.heroView.held(this.a, this.b)) {
        const o = this.hits.find(q => q.left <= 0) || this.hits[0];
        Object.assign(o, { left: L.hit.life, size: L.wave.flare });
        o.s.position.copy(this.b);
        o.s.material.color.set(L.ember[1]);
      }
    }
    this.swing = now;
    for (const w of this.waves) {
      w.left = Math.max(0, w.left - dt);
      w.mesh.visible = w.left > 0;
      if (!w.mesh.visible) continue;
      const age = 1 - w.left / w.life;
      const size = w.r * (L.wave.grow + (1 - L.wave.grow) * (1 - (1 - age) ** 2)); // (fast at first, slower as it reaches the blow's edge)
      w.mesh.scale.set(size * w.side, size, size);
      w.mesh.material.opacity = Math.min(1, age * 6) * (1 - age) ** 0.7;
    }

    // the storm: the whirl turns round her, sparks fly off her blade's circle
    this.whirl.visible = kind === 'storm';
    if (this.whirl.visible) {
      const S = SPELLS.storm, t = h.spell.t;
      this.whirl.position.set(at.x, at.y + L.storm.y, at.z);
      this.whirl.rotation.y = this.clock * L.storm.spin;
      this.whirl.scale.setScalar(S.r / PIC.whirl.r);
      this.whirl.material.opacity = L.storm.see * clamp01(t / L.storm.open) * clamp01((S.time - t) / L.storm.close);
      for (let n = dt > 0 ? Math.round(L.storm.sparks * dt * this.k + Math.random() * 0.5) : 0; n > 0; n--) {
        const a = Math.random() * Math.PI * 2, v = between(L.storm.fling), sn = Math.sin(a), cs = Math.cos(a);
        this.sparks.add(at.x + sn * L.storm.ring, at.y + L.storm.y + Math.random() * 0.5, at.z + cs * L.storm.ring, (sn * 0.5 + cs) * v, 1 + Math.random() * 2, (cs * 0.5 - sn) * v, between([0.25, 0.5]), pick(hot.gold), 6);
      }
    }

    // carried (the lunge, a dash): a streak from where it began to where she is, after-images along the way
    const rush = mine && !!h.rush && !h.rush.step && (flight || !kind) && dt > 0, clip = kind ? 'attack' : 'run';
    if (this.streaks.follow(rush, L.streak.wide[kind ? 'lunge' : 'dash'], was, at)) (this.gone = 0), this.ghost(was.x, was.y, was.z, at.yaw, clip);
    else if (rush && (this.gone += Math.hypot(at.x - was.x, at.z - was.z)) >= L.ghost.step) (this.gone -= L.ghost.step), this.ghost(at.x, at.y, at.z, at.yaw, clip);
    // the phantom rush: she is by the next creature at once: an after-image where she struck from, a streak to where she is
    if (kind === 'phantom' && Math.hypot(at.x - was.x, at.z - was.z) > L.jump) {
      this.ghost(was.x, was.y, was.z, was.yaw, 'attack');
      this.streaks.put(L.streak.wide.phantom, was.x, was.y, was.z, at.x, at.y, at.z);
    }
    Object.assign(was, at);

    for (const s of this.streaks.list) s.mesh.material.color.copy(light ? gold : hot.pale[0]); // (Лерони's surge: of her colour)
    this.streaks.update(dt, eye);
    for (const g of this.ghosts) {
      g.body.visible = g.left > 0;
      g.paint.opacity = L.ghost.see * clamp01(g.left / L.ghost.life);
      g.left = Math.max(0, g.left - dt);
    }
    for (const o of this.hits) {
      o.s.visible = o.left > 0;
      if (!o.s.visible) continue;
      const age = 1 - o.left / L.hit.life;
      o.s.scale.setScalar(o.size * (0.5 + 0.5 * age));
      o.s.material.opacity = 1 - age * age;
      o.left = Math.max(0, o.left - dt);
    }
    for (const c of this.cuts) {
      c.s.visible = c.left > 0;
      if (!c.s.visible) continue;
      const age = 1 - c.left / L.cut.life;
      c.s.scale.set(L.cut.size * (0.6 + 0.4 * age), L.cut.size / 4, 1); // (the streak's picture is four times as long as it is tall)
      c.s.material.opacity = 1 - age;
      c.left = Math.max(0, c.left - dt);
    }
    this.sparks.update(dt);
  }
}
