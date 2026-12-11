// The village of Hope alive, drawn: its other would-be heroes, its notice board and its signpost (shared/hope-village.js
// says where each of them is at a step, and what the signs say; config/village.js its numbers).
//   the people   her own classes' models (client/views.js HERO_MODELS: rigged, with the clips idle, walk, attack),
//                cloned: they share her models' materials, so no shader is built for them. Each plays the clip of
//                what she does (walking at her own pace, the clip as fast as her feet go; at a dummy, her blow over
//                and over); one in a house is not drawn. They are no bodies of the Sim: she walks through them, so
//                the one she is about to walk into steps aside (the picture's alone: nothing is decided by it).
//                Skinned, they are never culled by the camera (the box of the rest pose is not where a clip puts
//                them): they are drawn from the first frame, and hidden whole when she is far from the village.
//   the signs    plain shapes of wood with pictures of words: the board's notices, the signpost's arms (the names
//                of the places each road leads to, and how far). Words through i18n: an English player reads English.
import * as THREE from 'three';
import { clone } from '../vendor/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { HERO } from '../shared/config/core.js';
import { HOPE } from '../shared/config/village.js';
import { hopefulsOf, hopefulAt } from '../shared/hope-hopefuls.js';
import { t as tr } from './i18n.js';
import { stream } from './stream-loader.js';

// The picture's numbers. far: m from the village's middle past which nobody of it is drawn (but in the first `warm`
// frames of the game: so their pictures and shaders go to the video card as the game begins); see: m from her past
// which one of them is not drawn (some fifteen pixels tall); shade: m within which one casts a shadow; turn: a second, how fast
// one turns to where she goes; fade: s a clip blends into the next; aside: m, the one she is about to walk into steps
// this far from her (`ease` a second); blow: her blow's clip at a dummy, times its own pace; wood, dark: the signs'
// colours; notices: the board's sheets (their words, in Russian: i18n turns them)
export const LOOK = {
  far: 260, see: 130, shade: 50, warm: 3, turn: 6, fade: 0.25, aside: 1.1, ease: 5, blow: 0.6,
  wood: 0x8a6a48, dark: 0x5a4330, paper: '#efe6cf', ink: '#2b2118',
  notices: ['Ищем героев! Волки у города — спросить старосту', 'Орки в Южных лугах. Награда тому, кто прогонит', 'Собираю отряд в МИД. Сильных зову — Кира', 'Пропала коза Белка. Опять. Видевших — к Агафье'],
};
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// A picture of words: the board's notices (four sheets on the cork), or a signpost's arm (a board with a pointed end,
// its tip to the right or to the left)
function noticesPic() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const x = c.getContext('2d');
  x.fillStyle = '#6b4a2e';
  x.fillRect(0, 0, 512, 320);
  LOOK.notices.forEach((text, i) => {
    const x0 = 18 + (i % 2) * 248, y0 = 16 + Math.floor(i / 2) * 152, tilt = [-0.04, 0.03, 0.02, -0.03][i];
    x.save();
    x.translate(x0 + 113, y0 + 68);
    x.rotate(tilt);
    x.fillStyle = LOOK.paper;
    x.fillRect(-113, -68, 226, 136);
    x.fillStyle = '#b5302a';
    x.beginPath();
    x.arc(0, -58, 6, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = LOOK.ink;
    x.textAlign = 'center';
    x.font = '600 22px system-ui, sans-serif';
    const words = tr(text).split(' '), lines = [''];
    for (const w of words) (x.measureText(lines[lines.length - 1] + ' ' + w).width > 200 ? lines.push(w) : (lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim()));
    lines.slice(0, 4).forEach((l, k) => x.fillText(l, 0, -28 + k * 26));
    x.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// the tavern's sign: a painted mug of ale on a board, the word under it
function tavernPic() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 176;
  const x = c.getContext('2d');
  x.fillStyle = '#3d2a1c';
  x.fillRect(0, 0, 256, 176);
  x.fillStyle = '#7a5434';
  x.fillRect(8, 8, 240, 160);
  // (the mug: its body, its foam, its handle)
  x.fillStyle = '#d9a441';
  x.fillRect(92, 44, 60, 66);
  x.fillStyle = '#f4ecd8';
  for (const [cx, r] of [[100, 13], [118, 15], [138, 13], [150, 10]]) x.beginPath(), x.arc(cx, 44, r, 0, Math.PI * 2), x.fill();
  x.strokeStyle = '#d9a441';
  x.lineWidth = 9;
  x.beginPath();
  x.arc(156, 76, 17, -Math.PI / 2, Math.PI / 2);
  x.stroke();
  x.fillStyle = LOOK.paper;
  x.textAlign = 'center';
  x.font = '700 30px Georgia, serif';
  x.fillText(tr('Корчма'), 128, 150);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function armsPic(arms) {
  const W = 512, H = 96, c = document.createElement('canvas');
  c.width = W * 2;
  c.height = H * arms.length;
  const x = c.getContext('2d');
  arms.forEach((a, i) => {
    const text = a.km ? `${tr(a.name)} ${String(a.km).replace('.', ',')} ${tr('км')}` : tr(a.name);
    for (const side of [0, 1]) {
      const x0 = side * W, y0 = i * H, tip = 40;
      x.fillStyle = '#d9c39a';
      x.beginPath();
      if (side === 0) x.moveTo(x0 + 4, y0 + 8), x.lineTo(x0 + W - tip, y0 + 8), x.lineTo(x0 + W - 4, y0 + H / 2), x.lineTo(x0 + W - tip, y0 + H - 8), x.lineTo(x0 + 4, y0 + H - 8);
      else x.moveTo(x0 + W - 4, y0 + 8), x.lineTo(x0 + tip, y0 + 8), x.lineTo(x0 + 4, y0 + H / 2), x.lineTo(x0 + tip, y0 + H - 8), x.lineTo(x0 + W - 4, y0 + H - 8);
      x.closePath();
      x.fill();
      x.strokeStyle = '#5a4330';
      x.lineWidth = 5;
      x.stroke();
      x.fillStyle = LOOK.ink;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      let size = 44;
      x.font = `700 ${size}px system-ui, sans-serif`;
      while (size > 20 && x.measureText(text).width > W - tip - 40) x.font = `700 ${(size -= 2)}px system-ui, sans-serif`;
      x.fillText(text, x0 + W / 2 + (side === 0 ? -tip / 2 : tip / 2), y0 + H / 2 + 2);
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// a quad of a picture's cell (u0..u1, v0..v1), w by h m, in its own plane (looking along +z)
function quad(w, h, u0, v0, u1, v1) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
  return g;
}

export class HopeVillage {
  /** @param scene @param W  the map @param {Record<string, any>} gltfs  her model for each class (views.js loadModels) @param {any} [neon]  the look's neon for the town's main street (client/look.js LIGHTS.neon), or nothing */
  constructor(scene, W, gltfs, neon = null) {
    this.W = W;
    this.H = W.hope ? hopefulsOf(W) : null;
    this.site = W.hope ? W.sites.find(s => s.key === W.hope.key) : null;
    /** @type {({root:any, mixer:any, clips:Record<string, any>, now:string, yaw:number, ax:number, az:number, shade:boolean} | null)[]} */
    this.people = [];
    this.warm = LOOK.warm; // frames left in which all of it is drawn, wherever she is
    this.scene = scene;
    /** The town of Hope's houses, streets and things (client/hope-town-view.js: fetched after the game has begun, in the scene once their shaders are built; she is let in once it and its walls' dress are: stream.hold). @type {{meshes:any[], update:(night:number, sky:any) => void} | null} */
    this.town = null;
    /** The walls' dress (client/city-dress.js), worn by the presets that say so (gfx.js PRESETS dress). @type {any[]} */
    this.dress = [];
    this.q = null;
    if (W.hopeTown)
      stream.hold(import('./hope-town-view.js').then(m => {
        const v = m.hopeTownView(W, neon);
        return stream.built(v.meshes).then(() => {
          for (const o of v.meshes) scene.add(o);
          this.town = v;
          // (then its walls' dress: the units, balconies, pipes and cables: client/city-dress.js; its screens: city-screens.js)
          return Promise.all([import('./city-dress.js'), import('./city-screens.js')])
            .then(([d, sc]) => d.cityDress(W.hopeTown, stream).then(dress => ({ dress, list: [...dress, sc.cityScreens(W.hopeTown)].filter(Boolean) })))
            .then(({ dress, list }) =>
              stream.built(list).then(() => {
                list.forEach(o => scene.add(o));
                this.dress = dress;
                this.setQuality(this.q); // (built whole first, its shaders ready for a preset that wears it)
              }),
            );
        });
      })).catch(e => console.warn('a part did not load: hope-town-view.js', e && e.message));
    if (!this.H) return;
    this.root = new THREE.Group();
    scene.add(this.root);
    // (a person's place in the list is his number in the Sim's: one whose class's model has not come is not drawn yet)
    this.people = this.H.people.map(() => null);
    for (const cls in gltfs) this.add(cls, gltfs[cls]);
    this.signs(W.hope);
  }

  /** The graphics preset (gfx.js): the walls' dress worn or not. @param {any} q */
  setQuality(q) {
    this.q = q;
    for (const o of this.dress) o.visible = !q || q.dress !== false;
  }

  /** A class's model has come (with the game, or after it began: late-models.js): the people of that class walk in. */
  add(cls, g) {
    if (!this.H) return;
    this.H.people.forEach((p, i) => {
      if (p.cls !== cls || this.people[i]) return;
      const root = clone(g.scene);
      root.visible = true;
      root.rotation.set(0, 0, 0); // (a copy of her own model as it is now: hidden, turned, moved by her view)
      root.traverse(o => {
        if (o.isSkinnedMesh) o.frustumCulled = false; // (the box of its rest pose: mid-clip it would vanish at the screen's edge)
        if (o.isMesh) o.castShadow = true;
      });
      this.root.add(root);
      const mixer = new THREE.AnimationMixer(root), clips = Object.fromEntries(g.animations.map(c => [c.name, mixer.clipAction(c)]));
      this.people[i] = { root, mixer, clips, now: '', yaw: 0, ax: 0, az: 0, shade: true };
    });
    this.warm = LOOK.warm; // (drawn wherever she is in the next frames: on the video card before she comes near)
  }

  // the board and the signpost: wood, and pictures of words
  signs(S) {
    const wood = new THREE.MeshStandardMaterial({ color: LOOK.wood, roughness: 0.9 }), dark = new THREE.MeshStandardMaterial({ color: LOOK.dark, roughness: 0.95 });
    const box = (w, h, d, m, x, y, z, parent) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      b.castShadow = true;
      parent.add(b);
      return b;
    };
    const B = HOPE.board;
    if (S.board) {
      const g = new THREE.Group(), top = B.foot + B.h;
      g.position.set(S.board.x, S.board.y, S.board.z);
      g.rotation.y = S.board.yaw;
      for (const e of [-1, 1]) box(0.12, top + 0.35, 0.12, dark, (e * B.w) / 2, (top + 0.35) / 2 - 0.1, 0, g);
      box(B.w + 0.1, B.h + 0.1, 0.06, wood, 0, B.foot + B.h / 2, 0, g);
      // (a little roof of two boards over it)
      for (const e of [-1, 1]) box(B.w + 0.5, 0.05, 0.42, dark, 0, top + 0.32, e * 0.17, g).rotation.set(e * 0.5, 0, 0);
      const pic = new THREE.Mesh(quad(B.w - 0.08, B.h - 0.08, 0, 0, 1, 1), new THREE.MeshStandardMaterial({ map: noticesPic(), roughness: 0.95 }));
      pic.position.set(0, B.foot + B.h / 2, 0.035);
      g.add(pic);
      this.root.add(g);
    }
    const P = HOPE.post, post = new THREE.Group(), arms = S.post.arms;
    post.position.set(S.post.x, S.post.y, S.post.z);
    box(0.16, P.h, 0.16, dark, 0, P.h / 2 - 0.2, 0, post);
    const pic = armsPic(arms), mat = new THREE.MeshStandardMaterial({ map: pic, roughness: 0.9, alphaTest: 0.5, side: THREE.FrontSide });
    arms.forEach((a, i) => {
      // (an arm: a board along its way from the post, its words on both faces, each read from its own side)
      const arm = new THREE.Group(), v0 = 1 - (i + 1) / arms.length, v1 = 1 - i / arms.length, y = P.h - 0.45 - i * 0.36;
      arm.position.set(0, y, 0);
      arm.rotation.y = a.yaw - Math.PI / 2; // (its +x along the way)
      const front = new THREE.Mesh(quad(1.3, 0.26, 0, v0, 0.5, v1), mat), back = new THREE.Mesh(quad(1.3, 0.26, 0.5, v0, 1, v1), mat);
      front.position.set(0.72, 0, 0.03);
      back.position.set(0.72, 0, -0.03);
      back.rotation.y = Math.PI;
      arm.add(front, back);
      box(1.2, 0.2, 0.04, wood, 0.66, 0, 0, arm);
      post.add(arm);
    });
    this.root.add(post);
    // the tavern's sign: an arm out of the wall over her head, the board hanging from it on two chains, its picture on
    // both faces (its wood one shape, its faces another: two draw calls)
    const T = HOPE.tavern, inn = S.tavern;
    if (inn) {
      const part = (g, x, y, z, ry = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
      const by = T.h - 0.2 - T.hb / 2, out = T.arm - 0.05; // (the board's middle; its faces look along the wall)
      const woods = [
        part(new THREE.BoxGeometry(0.08, 0.08, T.arm + 0.1), 0, T.h, T.arm / 2),
        ...[-1, 1].map(e => part(new THREE.BoxGeometry(0.02, 0.18, 0.02), 0, T.h - 0.1, out + (e * T.w) / 3)),
        part(new THREE.BoxGeometry(0.04, T.hb + 0.04, T.w + 0.04), 0, by, out),
      ];
      const faces = [-1, 1].map(e => part(quad(T.w, T.hb, 0, 0, 1, 1), e * 0.026, by, out, (e * Math.PI) / 2));
      const g = new THREE.Group(), wood = new THREE.Mesh(mergeGeometries(woods), dark), pic = new THREE.Mesh(mergeGeometries(faces), new THREE.MeshStandardMaterial({ map: tavernPic(), roughness: 0.9 }));
      wood.castShadow = true;
      g.add(wood, pic);
      g.position.set(inn.x, inn.y, inn.z);
      g.rotation.y = Math.atan2(inn.nx, inn.nz); // (its +z out of the wall)
      this.root.add(g);
    }
  }

  play(P, name, scale = 1) {
    const clip = P.clips[name] ? name : 'idle', next = P.clips[clip];
    if (!next) return;
    next.timeScale = scale;
    if (P.now === clip) return;
    if (P.now) (P.clips[P.now].fadeOut(LOOK.fade), next.reset().fadeIn(LOOK.fade).play());
    else next.reset().play();
    P.now = clip;
  }

  /**
   * @param dt  s of the picture (0: the game stands) @param t  s of the game: the step's (alone the Sim's, online the room's)
   * @param {{x:number, z:number}} her  where she is drawn @param [night]  0 day … 1 night (the sky's)
   */
  update(dt, t, her, night = 0) {
    if (this.town) this.town.update(night, this.scene.background); // (the town's lamps and lit windows by the hour)
    if (!this.H) return;
    const s = this.site, near = Math.hypot(her.x - s.x, her.z - s.z) < LOOK.far || this.warm-- > 0;
    this.root.visible = near;
    if (!near) return;
    this.people.forEach((P, i) => {
      if (!P) return;
      const a = hopefulAt(this.H, i, t, this.W);
      const dx = a ? a.x - her.x : 0, dz = a ? a.z - her.z : 0, d = Math.hypot(dx, dz);
      // (far off a person is a few pixels: not drawn, not stepped; his shadow only near her — each is two draws more)
      P.root.visible = !!a && a.act !== 'in' && (d < LOOK.see || this.warm > 0);
      if (!a || !P.root.visible) return;
      const shade = d < LOOK.shade;
      if (P.shade !== shade) {
        P.shade = shade;
        P.root.traverse(o => { if (o.isMesh) o.castShadow = shade; });
      }
      // (the one she is about to walk into steps aside: away from her, eased)
      const push = d < LOOK.aside ? (LOOK.aside - d) / (d || 1) : 0;
      P.ax += (dx * push - P.ax) * ease(LOOK.ease, dt);
      P.az += (dz * push - P.az) * ease(LOOK.ease, dt);
      P.root.position.set(a.x + P.ax, a.y, a.z + P.az);
      P.yaw += turnTo(P.yaw, a.yaw) * (dt ? ease(LOOK.turn, dt) : 1);
      P.root.rotation.y = P.yaw;
      if (a.act === 'walk') this.play(P, 'walk', a.speed / HERO.walk);
      else if (a.act === 'attack') this.play(P, 'attack', LOOK.blow);
      else this.play(P, 'idle');
      P.mixer.update(dt);
    });
  }
}
