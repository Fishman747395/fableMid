// The game online on the page (?online): the WebSocket to the server, and the others as they are shown (their models,
// their arrows, their names and health over their heads, their sounds); for the developer, the numbers of the wire.
// The game itself is client/link.js (her keys, her game foreseen and put right, the others' past): this only shows it.
import * as THREE from 'three';
import { clone } from '../vendor/addons/utils/SkeletonUtils.js';
import { HERO, NET } from '../shared/config/core.js';
import { Link } from './link.js';
import { PROTOCOL } from '../shared/protocol.js';
import { HeroView } from './views.js';
import { ArcherFx } from './archer-fx.js';
import { WearFx } from './hero-wear.js';
import { playerKey, sessionToPlay } from './dev.js';
import { mapName } from './island.js';

// the others' names and health over their heads: m over the top of her head; further than `far` m they are not shown
const TAG = { up: 0.5, far: 80 };
const NUMBERS_EVERY = 1; // s: the wire's numbers are counted over this long
const KEEP_ALIVE = 1; // s between two words to the server from a timer (a hidden tab draws no frames)
const RELOAD = 2; // s after the line is lost (or she comes back to the tab) the page is loaded again
const PONG = /^\{"t":"p",/; // a ping back, as the server words it (server/net.js)
const SAY = {
  wait: 'Подключаюсь к серверу…',
  full: `Сервер полон: в комнате уже ${NET.players} игроков. Попробуй чуть позже (F5)`,
  idle: 'Ты долго ничего не нажимала, и место в комнате отдано другим. Возвращаю в игру…',
  protocol: 'Игра на сервере обновилась: обнови страницу (F5)',
  elsewhere: 'Ты вошла в игру на другой странице: здесь игра остановлена',
  closed: 'Связь с сервером потеряна. Возвращаю в игру…',
};

/** s as MM:SS. @param {number} s */
export const clockOf = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s) % 60).padStart(2, '0')}`;

export { onlineOnly, isOnline, isBot } from './which-game.js'; // (which game this page is: alone or online, a hand's or its own)
// «3 игрока»: the word's form by the number
const players = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'игрок' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'игрока' : 'игроков'}`;

// another player's model: the hero's of every class she may be online (NET.classes), a copy of its own (its bones move
// by her clips, not by hers), with its own paint (a see-through assassin must not make her see-through)
function modelsOf(hero) {
  return Object.fromEntries(NET.classes.filter(cls => hero[cls]).map(cls => {
    const g = hero[cls], root = clone(g.scene);
    root.traverse(o => o.isMesh && (o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone()));
    return [cls, { scene: root, animations: g.animations }];
  }));
}

export class Online {
  /** @param {import('../shared/sim.js').Sim} sim  her game (made the arena's) */
  constructor(sim) {
    this.inbox = []; // what came from the server since the last frame
    this.ws = null;
    this.link = new Link(sim, s => this.ws && this.ws.readyState === 1 && this.ws.send(s));
    /** The others' pictures, by their number: her model, her arrows (and what they added to the glow), her name and health, what of hers was heard. @type {Map<number, {hero:HeroView, fx:ArcherFx, added:any[], tag:HTMLElement, name:HTMLElement, fill:HTMLElement, heard:{told:number, struck:number}}>} */
    this.drawn = new Map();
    this.stage = null; // what the pictures go into (dress)
    this.counted = { t: -1, snaps: 0, fixes: 0, inB: 0, outB: 0 }; // the wire's numbers at the last count, and when (ms of the page's clock)
    this.shown = ''; // the developer's line of them
    this.p = new THREE.Vector3();
  }

  /**
   * To the server. A hidden tab draws no frames, and the server lets a page that says nothing for NET.quiet s go: so a
   * timer, which a browser still runs (once a second) in a hidden tab, keeps saying her keys and pings meanwhile. If
   * the line is lost all the same (the server restarted, the network), the page comes back by itself: it is loaded
   * again (online nothing of hers is kept on the page: nothing is lost) as soon as she looks at it.
   */
  connect() {
    const ws = (this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`));
    // (her first word: the tongue this page speaks, and who she is, her wallet's session or this browser's own key; her
    // level and task are kept by it: server/players.js. A server of another tongue turns her away: SAY.protocol)
    // (and the room she comes into: the map this page is on, and the portal she came through from the other, shared/map-ways.js)
    ws.onopen = () => this.link.say({ t: 'in', v: PROTOCOL, key: playerKey(), sid: sessionToPlay(), map: mapName(), at: new URLSearchParams(location.search).get('at') }); // (a guest is her key only: client/menu.js)
    // (her number is taken as it comes, not at the next frame: the page may be building the world for many seconds
    // more, and the timer's pings that keep her in the room meanwhile (NET.quiet) go only once she is in; waiting for
    // its first frame, a slow computer's page would be let go as silent and load itself again, and again)
    // (a ping back is taken as it comes, not at the next frame: a frame's wait, or a hidden tab's sleep, is no time of
    // the line; the rest waits for the frame)
    ws.onmessage = e => (this.link.id && !this.link.why && !PONG.test(e.data) ? this.inbox.push(e.data) : this.link.take(e.data));
    // (a hidden tab: its pings are not counted, and the server sends it no snapshots meanwhile: link.js hide)
    this.link.hide(document.hidden);
    addEventListener('visibilitychange', () => this.link.hide(document.hidden));
    // (let go because she came in from another page: not loaded again, or the two pages would push each other out for ever)
    ws.onclose = () => ((this.link.why ||= 'closed'), this.link.why !== 'elsewhere' && this.back());
    setInterval(() => this.link.flush(), KEEP_ALIVE * 1000);
  }

  // the page loaded again once she is there to see it (at once if she is; else when she comes back to the tab)
  back() {
    const go = () => setTimeout(() => location.reload(), RELOAD * 1000);
    if (document.visibilityState === 'visible') return void go();
    addEventListener('visibilitychange', () => document.visibilityState === 'visible' && go(), { once: true });
  }

  /** What the start screen says while she cannot play yet, or '' (she is in). */
  get wait() {
    return this.link.why ? SAY[this.link.why] || SAY.closed : this.link.id ? '' : SAY.wait;
  }

  /**
   * The others' pictures are made with what the page has built (the models, the glow, the graphics setting).
   * @param {{scene:any, glow:any, models:any, gfx:any, sound:any, hud:HTMLElement, net:HTMLElement | null, players:HTMLElement | null}} stage
   */
  dress(stage) {
    this.stage = stage;
  }

  /**
   * A model came after the game began (late-models.js): the others already drawn get their copy of it (those who
   * come later are made with it).
   * @param {string} cls @param g  the loaded glTF @param {boolean} fine  the detailed one
   */
  model(cls, g, fine) {
    for (const d of this.drawn.values()) {
      const mine = modelsOf({ [cls]: g })[cls];
      if (mine) d.hero.add(cls, mine, fine);
    }
  }

  /** Once a frame, before her steps: what came from the server (her game is put right by it). */
  receive() {
    for (const m of this.inbox) this.link.take(m);
    this.inbox.length = 0;
  }

  /** One step of her game by her keys. @param {import('../shared/sim.js').Input} inp */
  step(inp) {
    this.link.step(inp);
  }

  /**
   * Once a frame, after her steps: her keys go, and the others are drawn where they were NET.behind steps ago.
   * @param {number} dt  s of the frame @param camera @param {{x:number, z:number}} me  where she is
   */
  update(dt, camera, me) {
    const L = this.link, S = this.stage;
    L.flush();
    L.draw(dt);
    if (!S) return;
    for (const [id, o] of L.others) {
      let d = this.drawn.get(id);
      if (!d) {
        const hero = new HeroView(S.scene, modelsOf(S.models.hero), modelsOf(S.models.fine || {})), tag = document.createElement('div'), name = document.createElement('span'), bar = document.createElement('i'), fill = document.createElement('b');
        tag.className = 'tag';
        bar.append(fill);
        tag.append(name, bar);
        S.hud.append(tag);
        const had = new Set(S.glow.root.children), fx = new ArcherFx(S.glow.root, o.view, hero), added = S.glow.root.children.filter(c => !had.has(c));
        S.gfx.add(fx);
        const wear = new WearFx(S.scene, hero); // (what she wears shows on her, as on the heroine: her armour's glow, her weapon's colour)
        this.drawn.set(id, (d = { hero, fx, wear, added, tag, name, fill, heard: { told: o.view.told, struck: o.view.monsters.struck } }));
      }
      d.hero.update(o.view.hero, o.at, dt);
      d.fx.update(o.view, { x: o.at.x, y: d.hero.y, z: o.at.z, yaw: o.at.yaw }, dt, camera);
      const [armor, weapon] = o.wr || [0, 0];
      d.wear.update({ loot: { worn: [weapon ? { tier: weapon } : null, null, armor ? { tier: armor } : null] }, hero: o.view.hero }, { x: o.at.x, y: d.hero.y, z: o.at.z }, performance.now() / 1000, camera.position);
      S.sound.other(o.view, d.heard, me);
      // her name and health over her head (not behind the camera, not too far)
      const p = this.p.set(o.at.x, d.hero.y + HERO.h + TAG.up, o.at.z), far = Math.hypot(o.at.x - camera.position.x, o.at.z - camera.position.z);
      p.project(camera);
      d.tag.hidden = p.z > 1 || far > TAG.far;
      if (!d.tag.hidden) {
        // (just come or just risen, nothing hurts her for a while: said, or her arrows would seem to do nothing)
        // (her PvP on: a red sword and a red name, rivals.js stepPvp; the stream's bot: «бот», its shield: bot-guard.js)
        const h = o.view.hero, who = o.pv ? '⚔ ' + o.name : o.name, me = `${o.bot ? 'бот · ' : ''}${who} · ур. ${h.lvl || 1}`;
        const line = h.dead > 0 ? `${me} · повержен(а)` : h.aegis > 0 ? `${me} · неуязвим ещё ${clockOf(h.aegis)}` : h.safe > 0.1 ? `${me} · неуязвим(а) ${Math.ceil(h.safe)} с` : me; // (0.1: the standing peace of a walled town is no countdown, hope-wall.js keepSafe)
        if (d.name.textContent !== line) d.name.textContent = line;
        d.tag.classList.toggle('pvp', o.pv);
        d.tag.classList.toggle('bot', o.bot);
        d.tag.classList.toggle('aegis', h.aegis > 0);
        d.tag.style.transform = `translate(-50%, -100%) translate(${((p.x + 1) / 2) * innerWidth}px, ${((1 - p.y) / 2) * innerHeight}px)`;
        d.fill.style.width = `${Math.max(0, Math.min(100, (h.hp / o.max) * 100))}%`;
      }
    }
    // (one who has gone: her pictures go too)
    for (const [id, d] of this.drawn) {
      if (L.others.has(id)) continue;
      for (const R of d.hero.all) S.scene.remove(R.root);
      S.scene.remove(d.wear.aura);
      S.glow.root.remove(...d.added);
      d.tag.remove();
      this.drawn.delete(id);
    }
    this.count();
  }

  // the wire's numbers, for the developer (and the F8 log: rec), by the clock (a frame's dt is cut short after a long one)
  count() {
    const C = this.counted, s = this.link.stats, now = this.link.now(), secs = (now - C.t) / 1000;
    if (C.t >= 0 && secs < NUMBERS_EVERY) return;
    const per = k => Math.round((s[k] - C[k]) / secs), last = this.link.snaps.at(-1);
    // (for everyone, top left: how many play, and her ping)
    if (this.stage && this.stage.players && last) {
      this.stage.players.hidden = false;
      this.stage.players.textContent = `Онлайн: ${players(this.link.n || last.them.length + 1)} · пинг ${Math.round(s.rtt)} мс`;
    }
    this.shown = `онлайн · ${this.link.name} · пинг ${Math.round(s.rtt)} мс · снимков ${per('snaps')}/с · поправок ${per('fixes')}/с (наиб. ${s.fixMax.toFixed(2)} м) · ввод в очереди ${s.q} · ↓${(per('inB') / 1024).toFixed(1)} ↑${(per('outB') / 1024).toFixed(1)} КБ/с · игроков ${this.link.n} (рядом ${this.link.others.size}) · существ ${last ? last.all.size : 0}`;
    Object.assign(C, { t: now, snaps: s.snaps, fixes: s.fixes, inB: s.inB, outB: s.outB });
    if (this.stage && this.stage.net) this.stage.net.textContent = this.shown;
  }

  /** What of the wire goes into the F8 log's line a second (client/rec.js). */
  rec() {
    const s = this.link.stats;
    return { online: this.link.id, rtt: Math.round(s.rtt), ping: Math.round(s.ping), hidden: this.link.hidden, fixes: s.fixes, fixMax: +s.fixMax.toFixed(2), q: s.q, pending: this.link.pending.length, others: this.link.others.size };
  }
}
