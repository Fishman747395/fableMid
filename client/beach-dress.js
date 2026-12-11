// The beach where the game begins, dressed (where each piece lies: shared/beach-scatter.js; its numbers there:
// config/beach.js; the shore's water, wet sand and sky are client/island.js's and the looks'). It decides nothing:
//   grass     tufts of dune grass on the dry sand, swaying a little (crossed blades of a picture painted here)
//   bits      shells, pebbles and seaweed lying on the sand, most along the wrack line (a picture of sixteen cells)
//   stones, driftwood   low plain shapes by the water
//   tracks    her car's tyre tracks from where it waits to the road, laid on the sand
//   signpost  where the tracks meet the road: its arms point to Hope and to the harbour's village (the places' names)
//   lights    by night: a halo round each lamp of the harbour within reach, and their pools on the sand; the
//             waystone's ring of light on the ground (faint by day)
// One instanced mesh a kind: some ten draws in all. Made with the game, so that its shaders are built before the first
// frame; hidden with the walls' dress on «Низкие» (gfx.js PRESETS dress). The night only changes numbers.
import * as THREE from 'three';
import { BEACH } from '../shared/config/beach.js';
import { beachScatter } from '../shared/beach-scatter.js';
import { stonesOf } from '../shared/waystones.js';
import { WAYSTONES } from '../shared/config/waystones.js';
import { glowTex } from './fx.js';
import { HEAT } from './fx-parts.js';
import { t as tr } from './i18n.js';
import { stream, PRIO } from './stream-loader.js';

// The picture's numbers. grass: its blades' colours from root to tip (sRGB), its tufts' tints (dry gold to green),
// sway: m its tips move, a second; bits: the shells' and pebbles' colours; stone, wood: their colours; track: how dark
// the ruts are; sign: its post and boards (m), wood, ink; lamp: m its head stands over its foot (a kit lamp-post), the
// halo's size, m, its colour; pool: m across its light on the sand, how strong; ring: the waystone's ring of light,
// m [inner, outer] past the kerb's middle, its colour, how strong by day and by night; lift: m over the sand
export const LOOK = {
  grass: { root: '#9a9350', tip: '#e6dca0', tints: [0xfff4d6, 0xd6e0a8], sway: [0.06, 1.3] },
  bits: { shell: ['#f1e6d4', '#e8c9b0', '#d9b8a0', '#f6efe6'], pebble: ['#8a8378', '#a49a8a', '#6f6a62'], weed: ['#3f4a26', '#56502a'] },
  stone: 0x8a8174, wood: 0xa49582,
  track: { dark: 0.22, fade: 12 }, // how dark the ruts are; m over which they fade out at either end
  sign: { post: [0.12, 2.6], board: [1.5, 0.34, 0.05], wood: 0x7a5a3a, paper: '#e8d6b0', ink: '#3a2a1a' },
  lamp: { high: 2.75, halo: 1.6, color: 0xffc27a, pier: 1.7 },
  pool: { size: 7, k: 0.55, color: 0xffa850 },
  ring: { r: [-0.15, 0.22], color: 0x6fe6ff, day: 0.35, night: 0.9 },
  lift: 0.025,
  pic: 'assets/tex/beach-bits.webp', // the bits' picture (ChatGPT's, cut out: tools/hf/cutout.py); a painted stand-in until it comes
};
const NIGHT_ON = 0.01; // how much of the night there must be for the lamps to be drawn at all
const hash = (a, b) => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const texOf = (c, repeat = false) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
};

// ---------------------------------------------------------------- pictures
// dune grass: thin blades from the bottom edge, curving, darker at the root. Made as raw pixels, not a canvas's: the
// see-through pixels round the blades keep the blades' colour (a canvas keeps them black, and a far tuft, its picture
// shrunk, would be drawn with a black fringe: a dark bush on the sand)
function bladesPic() {
  const c = canvas(128, 128), x = c.getContext('2d'), G = LOOK.grass;
  for (let i = 0; i < 38; i++) {
    const r = k => hash(i, k), x0 = 14 + r(1) * 100, lean = (r(2) - 0.5) * 80, top = 6 + r(3) * 64, w = 1.1 + r(4) * 1.4;
    const g = x.createLinearGradient(0, 128, 0, top);
    g.addColorStop(0, G.root);
    g.addColorStop(1, G.tip);
    x.strokeStyle = g;
    x.lineWidth = w;
    x.beginPath();
    x.moveTo(x0, 128);
    x.quadraticCurveTo(x0 + lean * 0.3, (128 + top) / 2, x0 + lean, top);
    x.stroke();
  }
  const px = x.getImageData(0, 0, 128, 128).data, tip = new THREE.Color(G.tip);
  for (let i = 0; i < px.length; i += 4)
    if (px[i + 3] < 8) (px[i] = tip.r * 255), (px[i + 1] = tip.g * 255), (px[i + 2] = tip.b * 255);
  const t = new THREE.DataTexture(new Uint8Array(px), 128, 128);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = true;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
// sixteen cells: shells (fans, cones), pebbles, seaweed; transparent round them
function bitsPic() {
  const c = canvas(512, 512), x = c.getContext('2d'), B = LOOK.bits;
  for (let k = 0; k < 16; k++) {
    const cx = (k % 4) * 128 + 64, cy = Math.floor(k / 4) * 128 + 64, r = i => hash(k, i);
    x.save();
    x.translate(cx, cy);
    x.rotate(r(1) * Math.PI * 2);
    if (k < 7) {
      // a shell: a fan of ribs
      x.fillStyle = B.shell[k % B.shell.length];
      x.beginPath();
      x.moveTo(0, 26);
      x.arc(0, 26, 46, -Math.PI * 0.82, -Math.PI * 0.18);
      x.closePath();
      x.fill();
      x.strokeStyle = 'rgba(120,90,70,.45)';
      x.lineWidth = 2;
      for (let i = -3; i <= 3; i++) {
        x.beginPath();
        x.moveTo(0, 26);
        x.lineTo(Math.sin(i * 0.2) * 44, 26 - Math.cos(i * 0.2) * 44);
        x.stroke();
      }
    } else if (k < 12) {
      // a few pebbles
      for (let i = 0; i < 3 + (k % 3); i++) {
        x.fillStyle = B.pebble[(k + i) % B.pebble.length];
        x.beginPath();
        x.ellipse((r(i + 2) - 0.5) * 60, (r(i + 7) - 0.5) * 60, 10 + r(i + 12) * 16, 8 + r(i + 17) * 10, r(i + 22) * 3, 0, Math.PI * 2);
        x.fill();
      }
    } else {
      // a tangle of seaweed
      x.strokeStyle = B.weed[k % B.weed.length];
      x.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        x.lineWidth = 3 + r(i + 2) * 4;
        x.beginPath();
        x.moveTo((r(i + 3) - 0.5) * 30, (r(i + 4) - 0.5) * 30);
        x.bezierCurveTo((r(i + 5) - 0.5) * 110, (r(i + 6) - 0.5) * 110, (r(i + 8) - 0.5) * 110, (r(i + 9) - 0.5) * 110, (r(i + 10) - 0.5) * 100, (r(i + 11) - 0.5) * 100);
        x.stroke();
      }
    }
    x.restore();
  }
  return texOf(c);
}
// a rut: pressed sand with the tread's bars across it
function treadPic() {
  const c = canvas(32, 128), x = c.getContext('2d');
  x.fillStyle = 'rgba(70,52,30,.55)';
  x.fillRect(4, 0, 24, 128);
  x.fillStyle = 'rgba(60,44,24,.6)';
  for (let y = 0; y < 128; y += 16) x.fillRect(5, y, 22, 7);
  return texOf(c, true);
}
// a signpost's board: a place's name, an arrow's point to the right
function boardPic(name) {
  const c = canvas(512, 112), x = c.getContext('2d'), S = LOOK.sign;
  x.fillStyle = S.paper;
  x.beginPath();
  x.moveTo(8, 8);
  x.lineTo(440, 8);
  x.lineTo(504, 56);
  x.lineTo(440, 104);
  x.lineTo(8, 104);
  x.closePath();
  x.fill();
  x.fillStyle = S.ink;
  x.font = 'bold 46px Georgia, serif';
  x.textBaseline = 'middle';
  x.fillText(name, 30, 58, 400);
  return texOf(c);
}

// ---------------------------------------------------------------- shapes
// a tuft: three crossed quads standing on the ground, their normals up (lit as the ground is, not dark on one side)
function tuftShape() {
  const pos = [], uv = [], nor = [], idx = [];
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3, cx = Math.cos(a) / 2, cz = Math.sin(a) / 2, o = pos.length / 3;
    pos.push(-cx, 0, -cz, cx, 0, cz, cx, 1, cz, -cx, 1, -cz);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
// a stone: a low lumpy round shape
function stoneShape() {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.78 + hash(i, 3) * 0.4;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.55, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}
// a piece of driftwood: a bleached bent log with a stub of a branch, lying along z, a metre long
function woodShape() {
  const log = new THREE.CylinderGeometry(0.07, 0.1, 1, 6, 4, false).rotateX(Math.PI / 2), p = log.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin(p.getZ(i) * 3) * 0.06);
  const stub = new THREE.CylinderGeometry(0.03, 0.045, 0.32, 5).rotateZ(1.1).translate(0.12, 0.04, 0.18);
  const g = mergeTwo(log, stub);
  g.computeVertexNormals();
  return g;
}
function mergeTwo(a, b) {
  const flat = q => (q.index ? q.toNonIndexed() : q), A = flat(a), Bg = flat(b), g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const x = A.attributes[name], y = Bg.attributes[name], arr = new Float32Array(x.array.length + y.array.length);
    arr.set(x.array);
    arr.set(y.array, x.array.length);
    g.setAttribute(name, new THREE.BufferAttribute(arr, x.itemSize));
  }
  return g;
}

// ---------------------------------------------------------------- the dress
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

export class BeachDress {
  /** @param scene  the three.js scene @param W  the island's map @param glow  what glows (client/glow.js root) */
  constructor(scene, W, glow) {
    const D = beachScatter(W);
    this.root = new THREE.Group();
    this.lights = new THREE.Group();
    this.on = !!D;
    this.time = { value: 0 };
    this.heat = HEAT.frames;
    this.worn = false;
    if (!D) return;
    this.root.name = 'beachDress';
    this.lights.name = 'beachLights';
    const ground = (x, z) => W.groundAt(x, z);
    const inst = (geo, mat, list, put) => {
      const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
      list.forEach((a, i) => {
        put(a, i);
        m.setMatrixAt(i, _m.compose(_v, _q.setFromEuler(_e), _s));
      });
      m.count = list.length;
      m.instanceMatrix.needsUpdate = true;
      m.frustumCulled = false; // (instances spread over the whole beach: its box is the one shape's)
      this.root.add(m);
      return m;
    };
    // ---- the grass: swaying at its tips by the time (one number a frame)
    const grassMat = new THREE.MeshLambertMaterial({ map: bladesPic(), alphaTest: 0.4, side: THREE.DoubleSide });
    const time = this.time, sway = LOOK.grass.sway;
    grassMat.onBeforeCompile = sh => {
      sh.uniforms.uBeachTime = time;
      sh.vertexShader = 'uniform float uBeachTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vec4 bw = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  transformed.x += sin(uBeachTime * ${sway[1].toFixed(2)} + bw.x * 0.31 + bw.z * 0.17) * ${sway[0].toFixed(3)} * uv.y;`);
      // (its normals point up, and stay up on the blades' back faces: a two-sided material turns them down there, and a
      // tuft seen from behind would be drawn unlit, black)
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
    };
    grassMat.customProgramCacheKey = () => 'beach-grass';
    const tints = LOOK.grass.tints.map(h => new THREE.Color(h));
    const grass = inst(tuftShape(), grassMat, D.grass, ([x, z, yaw, s]) => {
      _v.set(x, ground(x, z) - 0.03, z);
      _e.set(0, yaw, 0);
      _s.set(s, s * 0.9, s);
    });
    D.grass.forEach((a, i) => grass.setColorAt(i, _c.copy(tints[0]).lerp(tints[1], a[4])));
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
    // ---- the bits on the sand: a cell of the picture each
    const bitsMat = new THREE.MeshLambertMaterial({ map: bitsPic(), alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    bitsMat.onBeforeCompile = sh => {
      sh.vertexShader = 'attribute vec2 aCell;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n  vMapUv = vMapUv * 0.25 + aCell;');
    };
    bitsMat.customProgramCacheKey = () => 'beach-bits';
    // (the picture in place of the stand-in when it comes: the same material, the same shader)
    stream.pic(LOOK.pic, PRIO.near).then(tex => ((tex.colorSpace = THREE.SRGBColorSpace), (tex.anisotropy = 4), (bitsMat.map = tex)), () => {});
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const bits = inst(flat, bitsMat, D.bits, ([x, z, yaw, s]) => {
      _v.set(x, ground(x, z) + LOOK.lift, z);
      _e.set(0, yaw, 0);
      _s.set(s, 1, s);
    });
    const cells = new Float32Array(Math.max(1, D.bits.length) * 2);
    D.bits.forEach((a, i) => ((cells[i * 2] = (a[4] % 4) * 0.25), (cells[i * 2 + 1] = 0.75 - Math.floor(a[4] / 4) * 0.25)));
    bits.geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
    // ---- stones and driftwood
    const stones = inst(stoneShape(), new THREE.MeshLambertMaterial({ color: LOOK.stone, flatShading: true }), D.rocks, ([x, z, yaw, s]) => {
      _v.set(x, ground(x, z) + s * 0.12, z);
      _e.set(0, yaw, 0);
      _s.set(s, s, s * 0.85);
    });
    const wood = inst(woodShape(), new THREE.MeshLambertMaterial({ color: LOOK.wood, flatShading: true }), D.wood, ([x, z, yaw, len]) => {
      _v.set(x, ground(x, z) + 0.05, z);
      _e.set(0, yaw, 0.15);
      _s.set(1, 1, len);
    });
    stones.castShadow = wood.castShadow = true;
    stones.receiveShadow = wood.receiveShadow = true;
    // ---- the tracks: each rut a strip laid on the sand, its tread repeating along it
    for (const rut of D.track) this.root.add(this.strip(rut, ground));
    // ---- the signpost
    if (D.sign) this.root.add(this.signpost(D.sign, ground));
    // ---- the lights: the harbour's lamps (kit lamp-posts within reach), the pier's lanterns, the signpost's lantern
    const S = W.begin, heads = [];
    for (const k of W.kits.list) if (k.kind === 'lamp-post' && Math.hypot(k.x - S.x, k.z - S.z) < BEACH.r + 60) heads.push([k.x, W.groundAt(k.x, k.z) + LOOK.lamp.high * (k.s || 1), k.z]);
    const pier = W.kits.sets.find(s => s.kind === 'pier' && s.at === 'harbour');
    if (pier) {
      const out = [[0, 1], [1, 0], [0, -1], [-1, 0]][pier.q], side = [-out[1], out[0]], top = (W.sea ?? 0) + 0.45 + LOOK.lamp.pier;
      for (const along of [-5, 5]) for (const e of [-1.2, 1.2]) heads.push([pier.x + out[0] * along + side[0] * e, top, pier.z + out[1] * along + side[1] * e]);
    }
    if (D.sign) heads.push([D.sign.x, ground(D.sign.x, D.sign.z) + LOOK.sign.post[1] + 0.25, D.sign.z]);
    this.halo = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(heads.flat(), 3)), new THREE.PointsMaterial({ map: glowTex, color: LOOK.lamp.color, size: LOOK.lamp.halo, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.halo.frustumCulled = false;
    this.lights.add(this.halo);
    this.pool = new THREE.MeshBasicMaterial({ map: glowTex, color: LOOK.pool.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const pools = new THREE.InstancedMesh(flat.clone(), this.pool, Math.max(1, heads.length));
    heads.forEach(([x, , z], i) => pools.setMatrixAt(i, _m.compose(_v.set(x, ground(x, z) + LOOK.lift * 2, z), _q.identity(), _s.set(LOOK.pool.size, 1, LOOK.pool.size))));
    pools.frustumCulled = false;
    this.root.add(pools);
    // ---- the waystone's ring of light on the ground, round its kerb
    const R = LOOK.ring;
    this.ringMat = new THREE.MeshBasicMaterial({ color: R.color, transparent: true, opacity: R.day, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    for (const s of stonesOf(W)) {
      if (Math.hypot(s.x - S.x, s.z - S.z) > BEACH.r || s.great) continue; // (the port's great stone has its own platform and light: harbour-view.js)
      const ring = new THREE.Mesh(new THREE.RingGeometry(WAYSTONES.r + R.r[0], WAYSTONES.r + R.r[1], 40).rotateX(-Math.PI / 2), this.ringMat);
      ring.position.set(s.x, s.y + LOOK.lift * 2, s.z);
      this.root.add(ring);
    }
    scene.add(this.root);
    glow.add(this.lights);
    // ---- the ruined port where the game begins (a map with W.harbour): its view's code and files come after the game's
    // own (the start screen waits for them as for a file: stream.hold), in the scene once its shaders are built
    /** @type {import('./harbour-view.js').HarbourView | null} */
    this.harbour = null;
    if (W.harbour)
      stream.hold(import('./harbour-view.js').then(m => m.harbourView(W)).then(v => v && stream.built(v.things).then(() => (scene.add(v.root), glow.add(v.glow), (this.harbour = v)))))
        .catch(e => console.warn('the harbour did not come:', e && e.message));
    this.counts = { grass: D.grass.length, bits: D.bits.length, stones: D.rocks.length, wood: D.wood.length, lights: heads.length };
  }

  // a rut: a strip `w` m wide along its points, on the sand, its tread repeating every metre
  strip(pts, ground) {
    const w = BEACH.track.w / 2, pos = [], uv = [], idx = [];
    let along = 0;
    pts.forEach(([x, z], i) => {
      const [nx, nz] = i < pts.length - 1 ? pts[i + 1] : pts[i - 1], dx = (i < pts.length - 1 ? nx - x : x - nx), dz = (i < pts.length - 1 ? nz - z : z - nz), l = Math.hypot(dx, dz) || 1, sx = -dz / l, sz = dx / l, y = ground(x, z) + LOOK.lift;
      if (i) along += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      pos.push(x - sx * w, y, z - sz * w, x + sx * w, y, z + sz * w);
      uv.push(0, along, 1, along);
      if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i - 2, 2 * i + 1, 2 * i);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    // (each end fades into the sand over `fade` m: the strength in the colour's alpha, a vertex a point)
    const len = along, col = [];
    let at = 0;
    pts.forEach(([x, z], i) => {
      if (i) at += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      const k = Math.min(1, at / LOOK.track.fade, (len - at) / LOOK.track.fade);
      col.push(1, 1, 1, k, 1, 1, 1, k);
    });
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: treadPic(), vertexColors: true, transparent: true, opacity: LOOK.track.dark * 2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.frustumCulled = false;
    return m;
  }

  // the signpost: a post and an arm a place, turned to it; the place's name on both faces of its board, read the right way
  // from either side. Two shapes: the wood (the post, the boards' edges) and the names (one picture, a row a board)
  signpost(sign, ground) {
    const S = LOOK.sign, [bw, bh, bd] = S.board, n = sign.to.length, pic = canvas(512, 112 * n), x = pic.getContext('2d');
    sign.to.forEach((to, i) => x.drawImage(boardPic(tr(to.name)).image, 0, 112 * i));
    const names = new THREE.MeshLambertMaterial({ map: texOf(pic), side: THREE.DoubleSide });
    const wood = [new THREE.BoxGeometry(S.post[0], S.post[1], S.post[0]).translate(0, S.post[1] / 2, 0)], faces = [];
    sign.to.forEach((to, i) => {
      const y = S.post[1] - 0.35 - i * 0.45, m = new THREE.Matrix4().makeRotationY(to.yaw).setPosition(0, y, 0);
      wood.push(new THREE.BoxGeometry(bd, bh, bw).translate(0, 0, bw / 2 - 0.1).applyMatrix4(m));
      // the two faces, a hair off the board; the row's v; the back face's u turned so its name reads from behind
      const v0 = 1 - (i + 1) / n, v1 = 1 - i / n;
      for (const side of [1, -1]) {
        const f = new THREE.PlaneGeometry(bw, bh).rotateY((side * Math.PI) / 2).translate((side * (bd / 2 + 0.004)), 0, bw / 2 - 0.1).applyMatrix4(m), uv = f.attributes.uv;
        for (let k = 0; k < uv.count; k++) uv.setXY(k, side > 0 ? 1 - uv.getX(k) : uv.getX(k), v0 + uv.getY(k) * (v1 - v0));
        faces.push(f);
      }
    });
    const g = new THREE.Group(), merge = list => list.reduce((a, b) => mergeTwo(a, b));
    const post = new THREE.Mesh(merge(wood), new THREE.MeshLambertMaterial({ color: S.wood })), boards = new THREE.Mesh(merge(faces), names);
    post.castShadow = true;
    g.add(post, boards);
    g.position.set(sign.x, ground(sign.x, sign.z), sign.z);
    return g;
  }

  /** The graphics' preset: the dress is worn above «Низкие». */
  setQuality(q) {
    this.worn = this.on && !!q.dress;
    this.root.visible = this.lights.visible = this.worn;
  }

  /** A frame: the grass sways, the lights by the night's share (0 by day .. 1). @param {number} night @param {number} t  s */
  update(night, t) {
    if (this.harbour) this.harbour.update(night, t);
    if (!this.on) return;
    this.time.value = t;
    // (the halos are of what glows: while any of it is seen the glow's pass is drawn, so by day they are hidden; for
    // the game's first frames they are not, so that their shader is built with the glow's, never in the first dusk)
    this.lights.visible = this.worn && (night > NIGHT_ON || this.heat-- > 0);
    this.halo.material.opacity = night;
    this.pool.opacity = LOOK.pool.k * night;
    this.ringMat.opacity = LOOK.ring.day + (LOOK.ring.night - LOOK.ring.day) * night;
  }
}
