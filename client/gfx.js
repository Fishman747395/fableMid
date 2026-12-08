// The graphics settings.
// Four presets; the world is the same for everybody (the server's), only how much of it is drawn and how finely changes:
// the resolution, the shadows, how far one sees (the fog), how far the cities' detail and the plants are drawn, how many trees,
// whether the real cities wear their pictures (pics: client/real-city-pics.js — off, a city is painted by its shaders alone),
// whether the far trees are the old plain ones (plainTrees: client/trees.js — a stem with a blob, a block changing at once).
// whether the neon city's walls wear their dress (dress: client/city-dress.js — its units, balconies, pipes and cables, a quarter
// of a million triangles on Hope's main street).
// The first time the game picks by the video card and then checks the frame rate for a few seconds, a step down if it is low.
// The choice lives in this browser (localStorage); the panel is on the start / pause screen.
import { LIGHT } from './daynight.js';
import { FramePace, PACES } from './frame-pace.js';
import { PHONE, isTouch } from './phone.js';

const KEY = 'gtamid.gfx', AUTO = 'gtamid.gfx.auto', FPSK = 'gtamid.fps', PACEK = 'gtamid.pace';
export const PRESETS = {
  low: { name: 'Низкие', pixel: 0.6, shadows: false, shadowMap: 1024, fog: 0.72, detailR: 230, drawR: 750, trees: 0.35, vegR: 330, grassR: 0, grass: 0, pics: false, plainTrees: true, dress: false },
  mid: { name: 'Средние', pixel: 0.85, shadows: true, shadowMap: 1024, fog: 0.88, detailR: 330, drawR: 1050, trees: 0.7, vegR: 480, grassR: 150, grass: 0.6, pics: true, dress: true },
  high: { name: 'Высокие', pixel: 1, shadows: true, shadowMap: 2048, fog: 1, detailR: 430, drawR: 1450, trees: 1, vegR: 650, grassR: 240, grass: 1, pics: true, dress: true },
  ultra: { name: 'Ультра', pixel: 1.25, shadows: true, shadowMap: 4096, fog: 1.25, detailR: 600, drawR: 2100, trees: 1, vegR: 850, grassR: 380, grass: 1.4, pics: true, dress: true },
};
const ORDER = ['low', 'mid', 'high', 'ultra'];
const get = k => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {}
};

// a first guess by the video card: built-in ones and software rendering get less
function guess(renderer) {
  if (isTouch()) return 'low'; // (a phone: its video card shares the battery and the heat with everything else)
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return 'low';
    if (/intel|mali|adreno|powervr|apple gpu|uhd|iris/i.test(name)) return 'mid';
    if (/rtx|radeon rx|rx \d{4}|gtx 1[06-9]|gtx 16|arc a/i.test(name)) return 'high';
    return 'mid';
  } catch {
    return 'mid';
  }
}

/** The preset this browser begins with: the one it kept, else a guess by its video card (the look follows it: look.js). */
export function firstGfx(renderer) {
  const saved = get(KEY);
  return Object.hasOwn(PRESETS, saved || '') ? /** @type {string} */ (saved) : guess(renderer);
}

export class Gfx {
  constructor(renderer, sun) {
    this.renderer = renderer;
    this.sun = sun;
    const saved = get(KEY);
    this.key = firstGfx(renderer);
    this.auto = !PRESETS[saved] && get(AUTO) !== 'done';
    this.showFps = get(FPSK) === '1';
    this.pace = new FramePace(Number(get(PACEK)) || 1); // «Кадры»: drawn in every n-th refresh (client/frame-pace.js)
    this.paced = false; // (the panel painted again once the screen's rate is known: its buttons say frames a second)
    this.targets = []; // things that take the settings: {setQuality(q)}
    this.fps = 60;
    this.frames = 0;
    this.t0 = performance.now();
    this.playT = 0;
    this.samples = [];
    this.fpsBox = document.createElement('div');
    this.fpsBox.id = 'fpsbox';
    // (its place is index.html's #fpsbox: top left, under the online lines when she plays online)
    this.fpsBox.style.cssText = 'position:fixed;z-index:30;font:700 12px system-ui;color:#9dff9d;background:rgba(0,0,0,.55);padding:2px 6px;border-radius:6px;pointer-events:none';
    this.fpsLine = this.fpsBox.appendChild(document.createElement('div'));
    this.noteLine = this.fpsBox.appendChild(document.createElement('div')); // a line under it (how many are online: client/online-count.js)
    this.fpsBox.style.display = this.showFps ? 'block' : 'none';
    document.body.appendChild(this.fpsBox);
  }
  get q() {
    return PRESETS[this.key];
  }
  add(t) {
    this.targets.push(t);
    t.setQuality(this.q);
  }
  apply() {
    const q = this.q, r = this.renderer;
    r.setPixelRatio(Math.min(isTouch() ? PHONE.ratio : 2, (window.devicePixelRatio || 1) * q.pixel));
    r.setSize(innerWidth, innerHeight);
    r.shadowMap.enabled = q.shadows;
    this.sun.castShadow = q.shadows;
    // The push along the normal against the shadow acne: about a texel and a half of this map (160 m across)
    const sc = this.sun.shadow.camera;
    const texel = (sc.right - sc.left) / q.shadowMap; // m
    this.sun.shadow.normalBias = texel * 1.5;
    // (at most 3 texels: the 17 samples of the PCF filter stand too far apart beyond that and the edge breaks into bands)
    this.sun.shadow.radius = Math.max(1, Math.min(3, LIGHT.shadowSoft / texel));
    if (this.sun.shadow.mapSize.x !== q.shadowMap) {
      this.sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
    }
    // the materials have to be compiled again with or without the shadows
    r.shadowMap.needsUpdate = true;
    for (const t of this.targets) t.setQuality(q);
    if (this.onChange) this.onChange(q);
  }
  pick(k, manual = true) {
    if (!PRESETS[k]) return;
    this.key = k;
    if (manual) {
      set(KEY, k);
      set(AUTO, 'done');
      this.auto = false;
    }
    this.apply();
    this.paint();
  }
  setNote(text) {
    this.noteLine.textContent = text;
  }
  // every frame: the counter; the first time in the game, a look at the frame rate (a step down when it is too low)
  frame(playing, dt) {
    this.frames++;
    const now = performance.now();
    if (now - this.t0 >= 500) {
      this.fps = (this.frames * 1000) / (now - this.t0);
      this.frames = 0;
      this.t0 = now;
      if (this.showFps) this.fpsLine.textContent = `${Math.round(this.fps)} FPS · ${this.q.name}`;
      if (!this.paced && this.pace.refresh) (this.paced = true), this.paint();
      if (this.auto && playing) {
        this.playT += 0.5;
        if (this.playT > 4) this.samples.push(this.fps);
        if (this.samples.length >= 8) {
          const avg = this.samples.reduce((a, b) => a + b, 0) / this.samples.length, i = ORDER.indexOf(this.key);
          this.samples = [];
          if (avg < 28 && i > 0) {
            this.key = ORDER[i - 1];
            this.apply();
            this.paint();
            if (this.onAuto) this.onAuto(this.q.name, Math.round(avg));
            this.playT = 2; // look again at the new level
          } else {
            this.auto = false;
            set(AUTO, 'done');
            set(KEY, this.key);
          }
        }
      }
    }
    void dt;
  }
  // the panel on the start / pause screen
  mount(el) {
    this.el = el;
    this.paint();
  }
  paint() {
    if (!this.el) return;
    const el = this.el;
    el.innerHTML = '<span>⚙ Графика:</span>' + ORDER.map(k => `<button data-k="${k}" class="${k === this.key ? 'on' : ''}">${PRESETS[k].name}</button>`).join('') +
      `<label><input type="checkbox" ${this.showFps ? 'checked' : ''}> FPS</label>` +
      '<span class="pace">Кадры:</span>' + PACES.map(e => `<button data-p="${e}" class="${e === this.pace.every ? 'on' : ''}">${paceName(this.pace, e)}</button>`).join('');
    for (const b of el.querySelectorAll('button[data-p]'))
      b.onclick = e => {
        e.stopPropagation();
        this.pace.every = Number(b.dataset.p);
        set(PACEK, b.dataset.p);
        this.paint();
      };
    for (const b of el.querySelectorAll('button[data-k]'))
      b.onclick = e => {
        e.stopPropagation();
        this.pick(b.dataset.k);
      };
    const cb = el.querySelector('input');
    cb.onclick = e => e.stopPropagation();
    el.querySelector('label').onclick = e => e.stopPropagation();
    cb.onchange = () => {
      this.showFps = cb.checked;
      set(FPSK, cb.checked ? '1' : '0');
      this.fpsBox.style.display = cb.checked ? 'block' : 'none';
    };
  }
}
// a button of «Кадры»: frames a second at the screen's measured rate («все»: every refresh)
const paceName = (pace, every) => {
  const r = Math.round(pace.rate(every));
  return every === 1 ? (r ? `все (${r})` : 'все') : r ? String(r) : `1/${every}`;
};
