// A talk as a little film on the game's engine, as in GTA San Andreas (LORE.md «Как показывать»): the camera leaves
// her back, black bars come in at the top and the bottom, the camera shows the two of them standing face to face, the
// line and its speaker's name at the bottom; Enter: the next line, Esc: the end of the talk; then the bars go and the
// camera comes back behind her, and she plays on.
// The shots are worked out from the two bodies (her place as she is drawn, his spot: npc-view.js) and the map: first
// the two of them side by side, then over the shoulder of the one who listens at the one who speaks (or nearer on the
// one who speaks, when he speaks again), a cut on each line and a slow drift within it, all from one side of the line
// between them (the film's rule of 180 degrees: the two never swap sides on the screen), the side with more room; a
// shot that would stand in a wall is drawn in to where the wall is not (camera.js freeBehind, as the follow camera).
// While it plays her keys are not sent to the Sim (game.js steps it with nothing pressed: `on`) and the HUD's lines are
// hidden (<body data-scene>: index.html). It builds nothing in the scene: the bars and the words are the page's own
// elements, the elder's model is in the scene from the start (npc-view.js); the camera only moves.
// The browser frees the mouse on Esc and the game stands then, as on every Esc (game.js): the talk ends with it.
// A film of no person (the opening film: client/intro.js) is played the same way, its lines each with a shot of its
// own worked out by the one who plays it (`shot`: the camera drifts from `from` to `to` looking at `at`), and a line
// may have no speaker's name (the narrator's).
// A talk may end in a question (the elder's ways at the change of class: client/spec-view.js): its last line stays
// until she answers with one of its keys (1, 2: the answer is given to `ask.pick`) or ends the talk with Esc.
import * as THREE from 'three';
import { CAM, freeBehind } from './camera.js';
import { isTouch } from './phone.js';

// The film's numbers (the picture's: the Sim knows nothing of them; the bars' height is index.html's, .bar)
export const FILM = {
  in: 0.8, // s: the bars come in and the camera goes from behind her to the first shot
  out: 0.8, // s: the bars go and the camera comes back behind her
  line: { each: 3, per: 0.045 }, // s a line stays: this, and this more for each letter (Enter: the next at once)
  head: { her: 1.55, npc: 1.68 }, // m over the feet: where each face is
  drift: 8, // s: a shot's slow drift is over in this time (eased)
  // the two of them side by side: `back` m out from the middle between them, and `per` m more for each m between them;
  // `up` m over their feet, looking at `look` m; `slide` m the camera drifts along the line between them
  two: { back: 2.4, per: 0.9, up: 1.45, look: 1.25, fov: 42, slide: 0.6 },
  // over the shoulder of the one who listens: `back` m behind him, `side` m out to the film's side, `up` m over his
  // face; it looks at the face of the one who speaks, `aim` m to the side (so that he stands off the middle, his
  // listener's shoulder on the other side of the picture); `push` m the camera drifts in
  over: { back: 1.45, side: 0.7, up: 0.12, aim: 0.3, fov: 38, push: 0.3 },
  // nearer on the one who speaks: `dist` m in front of him (no nearer than `keep` m to the one who listens), `side` m out
  close: { dist: 1.7, keep: 0.6, side: 0.55, fov: 32, push: 0.25 },
};
const HINT = isTouch() ? 'Нажми на экран — дальше · ☰ — закончить разговор' : 'Enter — дальше · Esc — закончить разговор'; // (a phone: client/touch.js)
/** @typedef {{x:number, y:number, z:number}} P @typedef {{from:P, to:P, at:P, fov:number}} Shot  a film's shot: the camera drifts from `from` to `to`, looking at `at` */

const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const UP = new THREE.Vector3(0, 1, 0), M4 = new THREE.Matrix4(), EYE = new THREE.Vector3(), LOOK = new THREE.Vector3(), WAY = new THREE.Vector3();
const pose = () => ({ pos: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 60 });
const copyPose = (to, camera) => (to.pos.copy(camera.position), to.q.copy(camera.quaternion), (to.fov = camera.fov));

export class TalkScene {
  /** @param W  the map (the shots keep out of its walls) @param camera  the three.js camera */
  constructor(W, camera) {
    this.W = W;
    this.camera = camera;
    this.phase = ''; // '', 'in' (the bars come in), 'talk', 'out' (the bars go)
    this.t = 0; // s into the phase
    this.lines = []; // [{who: 'her' | a person's key, name, text, shot?: Shot}]
    this.hint = HINT; // the keys' line under each line
    this.i = 0; // the line said now
    this.left = 0; // s it stays
    this.npc = null; // the one she talks to: {key, x, y, z} (none: a film, its lines' own shots)
    this.ask = null; // the question its last line asks: {hint, keys, pick(i)} (none: a talk of lines only)
    this.swallow = ''; // the key that answered it: the game must not take it too (1 and 2 are her spells' keys: client/game.js)
    this.side = 0; // the film's side of the line from her to him: 1 her left as she faces him, -1 her right (0: not chosen yet)
    this.shot = ''; // the shot of the line: 'two', 'over', 'close'
    this.shotT = 0; // s into it
    this.start = pose(); // the camera as the talk began (the bars come in from there)
    this.last = pose(); // the talk's camera in the last frame (the bars go from there)
    this.pose = pose(); // a shot worked out, or the follow camera's place as the bars go
    this.k = 0; // how far the bars are in, 0..1
    this.el = { top: document.getElementById('barTop'), bottom: document.getElementById('barBottom'), line: document.getElementById('talk') };
    this.drawn = { k: -1, html: null }; // what is on the page (it is touched only when it changes)
    addEventListener('keydown', e => this.key(e.code, e.repeat));
  }

  /** The talk holds her keys (the Sim is stepped with nothing pressed) and the camera (the follow camera is not asked). */
  get on() {
    return this.phase === 'in' || this.phase === 'talk';
  }
  /** Who speaks now (a person's key, 'her'), or null. */
  get speaker() {
    return this.phase === 'talk' && this.lines[this.i] ? this.lines[this.i].who : null;
  }

  /**
   * A talk begins: the camera goes from where it is now.
   * @param {{who:string, name:string, text:string}[]} lines @param {{key:string, x:number, y:number, z:number}} npc  the one she talks to
   * @param {{hint:string, keys:string[], pick:(i:number) => void} | null} [ask]  the question of the last line: its keys' line, its keys (one an answer), what an answer does
   */
  play(lines, npc, ask = null) {
    if (!lines.length || !npc) return;
    this.begin(lines, npc, HINT);
    this.ask = ask;
  }
  /** The last line asks, and is said now. */
  get asking() {
    return !!this.ask && this.phase === 'talk' && this.i === this.lines.length - 1;
  }
  /**
   * A film begins: each line with its shot. @param {{who:string, name:string, text:string, shot:Shot}[]} lines
   * @param {string} hint  the keys' line under each line
   */
  film(lines, hint) {
    if (lines.length && lines.every(L => L.shot)) this.begin(lines, null, hint);
  }
  begin(lines, npc, hint) {
    Object.assign(this, { lines, npc, hint, i: 0, phase: 'in', t: 0, side: 0, ask: null });
    copyPose(this.start, this.camera);
    this.say();
  }
  /** Enter: the next line (after the last one: the end). Not while the bars come in: no line is shown yet. */
  next() {
    if (this.phase !== 'talk') return;
    if (this.i < this.lines.length - 1) (this.i++, this.say());
    else this.end();
  }
  /** Esc, or the last line said: the bars go and the camera comes back behind her. */
  end() {
    if (this.on) (this.phase = 'out'), (this.t = 0);
  }
  /** At once: the game stands (the mouse is freed), or she has fallen. */
  stop() {
    this.phase = '';
  }
  key(code, repeat) {
    const answer = this.asking && !repeat ? this.ask.keys.indexOf(code) : -1;
    if (answer >= 0) (this.ask.pick(answer), (this.swallow = code), this.end());
    else if (code === 'Enter' && !repeat && !this.asking) this.next(); // (a question is answered, never passed by)
    else if (code === 'Escape') this.end();
  }

  // the line now: its while, its shot (a cut)
  say() {
    const L = this.lines[this.i], was = this.i > 0 ? this.lines[this.i - 1] : null;
    this.left = FILM.line.each + FILM.line.per * L.text.length;
    // the first line: the two of them; the one who speaks changes: over the shoulder of the one who listens; the same
    // one speaks on: nearer on him, and back over the shoulder the next time
    this.shot = L.shot ? 'film' : !was ? 'two' : was.who !== L.who || this.shot !== 'over' ? 'over' : 'close';
    this.shotT = 0;
    window.REC?.note('разговор', `${L.name || '—'}: ${L.text}`); // (the F8 log)
  }

  /**
   * The shot `kind` on the film's side `side`, `t` s into it, `speaker` speaking: into this.pose. Her place as she is
   * drawn; his, the Sim's. @returns {number}  how much of the shot's way from what it looks at is free of walls (1: all)
   */
  frame(kind, side, t, speaker, her) {
    const n = this.npc || her, F = FILM, d = Math.max(0.5, Math.hypot(n.x - her.x, n.z - her.z)); // (a film has no one she talks to: its shots are its lines')
    const ux = (n.x - her.x) / d, uz = (n.z - her.z) / d, sx = uz * side, sz = -ux * side; // (from her to him; the film's side)
    const drift = smooth(t / F.drift), hers = speaker === 'her';
    const A = hers ? n : her, B = hers ? her : n, dir = hers ? -1 : 1; // the one who listens, the one who speaks; the way from A to B along u
    const head = p => p.y + (p === her ? F.head.her : F.head.npc);
    let fov;
    if (kind === 'film') {
      const S = this.lines[this.i].shot;
      EYE.set(S.from.x + (S.to.x - S.from.x) * drift, S.from.y + (S.to.y - S.from.y) * drift, S.from.z + (S.to.z - S.from.z) * drift);
      LOOK.set(S.at.x, S.at.y, S.at.z);
      fov = S.fov;
    } else if (kind === 'two') {
      const S = F.two, out = S.back + d * S.per, slide = (drift - 0.5) * S.slide, y = (her.y + n.y) / 2;
      EYE.set((her.x + n.x) / 2 + sx * out + ux * slide, y + S.up, (her.z + n.z) / 2 + sz * out + uz * slide);
      LOOK.set((her.x + n.x) / 2, y + S.look, (her.z + n.z) / 2);
      fov = S.fov;
    } else if (kind === 'over') {
      const S = F.over, back = S.back - drift * S.push;
      EYE.set(A.x - ux * dir * back + sx * S.side, head(A) + S.up, A.z - uz * dir * back + sz * S.side);
      LOOK.set(B.x + sx * S.aim, head(B) - 0.08, B.z + sz * S.aim);
      fov = S.fov;
    } else {
      const S = F.close, dist = Math.max(0.8, Math.min(S.dist, d - S.keep) - drift * S.push);
      EYE.set(B.x - ux * dir * dist + sx * S.side, head(B), B.z - uz * dir * dist + sz * S.side);
      LOOK.set(B.x, head(B) - 0.05, B.z);
      fov = S.fov;
    }
    // never in a wall: drawn in along the way from what it looks at, as the follow camera is (camera.js); a film's
    // shot looks at things kilometres off (МИД's spire), and is put where it is free by the one who made it (intro.js)
    WAY.subVectors(EYE, LOOK);
    const want = WAY.length();
    WAY.divideScalar(want);
    const free = kind === 'film' ? want : Math.max(CAM.near, freeBehind(this.W, LOOK, WAY, want + CAM.wall) - CAM.wall);
    if (free < want) EYE.copy(LOOK).addScaledVector(WAY, free);
    EYE.y = Math.max(EYE.y, this.W.surfaceAt(EYE.x, EYE.z) + CAM.floor);
    this.pose.pos.copy(EYE);
    this.pose.q.setFromRotationMatrix(M4.lookAt(EYE, LOOK, UP));
    this.pose.fov = fov;
    return Math.min(1, free / want);
  }

  /**
   * Every frame, after the follow camera (it is asked only when the talk does not hold the camera: !on).
   * @param dt  s of the frame @param {import('./camera.js').FollowCam} cam  the follow camera
   * @param {{x:number, y:number, z:number, yaw:number}} her  where she is drawn
   * @param {boolean} playing  the game is played (the mouse is the game's) and she stands
   */
  update(dt, cam, her, playing) {
    const camera = this.camera;
    if (this.phase && !playing) this.stop();
    if (this.phase) this.t += dt;
    if (this.phase === 'in' && this.t >= FILM.in) (this.phase = 'talk'), (this.t = 0);
    else if (this.phase === 'talk') {
      this.shotT += dt;
      if ((this.left -= dt) <= 0 && !this.asking) this.next();
    } else if (this.phase === 'out' && this.t >= FILM.out) this.phase = '';
    if (this.on) {
      // the film's side: where the shots have more room (once, as it begins)
      if (!this.side && this.npc) this.side = ['two', 'over', 'close'].reduce((sum, k) => sum + this.frame(k, 1, 0, 'npc', her) - this.frame(k, -1, 0, 'npc', her), 0) >= 0 ? 1 : -1;
      const coming = this.phase === 'in', k = coming ? smooth(this.t / FILM.in) : 1;
      this.frame(coming ? (this.npc ? 'two' : 'film') : this.shot, this.side, coming ? 0 : this.shotT, this.speaker, her);
      this.put(camera, this.start, this.pose, k);
      copyPose(this.last, camera);
      this.k = k;
      // as it ends the follow camera comes back behind her, where she faces him
      cam.yaw = her.yaw;
      cam.pitch = CAM.pitch.rest;
    } else if (this.phase === 'out') {
      // from the talk's last shot to the follow camera, just put behind her
      const k = smooth(this.t / FILM.out);
      copyPose(this.pose, camera);
      this.put(camera, this.last, this.pose, k);
      this.k = 1 - k;
    } else this.k = 0;
    this.show();
  }

  // the camera k of the way from a to b
  put(camera, a, b, k) {
    camera.position.lerpVectors(a.pos, b.pos, k);
    camera.quaternion.slerpQuaternions(a.q, b.q, k);
    const fov = a.fov + (b.fov - a.fov) * k;
    if (Math.abs(camera.fov - fov) > 1e-3) (camera.fov = fov), camera.updateProjectionMatrix();
  }

  // the bars, the line, the HUD hidden: the page is touched only when something changes
  show() {
    const D = this.drawn, k = Math.round(this.k * 1000) / 1000;
    if (k !== D.k) {
      D.k = k;
      for (const bar of [this.el.top, this.el.bottom]) (bar.hidden = k === 0), (bar.style.transform = `scaleY(${k})`);
      if (k === 0) delete document.body.dataset.scene;
      else document.body.dataset.scene = '1';
    }
    const L = this.phase === 'talk' && this.lines[this.i], html = L ? `${L.name ? `<b>${L.name}</b>` : ''}${L.text}<i>${this.asking ? this.ask.hint : this.hint}</i>` : '';
    if (html !== D.html) (D.html = html), (this.el.line.innerHTML = html), (this.el.line.hidden = !html);
  }
}
