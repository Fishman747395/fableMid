// The creatures, drawn: the monsters near her, her pet, what they shoot, a leader's circle before its blow falls,
// where a creature's own trick will fall (feats.js) while it is wound up.
// A view reads the Sim's state and shows it; it decides nothing. A creature's place is the Sim's, eased (the Sim
// moves them 60 times a second; the screen draws oftener); how it walks, winds up, shows a blow and falls is made
// here from that state.
import * as THREE from 'three';
import { RAID, FEATS } from '../shared/config/bestiary.js';
import { turnTo } from '../shared/hero.js';
import { slamR } from '../shared/monsters.js';
import { monsterLook, lookOf, lookKey, wantLook, lookNow } from './monster-looks.js';
import { beastOf, formSub } from '../shared/subs.js';
import { LEAD } from '../shared/config/dungeon.js';
import { sees } from '../shared/progress.js';
import { MOVES } from '../shared/config/daily.js';
import { moveR } from '../shared/boss-moves.js';
import { freeBones } from './drop.js';

// a leader's acting (boss-act.js) comes after the page's start (tools/load-test.js weighs the start): a leader made
// before it has come leans as a common creature does until then
let BossAct = null;
import('./boss-act.js').then(m => (BossAct = m.BossAct), () => {});
// a spirit is a flame (wisp-fx.js: its fire by the Sim's state, its sparks), after the page's start too: until it has
// come a spirit is laid as every kind is
let Flames = null;
import('./wisp-fx.js').then(m => (Flames = m), () => {});

const DRAW = 170; // m from the camera: the creatures nearer than this are drawn
// a creature's health over its head: m wide, high, over it; shown from this near, and not nearer the camera than
// `close` m (her pet stands between her and the camera: its bar there was a green slab across the picture's foot)
// edge: m of its dark frame round it; trail: what was lost stays a pale bar for `hold` s, then runs down at `run` of
// the bar a second (a blow reads as a chunk taken)
const BAR = { w: 1.1, h: 0.11, over: 0.35, near: 45, close: 4, edge: 0.035, hold: 0.35, run: 1.6 };
const LOOK = {
  follow: 22, // a second: how fast the picture takes the Sim's place
  step: 9, swing: 0.7, // its legs: rad of a step's turn for each m walked; rad they swing
  bob: 0.12, hover: 1.6, // a floating one rises and sinks this many m, this many times in 2π s
  wind: 0.35, strike: 0.5, // it leans back this many rad as it winds up, and forward as it strikes
  hit: 0.1, stagger: 0.3, // struck, it swells by this share and rocks back this many rad
  slump: 0.45, // rad a stunned leader hangs forward
  fall: 6, // a second: how fast it falls over
  tumble: 11, // rad/s it turns over backwards, thrown up by her blow (knock.js); landed, it is upright again at twice `fall`
  wing: 0.35, wingRate: 3, // its wings beat this many rad, this many times in 2π s
  // a model in one piece has no legs to swing: walking, its whole body rocks this many rad from side to side and
  // rises this many m at each step (times its size); going: a second, how fast that comes and goes; slow: m/s, under this it stands
  rock: 0.07, hop: 0.09, going: 8, slow: 0.3,
};
const SHOT = { wispBlue: 0x7fc4ff, salamander: 0xff8a2a, centaur: 0xd8c08a, djinn: 0x6ad0e8, dragon: 0xff6a1e, other: 0xffffff };
// (a pet's skill is shown as a ring where it was cast, by the skill's type: pet-skills.js cast)
const RING = { slam: 0xff3a2a, roar: 0xffd76a, area: 0xffffff, hit: 0xffffff, heal: 0x6ef0a0, rise: 0x6ef0a0, post: 0x6ef0a0, pet: 0x6ef0a0 };
const FX_FOR = 0.45; // s the ring of a pet's ability is seen
// an elite (a seasoned one: config/dungeon.js LEAD), told at a glance: a golden ring round its feet, `ring` m past its
// body, and a golden diamond over its head, `gem` m wide, `over` m over its health's place, turning `spin` rad/s
// (a sprite of the bars' own kind and a ring of the rings': no new shader comes with it)
const ELITE = { color: 0xffc83d, ring: 0.45, gem: 0.34, over: 0.45, spin: 2 };
// a field boss (shared/field-bosses.js: a creature's `field`), told from afar by the same marks in its own colour, bigger:
// a land's boss blood red, the island's super boss violet
const FIELD = { 1: { color: 0xff2a1a, ring: 0.9, gem: 0.5, over: 0.55, spin: 2 }, 2: { color: 0xb040ff, ring: 1.4, gem: 0.7, over: 0.7, spin: 2 } };
const gems = new Map(); // (the marks → their diamond's paint)
// what is laid on the ground stands this many m over it: the airfield's tarmac is drawn 0.12 m over the land
const UP = 0.2;
// a trick wound up: where it will fall, red, filling as it comes (a howl: yellow, spreading); blink: rad/s it flickers
// howlR: m its ring spreads to (the howl itself reaches further: FEATS.howl.r)
const WARN = { color: 0xff3a2a, howl: 0xffd76a, blink: 40, howlR: 8 };
const strip = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5); // (its length along +z from its start)

const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const bars = { back: new THREE.SpriteMaterial({ color: 0x14181e }), trail: new THREE.SpriteMaterial({ color: 0xffe9b0 }), foe: new THREE.SpriteMaterial({ color: 0xe5484d }), boss: new THREE.SpriteMaterial({ color: 0xff9f1a }), pet: new THREE.SpriteMaterial({ color: 0x46c36f }) };
const flatRing = new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), disc = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), ballShape = new THREE.SphereGeometry(0.5, 8, 6);
const gemOf = E => gems.get(E) || gems.set(E, new THREE.SpriteMaterial({ color: E.color, rotation: Math.PI / 4 })).get(E); // (a square on its corner; one paint a colour)
const glow = new Map();
const glowOf = (color, see) => glow.get(color + ':' + see) || glow.set(color + ':' + see, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: see, depthWrite: false })).get(color + ':' + see);

// A thing laid on the ground at a place, tilted as the ground is there: laid level, a wide ring sinks into a hillside
// (the runway itself rises 2 cm a metre).
export function lay(g, W, x, y, z) {
  const s = W.slopeAt(x, z);
  g.position.set(x, y + UP, z);
  g.rotation.set(-Math.atan(s.sz), g.rotation.y, Math.atan(s.sx));
}

// a ring lying on the ground (a leader's circle, the pet's place, the flash of its ability)
function groundRing(scene, color, filled = false) {
  const g = new THREE.Group();
  g.frustumCulled = false; // (it jumps from place to place: far-cull.js must leave it alone)
  g.add(new THREE.Mesh(flatRing, glowOf(color, 0.9)));
  if (filled) g.add(new THREE.Mesh(disc, glowOf(color, 0.18)));
  g.visible = false;
  scene.add(g);
  return g;
}

class BeastView {
  /** @param kind  its kind @param sub  its sort (SUBS) @param size  times its kind's size @param {'foe' | 'boss' | 'pet'} who @param elite  it is seasoned: its marks @param field  a field boss: 1 a land's, 2 the super boss (its look, its marks) */
  constructor(scene, kind, sub, size, who, elite = false, field = 0) {
    this.scene = scene;
    this.size = size; // its size as it is drawn (it swells when struck)
    this.lead = who === 'boss';
    this.act = null; // a leader's acting: its whole body through a blow (boss-act.js)
    this.kind = kind;
    this.sub = sub;
    const look = lookKey(kind, sub, field); // (a sort has a look of its own, under its own key; a form its kind's, tinted: monster-looks.js, monster-models.js)
    this.root = new THREE.Group(); // where it stands, where it looks
    this.lean = new THREE.Group(); // its body: it leans, falls, hovers
    this.lean.rotation.order = 'YXZ';
    const { model, whole, rig } = monsterLook(look);
    this.model = model;
    this.rig = rig ? new rig.Player(model, rig) : null; // (a model with bones: its clips, played by the Sim's state: monster-rig.js)
    this.look = lookOf(look); // (its model may come later: then lookOf() says another look, and the view is made again)
    this.whole = whole;
    this.going = 0; // 0: it stands, 1: it walks (a model in one piece rocks by it)
    this.lean.add(model);
    this.lean.scale.setScalar(size);
    this.root.add(this.lean);
    const named = pre => model.children.filter(o => o.name.startsWith(pre));
    this.legs = named('leg');
    this.arms = named('arm');
    this.wings = named('wing');
    this.spin = model.getObjectByName('spin');
    this.back = new THREE.Sprite(bars.back);
    this.trail = new THREE.Sprite(bars.trail);
    this.bar = new THREE.Sprite(bars[who]);
    // (the health and what was lost drain from the right: they stand on their left end)
    this.bar.center.set(0, 0.5);
    this.trail.center.set(0, 0.5);
    [this.back, this.trail, this.bar].forEach((o, i) => (o.renderOrder = i)); // (one over the other at one place: in this order)
    this.root.add(this.back, this.trail, this.bar);
    this.lost = 1; // the pale bar's share of the whole (what was lost, not yet run down)
    this.held = 0; // s it has stood since the last blow
    if (who === 'pet') {
      this.mark = groundRing(scene, RING.pet);
      this.mark.visible = true;
    }
    this.elite = elite;
    this.marks = elite ? ELITE : FIELD[field] || null; // (an elite's golden marks, or a field boss's own)
    if (this.marks) {
      this.crest = groundRing(scene, this.marks.color);
      this.gem = new THREE.Sprite(gemOf(this.marks));
      this.gem.scale.setScalar(this.marks.gem);
      this.root.add(this.gem);
    }
    scene.add(this.root);
    this.at = null; // where it is drawn
    this.walked = 0; // m it has walked (its legs go by it)
    this.fallen = 0; // 0: it stands, 1: it lies
    this.struck = 0; // s since its last blow landed
    this.tumble = 0; // rad it has turned over, thrown up
  }

  /** Out of the picture (its shapes and paints are its kind's, shared: nothing of its own is on the video card). */
  drop() {
    this.scene.remove(this.root);
    if (this.rig) this.rig.drop(), freeBones(this.model);
    if (this.flame) this.flame.drop();
    if (this.mark) this.scene.remove(this.mark);
    if (this.crest) this.scene.remove(this.crest);
    if (this.circle) this.scene.remove(this.circle);
    if (this.warn) this.scene.remove(this.warn.ring, this.warn.lane);
  }

  // where its trick will fall, while it is wound up (and a leap's landing while it flies)
  warnOf(m, A, t, W) {
    // (a boss's own move, boss-moves.js: marked as the trick it is like; then the wave of a crash, where it is now)
    const move = m.act ? MOVES[m.act] : null, sort = move ? move.as : beastOf(this.kind, this.sub).feat, F = move || FEATS[sort];
    const waveR = move && move.wave && m.after >= 0 ? moveR(m, move, m.chain) + m.after * move.waveV : 0, wave = waveR > 0 && waveR < move.wave + m.r;
    const on = m.feat >= 0 || (sort === 'leap' && !!m.dash) || wave;
    if (!on && !this.warn) return;
    if (!this.warn) {
      const lane = new THREE.Group();
      lane.rotation.order = 'YXZ'; // (turned along its way, then tipped up or down it)
      lane.add(new THREE.Mesh(strip, glowOf(WARN.color, 0.18)), new THREE.Mesh(strip, glowOf(WARN.color, 0.5)));
      lane.traverse(o => (o.frustumCulled = false));
      this.scene.add(lane);
      this.warn = { ring: groundRing(this.scene, sort === 'howl' ? WARN.howl : WARN.color, sort !== 'howl'), lane };
      this.warn.ring.traverse(o => (o.frustumCulled = false));
    }
    const { ring, lane } = this.warn, full = wave ? 0 : Math.min(1, m.dash ? 1 : Math.max(0, m.feat) / (move ? move.winds[m.chain] : F.wind));
    ring.visible = on && (sort === 'leap' || sort === 'slam' || sort === 'howl');
    lane.visible = on && sort === 'charge' && !wave;
    this.lean.visible = !(on && sort === 'blink' && Math.sin(t * WARN.blink) > 0); // (it flickers before it is gone)
    if (!on) return;
    if (wave) lay(ring, W, m.x, A.y, m.z), ring.scale.setScalar(waveR);
    else if (sort === 'leap') lay(ring, W, m.featAt.x, A.y, m.featAt.z), ring.scale.setScalar(move ? moveR(m, move, m.chain) : F.r);
    if (sort === 'slam') lay(ring, W, A.x, A.y, A.z), ring.scale.setScalar(F.r + m.r);
    if (sort === 'howl') lay(ring, W, A.x, A.y, A.z), ring.scale.setScalar(Math.max(0.1, WARN.howlR * full));
    if (ring.children[1]) ring.children[1].scale.setScalar(full);
    if (sort === 'charge') {
      const dx = m.featAt.x - A.x, dz = m.featAt.z - A.z, d = Math.hypot(dx, dz) || 1, len = d + F.over, s = W.slopeAt(A.x, A.z);
      lane.position.set(A.x, A.y + UP, A.z);
      lane.rotation.set(-Math.atan((s.sx * dx + s.sz * dz) / d), Math.atan2(dx, dz), 0);
      const wide = (m.r + (move ? move.side : 0)) * 2;
      lane.children[0].scale.set(wide, 1, len);
      lane.children[1].scale.set(wide, 1, len * full);
    }
  }

  /**
   * @param m  the creature (a monster or the pet): x, y, z, yaw, h, hp, max, swing, cd, hit, moving
   * @param lies  it has fallen @param eye  the camera's place @param t  s, for what moves by itself @param W  the map
   * @param ends  a leader's blows that land in this frame are noted here (boss-act.js)
   */
  update(m, lies, eye, dt, t, W, ends) {
    const S = beastOf(this.kind, this.sub), k = ease(LOOK.follow, dt);
    if (!this.at || Math.hypot(m.x - this.at.x, m.z - this.at.z) > 6) this.at = { x: m.x, y: m.y, z: m.z, yaw: m.yaw }; // (new, or put elsewhere: where it is)
    const A = this.at, was = { x: A.x, z: A.z };
    A.x += (m.x - A.x) * k;
    A.y += (m.y - A.y) * k;
    A.z += (m.z - A.z) * k;
    A.yaw += turnTo(A.yaw, m.yaw) * k;
    const went = Math.hypot(A.x - was.x, A.z - was.z);
    this.walked += went;
    this.going += ((dt > 0 && went / dt > LOOK.slow && !lies ? 1 : 0) - this.going) * ease(LOOK.going, dt);
    // (thrown up, it turns over backwards about its middle as it flies: its feet go round it)
    const flies = !!(m.knock && m.knock.air), turned = Math.round(this.tumble / (2 * Math.PI)) * 2 * Math.PI;
    this.tumble = flies ? this.tumble - LOOK.tumble * dt : this.tumble + (turned - this.tumble) * ease(LOOK.fall * 2, dt);
    const mid = m.h * 0.5, back = mid * Math.sin(this.tumble);
    this.root.position.set(A.x - Math.sin(A.yaw) * back, A.y + (m.lift || 0) + mid - mid * Math.cos(this.tumble), A.z - Math.cos(A.yaw) * back); // (a leap, a throw: over the ground)
    this.root.rotation.set(this.tumble, A.yaw, 0, 'YXZ');

    // its body: hovering, leaning into its blow, swelling when struck, lying when fallen
    this.fallen += ((lies ? 1 : 0) - this.fallen) * ease(LOOK.fall, dt);
    this.struck = m.swing >= 0 ? 0 : this.struck + dt;
    const wind = m.swing >= 0 ? -LOOK.wind * Math.min(1, m.swing / S.wind) : this.struck < 0.18 ? LOOK.strike : 0;
    // (a leader whose guard is worn through hangs forward, stunned)
    if (this.lead && !this.act && BossAct) this.act = new BossAct();
    const pose = this.act ? this.act.step(m, S, lies, dt, t, ends) : null; // (a leader acts with its whole body)
    // (a creature on bones acts with its limbs: monster-rig.js. Far from the camera its bones rest and it rocks whole)
    if (this.rig && dt > 0) this.rig.step(m, S, dt, this.walked, this.going, Math.hypot(eye.x - A.x, eye.z - A.z), this.lead);
    const limbs = this.rig ? this.rig.awake : false, open = m.open > 0 && !lies;
    // (on bones its whole body only hangs forward, stunned, and rocks back when struck with no flinch of its own)
    if (limbs) (this.lean.rotation.x += ((open ? (pose ? pose.tilt : LOOK.slump) : m.hit > 0 && !lies && !this.rig.busy && !this.lead ? -LOOK.stagger : 0) - this.lean.rotation.x) * ease(18, dt)), (this.lean.rotation.y = this.lean.position.z = 0);
    else if (pose) this.lean.rotation.set(pose.tilt, pose.twist, this.lean.rotation.z), (this.lean.position.z = pose.fwd);
    else this.lean.rotation.x += ((open ? LOOK.slump : wind - (m.hit > 0 && !lies ? LOOK.stagger : 0)) - this.lean.rotation.x) * ease(18, dt);
    // (a model in one piece: its body rocks from foot to foot as it goes, in place of legs)
    const pace = (this.walked / (m.k || 1)) * LOOK.step * 0.35, body = this.whole && !limbs ? this.going : 0;
    const lie = limbs && this.rig.dies ? 0 : this.fallen; // (its death is a clip of its own: it is not laid on its side)
    this.lean.rotation.z = lie * (Math.PI / 2) + Math.sin(pace) * LOOK.rock * body;
    this.lean.position.y = ((S.float || 0) * (1 - lie) + (S.float ? Math.sin(t * LOOK.hover + A.x) * LOOK.bob : Math.abs(Math.sin(pace)) * LOOK.hop * body)) * this.size + lie * m.r * 0.4;
    const swell = 1 + (m.hit > 0 && !limbs ? LOOK.hit : 0);
    this.size += ((m.k || 1) * swell - this.size) * ease(30, dt);
    // (a leader on bones keeps a share of the squash as its blow lands: the weight of it; the rest is its arms')
    const q = !pose ? 0 : !limbs ? 1 : this.act.done ? this.rig.squash : 0;
    if (q) this.lean.scale.set(this.size * (1 + (pose.sx - 1) * q), this.size * (1 + (pose.sy - 1) * q), this.size * (1 + (pose.sz - 1) * q));
    else this.lean.scale.setScalar(this.size);
    // its limbs: the legs by the way walked, the arms with the blow, a spirit's sparks, the wings
    const stride = Math.sin(pace) * LOOK.swing * (lies ? 0 : 1);
    this.legs.forEach((leg, i) => (leg.rotation.x = stride * (i === 0 || i === 3 ? 1 : -1)));
    this.arms.forEach((arm, i) => {
      if (arm.userData.rest) (arm.rotation.x = arm.userData.rest[0] + Math.sin(t * 2 + i) * 0.12 + wind * 0.6), (arm.rotation.z = arm.userData.rest[1]);
      else if (i === 0) arm.rotation.x = -wind * 3.2 - stride * 0.4;
      else if (!this.kind.startsWith('cent')) arm.rotation.x = stride * 0.4;
    });
    this.wings.forEach((w, i) => (w.rotation.z = Math.sin(t * LOOK.wingRate) * LOOK.wing * (i ? -1 : 1)));
    if (this.spin) this.spin.rotation.y = t * 2.4;

    // its health over its head, when it is not whole or in a fight, from near
    const far = Math.hypot(eye.x - A.x, eye.z - A.z);
    const show = !lies && !flies && (m.hp < m.max || m.foe || this.mark) && far < BAR.near * Math.max(1, (m.k || 1) / 2) && far > BAR.close;
    this.back.visible = this.bar.visible = !!show;
    const part = Math.max(0, m.hp / m.max);
    if (part >= this.lost) (this.lost = part), (this.held = 0);
    else if ((this.held += dt) > BAR.hold) this.lost = Math.max(part, this.lost - BAR.run * dt);
    this.trail.visible = !!show && this.lost > part + 1e-3;
    if (show) {
      const w = BAR.w * Math.max(1, m.r * 1.4), y = (m.h + (S.float || 0) * (m.k || 1)) + BAR.over;
      this.back.position.set(0, y, 0);
      this.back.scale.set(w + 2 * BAR.edge, BAR.h + 2 * BAR.edge, 1);
      this.bar.position.set(-w / 2, y, 0);
      this.bar.scale.set(Math.max(1e-4, w * part), BAR.h, 1);
      this.trail.position.set(-w / 2, y, 0);
      this.trail.scale.set(Math.max(1e-4, w * this.lost), BAR.h, 1);
    }
    // an elite's marks: its golden ring, laid as the ground lies, and its diamond over its head (gone as it falls)
    if (this.crest) {
      lay(this.crest, W, A.x, A.y, A.z);
      const E = this.marks;
      this.crest.scale.setScalar(m.r + E.ring);
      this.crest.visible = this.gem.visible = !lies && !flies;
      this.gem.position.set(0, m.h + (S.float || 0) * (m.k || 1) + BAR.over + E.over, 0);
      this.gem.scale.x = E.gem * Math.abs(Math.cos(t * E.spin)) + 0.04; // (it turns: its width swings)
    }
    if (this.mark) {
      this.mark.position.set(A.x, A.y + 0.06, A.z);
      this.mark.scale.setScalar(m.r + 0.25);
      this.mark.visible = !lies;
    }
    // a leader's circle: seen while its blow on it is wound up, filling as the blow comes
    if (m.slam >= 0) {
      if (!this.circle) this.circle = groundRing(this.scene, RING.slam, true);
      lay(this.circle, W, A.x, A.y, A.z);
      this.circle.scale.setScalar(slamR(m));
      this.circle.children[1].scale.setScalar(Math.min(1, m.slam / RAID.slam.wind));
    }
    if (this.circle) this.circle.visible = m.slam >= 0;
    if (m.feat !== undefined) this.warnOf(m, A, t, W); // (a pet has no trick)
    // (a spirit is laid again as a flame: it burns, gutters and bursts; it never leans nor falls over)
    if (this.flame === undefined && Flames) this.flame = Flames.WispView.of(this);
    if (this.flame) this.flame.update(this, m, S, lies, dt, eye);
  }
}

export class MonsterViews {
  constructor(scene) {
    this.scene = scene;
    /** @type {Map<number | string, BeastView>} a creature's number (the pet: 'pet') → its view */
    this.views = new Map();
    this.shots = []; // the balls that fly, as many as there are shots
    this.post = groundRing(scene, RING.post); // the place the pet was sent to
    this.fx = groundRing(scene, RING.roar); // the flash of the pet's ability
    this.fxAt = null; // the ability shown now, and for how long it has been
    this.fxAge = 0;
    /** The leaders' blows that landed in this frame (boss-act.js): where, how wide, how hard; boss-fx.js makes the dust of them. */
    this.ends = [];
    this.asked = ''; // the look and her level the field bosses' looks were last asked for at
    // A bar of health is hidden until its creature is hurt: the first blow of the game would be the first sight of
    // a bar, and its shader would be built in that frame (counted in a headless Chrome: two shaders at her first
    // blow that lands). So one bar is drawn from the start, far under the world, where nothing of it is seen.
    for (const mat of [bars.back, bars.trail]) {
      const first = new THREE.Sprite(mat);
      first.frustumCulled = false;
      first.position.y = -1e4;
      scene.add(first);
    }
  }

  /** @param {import('../shared/sim.js').Sim} sim  @param eye  the camera's place  @param t  s */
  update(sim, eye, dt, t) {
    const drawn = new Set(), near = m => Math.abs(m.x - eye.x) < DRAW && Math.abs(m.z - eye.z) < DRAW, dark = sim.world.darkBoss;
    const show = (key, m, who, lies) => {
      let v = this.views.get(key);
      // (another kind under the same number, or another look of its kind: the look was changed, or its model has come)
      const was = v && v.kind === m.kind && v.sub === m.sub && v.elite === (m.grade === LEAD) ? v : null;
      const field = m.field || (dark && dark(m) ? 1 : 0);
      if (v && (!was || v.look !== lookOf(lookKey(m.kind, m.sub, field)))) (v.drop(), (v = null));
      if (!v) {
        this.views.set(key, (v = new BeastView(this.scene, m.kind, m.sub, m.k || 1, who, m.grade === LEAD, field)));
        if (who === 'pet') for (const f of [1, 2, 3]) wantLook(lookKey(m.kind, formSub(m.kind, f))); // (its other forms' looks: there when it grows up)
        if (was) Object.assign(v, { at: was.at, walked: was.walked, fallen: was.fallen, ...(was.act ? { act: was.act } : {}) }); // (it goes on from where it stood)
      }
      v.update(m, lies, eye, dt, t, sim.world, this.ends);
      drawn.add(key);
    };
    // (the field bosses there are for her: their looks are asked for before one is met, so that its model and its
    // shader are there when it walks into the picture, shared/field-bosses.js; once a look, and again when she rises)
    const B = sim.bosses && sim.bosses.list, asked = B ? lookNow() + sim.hero.lvl : '';
    if (B && this.asked !== asked) {
      this.asked = asked;
      for (const b of B) if (sees(sim, b.tier)) wantLook(lookKey(b.kind, b.sub, b.sup ? 2 : 1));
      for (const q of sim.world.packs || []) if (q.chief && sees(sim, q.tier)) wantLook(lookKey(q.kind, q.sub, 1));
    }
    // (online another player is a body among them, drawn as herself: client/online.js)
    for (const m of sim.monsters.near) if (!m.gone && !m.player && near(m)) show(m.id, m, m.boss || m.lead ? 'boss' : 'foe', m.dead > 0 || m.down > 0); // (thrown, it lies a moment where it landed)
    const p = sim.pet.it;
    if (p && !p.riding && near(p)) show('pet', p, 'pet', p.down > 0);
    for (const [key, v] of this.views) if (!drawn.has(key)) (v.drop(), this.views.delete(key));

    // what flies
    const S = sim.monsters.shots;
    while (this.shots.length < S.length) {
      const ball = new THREE.Mesh(ballShape, glowOf(SHOT.other, 0.95));
      this.scene.add(ball);
      this.shots.push(ball);
    }
    this.shots.forEach((ball, i) => {
      ball.visible = i < S.length;
      if (!ball.visible) return;
      ball.material = glowOf(SHOT[S[i].kind] || SHOT.other, 0.95);
      ball.position.set(S[i].x, S[i].y, S[i].z);
      ball.scale.setScalar(S[i].kind === 'dragon' ? 0.8 : 0.4);
    });

    if (Flames) Flames.frame(this, dt, eye); // (the spirits' sparks and lights: one thing for them all)

    // the pet's place, and the flash of what it has just done
    this.post.visible = !!(p && p.post);
    if (p && p.post) (this.post.position.set(p.post.x, sim.world.surfaceAt(p.post.x, p.post.z) + 0.08, p.post.z), this.post.scale.setScalar(0.7 + Math.sin(t * 4) * 0.1));
    if (p && p.fx && p.fx !== this.fxAt && p.fx.kind !== 'hit') (this.fxAt = p.fx), (this.fxAge = 0), (this.fx.children[0].material = glowOf(RING[p.fx.kind] || RING.roar, 0.9));
    this.fx.visible = !!(p && this.fxAt && this.fxAge < FX_FOR);
    if (this.fx.visible) {
      this.fxAge += dt;
      this.fx.position.set(p.x, p.y + 0.1, p.z);
      this.fx.scale.setScalar(0.5 + (this.fxAt.r * this.fxAge) / FX_FOR);
    }
  }
}
