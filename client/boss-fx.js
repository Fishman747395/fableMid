// The weight of a leader's blows (a boss of the day, a leader of an invasion): dust thrown up and cracks left where a
// blow of its lands, a dark shock ring and a shake of the camera by the blow's strength, dust and a pale streak behind it
// in a rush, a wall of dust on the wave of a crash. Dust is laid over the picture in a middle tone, cracks are dark:
// light that is only added is lost on a bright floor (CLAUDE.md).
// It decides nothing: it takes what the leaders' acting noted as landed (monster-views.js `ends`, boss-act.js) and
// reads their state (a rush under way, a wave rolling). Everything is made once, as the module is made, and given
// to the video card in the first frames (HEAT): nothing of it is first seen in a fight.
import * as THREE from 'three';
import { MOVES } from '../shared/config/daily.js';
import { moveR } from '../shared/boss-moves.js';
import { softDot } from './archer-fx.js';
import { STREAK, HEAT, free, heat, beamShape, layBeam, plainStreak, over } from './fx-parts.js';
import { lay } from './monster-views.js';

// (the picture's own numbers, not the game's)
export const BOSSFX = {
  // dust: puffs at once at most; s one lives; m across as it is thrown and as it goes; m/s it spreads and rises; how well seen
  dust: { n: 64, life: [0.5, 1.1], size: [0.7, 2.6], out: [1.5, 5], rise: [0.4, 1.4], see: 0.7, color: 0x8a7d6b },
  puffs: { blow: 7, ring: 22, skid: 9, run: 2, wave: 3 }, // at a plain blow, round a circle (times the blow's strength), at a skid; a frame behind a rush, on a wave
  // cracks in the floor: at once at most; rays, each of `parts` pieces; s they stay, how dark; × the blow's reach, m at most
  crack: { n: 4, rays: 9, parts: 5, life: 3.5, see: 0.7, color: 0x1c1712, size: 0.85, most: 4.5 },
  // the shock ring: a dark band on the floor (a ring of light would whiten a bright floor): at once at most, s it lives, its
  // band's width (a share of its radius), from and to (shares of the blow's reach), how well seen
  ring: { n: 3, life: 0.45, band: 0.16, from: 0.35, to: 1.25, see: 0.55, color: 0x4a3f33 },
  trail: { n: 2, far: 14, tall: 0.8, at: 0.5, life: 0.35, see: 0.6, color: 0x8fa3c4 }, // the streak behind a rush: m long at most, × its height, s it stays
  shake: { far: 45 }, // m from the camera: a blow this far shakes nothing (nearer: by its strength)
};

const between = r => r[0] + Math.random() * (r[1] - r[0]);
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const seeded = i => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;

// cracks: jagged rays from a middle, lying flat, a unit out to their ends (the same every time: seeded)
function crackShape(C) {
  const pos = [];
  for (let i = 0; i < C.rays; i++) {
    let a = ((i + seeded(i) * 0.6) / C.rays) * Math.PI * 2, x = 0, z = 0;
    const len = (0.55 + 0.45 * seeded(i + 40)) / C.parts;
    for (let j = 0; j < C.parts; j++) {
      const w = 0.022 * (1 - j / C.parts) + 0.005, nx = x + Math.sin(a) * len, nz = z + Math.cos(a) * len, sx = Math.cos(a) * w, sz = -Math.sin(a) * w;
      pos.push(x - sx, 0, z - sz, x + sx, 0, z + sz, nx, 0, nz);
      [x, z] = [nx, nz];
      a += (seeded(i * 7 + j) - 0.5) * 1.1;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

export class BossFx {
  /**
   * @param scene  the three.js scene @param {import('./fight-fx.js').FightFx} fightFx  the camera's shake
   */
  constructor(scene, fightFx) {
    const B = BOSSFX, add = o => (scene.add(free(o)), (o.visible = false), o), dot = softDot();
    this.fightFx = fightFx;
    this.puffs = Array.from({ length: B.dust.n }, () => ({ mesh: add(new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: B.dust.color, transparent: true, opacity: 0, depthWrite: false }))), left: 0, life: 1, vx: 0, vy: 0, vz: 0, from: 1, to: 1 }));
    const shape = crackShape(B.crack);
    this.cracks = Array.from({ length: B.crack.n }, () => ({ mesh: add(new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: B.crack.color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }))), left: 0 }));
    const line = plainStreak(), beam = beamShape(STREAK.head);
    this.trails = Array.from({ length: B.trail.n }, () => ({ mesh: add(new THREE.Mesh(beam, new THREE.MeshBasicMaterial(over(line, B.trail.color, 0)))), id: 0, left: 0, from: null }));
    for (const t of this.trails) t.mesh.material.color.set(B.trail.color); // (a middle tone, not a light: it is laid over a bright floor)
    const band = new THREE.RingGeometry(1 - B.ring.band, 1, 64).rotateX(-Math.PI / 2);
    this.rings = Array.from({ length: B.ring.n }, () => ({ mesh: add(new THREE.Mesh(band, new THREE.MeshBasicMaterial({ color: B.ring.color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }))), left: 0, r: 1 }));
    this.next = 0;
    this.things = [...this.puffs, ...this.cracks, ...this.trails, ...this.rings].map(o => o.mesh);
    this.warm = HEAT.frames;
  }

  // a puff of dust from a place, going (vx, vz) and up
  puff(x, y, z, vx, vz) {
    const D = BOSSFX.dust, p = this.puffs[this.next++ % this.puffs.length], life = between(D.life);
    Object.assign(p, { left: life, life, vx, vz, vy: between(D.rise), from: D.size[0] * (0.7 + Math.random() * 0.6), to: D.size[1] * (0.7 + Math.random() * 0.6) });
    p.mesh.position.set(x, y + 0.3, z);
  }

  // dust round a circle of r m, thrown outwards (r 0: from one place, every way)
  round(x, y, z, r, n) {
    for (let i = 0; i < n; i++) {
      const a = ((i + Math.random()) / n) * Math.PI * 2, v = between(BOSSFX.dust.out);
      this.puff(x + Math.sin(a) * r, y, z + Math.cos(a) * r, Math.sin(a) * v, Math.cos(a) * v);
    }
  }

  /**
   * What the leaders did in this frame: the blows that landed (dust, cracks, a ring, a shake), a rush under way, a
   * wave rolling. Called after the creatures' views are put. @param {import('../shared/sim.js').Sim} sim
   * @param {import('./monster-views.js').MonsterViews} views @param camera  the three.js camera @param {number} moved  s the picture moves on in this frame
   */
  take(sim, views, camera, moved) {
    const B = BOSSFX, W = sim.world, eye = camera.position;
    for (const e of views.ends) {
      const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), near = clamp01(1 - Math.hypot(eye.x - e.x, eye.z - e.z) / B.shake.far);
      if (this.fightFx.jolt) this.fightFx.trauma = Math.min(1, this.fightFx.trauma + e.power * near);
      if (e.kind === 'blow') this.round(e.x + fx * e.r * 0.8, e.y, e.z + fz * e.r * 0.8, 0.3, B.puffs.blow);
      else if (e.kind === 'skid') for (let i = 0; i < B.puffs.skid; i++) this.puff(e.x + fx * e.r, e.y, e.z + fz * e.r, fx * between(B.dust.out) + (Math.random() - 0.5) * 4, fz * between(B.dust.out) + (Math.random() - 0.5) * 4);
      else {
        // a blow on a circle, a landing: dust all round it, cracks under it, a shock ring
        this.round(e.x, e.y, e.z, e.r * 0.6, Math.round(B.puffs.ring * (0.4 + 0.6 * e.power)));
        const ring = this.rings.find(o => o.left <= 0) || this.rings[0];
        Object.assign(ring, { left: B.ring.life, r: e.r });
        lay(ring.mesh, W, e.x, e.y, e.z);
        const c = this.cracks.find(o => o.left <= 0) || this.cracks[0];
        c.left = B.crack.life;
        lay(c.mesh, W, e.x, e.y, e.z);
        c.mesh.rotation.y = e.yaw;
        c.mesh.scale.setScalar(Math.min(B.crack.most, e.r * B.crack.size));
      }
    }
    views.ends.length = 0;
    if (!(moved > 0)) return;
    for (const m of sim.monsters.near) {
      if (!(m.boss || m.lead) || m.dead || m.gone) continue;
      const move = m.act ? MOVES[m.act] : null;
      // a rush under way (on the floor): dust behind it, a streak from where it began
      if (m.dash && !(m.lift > 0)) {
        let t = this.trails.find(o => o.id === m.id && o.from);
        if (!t) (t = this.trails.find(o => !o.from) || this.trails[0]), Object.assign(t, { id: m.id, from: { x: m.x, z: m.z } });
        const dx = m.x - t.from.x, dz = m.z - t.from.z, d = Math.hypot(dx, dz);
        t.left = B.trail.life;
        if (d > 0.5) {
          layBeam(t.mesh, m.x, m.y + m.h * B.trail.at, m.z, dx, 0, dz, Math.min(B.trail.far, d) / (STREAK.head - STREAK.tail), m.h * B.trail.tall, eye);
          for (let i = 0; i < B.puffs.run; i++) this.puff(m.x - (dx / d) * m.r + (Math.random() - 0.5) * m.r, m.y, m.z - (dz / d) * m.r + (Math.random() - 0.5) * m.r, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3);
        }
      } else for (const t of this.trails) if (t.id === m.id) t.from = null;
      // the wave of a crash: a wall of dust on its front
      const r = move && move.wave && m.after >= 0 ? moveR(m, move, m.chain) + m.after * move.waveV : 0;
      if (r > 0 && r < move.wave + m.r)
        for (let i = 0; i < B.puffs.wave; i++) {
          const a = Math.random() * Math.PI * 2;
          this.puff(m.x + Math.sin(a) * r, m.y, m.z + Math.cos(a) * r, Math.sin(a) * move.waveV * 0.3, Math.cos(a) * move.waveV * 0.3);
        }
    }
  }

  /** One frame of what is seen. @param {number} dt  s the picture moves on (0: it stands) */
  update(dt) {
    const B = BOSSFX;
    if (this.warm > 0) return void heat(this.things, --this.warm > 0);
    for (const p of this.puffs) {
      p.mesh.visible = p.left > 0;
      if (!p.mesh.visible) continue;
      const age = 1 - p.left / p.life, drag = Math.exp(-3 * dt);
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vx *= drag;
      p.vz *= drag;
      p.mesh.scale.setScalar(p.from + (p.to - p.from) * (1 - (1 - age) ** 2));
      p.mesh.material.opacity = B.dust.see * (1 - age) * Math.min(1, age * 8);
      p.left = Math.max(0, p.left - dt);
    }
    for (const c of this.cracks) {
      c.mesh.visible = c.left > 0;
      if (!c.mesh.visible) continue;
      c.mesh.material.opacity = B.crack.see * Math.min(1, (c.left / B.crack.life) * 2.5);
      c.left = Math.max(0, c.left - dt);
    }
    for (const r of this.rings) {
      r.mesh.visible = r.left > 0;
      if (!r.mesh.visible) continue;
      const age = 1 - r.left / B.ring.life;
      r.mesh.scale.setScalar(r.r * (B.ring.from + (B.ring.to - B.ring.from) * (1 - (1 - age) ** 3)));
      r.mesh.material.opacity = B.ring.see * (1 - age);
      r.left = Math.max(0, r.left - dt);
    }
    for (const t of this.trails) {
      t.mesh.visible = t.left > 0;
      if (!t.mesh.visible) continue;
      t.mesh.material.opacity = B.trail.see * (t.left / B.trail.life);
      t.left = Math.max(0, t.left - dt);
      if (t.left <= 0) t.from = null;
    }
  }
}
