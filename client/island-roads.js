// The island's roads on the page (the Sim's: shared/island-roads.js W.roads, W.decks):
//   the surfaces   a ribbon along every road, lying on its bed (on a bridge: at its deck's height), made of what the
//                  road is made of there (shared/island-road-look.js): in the first zone a country road (packed earth
//                  and gravel, a car's ruts in each way's lane, a puddle here and there, its edge ragged with grass
//                  growing into it, and grass down the middle of a side road), cobbles in its towns and villages and
//                  before them; asphalt with its lines elsewhere and on every bridge; the railway's ballast with its
//                  sleepers and rails;
//   the bridges    each deck's slab and parapets, its piers down to the ground or the water, its abutments.
// Built once, with the game, in squares of the map (ROADS.tile m): each square's every kind of surface is ONE thing
// of the scene, so what lies past the haze is not drawn (far-cull.js) and all of it has gone to the video card
// before she turns to it (first-sight.js). Three materials, no light of its own, nothing that changes later.
// A road's surface is ONE material whatever it is made of: what a point is made of comes with its corners (how much
// a country road, how much cobbled), and the shader draws it; so a square of road is one draw however many kinds it
// has. It is laid over the land as the trodden ground of the kits is (island-dress.js): see-through at its ragged
// edge, so the land's own grass is what shows there, and through the grassy crown of a side road.
import * as THREE from 'three';
import { roadTexture } from './scene.js';
import { ask } from './real-city-pics.js';
import { roadLook } from '../shared/island-road-look.js';
import { painted } from './paint.js';
import { WX } from './weather.js';
import { stream, PRIO } from './stream-loader.js';

// tile: m: the squares; lift: m a surface lies over its bed (and `step` more for each road in turn, up to `steps`: two
// roads that meet do not lie at one height); slab: a deck's thickness, m; rail: a parapet's [width, height], m;
// pier: one every so many of a deck's points (over `tall` m high: every `far`), where the deck is more than `clear` m over the ground: [its width at
// the least, m; a share of its height more]; foot: m a pier goes into the ground
export const ROADS = { tile: 1000, lift: 0.06, step: 0.006, steps: 8, slab: 1, rail: [0.35, 1], pier: { every: 2, tall: 12, far: 4, clear: 2.5, w: [1.6, 0.03] }, foot: 2 };
const COL = { concrete: 0x9c9a94, parapet: 0x7d8287, pier: 0x8c8a85 };

// How a road's surface looks (the picture's numbers, not the game's; m: metres of the world; [a, b]: on the Tract, on a side road).
//   fringe   m: a country road's ribbon reaches this far past its carriageway (its edge fades out on it; asphalt has none)
//   asphalt  rough: its roughness (its picture: scene.js roadTexture, 8 m long, as wide as the carriageway)
//   dirt     pic: the picture of its earth (tools/textures/road-tex.py), laid `m` wide, from `far` m [from, to] read
//            again `wide` times wider and turned by `turn` rad (a picture laid again and again is a pattern from afar);
//            mean: its colour while the picture has not come (sRGB); patch: m: where the asphalt ends, it ends in
//            patches this big; damp: [m across, m along] of its damp and dry patches, and how much darker .. lighter;
//            edge: m inside the carriageway's edge where its bare earth begins, out: m past it where it has faded out,
//            ragged: m: its edge wanders by [a long wave, a short one]; tufts: the share of its last `reach` m that
//            grass grows through, in clumps of `clump` m; rough: its roughness
//   ruts     each way's lane `lane` m off the middle, a car's wheels `gauge` m either side of it, a rut `w` m wide;
//            wander: m the ruts wander off their line [slowly, faster]; dark: a rut's colour times this; rough
//   crown    the middle between the two ways' inner ruts: w: m half its width; grass: how much of it grass covers (in
//            clumps); worn: m from an end of the road that meets another road [from, to] over which the crown and the
//            ruts come back (a junction is worn flat)
//   puddle   rut, pot: the levels of a noise 0..1 from which a place is a puddle: in a rut (long and narrow along
//            it), and anywhere on the carriageway (a pothole: small and round, fewer); dark: its bottom's colour times
//            this; sky: how much of the sky it mirrors [looked at from above, at a slant] (the haze's colour: the
//            sky's at the horizon, by day and by night); rough: its roughness; rim: of the noise's level round it
//            that is wet earth
//   setts    pic: the cobbles' picture (road-tex.py: rows across the road), laid `m` wide; mean: its colour while it
//            has not come; patch: m: where the cobbles begin, they come in patches this big, earth in their joints;
//            edge: m: their last line is this crisp, and wanders by `ragged` m; kerb: m: the edge stones, darker by
//            `dark`, grass between them in clumps (`grass`: the share of the kerb's width); rough
export const LOOK = {
  fringe: 1.6,
  asphalt: { rough: 0.9 },
  dirt: {
    pic: 'assets/tex/road-dirt.jpg', m: 4, far: [18, 70], wide: 3.1, turn: 0.7, mean: 0x9a8767, patch: 12,
    damp: [5, 22, 0.84, 1.1], edge: [0.35, 0.75], out: 1.2, ragged: [0.45, 0.16], tufts: [0.32, 1.5], clump: 0.42, rough: 0.96,
  },
  ruts: { lane: [2.45, 1.95], gauge: 0.78, w: 0.5, wander: [0.24, 0.1], dark: [0.8, 0.76, 0.72], rough: 0.82 },
  crown: { w: [1.2, 0.5], grass: [0.25, 0.72], worn: [5, 24] },
  puddle: { rut: 0.64, pot: 0.82, dark: 0.34, sky: [0.04, 0.42], rough: 0.12, rim: 0.06 },
  setts: { pic: 'assets/tex/road-setts.jpg', m: 2.6, mean: 0x6d6759, patch: 2.4, edge: 0.1, ragged: 0.22, kerb: 0.32, dark: 0.82, grass: 0.45, rough: 0.8 },
};

// the railway: ballast, a sleeper every 0.8 m, two rusty rails 1.5 m apart (the ribbon is ISLE.roads.w.rail wide)
function railTexture(w) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const x = c.getContext('2d'), u = m => 32 + (m / w) * 64;
  x.fillStyle = '#6a655e';
  x.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 900; i++) {
    x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.14)';
    x.fillRect(Math.random() * 64, Math.random() * 256, 2, 2);
  }
  x.fillStyle = '#3d3026';
  for (let k = 0; k < 10; k++) x.fillRect(u(-1.25), k * 25.6 + 8, u(1.25) - u(-1.25), 9);
  x.fillStyle = '#7a4a34';
  for (const side of [-0.76, 0.76]) x.fillRect(u(side) - 1, 0, 2, 256);
  return wrapped(c);
}
function wrapped(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// The shapes of one square of the map, gathered by their kind: `flat` surfaces (a point: place, picture's place),
// `way` ribbons (a point: place, and what the road is there: roadA, roadB), and `solid` boxes coloured by their corners.
class Pile {
  constructor() {
    this.pos = [];
    this.uv = [];
    this.nor = [];
    this.col = [];
    this.ra = [];
    this.rb = [];
    this.idx = [];
    this.last = null; // (a way's row of points this square took last: the next stretch of the same way goes on from it)
  }
  /** A four-cornered piece of a surface: its corners a, b (across the way at one end), c, d (at the other), each [x, y, z, u, v]. */
  quad(a, b, c, d) {
    const n = this.pos.length / 3;
    for (const p of [a, b, c, d]) (this.pos.push(p[0], p[1], p[2]), this.uv.push(p[3], p[4]));
    this.idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  }
  /**
   * A stretch of a way: its two rows of points across it (each point [x, y, z, ...roadA, ...roadB]), from the left
   * edge to the right; the row it begins with is shared with the stretch before it if this square took that one.
   */
  stretch(key, a, b) {
    const row = r => {
      const n = this.pos.length / 3;
      for (const p of r) (this.pos.push(p[0], p[1], p[2]), this.ra.push(p[3], p[4], p[5], p[6]), this.rb.push(p[7], p[8], p[9], p[10]));
      return n;
    };
    const i0 = this.last && this.last.key === key ? this.last.at : row(a), i1 = row(b);
    for (let k = 0; k + 1 < a.length; k++) this.idx.push(i0 + k, i0 + k + 1, i1 + k, i0 + k + 1, i1 + k + 1, i1 + k);
    this.last = { key: key + 1, at: i1 };
  }
  /** A box w wide, h high, d long, its middle at (x, y, z), turned by yaw (its length along the way) and tipped by pitch. */
  box(w, h, d, x, y, z, color, yaw = 0, pitch = 0) {
    const g = Pile.BOX.clone().applyMatrix4(M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, 0, 'YXZ')), S.set(w, h, d)));
    const P = g.attributes.position, N = g.attributes.normal, n = this.pos.length / 3;
    C.set(color);
    for (let i = 0; i < P.count; i++) (this.pos.push(P.getX(i), P.getY(i), P.getZ(i)), this.nor.push(N.getX(i), N.getY(i), N.getZ(i)), this.col.push(C.r, C.g, C.b));
    for (let i = 0; i < g.index.count; i++) this.idx.push(g.index.getX(i) + n);
    g.dispose();
  }
  mesh(material, kind) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    if (kind === 'solid') (g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)), g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)));
    else if (kind === 'surface') (g.setAttribute('roadA', new THREE.Float32BufferAttribute(this.ra, 4)), g.setAttribute('roadB', new THREE.Float32BufferAttribute(this.rb, 4)));
    else g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    if (kind !== 'solid') g.computeVertexNormals();
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.castShadow = kind === 'solid';
    m.receiveShadow = true;
    return m;
  }
}
Pile.BOX = new THREE.BoxGeometry(1, 1, 1);
const M4 = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), C = new THREE.Color();

// ---------------------------------------------------------------- the surface's shader
const f = v => (Number.isInteger(v) ? v.toFixed(1) : String(v));
const lin = hex => new THREE.Color(hex); // (sRGB hex → the light's own numbers)
const v3 = c => `vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`;
const two = (p, side) => `mix(${f(p[0])}, ${f(p[1])}, ${side})`;
const HEAD = `
uniform sampler2D uRoadAsphalt, uRoadDirt, uRoadSetts;
uniform float uRoadPics;
varying vec4 vRoadA; // m across (+ left), m along, m: its carriageway's half width, its own number
varying vec4 vRoadB; // a country road 0..1, cobbled 0..1, a side road (1) or the Tract (0), m to its nearer end that meets a road
float rHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float rNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(rHash(i), rHash(i + vec2(1.0, 0.0)), u.x), mix(rHash(i + vec2(0.0, 1.0)), rHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
`;
// (aa: m across a pixel: what is narrower than that far off is drawn as its share, not as a flicker)
// X: the painted looks' weather (client/look.js paint.weather.road), or null: a road wet with rain is darker and
// glossier, more of its ruts stand in water, and a puddle mirrors the sky's light (uWxWet, uWxMirror: client/weather.js)
function body(L, X = null) {
  const D = L.dirt, R = L.ruts, K = L.crown, P = L.puddle, T = L.setts, side = 'vRoadB.z';
  const dark = lin(0).setRGB(R.dark[0], R.dark[1], R.dark[2]);
  return `
float rRough = ${f(L.asphalt.rough)};
{
  float mirror = 0.0;
  float A = vRoadA.x, along = vRoadA.y, H = vRoadA.z, own = vRoadA.w;
  float dirtW = vRoadB.x, settsW = vRoadB.y, ends = vRoadB.w;
  float aa = max(fwidth(A), 0.002), far = length(vViewPosition);
  vec2 q = vec2(A + own * 13.0, along);
  // the asphalt, as it was: its picture as wide as the carriageway, its lines
  vec3 col = texture2D(uRoadAsphalt, vec2(A / (2.0 * H) + 0.5, along / 8.0)).rgb;
  float alpha = 1.0 - smoothstep(H - aa, H + aa, abs(A));
  if (dirtW > 0.001) {
    float worn = smoothstep(${f(K.worn[0])}, ${f(K.worn[1])}, ends), fine = smoothstep(0.03, 0.15, aa);
    float wob = ${f(R.wander[0])} * sin(along * 0.029 + own * 1.3) + ${f(R.wander[1])} * sin(along * 0.087 + own * 2.1), mid = abs(A - wob);
    // its earth: the picture twice (the second wider and turned, for afar); damp and dry patches along it
    vec2 eu = q / ${f(D.m)};
    vec3 earth = mix(texture2D(uRoadDirt, eu).rgb, texture2D(uRoadDirt, mat2(${f(Math.cos(D.turn) / D.wide)}, ${f(Math.sin(D.turn) / D.wide)}, ${f(-Math.sin(D.turn) / D.wide)}, ${f(Math.cos(D.turn) / D.wide)}) * eu + 0.37).rgb, smoothstep(${f(D.far[0])}, ${f(D.far[1])}, far));
    vec3 dc = mix(${v3(lin(D.mean))}, earth, uRoadPics);
    dc *= mix(${f(D.damp[3])}, ${f(D.damp[2])}, smoothstep(0.3, 0.8, rNoise(q / vec2(${f(D.damp[0])}, ${f(D.damp[1])}) + 3.7)));
    // the ruts: a car's two wheels in each way's lane
    float r = min(abs(mid - (${two(R.lane, side)} - ${f(R.gauge)})), abs(mid - (${two(R.lane, side)} + ${f(R.gauge)}))), rw = ${f(R.w / 2)};
    float rut = mix(1.0 - smoothstep(rw * 0.35, rw + aa, r), ${f((4 * R.w) / 10)}, smoothstep(rw * 0.5, rw * 2.5, aa)) * worn;
    dc *= mix(vec3(1.0), ${v3(dark)}, rut);
    float dr = mix(${f(D.rough)}, ${f(R.rough)}, rut);
    // its edge: ragged, the earth darker and greener by it, grass growing into it in clumps
    float rag = (rNoise(vec2(along * 0.09, sign(A) * 5.3 + own)) - 0.5) * ${f(2 * D.ragged[0])} + (rNoise(vec2(along * 0.7, A * 0.35 + own)) - 0.5) * ${f(2 * D.ragged[1])};
    float edge = H - ${two(D.edge, side)} + rag - abs(A);
    float da = smoothstep(-${f(D.out)}, 0.3, edge);
    dc = mix(dc, dc * vec3(0.86, 0.9, 0.76), 1.0 - smoothstep(0.0, 1.4, edge));
    float clump = mix(smoothstep(0.5, 0.75, rNoise(q / ${f(D.clump)} + 1.7)), 0.25, fine); // (a quarter of the ground, in clumps)
    da *= 1.0 - min(1.0, clump * ${f(D.tufts[0] / 0.25)}) * (1.0 - smoothstep(0.1, ${f(D.tufts[1])}, edge));
    // the crown: the middle between the ways' inner ruts, grass in clumps (on a side road the most of it)
    float cw = ${two(K.w, side)}, crown = (1.0 - smoothstep(cw - 0.25, cw + aa, mid)) * ${two(K.grass, side)} * worn;
    crown *= mix(smoothstep(0.25, 0.6, rNoise(q * vec2(1.1, 0.42) + 9.1) * 0.7 + rNoise(q * 3.1) * 0.3), 0.6, fine);
    da *= 1.0 - crown;
    // the puddles: long and narrow in a rut, a small round one here and there; wet earth round them; none by the
    // grassy edge or on the crown
${X ? `    dc *= mix(1.0, ${f(X.dark)}, uWxWet);
    dr = mix(dr, ${f(X.rough)}, uWxWet * 0.7);
` : ''}    float pr = (rNoise(vec2(A * 2.2, along * 0.3) + own * 1.7) * 0.6 + rNoise(vec2(A * 5.0, along * 0.8) + 3.3) * 0.4) * smoothstep(0.3, 0.75, rut) - ${f(P.rut)}${X ? ` + ${f(X.rut)} * uWxWet` : ''};
    float pp = rNoise(q * vec2(0.85, 0.6) + 11.0) * 0.65 + rNoise(q * 2.3 + 5.0) * 0.35 - ${f(P.pot)}${X ? ` + ${f(X.pot)} * uWxWet` : ''} - fine * 0.3; // (none far off: a speck would sparkle)
    float pn = max(pr, pp) - 0.3 * (1.0 - smoothstep(0.4, 1.2, edge)) - crown * 0.5;
    float puddle = smoothstep(0.0, 0.025, pn), rim = smoothstep(-${f(P.rim)}, 0.0, pn) * (1.0 - puddle);
    dc = mix(dc, dc * 0.74, rim);
    dc = mix(dc, dc * ${f(P.dark)}, puddle);
    dr = mix(dr, ${f(P.rough)}, puddle);
    float slant = 1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0);
    mirror = puddle * mix(${f(P.sky[0])}, ${f(P.sky[1])}, slant * slant * slant);
${X ? `    mirror = max(mirror, uWxWet * ${f(X.sheen)} * slant * slant * (1.0 - crown) * da);
` : ''}
    // the cobbles: by a place; where they begin, in patches, earth in their joints
    if (settsW > 0.001) {
      vec3 sc = mix(${v3(lin(T.mean))}, texture2D(uRoadSetts, vec2(A, along) / ${f(T.m)}).rgb, uRoadPics);
      float sn = 0.1 + 0.8 * (rNoise(q / ${f(T.patch)} + 2.3) * 0.65 + rNoise(q / ${f(T.patch / 4)}) * 0.35), sw = smoothstep(sn - 0.05, sn + 0.05, settsW);
      sc = mix(sc, earth * 0.7, (1.0 - smoothstep(0.5, 1.0, settsW)) * (1.0 - smoothstep(0.035, 0.09, dot(sc, vec3(0.3, 0.59, 0.11)))) * uRoadPics);
      float se = H - abs(A) + (rNoise(vec2(along * 0.45, sign(A) * 3.1 + own)) - 0.5) * ${f(2 * T.ragged)}, kerb = 1.0 - smoothstep(${f(T.kerb)} - aa, ${f(T.kerb)} + aa, se);
      sc *= mix(1.0, ${f(T.dark)}, kerb);
      dc = mix(dc, sc, sw);
      mirror *= 1.0 - sw;
      da = mix(da, smoothstep(-${f(T.edge)} - aa, ${f(T.edge)} + aa, se) * (1.0 - kerb * min(1.0, clump * ${f(T.grass / 0.25)})), sw);
      dr = mix(dr, ${f(T.rough)}, sw);
    }
    // where the asphalt ends: in patches, not along a seam
    float pa = 0.12 + 0.76 * rNoise(q / ${f(D.patch)} + 5.1), d = smoothstep(pa - 0.12, pa + 0.12, dirtW);
    col = mix(col, dc, d);
    alpha = mix(alpha, da, d);
    rRough = mix(rRough, dr, d);
    mirror *= d;
  }
${X ? `  col = mix(col, col * mix(1.0, ${f(X.dark)}, uWxWet), 1.0 - step(0.001, dirtW));
  rRough = mix(rRough, mix(rRough, ${f(X.rough)}, uWxWet), 1.0 - step(0.001, dirtW));
` : ''}  diffuseColor = vec4(col, alpha);
${X ? '  totalEmissiveRadiance += uWxMirror * mirror;' : '#ifdef USE_FOG\n  totalEmissiveRadiance += fogColor * mirror;\n#endif'}
}
`;
}

/** The surfaces' one material: asphalt, a country road and cobbles, by what its corners say (see the head of this file). */
function surfaceMaterial() {
  const uniforms = { uRoadAsphalt: { value: roadTexture() }, uRoadDirt: { value: null }, uRoadSetts: { value: null }, uRoadPics: { value: 0 } };
  // (the pictures come when they come, as the land's do, and not at all with the graphics set low: real-city-pics.js;
  // until both have come, the earth and the cobbles are their mean colours)
  const PICS = [['uRoadDirt', LOOK.dirt.pic], ['uRoadSetts', LOOK.setts.pic]];
  ask(still => {
    let left = PICS.length;
    for (const [name, file] of PICS)
      stream.pic(file, PRIO.near).then(t => {
        if (!still()) return void t.dispose();
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        uniforms[name].value = t;
        if (--left === 0) uniforms.uRoadPics.value = 1;
      }, () => {});
  }, () => {
    uniforms.uRoadPics.value = 0;
    for (const [name] of PICS) (uniforms[name].value?.dispose(), (uniforms[name].value = null));
  });
  // (a hand over its bed, as the kits' ground lies: see-through, after it; over the railway where they cross)
  const mat = new THREE.MeshStandardMaterial({ roughness: LOOK.asphalt.rough, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const X = painted() && painted().weather ? painted().weather.road : null, text = body(LOOK, X);
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms, X ? { uWxWet: WX.uWxWet, uWxMirror: WX.uWxMirror } : {});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 roadA;\nattribute vec4 roadB;\nvarying vec4 vRoadA;\nvarying vec4 vRoadB;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoadA = roadA;\nvRoadB = roadB;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>' + HEAD + (X ? 'uniform float uWxWet;\nuniform vec3 uWxMirror;\n' : ''))
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + text)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rRough;');
  };
  mat.customProgramCacheKey = () => 'island-road';
  return { mat, uniforms };
}

/**
 * The island's roads on the stage.
 * @param scene @param W  the island (shared/island.js buildIsland)
 * @returns {{things: import('three').Mesh[], count: {surfaces: number, decks: number}, kinds: string[], uniforms: any}}
 *   uniforms: the surfaces' shader's (uRoadPics: 1 once the earth's and the cobbles' pictures have come)
 */
export function buildIslandRoads(scene, W) {
  const kinds = ['surface', 'rail', 'solid'], piles = new Map(), look = roadLook(W);
  const pile = (x, z, kind) => {
    const key = `${Math.floor(x / ROADS.tile)},${Math.floor(z / ROADS.tile)},${kind}`;
    let p = piles.get(key);
    if (!p) piles.set(key, (p = new Pile()));
    return p;
  };
  const yawOf = (dx, dz) => Math.atan2(dx, dz);

  // ---- the surfaces: a ribbon a road, its points across it on the ground under each (on a deck: at the deck's height)
  W.roads.forEach((rd, ri) => {
    const half = rd.w / 2, lift = ROADS.lift + (ri % ROADS.steps) * ROADS.step;
    const ground = (i, px, pz) => (rd.deck[i] ? Math.max(rd.hs[i], W.groundAt(px, pz)) : W.groundAt(px, pz)) + lift;
    if (rd.rail) {
      // the railway: three points across (its edges, its middle)
      const across = i => {
        const [x, z] = rd.pts[i], [tx, tz] = rd.tan[i];
        return [-1, 0, 1].map(s => {
          const px = x - tz * s * half, pz = z + tx * s * half;
          return [px, ground(i, px, pz), pz, (s + 1) / 2, rd.len[i] / 8];
        });
      };
      let a = across(0);
      for (let i = 1; i < rd.pts.length; i++) {
        const b = across(i), p = pile((rd.pts[i - 1][0] + rd.pts[i][0]) / 2, (rd.pts[i - 1][1] + rd.pts[i][1]) / 2, 'rail');
        p.quad(a[0], a[1], b[0], b[1]);
        p.quad(a[1], a[2], b[1], b[2]);
        a = b;
      }
      return;
    }
    // a road: five points across (where a country road's edge has faded out, its carriageway's edges, its middle),
    // each with what the road is there
    const dirt = look.dirt[ri], setts = look.setts[ri], ends = look.ends[ri], side = rd.kind === 'tract' ? 0 : 1;
    const across = i => {
      const [x, z] = rd.pts[i], [tx, tz] = rd.tan[i], out = half + LOOK.fringe * dirt[i];
      return [-out, -half, 0, half, out].map(o => {
        const px = x - tz * o, pz = z + tx * o;
        return [px, ground(i, px, pz), pz, o, rd.len[i], half, ri % 64, dirt[i], setts[i], side, ends[i]];
      });
    };
    let a = across(0);
    for (let i = 1; i < rd.pts.length; i++) {
      const b = across(i);
      pile((rd.pts[i - 1][0] + rd.pts[i][0]) / 2, (rd.pts[i - 1][1] + rd.pts[i][1]) / 2, 'surface').stretch(ri * 1e6 + i, a, b);
      a = b;
    }
  });

  // ---- the bridges: a slab and two parapets a stretch, piers under it, an abutment at each end
  for (const D of W.decks) {
    const rd = W.roads[D.ri], wid = rd.w + 1.6, P = ROADS.pier;
    for (let i = D.i0; i < D.i1; i++) {
      const [x0, z0] = rd.pts[i], [x1, z1] = rd.pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), yaw = yawOf(x1 - x0, z1 - z0);
      const h0 = rd.hs[i], h1 = rd.hs[i + 1], pitch = -Math.atan2(h1 - h0, len), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, mh = (h0 + h1) / 2, p = pile(mx, mz, 'solid');
      p.box(wid, ROADS.slab, len + 0.4, mx, mh - ROADS.slab / 2 - 0.02, mz, COL.concrete, yaw, pitch);
      for (const s of [-1, 1]) p.box(ROADS.rail[0], ROADS.rail[1], len + 0.4, mx + Math.cos(yaw) * (wid / 2 - 0.2) * s, mh + ROADS.rail[1] / 2, mz - Math.sin(yaw) * (wid / 2 - 0.2) * s, COL.parapet, yaw, pitch);
    }
    for (let i = D.i0; i <= D.i1; i++) {
      const [x, z] = rd.pts[i], yaw = yawOf(rd.tan[i][0], rd.tan[i][1]), top = rd.hs[i] - ROADS.slab, end = i === D.i0 || i === D.i1;
      if (end) pile(x, z, 'solid').box(wid + 0.6, 3, 2.4, x, top - 1.3, z, COL.pier, yaw); // (the abutment: under the deck's end, in the bank)
      else if ((i - D.i0) % (rd.hs[i] - W.groundAt(x, z) > P.tall ? P.far : P.every) === 0) {
        for (const s of rd.w < 6 ? [0] : [-1, 1]) {
          const px = x + Math.cos(yaw) * (wid / 2 - 2) * s, pz = z - Math.sin(yaw) * (wid / 2 - 2) * s, g = Math.min(W.groundAt(px, pz), W.groundAt(x, z));
          if (top - g < P.clear) continue;
          const w = P.w[0] + (top - g) * P.w[1];
          pile(x, z, 'solid').box(w, top - g + ROADS.foot, w, px, (top + g - ROADS.foot) / 2, pz, COL.pier, yaw);
        }
      }
    }
  }

  // ---- onto the stage: each square's each kind one thing of the scene
  const push = { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }; // (a surface lies a hand over its bed: far off the two would be one depth)
  const surface = surfaceMaterial();
  const mats = {
    surface: surface.mat,
    rail: new THREE.MeshStandardMaterial({ map: railTexture(W.roads.find(r => r.rail)?.w || 4.5), roughness: 1, ...push }),
    solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
  };
  const things = [];
  for (const [key, p] of piles) {
    const kind = key.slice(key.lastIndexOf(',') + 1), mesh = p.mesh(mats[kind], kind);
    mesh.name = 'island-road-' + kind;
    if (kind === 'surface') mesh.renderOrder = -0.5; // (see-through: after the kits' ground under it, before the water and the smoke)
    scene.add(mesh);
    things.push(mesh);
  }
  return { things, count: { surfaces: things.filter(m => m.name !== 'island-road-solid').length, decks: W.decks.length }, kinds, uniforms: surface.uniforms };
}
