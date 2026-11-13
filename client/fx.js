// Visual effects only: particles, flashes of light, short-lived meshes (rings, beams, scorch marks, telegraphs), camera shake.
// Nothing here changes the game; the effects are started from simulation events (client/views.js).
// The ground is hilly, so marks on the ground are draped over it (ground(x,z) gives its height).
import * as THREE from 'three';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const rand = (a, b) => a + Math.random() * (b - a);

export const glowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
export const fireColor = () => [0xff5a1a, 0xff8a24, 0xffc23a, 0xff3a10][(Math.random() * 4) | 0];

export class FX {
  constructor(scene, ground) {
    this.scene = scene;
    this.ground = ground; // (x, z) -> the height of the ground there
    this.fire = this.pool(600, true);
    this.smoke = this.pool(220, false);
    this.lights = [];
    for (let i = 0; i < 5; i++) {
      const l = new THREE.PointLight(0xff7a2a, 0, 24, 2);
      scene.add(l);
      this.lights.push({ l, t: 0, life: 1, peak: 0, follow: null });
    }
    this.li = 0;
    this.meshes = [];
    this.shake = 0;
    this.scorchMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  }
  pool(n, additive) {
    const arr = [];
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
      s.visible = false;
      this.scene.add(s);
      arr.push({ s, age: 0, life: 0, vel: V3(), g: 0, s0: 1, s1: 1, a: 1, on: false });
    }
    return { arr, i: 0 };
  }
  emit(pool, pos, vel, life, s0, s1, color, g = 0, a = 1) {
    const p = pool.arr[pool.i];
    pool.i = (pool.i + 1) % pool.arr.length;
    p.on = true;
    p.age = 0;
    p.life = life;
    p.s0 = s0;
    p.s1 = s1;
    p.g = g;
    p.a = a;
    p.vel.copy(vel);
    p.s.position.copy(pos);
    p.s.material.color.setHex(color);
    p.s.visible = true;
  }
  flame(pos, vel, life, s0, s1, g = 0) {
    this.emit(this.fire, pos, vel, life, s0, s1, fireColor(), g);
  }
  puff(pos, vel, life, s0, s1, color = 0x333333, a = 0.6) {
    this.emit(this.smoke, pos, vel, life, s0, s1, color, 0, a);
  }
  flash(pos, peak, life, color = 0xff7a2a, follow = null) {
    const L = this.lights[this.li];
    this.li = (this.li + 1) % this.lights.length;
    L.l.position.copy(pos);
    L.l.color.setHex(color);
    L.peak = peak;
    L.life = life;
    L.t = 0;
    L.follow = follow;
    return L;
  }
  add(mesh, life, upd) {
    this.scene.add(mesh);
    this.meshes.push({ m: mesh, age: 0, life, upd });
    upd(mesh, 0);
  }
  // a mark lying on the hills: a small grid whose points follow the ground
  scorch(x, z, r, life = 20) {
    const g = new THREE.PlaneGeometry(r * 2, r * 2, 6, 6);
    g.rotateX(-Math.PI / 2);
    const y0 = this.ground(x, z), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, this.ground(x + p.getX(i), z + p.getZ(i)) - y0 + 0.05);
    const m = new THREE.Mesh(g, this.scorchMat.clone());
    m.position.set(x, y0, z);
    this.add(m, life, (m, t) => (m.material.opacity = 0.55 * (t < 0.8 ? 1 : (1 - t) / 0.2)));
  }
  // a flat ring or disc on the ground that is never hidden by a slope (drawn over everything)
  onTop(geo, color, opacity, additive = false) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: false,
      side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    m.renderOrder = 10;
    return m;
  }
  // a red circle on the ground that fills up while a monster winds up a slam
  telegraph(x, z, r, dur) {
    const g = new THREE.Group();
    const edge = this.onTop(new THREE.RingGeometry(r - 0.18, r, 56), 0xff3030, 0.9);
    const fill = this.onTop(new THREE.CircleGeometry(r, 56), 0xff2020, 0.25);
    g.add(edge, fill);
    g.rotation.x = -Math.PI / 2;
    g.position.set(x, this.ground(x, z) + 0.08, z);
    this.add(g, dur, (g, t) => {
      fill.scale.setScalar(Math.max(0.01, t));
      edge.material.opacity = 0.5 + 0.5 * Math.abs(Math.sin(t * 12));
    });
  }
  update(dt) {
    for (const pool of [this.fire, this.smoke])
      for (const p of pool.arr) {
        if (!p.on) continue;
        p.age += dt;
        const t = p.age / p.life;
        if (t >= 1) {
          p.on = false;
          p.s.visible = false;
          continue;
        }
        p.vel.y += p.g * dt;
        p.s.position.addScaledVector(p.vel, dt);
        const sc = p.s0 + (p.s1 - p.s0) * t;
        p.s.scale.set(sc, sc, 1);
        p.s.material.opacity = p.a * (1 - t);
      }
    for (const L of this.lights) {
      if (L.peak <= 0) continue;
      L.t += dt;
      const k = Math.max(0, 1 - L.t / L.life);
      L.l.intensity = L.peak * k;
      if (L.follow) L.l.position.copy(L.follow);
      if (k <= 0) {
        L.peak = 0;
        L.follow = null;
        L.l.intensity = 0;
      }
    }
    for (let i = this.meshes.length - 1; i >= 0; i--) {
      const f = this.meshes[i];
      f.age += dt;
      const t = f.age / f.life;
      if (t >= 1) {
        this.scene.remove(f.m);
        f.m.traverse(o => {
          o.geometry?.dispose();
          o.material?.dispose?.();
        });
        this.meshes.splice(i, 1);
        continue;
      }
      f.upd(f.m, t);
    }
  }
  // a shake that fades with the distance to the camera
  bump(amount, pos, camPos) {
    const d = pos && camPos ? pos.distanceTo(camPos) : 0;
    this.shake = Math.max(this.shake, amount * Math.max(0, 1 - d / 60));
  }

  // ---------- composite effects ----------
  explosion(p, size, camPos) {
    this.flash(p, 140 * size, 0.9, 0xff8a24);
    this.bump(0.35 * size, p, camPos);
    for (let i = 0; i < 50 * size; i++)
      this.flame(p, V3(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(rand(3, 9) * size), rand(0.4, 0.8), rand(0.8, 1.6) * size, 0.3, -4);
    for (let i = 0; i < 18 * size; i++)
      this.puff(p.clone().add(V3(rand(-1, 1), rand(0, 1), rand(-1, 1))), V3(rand(-1, 1), rand(1.5, 3.5), rand(-1, 1)), rand(2, 3.5), 1.2 * size, 4 * size, 0x2c2c2c, 0.7);
    this.scorch(p.x, p.z, 2.6 * size + 0.6);
  }
  ring(x, z, r0, r1, life, color, op, additive) {
    const y = this.ground(x, z) + 0.1;
    this.add(this.onTop(new THREE.RingGeometry(0.1, 0.4, 48), color, op, additive), life, (m, t) => {
      m.position.set(x, y, z);
      m.rotation.x = -Math.PI / 2;
      const s = r0 + t * r1;
      m.scale.set(s, s, 1);
      m.material.opacity = op * (1 - t);
    });
  }
  stunBlast(x, z, r, camPos) {
    const y = this.ground(x, z), p = V3(x, y + 1.5, z);
    this.flash(p, 90, 0.9, 0xff8a24);
    this.bump(0.25, p, camPos);
    this.ring(x, z, 1, r * 2.4, 0.6, 0xffb12b, 1, true);
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * r, px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
      this.flame(V3(px, this.ground(px, pz) + 0.3, pz), V3(rand(-0.4, 0.4), rand(3, 7), rand(-0.4, 0.4)), rand(0.5, 0.9), rand(0.8, 1.4), 0.2, -2);
    }
    for (let i = 0; i < 12; i++) this.puff(V3(x + rand(-2, 2), y + 1.5, z + rand(-2, 2)), V3(0, rand(1, 2), 0), 2, 1, 3, 0x3a3a3a, 0.5);
    this.scorch(x, z, r * 1.1);
  }
  // the sun beam: short glowing pieces that follow the hills
  beam(x, z, dx, dz, len, wid, camPos) {
    const seg = 4, n = Math.max(1, Math.ceil(len / seg));
    const at = s => V3(x + dx * s, this.ground(x + dx * s, z + dz * s) + 1.2, z + dz * s);
    const piece = (a, b, w, color, op, life, k) => {
      const l = a.distanceTo(b) + 0.3, m = new THREE.Mesh(new THREE.BoxGeometry(w, w, l),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.lookAt(b);
      this.add(m, life, (m, t) => {
        const s = Math.max(0.01, t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85);
        m.scale.set(s * k, s * k, 1);
        m.material.opacity = op * s;
      });
    };
    for (let i = 0; i < n; i++) {
      const a = at(i * seg), b = at(Math.min(len, (i + 1) * seg));
      piece(a, b, 0.55, 0xfff3c0, 1, 0.75, 1);
      piece(a, b, wid * 0.75, 0xff8a24, 0.5, 0.85, 1.1);
    }
    const mid = at(len / 2);
    this.flash(mid, 160, 1.0, 0xffc06a);
    this.flash(at(0), 80, 0.6, 0xffe0a0);
    this.bump(0.55, at(0), camPos);
    for (let s = 0; s < len; s += 0.7) {
      const p = at(s);
      this.flame(p, V3(rand(-1.5, 1.5), rand(0.5, 3), rand(-1.5, 1.5)), rand(0.5, 0.9), rand(1, 1.8), 0.2);
      if (s % 2.1 < 0.7) this.scorch(p.x, p.z, 1.6, 25);
    }
    const end = at(len);
    for (let i = 0; i < 25; i++) this.flame(end, V3(rand(-4, 4), rand(1, 6), rand(-4, 4)), 0.7, 1.5, 0.3, -3);
  }
  slam(x, z, r, camPos) {
    const y = this.ground(x, z);
    this.bump(0.5, V3(x, y + 0.5, z), camPos);
    this.ring(x, z, 1, r * 1.8, 0.5, 0xd9c9a8, 0.9, false);
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      this.puff(V3(x + Math.cos(a) * r * 0.6, y + 0.4, z + Math.sin(a) * r * 0.6), V3(Math.cos(a) * 4, rand(0.5, 1.5), Math.sin(a) * 4), 1.1, 0.8, 2.6, 0xa89a80, 0.55);
    }
  }
  levelUp(x, y, z) {
    this.flash(V3(x, y + 2, z), 70, 1.2, 0xffe08a);
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * Math.PI * 2, r = rand(0.3, 1.1);
      this.emit(this.fire, V3(x + Math.cos(a) * r, y + rand(0, 0.5), z + Math.sin(a) * r), V3(0, rand(3, 7), 0), rand(0.8, 1.3), 0.5, 0.1, 0xffe08a);
    }
  }
  // your car arrives: a puff of dust and a flash
  arrive(x, y, z) {
    this.flash(V3(x, y + 1.5, z), 30, 0.6, 0xfff0d0);
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      this.puff(V3(x + Math.cos(a) * 2, y + 0.5, z + Math.sin(a) * 2), V3(Math.cos(a) * 3, rand(0.5, 1.5), Math.sin(a) * 3), 1.2, 1, 3, 0xbfb6a0, 0.55);
    }
  }
}
