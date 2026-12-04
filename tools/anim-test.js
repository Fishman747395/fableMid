// How they move, measured on their real models with the page's own code and no video card:  node tools/anim-test.js
// The heroine (every class's file): her planted foot stays where it stands as she goes at every speed the Sim gives
// her (hero-gait.js); a clip gives way to the next without a jump (hero-anim.js); she cuts as she runs, her legs
// going on (hero-split.js), her blow's clip at its mark on the step the Sim's blow lands; struck, she rocks back and
// comes upright again (hero-flinch.js). The wolf and the skeleton (the first zone's creatures on bones,
// monster-rig.js): the blow's clip laid over the Sim's wind-up, their feet at the speeds they go, a flinch, a fall.
// The numbers it prints are the proof of the look that a unit test can give; the pictures: tools/headless/anim-shots.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './lib/page.js';
import { test, run } from './lib/run.js';
import { readGlb, rigOf as bonesOf } from './lib/glb-pose.js';
import { HERO, SLASH, TICK } from '../shared/config/core.js';
import { ARCHER } from '../shared/config/classes.js';
import { SPECIES, MON, FIGHT } from '../shared/config/bestiary.js';
import { newHero } from '../shared/hero.js';
const THREE = await import('three');
const { HeroView, HERO_MODELS } = await import('../client/views.js');
const { GAIT } = await import('../client/hero-gait.js');
const { FLINCH } = await import('../client/hero-flinch.js');
const { SPLIT } = await import('../client/hero-split.js');
const { MonsterRig, RIG, rigOf } = await import('../client/monster-rig.js');

// what is held to (the bars of this test; the game's numbers are the configs' above)
const BAR = {
  slide: 1.5, // cm a step of the Sim: her planted foot drifts no more than this over the ground, on average, at any of her speeds
  clock: 4, // cm a step: what her feet did at a walk when her clips were played by the clock (the measure must see it: else it measures nothing)
  beast: 1, // cm a step: a creature's planted feet: strolling, at its kind's own speed, and after her (as fast as she runs: MON.chase)
  sync: 1000 * TICK, // ms: a blow's clip is at its mark within a step of the Sim of the blow
  jump: 0.2, // m: no joint of hers goes further than this in one frame as her clips change (a running hand goes 0.15)
  arm: 0.6, // cutting as she runs, her hand goes at least this share of the way it goes in a cut struck standing
  lift: 0.03, // of its height: a creature's foot no higher than this over the lowest it gets stands on the ground
};
const DT = TICK, HERE = new URL('..', import.meta.url).pathname;
const FILES = { ...HERO_MODELS, 'archer (detailed)': 'assets/models/hero/fine/archer.glb' };
// the share of a blow's clip its blow is at: her model's own word for the chain's cuts (views.js cutsOf), else the Sim's share of the swing
const marks = R => Object.fromEntries(Object.entries(R.cuts).map(([k, c]) => [k, c.hit]));
const feetOf = root => GAIT.feet.map(side => root.getObjectByName(side[0]));

/** A heroine in her model, with no video card: the file's skeleton and clips, dressed by the page's own view. */
function heroine(cls, file = HERO_MODELS[cls]) {
  const B = bonesOf(readGlb(HERE + file)), g = { scene: B.root, animations: Object.values(B.clips) };
  g.scene.userData.cuts = readGlb(HERE + file).json.scenes[0].extras?.cuts;
  const V = new HeroView(new THREE.Scene(), { [cls]: g }), h = { ...newHero({ x: 0, y: 0, z: 0, yaw: 0 }), cls };
  V.warm = 0;
  return { V, h, R: V.rig, bone: B.bone };
}

/**
 * She goes `secs` s along +z at `v` m/s (her view stepped as the page's frame does): how far the foot she stands on
 * drifts over the ground, cm a step on average, and the most.
 * @param H  heroine() @param {number} v  m/s @param {(h: any, n: number) => void} [each]  what else happens at each step
 */
function slideOf(H, v, secs = 8, each = () => {}) {
  const { V, h } = H, feet = feetOf(V.root), at = new THREE.Vector3(), N = Math.round(secs / DT);
  Object.assign(h, { moving: true, run: v > HERO.walk, vx: 0, vz: v, z: 0 });
  const where = () => feet.map(f => f.getWorldPosition(at).clone());
  let floor = Infinity, was = null, sum = 0, n = 0, most = 0;
  for (let i = 0; i < N; i++) {
    each(h, i);
    h.z += v * DT;
    V.update(h, { x: 0, y: 0, z: h.z, yaw: 0 }, DT);
    V.root.updateMatrixWorld(true);
    const P = where(), k = P[0].y < P[1].y ? 0 : 1;
    if (i < N / 4) { // (first, the lowest a foot gets in this gait: the ground)
      floor = Math.min(floor, P[k].y);
      continue;
    }
    const now = { k, z: P[k].z, on: P[k].y < floor + GAIT.lift };
    if (was && was.k === k && was.on && now.on) (sum += Math.abs(now.z - was.z)), n++, (most = Math.max(most, Math.abs(now.z - was.z)));
    was = now;
  }
  return { mean: (sum / Math.max(1, n)) * 100, most: most * 100, n };
}

// the speeds the Sim gives her: cutting as she walks and as she runs, shooting so, walking, running
const SPEEDS = [SLASH.move * HERO.walk, SLASH.move * HERO.run, ARCHER.shot.move * HERO.walk, HERO.walk, ARCHER.shot.move * HERO.run, HERO.run];

test('the measure sees feet that skate: her clips played by the clock, as they were', () => {
  // (her walk's clip turned at her speed over HERO.walk, as the view did: its feet go 1.4 m/s over a ground that goes 5.5)
  const H = heroine('blade'), { V, h, R } = H;
  V.go = () => {
    R.anim.show({ walk: 1 }, 0);
    R.clips.walk.time = (R.clips.walk.time + DT * (Math.hypot(h.vx, h.vz) / HERO.walk)) % R.clips.walk.getClip().duration;
    return null;
  };
  const was = slideOf(H, HERO.walk);
  assert.ok(was.mean > BAR.clock && was.n > 100, `played by the clock her planted foot drifts ${was.mean.toFixed(2)} cm a step (${was.n} steps planted): the measure does not see it`);
  console.log(`      by the clock, walking at ${HERO.walk} m/s: ${was.mean.toFixed(2)} cm a step`);
});

for (const [cls, file] of Object.entries(FILES)) {
  if (!fs.existsSync(HERE + file)) continue;
  test(`${cls}: her planted foot stays on the ground at every speed she goes`, () => {
    const out = [];
    for (const v of SPEEDS) {
      const s = slideOf(heroine(cls.split(' ')[0], file), v);
      out.push(`${v.toFixed(2)} m/s: ${s.mean.toFixed(2)}`);
      assert.ok(s.n > 30, `${cls} at ${v} m/s: her foot was planted for ${s.n} steps only: nothing is measured`);
      assert.ok(s.mean <= BAR.slide, `${cls} at ${v.toFixed(2)} m/s: her planted foot drifts ${s.mean.toFixed(2)} cm a step (${BAR.slide} at most; the worst step ${s.most.toFixed(1)})`);
    }
    console.log(`      ${cls}, cm a step: ${out.join(', ')}`);
  });
}

test('her gait is her clips\' own: a walk slower than a run, the run begun between them; dressed, she is left at rest', () => {
  const B = bonesOf(readGlb(HERE + HERO_MODELS.blade)), rest = B.bone(SPLIT.hips).quaternion.clone(), hand = B.bone('RightHand').quaternion.clone();
  const V = new HeroView(new THREE.Scene(), { blade: { scene: B.root, animations: Object.values(B.clips) } }), G = V.rig.gait;
  assert.ok(B.bone(SPLIT.hips).quaternion.angleTo(rest) < 1e-6 && B.bone('RightHand').quaternion.angleTo(hand) < 1e-6, 'measuring her clips left her in a step');
  const own = M => M.stride / (M.dur / M.cycles);
  assert.ok(own(G.walk) > 0.8 && own(G.walk) < GAIT.run && GAIT.run < own(G.run) && own(G.run) < 14, `her walk's own speed is ${own(G.walk).toFixed(2)} m/s, her run's ${own(G.run).toFixed(2)}, and she runs from ${GAIT.run}`);
  // (at her fastest her legs are within what a clip may be turned at: no speed of hers slides for the cap)
  assert.ok(HERO.run / own(G.run) < GAIT.pace, `at ${HERO.run} m/s her run goes ${(HERO.run / own(G.run)).toFixed(2)} times its own pace (${GAIT.pace} at most)`);
  console.log(`      her walk's own speed ${own(G.walk).toFixed(2)} m/s (a round ${G.walk.stride.toFixed(2)} m), her run's ${own(G.run).toFixed(2)} m/s (${G.run.stride.toFixed(2)} m)`);
});

test('the same way gone gives the same legs, whatever the frame\'s length', () => {
  const at = fps => {
    const G = heroine('blade').R.gait;
    for (let t = 0; t < 3; t += 1 / fps) G.step(HERO.run, 1 / fps);
    return G.phase;
  };
  const a = at(30), b = at(60), c = at(144);
  assert.ok(Math.abs(a - c) < 0.08 && Math.abs(b - c) < 0.04, `after 3 s of running her legs are ${a.toFixed(3)}, ${b.toFixed(3)}, ${c.toFixed(3)} rounds on at 30, 60, 144 frames a second`);
});

test('a clip gives way to the next without a jump: she taps a key, stands, goes, stands', () => {
  const { V, h, bone } = heroine('archer'), joints = ['RightHand', 'LeftHand', 'Head', 'LeftToeBase', 'RightToeBase'].map(bone), at = new THREE.Vector3();
  let was = null, most = 0, low = 1, high = 1;
  for (let i = 0; i < 600; i++) {
    const goes = i % 9 < 4 || (i > 300 && i < 420); // (taps shorter than a clip's fade, then a run)
    Object.assign(h, { moving: goes, run: goes && i > 300, vx: 0, vz: goes ? (i > 300 ? HERO.run : HERO.walk) : 0 });
    V.update(h, { x: 0, y: 0, z: 0, yaw: 0 }, DT);
    V.root.updateMatrixWorld(true);
    const P = joints.map(j => j.getWorldPosition(at).clone());
    if (was && i <= 300) P.forEach((p, k) => (most = Math.max(most, p.distanceTo(was[k])))); // (at a run her foot goes a quarter of a metre a frame by itself)
    was = P;
    // (her whole body's clips sum to one: her pose at rest never shows through; the arms' own clip is over them)
    const A = V.rig.anim.acts, sum = Object.keys(A).filter(n => !n.includes('.')).reduce((s, n) => s + A[n].weight, 0);
    (low = Math.min(low, sum)), (high = Math.max(high, sum));
  }
  assert.ok(low > 1 - 1e-6 && high < 1 + 1e-6, `the shares of her whole body's clips sum to ${low.toFixed(4)}..${high.toFixed(4)}`);
  assert.ok(most < BAR.jump, `a joint of hers went ${most.toFixed(2)} m in one frame`);
});

test('she cuts as she runs: her legs go on, her arm does the blow, the blow\'s clip at its mark as the Sim\'s lands', () => {
  for (const cls of ['blade', 'archer']) {
    const blow = cls === 'archer' ? ARCHER.shot : { cast: SLASH.casts[0], at: SLASH.at, move: SLASH.move }, v = blow.move * HERO.run;
    const way = moving => {
      const { V, h, bone, R } = heroine(cls), hand = bone('RightHand'), chest = bone('Spine02'), a = new THREE.Vector3(), b = new THREE.Vector3();
      Object.assign(h, { moving, run: moving, vz: moving ? HERO.run : 0, cast: blow.cast });
      for (let i = 0; i < 60; i++) V.update(h, { x: 0, y: 0, z: 0, yaw: 0 }, DT); // (she runs, or stands, before it)
      let far = 0, was = null, marked = NaN, shown = '', before = { t: 0, share: 0 };
      h.vz = moving ? v : 0;
      for (h.swing = 0; h.swing < h.cast; h.swing += DT) {
        V.update(h, { x: 0, y: 0, z: 0, yaw: 0 }, DT);
        V.root.updateMatrixWorld(true);
        const p = hand.getWorldPosition(a).sub(chest.getWorldPosition(b)).clone(); // (her hand from her chest: the arm's own way)
        if (was) far += p.distanceTo(was);
        was = p;
        shown = R.anim.key;
        // (when the clip is at its mark, against when the Sim's blow lands: the first step at or past blow.at of
        // the swing, hero.js stepSwing, and the picture drawn after that step)
        const act = R.clips[R.now + (moving ? '.up' : '')], share = act.time / act.getClip().duration, mark = marks(R)[R.now] ?? blow.at;
        if (Number.isNaN(marked) && share >= mark) marked = h.swing - ((share - mark) / Math.max(1e-9, share - before.share)) * (h.swing - before.t);
        before = { t: h.swing, share };
      }
      const lands = Math.ceil((blow.at * blow.cast) / DT - 1e-9) * DT;
      return { far, off: (marked - lands) * 1000, shown, now: R.now };
    };
    const still = way(false), going = way(true);
    assert.ok(going.shown.includes('.up') && going.shown.includes('run.low') && !still.shown.includes('.'), `${cls}: cutting on the move she is shown «${going.shown}», standing «${still.shown}»`);
    assert.ok(going.far > BAR.arm * still.far, `${cls}: cutting as she runs her hand goes ${going.far.toFixed(2)} m, standing ${still.far.toFixed(2)}`);
    // (the mark: the share of the clip its blow is at, which is the Sim's own share of the swing: views.js sets it so)
    const off = [still.off, going.off];
    assert.ok(off.every(ms => Math.abs(ms) <= BAR.sync), `${cls}: her clip is at its mark ${off.map(ms => ms.toFixed(1))} ms from the step the Sim's blow lands`);
    const H = heroine(cls), s = slideOf(H, v, 6, (h, i) => (h.cast = blow.cast, h.swing = ((i * DT) % (blow.cast * 1.5)) < blow.cast ? (i * DT) % (blow.cast * 1.5) : -1));
    assert.ok(s.mean <= BAR.slide, `${cls}: cutting as she goes at ${v} m/s her planted foot drifts ${s.mean.toFixed(2)} cm a step`);
    console.log(`      ${cls}: «${going.shown}»; her hand's way ${going.far.toFixed(2)} m (standing ${still.far.toFixed(2)}); the clip at its mark ${off.map(ms => ms.toFixed(1)).join(', ')} ms from the Sim's blow; her foot ${s.mean.toFixed(2)} cm a step`);
  }
});

test('struck, she rocks back and comes upright again; the game paused, nothing piles up', () => {
  const { V, h, bone } = heroine('archer'), head = bone('Head'), at = new THREE.Vector3(), frame = dt => (V.update(h, { x: 0, y: 0, z: 0, yaw: 0 }, dt), V.root.updateMatrixWorld(true), head.getWorldPosition(at).clone());
  for (let i = 0; i < 30; i++) frame(DT);
  const calm = frame(DT);
  h.hurt = FIGHT.flash;
  let back = 0, sank = 0, p = calm;
  for (let t = 0; t < FLINCH.time + 0.1; t += DT) {
    h.hurt = Math.max(0, h.hurt - DT);
    p = frame(DT);
    (back = Math.max(back, calm.z - p.z)), (sank = Math.max(sank, calm.y - p.y));
    if (Math.abs(t - FLINCH.rise) < DT / 2) {
      const held = frame(0), again = frame(0); // (the page paused at its deepest)
      assert.ok(held.distanceTo(again) < 1e-9 && held.distanceTo(p) < 1e-9, 'paused, her flinch piles up frame after frame');
    }
  }
  assert.ok(back > 0.08 && sank > FLINCH.sink * 0.8, `struck, her head went ${back.toFixed(3)} m back and ${sank.toFixed(3)} m down`);
  assert.ok(p.distanceTo(calm) < 0.03, `${(FLINCH.time + 0.1).toFixed(2)} s after the blow her head is ${p.distanceTo(calm).toFixed(3)} m from where it was`);
  console.log(`      her head goes ${(back * 100).toFixed(0)} cm back and ${(sank * 100).toFixed(0)} cm down in ${FLINCH.rise * 1000} ms, upright again in ${FLINCH.time * 1000} ms`);
});

// ---------------------------------------------------------------------------------------------------------------
// the first zone's creatures on bones
const FEET = { wolf: ['frontToesL', 'frontToesR', 'hindToesL', 'hindToesR'], skeleton: ['LeftToeBase', 'RightToeBase'] };
const mon = more => ({ k: 1, swing: -1, slam: -1, feat: -1, dash: null, act: '', chain: 0, after: -1, dead: 0, open: 0, hit: 0, ...more });
function beast(kind, look) {
  const g = readGlb(`${HERE}assets/models/mon/${look}/${kind}.glb`), B = bonesOf(g);
  B.root.userData.marks = g.json.scenes[0].extras.marks;
  const rig = rigOf({ scene: B.root, animations: Object.values(B.clips) });
  return { R: new MonsterRig(B.root, rig), marks: rig.marks, root: B.root, bone: B.bone, S: SPECIES[kind] };
}

for (const kind of Object.keys(FEET)) for (const look of ['fine', 'low']) {
  test(`${look}/${kind}: its blow's clip is laid over the Sim's wind-up; its feet go by the ground; struck it flinches; killed it falls`, () => {
    // its blow: the clip at its mark on the step the Sim's blow lands
    const { R, marks, S, root, bone } = beast(kind, look), m = mon();
    for (let i = 0; i < 30; i++) R.step(m, S, DT, 0, 0, 0, false);
    for (m.swing = 0; m.swing < S.wind; m.swing += DT) R.step(m, S, DT, 0, 0, 0, false);
    m.swing = -1;
    R.step(m, S, DT, 0, 0, 0, false);
    const ms = (R.at - marks.attack.hit) * 1000;
    assert.ok(R.now === 'attack' && ms >= 0 && ms <= BAR.sync + 1e-6, `as the Sim's blow lands its clip is ${ms.toFixed(1)} ms past its mark (${marks.attack.hit} s; the wind-up is ${S.wind} s)`);
    assert.ok(Math.abs(marks.attack.hit - S.wind) < 1e-6, `its blow's mark is ${marks.attack.hit} s, its kind winds up for ${S.wind} s`);
    // its feet: strolling, at its kind's own speed, and chasing her
    const feet = FEET[kind].map(bone), at = new THREE.Vector3(), slide = v => {
      const G = beast(kind, look), f = FEET[kind].map(G.bone), where = () => f.map(o => o.getWorldPosition(at).clone());
      let walked = 0, was = null, sum = 0, n = 0;
      const floor = f.map(() => Infinity); // (each foot's own lowest: a model's feet are not all cut at one height)
      for (let i = 0; i < 900; i++) {
        walked += v * DT;
        G.R.step(mon(), S, DT, walked, 1, 0, false);
        G.root.updateMatrixWorld(true);
        const P = where();
        if (i < 300) P.forEach((p, k) => (floor[k] = Math.min(floor[k], p.y)));
        else if (was) P.forEach((p, k) => p.y < floor[k] + BAR.lift * S.h && was[k].y < floor[k] + BAR.lift * S.h && ((sum += Math.abs(p.z - was[k].z + v * DT)), n++));
        was = P;
      }
      return { cm: (sum / Math.max(1, n)) * 100, n };
    };
    const stroll = slide(S.speed * MON.wander.speed), own = slide(S.speed), chase = slide(Math.max(S.speed, HERO.run * MON.chase));
    assert.ok(Math.min(stroll.n, own.n) > 30, `its feet were on the ground for ${stroll.n} and ${own.n} steps only: nothing is measured`);
    assert.ok(Math.max(stroll.cm, own.cm, chase.cm) <= BAR.beast, `its planted feet drift ${stroll.cm.toFixed(2)} cm a step strolling, ${own.cm.toFixed(2)} at ${S.speed} m/s, ${chase.cm.toFixed(2)} after her (${BAR.beast} at most)`);
    // struck as it stands: its flinch's clip takes its body and gives it back
    const rest = feet.map(o => o.getWorldPosition(at).clone()), head = bone(kind === 'wolf' ? 'head' : 'Head'), calm = (root.updateMatrixWorld(true), head.getWorldPosition(at).clone());
    for (let i = 0; i < 90; i++) R.step(m, S, DT, 0, 0, 0, false);
    root.updateMatrixWorld(true);
    const stood = head.getWorldPosition(at).clone();
    m.hit = 0.15;
    let moved = 0, n = 0;
    for (; n < 200 && (n < 3 || R.busy); n++) {
      R.step(m, S, DT, 0, 0, 0, false);
      m.hit = Math.max(0, m.hit - DT);
      root.updateMatrixWorld(true);
      moved = Math.max(moved, head.getWorldPosition(at).distanceTo(stood));
    }
    assert.ok(moved > 0.04 * S.h && n * DT < marks.hit.len + 0.1, `struck, its head went ${moved.toFixed(3)} m and it was ${(n * DT).toFixed(2)} s about it (its flinch is ${marks.hit.len} s)`);
    // killed: its fall is played to its end and held there, its body down
    m.dead = 0.01;
    for (let t = 0; t < marks.death.len + 0.5; t += DT) R.step(m, S, DT, 0, 0, 0, false);
    root.updateMatrixWorld(true);
    const fell = stood.y - head.getWorldPosition(at).y;
    assert.ok(R.dies && Math.abs(R.at - marks.death.len) < 1e-6 && fell > 0.3 * S.h, `killed, its fall is at ${R.at.toFixed(2)} of ${marks.death.len} s and its head came ${fell.toFixed(2)} m down (its height: ${S.h})`);
    void rest, void calm;
    console.log(`      its blow ${ms.toFixed(1)} ms past its mark; its feet ${stroll.cm.toFixed(2)} cm a step strolling, ${own.cm.toFixed(2)} at ${S.speed} m/s, ${chase.cm.toFixed(2)} after her at ${Math.max(S.speed, HERO.run * MON.chase)} m/s (${RIG.pace}× its clip at most); a flinch of ${(moved * 100).toFixed(0)} cm; it falls ${fell.toFixed(2)} m`);
  });
}

run();
