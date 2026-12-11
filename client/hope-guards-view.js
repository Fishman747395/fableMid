// The gate's defenders of Город Надежды drawn (shared/hope-guards.js sim.guards says where each is and what it does;
// with none, online or before their code has come, they stand at their posts: W.hopeWall.guards). Each is her own
// class's model (client/views.js HERO_MODELS: rigged, the clips idle, run, attack), cloned: it shares her model's
// materials, so no shader is built for it. A blow's clip is laid over the Sim's wind-up, so the arm lands when the
// blow does. What a bow or a spell sends is a streak of light of what glows (client/glow.js), one of a small pool
// that is always in the picture (a thing first shown in a fight is a frame that hangs); a blow that lands, a spark.
// Skinned, they are never culled by the camera: hidden whole when she is far from the gate. It decides nothing.
import * as THREE from 'three';
import { clone } from '../vendor/addons/utils/SkeletonUtils.js';
import { glowTex } from './fx.js';

// The picture's numbers. far: m from the gate past which no defender is drawn; fade: s a clip blends into the next;
// run: the run clip's pace for the defenders' speed; shot: a streak's colour by class (linear), m long, m thick;
// spark: m across a landed blow's spark, s it lives; pool: how many streaks and sparks at once
export const LOOK = {
  far: 260, fade: 0.18, run: 1.0,
  shot: { archer: [1.0, 0.86, 0.5], warlock: [0.72, 0.3, 1.0], healer: [1.0, 0.92, 0.55], long: 1.5, thick: 0.09 },
  spark: { size: 1.6, life: 0.22 }, pool: 8,
};
const HIDE = -1e4; // (m under the world: where an idle streak waits, drawn and unseen)

export class GuardsView {
  /** @param W  the map @param sim  her game @param root  the wall's group of the scene @param glow  its group of what glows */
  constructor(W, sim, root, glow) {
    this.W = W;
    this.sim = sim;
    this.at = { x: root.position.x, z: root.position.z };
    this.posts = W.hopeWall.guards;
    this.group = new THREE.Group();
    this.group.name = 'hope-guards';
    root.add(this.group);
    /** @type {({root:any, mixer:any, clips:Record<string, any>, now:string} | null)[]} */
    this.people = this.posts.map(() => null);
    // ---- the pool: streaks (a thin box along its way), sparks
    const S = LOOK.shot, geo = new THREE.BoxGeometry(S.thick, S.thick, S.long);
    this.streaks = Array.from({ length: LOOK.pool }, () => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.frustumCulled = false;
      m.position.y = HIDE;
      glow.add(m);
      return m;
    });
    this.sparks = Array.from({ length: LOOK.pool }, () => {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.frustumCulled = false;
      m.position.y = HIDE;
      m.userData.t = 1e9;
      glow.add(m);
      return m;
    });
    this.seen = 0; // the last blow of theirs shown (its number)
    this.next = 0;
  }

  /** A class's model has come: the defenders of that class stand. */
  add(cls, g) {
    this.posts.forEach((p, i) => {
      if (p.cls !== cls || this.people[i] || !g.scene) return;
      const root = clone(g.scene);
      root.visible = true;
      root.rotation.set(0, p.yaw, 0);
      root.position.set(p.x - this.at.x, p.y, p.z - this.at.z);
      root.traverse(o => {
        if (o.isSkinnedMesh) o.frustumCulled = false; // (the box of its rest pose: mid-clip it would vanish at the screen's edge)
        if (o.isMesh) o.castShadow = true;
      });
      this.group.add(root);
      const mixer = new THREE.AnimationMixer(root), clips = Object.fromEntries(g.animations.map(c => [c.name, mixer.clipAction(c)]));
      this.people[i] = { root, mixer, clips, now: '' };
      this.play(this.people[i], 'idle');
      mixer.update(i * 0.37); // (each a moment into its breath: six do not sway as one)
    });
  }

  play(P, name, scale = 1, once = false) {
    const clip = P.clips[name] ? name : 'idle', next = P.clips[clip];
    if (!next) return;
    next.timeScale = scale;
    if (P.now === clip) return;
    next.reset();
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = once;
    next.play();
    if (P.now && P.clips[P.now]) P.clips[P.now].crossFadeTo(next, LOOK.fade, false);
    P.now = clip;
  }

  /**
   * @param {number} dt  s since the last frame @param {number} t  s @param her  the heroine, or none (all of it drawn once: as it is made)
   * @returns {boolean}  something of theirs glows now (a streak flies, a spark lives)
   */
  update(dt, t, her) {
    const G = this.W.hopeWall.gate, S = this.sim && this.sim.guards, list = S ? S.list : null;
    const near = !her || Math.hypot(her.x - G.x, her.z - G.z) < LOOK.far;
    this.group.visible = near;
    if (!near) return false;
    this.people.forEach((P, i) => {
      if (!P) return;
      const g = list ? list[i] : this.posts[i];
      P.root.position.set(g.x - this.at.x, g.y, g.z - this.at.z);
      P.root.rotation.y = g.yaw;
      if (list && g.swing >= 0) {
        // (the blow's clip over the Sim's wind-up: it ends as the blow lands)
        const a = P.clips.attack, wind = S.windOf(g.cls);
        this.play(P, 'attack', a ? a.getClip().duration / Math.max(0.05, wind * 1.6) : 1, true);
      } else if (list && g.moving) this.play(P, 'run', LOOK.run);
      else if (P.now !== 'attack' || !P.clips.attack || !P.clips.attack.isRunning()) this.play(P, 'idle');
      P.mixer.update(dt);
    });
    // ---- what flies, and what has just landed
    const shots = S ? S.shots : [], mons = this.sim ? this.sim.monsters.near : [];
    this.streaks.forEach((m, k) => {
      const s = shots[k], foe = s && mons.find(q => q.id === s.id);
      if (!foe) return void (m.position.y = HIDE);
      const f = Math.min(1, s.t / s.T), tx = foe.x, ty = foe.y + (foe.lift || 0) + foe.h * 0.6, tz = foe.z;
      m.position.set(s.x + (tx - s.x) * f - this.at.x, s.y + (ty - s.y) * f, s.z + (tz - s.z) * f - this.at.z);
      m.lookAt(tx, ty, tz);
      m.material.color.setRGB(...(LOOK.shot[s.cls] || LOOK.shot.archer));
    });
    for (const h of S ? S.hits : []) {
      if (h.n <= this.seen) continue;
      this.seen = h.n;
      const sp = this.sparks[this.next++ % this.sparks.length];
      sp.position.set(h.x - this.at.x, h.y, h.z - this.at.z);
      sp.material.color.setRGB(...(LOOK.shot[h.cls] || [1, 1, 1]));
      sp.userData.t = 0;
    }
    let lit = shots.length > 0;
    for (const sp of this.sparks) {
      if (sp.userData.t > LOOK.spark.life) {
        if (sp.material.opacity) (sp.material.opacity = 0), (sp.position.y = HIDE);
        continue;
      }
      const k = (sp.userData.t += dt) / LOOK.spark.life;
      sp.material.opacity = Math.max(0, 1 - k);
      sp.scale.setScalar(LOOK.spark.size * (0.5 + k));
      lit = true;
    }
    return lit;
  }
}
