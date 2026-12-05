// The trainee island on the page (the Sim's: shared/noob.js, shared/noob-island.js W.noob; numbers: config/noob.js):
//   the lesson   its words at the top right (what to do, with which keys, how far), a line among the news when a
//                lesson is given or learnt;
//   the marker   a pillar of gold light where the lesson leads;
//   the chest    the lessons' chest by the old wall: shut, then open;
//   the ship     at the pier's end, and the sailing: as the Sim tells `mapWay` by the ship, the camera leaves her for
//                the ship, the ship stands out to sea for NOOB.ship.sail s, the picture darkens, and the page goes on
//                to the big island (game.js gives `sail` what to do then).
// It decides nothing: the lesson, its count and its place are the Sim's. Everything is made once, with the game.
import * as THREE from 'three';
import { NOOB, LESSONS } from '../shared/config/noob.js';
import { nameSprite } from './dungeon-scene.js';
import { LESSON_TEXT } from './noob-words.js';

// the marker: m its pillar's radius and height, its ring's; the pillar's and the ring's share seen; `near`: m from
// her within which the pillar is gone, and from which it is whole (it leads her from afar; by the place it would
// stand on what she strikes and hide it); the ring by her: this share of itself
const MARK = { r: 0.22, h: 46, ring: 2.4, c: 0xffc94a, a: 0.5, ringA: 0.75, near: [9, 24], ringNear: 0.4 };
// the chest: m (its box, its lid), its wood and its iron
const CHEST = { w: 1.6, d: 1.05, h: 0.8, lid: 0.36, wood: 0x7a4a22, iron: 0xd8b24a, open: -1.9 };
// the ship (m): its length, half width, the deck's height over the sea at its middle, the keel under it; the masts
const SHIP = { len: 17, half: 2.5, deck: 1.5, keel: 1.1, sheer: 1.1, mast: [10.5, 8], sail: 0xf2ead8, wood: 0x8a5a34, dark: 0x5a3a22, brace: 0.55, size: 1.25, trim: 0xb7332a, bob: [0.12, 0.9, 0.03] }; // bob: m up and down, rad/s, rad of roll
// the sailing: the ship's speed m/s (it gathers it over `gather` s), how fast it turns out to sea rad/s; the camera: m behind and over the ship at the start and at the end; fade: s of darkening at the end
const SAIL = { speed: 7, gather: 2.5, turn: 0.22, cam: [[15, 6.5], [30, 13]], side: 9, fade: 1.4 };

/** The ship as a thing of the scene: its bow looks along +z, the sea's level at its y = 0. */
export function buildShip() {
  const S = SHIP, g = new THREE.Group(), N = 9, pos = [], idx = [];
  const wood = new THREE.MeshLambertMaterial({ color: S.wood, flatShading: true, side: THREE.DoubleSide }), dark = new THREE.MeshLambertMaterial({ color: S.dark, flatShading: true });
  // the hull: sections from the stern (k = 0) to the bow, each [port rail, port bilge, keel, starboard bilge, starboard rail]
  for (let k = 0; k <= N; k++) {
    const u = k / N, z = (u - 0.5) * S.len, w = S.half * (u < 0.25 ? 0.78 + 0.88 * u : 1 - Math.pow(Math.max(0, (u - 0.55) / 0.45), 2.2)), top = S.deck + S.sheer * (2 * u - 1) ** 2, low = -S.keel * (1 - 0.6 * Math.pow(u, 3));
    pos.push(-w, top, z, -w * 0.62, low * 0.5, z, 0, low, z, w * 0.62, low * 0.5, z, w, top, z);
  }
  for (let k = 0; k < N; k++) for (let j = 0; j < 4; j++) {
    const a = k * 5 + j, b = a + 5;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  idx.push(0, 1, 2, 0, 2, 3, 0, 3, 4); // (the stern's board)
  const hull = new THREE.BufferGeometry();
  hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hull.setIndex(idx);
  hull.computeVertexNormals();
  g.add(new THREE.Mesh(hull, wood));
  // the deck, a little under the rail; the cabin aft; the bowsprit
  const box = (w, h, d, x, y, z, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  box(S.half * 1.84, 0.16, S.len * 0.86, 0, S.deck - 0.25, -0.3, dark);
  box(S.half * 1.3, 1.5, 3.2, 0, S.deck + 0.6, -S.len * 0.33, wood);
  box(S.half * 1.45, 0.14, 3.5, 0, S.deck + 1.42, -S.len * 0.33, dark);
  const sprit = box(0.2, 0.2, 4.4, 0, S.deck + S.sheer + 0.5, S.len * 0.5 + 1.2, dark);
  sprit.rotation.x = -0.22;
  // the masts with their yards and sails; a pennant on the main one
  const cloth = new THREE.MeshLambertMaterial({ color: S.sail, side: THREE.DoubleSide, flatShading: true });
  [[0.6, S.mast[0], 6.4], [-4.2, S.mast[1], 4.6]].forEach(([z, h, wide], i) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, h, 7), dark);
    mast.position.set(0, S.deck + h / 2 - 0.3, z);
    g.add(mast);
    box(wide, 0.16, 0.16, 0, S.deck + h * 0.86, z + 0.15, dark);
    // (a sail filled by the wind: a sheet bent forward at its middle)
    const sail = new THREE.PlaneGeometry(wide * 0.94, h * 0.6, 4, 3), p = sail.attributes.position;
    for (let v = 0; v < p.count; v++) p.setZ(v, 0.75 * (1 - (p.getX(v) / (wide * 0.47)) ** 2) * (1 - 0.5 * (p.getY(v) / (h * 0.3)) ** 2));
    sail.computeVertexNormals();
    const s = new THREE.Mesh(sail, cloth);
    s.position.set(0, S.deck + h * 0.55, z + 0.25);
    s.rotation.y = S.brace; // (braced round to the wind: from the pier its cloth is seen, not its edge)
    g.add(s);
    if (!i) box(0.05, 0.5, 1.3, 0, S.deck + h - 0.1, z - 0.7, new THREE.MeshLambertMaterial({ color: S.trim }));
  });
  box(S.half * 1.9, 0.22, 0.22, 0, S.deck + 0.2, -S.len * 0.5 + 0.2, new THREE.MeshLambertMaterial({ color: S.trim }));
  g.traverse(o => (o.castShadow = true));
  g.scale.setScalar(S.size);
  g.name = 'noob-ship';
  return g;
}

function buildChest() {
  const C = CHEST, g = new THREE.Group(), wood = new THREE.MeshLambertMaterial({ color: C.wood }), iron = new THREE.MeshLambertMaterial({ color: C.iron });
  const base = new THREE.Mesh(new THREE.BoxGeometry(C.w, C.h, C.d), wood), lid = new THREE.Group(), top = new THREE.Mesh(new THREE.BoxGeometry(C.w, C.lid, C.d), wood);
  base.position.y = C.h / 2;
  top.position.set(0, C.lid / 2, C.d / 2);
  lid.position.set(0, C.h, -C.d / 2); // (its hinge: the back edge)
  lid.add(top);
  for (const x of [-C.w * 0.32, C.w * 0.32]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.1, C.h + 0.02, C.d + 0.02), iron), over = new THREE.Mesh(new THREE.BoxGeometry(0.1, C.lid + 0.02, C.d + 0.02), iron);
    band.position.set(x, C.h / 2, 0);
    over.position.set(x, C.lid / 2, C.d / 2);
    g.add(band);
    lid.add(over);
  }
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.06), iron);
  lock.position.set(0, C.h - 0.05, C.d / 2 + 0.03);
  g.add(base, lid, lock);
  g.traverse(o => (o.castShadow = true));
  return { g, lid };
}

export class NoobView {
  /**
   * @param {THREE.Scene} scene @param {import('../shared/sim.js').Sim} sim  a game on the trainee island (W.noob)
   * @param {{note:(text:string)=>void}} hud @param {THREE.PerspectiveCamera} camera
   */
  constructor(scene, sim, hud, camera) {
    const W = sim.world, T = W.noob;
    this.sim = sim;
    this.hud = hud;
    this.camera = camera;
    this.box = document.getElementById('quest');
    this.seen = 0;
    this.text = '';
    // the marker
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(MARK.r, MARK.r, MARK.h, 12, 1, true), new THREE.MeshBasicMaterial({ color: MARK.c, transparent: true, opacity: MARK.a, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(MARK.ring - 0.3, MARK.ring, 28), new THREE.MeshBasicMaterial({ color: MARK.c, transparent: true, opacity: MARK.ringA, depthWrite: false, side: THREE.DoubleSide }));
    pillar.position.y = MARK.h / 2;
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.25;
    this.mark = new THREE.Group();
    this.mark.add(pillar, ring);
    this.pillar = pillar;
    this.ring = ring;
    this.mark.name = 'noob-mark';
    this.mark.traverse(o => (o.frustumCulled = false)); // (it jumps from place to place: far-cull.js would hide it by where it stood)
    // the chest, its front to the place's middle
    const chest = buildChest();
    chest.g.position.set(T.chest.x, T.chest.y, T.chest.z);
    chest.g.rotation.y = T.places.chest.yaw;
    this.lid = chest.lid;
    // the ship at the pier's end, and the words over the pier
    this.ship = buildShip();
    this.ship.position.set(T.ship.x, T.ship.y, T.ship.z);
    this.ship.rotation.y = T.ship.yaw;
    const name = (this.name = nameSprite(NOOB.ship.name));
    name.scale.multiplyScalar(1.5);
    name.position.set(T.pier.mid.x, W.sea + 7.5, T.pier.mid.z);
    scene.add(this.mark, chest.g, this.ship, name);
    /** The sailing under way: s since it began, what to do at its end; null: none. @type {{t:number, then:() => void, x:number, z:number, yaw:number, v:number} | null} */
    this.sailing = null;
    this.veil = null;
  }
  /** The ship takes her: the sailing scene, then `then()` (the page goes on to the big island). */
  sail(then) {
    if (this.sailing) return;
    const s = this.sim.world.noob.ship;
    this.sailing = { t: 0, then, x: s.x, z: s.z, yaw: s.yaw, v: 0 };
    const veil = (this.veil = document.createElement('div'));
    veil.style.cssText = `position:fixed;inset:0;z-index:55;background:#06141c;opacity:0;pointer-events:none;transition:opacity ${SAIL.fade}s;display:flex;align-items:flex-end;justify-content:center;padding-bottom:14vh;font-size:22px;letter-spacing:1px;color:#dff3fc`;
    veil.textContent = 'Курс на Тихую Гавань…'; // (in the page's language as it is shown: client/i18n.js)
    document.body.append(veil);
    this.box.hidden = true;
    this.name.visible = this.mark.visible = false;
    window.REC?.note('корабль', 'отплытие');
  }
  // one frame of the sailing: the ship gathers way and turns out to sea, the camera follows it from astern
  sailed(dt, t) {
    const S = this.sailing, out = this.sim.world.noob.pier.yaw, total = NOOB.ship.sail;
    S.t += dt;
    S.v = SAIL.speed * Math.min(1, S.t / SAIL.gather);
    let turn = out - S.yaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    S.yaw += Math.sign(turn) * Math.min(Math.abs(turn), SAIL.turn * dt);
    S.x += Math.sin(S.yaw) * S.v * dt;
    S.z += Math.cos(S.yaw) * S.v * dt;
    const k = Math.min(1, S.t / total), e = k * k * (3 - 2 * k), back = SAIL.cam[0][0] + (SAIL.cam[1][0] - SAIL.cam[0][0]) * e, up = SAIL.cam[0][1] + (SAIL.cam[1][1] - SAIL.cam[0][1]) * e;
    // (from astern and a little to her side, looking past the ship at the open sea)
    this.camera.position.set(S.x - Math.sin(out) * back + Math.cos(out) * SAIL.side * (1 - e), this.sim.world.sea + up, S.z - Math.cos(out) * back - Math.sin(out) * SAIL.side * (1 - e));
    this.camera.lookAt(S.x + Math.sin(out) * 8, this.sim.world.sea + 3, S.z + Math.cos(out) * 8);
    if (S.t > total - SAIL.fade) this.veil.style.opacity = '1';
    if (S.t >= total && S.then) {
      const then = S.then;
      S.then = null;
      then();
    }
    this.float(S.x, S.z, S.yaw, t);
  }
  // the ship on the water: it rises, falls and rolls a little
  float(x, z, yaw, t) {
    const [m, w, roll] = SHIP.bob;
    this.ship.position.set(x, this.sim.world.sea + Math.sin(t * w) * m, z);
    this.ship.rotation.set(Math.sin(t * w * 0.7) * roll, yaw, Math.sin(t * w * 0.9 + 1) * roll, 'YXZ');
  }
  /** Every frame. @param {number} dt @param {number} t  the page's time, s */
  update(dt, t) {
    const sim = this.sim, N = sim.noob, T = sim.world.noob, h = sim.hero;
    for (const e of sim.events) {
      if (e.n <= this.seen) continue;
      this.seen = e.n;
      const text = LESSON_TEXT[e.q];
      if (e.kind === 'noobNew' && text) this.hud.note(`Урок: ${text.title}`);
      if (e.kind === 'noobDone' && text) this.hud.note(`Урок пройден: ${text.title}`);
      if (e.kind === 'noobChest') this.hud.note(`В сундуке: ${e.name} — открой сумку (I)`);
      if (e.kind === 'noobCards') this.hud.note(`Получены карты приручения: ${e.name}`);
      if (e.kind.startsWith('noob')) window.REC?.note('урок', `${e.kind} ${e.q || ''}`);
    }
    if (this.sailing) return this.sailed(dt, t);
    this.float(T.ship.x, T.ship.z, T.ship.yaw, t);
    const l = N.now, goal = N.target(), i = N.i, chestAt = LESSONS.findIndex(q => q.chest);
    // the chest stands open once its lesson is learnt
    const open = i > chestAt || i < 0 ? CHEST.open : 0;
    this.lid.rotation.x += (open - this.lid.rotation.x) * Math.min(1, dt * 6);
    this.mark.visible = !!goal;
    if (goal) {
      const h = sim.hero, k = Math.min(1, Math.max(0, (Math.hypot(goal.x - h.x, goal.z - h.z) - MARK.near[0]) / (MARK.near[1] - MARK.near[0])));
      this.pillar.material.opacity = MARK.a * k;
      this.ring.material.opacity = MARK.ringA * (MARK.ringNear + (1 - MARK.ringNear) * k);
    }
    if (goal) this.mark.position.set(goal.x, sim.world.groundAt(goal.x, goal.z) > sim.world.sea ? sim.world.groundAt(goal.x, goal.z) : sim.world.sea + 0.5, goal.z);
    let text = '';
    const words = l && LESSON_TEXT[l.id];
    if (words) {
      const c = N.count, d = goal ? Math.hypot(goal.x - h.x, goal.z - h.z) : 0, line = words.line({ got: c ? c[0] : 0, of: c ? c[1] : 0, far: d > (goal.r || 0) + 5 ? Math.round(d / 10) * 10 : 0 });
      text = `<b>${NOOB.name} · ${LESSONS.indexOf(l) + 1}/${LESSONS.length} · ${words.title}</b>${line}`;
    }
    if (text !== this.text) (this.text = text), (this.box.innerHTML = text), (this.box.hidden = !text);
  }
}
