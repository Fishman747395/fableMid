// The numbers a blow took (and a heal gave), rising and fading over the struck: all of them one thing of the scene,
// drawn in one draw call. Each glyph is a square of one picture of every digit (made once on a canvas), turned to the
// camera by the shader and as tall on the screen near as far; what a glyph is, where its number is and its colour are
// numbers of its own (an attribute each). The colour fills the glyph; its edge stays black, readable on the sky and
// on sand alike. It decides nothing: fight-fx.js (and the healer's heals) hand it what to show.
import * as THREE from 'three';
import { free } from './fx-parts.js';

// (the picture's own numbers, not the game's)
export const NUM = {
  max: 40, glyphs: 7, // numbers on the screen at once; glyphs a number has at most
  life: 0.85, rise: 1.4, far: 60, // s one is seen; m it rises; m from the camera past which it is not shown
  spread: 0.6, // m: it comes this far off the blow's place, at random (two blows at one place are two numbers)
  pop: 0.22, popK: 2.6, // s it comes in bigger; how much bigger at first
  fade: 0.4, // the share of its life at its end in which it fades
  // its height on the screen (a share of the distance to it: the same size near as far), and its colour (0..1) by kind
  size: { hero: 0.034, crit: 0.056, pet: 0.026, heal: 0.042 },
  color: { hero: [1, 0.9, 0.72], crit: [1, 0.72, 0.12], pet: [0.62, 0.95, 0.72], heal: [0.45, 1, 0.58] },
  wide: { '!': 0.45, '+': 0.62 }, // a glyph's width, a share of its height (a digit: `digit`)
  digit: 0.6,
};
const GLYPHS = '0123456789+!';
const CELL = { w: 48, h: 64 }; // px of a glyph in its picture

// every glyph once, white with a black edge, side by side (the canvas's red is its fill, its alpha fill and edge)
function atlas() {
  const c = document.createElement('canvas');
  c.width = CELL.w * GLYPHS.length;
  c.height = CELL.h;
  const x = c.getContext('2d');
  x.font = `800 ${CELL.h * 0.78}px system-ui, sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.lineJoin = 'round';
  x.lineWidth = 9;
  x.strokeStyle = '#000';
  x.fillStyle = '#fff';
  [...GLYPHS].forEach((g, i) => {
    x.strokeText(g, (i + 0.5) * CELL.w, CELL.h * 0.54);
    x.fillText(g, (i + 0.5) * CELL.w, CELL.h * 0.54);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

// a glyph: its square, turned to the camera and kept as tall on the screen near as far (`size` of the distance)
const VERT = `
attribute vec3 at;
attribute vec4 glyph; // its place in the picture, its middle off its number's middle (in heights), its height, its width
attribute vec4 tint;
uniform float cols;
varying vec2 vUv;
varying vec4 vTint;
void main() {
  vec4 mv = modelViewMatrix * vec4(at, 1.0);
  float s = glyph.z * -mv.z;
  mv.xy += vec2(position.x * glyph.w + glyph.y, position.y) * s;
  gl_Position = projectionMatrix * mv;
  vUv = vec2((glyph.x + 0.5 + position.x * glyph.w / ${(CELL.w / CELL.h).toFixed(4)}) / cols, position.y + 0.5);
  vTint = tint;
}`;
const FRAG = `
uniform sampler2D map;
varying vec2 vUv;
varying vec4 vTint;
void main() {
  vec4 t = texture2D(map, vUv);
  if (t.a * vTint.a < 0.02) discard;
  gl_FragColor = vec4(vTint.rgb * t.r, t.a * vTint.a);
}`;

export class Numbers {
  /** @param scene  the three.js scene (not the group of what glows: a number is read, not shone) */
  constructor(scene) {
    const n = NUM.max * NUM.glyphs, shape = new THREE.InstancedBufferGeometry();
    shape.index = new THREE.PlaneGeometry(1, 1).index;
    shape.setAttribute('position', new THREE.PlaneGeometry(1, 1).getAttribute('position'));
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.glyph = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    for (const a of [this.at, this.glyph, this.tint]) a.setUsage(THREE.DynamicDrawUsage);
    shape.setAttribute('at', this.at);
    shape.setAttribute('glyph', this.glyph);
    shape.setAttribute('tint', this.tint);
    shape.instanceCount = 0;
    this.mesh = free(new THREE.Mesh(shape, new THREE.ShaderMaterial({
      uniforms: { map: { value: atlas() }, cols: { value: GLYPHS.length } }, vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthTest: false, depthWrite: false,
    })));
    this.mesh.renderOrder = 10; // (over the world and its glow)
    this.warm = 3; // frames in which one glyph is drawn far under the world: its shader goes to the video card as the game begins
    scene.add(this.mesh);
    /** The numbers shown: what, of what kind, where, s left. @type {{text:string, kind:string, x:number, y:number, z:number, left:number}[]} */
    this.list = [];
  }

  /** A number over a place of the world. @param {'hero' | 'crit' | 'pet' | 'heal'} kind */
  add(x, y, z, text, kind) {
    if (this.list.length >= NUM.max) this.list.shift();
    const s = NUM.spread;
    this.list.push({ text: String(text).slice(0, NUM.glyphs), kind, x: x + (Math.random() - 0.5) * s, y, z: z + (Math.random() - 0.5) * s, left: NUM.life });
  }

  /** A frame: the numbers rise and fade, their glyphs are laid out. @param dt  s (0: the game stands) @param eye  the camera's place */
  update(dt, eye) {
    let g = 0;
    const put = (x, y, z, i, off, h, w, c, see) => {
      this.at.setXYZ(g, x, y, z);
      this.glyph.setXYZW(g, i, off, h, w);
      this.tint.setXYZW(g, c[0], c[1], c[2], see);
      g++;
    };
    this.list = this.list.filter(q => (q.left -= dt) > 0);
    for (const q of this.list) {
      if (Math.hypot(q.x - eye.x, q.z - eye.z) > NUM.far) continue;
      const age = NUM.life - q.left, size = (NUM.size[q.kind] || NUM.size.hero) * (1 + Math.max(0, 1 - age / NUM.pop) * (NUM.popK - 1));
      const see = Math.min(1, q.left / (NUM.life * NUM.fade)), c = NUM.color[q.kind] || NUM.color.hero, y = q.y + (age / NUM.life) * NUM.rise;
      const wide = [...q.text].map(ch => NUM.wide[ch] || NUM.digit), all = wide.reduce((a, b) => a + b, 0);
      let off = -all / 2;
      [...q.text].forEach((ch, j) => {
        const i = GLYPHS.indexOf(ch);
        if (i >= 0) put(q.x, y, q.z, i, off + wide[j] / 2, size, wide[j], c, see);
        off += wide[j];
      });
    }
    if (!g && this.warm > 0) {
      this.warm--;
      put(0, -1e4, 0, 0, 0, NUM.size.hero, NUM.digit, NUM.color.hero, 1);
    }
    this.mesh.geometry.instanceCount = g;
    this.mesh.visible = g > 0;
    this.at.needsUpdate = this.glyph.needsUpdate = this.tint.needsUpdate = true;
  }
}
