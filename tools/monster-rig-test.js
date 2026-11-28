// A creature on bones, played by the Sim's state (client/monster-rig.js):  node tools/monster-rig-test.js
// No video card and no file: a skeleton of two bones and clips made here, with marks as a model's would be. The blow's
// clip is laid over the Sim's wind-up (the arm arrives when the blow lands, whatever the kind's numbers), let go from
// its mark, and the body is given back; a leap leaves the floor and comes down at its marks; a walk goes by the way
// gone; far from the camera nothing is moved. The yeti's own file and marks: tools/looks-test.js; its view among the
// others, and a kind with no clips drawn as before: tools/page-test.js.
import assert from 'node:assert/strict';
import './lib/three.js';
const THREE = await import('three');
const { MonsterRig, RIG, rigOf } = await import('../client/monster-rig.js');
const { SPECIES, RAID, FEATS } = await import('../shared/config/bestiary.js');
const { MOVES } = await import('../shared/config/daily.js');

const S = SPECIES.yeti, DT = 1 / 60;
// a body: a root and an arm; every clip turns the arm about x by its own second (so the arm's angle says which clip
// is shown and where in it)
function body(marks) {
  const root = new THREE.Group(), arm = new THREE.Bone();
  arm.name = 'arm';
  root.add(arm);
  const clips = Object.entries(marks).map(([name, m]) => new THREE.AnimationClip(name, m.len, [new THREE.NumberKeyframeTrack('arm.position[x]', [0, m.len], [0, m.len])]));
  const scene = new THREE.Group();
  scene.userData.marks = JSON.stringify(marks);
  const rig = rigOf({ scene, animations: clips });
  return { root, arm, rig: new MonsterRig(root, rig), marks: rig.marks };
}
const MARKS = { idle: { len: 4, loop: 1 }, walk: { len: 1, stride: 2, loop: 1 }, attack: { len: 1.5, hit: 0.6 }, slam: { len: 2.2, hit: 1.3 }, crash: { len: 2.3, off: 0.8, land: 1.35 }, hit: { len: 0.4 }, death: { len: 1.6 } };
const mon = more => ({ k: 1, swing: -1, slam: -1, feat: -1, dash: null, act: '', chain: 0, after: -1, dead: 0, open: 0, hit: 0, ...more });
const tests = [], test = (name, fn) => tests.push({ name, fn });
const near = (a, b, by = 1e-6) => Math.abs(a - b) <= by;

test('a model with no clips has no rig; marks a file does not say are the clip\'s own length', () => {
  assert.equal(rigOf({ scene: new THREE.Group(), animations: [] }), null);
  const r = rigOf({ scene: new THREE.Group(), animations: [new THREE.AnimationClip('idle', 3, [new THREE.NumberKeyframeTrack('arm.position[x]', [0, 3], [0, 3])])] });
  assert.ok(r.clips.idle && r.marks.idle.len === 3);
});

test('the blow: laid over the wind-up, its mark at the frame the blow lands, then let go and given back', () => {
  const B = body(MARKS), R = B.rig, m = mon();
  for (let i = 0; i < 30; i++) R.step(m, S, DT, 0, 0, 0, false);
  assert.ok(!R.busy && near(R.acts.idle.weight, 1, 1e-3), 'standing, it is not in its idle');
  // the wind-up, at half the speed and at twice the speed of the clip's own: the clip's second follows the Sim's
  for (const wind of [S.wind, S.wind * 2, S.wind / 2]) {
    const K = { ...S, wind };
    let last = -1;
    for (m.swing = 0; m.swing < wind; m.swing += DT) {
      R.step(m, K, DT, 0, 0, 0, false);
      assert.ok(R.now === 'attack' && near(R.at, MARKS.attack.hit * (m.swing / wind)) && R.at >= last, `wound up ${m.swing.toFixed(2)} of ${wind}: the clip is at ${R.at.toFixed(3)}`);
      last = R.at;
    }
    assert.ok(R.acts.attack.weight > 0.99 && near(B.arm.position.x, R.at, 0.02), 'the arm is not the blow\'s clip\'s');
    m.swing = -1; // (the blow lands)
    R.step(m, K, DT, 0, 0, 0, false);
    assert.ok(R.now === 'attack' && R.at >= MARKS.attack.hit && R.at < MARKS.attack.hit + 2 * DT, `as the blow lands the clip is at ${R.at.toFixed(3)}, its mark is ${MARKS.attack.hit}`);
    let n = 0;
    while (R.busy && n++ < 200) R.step(m, K, DT, 0, 0, 0, false);
    assert.ok(n * DT > 0.5 && n * DT < MARKS.attack.len, `it held and came back for ${(n * DT).toFixed(2)} s`);
    for (let i = 0; i < 60; i++) R.step(m, K, DT, 0, 0, 0, false);
    assert.ok(near(R.acts.idle.weight, 1, 1e-3) && R.acts.attack.weight < 1e-3, 'the body is not given back to its idle');
  }
});

test('a leader\'s blow on a circle and its kind\'s slam use the slam, each over its own wind-up', () => {
  const B = body(MARKS), R = B.rig;
  R.step(mon({ slam: RAID.slam.wind / 2 }), S, DT, 0, 0, 0, true);
  assert.ok(R.now === 'slam' && near(R.at, MARKS.slam.hit / 2));
  R.step(mon({ feat: FEATS.slam.wind / 4 }), S, DT, 0, 0, 0, true);
  assert.ok(R.now === 'slam' && near(R.at, MARKS.slam.hit / 4) && S.feat === 'slam');
});

test('a boss\'s crash: gathered to `off` over its wind-up, off to land over its flight, then up again; broken, it is lost', () => {
  const B = body(MARKS), R = B.rig, F = MOVES.crash, m = mon({ act: 'crash', feat: 0 });
  for (; m.feat < F.winds[0]; m.feat += DT) R.step(m, S, DT, 0, 0, 0, true);
  assert.ok(R.now === 'crash' && R.at > MARKS.crash.off * 0.95 && R.at <= MARKS.crash.off);
  Object.assign(m, { feat: -1, dash: {} });
  let n = 0;
  for (let t = 0; t < F.time[0]; t += DT, n++) R.step(m, S, DT, 0, 0, 0, true), assert.ok(R.at >= MARKS.crash.off && R.at <= MARKS.crash.land + 1e-9);
  assert.ok(near(R.at, MARKS.crash.land, 0.03), `as it comes down the clip is at ${R.at.toFixed(3)}`);
  Object.assign(m, { dash: null, after: 0 });
  R.step(m, S, DT, 0, 0, 0, true);
  assert.ok(R.now === 'crash' && R.at >= MARKS.crash.land && R.at < MARKS.crash.land + 2 * DT);
  // its guard broken in a wind-up: the clip is dropped (the view hangs it forward)
  R.step(mon({ act: 'crash', feat: 0.3 }), S, DT, 0, 0, 0, true);
  R.step(mon({ open: 2 }), S, DT, 0, 0, 0, true);
  assert.ok(!R.busy);
});

test('it walks by the way gone, at its size, never faster than its pace; with a run it runs; it flinches only standing, a leader never; it dies once', () => {
  const B = body(MARKS), R = B.rig, W = MARKS.walk, v = W.stride / W.len; // (its walk's own speed)
  let gone = 0;
  const go = (speed, n, k = 1) => { for (let i = 0; i < n; i++) R.step(mon({ k }), S, DT, (gone += speed * DT), 1, 0, false); };
  go(v, 1);
  const from = R.pace;
  go(v, 30);
  assert.ok(near(R.acts.walk.weight, 1, 0.02) && near(((R.pace - from) % 1 + 1) % 1, (v * 30 * DT / W.stride) % 1, 1e-6) && near(R.acts.walk.time, R.pace * W.len, 1e-6), `half a second at its walk's own speed: ${R.pace - from} of a round`);
  const at = R.pace;
  go(v * 2, 30, 2);
  assert.ok(near(((R.pace - at) % 1 + 1) % 1, (v * 30 * DT / W.stride) % 1, 1e-6), 'twice the size is not twice the stride');
  const cap = R.pace;
  go(v * 10, 6);
  assert.ok(near(((R.pace - cap) % 1 + 1) % 1, (RIG.pace * 6 * DT) / W.len, 1e-6), 'ten times its walk\'s speed: its legs are not held to the pace');
  // (a model with a run: it takes over when it goes faster than its walk, its own stride then)
  const Q = body({ ...MARKS, run: { len: 0.6, stride: 3 } }).rig;
  let far = 0;
  for (let i = 0; i < 90; i++) Q.step(mon(), S, DT, (far += v * 3 * DT), 1, 0, false);
  assert.ok(Q.acts.run.weight > 0.95 && Q.acts.walk.weight < 0.05, `going three times its walk's speed it does not run (${Q.acts.run.weight.toFixed(2)})`);
  for (let i = 0; i < 90; i++) Q.step(mon(), S, DT, (far += v * DT), 1, 0, false);
  assert.ok(Q.acts.walk.weight > 0.95, 'slowed, it does not walk again');
  R.step(mon({ hit: 1 }), S, DT, gone, 1, 0, false);
  assert.ok(!R.busy, 'it flinched walking: its feet would slide');
  R.step(mon(), S, DT, gone, 0, 0, false);
  R.step(mon({ hit: 1 }), S, DT, gone, 0, 0, true);
  assert.ok(!R.busy, 'a leader flinched');
  R.step(mon(), S, DT, gone, 0, 0, false);
  R.step(mon({ hit: 1 }), S, DT, gone, 0, 0, false);
  assert.equal(R.now, 'hit');
  for (let i = 0; i < 200; i++) R.step(mon({ dead: 1 }), S, DT, gone, 0, 0, false);
  assert.ok(R.dies && near(R.at, MARKS.death.len) && R.acts.death.weight > 0.99, 'its death is not played once and held');
  // another maker's names, its marks beside the file: `die` is its death
  const g = { scene: new THREE.Group(), animations: ['idle', 'die', 'attack'].map(n => new THREE.AnimationClip(n, 1, [new THREE.NumberKeyframeTrack('arm.position[x]', [0, 1], [0, 1])])) };
  const other = rigOf(g, { attack: { hit: 0.3, len: 1 } });
  assert.ok(other.clips.death && !other.clips.die && other.marks.attack.hit === 0.3 && other.marks.death.len === 1);
});

test('far from the camera nothing is moved; a model with no blow\'s clip stands through its blow', () => {
  const B = body(MARKS), R = B.rig;
  R.step(mon(), S, DT, 0, 0, 0, false);
  assert.equal(R.step(mon({ k: 2 }), S, DT, 0, 0, RIG.near + 1, false), true, 'a creature twice the size is not seen twice as far');
  const still = B.arm.position.x;
  assert.equal(R.step(mon({ swing: 0.3 }), S, DT, 0, 0, RIG.near + 1, false), false);
  assert.ok(B.arm.position.x === still && !R.awake && R.now !== 'attack');
  const P = body({ idle: { len: 4, loop: 1 } }).rig;
  P.step(mon({ swing: 0.3 }), S, DT, 0, 1, 0, false);
  P.step(mon({ slam: 0.3 }), S, DT, 0, 1, 0, false);
  P.step(mon({ act: 'crash', dash: {} }), S, DT, 0, 1, 0, false);
  P.step(mon({ dead: 1 }), S, DT, 0, 1, 0, false);
  assert.ok(!P.busy && !P.dies);
  assert.ok(RIG.near > 30 && RIG.squash < 1);
});

let failed = 0;
for (const { name, fn } of tests) {
  try {
    fn();
    console.log('  ok  ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + (e && e.message));
  }
}
console.log(failed ? `${failed} of ${tests.length} failed` : `all ${tests.length} passed`);
process.exit(failed ? 1 : 0);
