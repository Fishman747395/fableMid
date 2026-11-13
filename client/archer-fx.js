// What the archer's bow and spells put into the picture: the arrows that fly with a trail of sparks behind them, the
// flash at her bow and where a blow lands, the light that gathers as she draws the aimed shot and the line of her
// aim, the traps' and the rains' magic circles, the arrows that fall in a rain. It decides nothing: it reads what
// the Sim has (sim.archer, her spell, the blows noted in sim.monsters.hits, what was told in sim.events) and shows
// it. The plain sparks and the numbers of every blow are fight-fx.js's.
// Everything here goes into the group of what glows (glow.js `root`): with the glow on, it shines.
import * as THREE from 'three';
import { ARCHER } from '../shared/config/classes.js';
import { bright } from './glow.js';

// (the picture's own numbers, not the game's)
const LOOK = {
  // what a streak, a spark and a flash of each of her arrows' elements is painted with; of a rain, a trap, a leap
  el: { fire: [0xff8a2a, 0xffd76a, 0xff4a1a], ice: [0x7fd4ff, 0xe8f8ff, 0x4aa8ff], venom: [0x8fe05a, 0xd8ff9a, 0x3fb53f] },
  gold: [0xffd76a, 0xfff1c8, 0xffa82a], teal: [0x3ad0c0, 0xbffff4, 0x1aa890], wind: [0xdfefff, 0xffffff, 0xa8c8e8],
  // an arrow is seen from behind, flying away: a thin stick would be a dot of two pixels. So it is drawn as a streak
  // of light `len` m long and `thick` m thick with a glowing head `head` m across; the aimed one and the piercing
  // one are this many times as big. Its trail: a spark every `every` m of its flight, each living `life` s and
  // drifting at `drift` m/s; fire rises, ice falls, venom hangs (m/s up; m/s² down)
  arrow: { len: 2.6, thick: 0.09, head: 0.3, big: { arrow: 1, aimed: 1.5, pierce: 2.4 }, every: 0.4, most: 14, life: [0.25, 0.6], drift: 0.6, up: { fire: 1.1, ice: 0, venom: 0.35 }, g: { fire: 0, ice: 4, venom: 0 } },
  // the sparks: how many at most, m across; on the lowest graphics this share of them
  sparks: { max: 1500, size: 0.4, low: 0.5 },
  // where a blow of hers lands: sparks by the blow's kind, their speed m/s and their life s; a flash this many m across
  hit: { n: { arrow: 14, aimed: 46, pierce: 34, rain: 7, trap: 40 }, speed: [1.5, 6.5], life: [0.25, 0.65], g: 5, flash: { arrow: 1.8, aimed: 4.2, pierce: 3.4, rain: 1.3, trap: 3.6 } },
  // a flash: how many at once, s it lives; at her bow as an arrow leaves: m across by the arrow's kind
  flash: { n: 12, life: 0.24, loose: { arrow: 1, aimed: 2.6, pierce: 3.2 } },
  // drawing the aimed shot: sparks a second come to her bow from r m about it in `life` s; the light at the bow is
  // `flare` m across at the full draw; the bow is held `hand` m before her
  charge: { rate: 70, r: 1.5, life: 0.32, flare: 1.9, hand: 0.55 },
  // the line of her aim: m long, m wide, how well it is seen at the full draw
  aim: { color: 0xffe9a8, len: 34, wide: 0.05, see: 0.7 },
  // a trap: how well it is seen waiting to be set and set; it beats `beat` rad/s by the share `swell` of its size;
  // laid: sparks at her feet
  trap: { color: 0x3ad0c0, wait: 0.3, set: 0.95, beat: 5, swell: 0.06, laid: 14 },
  // a rain: its circle, and the arrows falling in it: how many, from how high (m), m long and thick, m/s; each volley
  // throws sparks at this many places of the circle
  rain: { color: 0xffd76a, ring: 0.9, fill: 0.16, streaks: 18, thick: 0.1, high: 9, len: 1.7, speed: 34, puffs: 9 },
  leap: 30, quiver: 26, // sparks at a leap back, round her as her quiver turns
  spin: 0.5, // rad/s a magic circle turns
  // m over the floor a thing that lies on it is drawn: over the tarmac of the airfield and of a road too, which are
  // drawn a little over the land they lie on
  up: 0.2,
};
// The pictures Higgsfield drew (tools/hf/, brought by the owner's hf-fetch.bat): light on black, laid over the picture
// by adding (black adds nothing). Until one has come, or if it never does, the plain shape it stands for is drawn.
const PICS = { trap: 'assets/fx/circle-trap.jpg', rain: 'assets/fx/circle-rain.jpg', flare: 'assets/fx/flare.jpg' };
const GOLDEN = 2.399963; // rad: the angle that spreads points evenly over a circle

const between = ([lo, hi]) => lo + Math.random() * (hi - lo);
const pick = list => list[(Math.random() * list.length) | 0];
const hot = list => list.map(c => bright(c));
const glow = (color, see, k) => new THREE.MeshBasicMaterial({ color: bright(color, k), transparent: true, opacity: see, depthWrite: false });
const added = (map, see = 1) => new THREE.MeshBasicMaterial({ map, color: bright(0xffffff), transparent: true, opacity: see, depthWrite: false, blending: THREE.AdditiveBlending });
const shaft = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5); // (a unit bar that begins at its own place and runs along +z)
const ball = new THREE.SphereGeometry(0.5, 10, 8);
const ringShape = new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), discShape = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);
const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); // (a square lying on the ground, a unit from its middle to its side)
// These things are few, are seen only while they are in the game, and jump from place to place (an arrow of the
// pool is at once where the last one ended and where the new one flies): what hides things by where they stood a
// while ago (far-cull.js) is told to leave them alone.
const free = o => (o.traverse(c => (c.frustumCulled = false)), o);

// a soft round dot of light, made here (no file): what a spark is drawn with, and a flash until its picture has come
function softDot() {
  const n = 32, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x - (n - 1) / 2, y - (n - 1) / 2) / (n / 2), a = Math.max(0, 1 - r) ** 2;
      data.set([255, 255, 255, Math.round(a * 255)], (y * n + x) * 4);
    }
  const tex = new THREE.DataTexture(data, n, n);
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// The sparks: one cloud of points, the living ones first; each flies, falls by its own weight and goes out.
class Sparks {
  constructor(scene, dot) {
    const S = LOOK.sparks;
    /** @type {{x:number, y:number, z:number, vx:number, vy:number, vz:number, g:number, life:number, max:number, c:any}[]} */
    this.list = [];
    this.pos = new THREE.BufferAttribute(new Float32Array(S.max * 3), 3);
    this.col = new THREE.BufferAttribute(new Float32Array(S.max * 4), 4); // (its own see-through with each: it goes out)
    const cloud = new THREE.BufferGeometry();
    cloud.setAttribute('position', this.pos);
    cloud.setAttribute('color', this.col);
    cloud.setDrawRange(0, 0);
    this.cloud = new THREE.Points(cloud, new THREE.PointsMaterial({ size: S.size, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.cloud.visible = false;
    scene.add(free(this.cloud));
  }

  add(x, y, z, vx, vy, vz, life, c, g = 0) {
    if (this.list.length < LOOK.sparks.max) this.list.push({ x, y, z, vx, vy, vz, g, life, max: life, c });
  }

  // n sparks fly from a place every way
  puff(x, y, z, n, colors, speed, life, g = 0) {
    for (let i = Math.round(n); i > 0; i--) {
      const a = Math.random() * Math.PI * 2, up = Math.random() * 2 - 1, side = Math.sqrt(1 - up * up), v = between(speed);
      this.add(x, y, z, Math.cos(a) * side * v, up * v, Math.sin(a) * side * v, between(life), pick(colors), g);
    }
  }

  update(dt) {
    let n = 0;
    for (const s of this.list) {
      if ((s.life -= dt) <= 0) continue;
      s.vy -= s.g * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      this.pos.setXYZ(n, s.x, s.y, s.z);
      this.col.setXYZW(n, s.c.r, s.c.g, s.c.b, s.life / s.max);
      this.list[n++] = s;
    }
    this.list.length = n;
    // (no sparks: nothing is sent to the video card, and the cloud is not there for the glow to draw)
    if (!n && !this.cloud.visible) return;
    this.cloud.visible = n > 0;
    this.cloud.geometry.setDrawRange(0, n);
    this.pos.needsUpdate = this.col.needsUpdate = true;
  }
}

export class ArcherFx {
  /** @param scene  where its things go: the group of what glows (glow.js `root`) @param {import('../shared/sim.js').Sim} sim */
  constructor(scene, sim) {
    this.scene = scene;
    const L = LOOK;
    this.k = 1; // the share of the sparks thrown (the graphics setting)
    this.clock = 0;
    this.seen = sim.monsters.struck; // the number of the last blow shown
    this.told = sim.told; // the number of the last event shown
    this.was = new WeakMap(); // an arrow → where its trail ends; a rain → the volleys shown
    this.hot = { fire: hot(L.el.fire), ice: hot(L.el.ice), venom: hot(L.el.venom), gold: hot(L.gold), teal: hot(L.teal), wind: hot(L.wind) };
    this.dot = softDot();
    this.sparks = new Sparks(scene, this.dot);
    this.paint = Object.fromEntries(Object.keys(L.el).map(k => [k, glow(L.el[k][0], 0.95)]));
    /** The arrows drawn: as many as fly. @type {any[]} */
    this.arrows = [];
    // the flashes: a picture that faces the camera, grows and goes out
    this.flashes = Array.from({ length: L.flash.n }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.visible = false;
      scene.add(free(s));
      return { s, left: 0, size: 1 };
    });
    // the light at her bow while she draws the aimed shot
    this.charge = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.charge.visible = false;
    scene.add(free(this.charge));
    // a magic circle on the ground: its picture when it has come (it turns), a plain ring and a faint disc until then
    const circle = (color, see) => {
      const g = new THREE.Group(), mat = glow(color, see), pic = new THREE.Mesh(flat, added(this.dot)); // (a picture from the start: the same shader when its own comes)
      pic.visible = false;
      g.add(new THREE.Mesh(ringShape, mat), new THREE.Mesh(discShape, glow(color, 0.14, 1)), pic);
      g.visible = false;
      return { g, mat, pic };
    };
    this.traps = Array.from({ length: ARCHER.trap.most }, () => {
      const c = circle(L.trap.color, L.trap.wait);
      scene.add(free(c.g));
      return c;
    });
    // a rain: its circle, and arrows that fall in it, each in its own place, one after another
    this.rains = Array.from({ length: 2 }, () => {
      const c = circle(L.rain.color, L.rain.ring), fall = glow(L.rain.color, 0.9), R = ARCHER.rain.r;
      for (const part of c.g.children) part.scale.setScalar(R);
      const streaks = Array.from({ length: L.rain.streaks }, (_, i) => {
        const s = new THREE.Mesh(shaft, fall), far = R * Math.sqrt((i + 0.5) / L.rain.streaks);
        s.rotation.x = Math.PI / 2; // (its length points down)
        s.scale.set(L.rain.thick, L.rain.thick, L.rain.len);
        s.position.set(Math.cos(i * GOLDEN) * far, 0, Math.sin(i * GOLDEN) * far);
        c.g.add(s);
        return s;
      });
      scene.add(free(c.g));
      return { ...c, streaks };
    });
    this.aim = new THREE.Mesh(shaft, glow(L.aim.color, 0));
    this.aim.scale.set(L.aim.wide, L.aim.wide, L.aim.len);
    this.aim.visible = false;
    scene.add(free(this.aim));

    // the pictures, each put where its plain shape was as soon as it has come
    const load = (url, put) => new THREE.TextureLoader().load(url, tex => ((tex.colorSpace = THREE.SRGBColorSpace), put(tex)), undefined, () => {});
    const onCircle = views => tex => views.forEach(v => ((v.pic.material.map = tex), (v.pic.visible = true), (v.g.children[0].visible = v.g.children[1].visible = false)));
    load(PICS.trap, onCircle(this.traps));
    load(PICS.rain, onCircle(this.rains));
    load(PICS.flare, tex => [this.charge, ...this.flashes.map(f => f.s)].forEach(s => (s.material.map = tex)));
  }

  /** The graphics setting: on the lowest one, fewer sparks. */
  setQuality(q) {
    this.k = q.shadows ? 1 : LOOK.sparks.low;
  }

  // a flash at a place, `size` m across, of a colour
  flash(x, y, z, size, color) {
    const f = this.flashes.find(o => o.left <= 0) || this.flashes[0];
    f.left = LOOK.flash.life;
    f.size = size;
    f.s.position.set(x, y, z);
    f.s.material.color.copy(color);
  }

  /**
   * @param {import('../shared/sim.js').Sim} sim
   * @param {{x:number, y:number, z:number, yaw:number}} at  where she is drawn
   * @param {number} dt  s of this frame (0: the game is paused)
   */
  update(sim, at, dt) {
    const A = sim.archer, L = LOOK, h = sim.hero, chest = ARCHER.arrow.chest, hot = this.hot, sparks = this.sparks, k = this.k;
    const el = ARCHER.quiver.kinds[h.quiver]; // (her quiver's element now: what her arrows' blows are painted with)
    // her bow: before her, at her chest
    const bow = { x: at.x + Math.sin(at.yaw) * L.charge.hand, y: at.y + chest, z: at.z + Math.cos(at.yaw) * L.charge.hand };
    this.clock += dt;

    // what she has just done (sim.events): a flash at her bow as an arrow leaves, wind at a leap back, her quiver's
    // new element round her, a trap laid
    for (const e of sim.events) {
      if (e.n <= this.told) continue;
      if (e.kind === 'loose') this.flash(bow.x, bow.y, bow.z, L.flash.loose[e.arrow], hot[el][1]);
      else if (e.kind === 'leap') sparks.puff(at.x, at.y + 0.4, at.z, L.leap * k, hot.wind, [2, 7], [0.2, 0.5], 2);
      else if (e.kind === 'trapSet') sparks.puff(at.x, at.y + L.up, at.z, L.trap.laid * k, hot.teal, [1, 3], [0.3, 0.6], 3);
      else if (e.kind === 'quiver')
        for (let i = 0; i < L.quiver * k; i++) {
          const a = (i / L.quiver) * Math.PI * 2;
          sparks.add(at.x + Math.cos(a) * 0.8, at.y + 0.3 + Math.random() * 0.4, at.z + Math.sin(a) * 0.8, -Math.sin(a) * 2, 2.2, Math.cos(a) * 2, between([0.4, 0.7]), pick(hot[e.el]));
        }
    }
    this.told = sim.told;

    // where her blows have landed (sim.monsters.hits): sparks of the blow's colour and a flash
    for (const b of sim.monsters.hits) {
      if (b.n <= this.seen || b.by !== 'hero' || !L.hit.n[b.kind]) continue;
      const colors = b.kind === 'rain' ? hot.gold : b.kind === 'trap' ? hot.teal : hot[el];
      sparks.puff(b.x, b.y, b.z, L.hit.n[b.kind] * k, colors, L.hit.speed, L.hit.life, L.hit.g);
      this.flash(b.x, b.y, b.z, L.hit.flash[b.kind], colors[1]);
    }
    this.seen = sim.monsters.struck;

    // what flies: the streak with its head, and sparks left along the way it came since the last frame
    while (this.arrows.length < A.arrows.length) {
      const g = new THREE.Group(), tail = new THREE.Mesh(shaft, this.paint.fire), head = new THREE.Mesh(ball, this.paint.fire);
      tail.scale.set(L.arrow.thick, L.arrow.thick, L.arrow.len);
      tail.position.z = -L.arrow.len; // (the streak runs back from the head)
      head.scale.setScalar(L.arrow.head);
      g.add(tail, head);
      this.scene.add(free(g));
      this.arrows.push(g);
    }
    this.arrows.forEach((g, i) => {
      const a = A.arrows[i];
      g.visible = !!a;
      if (!a) return;
      const big = L.arrow.big[a.kind], y = a.y + chest;
      for (const part of g.children) part.material = this.paint[a.el];
      g.position.set(a.x, y, a.z); // (its head is where the Sim's arrow is)
      g.rotation.y = Math.atan2(a.dx, a.dz);
      g.scale.setScalar(big);
      const from = this.was.get(a) || { x: a.x - a.dx, y, z: a.z - a.dz }, far = Math.hypot(a.x - from.x, a.z - from.z);
      const n = dt > 0 ? Math.min(L.arrow.most, Math.round((far / L.arrow.every) * big * k)) : 0;
      for (let j = 0; j < n; j++) {
        const t = (j + Math.random()) / n, d = L.arrow.drift * big;
        sparks.add(from.x + (a.x - from.x) * t, from.y + (y - from.y) * t, from.z + (a.z - from.z) * t, (Math.random() - 0.5) * d, (Math.random() - 0.5) * d + L.arrow.up[a.el], (Math.random() - 0.5) * d, between(L.arrow.life), pick(hot[a.el]), L.arrow.g[a.el]);
      }
      if (dt > 0) this.was.set(a, { x: a.x, y, z: a.z });
    });

    // what lies: a trap's circle, dim until it is set; set, it beats and turns
    this.traps.forEach(({ g, mat, pic }, i) => {
      const t = A.traps[i];
      g.visible = !!t;
      if (!t) return;
      const set = t.t >= ARCHER.trap.arm;
      mat.opacity = pic.material.opacity = set ? L.trap.set : L.trap.wait;
      g.position.set(t.x, t.y + L.up, t.z);
      g.scale.setScalar(ARCHER.trap.r * (set ? 1 + Math.sin(this.clock * L.trap.beat) * L.trap.swell : 1));
      if (set) pic.rotation.y = this.clock * L.spin;
    });

    // what falls: a rain's circle, its arrows, and sparks about the circle at each volley
    this.rains.forEach(({ g, pic, streaks }, i) => {
      const r = A.rains[i];
      g.visible = !!r;
      if (!r) return;
      g.position.set(r.x, r.y + L.up, r.z);
      pic.rotation.y = -this.clock * L.spin;
      streaks.forEach((s, j) => (s.position.y = L.rain.len + L.rain.high - ((r.t * L.rain.speed + (j * L.rain.high * 5) / streaks.length) % L.rain.high)));
      if (r.n > (this.was.get(r) || 0)) {
        this.was.set(r, r.n);
        for (let j = 0; j < L.rain.puffs * k; j++) {
          const a = Math.random() * Math.PI * 2, far = ARCHER.rain.r * Math.sqrt(Math.random());
          sparks.puff(r.x + Math.cos(a) * far, r.y + L.up, r.z + Math.sin(a) * far, 4, hot.gold, [1, 4], [0.2, 0.45], 6);
        }
      }
    });

    // drawing the aimed shot: sparks come to her bow from all about it, the light there grows, the line of her aim
    // is the better seen the further she is into the draw
    const sp = h.spell && h.spell.kind === 'aimed' && !h.inCar ? h.spell : null, C = L.charge;
    this.aim.visible = this.charge.visible = !!sp;
    if (sp) {
      const full = Math.min(1, sp.t / ARCHER.aimed.time);
      this.aim.material.opacity = L.aim.see * full;
      this.aim.position.set(at.x, at.y + chest, at.z);
      this.aim.rotation.y = at.yaw;
      this.charge.position.set(bow.x, bow.y, bow.z);
      this.charge.scale.setScalar(0.3 + C.flare * full);
      this.charge.material.color.copy(hot[el][1]);
      for (let n = dt > 0 ? Math.round(C.rate * dt * (0.4 + full) * k + Math.random() * 0.5) : 0; n > 0; n--) {
        const a = Math.random() * Math.PI * 2, up = Math.random() * 2 - 1, side = Math.sqrt(1 - up * up), ux = Math.cos(a) * side, uz = Math.sin(a) * side, v = C.r / C.life;
        sparks.add(bow.x + ux * C.r, bow.y + up * C.r, bow.z + uz * C.r, -ux * v, -up * v, -uz * v, C.life, pick(hot[el]));
      }
    }

    // the flashes grow and go out; the sparks fly
    for (const f of this.flashes) {
      f.left = Math.max(0, f.left - dt);
      f.s.visible = f.left > 0;
      if (!f.s.visible) continue;
      const gone = 1 - f.left / L.flash.life;
      f.s.scale.setScalar(f.size * (0.45 + 0.55 * gone));
      f.s.material.opacity = 1 - gone;
    }
    sparks.update(dt);
  }
}
