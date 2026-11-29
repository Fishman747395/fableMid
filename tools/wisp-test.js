// The two spirits as living fire (client/wisp-life.js, wisp-fx.js):  node tools/wisp-test.js
// No video card: the flame's numbers are read frame by frame while a real game is played (the Sim's own wind-up,
// blow, blink, charge and fall), and a spirit's view is laid by them over a model made here. What it LOOKS like:
// tools/headless/wisp-shots.mjs + wisp-sheet.py.
import assert from 'node:assert/strict';
import './lib/three.js';
import { test, run, alone, stand, beast, X0, Z0 } from './lib/isle.js';
import { NO_INPUT } from '../shared/sim.js';
import { SPECIES, MON } from '../shared/config/bestiary.js';
const THREE = await import('three');
const { WISP, WispLife, isWisp } = await import('../client/wisp-life.js');
const { WispView, dress, frame, FLAME } = await import('../client/wisp-fx.js');

const DT = 1 / 60;
// a game with her and one spirit that hurts nobody, `far` m before her; its trick far off unless asked for
function game(kind, far, trick = false) {
  const sim = alone(), h = stand(sim, X0, Z0), m = beast(sim, kind, X0, Z0 + far);
  m.dmg = 0;
  m.featCd = trick ? 0 : 600;
  sim.step(NO_INPUT);
  return { sim, h, m, S: SPECIES[kind], life: new WispLife(kind, 1) };
}
// the game goes on, the flame with it, until `done(F, m)`; every frame is given to `each`
function burn(G, most, done, each = () => {}) {
  for (let i = 0; i < most * 60; i++) {
    G.sim.step(NO_INPUT);
    G.sim.hero.hp = G.sim.loot.hpMax;
    const F = G.life.step(G.m, G.S, G.m.dead > 0 || G.m.down > 0, DT, G.m.moving ? 1 : 0);
    each(F, G.m);
    if (done(F, G.m)) return F;
  }
  assert.fail('it never came');
}

test('the kinds: the two spirits are flames, each with numbers of its own; nobody else is', () => {
  assert.ok(isWisp('wispBlue') && isWisp('wispRed') && !isWisp('wolf') && !isWisp('yeti'));
  assert.deepEqual(Object.keys(WISP.wispBlue), Object.keys(WISP.wispRed));
  assert.ok(WISP.wispRed.rate > WISP.wispBlue.rate * 1.5 && WISP.wispRed.shed > WISP.wispBlue.shed, 'the red one is not the restless one');
  assert.ok(WISP.wispBlue.flare.kick < 0 && WISP.wispRed.flare.kick > 0, 'the blue one\'s shot does not kick it back, or the red one\'s bite is no lunge');
  for (const kind of Object.keys(WISP)) assert.ok(WISP[kind].die.for < MON.corpse, `${kind} is gone from the game before it has burnt away`);
});

test('at rest it burns: it hovers, its tongues go, it sheds sparks; the picture standing, nothing moves', () => {
  for (const kind of Object.keys(WISP)) {
    const L = new WispLife(kind, 3), m = { swing: -1, feat: -1, dash: null, hit: 0, dead: 0, x: 0, y: 0, z: 0 }, ys = new Set();
    let F = L.step(m, SPECIES[kind], false, DT);
    const p0 = F.phase;
    for (let i = 0; i < 120; i++) (F = L.step(m, SPECIES[kind], false, DT)), ys.add(F.dy.toFixed(3));
    assert.ok(F.seen && F.phase > p0 + WISP[kind].rate * 1.9 && ys.size > 10 && F.sway > 0 && F.lick > 0 && F.shed > 0 && F.burn === 0 && F.tilt === 0 && !F.spit, kind);
    assert.ok(Math.abs(F.sx - 1) < 1e-9 && Math.abs(F.sy - 1) < 1e-9 && F.dz === 0, `${kind} is not its own size at rest`);
    const was = { ...F };
    assert.deepEqual({ ...L.step(m, SPECIES[kind], false, 0) }, was, `${kind} moves while the picture stands`);
  }
});

test('the blue one\'s shot: it draws in and brightens through the Sim\'s wind-up, and flares in the very frame the shot leaves it', () => {
  const G = game('wispBlue', 8), K = WISP.wispBlue;
  let last = null, drawn = 1, shots = 0;
  burn(G, 6, (F, m) => m.swing >= 0);
  const F = burn(G, 2, F => F.spit === 'shot', (F, m) => {
    if (m.swing >= 0) (assert.ok(F.sx <= drawn + 1e-9 && F.pull >= (last ? last.pull : 0) - 1e-9, 'it does not draw in steadily'), (drawn = F.sx), (last = { ...F }));
    shots = G.sim.monsters.shots.length;
  });
  assert.ok(last.sx < 1 - K.wind.in * 0.9 && last.pull > 0.9 && last.glow > K.glow * 1.4, 'wound up, it is not drawn in and bright');
  assert.ok(G.m.swing < 0 && shots === 1, 'the flare is not in the frame the shot leaves it');
  assert.ok(F.sx > 1.25 && F.dz < -0.3 && F.hot === 1 && F.sparks === K.flare.sparks, 'the shot does not flare and kick it back');
  const after = burn(G, 1, () => G.life.flare < 0);
  assert.ok(Math.abs(after.sx - 1) < 0.02 && after.hot === 0 && Math.abs(after.dz) < 1e-9, 'the flare does not go out');
});

test('the red one\'s bite: a short wind-up rears back and stretches, the lunge is in the frame the blow lands', () => {
  const G = game('wispRed', 1.2), K = WISP.wispRed;
  let last = null;
  burn(G, 6, (F, m) => m.swing >= 0);
  const F = burn(G, 2, F => F.spit === 'bite', (F, m) => m.swing >= 0 && (last = { ...F }));
  assert.ok(last.dz < -K.wind.back * 0.8 && last.sy > 1.2 && last.tilt < -0.3, 'wound up, it does not rear back and stretch');
  assert.ok(G.m.swing < 0 && G.m.cd > 0, 'the lunge is not in the frame the blow lands');
  assert.ok(F.dz > 0.5 && F.sz > F.sx * 1.5 && F.tilt > 0.4 && F.hot === 1, 'the bite is no lunge of flame');
});

test('a wind-up taken from it (stunned, or struck out of it) is no blow: no flare', () => {
  const G = game('wispRed', 1.2);
  burn(G, 6, (F, m) => m.swing > SPECIES.wispRed.wind * 0.6);
  G.sim.monsters.afflict(G.m, 'stun', 2);
  for (let i = 0; i < 30; i++) assert.ok(burn(G, 1, () => true).spit !== 'bite' && G.life.flare < 0, 'a stunned spirit flares');
});

test('the blink: it gutters out while the trick is wound up, and flares up where it comes out, in the frame it is there', () => {
  const G = game('wispBlue', 9, true), K = WISP.wispBlue;
  G.m.cd = 9;
  burn(G, 3, (F, m) => m.feat >= 0);
  let last = null, at = null;
  const F = burn(G, 2, F => F.spit === 'in', (F, m) => { if (m.feat >= 0) (last = { ...F }), (at = { x: m.x, z: m.z }); });
  assert.ok(last.sx < 0.3 && last.burn > K.out.burn * 0.8, 'it is not all but out as it goes');
  assert.ok(Math.hypot(G.m.x - at.x, G.m.z - at.z) > 3 && F.from && Math.hypot(F.from.x - at.x, F.from.z - at.z) < 1e-9, 'it does not come out in the frame of its jump, or forgets where it left from');
  assert.ok(F.sx < 0.3 && F.hot === 1, 'it does not flare up from nothing');
  let most = 0;
  const after = burn(G, 1, () => G.life.back < 0, F => (most = Math.max(most, F.sx)));
  assert.ok(most > 1.1 && after.burn === 0, 'it does not flare past its size and settle');
});

test('the charge: wound up it coils back, under way it streams like a comet, then it is a flame again', () => {
  const G = game('wispRed', 11, true), K = WISP.wispRed;
  G.m.cd = 9;
  burn(G, 3, (F, m) => m.feat >= 0);
  let last = null;
  burn(G, 2, (F, m) => !!m.dash, (F, m) => m.feat >= 0 && (last = { ...F }));
  assert.ok(last.dz < -K.coil.back * 0.8 && last.stream < 0.01, 'wound up, it does not coil back');
  let F = null;
  for (let i = 0; i < 8; i++) F = burn(G, 1, () => true);
  assert.ok(G.m.dash && F.stream > 0.9 && F.tilt < -1 && F.sy > 1.5 && F.sx < 0.8 && F.shed > 80, 'under way it is no comet');
  burn(G, 3, (F, m) => !m.dash);
  F = burn(G, 2, F => F.stream < 0.01);
  assert.ok(Math.abs(F.tilt) < 0.4, 'the comet does not end');
});

test('struck, it gutters; killed, it bursts and burns away where it hung: it never tips or falls', () => {
  for (const kind of Object.keys(WISP)) {
    const G = game(kind, 30), K = WISP[kind];
    G.h.safe = 1e9;
    for (let i = 0; i < 20; i++) burn(G, 1, () => true);
    G.m.max = G.m.hp = 1e5;
    G.sim.monsters.damage(G.m, 5, 'pet', false, 'slash');
    let F = burn(G, 1, () => true);
    assert.ok(F.spit === 'hurt' && F.sx < 1 - K.hurt.small * 0.8 && F.glow < K.glow * 0.7 && F.sway > K.sway * 2, `${kind} does not gutter when struck`);
    F = burn(G, 1, () => G.life.hurt < 0);
    assert.ok(Math.abs(F.sx - 1) < 1e-9, `${kind} does not burn up again`);
    G.sim.monsters.damage(G.m, 1e6, 'pet', false, 'slash');
    F = burn(G, 1, () => true);
    assert.ok(G.m.dead > 0 && F.spit === 'burst' && F.sparks === K.die.sparks && F.seen, `${kind} does not burst in the frame it is killed`);
    let burnt = 0;
    F = burn(G, 2, F => !F.seen, F => { assert.ok(F.tilt === 0 && F.dz === 0 && F.burn >= burnt, `${kind} tips over, or burns back`); burnt = F.burn; });
    assert.ok(G.m.dead > 0 && !G.m.gone && G.life.dead <= K.die.for + 2 * DT && F.burn === 1, `${kind} has not burnt away in its time`);
  }
});

test('thrown down but alive it burns low; a pet (no trick, no fall of the Sim\'s monsters) burns too', () => {
  const L = new WispLife('wispBlue'), S = SPECIES.wispBlue, pet = { swing: -1, hit: 0, x: 0, y: 0, z: 0, down: 1 };
  const low = { ...L.step(pet, S, true, DT) };
  assert.ok(low.seen && low.sy < 0.6 && low.glow < WISP.wispBlue.glow * 0.6 && low.burn === 0);
  pet.down = 0;
  assert.ok(Math.abs(L.step(pet, S, false, DT).sy - 1) < 1e-9);
});

// ---- its view (no video card: the things are made and laid, nothing is drawn) ----
// a view as monster-views.js makes one, of a model in one piece (a mesh 1 m tall) or of plain shapes
function view(kind, whole) {
  const scene = new THREE.Scene(), root = new THREE.Group(), lean = new THREE.Group(), model = new THREE.Group();
  lean.rotation.order = 'YXZ';
  if (whole) model.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 1, 0.4), SHARED));
  else for (let i = 0; i < 4; i++) model.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial())).scale.setScalar(0.3 + i * 0.1);
  lean.add(model), root.add(lean), scene.add(root);
  return { scene, root, lean, model, whole, kind, sub: undefined, walked: 0, going: 0, spin: null, at: { x: 5, y: 2, z: 7, yaw: 0.5 } };
}
const SHARED = new THREE.MeshStandardMaterial();
dress(new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), SHARED)));
const eye = new THREE.Vector3(0, 3, -6), calm = { k: 1, swing: -1, feat: -1, dash: null, hit: 0, dead: 0, x: 5, y: 2, z: 7, yaw: 0.5 };

test('only a spirit has a flame; each burns by its own numbers through ONE shader; its paints are given back', () => {
  assert.equal(WispView.of(view('wolf', true)), null);
  const a = view('wispBlue', true), b = view('wispRed', true), A = WispView.of(a), B = WispView.of(b);
  const Ma = a.model.children[0].material, Mb = b.model.children[0].material;
  assert.ok(Ma !== SHARED && Mb !== SHARED && Ma !== Mb && Ma.userData.flame !== Mb.userData.flame, 'two spirits share a paint: they would burn in step');
  assert.ok(Ma.onBeforeCompile === SHARED.onBeforeCompile && Ma.customProgramCacheKey() === SHARED.customProgramCacheKey() && Mb.customProgramCacheKey() === Ma.customProgramCacheKey(), 'a spirit\'s own paint would have a shader of its own built in a fight');
  // (the shader's words are written into three.js's own: every place they go must be there, in r160)
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  Ma.onBeforeCompile(shader);
  assert.ok(shader.uniforms.wispA === Ma.userData.flame.wispA && shader.vertexShader.includes('wispTop') && shader.fragmentShader.includes('discard') && shader.fragmentShader.includes('wispF'), 'the flame is not written into the shader');
  let gone = 0;
  Ma.addEventListener('dispose', () => gone++);
  A.drop(), B.drop();
  assert.equal(gone, 1);
});

test('its view: laid upright about its core whatever the common view did; killed it is not laid on its side and is gone when burnt', () => {
  for (const whole of [true, false]) {
    const v = view('wispRed', whole), V = WispView.of(v), S = SPECIES.wispRed, m = { ...calm };
    frame({ scene: v.scene }, DT, eye);
    // (what the common view does to a fallen creature, which a flame undoes)
    const spoil = () => ((v.lean.rotation.z = Math.PI / 2), (v.root.rotation.x = 1), (v.lean.visible = false));
    spoil(), V.update(v, m, S, false, DT, eye);
    assert.ok(v.lean.visible && v.lean.rotation.z === 0 && v.root.rotation.x === 0 && Math.abs(v.root.position.x - 5) < 1e-9, 'it is not upright at its place');
    assert.ok(Math.abs(v.lean.position.y - (S.float + V.life.now.dy)) < 1e-6 && Math.abs(v.lean.scale.y - 1) < 1e-9, 'at rest it does not hang at its height');
    // (wound up: tipped about its core, the core stays over its place but for the way it draws back)
    m.swing = S.wind * 0.9;
    V.update(v, m, S, false, DT, eye);
    const F = V.life.now, core = new THREE.Vector3(0, FLAME.core, 0).applyMatrix4((v.lean.updateMatrix(), v.lean.matrix));
    assert.ok(F.tilt < -0.2 && Math.abs(core.y - (S.float + F.dy + FLAME.core)) < 1e-6 && Math.abs(core.z - F.dz) < 1e-6, 'it is not tipped about its core');
    if (whole) assert.ok(v.model.children[0].material.userData.flame.wispB.value.y === F.glow && v.model.children[0].material.userData.flame.wispA.value.x === F.phase, 'its shader is not given its numbers');
    m.swing = -1, m.dead = 2.5;
    for (let i = 0; i < 70; i++) spoil(), V.update(v, m, S, true, DT, eye), assert.ok(v.lean.rotation.z === 0 && v.lean.rotation.x === 0, 'killed, it is laid on its side');
    assert.ok(!v.lean.visible, 'burnt away, it is still drawn');
    if (!whole) assert.ok(v.model.children[0].scale.x === 0, 'its plain shapes are left when it has burnt away');
  }
});

test('the sparks: one thing for all the spirits, drawn only while there is a spark or a light; none of the luck is Math.random\'s', () => {
  const v = view('wispRed', true), w = view('wispBlue', true), views = { scene: v.scene, glow: new THREE.Group() };
  w.scene = v.scene;
  const V = WispView.of(v), U = WispView.of(w), E = () => views.glow.children[0];
  frame(views, DT, eye);
  assert.ok(views.glow.children.length === 1 && E().isInstancedMesh && E().visible && E().count === 1 && E().instanceColor, 'its shader does not go to the video card as it is made');
  for (let i = 0; i < 5; i++) frame(views, DT, eye);
  assert.ok(!E().visible, 'with no spirit it is still drawn');
  // (the things are made: from here on three.js itself asks for no number, and the picture must not)
  const random = Math.random, m = { ...calm }, counts = [];
  Math.random = () => assert.fail('the picture took Math.random');
  try {
    for (let i = 0; i < 40; i++) {
      if (i === 20) m.dead = 2.5;
      V.update(v, m, SPECIES.wispRed, i >= 20, DT, eye), U.update(w, { ...calm, x: 9 }, SPECIES.wispBlue, false, DT, eye), frame(views, DT, eye);
      counts.push(E().count);
    }
  } finally {
    Math.random = random;
  }
  assert.ok(views.glow.children.length === 1 && counts[5] >= 2 && counts[21] >= counts[19] + WISP.wispRed.die.sparks - 2 && Math.max(...counts) <= FLAME.n, `two spirits' lights and a burst are not in the one thing: ${counts[5]}, ${counts[19]} → ${counts[21]}`);
});

run();
