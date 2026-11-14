// The look of a blow, whatever dealt it: sparks where it lands, the number it took flying up, a shake of the camera,
// a moment's stillness of the creatures, a ring where one fell, a flash of the screen at a critical blow. (What is
// seen of a class's own weapon and spells is that class's module: blade-fx.js, archer-fx.js, assassin-fx.js.)
// It decides nothing: it reads the blows the Sim has noted (sim.monsters.hits), her rush and her own hurt, and shows
// them. The stillness is of the picture only (the creatures' views stand for a few frames): the Sim never stops, so
// a server can run it as it is.
import * as THREE from 'three';
import { softDot } from './archer-fx.js';
import { HEAT } from './fx-parts.js';

const HEAVY = new Set(['heavy', 'lunge', 'phantom', 'aimed', 'pierce', 'finisher', 'doom']); // the blows of hers that are shown as heavy ones (FX.heavy)
const LIGHT = new Set(['arrow', 'rain', 'burn', 'stab']); // and those that come often or from afar: felt only a little, as her pet's are

export const FX = {
  // sparks: how many a blow throws (a critical one, one that fells: more), m/s, s they live, how fast they fall, m
  // across (a soft round dot: its bright middle is a third of that); back: how much of their way is back at whoever
  // struck; y: m over her feet those of a rush are left
  sparks: { max: 900, hit: 20, crit: 44, fell: 64, speed: [2.5, 9], life: [0.25, 0.6], g: 13, size: 0.42, back: 0.7, low: 0.5, y: 1.1 },
  colors: { hero: [0xffb347, 0xfff1c8, 0xff7a2a], crit: [0xffe066, 0xffffff, 0xffb347], pet: [0x8ff0b0, 0xffffff, 0x46c36f], rush: [0xbfe4ff, 0xffffff, 0x7fc4ff] },
  heavy: { shake: 0.6, stop: 0.09, sparks: 44 }, // the third cut of a chain, the lunge, the phantom rush: a harder shake, a longer stillness, more sparks
  rush: 4, // sparks a frame she leaves behind, carried by a dash or the lunge
  blink: 0.14, // how white the screen goes at each blow of the phantom rush
  // the numbers: s one is seen, m it rises, px it is shown from this near at most
  numbers: { max: 24, life: 0.8, rise: 1.3, far: 60 },
  // the camera's shake: what a blow adds (1 is the most; it shakes by the square of the sum), how much of it dies a
  // second, m of the most, how fast it trembles
  shake: { hit: 0.35, crit: 0.6, fell: 0.55, boss: 0.2, hurt: 0.6, fade: 2.2, m: 0.22, rate: 37 },
  stop: { hit: 0.05, crit: 0.1, fell: 0.08, most: 0.12 }, // s the creatures' picture stands at a blow
  ring: { n: 6, life: 0.5, grow: 3.4, color: 0xffd08a }, // where a creature fell: s, m it widens by
  flash: { crit: 0.3, fade: 3.5 }, // the screen at a critical blow: how white, how fast it goes a second
};

const pick = l => l[Math.floor(Math.random() * l.length)];
const between = r => r[0] + Math.random() * (r[1] - r[0]);
const ringShape = new THREE.RingGeometry(0.72, 1, 40).rotateX(-Math.PI / 2);


export class FightFx {
  /**
   * @param scene  the three.js scene
   * @param {HTMLElement} layer  where the numbers go (over the picture)
   * @param {HTMLElement} flash  the white sheet over the picture
   */
  constructor(scene, layer, flash) {
    this.layer = layer;
    this.flashEl = flash;
    this.seen = 0; // the number of the last blow shown
    this.stop = 0; // s the creatures' picture still stands
    this.trauma = 0; // the camera's shake, 0..1
    this.flash = 0; // how white the screen is
    this.k = 1; // the share of the sparks thrown (the graphics setting)
    this.hurt = 0; // her own hurt as it was a frame ago (a new blow to her shakes the camera)
    this.blows = 0; // the blows of her phantom rush seen so far (each one blinks the screen)
    this.clock = 0;

    // the sparks: one cloud of points, the living ones first
    const S = FX.sparks;
    this.sparks = []; // {x, y, z, vx, vy, vz, life, max, r, g, b}
    this.pos = new THREE.BufferAttribute(new Float32Array(S.max * 3), 3);
    this.col = new THREE.BufferAttribute(new Float32Array(S.max * 4), 4); // (its own see-through with each: it goes out)
    const cloud = new THREE.BufferGeometry();
    cloud.setAttribute('position', this.pos);
    cloud.setAttribute('color', this.col);
    cloud.setDrawRange(0, 0);
    this.cloud = new THREE.Points(cloud, new THREE.PointsMaterial({ size: S.size, map: softDot(), vertexColors: true, transparent: true, depthWrite: false })); // (round and soft: a spark, not a square)
    this.cloud.frustumCulled = false; // (its points are anywhere round her: never culled by a box worked out once)
    this.warm = HEAT.frames; // frames left in which the cloud is drawn though it is empty: its shader and its buffers go to the video card as the game begins, not at her first blow that lands
    scene.add(this.cloud);

    // the rings where creatures fell
    this.rings = Array.from({ length: FX.ring.n }, () => {
      const m = new THREE.Mesh(ringShape, new THREE.MeshBasicMaterial({ color: FX.ring.color, transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false;
      scene.add(m);
      return { mesh: m, left: 0, r: 1 };
    });

    /** The numbers on the screen. @type {{el:HTMLElement, x:number, y:number, z:number, left:number}[]} */
    this.numbers = [];
    this.spare = []; // their elements, to be used again
    this.point = new THREE.Vector3();
  }

  /** The graphics setting: on the lowest one, fewer sparks. */
  setQuality(q) {
    this.k = q.shadows ? 1 : FX.sparks.low;
  }

  // sparks fly from a place: every way, and most of all along (dx, dz), back at whoever struck
  burst(x, y, z, n, colors, dx, dz) {
    const S = FX.sparks;
    for (let i = Math.round(n * this.k); i > 0 && this.sparks.length < S.max; i--) {
      const a = Math.random() * Math.PI * 2, up = Math.random() * 1.2 - 0.2, v = between(S.speed), c = new THREE.Color(pick(colors)), life = between(S.life);
      this.sparks.push({ x, y, z, vx: (Math.cos(a) * 0.6 + dx * S.back) * v, vy: up * v, vz: (Math.sin(a) * 0.6 + dz * S.back) * v, life, max: life, r: c.r, g: c.g, b: c.b });
    }
  }

  // a number over a place
  number(x, y, z, text, kind) {
    if (this.numbers.length >= FX.numbers.max) this.drop(this.numbers.shift());
    const el = this.spare.pop() || this.layer.appendChild(document.createElement('div'));
    el.className = 'n ' + kind;
    el.textContent = text;
    el.hidden = false;
    this.numbers.push({ el, x: x + (Math.random() - 0.5) * 0.6, y, z: z + (Math.random() - 0.5) * 0.6, left: FX.numbers.life });
  }

  drop(n) {
    n.el.hidden = true;
    this.spare.push(n.el);
  }

  /**
   * The blows that landed since the last frame are taken up: sparks, a number, a shake, the stillness, a ring, a flash.
   * Called right after the Sim's steps of the frame, before the views are drawn (they stand while `stop` runs).
   * @param {import('../shared/sim.js').Sim} sim
   */
  take(sim) {
    const h = sim.hero, K = FX.shake, add = v => (this.trauma = Math.min(1, this.trauma + v));
    for (const b of sim.monsters.hits) {
      if (b.n <= this.seen) continue;
      // (sparks fly back from where the blow landed at whoever struck: her, or her pet)
      const from = b.by === 'pet' && sim.pet.it ? sim.pet.it : h, d = Math.hypot(from.x - b.x, from.z - b.z) || 1;
      const kind = b.by === 'pet' ? 'pet' : b.crit ? 'crit' : 'hero', mine = b.by === 'hero';
      const heavy = mine && HEAVY.has(b.kind);
      this.burst(b.x, b.y, b.z, b.fell ? FX.sparks.fell : b.crit ? FX.sparks.crit : heavy ? FX.heavy.sparks : FX.sparks.hit, FX.colors[kind], (from.x - b.x) / d, (from.z - b.z) / d);
      this.number(b.x, b.y + 0.6, b.z, String(Math.max(1, Math.round(b.dmg))) + (b.crit ? '!' : ''), kind);
      if (b.fell) {
        const ring = this.rings.find(r => r.left <= 0) || this.rings[0];
        Object.assign(ring, { left: FX.ring.life, r: 1 + (b.boss ? 4 : 0) });
        ring.mesh.position.set(b.x, sim.world.surfaceAt(b.x, b.z) + 0.08, b.z);
      }
      // (her own blows are felt the most; her pet's, and her light ones, only a little)
      const k = mine && !LIGHT.has(b.kind) ? 1 : 0.35;
      add((b.fell ? K.fell : b.crit ? K.crit : heavy ? FX.heavy.shake : K.hit) * k + (b.boss ? K.boss * k : 0));
      this.stop = Math.min(FX.stop.most, Math.max(this.stop, (b.fell ? FX.stop.fell : b.crit ? FX.stop.crit : heavy ? FX.heavy.stop : FX.stop.hit) * k));
      if (b.crit) this.flash = FX.flash.crit;
    }
    this.seen = sim.monsters.struck;
    if (h.hurt > this.hurt) add(K.hurt); // a blow to her
    this.hurt = h.hurt;
  }

  /**
   * One frame of what is seen: the sparks, the numbers, the rings, the flash; the camera is shaken (after
   * it has been put in its place for this frame).
   * @param {import('../shared/sim.js').Sim} sim  @param camera  the three.js camera
   * @param {{x:number, y:number, z:number, yaw:number}} at  where she is drawn
   * @param {number} dt  s of this frame (0: the game is paused)
   */
  update(sim, camera, at, dt) {
    const h = sim.hero, S = FX.sparks;
    this.clock += dt;
    this.stop = Math.max(0, this.stop - dt);

    // carried (a dash, the lunge) she leaves sparks behind; each blow of the phantom rush blinks the screen
    if (h.rush && dt > 0) this.burst(at.x, at.y + S.y, at.z, FX.rush, FX.colors.rush, 0, 0);
    const blows = h.spell && h.spell.kind === 'phantom' ? h.spell.n : 0;
    if (blows > this.blows) this.flash = Math.max(this.flash, FX.blink);
    this.blows = blows;

    // the sparks fly, fall and go out
    let n = 0;
    for (const s of this.sparks) {
      if ((s.life -= dt) <= 0) continue;
      s.vy -= S.g * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const k = s.life / s.max;
      this.pos.setXYZ(n, s.x, s.y, s.z);
      this.col.setXYZW(n, s.r, s.g, s.b, k);
      this.sparks[n++] = s;
    }
    this.sparks.length = n;
    this.cloud.visible = n > 0 || this.warm-- > 0; // (no sparks: the glow has nothing of it to draw)
    this.cloud.geometry.setDrawRange(0, n);
    this.pos.needsUpdate = this.col.needsUpdate = true;

    // the numbers rise and fade, each over its place of the world
    const N = FX.numbers, w = innerWidth, hgt = innerHeight;
    this.numbers = this.numbers.filter(q => {
      if ((q.left -= dt) <= 0) return this.drop(q), false;
      const age = 1 - q.left / N.life, v = this.point.set(q.x, q.y + age * N.rise, q.z).project(camera);
      const off = v.z > 1 || Math.hypot(q.x - camera.position.x, q.z - camera.position.z) > N.far;
      q.el.style.opacity = off ? '0' : String(Math.min(1, q.left / (N.life * 0.4)));
      q.el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * hgt}px) translate(-50%, -50%) scale(${1 + Math.max(0, 0.25 - age) * 2.4})`;
      return true;
    });

    // the rings widen and go
    for (const r of this.rings) {
      r.mesh.visible = r.left > 0;
      if (!r.mesh.visible) continue;
      r.left -= dt;
      const age = 1 - Math.max(0, r.left) / FX.ring.life;
      r.mesh.scale.setScalar(r.r + age * FX.ring.grow);
      r.mesh.material.opacity = (1 - age) * 0.9;
    }

    // the flash goes; the camera shakes by the square of what is left (small blows hardly, big ones much)
    this.flash = Math.max(0, this.flash - FX.flash.fade * FX.flash.crit * dt);
    const white = this.flash.toFixed(2);
    if (this.flashEl.style.opacity !== white) this.flashEl.style.opacity = white;
    this.trauma = Math.max(0, this.trauma - FX.shake.fade * dt);
    const m = this.trauma * this.trauma * FX.shake.m, c = this.clock * FX.shake.rate;
    if (m > 0) camera.position.set(camera.position.x + Math.sin(c * 1.3) * m, camera.position.y + Math.sin(c * 1.7 + 1) * m * 0.7, camera.position.z + Math.sin(c * 1.1 + 2) * m);
  }
}
