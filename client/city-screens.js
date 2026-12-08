// The neon city's screens: big advertising screens on the high walls of the town of Hope's tall houses (W.hopeTown),
// each turning through the ads of an atlas the page paints itself as the game begins (English words over shapes and
// light: every text in the world is English, VISION.md). All of them are one mesh (one draw); the ad on each, its
// turn and its flicker come from the shader by the screen's own number. Only the picture's: the Sim knows nothing of
// them (they hang over the ground storey).
import * as THREE from 'three';
import { HOPE_TOWN as T } from '../shared/config/hope-town.js';
import { toMap } from '../shared/hope-town.js';

// The picture's numbers. tall: the least storeys of a house that bears one; share: of such a house's open sides;
// from: the storey its foot is on; wide: m [least, most] (and the side's share at most); tall screens' share; out: m
// off the wall; turn: s an ad stays; fade: s from one to the next; bright: × its colours (over 1: it lights the haze);
// clear: m before a side free of houses (an alley's walls are seen only edge on, where a screen's lines shimmer)
const SCREENS = {
  tall: 7,
  share: 0.7,
  clear: 8,
  from: 3,
  wide: [7, 14, 0.75],
  upright: 0.45,
  out: 0.2,
  turn: 6,
  fade: 0.6,
  bright: 1.35,
  // a blade: an upright screen standing out of a front, its faces along the street (seen down it, as the signs of the
  // pictures we aim at): the share of fronts with one, m wide, m tall, m from the front's end, m of gap to the wall
  blade: { share: 0.6, w: 2.4, h: 7.5, end: 1.6, gap: 0.4 },
};
// the ads: a word or two, a line under it, two colours of its ground, its mark (a shape drawn behind the words)
const ADS = [
  ['HOPE CITY', 'welcome to the future', '#ff2bd0', '#3a0a6a', 'rings'],
  ['NOODLES', 'open 24/7', '#ff8a1a', '#5a0a1a', 'bowl'],
  ['CYBER ARMS', 'upgrade yourself', '#18e0ff', '#06204a', 'grid'],
  ['NEON BAR', 'drinks · music · friends', '#9b5bff', '#14063a', 'stars'],
  ['DRIVE', 'the future is fast', '#ff3b5c', '#1a0614', 'stripes'],
  ['KARAOKE', 'sing all night', '#ff4fd8', '#2a0a3a', 'waves'],
  ['PHARMA+', 'feel better today', '#3dff9a', '#062a1a', 'cross'],
  ['HOTEL', 'rooms from 20 credits', '#ffd21a', '#2a1a06', 'rings'],
];
const CELLS = 4; // the atlas: CELLS x CELLS cells, an ad in each (two looks: wide and upright: the second half)

const hash = (a, b, c) => {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/**
 * Where the screens hang: [x, y, z, yaw, w, h, n] (map metres; the screen's middle; yaw turns its face, +z, to the
 * street; its number), on open sides of the tall houses. Pure.
 * @param {any} t  the town (W.hopeTown)
 */
export function screensOf(t) {
  const out = [];
  const inside = (a, b) => t.houses.some(o => a > o.a0 && a < o.a1 && b > o.b0 && b < o.b1);
  for (const h of t.houses) {
    if (h.n < SCREENS.tall) continue;
    for (const [i, f] of ['a-', 'a+', 'b-', 'b+'].entries()) {
      const ma = (h.a0 + h.a1) / 2,
        mb = (h.b0 + h.b1) / 2;
      const free = d =>
          f === 'a-' ? !inside(h.a0 - d, mb) : f === 'a+' ? !inside(h.a1 + d, mb) : f === 'b-' ? !inside(ma, h.b0 - d) : !inside(ma, h.b1 + d),
        open = free(2) && free(SCREENS.clear);
      const back = f[0] === h.face[0] && f !== h.face; // (its back looks into the block's yard: no screen there)
      if (!open || back || hash(h.seed, i, 31) > SCREENS.share) continue;
      const alongA = f[0] === 'b',
        s0 = alongA ? h.a0 : h.b0,
        s1 = alongA ? h.a1 : h.b1,
        len = s1 - s0;
      const edge = f === 'b-' ? h.b0 : f === 'b+' ? h.b1 : f === 'a-' ? h.a0 : h.a1,
        sign = f[1] === '-' ? -1 : 1;
      const at = (s, off) => (alongA ? toMap(t, s, edge + sign * off) : toMap(t, edge + sign * off, s));
      const W = SCREENS.wide,
        w = Math.min(W[0] + hash(h.seed, i, 32) * (W[1] - W[0]), len * W[2]);
      const up = hash(h.seed, i, 33) < SCREENS.upright,
        hgt = up ? w * 1.7 : w * 0.56;
      const foot = h.y + SCREENS.from * T.house.storey,
        top = h.y + h.h - 1;
      if (foot + hgt > top || w < W[0] * 0.8) continue;
      const s = s0 + len / 2 + (hash(h.seed, i, 34) - 0.5) * (len - w),
        y = foot + (top - foot - hgt) * hash(h.seed, i, 35) + hgt / 2;
      const [x, z] = at(s, SCREENS.out),
        [x1, z1] = at(s, SCREENS.out + 1);
      out.push([x, y, z, Math.atan2(x1 - x, z1 - z), w, hgt, (h.seed * 7 + i) % 97, up ? 1 : 0]);
    }
    // a blade out of its front, near one of the front's ends: two faces back to back, each turned to one way of the street
    const B = SCREENS.blade,
      f = h.face;
    if (hash(h.seed, 9, 41) < B.share) {
      const alongA = f[0] === 'b',
        s0 = alongA ? h.a0 : h.b0,
        s1 = alongA ? h.a1 : h.b1;
      const edge = f === 'b-' ? h.b0 : f === 'b+' ? h.b1 : f === 'a-' ? h.a0 : h.a1,
        sign = f[1] === '-' ? -1 : 1;
      const at = (q, off) => (alongA ? toMap(t, q, edge + sign * off) : toMap(t, edge + sign * off, q));
      const q = hash(h.seed, 9, 42) < 0.5 ? s0 + B.end : s1 - B.end,
        top = h.y + h.h - 1,
        foot = h.y + SCREENS.from * T.house.storey;
      const bh = Math.min(B.h, top - foot);
      if (bh > 3) {
        const y = foot + (top - foot - bh) * hash(h.seed, 9, 43) + bh / 2,
          n = (h.seed * 11 + 5) % 97;
        const [x, z] = at(q, B.gap + B.w / 2),
          [x1, z1] = at(q + 1, B.gap + B.w / 2),
          yaw = Math.atan2(x1 - x, z1 - z);
        const dx = Math.sin(yaw) * 0.01,
          dz = Math.cos(yaw) * 0.01;
        out.push([x + dx, y, z + dz, yaw, B.w, bh, n, 1], [x - dx, y, z - dz, yaw + Math.PI, B.w, bh, n, 1]);
      }
    }
  }
  return out;
}

// the atlas of ads, painted on a canvas: the first half of its rows wide ads, the second half upright ones
function atlas() {
  const S = 1024,
    c = document.createElement('canvas');
  c.width = c.height = S * 2;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
  const cell = (2 * S) / CELLS;
  ADS.forEach((ad, k) => {
    for (const up of [0, 1]) {
      const n = k + up * ADS.length,
        cx = (n % CELLS) * cell,
        cy = Math.floor(n / CELLS) * cell;
      const [word, line, hot, deep, mark] = ad;
      g.save();
      g.beginPath();
      g.rect(cx, cy, cell, cell);
      g.clip();
      const grad = g.createLinearGradient(cx, cy, cx + cell, cy + cell);
      grad.addColorStop(0, deep);
      grad.addColorStop(1, '#05060c');
      g.fillStyle = grad;
      g.fillRect(cx, cy, cell, cell);
      // its mark behind the words
      g.strokeStyle = hot;
      g.fillStyle = hot;
      g.globalAlpha = 0.55;
      g.lineWidth = cell * 0.02;
      const mx = cx + cell / 2,
        my = cy + cell * (up ? 0.36 : 0.5);
      if (mark === 'rings') for (let r = 0.12; r < 0.6; r += 0.12) (g.beginPath(), g.arc(mx, my, cell * r, 0, 2 * Math.PI), g.stroke());
      if (mark === 'grid')
        for (let i = 0; i <= 10; i++)
          (g.beginPath(),
            g.moveTo(cx + (cell * i) / 10, cy),
            g.lineTo(cx + (cell * i) / 10, cy + cell),
            g.moveTo(cx, cy + (cell * i) / 10),
            g.lineTo(cx + cell, cy + (cell * i) / 10),
            g.stroke());
      if (mark === 'stripes')
        for (let i = -10; i < 10; i++) (g.beginPath(), g.moveTo(cx + (cell * i) / 6, cy + cell), g.lineTo(cx + (cell * (i + 4)) / 6, cy), g.stroke());
      if (mark === 'waves')
        for (let i = 0; i < 6; i++) {
          g.beginPath();
          for (let x = 0; x <= cell; x += 8) g.lineTo(cx + x, cy + cell * (0.2 + i * 0.13) + Math.sin(x / 40 + i) * cell * 0.04);
          g.stroke();
        }
      if (mark === 'stars') for (let i = 0; i < 40; i++) g.fillRect(cx + ((i * 97) % cell), cy + ((i * 61) % cell), cell * 0.012, cell * 0.012);
      if (mark === 'bowl') (g.beginPath(), g.arc(mx, my - cell * 0.05, cell * 0.28, 0, Math.PI), g.fill());
      if (mark === 'cross')
        (g.fillRect(mx - cell * 0.08, my - cell * 0.25, cell * 0.16, cell * 0.5),
          g.fillRect(mx - cell * 0.25, my - cell * 0.08, cell * 0.5, cell * 0.16));
      g.globalAlpha = 1;
      // the words: big, white with the ad's colour's glow; the line under them
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const size = cell * (up ? 0.13 : 0.15) * Math.min(1, 8 / word.length);
      g.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
      g.shadowColor = hot;
      g.shadowBlur = cell * 0.04;
      g.fillStyle = '#ffffff';
      if (up) word.split(' ').forEach((wd, i, all) => g.fillText(wd, mx, cy + cell * (0.68 + (i - (all.length - 1) / 2) * 0.15)));
      else g.fillText(word, mx, cy + cell * 0.46);
      g.shadowBlur = 0;
      g.font = `600 ${cell * 0.05}px sans-serif`;
      g.fillStyle = hot;
      g.fillText(line, mx, cy + cell * (up ? 0.9 : 0.66));
      g.restore();
    }
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * The screens as one mesh in map coordinates (null when the town has none), turning their ads with the time.
 * @param {any} t  the town (W.hopeTown)
 */
export function cityScreens(t) {
  const list = screensOf(t);
  if (!list.length) return null;
  const pos = [],
    uv = [],
    info = [];
  const corner = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ];
  for (const [x, y, z, yaw, w, h, n, up] of list) {
    const cx = Math.cos(yaw),
      sx = Math.sin(yaw); // (the screen's right: its +x turned by yaw)
    for (const [u, v] of corner) {
      pos.push(x + cx * u * w, y + v * h, z - sx * u * w);
      uv.push(u + 0.5, v + 0.5);
      info.push(n, up);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 2));
  const S = SCREENS,
    n = ADS.length;
  const m = new THREE.ShaderMaterial({
    uniforms: { uAds: { value: atlas() }, uTime: { value: 0 } },
    vertexShader: `
attribute vec2 aInfo;
varying vec2 vUv;
varying vec2 vInfo;
void main() {
  vUv = uv;
  vInfo = aInfo;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `
uniform sampler2D uAds;
uniform float uTime;
varying vec2 vUv;
varying vec2 vInfo;
vec3 ad(float k, vec2 uv) {
  float n = mod(k, ${n.toFixed(1)}) + vInfo.y * ${n.toFixed(1)};
  vec2 cell = vec2(mod(n, ${CELLS.toFixed(1)}), floor(n / ${CELLS.toFixed(1)}));
  vec2 q = 0.01 + uv * 0.98; // (a hair in from the cell's edge: no bleeding of the next ad)
  return texture2D(uAds, vec2((cell.x + q.x) / ${CELLS.toFixed(1)}, 1.0 - (cell.y + 1.0 - q.y) / ${CELLS.toFixed(1)})).rgb;
}
void main() {
  float t = uTime / ${S.turn.toFixed(1)} + vInfo.x * 0.37, k = floor(t), f = fract(t) * ${S.turn.toFixed(1)};
  vec3 c = mix(ad(k + vInfo.x, vUv), ad(k + 1.0 + vInfo.x, vUv), smoothstep(${(S.turn - S.fade).toFixed(2)}, ${S.turn.toFixed(2)}, f));
  float lines = vUv.y * 420.0, sharp = clamp(1.0 - fwidth(lines) / 3.0, 0.0, 1.0);
  float scan = 0.88 + 0.12 * sharp * sin(lines + uTime * 3.0); // (its lines, gone where they are finer than a pixel: no moiré far off or edge on)
  float edge = smoothstep(0.0, 0.01, vUv.x) * smoothstep(0.0, 0.01, 1.0 - vUv.x) * smoothstep(0.0, 0.01, vUv.y) * smoothstep(0.0, 0.01, 1.0 - vUv.y);
  gl_FragColor = vec4(c * scan * edge * ${S.bright.toFixed(2)}, 1.0);
  #include <colorspace_fragment>
}`,
    side: THREE.FrontSide, // (a blade's two faces are two screens: from behind, an ad would read mirrored)
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.onBeforeRender = () => (m.uniforms.uTime.value = performance.now() / 1000);
  return mesh;
}
