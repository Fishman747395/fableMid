// The farm zone on the map of the world (M: client/world-map.js): where her auto-battle hunts (B: client/autobattle.js;
// what it does with the zone: shared/autobattle-zone.js). A marker brush paints it and an eraser rubs it out, as in a
// drawing app: «Кисть» or «Ластик» chosen in the bar at the map's top, the left button (a finger) held and moved over
// the map leaves a see-through stroke; with neither chosen the map is dragged as ever. «Стереть всё» takes the zone
// away (the auto-battle goes back to its usual life).
// The zone is a list of the brush's stamps, rounds in the world's metres (shared/farm-zone.js): a preference of this
// browser, a map each (the island, Росток...), kept in localStorage; never sent anywhere. The auto-battle is handed
// the list when a stroke ends (`onChange`). The page decides nothing here: it draws and keeps what was painted.
import { stamp, erase, readZone, packZone } from '../shared/farm-zone.js';
import { AUTOBATTLE } from '../shared/config/autobattle.js';
import { fromScreen, toScreen } from './world-map.js';
import { isTouch } from './phone.js';

// The tool's own numbers (the picture's): brush, eraser: px of their rounds on the screen (the world's metres by the
// map's zoom, within AUTOBATTLE.zone.r); the marker's colour, how much of the map shows through it, its rim
export const ZONE = { brush: 20, eraser: 26, fill: '#ffd21f', rim: '#5a3a00', alpha: 0.42, key: 'gtamidfable.zone.' };
const K = AUTOBATTLE.zone;
const PH = isTouch(); // (a phone: a finger paints, the bar is one short row: its screen is 390 px high)
const SAY = {
  title: 'Зона фарма автобоя', brush: 'Кисть', eraser: 'Ластик', clear: 'Стереть всё',
  none: 'Закрась кистью, где автобою охотиться: он будет только там, без заданий',
  some: PH ? 'Автобой охотится только в закрашенном, без заданий и переездов' : 'Автобой (B) охотится только в закрашенном, без заданий и переездов',
  paint: PH ? 'Веди пальцем по карте; двумя — масштаб' : 'Веди с зажатой кнопкой по карте',
};
const BAR = `position:fixed;left:50%;top:${PH ? 6 : 10}px;transform:translateX(-50%);z-index:25;display:flex;flex-wrap:wrap;gap:${PH ? '4px 8px' : '8px'};align-items:center;justify-content:center;width:max-content;max-width:${PH ? 'calc(100vw - 150px)' : '94vw'};padding:${PH ? '6px 10px' : '8px 12px'};border-radius:12px;background:#0b1622e6;color:#fff;font:600 14px system-ui,sans-serif;pointer-events:auto;user-select:none;-webkit-user-select:none`;
const BTN = 'min-height:36px;padding:6px 14px;border-radius:9px;border:2px solid #fff5;background:#1d2c3d;color:#fff;font:inherit;cursor:pointer;touch-action:manipulation';

/** This browser's store, or a stand-in that keeps nothing (a private window that refuses it). */
const safe = store => ({
  get: k => {
    try {
      return store.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      store.setItem(k, v);
    } catch {
      /* (not kept: the zone lives until the page is shut) */
    }
  },
});

export class MapZone {
  /**
   * @param {import('./world-map.js').WorldMap} map  the map it is painted on @param {string} name  the game's map ('island', 'noob'...)
   * @param {{getItem:(k:string) => string | null, setItem:(k:string, v:string) => void}} [store]
   */
  constructor(map, name, store = globalThis.localStorage) {
    this.map = map;
    this.key = ZONE.key + name;
    this.store = safe(store);
    /** The zone: the brush's stamps, m. @type {import('../shared/farm-zone.js').Stamp[]} */
    this.stamps = this.load();
    /** @type {'' | 'brush' | 'eraser'} the tool chosen ('': the map is dragged) */
    this.tool = '';
    this.down = false; // a stroke is being made
    this.dirty = false; // the stroke has changed the zone
    /** @type {{x:number, z:number} | null} where the stroke was last, in the world */
    this.last = null;
    /** The zone has changed (a stroke ended, all rubbed out): the auto-battle takes it. @type {((stamps:import('../shared/farm-zone.js').Stamp[]) => void) | null} */
    this.onChange = null;
    /** @type {any} a canvas of its own the zone is painted on, then laid see-through over the map */
    this.ink = null;
    this.build();
    map.zone = this;
  }

  load() {
    try {
      return readZone(JSON.parse(this.store.get(this.key) || '[]'));
    } catch {
      return []; // (a spoiled record: no zone)
    }
  }
  /** The zone is kept, and the auto-battle told. */
  commit() {
    this.dirty = false;
    this.store.set(this.key, JSON.stringify(packZone(this.stamps)));
    this.onChange?.(this.stamps);
    this.words();
  }

  // the bar at the map's top: the two tools and «Стереть всё»
  build() {
    const make = (tag, css, text) => {
      const el = document.createElement(tag);
      el.style.cssText = css;
      el.textContent = text;
      return el;
    };
    this.bar = make('div', BAR, '');
    this.bar.id = 'zoneBar';
    this.bar.hidden = true;
    this.title = make('span', 'opacity:.85', SAY.title);
    this.hint = make('span', 'flex-basis:100%;text-align:center;font-weight:500;font-size:12px;opacity:.8', '');
    /** @type {Record<string, any>} */
    this.keys = {};
    if (!PH) this.bar.append(this.title); // (a phone: the buttons' own words say it, with the line under them)
    for (const k of /** @type {const} */ (['brush', 'eraser', 'clear'])) {
      const b = (this.keys[k] = make('button', BTN, SAY[k]));
      b.type = 'button';
      b.addEventListener('click', () => (k === 'clear' ? this.clear() : this.pick(k)));
      this.bar.append(b);
    }
    this.bar.append(this.hint);
    document.body.append(this.bar);
    this.words();
  }
  // the bar as the tool and the zone are now
  words() {
    for (const k of ['brush', 'eraser']) (this.keys[k].style.background = this.tool === k ? '#c98a00' : '#1d2c3d'), (this.keys[k].style.borderColor = this.tool === k ? '#ffe9a8' : '#fff5');
    this.keys.clear.style.opacity = this.stamps.length ? '1' : '.45';
    this.hint.textContent = this.tool ? SAY.paint : this.stamps.length ? SAY.some : SAY.none;
  }

  /** A tool chosen (again: let go, the map is dragged). @param {'brush' | 'eraser'} tool */
  pick(tool) {
    this.release();
    this.tool = this.tool === tool ? '' : tool;
    this.words();
  }
  /** «Стереть всё»: no zone. */
  clear() {
    this.release();
    if (!this.stamps.length) return;
    this.stamps = [];
    this.commit();
  }

  /** The map opened or shut (shut: the stroke ends, the tool is let go). */
  shown(open) {
    if (!open) this.release(), (this.tool = ''), this.words();
    this.bar.hidden = !open;
  }

  /** The left button (a finger) pressed on the map at a point of the screen. False: no tool, the map is dragged. */
  press(x, y) {
    if (!this.tool) return false;
    this.down = true;
    this.last = null;
    this.dab(x, y);
    return true;
  }
  /** The cursor moved to a point of the screen. False: no stroke is being made. */
  move(x, y) {
    if (!this.down) return false;
    this.dab(x, y);
    return true;
  }
  /** The button let go: the stroke ends; a zone it has changed is kept. */
  release() {
    this.down = false;
    this.last = null;
    if (this.dirty) this.commit();
  }

  // m of the tool's round at the map's zoom now
  get r() {
    const px = this.tool === 'eraser' ? ZONE.eraser : ZONE.brush;
    return Math.min(K.r[1], Math.max(K.r[0], px / this.map.view.s));
  }
  // the tool at a point of the screen, and along the way from where the stroke was last (a quick hand leaves no gaps)
  dab(x, y) {
    const [gx, gz] = fromScreen(this.map.view, x, y), r = this.r, from = this.last || { x: gx, z: gz };
    const n = Math.max(1, Math.ceil(Math.hypot(gx - from.x, gz - from.z) / (r * K.thin)));
    for (let i = 1; i <= n; i++) {
      const px = from.x + ((gx - from.x) * i) / n, pz = from.z + ((gz - from.z) * i) / n;
      if (this.tool === 'eraser' ? erase(this.stamps, px, pz, r) : stamp(this.stamps, px, pz, r)) this.dirty = true;
    }
    this.last = { x: gx, z: gz };
  }

  /**
   * The zone on the map's canvas: one see-through patch (painted whole on a canvas of its own, so that strokes over
   * each other are no darker), a rim round it; and the tool's round at the cursor. @param g  the map's 2D context
   * @param {{cx:number, cz:number, s:number, w:number, h:number}} v  the map's view @param {number} ratio  device px a px
   */
  draw(g, v, ratio) {
    if (this.stamps.length) {
      const ink = (this.ink ||= document.createElement('canvas')), W = Math.round(v.w * ratio), H = Math.round(v.h * ratio);
      if (ink.width !== W || ink.height !== H) (ink.width = W), (ink.height = H);
      const c = ink.getContext('2d');
      if (c) {
        c.setTransform(ratio, 0, 0, ratio, 0, 0);
        c.clearRect(0, 0, v.w, v.h);
        const path = grow => {
          c.beginPath();
          for (const s of this.stamps) {
            const [sx, sy] = toScreen(v, s.x, s.z), r = s.r * v.s + grow;
            if (sx + r < 0 || sy + r < 0 || sx - r > v.w || sy - r > v.h) continue;
            c.moveTo(sx + r, sy);
            c.arc(sx, sy, r, 0, Math.PI * 2);
          }
        };
        // (the rim: every round a little wider in the rim's colour, then the rounds themselves over it)
        path(2.5);
        c.fillStyle = ZONE.rim;
        c.fill();
        path(0);
        c.fillStyle = ZONE.fill;
        c.fill();
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalAlpha = ZONE.alpha;
        g.drawImage(ink, 0, 0);
        g.restore();
      }
    }
    const m = this.map.mouse;
    if (this.tool && m) {
      g.beginPath();
      g.arc(m.x, m.y, this.r * v.s, 0, Math.PI * 2);
      g.lineWidth = 2;
      g.strokeStyle = this.tool === 'eraser' ? '#fff' : ZONE.fill;
      g.setLineDash(this.tool === 'eraser' ? [6, 5] : []);
      g.stroke();
      g.setLineDash([]);
    }
  }
}
