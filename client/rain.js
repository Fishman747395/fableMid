// The rain (client/weather.js): streaks falling round the camera, leaning with the wind.
//
// How: one thing of the scene, one draw call, made with the game. Each streak is a narrow card with a place of its
// own in a box of air; the shader lets it fall (the box's fall is one number, set every frame), wraps it round the
// camera (the box goes where the camera goes: the drops stay where they are in the world, as she drives through
// them), and turns its width to the camera. How hard it rains is how many of them are drawn (the first so many: their
// places are a seeded scatter, any first part of it is even) and how thick they are. On a fair day one streak is
// drawn, unseen: the thing never comes into the picture for the first time in the middle of the game.
import * as THREE from 'three';

const f = n => (Number.isInteger(n) ? n.toFixed(1) : String(n));

// (the same scatter every time: a seeded stream, not Math.random)
function stream(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Rain {
  /** @param scene @param {any} R  the look's paint.weather.rain @param {number} way  rad: the wind's (0 along +z) */
  constructor(scene, R, way) {
    this.R = R;
    const r = stream(0x7a1a), seeds = new Float32Array(R.drops * 3);
    for (let i = 0; i < seeds.length; i++) seeds[i] = r();
    const g = new THREE.InstancedBufferGeometry();
    // (a card: across it -0.5..0.5, along it 0..1)
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    g.setAttribute('aDrop', new THREE.InstancedBufferAttribute(seeds, 3));
    g.instanceCount = 1;
    // m/s: down, and along the wind
    this.fall = new THREE.Vector3(Math.sin(way) * R.slant * R.fall, -R.fall, Math.cos(way) * R.slant * R.fall);
    this.box = new THREE.Vector3(R.box[0], R.box[1], R.box[0]);
    this.u = { uRainAt: { value: new THREE.Vector3() }, uRainC: { value: new THREE.Vector4() } };
    const dir = this.fall.clone().normalize();
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u,
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
      vertexShader: `attribute vec3 aDrop; // its place in the box, 0..1
uniform vec3 uRainAt; // m the box has fallen (kept under its own size)
varying vec2 vRain; // across the streak -0.5..0.5, how thick it is here
void main() {
  vec3 box = vec3( ${f(R.box[0])}, ${f(R.box[1])}, ${f(R.box[0])} ), dir = vec3( ${dir.toArray().map(f).join(', ')} );
  // (from the camera to the drop: the box wrapped round the camera)
  vec3 rel = mod( aDrop * box + uRainAt - cameraPosition, box ) - 0.5 * box;
  float far = length( rel );
  // (a streak far off is thinner than a pixel: drawn a pixel wide and as much fainter)
  float wide = max( ${f(R.wide)}, far * 0.0011 );
  vec3 p = cameraPosition + rel - dir * ( position.y * ${f(R.len)} * ( 0.7 + 0.6 * aDrop.y ) ) + normalize( cross( dir, rel ) ) * ( position.x * wide );
  vRain = vec2( position.x, ( ${f(R.wide)} / wide ) * smoothstep( 1.0, 5.0, far ) * ( 1.0 - smoothstep( ${f(R.box[0] * 0.36)}, ${f(R.box[0] * 0.5)}, far ) ) );
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}`,
      fragmentShader: `uniform vec4 uRainC; // its colour, how thick
varying vec2 vRain;
void main() {
  float a = uRainC.a * vRain.y * ( 1.0 - 4.0 * vRain.x * vRain.x );
  if ( a < 0.003 ) discard;
  gl_FragColor = vec4( uRainC.rgb, a );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    }));
    this.mesh.frustumCulled = false; // (it is wherever the camera is)
    this.mesh.renderOrder = 4; // (after everything else that is seen through: it falls before it all)
    this.mesh.name = 'rain';
    this.color = new THREE.Color(R.c);
    scene.add(this.mesh);
  }

  /**
   * Every frame. @param {number} t  s of the room's steps @param {number} rain  0..1 @param {number} [light]  the hour's brightness (its horizon's)
   */
  update(t, rain, light = 1) {
    const R = this.R, B = this.box, F = this.fall;
    this.u.uRainAt.value.set((F.x * t) % B.x, (F.y * t) % B.y, (F.z * t) % B.z);
    this.mesh.geometry.instanceCount = Math.max(1, Math.ceil(R.drops * Math.min(1, rain * 1.2)));
    this.u.uRainC.value.set(this.color.r * light, this.color.g * light, this.color.b * light, rain > 0 ? R.k * (0.5 + 0.5 * rain) : 0);
  }
}
