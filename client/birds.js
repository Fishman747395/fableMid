// The life of the air: birds over the open land, a few small flocks wheeling over the meadows by day, gulls over the
// shore, none at night; and by night fireflies over the grass round her. The page's own life: they decide nothing and
// nothing meets them (the Sim never hears of them).
//
// How, as cheaply as a thing can be drawn: ONE instanced thing for every bird (one call), a bird of five flat
// triangles; its wings beat in the vertex shader (a wave along the span, the tips the most, now and then a glide), so
// a frame writes only the birds' places (some thirty matrices). A flock's middle goes round a point over open land
// near the camera, the birds about it each on its own small wobble; a flock left far behind comes back round a new
// point ahead. Made with the game and drawn from its first frame (its shader is built on the start screen); by night
// the birds are drawn of no size (nothing new is built when the day comes back).
import * as THREE from 'three';

// (the picture's own numbers, not the game's)
// flocks: how many; birds: [least, most] a flock; span: m, a bird's wings tip to tip; up: [least, most] m a flock flies
// over the ground; low: m a bird keeps at least over the ground under it; round: [least, most] m, the circle a flock's
// middle goes round, at `speed` m/s; spread: m from the middle a bird keeps; near, far: m from the camera a flock's
// point is laid (a point is open land: no forest, no water but the sea's edge); leave: m from the camera past which a
// flock comes back; beat: [least, most] beats a second; lift: rad the wings go up and down at most; glide: the share
// of the time a bird glides, its wings held; colours: a land's bird (sRGB) and a gull's (over a beach); night: [from,
// to] of the night (0..1) over which they go; fade: s a flock takes to come in where it is laid anew
export const BIRDS = {
  flocks: 4, birds: [4, 8], span: 1.3, up: [22, 46], low: 10, round: [35, 90], speed: 11, spread: 9,
  near: 90, far: 260, leave: 520, beat: [3.2, 4.6], lift: 0.75, glide: 0.35,
  colours: { land: 0x2b2a2e, gull: 0xe9e8e2 }, night: [0.15, 0.6], fade: 4,
};
// fireflies: how many (few: some seventy round her read as a field of yellow blobs over the grass); near, far: [m, m]
// from the camera they are about; up: [least, most] m over the ground; size: m across a glow; drift: m a firefly
// wanders from its place; blink: [least, most] blinks a second; colour (sRGB) and how bright (times white); night:
// [from, to] of the night over which they come out
export const FLIES = { count: 10, near: 6, far: 42, up: [0.3, 2.2], size: 0.22, drift: 1.6, blink: [0.25, 0.7], colour: 0xd8f070, gain: 2.4, night: [0.45, 0.85] };
const TAU = Math.PI * 2;
const EDGE = Math.exp(-9) + 0.25 * Math.exp(-2.5); // a firefly's glow where its piece ends (r = 1: the middle of an edge)
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();

// One bird: a body and two wings, flat, its nose along +z, its span along x, 1 m tip to tip (aWing: how far out along
// the span a point is, -1 left .. 1 right: the shader beats it).
function birdShape() {
  const pos = [], wing = [], idx = [];
  const at = (x, z) => (pos.push(x, 0, z), wing.push(x / 0.5), pos.length / 3 - 1);
  // the body and the tail
  const nose = at(0, 0.2), tail = at(0, -0.17), l = at(-0.035, 0.02), r = at(0.035, 0.02), tl = at(-0.07, -0.26), tr = at(0.07, -0.26);
  idx.push(nose, l, tail, nose, tail, r, tail, tl, tr);
  // a wing each side: the inner panel to the elbow, the outer to the tip (swept back)
  for (const s of [-1, 1]) {
    const rf = at(0.035 * s, 0.07), rb = at(0.035 * s, -0.06), ef = at(0.24 * s, 0.05), eb = at(0.24 * s, -0.05), tip = at(0.5 * s, -0.1);
    idx.push(rf, rb, ef, ef, rb, eb, ef, eb, tip);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
  g.setIndex(idx);
  return g;
}

// the material: lit as a thing of the world (a dark bird against the sky, a white gull in the sun), its wings beaten
function birdMaterial(U) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const f = n => (Number.isInteger(n) ? n.toFixed(1) : String(n));
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aWing;
attribute vec3 aBeat; // its beats a second, where in its beat it is (rad), where in its glide (rad)
uniform float uBirdT;`)
      .replace('#include <begin_vertex>', `vec3 transformed = position;
	{
		// (a beat now and then held: it glides with its wings a little up)
		float flap = smoothstep( ${f(-BIRDS.glide)}, ${f(-BIRDS.glide + 0.25)}, sin( uBirdT * 0.6 + aBeat.z ) );
		float s = abs( aWing ), a = mix( 0.12, sin( uBirdT * aBeat.x * ${f(TAU)} + aBeat.y ) * ${f(BIRDS.lift)}, flap );
		transformed.y += sin( a ) * s * 0.5 * ( 0.6 + 0.4 * s );
		transformed.x *= 1.0 - 0.18 * s * ( 1.0 - cos( a ) );
	}`);
  };
  m.customProgramCacheKey = () => 'birds';
  return m;
}

export class Birds {
  /** @param scene  the three.js scene @param W  the map */
  constructor(scene, W) {
    this.W = W;
    const N = BIRDS.flocks * BIRDS.birds[1], g = birdShape();
    this.U = { uBirdT: { value: 0 } };
    this.beat = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    g.setAttribute('aBeat', this.beat);
    this.mesh = new THREE.InstancedMesh(g, birdMaterial(this.U), N);
    this.mesh.name = 'birds';
    this.mesh.frustumCulled = false; // (they are about the camera; and drawn from the first frame)
    this.mesh.castShadow = this.mesh.receiveShadow = false;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3);
    for (let i = 0; i < N; i++) this.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); // (no bird until a flock is laid)
    scene.add(this.mesh);
    let seed = 0x2545f491;
    this.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
    this.colours = { land: new THREE.Color(BIRDS.colours.land), gull: new THREE.Color(BIRDS.colours.gull) };
    this.flocks = Array.from({ length: BIRDS.flocks }, (_, i) => ({ i, x: 0, z: 0, laid: false, k: 0, birds: [] }));
    this.shown = 0; // birds drawn this frame (for the tests)
  }

  // A flock laid anew round a point over open land, some way from the camera (ahead of it, as she goes, more often).
  lay(F, eye) {
    const W = this.W, R = this.random;
    for (let tries = 0; tries < 12; tries++) {
      const a = R() * TAU, d = BIRDS.near + (BIRDS.far - BIRDS.near) * R(), x = eye.x + Math.sin(a) * d, z = eye.z + Math.cos(a) * d;
      if (!openLand(W, x, z, 0.35, true)) continue;
      const n = BIRDS.birds[0] + Math.floor(R() * (BIRDS.birds[1] - BIRDS.birds[0] + 1)), gull = W.biomeAt && ['sea', 'coast'].includes(W.biomeAt(x, z));
      Object.assign(F, { x, z, laid: true, k: 0, r: BIRDS.round[0] + (BIRDS.round[1] - BIRDS.round[0]) * R(), a: R() * TAU, way: R() < 0.5 ? 1 : -1, up: BIRDS.up[0] + (BIRDS.up[1] - BIRDS.up[0]) * R(), gull });
      F.birds = Array.from({ length: n }, () => ({ dx: (R() * 2 - 1) * BIRDS.spread, dy: (R() * 2 - 1) * BIRDS.spread * 0.3, dz: (R() * 2 - 1) * BIRDS.spread, ph: R() * TAU, wob: 0.3 + R() * 0.5 }));
      F.birds.forEach((b, k) => this.beat.setXYZ(F.i * BIRDS.birds[1] + k, BIRDS.beat[0] + (BIRDS.beat[1] - BIRDS.beat[0]) * R(), R() * TAU, R() * TAU));
      this.beat.needsUpdate = true;
      return;
    }
    F.laid = false; // (no open land round her: the flock waits for another frame)
  }

  /**
   * Once a frame. @param eye  the camera's place @param {number} t  the page's time, s @param {number} dt  s of the frame
   * @param {number} night  0 by day .. 1 deep in the night
   */
  update(eye, t, dt, night = 0) {
    const W = this.W, B = BIRDS, im = this.mesh;
    // (by night, and in a dungeon, the birds are of no size)
    const day = W.dunAt && W.dunAt(eye.x, eye.z) ? 0 : 1 - Math.min(1, Math.max(0, (night - B.night[0]) / (B.night[1] - B.night[0])));
    this.U.uBirdT.value = t;
    let n = 0;
    for (const F of this.flocks) {
      if (!F.laid || Math.hypot(F.x - eye.x, F.z - eye.z) > B.leave) this.lay(F, eye);
      if (!F.laid) continue;
      F.k = Math.min(1, F.k + dt / B.fade);
      F.a += (dt * B.speed * F.way) / F.r;
      const cx = F.x + Math.sin(F.a) * F.r, cz = F.z + Math.cos(F.a) * F.r, yaw = F.a + (F.way * Math.PI) / 2;
      for (let k = 0; k < F.birds.length; k++) {
        const b = F.birds[k], w = Math.sin(t * b.wob + b.ph);
        const x = cx + b.dx * Math.cos(yaw) + b.dz * Math.sin(yaw) + w * 2, z = cz - b.dx * Math.sin(yaw) + b.dz * Math.cos(yaw) + Math.cos(t * b.wob * 0.8 + b.ph) * 2;
        const y = Math.max(W.groundAt(F.x, F.z) + F.up, W.groundAt(x, z) + B.low) + b.dy + w;
        _q.setFromEuler(_e.set(0, yaw, -F.way * 0.28 + w * 0.08, 'YXZ')); // (banked into its turn)
        im.setMatrixAt(F.i * B.birds[1] + k, _m.compose(_v.set(x, y, z), _q, _s.setScalar(B.span * F.k * day)));
        im.setColorAt(F.i * B.birds[1] + k, F.gull ? this.colours.gull : this.colours.land);
        n++;
      }
      // (the flock's room left over: no bird)
      for (let k = F.birds.length; k < B.birds[1]; k++) im.setMatrixAt(F.i * B.birds[1] + k, _m.makeScale(0, 0, 0));
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    this.shown = day > 0 ? n : 0;
  }
}

// Is a place open land for the life of the air: not in a dungeon, not in the forest (more than `wood` of it), not on a
// lake (the sea's edge is); and not in a city of houses either, unless `city` (a bird flies over the roofs)
function openLand(W, x, z, wood = 0.35, city = false) {
  if ((W.dunAt && W.dunAt(x, z)) || (!city && ((W.realCityAt && W.realCityAt(x, z)) || (W.inCity && W.inCity(x, z, 4))))) return false;
  const land = W.biomeAt ? W.biomeAt(x, z) : 'fields';
  if (land === 'forest' || (W.biomeW && W.biomeW(x, z).forest > wood)) return false;
  return !(W.waterAt && W.waterAt(x, z) > W.groundAt(x, z) + 0.5 && land !== 'sea');
}

/**
 * Fireflies by night over the grass round her: glows that blink and wander, ONE instanced thing of flat pieces turned
 * to the camera in the shader, their light added (no lamp, no glow pass). By day they are of no size; drawn from the
 * first frame, so nothing is built when the night comes.
 */
export class Fireflies {
  /** @param scene  the three.js scene @param W  the map */
  constructor(scene, W) {
    this.W = W;
    const N = FLIES.count, g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.blink = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2);
    g.setAttribute('aBlink', this.blink);
    this.U = { uFlyT: { value: 0 }, uFlyK: { value: 0 } };
    const c = new THREE.Color(FLIES.colour).multiplyScalar(FLIES.gain), f = n => (Number.isInteger(n) ? n.toFixed(1) : String(n));
    const mat = new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, this.U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aBlink;\nuniform float uFlyT, uFlyK;\nvarying vec2 vFly;\nvarying float vFlyOn;')
        .replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
	mvPosition.xy += position.xy * ${f(FLIES.size)} * uFlyK;
	gl_Position = projectionMatrix * mvPosition;
	vFly = position.xy;
	float b = 0.5 + 0.5 * sin( uFlyT * aBlink.x * ${f(TAU)} + aBlink.y );
	vFlyOn = b * b * b;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFly;\nvarying float vFlyOn;')
        // (its glow less its own value at the piece's edge: nought there, so the square piece is never seen round it)
        .replace('#include <color_fragment>', `#include <color_fragment>\n\tfloat r = length( vFly );\n\tdiffuseColor.rgb *= vFlyOn * max( 0.0, exp( - r * r * 9.0 ) + 0.25 * exp( - r * r * 2.5 ) - ${f(EDGE)} );`);
    };
    mat.customProgramCacheKey = () => 'fireflies';
    this.mesh = new THREE.InstancedMesh(g, mat, N);
    this.mesh.name = 'fireflies';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3; // (after the sky's dome, which is drawn after the solid things)
    scene.add(this.mesh);
    let seed = 0x1b873593;
    this.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
    this.flies = Array.from({ length: N }, (_, i) => {
      this.blink.setXY(i, FLIES.blink[0] + (FLIES.blink[1] - FLIES.blink[0]) * this.random(), this.random() * TAU);
      this.mesh.setMatrixAt(i, _m.makeTranslation(0, -1e4, 0));
      return { x: 0, z: 0, up: 0, ph: this.random() * TAU, laid: false };
    });
    this.shown = 0; // fireflies drawn this frame (for the tests)
  }

  /**
   * Once a frame. @param eye  the camera's place @param {number} t  the page's time, s @param {number} night  0 by day .. 1 deep in the night
   */
  update(eye, t, night = 0) {
    const F = FLIES, W = this.W, R = this.random, k = Math.min(1, Math.max(0, (night - F.night[0]) / (F.night[1] - F.night[0])));
    this.U.uFlyT.value = t;
    this.U.uFlyK.value = k;
    this.shown = 0;
    if (k <= 0) return; // (by day they are of no size: their places wait for the night)
    let moved = false;
    for (let i = 0; i < this.flies.length; i++) {
      const fly = this.flies[i];
      // (one gone too far, or never laid: laid anew round her, on open grass; a few a frame)
      if (!fly.laid || Math.hypot(fly.x - eye.x, fly.z - eye.z) > F.far * 1.2) {
        const a = R() * TAU, d = F.near + (F.far - F.near) * Math.sqrt(R()), x = eye.x + Math.sin(a) * d, z = eye.z + Math.cos(a) * d;
        fly.laid = openLand(W, x, z, 0.6);
        Object.assign(fly, { x, z, up: F.up[0] + (F.up[1] - F.up[0]) * R() });
        if (!fly.laid) {
          this.mesh.setMatrixAt(i, _m.makeTranslation(0, -1e4, 0));
          continue;
        }
      }
      const w = t * 0.35 + fly.ph, x = fly.x + Math.sin(w) * F.drift, z = fly.z + Math.cos(w * 0.83 + 1.7) * F.drift;
      this.mesh.setMatrixAt(i, _m.makeTranslation(x, W.groundAt(x, z) + fly.up + Math.sin(w * 1.7) * 0.4, z));
      moved = true;
      this.shown++;
    }
    if (moved) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
