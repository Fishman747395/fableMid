// The glow of magic (bloom). The world is drawn exactly as it was, straight to the screen; then the few things that
// are to glow (they live in `root`: a group of the scene) are drawn once more, alone on black, into a small buffer;
// that buffer is blurred (three.js's UnrealBloomPass) and laid over the picture by adding.
// Why not the usual way, the whole picture through a buffer: there every material of the world needs another
// shader (a buffer wants other colours than the screen), built when the camera first turns to its thing, and the
// shaders built ahead (prewarm.js) are the wrong ones: the picture hangs at every turn of the camera. This way the
// world's drawing is not touched at all, and the cost is one small pass, only while something glows.
// What it does not know: walls. A thing that glows behind a house glows through it.
import * as THREE from 'three';
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from '../vendor/addons/postprocessing/Pass.js';

// strength, radius: how strong and how wide the glow is (UnrealBloomPass's own measures); scale: the buffer is this
// share of the picture's size (the glow is a blur: it needs no more); gain: the glow as it is laid over, times this
export const GLOW = { strength: 0.8, radius: 0.65, scale: 0.5, gain: 1 };
const BRIGHT = 1.6; // a colour painted this many times brighter than itself stays bright through the picture's tone

/** A colour for a thing of light: `k` times brighter than itself. */
export const bright = (hex, k = BRIGHT) => new THREE.Color(hex).multiplyScalar(k);

// the blurred buffer laid over the picture: added to what is there, brought from the buffer's colours to the screen's
const OVER = {
  uniforms: { map: { value: null }, gain: { value: GLOW.gain } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: 'uniform sampler2D map; uniform float gain; varying vec2 vUv; void main() { gl_FragColor = vec4(pow(texture2D(map, vUv).rgb * gain, vec3(1.0 / 2.2)), 1.0); }',
};

export class Glow {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    /** What glows. The makers of magic put their things here instead of into the scene (it is of the scene). */
    this.root = new THREE.Group();
    scene.add(this.root);
    this.warm = false; // are the shaders of what glows built
    this.bloom = null;
    this.on = false;
    // (a renderer that draws nothing, the page's test, or a video card with no buffer for the blur: no glow)
    this.can = !!renderer.isWebGLRenderer && renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float');
    this.was = new THREE.Color();
  }

  /** The graphics setting: no glow on the lowest one. */
  setQuality(q) {
    this.on = this.can && q.shadows;
    if (this.on && !this.bloom) this.build();
    if (this.bloom) this.fit();
  }

  build() {
    const size = new THREE.Vector2(1, 1);
    this.target = new THREE.WebGLRenderTarget(1, 1);
    this.bloom = new UnrealBloomPass(size, GLOW.strength, GLOW.radius, 0); // (0: everything in the buffer glows; only what is to glow is in it)
    this.over = new FullScreenQuad(new THREE.ShaderMaterial({ ...OVER, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true }));
    addEventListener('resize', () => this.fit());
  }

  // The shaders of everything that glows, built now and not at the first arrow: each thing has two, one for the
  // picture and one for the buffer (their colours are not the same).
  heat() {
    const r = this.renderer;
    this.warm = true;
    r.compile(this.root, this.camera, this.scene);
    r.setRenderTarget(this.target);
    r.compile(this.root, this.camera);
    r.setRenderTarget(null);
  }

  // the buffers are a share of the picture's size
  fit() {
    const k = this.renderer.getPixelRatio() * GLOW.scale, w = Math.max(2, Math.round(innerWidth * k)), h = Math.max(2, Math.round(innerHeight * k));
    this.target.setSize(w, h);
    this.bloom.setSize(w, h);
  }

  /** The frame is drawn: the world as ever, then the glow of what glows, if anything does. */
  render() {
    const r = this.renderer;
    if (this.on && !this.warm) this.heat();
    r.render(this.scene, this.camera);
    if (!this.on || !this.root.children.some(c => c.visible)) return;
    const auto = r.autoClear, alpha = r.getClearAlpha();
    r.getClearColor(this.was);
    r.setRenderTarget(this.target);
    r.setClearColor(0x000000, 1);
    r.render(this.root, this.camera); // (what glows, alone on black)
    this.bloom.render(r, null, this.target, 0, false); // (blurred: the result is its first buffer)
    r.setRenderTarget(null);
    r.setClearColor(this.was, alpha);
    r.autoClear = false; // (laid over the picture that is there)
    this.over.material.uniforms.map.value = this.bloom.renderTargetsHorizontal[0].texture;
    this.over.render(r);
    r.autoClear = auto;
  }
}
