// The city's lights at night, in the looks whose day goes round (client/look.js `lights`): the street lamps of the
// city she plays in (a glow round each head and the pool of light it throws on the street), its traffic lights, the
// cars' head and tail lamps, and her headlights on the road before the car she drives. The shops' signs light up by
// themselves too (client/real-city-signs.js). The windows light up by themselves (the houses'
// shaders, by cityUniforms.uNight: client/real-city-facade.js).
//
// Pictures of light, not lamps of three.js: every real light makes every shader of the world dearer, and all of them
// are built again when one more is added. The one real light is her headlights' (a spot light, no shadows: `beam`),
// in the scene from the first frame on, by day too (at no strength): the shaders are built with it once.
// Day and night change only numbers here (how bright, what is seen): everything is drawn once as the game begins
// (HEAT frames: its shaders built, its shapes sent up), so the first night never builds a shader.
// Not in glow.js's bloom: what glows there knows no walls, and a city's lamps would glow through its houses.
import * as THREE from 'three';
import { glowTex } from './fx.js';
import { HEAT } from './fx-parts.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _n = new THREE.Vector3(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
const ON = 0.01; // how much of the night there must be for the lights to be drawn at all
// the pools lie over every layer of the city's ground (client/real-city-ground.js: layer l is drawn with polygonOffset
// -2l, -4l; the top one is 7): a pool a few centimetres over a street would be drawn under it at a distance
const GROUND_ON = 8;

// a soft round pool of light: bright in the middle, gone at the edge (its colour is the material's)
function poolTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/**
 * The lamps of the city she plays in: along its streets (the map's streets of that city: W.roads), every `every` m
 * along a side, on both sides of a wide street, their heads leaning over the road; and along its footways and
 * pedestrian streets (the city's own map: its squares and parks are crossed by them), lower, every `walk.every` m.
 * Where each head is, and the pool it throws on the ground. The same every time from the same map (no luck): a
 * picture's, not the Sim's (nothing in the game stands there).
 * @param W  the map @param L  the look's lamps (look.js LIGHTS.lamps)
 * @returns {{heads: Float32Array, pools: Float32Array, n: number}}  three numbers a head, sixteen (a matrix) a pool
 */
export function lampsOf(W, L) {
  const city = W.home && W.home.city, heads = [], pools = [];
  if (!city) return { heads: new Float32Array(0), pools: new Float32Array(0), n: 0 };
  // a lamp: its foot at x, z (y: the ground's there, or a deck's), its head `high` over it, leaning `lean` m along
  // (nx, nz); its pool `r` m wide, `mid` m along (nx, nz), lying on the ground as it slopes under it (a level one
  // would sink into it on one side)
  const lamp = (x, z, nx, nz, lean, mid, high, r, deckY) => {
    const at = (/** @type {number} */ o) => (deckY === null ? W.groundAt(x + nx * o, z + nz * o) : deckY);
    heads.push(x + nx * lean, at(0) + high, z + nz * lean);
    const px = x + nx * mid, pz = z + nz * mid, s = 1.5;
    if (deckY !== null) _n.set(0, 1, 0);
    else _n.set(W.groundAt(px - s, pz) - W.groundAt(px + s, pz), 2 * s, W.groundAt(px, pz - s) - W.groundAt(px, pz + s)).normalize();
    _q.setFromUnitVectors(_up, _n);
    _m.compose(_v.set(px, at(mid) + 0.06, pz), _q, _s.set(r * 2, 1, r * 2));
    pools.push(..._m.elements);
  };
  // every `every` m along a line of points (x, z), from `from` on; each: the point, the line's left, and on a deck
  const along = (pts, every, from, put) => {
    let run = 0, next = from;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], len = Math.hypot(bx - ax, bz - az);
      for (; len > 0 && next <= run + len; next += every) {
        const k = (next - run) / len;
        put(ax + (bx - ax) * k, az + (bz - az) * k, -(bz - az) / len, (bx - ax) / len, i, k);
      }
      run += len;
    }
  };
  for (const rd of W.roads) {
    if (rd.real !== city.id) continue;
    // (the other side's halfway between, as streets have them)
    for (const side of rd.w >= L.wide ? [1, -1] : [1])
      along(rd.pts, L.every, L.from + (side < 0 ? L.every / 2 : 0), (x, z, nx, nz, i, k) => {
        const kerb = (rd.w / 2 + 0.4) * side, deck = rd.deck[i - 1] && rd.deck[i];
        lamp(x + nx * kerb, z + nz * kerb, nx * side, nz * side, -L.out, -(L.out + 1), L.high, L.pool, deck ? rd.hs[i - 1] + (rd.hs[i] - rd.hs[i - 1]) * k : null);
      });
  }
  const D = city.map, F = L.walk;
  for (const [w, kind, line, over] of D ? D.r : []) {
    if (over || !F.kinds.includes(D.roadKinds[kind])) continue; // (not on a footbridge: its deck is not the ground's)
    const pts = [];
    for (let i = 0; i < line.length; i += 2) pts.push([city.x + line[i] / 10, city.z - line[i + 1] / 10]);
    along(pts, F.every, F.from, (x, z, nx, nz) => {
      const side = w / 20 + 0.3;
      lamp(x + nx * side, z + nz * side, nx, nz, 0, -side, F.high, F.pool, null);
    });
  }
  return { heads: new Float32Array(heads), pools: new Float32Array(pools), n: heads.length / 3 };
}

/**
 * The traffic lights at the city's crossings (the city's own map: a crossing is a short way over a street): one at each
 * end, `high` m over the ground, red or green by the crossing's number (the same every time).
 * @param W  the map @param S  the look's signals (look.js LIGHTS.signals) @returns {{pos: number[], col: number[]}}
 */
export function signalsOf(W, S) {
  const city = W.home && W.home.city, pos = [], col = [];
  if (!city || !city.map) return { pos, col }; // (a home that is no real city has no map of crossings)
  const D = city.map, kind = D.roadKinds.indexOf('crossing'), red = new THREE.Color(S.red).multiplyScalar(1.6), green = new THREE.Color(S.green).multiplyScalar(1.6);
  D.r.forEach(([, k, l], i) => {
    if (k !== kind || l.length < 4) return;
    const c = (i * 2654435761) % 7 < 4 ? red : green; // (a hash of its number: no luck)
    for (const j of [0, l.length - 2]) {
      const x = city.x + l[j] / 10, z = city.z - l[j + 1] / 10;
      pos.push(x, W.groundAt(x, z) + S.high, z);
      col.push(c.r, c.g, c.b);
    }
  });
  return { pos, col };
}

export class NightLights {
  /**
   * Built once, before the game's first frame (its light is in the scene from the start: the shaders are built with it).
   * @param scene @param W  the map @param L  the look's lights (look.js LIGHTS)
   * @param {Map<string, any>} models  the cars' models by kind (views.js loadModels: they say where each kind's lamps are)
   */
  constructor(scene, W, L, models) {
    this.L = L;
    this.models = models;
    this.root = new THREE.Group();
    scene.add(this.root);
    // the street lamps: where they all are, and the nearest of them drawn (chosen anew now and then)
    this.lamps = lampsOf(W, L.lamps);
    const A = L.lamps, n = Math.max(1, Math.min(this.lamps.n, A.most)), pools = Math.max(1, Math.min(this.lamps.n, A.mostPools));
    const heads = new THREE.BufferGeometry();
    heads.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.glows = new THREE.Points(heads, new THREE.PointsMaterial({ map: glowTex, color: A.color, size: A.size, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.pools = new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({ map: poolTex(), color: A.poolC, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 * GROUND_ON, polygonOffsetUnits: -4 * GROUND_ON }), pools);
    this.pools.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // (they are put anew round the camera: far-cull.js, which hides a thing by where it last stood, leaves them alone)
    for (const o of [this.glows, this.pools]) ((o.frustumCulled = false), this.root.add(o));
    this.chosen = -1; // s until the nearest are chosen again
    // the cars' lamps: one shape a kind of car (its four lamps), one material for all
    this.carMat = new THREE.PointsMaterial({ map: glowTex, size: L.cars.size, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.shapes = new Map();
    this.sample = new THREE.Points(this.shapeOf('sport'), this.carMat); // (drawn in the heat: the cars' lamps' shader)
    this.sample.frustumCulled = false;
    this.root.add(this.sample);
    // the neon under a car: a pool of its colour on the street, a child of its body (one material a colour: one shader)
    const U = L.cars.under;
    if (U) {
      const pic = poolTex(), flatU = new THREE.PlaneGeometry(U.w, U.l).rotateX(-Math.PI / 2);
      this.underMats = U.colors.map(c => new THREE.MeshBasicMaterial({ map: pic, color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 * GROUND_ON, polygonOffsetUnits: -4 * GROUND_ON }));
      this.underShape = flatU;
      this.underSample = new THREE.Mesh(flatU, this.underMats[0]); // (drawn in the heat: its shader)
      this.underSample.frustumCulled = false;
      this.root.add(this.underSample);
    }
    // the traffic lights: little glows of the cars' lamps' kind, all of them in one shape (they never move)
    const S = signalsOf(W, L.signals), sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(S.pos.length ? S.pos : [0, -HEAT.under, 0], 3));
    sg.setAttribute('color', new THREE.Float32BufferAttribute(S.col.length ? S.col : [0, 0, 0], 3));
    this.signals = new THREE.Points(sg, this.carMat);
    this.signals.frustumCulled = false; // (the whole city in one: its sphere is always in sight)
    this.root.add(this.signals);
    // her headlights: the one real light, always there (at no strength by day)
    this.beam = null;
    if (L.beam) {
      const B = L.beam;
      this.beam = new THREE.SpotLight(B.color, 0, B.reach, B.angle, B.soft, 1.2);
      scene.add(this.beam, this.beam.target);
    }
    this.warm = HEAT.frames; // frames left of the heat: everything drawn, seen or not
    this.night = 0;
  }

  /** A kind of car's four lamps, where its model has its nose and its tail (+z is its nose). @param {string} kind */
  shapeOf(kind) {
    let g = this.shapes.get(kind);
    if (g) return g;
    const C = this.L.cars, model = this.models && this.models.get(kind);
    const box = model ? new THREE.Box3().setFromObject(model.scene) : new THREE.Box3(new THREE.Vector3(-0.9, 0, -2.2), new THREE.Vector3(0.9, 1.3, 2.2));
    const half = (box.max.x - box.min.x) / 2, mid = (box.max.x + box.min.x) / 2, y = box.min.y + (box.max.y - box.min.y) * 0.32 + C.up;
    const head = new THREE.Color(C.head).multiplyScalar(1.6), tail = new THREE.Color(C.tail).multiplyScalar(1.6);
    const pos = [], col = [];
    for (const s of [-1, 1]) {
      pos.push(mid + s * half * C.front, y, box.max.z - 0.05, mid + s * half * C.back, y, box.min.z + 0.05);
      col.push(head.r, head.g, head.b, tail.r, tail.g, tail.b);
    }
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.shapes.set(kind, g);
    return g;
  }

  // the nearest lamps round the camera: the glows as far as the haze lets one see, the pools nearer
  choose(eye, far) {
    const { heads, pools, n } = this.lamps, A = this.L.lamps, P = this.glows.geometry.attributes.position, M = this.pools.instanceMatrix;
    const most = P.count, mostPools = M.count;
    let g = 0, p = 0;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(heads[i * 3] - eye.x, heads[i * 3 + 2] - eye.z);
      if (d < far && g < most) P.array.set(heads.subarray(i * 3, i * 3 + 3), 3 * g++);
      if (d < A.far && p < mostPools) M.array.set(pools.subarray(i * 16, i * 16 + 16), 16 * p++);
    }
    // (in the heat at least one of each is drawn, wherever: its shader is built, its shape sent up)
    this.glows.geometry.setDrawRange(0, Math.max(g, this.warm > 0 ? 1 : 0));
    this.pools.count = Math.max(p, this.warm > 0 ? 1 : 0);
    // (only what is drawn goes up to the video card again)
    for (const [a, k] of [[P, g * 3], [M, p * 16]]) if (k) (a.clearUpdateRanges(), a.addUpdateRange(0, k), (a.needsUpdate = true));
  }

  /**
   * Every frame, after the day has its hour.
   * @param {number} night  0 by day … 1 deep in the night (DayNight.night) @param eye  the camera's place
   * @param {number} far  m the haze hides everything at @param {number} dt  s of the frame
   * @param {{c:any}[]} cars  the cars drawn this frame @param carViews  their views (views.js CarViews)
   * @param mine  the car she drives and its view, or null
   */
  update(night, eye, far, dt, cars, carViews, mine) {
    const L = this.L, heat = this.warm > 0, on = night > ON || heat;
    this.night = night;
    this.root.visible = on;
    this.glows.material.opacity = night;
    this.pools.material.opacity = night * L.lamps.poolK;
    this.carMat.opacity = night;
    this.sample.visible = heat;
    if (heat) this.sample.position.set(eye.x, -HEAT.under, eye.z);
    if (this.underSample) {
      this.underSample.visible = heat;
      if (heat) this.underSample.position.set(eye.x, -HEAT.under, eye.z);
      for (const m of this.underMats) m.opacity = night * L.cars.under.see;
    }
    if (on && ((this.chosen -= dt) <= 0 || heat)) ((this.chosen = L.lamps.every2), this.choose(eye, far));
    // the cars' lamps: each car drawn gets its kind's when first seen (a child of its body: it leans and goes with it)
    for (const { c } of cars) {
      const v = carViews.of(c);
      if (!v) continue;
      if (!v.lamps) v.body.add((v.lamps = new THREE.Points(this.shapeOf(c.hers ? 'hers' : c.type), this.carMat)));
      v.lamps.visible = on;
      const U = L.cars.under;
      if (U && v.under === undefined) {
        // (once a car: hers and the fast kinds' get theirs; the colour by its number)
        v.under = null;
        if (c.hers || U.kinds.includes(c.type)) {
          const n = c.hers ? 0 : 1 + (Math.abs(Number(String(c.id).replace(/\D/g, '')) || 0) % (U.colors.length - 1));
          v.under = new THREE.Mesh(this.underShape, this.underMats[n]);
          v.under.position.y = U.up;
          v.body.add(v.under);
        }
      }
      // (her own car's neon is on while she drives it: a car left standing has its lights' glow, not a pool of light under it)
      if (v.under) v.under.visible = on && !(c.hers && !(mine && mine.view === v));
    }
    if (this.warm > 0) this.warm--;
    // her headlights: on the road before the car she drives, at night
    const B = L.beam;
    if (!this.beam) return;
    this.beam.intensity = mine && night > ON ? B.power * night : 0;
    if (!mine || !mine.view) return;
    const v = mine.view, s = Math.sin(mine.at.yaw), k = Math.cos(mine.at.yaw), nose = v.axle + 1;
    this.beam.position.set(mine.at.x + s * nose, v.y + 0.9, mine.at.z + k * nose);
    this.beam.target.position.set(mine.at.x + s * (nose + B.ahead), v.y + 0.9 - B.down, mine.at.z + k * (nose + B.ahead));
    this.beam.target.updateMatrixWorld();
  }
}
