// Pixel-art billboards: the heroes (Fire princess, the Assassin: 5 directions + mirror, from the MID sheets) and the monsters
// (side / back / front sheets from the main game's bestiary). A sprite always faces the camera; which sheet and which
// frame it shows depends on where the unit looks compared to the camera.
import * as THREE from 'three';
import { CREATURES } from './creatures.js';
import { glowTex } from './fx.js';
import { HEROES, HERO_KEYS, own } from '../shared/config.js';

const PX = 0.0215; // metres a pixel of a hero sheet
const sheetOf = hk => (own(HEROES, hk) ? HEROES[hk] : HEROES.pyra).sheet;

const pixelTex = t => {
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

// loads every sheet before the game starts (a monster's texture is cloned per monster, so it has to be ready)
export function loadSheets(monKeys, onProgress) {
  const loader = new THREE.TextureLoader();
  const jobs = [];
  const out = { hero: {}, mon: {} };
  const load = (url, put) =>
    jobs.push(
      new Promise((res, rej) =>
        loader.load(url, t => {
          put(pixelTex(t));
          res();
        }, undefined, () => rej(new Error('не загрузилось: ' + url))),
      ),
    );
  for (const hk of HERO_KEYS) {
    out.hero[hk] = {};
    for (const d of ['e', 'se', 's', 'ne', 'n']) load(`assets/${HEROES[hk].sheet.key}-${d}.png`, t => (out.hero[hk][d] = t));
  }
  for (const k of monKeys) {
    out.mon[k] = {};
    for (const [v, suf] of [['e', ''], ['n', '_n'], ['s', '_s']]) load(`assets/mon/${k}${suf}.png`, t => (out.mon[k][v] = t));
  }
  let done = 0;
  jobs.forEach(p => p.then(() => onProgress && onProgress(++done, jobs.length)));
  return Promise.all(jobs).then(() => out);
}

// the angle between where a unit looks and where the camera looks: 0 = its back to us, ±180 = its face to us,
// positive = it looks to the right of the screen
export function viewAngle(yaw, camYaw) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), cfx = Math.sin(camYaw), cfz = Math.cos(camYaw);
  return (Math.atan2(fx * -cfz + fz * cfx, fx * cfx + fz * cfz) * 180) / Math.PI;
}

export const blobMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0, transparent: true, opacity: 0.45, depthWrite: false });

// the wings of MID's top tier (assets/wings, the same pictures as MID's): w white, b black. w: metres wide; ry: the shoulder line in
// the picture (px from the top), where the wings grow from.
// in 3D now: the picture cut down the middle, each half a wing of its own, a flat plane hinged at her back. They turn with
// her, so from any side they are where wings should be: behind her when she looks at us, over her back when she looks away, one
// near and one far from the side. The rig leans with the camera as her sprite does, so they cover her and she covers them right.
const WING = { w: { src: 'assets/wings/wings-white.png', w: 2.3, ry: 45.5 }, b: { src: 'assets/wings/wings-black.png', w: 2.2, ry: 52 } };
const wingTex = {};
function wingRec(c) {
  if (!wingTex[c]) {
    const rec = { t: null, ready: null, mat: null, geo: null };
    rec.t = new THREE.TextureLoader().load(WING[c].src, tx => (rec.ready = tx.image));
    rec.t.magFilter = THREE.NearestFilter;
    rec.t.minFilter = THREE.NearestFilter;
    rec.t.colorSpace = THREE.SRGBColorSpace;
    // drawn with her sprite (the see-through pass), each wing just before her or just after her (renderOrder, set every frame by
    // whether it is behind or in front of her), so she covers the far one and the near one covers her; the world still hides them
    rec.mat = new THREE.MeshBasicMaterial({ map: rec.t, alphaTest: 0.3, side: THREE.DoubleSide, transparent: true, depthWrite: false });
    wingTex[c] = rec;
  }
  return wingTex[c];
}
// one wing: s = +1 her left (+x of the rig), -1 her right; its root (the middle of the picture, on the shoulder line) at 0, so it
// turns about her back. Seen from behind it shows the picture as it is (its left half on her left)
function wingGeo(c, s, im) {
  const Wd = WING[c], W = Wd.w, k = W / im.width, Hm = im.height * k, top = Wd.ry * k, hw = W / 2;
  const g = new THREE.PlaneGeometry(hw, Hm);
  g.translate((s * hw) / 2, top - Hm / 2, 0);
  g.computeBoundingSphere();
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 - p.getX(i) / W, (p.getY(i) - (top - Hm)) / Hm);
  uv.needsUpdate = true;
  return g;
}
// the camera: her sprite stands in its plane (leaning back as it looks down), the wings lean with it
let wingCam = null;
export const setWingCamera = cam => (wingCam = cam);
// She is a flat picture facing the camera, wider than her body (0.4 m): standing against a car half of her sank into it. Her
// picture (and her wings) is drawn NEAR m nearer the camera and shrunk as much — the very same on the screen — so what she stands
// against does not cut her; a thing really in front of her still covers her
const NEAR = 0.7, _cp = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0), _cu = new THREE.Vector3(), _cf = new THREE.Vector3(), _wc = new THREE.Vector3(), _qt = new THREE.Quaternion(), _qy = new THREE.Quaternion();
// the poses: F how far they are swept back (0 spread wide, 1.57 along her back), R raised (+) or let down (-), A how wide they beat,
// f how fast (radians a second)
const WPOSE = {
  idle: { F: 0.62, R: 0.08, A: 0.045, f: 2.4 }, // breathing: hardly stirring
  walk: { F: 0.72, R: 0.04, A: 0.06, f: 5 },
  run: { F: 1.3, R: -0.22, A: 0.025, f: 7 }, // folded along her back, the tips let down
  jump: { F: 0.42, R: 0.22, A: 0.12, f: 9 },
  fly: { F: 0.32, R: 0.2, A: 0.55, f: 8 }, // beating; faster climbing (f 13)
  climb: { F: 0.55, R: 0.32, A: 0.32, f: 11 }, // up a ledge: a few strong beats help her up
};

export class HeroSprite {
  // sheets: {hk: {dir: texture}}; every hero has her own copy of the textures (the frame is set on the texture)
  constructor(scene, sheets, hk) {
    this.hk = own(HEROES, hk) ? hk : 'pyra';
    this.H = sheetOf(this.hk);
    this.spells = HEROES[this.hk].spells;
    this.tex = {};
    for (const d in sheets[this.hk]) {
      const t = sheets[this.hk][d].clone();
      t.needsUpdate = true;
      this.tex[d] = t;
    }
    this.mat = new THREE.SpriteMaterial({ map: this.tex.s, alphaTest: 0.4, transparent: true });
    this.spr = new THREE.Sprite(this.mat);
    const H = this.H;
    this.spr.scale.set(H.cw * PX, H.ch * PX, 1);
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1), blobMat);
    this.blob.rotation.x = -Math.PI / 2;
    scene.add(this.spr, this.blob);
    this.t = 0;
  }
  dispose(scene) {
    scene.remove(this.spr, this.blob);
    if (this.wings) scene.remove(this.wings);
    for (const d in this.tex) this.tex[d].dispose();
    this.mat.dispose();
  }
  frame(cell, dir, mirror) {
    const H = this.H, tex = this.tex[dir];
    if (this.mat.map !== tex) this.mat.map = tex;
    const col = cell % H.cols, row = (cell / H.cols) | 0;
    tex.repeat.set((mirror ? -1 : 1) / H.cols, 1 / H.rows);
    tex.offset.set((mirror ? col + 1 : col) / H.cols, 1 - (row + 1) / H.rows);
    this.spr.center.set(mirror ? 1 - H.ox / H.cw : H.ox / H.cw, 1 - H.foot / H.ch);
  }
  // the wings: two planes from her shoulders, turned with her (see WING). In flight they beat fast and wide (faster climbing), in a
  // jump they open, running they fold along her back, walking and standing they breathe
  updWings(h, y, sy, dt) {
    const c = h.wing === 'b' ? 'b' : 'w', rec = wingRec(c);
    if (!rec.ready) {
      if (this.wings) this.wings.visible = false;
      return;
    }
    if (!this.wings || this.wingC !== c) {
      if (this.wings) this.wings.parent && this.wings.parent.remove(this.wings);
      if (!rec.geo) rec.geo = { [1]: wingGeo(c, 1, rec.ready), [-1]: wingGeo(c, -1, rec.ready) };
      const rig = new THREE.Group();
      this.wp = {};
      this.wm = {};
      for (const s of [1, -1]) {
        const pv = new THREE.Group();
        pv.position.set(s * 0.045, 0, -0.17); // the roots: a little apart, on her back
        const m = new THREE.Mesh(rec.geo[s], rec.mat);
        pv.add(m);
        rig.add(pv);
        this.wm[s] = m;
        this.wp[s] = pv;
      }
      this.wings = rig;
      this.wingC = c;
      this.spr.parent.add(rig);
      this.wpose = { ...WPOSE.idle };
      this.wph = 0;
    }
    this.wings.visible = true;
    const fly = !!h.fly, P = fly ? WPOSE.fly : h.climb !== undefined ? WPOSE.climb : h.air ? WPOSE.jump : h.moving ? (h.run ? WPOSE.run : WPOSE.walk) : WPOSE.idle;
    const f = fly && h.vy > 0.5 ? 13 : P.f, cur = this.wpose, k = 1 - Math.exp(-Math.min(dt, 0.1) * 7);
    for (const q of ['F', 'R', 'A']) cur[q] += (P[q] - cur[q]) * k;
    cur.f += (f - cur.f) * k;
    this.wph = (this.wph + Math.min(dt, 0.1) * cur.f) % (Math.PI * 2);
    const sn = Math.sin(this.wph), cs = Math.cos(this.wph);
    // going up they bend back a little, coming down they open (the stroke that holds her up)
    const raise = cur.R + cur.A * sn, fold = cur.F + cur.A * 0.45 * cs;
    for (const s of [1, -1]) this.wp[s].rotation.set(0, s * fold, s * raise);
    // the rig: on her shoulders, in the plane of her sprite (leaning as the camera looks down), turned the way she looks
    if (wingCam) _cu.setFromMatrixColumn(wingCam.matrixWorld, 1).normalize();
    else _cu.copy(_up);
    _qt.setFromUnitVectors(_up, _cu);
    _qy.setFromAxisAngle(_up, h.yaw || 0);
    this.wings.quaternion.copy(_qt).multiply(_qy);
    const hs = this.H.ch * PX * 0.62 * sy - (fly ? sn * 0.05 : 0); // in flight she rises a little on the downstroke
    this.wings.position.set(h.x, y, h.z).addScaledVector(_cu, hs);
    // nearer the camera with her picture (see NEAR), shrunk as much
    const hk = this.hs || 1;
    if (hk !== 1) this.wings.position.lerp(_cp, 1 - hk);
    this.wings.scale.setScalar(hk);
    // which wing is behind her and which in front: the middle of each against the plane of her sprite, along the camera's look
    if (wingCam) {
      _cf.setFromMatrixColumn(wingCam.matrixWorld, 2).negate();
      this.wings.updateMatrixWorld(true);
      for (const s of [1, -1]) {
        const m = this.wm[s];
        _wc.copy(m.geometry.boundingSphere.center).applyMatrix4(m.matrixWorld).sub(this.wings.position);
        m.renderOrder = _wc.dot(_cf) > 0 ? -1 : 1;
      }
    }
  }
  // h: the hero from the snapshot; y: where her feet are, gy: the floor under her (the shadow)
  update(h, camYaw, dt, y, gy = y) {
    const vis = !h.dead && !h.car;
    this.spr.visible = this.blob.visible = vis;
    if (this.wings) this.wings.visible = vis && !!h.wing;
    if (!vis) {
      this.air = false;
      return;
    }
    this.t += dt;
    const H = this.H, sp = this.spells;
    let cell;
    const loop = (a, fps) => a[0] + (Math.floor(this.t * fps) % a[1]);
    if (h.cast) {
      const a = sp[h.cast.k].anim;
      cell = a[0] + Math.min(a[1] - 1, Math.floor((h.cast.t / h.cast.dur) * a[1]));
    } else if (h.dash) cell = sp[1].anim[0] + sp[1].anim[1] - 3 + (Math.floor(this.t * 14) % 2); // the lunge: the thrust held
    else if (h.phantom) cell = loop(sp[2].anim, 22); // the phantom assault: strikes in a row
    else if (h.storm > 0) cell = loop(sp[3].anim, 24); // the bladestorm: she spins as she walks
    else if (h.stun > 0) cell = H.idle[0];
    else if (h.climb !== undefined) {
      // Up a ledge: reaching up the face (the stride going up), pulled over the edge (the other one), a quick step onto it
      const k = h.climb;
      cell = k < 0.4 ? H.jump[0] : k < 0.72 ? H.jump[1] : H.run[0] + (Math.floor(this.t * H.run[2] * 1.6) % H.run[1]);
    } else if (h.air) cell = h.vy > 0 ? H.jump[0] : H.jump[1]; // a wide stride going up, the other one coming down
    else {
      const a = h.moving ? (h.run ? H.run : H.walk) : H.idle;
      cell = a[0] + (Math.floor(this.t * a[2] * (h.heat > 0 && h.moving ? 1.3 : 1)) % a[1]);
    }
    const ang = viewAngle(h.yaw, camYaw), aa = Math.abs(ang), m = ang < 0;
    const [dir, mir] = aa < 22.5 ? ['n', false] : aa < 67.5 ? ['ne', m] : aa < 112.5 ? ['e', m] : aa < 157.5 ? ['se', m] : ['s', false];
    this.frame(cell, dir, mir);
    this.mat.color.setRGB(1, h.hit ? 0.55 : 1, h.hit ? 0.55 : 1);
    this.mat.opacity = h.phantom ? 0.45 + Math.sin(this.t * 30) * 0.15 : 1; // untouchable: half a ghost
    this.mat.alphaTest = h.phantom ? 0.05 : 0.4;
    // a little stretch in the air and a squash on landing
    let sx = 1, sy = 1;
    if (this.air && !h.air) this.land = 0.12;
    this.air = h.air;
    // the climb: stretched reaching up, squashed pulling the knees over the edge, a little landing squash on top
    if (this.climbK !== undefined && h.climb === undefined) this.land = 0.12;
    this.climbK = h.climb;
    if (h.climb !== undefined) {
      const k = h.climb;
      if (k < 0.4) {
        const q = Math.sin((k / 0.4) * Math.PI * 0.5);
        sy = 1 + 0.1 * q;
        sx = 1 - 0.07 * q;
      } else if (k < 0.72) {
        const q = Math.sin(((k - 0.4) / 0.32) * Math.PI);
        sy = 1.1 - 0.1 * ((k - 0.4) / 0.32) - 0.14 * q;
        sx = 0.93 + 0.07 * ((k - 0.4) / 0.32) + 0.1 * q;
      } else sy = 1 + 0.03 * Math.sin(((k - 0.72) / 0.28) * Math.PI);
    } else if (h.air) {
      const k = Math.max(-1, Math.min(1, h.vy / 7));
      sy = 1 + 0.06 * k;
      sx = 1 - 0.04 * k;
    } else if (this.land > 0) {
      this.land -= dt;
      const k = Math.max(0, this.land / 0.12);
      sy = 1 - 0.1 * k;
      sx = 1 + 0.07 * k;
    }
    this.spr.position.set(h.x, y, h.z);
    let hs = 1;
    if (wingCam) {
      _cp.setFromMatrixPosition(wingCam.matrixWorld);
      const dd = this.spr.position.distanceTo(_cp);
      if (dd > 2.5) {
        hs = 1 - NEAR / dd;
        this.spr.position.lerp(_cp, 1 - hs); // toward the camera along the line of sight: the same place on the screen
      }
    }
    this.hs = hs;
    this.spr.scale.set(H.cw * PX * sx * hs, H.ch * PX * sy * hs, 1);
    if (h.wing) this.updWings(h, y, sy, dt);
    // the shadow stays on the floor and shrinks with the height
    const bs = Math.max(0.45, 1 - Math.max(0, y - gy) * 0.3);
    this.blob.scale.set(bs, bs, 1);
    this.blob.position.set(h.x, gy + 0.02, h.z);
  }
}

export class MonsterSprite {
  constructor(scene, sheets, T) {
    this.T = T;
    this.C = CREATURES[T.sprite];
    this.tex = {};
    for (const v of ['e', 'n', 's']) {
      const t = sheets[v].clone();
      t.needsUpdate = true;
      this.tex[v] = t;
      const d = this.C[v];
      d.rows = d.rows || Math.round(t.image.height / d.ch);
      d.cols = Math.round(t.image.width / d.cw) || d.cols;
    }
    this.mat = new THREE.SpriteMaterial({ map: this.tex.e, alphaTest: 0.4 });
    this.spr = new THREE.Sprite(this.mat);
    this.px = T.h / this.C.e.bh;
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(T.r * 2.6, T.r * 1.9), blobMat);
    this.blob.rotation.x = -Math.PI / 2;
    scene.add(this.spr, this.blob);
    this.phase = Math.random() * 10;
  }
  update(m, camYaw, time, gy) {
    const C = this.C, T = this.T;
    let strip, k;
    if (m.dead || m.stun > 0) {
      strip = 'i';
      k = C.idle[0];
    } else if (m.slam >= 0 && T.slam) {
      strip = 'a';
      k = C.atk[0] + Math.min(3, Math.floor((m.slam / T.slam.wind) * 4));
    } else if (time - m.atkAt < T.wind + 0.35) {
      strip = 'a';
      k = C.atk[0] + Math.min(C.atk[1] - 1, Math.floor(((time - m.atkAt) / (T.wind + 0.35)) * C.atk[1]));
    } else if (m.moving) {
      strip = 'm';
      k = C.move[0] + (Math.floor((time + this.phase) * (m.st === 'chase' || m.st === 'ret' ? 12 : 7)) % C.move[1]);
    } else {
      strip = 'i';
      k = C.idle[0] + (Math.floor((time + this.phase) * 5) % C.idle[1]);
    }
    const ang = viewAngle(m.yaw, camYaw), aa = Math.abs(ang);
    let v = 'e', mirror = ang < 0;
    if (aa < 40) {
      v = 'n';
      mirror = false;
    } else if (aa > 140) {
      v = 's';
      mirror = false;
    } else if (C.west.includes(strip)) mirror = !mirror;
    const d = C[v], tex = this.tex[v];
    if (this.mat.map !== tex) this.mat.map = tex;
    const col = k % d.cols, row = (k / d.cols) | 0;
    tex.repeat.set((mirror ? -1 : 1) / d.cols, 1 / d.rows);
    tex.offset.set((mirror ? col + 1 : col) / d.cols, 1 - (row + 1) / d.rows);
    this.spr.center.set(mirror ? 1 - d.cx / d.cw : d.cx / d.cw, 1 - d.foot / d.ch);
    this.spr.scale.set(d.cw * this.px, d.ch * this.px, 1);
    // hurt flash, stun tint, death fade
    if (m.hit) this.mat.color.setRGB(1, 0.45, 0.45);
    else if (m.stun > 0) this.mat.color.setRGB(1, 0.85, 0.6);
    else this.mat.color.setRGB(1, 1, 1);
    let y = gy;
    // the winged ones (the eagle, the harpy) hover a little over the ground, rising and falling with their wings
    if (C.fly && !m.dead) y += 0.7 + Math.sin((time + this.phase) * 3.2) * 0.18;
    if (m.dead) {
      if (!this.mat.transparent) this.mat.transparent = true;
      const t = Math.min(1, m.deadT / 1.6);
      this.mat.opacity = 1 - t;
      this.mat.color.setRGB(0.5, 0.45, 0.45);
      y -= t * 0.4;
    }
    this.spr.position.set(m.x, y, m.z);
    this.blob.position.set(m.x, gy + 0.02, m.z);
    this.blob.visible = !m.dead;
  }
  dispose(scene) {
    scene.remove(this.spr, this.blob);
    for (const v in this.tex) this.tex[v].dispose();
    this.mat.dispose();
  }
}
