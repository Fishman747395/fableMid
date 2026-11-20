// What the assassin's daggers and spells put into the picture: the quick trails of her two daggers, the marks over a
// creature (as many little daggers as it has marks), the wisps about her while she is unseen (her model itself is
// drawn seen-through by views.js), the streak of her shadow step and the burst where she appears, the cloud of her
// smoke bomb, the burst of her finisher (the bigger the more marks it spent), the sign of the mark of death over
// the marked creature and the blow at its end, the green of her poison. It decides nothing: it reads what the Sim
// has (sim.assassin, her state, the creatures' marks, the blows noted in sim.monsters.hits, what was told in
// sim.events) and shows it. The plain sparks and the numbers of every blow are fight-fx.js's.
// Everything here is made once, when the module is made, and shown or hidden: nothing is built in a frame. It goes
// into the group of what glows (glow.js `root`): with the glow on, it shines.
import * as THREE from 'three';
import { ASSASSIN } from '../shared/config/classes.js';
import { SPECIES } from '../shared/config/bestiary.js';
import { bright } from './glow.js';
import { Sparks, softDot } from './archer-fx.js';
import { lay } from './monster-views.js';
import { stream, PRIO } from './stream-loader.js';

// (the picture's own numbers, not the game's)
const LOOK = {
  // what her things are painted with: [the thing, its brightest, its darkest]
  violet: [0x9a3cff, 0xd9a8ff, 0x6a1cff], green: [0x5dff4a, 0xc8ff9a, 0x25b42a], red: [0xff3030, 0xff9a80, 0xc01020], grey: [0x9a8cc8, 0xd8d0f0, 0x6a5c98],
  // a dagger's trail: a thin crescent before her, `arc` rad long, from the share `inner` of her reach to its end,
  // seen between these shares of the stab and swept ±`sweep` rad across; tilted `tilt` rad, each hand its own way,
  // `y` m over her feet; the stab over, it goes out at `fade` a second; sparks a frame along it
  trail: { from: 0.15, to: 0.95, arc: 1.5, inner: 0.86, sweep: 0.55, tilt: 0.6, y: 1.15, fade: 10, see: 0.95, sparks: 2 },
  // the marks over a creature: little daggers in a row, m across each, m between two, m over its head; with all
  // five they are this many times as big and beat `beat` rad/s; the creatures whose marks are drawn at once.
  // Light added to a bright sky is not seen: behind a row lies a dark patch, `pad` m wider and `tall` times as tall
  mark: { size: 0.7, gap: 0.58, over: 0.85, full: 1.3, beat: 10, rows: 8, see: 1, pad: 0.7, tall: 1.7 },
  dark: { color: 0x0a0414, see: 0.78 }, // the dark patch behind a row of marks and behind the sign of the mark of death
  // where a blow of hers lands: sparks by its kind, their speed m/s and their life s; a flash m across; a blow out
  // of the shadow: a burst m across and more sparks
  hit: { n: { stab: 10, burn: 5 }, speed: [1.5, 6], life: [0.2, 0.5], g: 6, ambush: { size: 3.4, sparks: 36 } },
  // a burst (the picture that grows and goes out): how many at once, s it lives, it begins at this share of its size
  burst: { n: 8, life: 0.36, from: 0.35 },
  // unseen: sparks a second rise about her, within r m, living s; as she hides: a burst m across and sparks
  unseen: { rate: 18, r: 0.7, life: [0.5, 1.1], up: 1.6, burst: 3.2, sparks: 46 },
  // her poison: drops a second fall from her hands while it is on her daggers; sparks round her as she puts it on
  venom: { rate: 16, hand: 0.32, life: [0.3, 0.6], on: 30 },
  // the shadow step: a streak from where she stood to where she stands: thin lines of light, each m thick, at
  // these heights over the floor, seen s; sparks a metre of it (over `tall` m); the bursts where she left and where
  // she came, m across, `y` m over the floor
  step: { n: 2, thick: 0.07, lines: [0.45, 1, 1.5], tall: 1.5, life: 0.45, see: 0.85, sparks: 5, from: 2.2, to: 3.6, y: 1 },
  // the smoke: puffs in a cloud, of this colour (it is smoke: it hides, it does not shine; a middle tone, seen on
  // dark tarmac and on bright sand alike, and dim enough that its glow does not whiten the cloud), each m across, hanging
  // between these heights; how well one is seen; the cloud spreads in `open` s and thins out over its last
  // `close` s; it turns rad/s; how well the circle on the ground is seen; sparks as the bomb bursts
  smoke: { color: 0x5c5278, puffs: 14, size: [4.2, 6.2], y: [0.6, 2.4], see: 0.7, open: 0.4, close: 1, turn: 0.12, ring: 0.45, burst: 60 },
  // the finisher: a burst m across and `per` more for each mark spent; sparks, and `more` for each mark; two
  // slashes of light across the struck, m long (and `grow` more a mark) and m thick, seen s
  finisher: { size: 2.2, per: 0.75, sparks: 16, more: 14, slash: { len: 2.2, grow: 0.55, thick: 0.22, life: 0.28, lean: 0.8 } },
  // the mark of death: its sign over the creature, m across, m over the marks' row; it beats the faster the nearer
  // its end is (rad/s), on a dark patch `back` times its size; laid, it comes down from `stamp` times its size in `stampT` s; a red ring under the
  // creature, m wider than it; at the end: the sign grows to `end` m in `endT` s and goes out, and sparks fly
  doom: { size: 1.5, back: 1.2, over: 1.55, beat: [4, 16], swell: 0.12, stamp: 3, stampT: 0.25, ring: 0.7, end: 7, endT: 0.55, sparks: 80 },
  low: 0.5, // on the lowest graphics: this share of the sparks
};
// The pictures Higgsfield drew (tools/hf/), light on black, laid over the picture by adding. Until one has come, or
// if it never does, a soft dot of its colour stands for it.
const PICS = { mark: 'assets/fx/mark-dagger.jpg', doom: 'assets/fx/death-mark.jpg', smoke: 'assets/fx/smoke.jpg', burst: 'assets/fx/burst-shadow.jpg', circle: 'assets/fx/circle-smoke.jpg' };
const GOLDEN = 2.399963; // rad: the angle that spreads points evenly over a circle

// a soft round patch, light in the middle and black at its edge: the shape of a puff until its picture has come
function softPatch() {
  const n = 32, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x - (n - 1) / 2, y - (n - 1) / 2) / (n / 2), v = Math.round(Math.max(0, 1 - r) ** 1.5 * 255);
      data.set([v, v, v, 255], (y * n + x) * 4);
    }
  const tex = new THREE.DataTexture(data, n, n);
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const between = ([lo, hi]) => lo + Math.random() * (hi - lo);
const pick = list => list[(Math.random() * list.length) | 0];
const hot = list => list.map(c => bright(c));
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
// (things of a pool jump from place to place: far-cull.js, which hides a thing by where it last stood, leaves them alone)
const free = o => (o.traverse(c => (c.frustumCulled = false)), o);
const light = (map, color, see = 1) => new THREE.SpriteMaterial({ map, color: bright(color), transparent: true, opacity: see, depthWrite: false, blending: THREE.AdditiveBlending });
// (what is drawn last of all that is see-through: a sign over its dark patch, both over everything else)
const last = (o, order) => ((o.renderOrder = order), o);
// a puff of smoke: its shape is a picture's light, its colour is the smoke's own (laid over the picture, not added to it)
const puff = (shape, see) => new THREE.SpriteMaterial({ color: LOOK.smoke.color, alphaMap: shape, transparent: true, opacity: see, depthWrite: false });
const glowing = (color, see) => new THREE.MeshBasicMaterial({ color: bright(color), transparent: true, opacity: see, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const shaft = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5); // (a unit bar that begins at its own place and runs along +z)
const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); // (a square lying on the ground, a unit from its middle to its side)
const ringShape = new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2);
// a crescent lying flat, its middle at +z (her front), a unit to its outer edge
const crescent = new THREE.RingGeometry(LOOK.trail.inner, 1, 20, 1, -Math.PI / 2 - LOOK.trail.arc / 2, LOOK.trail.arc).rotateX(-Math.PI / 2);

export class AssassinFx {
  /**
   * @param root  where its things go: the group of what glows (glow.js `root`)
   * @param {import('../shared/sim.js').Sim} sim @param W  the map (the ground's slope under what lies on it)
   */
  constructor(root, sim, W) {
    const L = LOOK, add = o => (root.add(free(o)), (o.visible = false), o);
    this.W = W;
    this.k = 1; // the share of the sparks thrown (the graphics setting)
    this.clock = 0;
    this.seen = sim.monsters.struck; // the number of the last blow shown
    this.told = sim.told; // the number of the last event shown
    this.hot = { violet: hot(L.violet), green: hot(L.green), red: hot(L.red), grey: hot(L.grey) };
    this.right = new THREE.Vector3(); // the camera's right hand: a row of marks lies along it
    this.dot = softDot();
    this.patch = softPatch();
    this.sparks = new Sparks(root, this.dot);

    // the two daggers' trails, one a hand
    this.trails = [1, -1].map(way => {
      const mesh = add(new THREE.Mesh(crescent, glowing(L.violet[0], 0)));
      mesh.rotation.order = 'YXZ';
      mesh.scale.setScalar(ASSASSIN.stab.range);
      return { mesh, way };
    });
    // the marks: rows of little daggers; all of them painted by two paints (five marks: the brighter one)
    this.markPaint = [light(this.dot, L.violet[0], L.mark.see), light(this.dot, L.violet[1], 1)];
    this.dark = new THREE.SpriteMaterial({ color: L.dark.color, alphaMap: this.patch, transparent: true, opacity: L.dark.see, depthWrite: false });
    this.backs = Array.from({ length: L.mark.rows }, () => add(last(new THREE.Sprite(this.dark), 1)));
    this.marks = Array.from({ length: L.mark.rows }, () => Array.from({ length: ASSASSIN.mark.most }, () => add(last(new THREE.Sprite(this.markPaint[0]), 2))));
    // the bursts: a picture that faces the camera, grows and goes out
    this.bursts = Array.from({ length: L.burst.n }, () => ({ s: add(new THREE.Sprite(light(this.dot, L.violet[0]))), left: 0, size: 1 }));
    // the finisher's two slashes
    this.slashes = [1, -1].map(way => {
      const s = add(new THREE.Sprite(light(this.dot, L.violet[0])));
      s.material.rotation = way * L.finisher.slash.lean;
      return s;
    });
    this.slash = 0; // s the slashes are still seen
    // the shadow step's streaks: a few thin lines, one over another
    this.streaks = Array.from({ length: L.step.n }, () => {
      const mesh = new THREE.Group(), mat = glowing(L.violet[0], 0);
      mesh.add(...L.step.lines.map(y => {
        const line = new THREE.Mesh(shaft, mat);
        line.position.y = y - L.step.y;
        line.scale.set(L.step.thick, L.step.thick, 1);
        return line;
      }));
      return { mesh: add(mesh), mat, left: 0 };
    });
    // the smoke: a circle on the ground (tilted as the land is; its picture turns in it) and puffs that hang level
    // over it; a cloud's puffs are painted by three paints that turn each its own way
    this.smokes = Array.from({ length: ASSASSIN.smoke.most }, () => {
      const g = new THREE.Group(), ground = new THREE.Group(), paints = [0, 1, 2].map(() => puff(this.patch, 0));
      const ring = new THREE.Mesh(ringShape, glowing(L.grey[0], L.smoke.ring)), pic = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: this.dot, color: bright(0xffffff), transparent: true, opacity: L.smoke.ring, depthWrite: false, blending: THREE.AdditiveBlending }));
      pic.visible = false;
      ring.scale.setScalar(ASSASSIN.smoke.r);
      pic.scale.setScalar(ASSASSIN.smoke.r * 1.15);
      ground.add(ring, pic);
      const puffs = Array.from({ length: L.smoke.puffs }, (_, i) => {
        const s = new THREE.Sprite(paints[i % paints.length]);
        return { s, a: i * GOLDEN, far: ASSASSIN.smoke.r * 0.85 * Math.sqrt((i + 0.5) / L.smoke.puffs), y: L.smoke.y[0] + ((i * 0.618) % 1) * (L.smoke.y[1] - L.smoke.y[0]), size: L.smoke.size[0] + ((i * 0.382) % 1) * (L.smoke.size[1] - L.smoke.size[0]) };
      });
      g.add(...puffs.map(p => p.s));
      return { g: add(g), ground: add(ground), ring, pic, paints, puffs };
    });
    // the mark of death: its sign over the creature, a ring under it, and the sign once more for its end
    this.doom = { back: add(last(new THREE.Sprite(this.dark), 1)), sign: add(last(new THREE.Sprite(light(this.dot, L.red[0])), 2)), ring: add(new THREE.Mesh(ringShape, glowing(L.red[0], 0.8))), end: add(new THREE.Sprite(light(this.dot, L.red[0]))), left: 0, at: { x: 0, y: 0, z: 0 } };

    // the pictures, each put where its dot was as soon as it has come. Its colours are its own: the paint is white
    // from then (a sign's: plain white, it keeps its colour; a burst's: brighter than white, it flares)
    const load = (url, mats, k) => stream.pic(url, PRIO.fx).then(tex => {
      tex.colorSpace = THREE.SRGBColorSpace;
      for (const m of mats) (m.map = tex), m.color.copy(bright(0xffffff, k));
    }, () => {});
    load(PICS.mark, this.markPaint, 1);
    load(PICS.doom, [this.doom.sign.material, this.doom.end.material], 1);
    load(PICS.burst, this.bursts.map(b => b.s.material));
    stream.pic(PICS.smoke, PRIO.fx).then(tex => this.smokes.forEach(c => c.paints.forEach(m => (m.alphaMap = tex))), () => {});
    stream.pic(PICS.circle, PRIO.fx).then(tex => {
      tex.colorSpace = THREE.SRGBColorSpace;
      for (const c of this.smokes) (c.pic.material.map = tex), (c.pic.visible = true), (c.ring.visible = false);
    }, () => {});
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
    b.s.material.rotation = Math.random() * Math.PI * 2;
  }

  /**
   * @param {import('../shared/sim.js').Sim} sim @param camera  the three.js camera (a row of marks faces it)
   * @param {{x:number, y:number, z:number, yaw:number}} at  where she is drawn
   * @param {number} dt  s of this frame (0: the game is paused)
   */
  update(sim, camera, at, dt) {
    const L = LOOK, h = sim.hero, A = sim.assassin, hot = this.hot, sparks = this.sparks, k = this.k, W = this.W;
    const mine = h.cls === 'assassin' && !h.inCar, poisoned = h.venom > 0, tint = poisoned ? hot.green : hot.violet;
    const sn = Math.sin(at.yaw), cs = Math.cos(at.yaw), chest = at.y + L.trail.y;
    this.clock += dt;

    // what she has just done (sim.events)
    for (const e of sim.events) {
      if (e.n <= this.told) continue;
      if (e.kind === 'stealth') {
        this.burst(at.x, chest, at.z, L.unseen.burst);
        sparks.puff(at.x, chest, at.z, L.unseen.sparks * k, [...hot.grey, ...hot.violet], [1, 4.5], [0.3, 0.8], -1);
      } else if (e.kind === 'venom') {
        for (let i = 0; i < L.venom.on * k; i++) {
          const a = (i / L.venom.on) * Math.PI * 2;
          sparks.add(at.x + Math.cos(a) * 0.7, at.y + 0.4 + Math.random() * 0.5, at.z + Math.sin(a) * 0.7, -Math.sin(a) * 2, 2.4, Math.cos(a) * 2, between([0.4, 0.7]), pick(hot.green));
        }
      } else if (e.kind === 'shadow') {
        // the streak from where she stood, sparks along it, a burst at each end
        const S = L.step, st = this.streaks.find(o => o.left <= 0) || this.streaks[0], dx = e.x - e.x0, dy = e.y - e.y0, dz = e.z - e.z0, far = Math.hypot(dx, dz);
        st.left = S.life;
        st.mesh.position.set(e.x0, e.y0 + S.y, e.z0);
        st.mesh.rotation.set(-Math.atan2(dy, far || 1), Math.atan2(dx, dz), 0, 'YXZ');
        st.mesh.scale.set(1, 1, Math.hypot(far, dy));
        for (let i = Math.round(far * S.sparks * k); i > 0; i--) {
          const t = Math.random();
          sparks.add(e.x0 + dx * t, e.y0 + dy * t + Math.random() * S.tall, e.z0 + dz * t, (Math.random() - 0.5) * 1.5, Math.random() * 1.2, (Math.random() - 0.5) * 1.5, between([0.25, 0.7]), pick(hot.violet));
        }
        this.burst(e.x0, e.y0 + S.y, e.z0, S.from);
        this.burst(e.x, e.y + S.y, e.z, S.to);
        sparks.puff(e.x, e.y + S.y, e.z, 26 * k, hot.violet, [1.5, 5], [0.25, 0.6], 2);
      } else if (e.kind === 'smoke') sparks.puff(e.x, e.y + 0.5, e.z, L.smoke.burst * k, hot.grey, [2, 8], [0.3, 0.8], 3);
      else if (e.kind === 'finisher') {
        const F = L.finisher, len = F.slash.len + F.slash.grow * e.marks;
        this.burst(e.x, e.y, e.z, F.size + F.per * e.marks);
        sparks.puff(e.x, e.y, e.z, (F.sparks + F.more * e.marks) * k, [...tint, hot.violet[1]], [2, 6 + e.marks], [0.25, 0.7], 5);
        this.slash = F.slash.life;
        for (const s of this.slashes) (s.position.set(e.x, e.y, e.z), s.scale.set(len, F.slash.thick * (1 + e.marks * 0.15), 1));
      } else if (e.kind === 'doomEnd') {
        const D = this.doom;
        D.left = L.doom.endT;
        Object.assign(D.at, { x: e.x, y: e.y, z: e.z });
        sparks.puff(e.x, e.y, e.z, L.doom.sparks * k, hot.red, [2, 10], [0.3, 0.9], 6);
      }
    }
    this.told = sim.told;

    // where her blows have landed (sim.monsters.hits): sparks of her daggers' colour; out of the shadow: a burst
    for (const b of sim.monsters.hits) {
      if (b.n <= this.seen || b.by !== 'hero' || !L.hit.n[b.kind] || (b.kind === 'burn' && h.cls !== 'assassin')) continue;
      sparks.puff(b.x, b.y, b.z, L.hit.n[b.kind] * k, b.kind === 'burn' ? hot.green : tint, L.hit.speed, L.hit.life, L.hit.g);
      if (b.kind === 'stab' && b.crit) (this.burst(b.x, b.y, b.z, L.hit.ambush.size), sparks.puff(b.x, b.y, b.z, L.hit.ambush.sparks * k, hot.violet, [2, 8], [0.3, 0.7], 4));
    }
    this.seen = sim.monsters.struck;

    // her daggers: the trail of the hand that stabs, sweeping across before her; the other one's goes out
    const T = L.trail, p = mine && h.swing >= 0 ? (h.swing / h.cast - T.from) / (T.to - T.from) : -1;
    this.trails.forEach(({ mesh, way }, hand) => {
      const mat = mesh.material;
      if (p >= 0 && p <= 1 && hand === h.combo % 2) {
        mesh.visible = true;
        mesh.position.set(at.x, chest, at.z);
        mesh.rotation.set(0, at.yaw + (0.5 - p) * 2 * T.sweep * way, T.tilt * way);
        mat.opacity = Math.sin(p * Math.PI) * T.see;
        mat.color.copy(tint[0]);
        if (dt > 0) {
          // (sparks off the dagger's point, at the end of the crescent it has drawn so far)
          const a = at.yaw + (0.5 - p) * 2 * T.sweep * way, far = ASSASSIN.stab.range * 0.9;
          for (let i = Math.round(T.sparks * k); i > 0; i--) sparks.add(at.x + Math.sin(a) * far, chest + (Math.random() - 0.5) * 0.4, at.z + Math.cos(a) * far, (Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2, between([0.15, 0.35]), pick(tint), 4);
        }
      } else if (mesh.visible) {
        mat.opacity *= Math.exp(-T.fade * dt);
        if (mat.opacity < 0.02 || !mine) mesh.visible = false;
      }
    });

    // unseen: wisps rise about her; poisoned: drops fall from her hands
    if (mine && dt > 0 && h.unseen > 0)
      for (let n = Math.round(L.unseen.rate * dt * k + Math.random() * 0.6); n > 0; n--) {
        const a = Math.random() * Math.PI * 2, r = L.unseen.r * Math.sqrt(Math.random());
        sparks.add(at.x + Math.cos(a) * r, at.y + Math.random() * 1.6, at.z + Math.sin(a) * r, 0, 0.2, 0, between(L.unseen.life), pick(Math.random() < 0.5 ? hot.grey : hot.violet), -L.unseen.up);
      }
    if (mine && dt > 0 && poisoned)
      for (let n = Math.round(L.venom.rate * dt * k + Math.random() * 0.6); n > 0; n--) {
        const side = Math.random() < 0.5 ? 1 : -1; // (her hands: at her sides, a little before her)
        sparks.add(at.x + cs * side * L.venom.hand + sn * 0.25, at.y + 0.95, at.z - sn * side * L.venom.hand + cs * 0.25, (Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4, between(L.venom.life), pick(hot.green), 5);
      }

    // the marks over the creatures: as many little daggers as a creature has marks, in a row that faces the camera
    this.right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    const M = L.mark, most = ASSASSIN.mark.most, doomed = A.doom ? sim.monsters.near.find(m => m.id === A.doom.id) : null;
    const over = m => m.y + (m.lift || 0) + m.h + (SPECIES[m.kind].float || 0) * m.k; // (the top of its head, as it is drawn)
    let row = 0;
    for (const m of sim.monsters.near) {
      if (row >= M.rows) break;
      if (!m.marks || m.dead || m.gone) continue;
      const full = m.marks >= most, size = M.size * (full ? M.full * (1 + Math.sin(this.clock * M.beat) * 0.1) : 1), gap = M.gap * (full ? M.full : 1), y = over(m) + M.over;
      const back = this.backs[row];
      back.visible = true;
      back.position.set(m.x, y, m.z);
      back.scale.set(m.marks * gap + M.pad, size * M.tall, 1);
      this.marks[row++].forEach((s, i) => {
        s.visible = i < m.marks;
        if (!s.visible) return;
        const off = (i - (m.marks - 1) / 2) * gap;
        s.material = this.markPaint[full ? 1 : 0];
        s.position.set(m.x + this.right.x * off, y, m.z + this.right.z * off);
        s.scale.setScalar(size);
      });
    }
    for (; row < M.rows; row++) {
      this.backs[row].visible = false;
      for (const s of this.marks[row]) s.visible = false;
    }

    // the mark of death: its sign over the marked creature, beating the faster the nearer its end; a ring under it
    const D = this.doom, O = L.doom;
    D.sign.visible = D.ring.visible = D.back.visible = !!doomed && !doomed.dead;
    if (D.sign.visible) {
      const age = ASSASSIN.doom.secs - A.doom.left, near = clamp01(age / ASSASSIN.doom.secs), beat = O.beat[0] + (O.beat[1] - O.beat[0]) * near;
      const stamp = 1 + (O.stamp - 1) * (1 - clamp01(age / O.stampT));
      D.sign.position.set(doomed.x, over(doomed) + O.over, doomed.z);
      D.sign.scale.setScalar(O.size * stamp * (1 + Math.sin(this.clock * beat) * O.swell));
      D.sign.material.opacity = clamp01(age / O.stampT) * 0.75 + 0.25;
      D.back.position.copy(D.sign.position);
      D.back.scale.setScalar(O.size * O.back);
      lay(D.ring, W, doomed.x, doomed.y, doomed.z);
      D.ring.scale.setScalar((doomed.r + O.ring) * (1 + Math.sin(this.clock * beat) * 0.06));
    }
    // its end: the sign grows over where the creature stood and goes out
    D.left = Math.max(0, D.left - dt);
    D.end.visible = D.left > 0;
    if (D.end.visible) {
      const gone = 1 - D.left / O.endT;
      D.end.position.set(D.at.x, D.at.y, D.at.z);
      D.end.scale.setScalar(O.size + (O.end - O.size) * Math.sqrt(gone));
      D.end.material.opacity = 1 - gone;
    }

    // the smoke: a cloud for as long as the Sim's hangs; it spreads as the bomb bursts and thins out at its end
    const S = L.smoke, life = ASSASSIN.smoke.life;
    this.smokes.forEach(({ g, ground, ring, pic, paints, puffs }, i) => {
      const c = A.smokes[i];
      g.visible = ground.visible = !!c;
      if (!c) return;
      const open = clamp01(c.t / S.open), see = open * clamp01((life - c.t) / S.close), wide = 0.35 + 0.65 * Math.sqrt(open);
      g.position.set(c.x, 0, c.z);
      lay(ground, W, c.x, c.y, c.z);
      ground.scale.setScalar(wide);
      pic.rotation.y = this.clock * S.turn * 2;
      pic.material.opacity = ring.material.opacity = S.ring * see;
      paints.forEach((m, j) => ((m.opacity = S.see * see), (m.rotation = this.clock * S.turn * (j % 2 ? -2 : 1.5) + j)));
      for (const p of puffs) {
        const a = p.a + this.clock * S.turn * (p.far > 2.5 ? 1 : -1);
        p.s.position.set(Math.cos(a) * p.far * wide, c.y + p.y * (0.6 + 0.4 * open) + Math.sin(this.clock * 0.9 + p.a) * 0.15, Math.sin(a) * p.far * wide);
        p.s.scale.setScalar(p.size * wide);
      }
    });

    // the shadow step's streaks, the finisher's slashes and the bursts go out; the sparks fly
    for (const st of this.streaks) {
      st.left = Math.max(0, st.left - dt);
      st.mesh.visible = st.left > 0;
      if (!st.mesh.visible) continue;
      const left = st.left / L.step.life;
      st.mat.opacity = L.step.see * left;
    }
    this.slash = Math.max(0, this.slash - dt);
    for (const s of this.slashes) {
      s.visible = this.slash > 0;
      s.material.opacity = this.slash / L.finisher.slash.life;
    }
    for (const b of this.bursts) {
      b.left = Math.max(0, b.left - dt);
      b.s.visible = b.left > 0;
      if (!b.s.visible) continue;
      const gone = 1 - b.left / L.burst.life;
      b.s.scale.setScalar(b.size * (L.burst.from + (1 - L.burst.from) * Math.sqrt(gone)));
      b.s.material.opacity = 1 - gone * gone;
    }
    sparks.update(dt);
  }
}
