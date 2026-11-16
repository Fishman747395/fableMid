// Day and night, as in GTA: a game day lasts DAY seconds of the server's clock (the snapshot's time), so every player sees the same
// hour. The sun goes round (and its light warms at dawn and dusk), the sky and the haze change colour, at night the windows of the city
// light up, the street lamps glow, stars come out, and a pale moon light keeps the world playable. And the weather: now and then
// it rains (the same for everybody, by the server's clock: rainAt) — a grey sky, streaks of rain, lightning in a heavy one.
import * as THREE from 'three';
import { glowTex } from './fx.js';
import { LIGHT, skyWhiteAt } from './light.js';

export { LIGHT };
const _lz = new THREE.Vector3(), _lx = new THREE.Vector3(), _ly = new THREE.Vector3(); // the light's axes

export const DAY = 1440; // s of game time a day: 24 minutes
const C = hex => new THREE.Color(hex);
const WHITE_SKY = C(0xdbeeff); // the sky light's colour at its whitest (LIGHT.skyWhite)
// the colours of the sky through the day: [hour, sky, sun colour, sun light, sky light]
const KEYS = [
  [0, C(0x0a1226), C(0x7f96d0), 0.38, 0.45],
  [4.5, C(0x0e1830), C(0x7f96d0), 0.38, 0.45],
  [5.8, C(0xe0906a), C(0xffa060), 0.9, 0.55],
  [7, C(0x9cc3e6), C(0xffd9a8), 2.0, 0.85],
  [12, C(0x9cc3e6), C(0xffe9c4), 2.4, 0.9],
  [17.5, C(0x9cc3e6), C(0xffdcae), 2.1, 0.85],
  [19, C(0xf09a66), C(0xff9050), 1.1, 0.6],
  [20.2, C(0x2a2a50), C(0x8080b0), 0.45, 0.45],
  [21.5, C(0x0a1226), C(0x7f96d0), 0.38, 0.45],
  [24, C(0x0a1226), C(0x7f96d0), 0.38, 0.45],
];
export const hourOf = t => ((t / DAY) * 24 + 9) % 24; // the server's clock 0 is nine in the morning

// The light of the sky, which is all the shade gets. fill: what the sky light of KEYS is multiplied by — at 1 a street in the
// shade of the towers at nine in the morning was as dark as at night (the picture's tone curve crushes what is dim to black);
// ground: the colour of the light the ground throws back up at the walls (sRGB), a warm grey.
export const AMBIENT = { fill: 1.7, ground: 0x8a7f6a };

// (the look's numbers: client/light.js)
export const TONES = { aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping };

// The sky is deeper overhead than at the horizon. zenith: what the horizon's colour (red, green, blue) is multiplied by
// straight up; from / to: the sine of the height over the horizon where the deepening starts and where it is full. Below
// `from` the sky is the fog's very colour, so the land fading into the fog still melts into it (client/far-cull.js).
export const SKY = { zenith: [0.45, 0.62, 0.95], from: 0.07, to: 0.75,
  // The clouds: fair-weather heaps drifting over. cover: how much of the sky they take (0 none … 1 all); size: how big they are
  // (smaller: bigger clouds); wind: how fast they drift, in the sky's own units a second; low: the sine of the height over the
  // horizon under which they thin out into the haze
  clouds: { cover: 0.42, size: 0.9, wind: 0.004, low: 0.22 } };

// A dome round the camera, drawn behind everything (at the far end of the depth, turned with the camera but never moved).
// Its horizon is whatever colour the scene's background is this frame: the day's and the weather's (below), a dungeon's dark.
function skyDome() {
  const uni = { uHorizon: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() }, uFrom: { value: SKY.from }, uTo: { value: SKY.to }, uTime: { value: 0 } };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 12),
    new THREE.ShaderMaterial({
      uniforms: uni,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      vertexShader: `varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position.z = gl_Position.w;
}`,
      // (a grain of noise, less than one step of colour: a smooth gradient on a big screen shows its steps as bands)
      // The clouds are painted on a flat ceiling far overhead (the ray's x, z over its height): heaps of noise, lit from above —
      // white tops, the sky's own shade underneath, thinning to nothing towards the horizon. As bright as the sky is: at night dark.
      fragmentShader: `uniform vec3 uHorizon, uZenith;
uniform float uFrom, uTo, uTime;
varying vec3 vDir;
float sHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float sNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(sHash(i), sHash(i + vec2(1.0, 0.0)), u.x), mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float sFbm(vec2 p) { return 0.5 * sNoise(p) + 0.25 * sNoise(p * 2.03 + 7.1) + 0.125 * sNoise(p * 4.01 + 3.3) + 0.0625 * sNoise(p * 8.1 + 1.7); }
void main() {
  vec3 d = normalize(vDir);
  vec3 c = mix(uHorizon, uZenith, smoothstep(uFrom, uTo, d.y));
  if (d.y > 0.01) {
    vec2 q = d.xz / (d.y + 0.12) * ${SKY.clouds.size.toFixed(2)} + vec2(uTime * ${SKY.clouds.wind.toFixed(4)}, uTime * ${(SKY.clouds.wind * 0.4).toFixed(4)});
    float n = sFbm(q), heap = smoothstep(${(1 - SKY.clouds.cover).toFixed(2)} - 0.08, ${(1 - SKY.clouds.cover).toFixed(2)} + 0.2, n / 0.94);
    float top = smoothstep(0.0, 0.25, n - sFbm(q + vec2(0.06, 0.03)) + 0.05);
    float day = clamp(dot(uHorizon, vec3(0.33)) * 1.6, 0.0, 1.0);
    vec3 cloud = mix(mix(uHorizon, uZenith, 0.35) * 0.82, vec3(1.0) * mix(0.25, 1.0, day), 0.45 + 0.55 * top);
    c = mix(c, cloud, heap * smoothstep(0.02, ${SKY.clouds.low.toFixed(2)}, d.y) * 0.92);
  }
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`,
    }),
  );
  dome.frustumCulled = false; // (it has no place: it is wherever the camera is)
  dome.renderOrder = 2; // after the solid things: only the pixels they left are filled
  dome.onBeforeRender = (renderer, scene) => {
    // (the colours as the screen shows them, like the background's own: this shader is not tone-mapped)
    const h = uni.uHorizon.value.copy(scene.background).convertLinearToSRGB();
    uni.uZenith.value.setRGB(h.r * SKY.zenith[0], h.g * SKY.zenith[1], h.b * SKY.zenith[2]);
    uni.uTime.value = performance.now() / 1000;
  };
  return dome;
}

// the weather: the same for everybody by the server's clock. Time goes in windows of RAIN_W s; about every fourth one it rains
// (light or heavy), coming and going over the first and the last tenth of the window
const RAIN_W = 480, frac = v => v - Math.floor(v);
const smooth = (a, b, x) => {
  const q = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return q * q * (3 - 2 * q);
};
export function rainAt(t) {
  const k = Math.floor(t / RAIN_W), u = t / RAIN_W - k, r = frac(Math.sin(k * 12.9898 + 4.1) * 43758.5453);
  if (r > 0.24) return 0;
  return (0.55 + 0.45 * frac(r * 97.3)) * smooth(0, 0.1, u) * (1 - smooth(0.9, 1, u));
}

function nightWindows() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, 64, 128);
  for (let yy = 6; yy < 128; yy += 16)
    for (let xx = 6; xx < 64; xx += 16)
      if (Math.random() < 0.55) {
        x.fillStyle = Math.random() < 0.8 ? '#ffd37a' : '#bfe4ff';
        x.fillRect(xx, yy, 9, 10);
      }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class DayNight {
  constructor(scene, sun, W, buildingMats = []) {
    this.scene = scene;
    this.sun = sun;
    this.hemi = scene.children.find(o => o.isHemisphereLight);
    if (this.hemi) {
      this.hemi.groundColor.setHex(AMBIENT.ground);
      this.hemi.intensity = KEYS.find(k => k[0] === 12)[4] * AMBIENT.fill; // (behind the main menu, before the first update: noon)
    }
    // the light from behind (LIGHT.back); before the first update it stands opposite a morning sun (the main menu)
    this.back = new THREE.DirectionalLight(LIGHT.back.color, KEYS.find(k => k[0] === 12)[3] * LIGHT.back.k);
    this.back.position.set(-150, 80, -50);
    scene.add(this.back, this.back.target);
    this.night = 0;
    this.hour = 9;
    // a look of the picture may lead the sun its own way and light the city by its own hours (client/atmosphere.js):
    // path(h): [x, y, z] from what is lit to the light, m; nightAt(h): 0 by day … 1 deep in the night
    this.path = null;
    this.nightAt = null;
    // the lit windows of the city's buildings at night (each building keeps its own window repeat)
    const tex = nightWindows();
    this.mats = buildingMats;
    for (const m of buildingMats) {
      const t = tex.clone();
      t.needsUpdate = true;
      if (m.map) t.repeat.copy(m.map.repeat);
      m.emissiveMap = t;
      m.emissive = new THREE.Color(0xffd890);
      m.emissiveIntensity = 0;
      m.needsUpdate = true;
    }
    // the street lamps: one cloud of glows
    const pos = [];
    for (const l of [...W.lamps, ...(W.cities || []).slice(1).flatMap(c => c.lamps)]) pos.push(l.x - l.ox * 1.2, l.y + 5.8, l.z);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.lamps = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex, color: 0xffd08a, size: 7, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(this.lamps);
    // the stars
    const sp = [];
    for (let i = 0; i < 1400; i++) {
      const a = Math.random() * Math.PI * 2, e = Math.asin(0.08 + Math.random() * 0.92), r = 6000;
      sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.stars.frustumCulled = false;
    scene.add(this.stars);
    this.sky = new THREE.Color();
    this.sunCol = new THREE.Color();
    scene.add(skyDome());
    // the rain: streaks in a box round the camera, falling and wrapping
    this.rain = 0;
    this.lastT = 0;
    const N = 2600, P = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * 70, z = (Math.random() - 0.5) * 70, y = Math.random() * 44;
      P.set([x, y, z, x - 0.12, y - 1.15, z + 0.05], i * 6);
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(P, 3));
    this.drops = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xa9bccd, transparent: true, opacity: 0, depthWrite: false }));
    this.drops.frustumCulled = false;
    this.drops.visible = false;
    scene.add(this.drops);
    this.flash = 0;
  }
  // t: the server's time; focus: where the camera looks (the sun's shadows follow it)
  update(t, focus, cam) {
    const h = (this.hour = hourOf(t));
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
    const A = KEYS[i], B = KEYS[i + 1], k = (h - A[0]) / Math.max(0.001, B[0] - A[0]);
    this.sky.copy(A[1]).lerp(B[1], k);
    this.sunCol.copy(A[2]).lerp(B[2], k);
    let sunI = A[3] + (B[3] - A[3]) * k, skyI = (A[4] + (B[4] - A[4]) * k) * AMBIENT.fill;
    // the weather: a grey sky, less sun, lightning in a heavy rain
    const rain = (this.rain = rainAt(t));
    if (rain > 0) {
      const lum = this.sky.r * 0.3 + this.sky.g * 0.59 + this.sky.b * 0.11;
      this.sky.lerp(new THREE.Color(lum * 0.62, lum * 0.66, lum * 0.72), rain * 0.8);
      sunI *= 1 - 0.65 * rain;
      skyI *= 1 - 0.25 * rain;
      const ph = t * 1.5, fl = rain > 0.6 && frac(Math.sin(Math.floor(ph) * 311.7) * 43758.5453) < 0.03 ? 1 - frac(ph) : 0;
      this.flash = fl;
      if (fl > 0) {
        skyI += fl * 2.2;
        this.sky.lerp(new THREE.Color(0xdde6ff), fl * 0.55);
      }
    } else this.flash = 0;
    this.scene.background.copy(this.sky);
    this.scene.fog.color.copy(this.sky);
    this.sun.color.copy(this.sunCol);
    this.sun.intensity = sunI;
    if (this.hemi) {
      this.hemi.intensity = skyI;
      this.hemi.color.copy(this.sky).lerp(WHITE_SKY, skyWhiteAt(this.night));
    }
    // the sun goes round: east in the morning, high at noon, west in the evening; at night the moon stands opposite
    const day = h >= 5.5 && h <= 20.3, a = day ? ((h - 6) / 12) * Math.PI : ((h + 6) / 12) * Math.PI;
    const el = Math.max(0.25, Math.sin(a)), [dx, dy, dz] = this.path ? this.path(h) : [Math.cos(a) * 150, 60 + el * 120, 50];
    // The shadow map moves with the camera in whole texels of its own (across the light): the shadows' edges stood still
    // instead of crawling and rippling on the walls at every step
    const sc = this.sun.shadow.camera, tx = (sc.right - sc.left) / (this.sun.shadow.mapSize.x || 2048);
    const lz = _lz.set(dx, dy, dz).normalize(), lx = _lx.set(0, 1, 0).cross(lz).normalize(), ly = _ly.copy(lz).cross(lx);
    const fa = focus.x * lx.x + focus.z * lx.z, fb = focus.x * ly.x + focus.y * ly.y + focus.z * ly.z;
    const sa = Math.round(fa / tx) * tx - fa, sb = Math.round(fb / tx) * tx - fb;
    const fx = focus.x + lx.x * sa + ly.x * sb, fy = focus.y + ly.y * sb, fz = focus.z + lx.z * sa + ly.z * sb;
    this.sun.position.set(fx + dx, fy + dy, fz + dz);
    this.sun.target.position.set(fx, fy, fz);
    // the light from behind: opposite the sun across the focus, low over the horizon
    this.back.position.set(fx - dx, fy + Math.hypot(dx, dz) * Math.tan((LIGHT.back.el * Math.PI) / 180), fz - dz);
    this.back.target.position.set(fx, fy, fz);
    this.back.color.setHex(LIGHT.back.color);
    this.back.intensity = sunI * LIGHT.back.k;
    // the night: 0 by day, 1 deep in the night
    const n = this.nightAt ? this.nightAt(h) : h < 4.5 ? 1 : h < 6.5 ? 1 - (h - 4.5) / 2 : h < 18.8 ? 0 : h < 21 ? (h - 18.8) / 2.2 : 1;
    this.night = n;
    for (const m of this.mats) m.emissiveIntensity = n * 0.95;
    this.lamps.material.opacity = Math.min(1, n * 1.3);
    this.stars.material.opacity = Math.max(0, n - 0.2) * (1 - rain);
    if (cam) this.stars.position.set(cam.x, 0, cam.z);
    // the streaks of rain fall round the camera
    const dt = Math.max(0, Math.min(0.1, t - this.lastT));
    this.lastT = t;
    this.drops.visible = rain > 0.01 && !!cam;
    if (this.drops.visible) {
      this.drops.material.opacity = 0.18 + 0.32 * rain;
      this.drops.position.set(cam.x, cam.y - 22, cam.z);
      const P = this.drops.geometry.attributes.position, A = P.array, fall = 30 * dt, n = Math.floor((A.length / 6) * Math.min(1, 0.3 + rain));
      for (let i = 0; i < A.length / 6; i++) {
        const o = i * 6;
        if (i >= n) {
          A[o + 1] = A[o + 4] = -100; // fewer in a light rain
          continue;
        }
        let y = A[o + 1] - fall;
        if (y < 0) y += 44;
        A[o + 1] = y;
        A[o + 4] = y - 1.15;
      }
      P.needsUpdate = true;
    }
  }
  clock() {
    const h = Math.floor(this.hour), m = Math.floor((this.hour - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}${this.rain > 0.15 ? ' 🌧' : ''}`;
  }
}
