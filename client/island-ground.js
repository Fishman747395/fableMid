// The island's ground: every land its own face (the game's second map: shared/island.js, its grounds:
// shared/island-ground.js). On the old map the ground is one flat colour a kind (terrain.js); the island's twelve
// lands were painted in those ten kinds and read as one land. Here:
//   its colour    a ground's own (LOOK.grounds: its plain, its upland, its forest floor, its steep side), run into
//                 its neighbours' across a border; written into the land's points, near (terrain.js: the squares round
//                 the camera) and far (island.js: the far land) by the same function, so that the far land is what
//                 she drives into;
//   its picture   a ground's grain (assets/tex/island-ground.jpg: the grounds one under another, packed by
//                 tools/textures/island-ground.py), laid by the place in the world (metres), as a real city's ground
//                 wears its pictures (real-city-ground.js). It gives the colour of the point its grain: the picture
//                 divided by its own mean colour, so that far off, where a picture is its mean, the ground is the
//                 point's colour again, the far land's.
// Which picture a place wears is a small map of the island (a ground a cell of the generator's, 20 m: on the level,
// and on a steep side), read where the place is, a little aside by a wave and a ragged noise: the pictures meet in a
// wandering edge, of one picture a point (read twice: as it is, and wider for afar; and the map: three reads a point).
// The material is built with the game, before the first frame, and never again: the pictures come when they come
// (not at all with the graphics set low: real-city-pics.js) into what the shader already reads.
import * as THREE from 'three';
import { islandGround, GROUNDS, VARIANT, VARIANTS } from '../shared/island-ground.js';
import { ask } from './real-city-pics.js';
import { stream, PRIO } from './stream-loader.js';
import { shoreGround } from './shore.js';

// The numbers of the picture (not of the game).
// grounds: each ground's colours (sRGB): c its plain ground, high its upland, wood its floor under the forest,
//   steep its steep sides; tuft: the colour its tufts of grass are multiplied by (terrain.js addGrass), none: no tuft;
//   thin: the share of its tufts left out; wild: how much of a wild meadow's patches it wears (0..1; `wild` below);
//   pic: the picture it wears, if another ground's (the turf's own is a mown lawn with daisies: Hope's land wears the
//   meadow's long grass and buttercups, in its own colours).
// wet: a ground by water: its colour times this (r, g, b).
// wood: how much of a forest's floor a place wholly under the forest is.
// rock: a slope (m a metre) from which a side begins to show its steep colour, how fast (a share a unit of slope)
//   and how much at most; from `cliff` on it is all of it, how fast.
// steep: the slope from which a side wears its steep picture; ragged: by so much more or less (a share of the
//   normal's height), by the noise.
// snow: its edge wanders by these waves [m, 1/m of x, of z]; on a slope it lies `slope` m higher a unit; over `soft` m.
// beach: m over the sea under which the ground turns to sand, all of it `soft` m lower; seabed: m under which it is the sea's floor.
// grain: the points' own noise, as on the old map (terrain.js GROUND): fine, patch (m), broad, warm.
// wild: a wild meadow, not a lawn: its grass grows in patches some metres to tens of metres across (two waves of
//   noise, `size` m), and where `field` is low (under `lush`) it is deep and dark, where it is high (over `dry`) it is
//   going to seed, gold: lush, dry: [from, to] of `field` over which a patch comes in; deep: the colour a lush patch
//   is multiplied by (r, g, b); gold: the colour a dry one is taken towards (sRGB), and how far at most. The same
//   field makes the blades over it taller, darker or gold (client/grass.js: `wild` of the ground). bloom: the drifts
//   of flowers, a noise of its own [m, from, to]: where it is over `from` a drift begins, full at `to` (the grass
//   flowers there: client/grass.js).
// bump: the ground's small unevenness, in the light only (the Sim's ground is as it was: her feet stand where they
//   stood): hummocks of `size` m, `deep` m high, and a finer grain of `fine` m, `fineDeep` m; `near` m of the screen's
//   pixel from which it fades out (no shimmer far off); hollow: how much darker the bottom of a hollow is.
// edge: where two pictures meet: wave: m the edge wanders, over waves of `long` m; ragged: m more, by a noise of
//   `grit` m (up close only).
// pic: aniso: how many times sharper at a slant; gain: how strong the grain is (0: none .. 1: the picture's own);
//   far: m from the camera from which the picture is laid `wide` times as wide and turned by `turn` rad, and where
//   it is only that (a picture laid again every few metres is a pattern from afar); fade: m from and to which its
//   grain falls to `faint` of itself (from a mountain the broad patches of the points' colours are the ground's face).
export const LOOK = {
  grounds: {
    turf: { c: 0x50884a, high: 0x709456, wood: 0x3f5c33, steep: 0x7a7062, tuft: [0.52, 0.72, 0.32], thin: 0, wild: 1, pic: 'meadow' },
    meadow: { c: 0x686a43, high: 0x78754f, wood: 0x3c4430, steep: 0x6a6258, tuft: [0.56, 0.58, 0.34], thin: 0, wild: 1 }, // (bleaker than Hope's turf: the way darkens towards МИД, pillar 3)
    dune: { c: 0xc4b88a, high: 0xb2ae7e, wood: 0x76804c, steep: 0xa39468, tuft: [0.78, 0.78, 0.46], thin: 0.6, wild: 0.3 },
    canyon: { c: 0xbe6842, high: 0xc98050, wood: 0x7c5231, steep: 0x9c4a2c, tuft: [0.75, 0.6, 0.38], thin: 0.7 },
    moss: { c: 0x2a6068, high: 0x3a7480, wood: 0x1f4a4c, steep: 0x56666a, tuft: [0.3, 0.62, 0.6], thin: 0.2 },
    steppe: { c: 0xc2924a, high: 0xcfa560, wood: 0x877a3a, steep: 0x8f7d5a, tuft: [0.92, 0.72, 0.3], thin: 0.1, wild: 0.6 },
    swamp: { c: 0x525a3a, high: 0x626a44, wood: 0x36462b, steep: 0x5a5a4c, tuft: [0.42, 0.5, 0.26], thin: 0.2, wild: 0.5 },
    crust: { c: 0xb6a4c8, high: 0xc8badc, wood: 0x8a80a2, steep: 0x9a8fb2, tuft: null, thin: 1 },
    ash: { c: 0x646263, high: 0x767272, wood: 0x3a3636, steep: 0x4a4648, tuft: null, thin: 1 },
    marble: { c: 0xd6d1c6, high: 0xe2ded4, wood: 0x8f9a70, steep: 0xbdb6a4, tuft: [0.66, 0.78, 0.4], thin: 0.5 },
    obsidian: { c: 0x241c1e, high: 0x30252a, wood: 0x241c1e, steep: 0x15131a, tuft: null, thin: 1 },
    granite: { c: 0x7e7972, high: 0x8c8882, wood: 0x5c5f52, steep: 0x7a7062, tuft: [0.5, 0.6, 0.34], thin: 0.8 },
    snow: { c: 0xeef2f7, high: 0xeef2f7, wood: 0xdfe6ee, steep: 0x7a7062, tuft: null, thin: 1 },
    sand: { c: 0xe6d2a8, high: 0xe6d2a8, wood: 0xcbb88a, steep: 0xcbb88a, tuft: null, thin: 1 },
  },
  seabed: 0xb8a678,
  wet: [0.74, 0.82, 0.72],
  wood: 0.85,
  rock: { from: 0.18, k: 2.5, most: 0.55, cliff: 0.6, cliffK: 1.4 },
  steep: 0.7, ragged: 0.06,
  snow: { waves: [[12, 0.021, 0.013], [8, 0.057, -0.041]], slope: 25, soft: 18 },
  beach: { h: 2.4, soft: 1.2, seabed: -0.5 },
  grain: { fine: 0.035, patch: 150, broad: 0.12, warm: 0.06 },
  wild: { size: [13, 37], lush: [0.44, 0.26], dry: [0.62, 0.8], deep: [0.6, 0.76, 0.6], gold: [0xb8a452, 0.42], bloom: [23, 0.6, 0.78] },
  bump: { size: 2.6, deep: 0.16, fine: 0.9, fineDeep: 0.05, near: [0.06, 0.5], hollow: 0.22 },
  edge: { wave: 9, long: 46, ragged: 1.6, grit: 1.3 },
  pic: { aniso: 4, gain: 1, wide: 6.7, turn: 0.6, far: [14, 60], fade: [70, 260], faint: 0.4 },
};
const FILE = 'assets/tex/island-ground';
const TAU = Math.PI * 2, NG = GROUNDS.length;
const lin = hex => new THREE.Color().setHex(hex); // (sRGB hex → the light's own numbers)

// ---------------------------------------------------------------- the shader
const f = v => (Number.isInteger(v) ? v.toFixed(1) : String(v));
const HEAD = `
uniform sampler2D uGMap;
uniform mediump sampler2DArray uGPic;
uniform float uGOn, uGMetres;
uniform vec3 uGBox, uGMean[${NG}];
varying vec3 gWP;
varying float gUp;
float gHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float gNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), u.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
`;
// (p: the place, m. The edge between two pictures: the map is read a little aside, by two slow waves and, up
// close, a ragged noise; a steep side reads the map's second ground. uGBox: the map's half side, m; a cell's side,
// m; cells a side)
const body = L => `
if (uGOn > 0.5) {
  vec2 p = gWP.xz;
  float near = 1.0 - smoothstep(0.05, 0.4, max(fwidth(p.x), fwidth(p.y)));
  float rag = gNoise(p * ${f(1 / L.edge.grit)}) - 0.5;
  vec2 q = p + ${f(L.edge.wave)} * vec2(sin(p.y * ${f(TAU / L.edge.long)} + 1.3 * sin(p.x * ${f(TAU / L.edge.long / 2.3)})), sin(p.x * ${f(TAU / L.edge.long / 1.21)} + 1.7 * sin(p.y * ${f(TAU / L.edge.long / 1.9)}))) + ${f(L.edge.ragged * 2)} * near * rag;
  vec2 ids = texture2D(uGMap, (q + uGBox.x + 0.5 * uGBox.y) / (uGBox.y * uGBox.z)).rg * 255.0;
  float layer = floor(mix(ids.r, ids.g, step(gUp + ${f(L.ragged * 2)} * rag, ${f(1 / Math.hypot(1, L.steep))})) + 0.5);
  // (the picture twice: as it is, and ${f(L.pic.wide)} times as wide and turned, from ${f(L.pic.far[0])} m off on: a picture laid
  // again and again is a pattern from afar; further still its grain fades to ${f(L.pic.faint)} of itself)
  vec2 uv = p / uGMetres;
  float far = distance(cameraPosition, gWP);
  vec3 px = mix(texture(uGPic, vec3(uv, layer)).rgb, texture(uGPic, vec3(mat2(${f(Math.cos(L.pic.turn) / L.pic.wide)}, ${f(Math.sin(L.pic.turn) / L.pic.wide)}, ${f(-Math.sin(L.pic.turn) / L.pic.wide)}, ${f(Math.cos(L.pic.turn) / L.pic.wide)}) * uv + 0.37, layer)).rgb, smoothstep(${f(L.pic.far[0])}, ${f(L.pic.far[1])}, far)) / uGMean[int(layer)];
  diffuseColor.rgb *= mix(vec3(1.0), px, ${f(L.pic.gain)} * mix(1.0, ${f(L.pic.faint)}, smoothstep(${f(L.pic.fade[0])}, ${f(L.pic.fade[1])}, far)));
}
`;

// The ground's small unevenness, in the light: the normal is bent by a field of hummocks (two waves of noise), the
// bottoms of the hollows a little darker; it fades out where a pixel is wider than `near` m (no shimmer far off).
// After three.js has worked out the normal (normal_fragment_maps: view space): bent in the world's space and back.
const bump = L => {
  const B = L.bump;
  return `
{
  vec2 p = gWP.xz;
  float bk = 1.0 - smoothstep(${f(B.near[0])}, ${f(B.near[1])}, max(fwidth(p.x), fwidth(p.y)));
  if (bk > 0.0) {
    float e = 0.2;
    float h0 = gBump(p), hx = gBump(p + vec2(e, 0.0)), hz = gBump(p + vec2(0.0, e));
    vec3 nW = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
    nW = normalize(nW - vec3(hx - h0, 0.0, hz - h0) * (bk / e) * smoothstep(0.5, 0.8, nW.y));
    normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
    diffuseColor.rgb *= 1.0 - ${f(B.hollow)} * bk * clamp(0.5 - h0 / ${f(2 * (B.deep + B.fineDeep))}, 0.0, 1.0);
  }
}
`;
};
// (more: the shore's own unevenness, the wind's ripples on dry sand: client/shore.js)
const bumpHead = (L, more = '') => {
  const B = L.bump;
  return `
float gBump(vec2 p) { return ${f(B.deep)} * gNoise(p * ${f(1 / B.size)}) + ${f(B.fineDeep)} * gNoise(p * ${f(1 / B.fine)} + 17.3)${more}; }
`;
};

// ---------------------------------------------------------------- the pictures
// The grounds' pictures, one under another in one file, as one thing of many layers on the video card: a layer is
// not its neighbour's (no bleeding at a far edge, as a sheet of pictures has). They come once, after the game is built.
function pictures(uni) {
  /** @type {THREE.DataArrayTexture | null} */
  let tex = null;
  ask(still => {
    if (typeof fetch === 'undefined') return;
    stream.json(FILE + '.json', PRIO.near).catch(() => null).then(info => {
      // (the file's grounds are the game's, in its order: a file packed for another list is not worn)
      if (!info || !still() || info.layers.join() !== GROUNDS.join()) return;
      stream.image(FILE + '.jpg', PRIO.near).then(img => {
        if (!still() || img.width !== info.size || img.height !== info.size * NG) return;
        const cv = document.createElement('canvas');
        cv.width = img.width;
        cv.height = img.height;
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        const px = ctx.getImageData(0, 0, cv.width, cv.height).data;
        tex = new THREE.DataArrayTexture(new Uint8Array(px.buffer, px.byteOffset, px.byteLength), info.size, info.size, NG);
        tex.format = THREE.RGBAFormat;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.magFilter = THREE.LinearFilter;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.generateMipmaps = true;
        tex.anisotropy = LOOK.pic.aniso;
        tex.needsUpdate = true;
        const mine = tex;
        stream.send(mine).then(() => { // (16 MB: to the video card in a frame of its own, stream-loader.js send)
          if (!still() || tex !== mine) return;
          const c = new THREE.Color();
          GROUNDS.forEach((k, i) => c.setRGB(info.mean[k][0] / 255, info.mean[k][1] / 255, info.mean[k][2] / 255, THREE.SRGBColorSpace).toArray(uni.uGMean.value, i * 3));
          uni.uGMetres.value = info.metres;
          uni.uGPic.value = tex;
          uni.uGOn.value = 1;
        });
      }, () => {});
    });
  }, () => {
    uni.uGOn.value = 0;
    uni.uGPic.value = null;
    if (tex) tex.dispose();
    tex = null;
  });
}

// ---------------------------------------------------------------- the ground
/** @type {WeakMap<object, ReturnType<typeof make>>} */
const made = new WeakMap();
/**
 * The island's ground on the page: one for a map (the land round the camera and the far land ask the same).
 * @param W  the island (shared/island.js buildIsland)
 * @returns {{ material: THREE.MeshStandardMaterial, uniforms: any,
 *   colour: (c: THREE.Color, x: number, z: number, h: number, slope: number) => THREE.Color,
 *   tuft: (x: number, z: number) => number[] | null, thin: (x: number, z: number) => number,
 *   wild: (x: number, z: number) => {lush: number, dry: number, bloom: number} }}
 *   material: the land's, with the pictures' shader; colour: the ground's colour at a place of height h and slope
 *   (m a metre), into c; tuft: the colour a tuft of grass is multiplied by there, null: none grows; thin: the
 *   share of the tufts left out there; wild: how lush and how dry a wild meadow's patch is there, and how much of a
 *   drift of flowers (0..1 each; the answer is one thing, written over at the next question)
 */
export function groundOf(W) {
  let g = made.get(W);
  if (!g) made.set(W, (g = make(W)));
  return g;
}

function make(W) {
  const G = islandGround(W), L = LOOK, names = GROUNDS.map(k => L.grounds[k]);
  // a ground's colours by what a place of it is (shared/island-ground.js VARIANT), its floor in a forest, its steep side
  const COL = new Float32Array(NG * VARIANTS * 3), WOOD = new Float32Array(NG * 3), STEEP = new Float32Array(NG * 3), t = new THREE.Color();
  names.forEach((g, i) => {
    lin(g.c).toArray(COL, (i * VARIANTS + VARIANT.plain) * 3);
    lin(g.high).toArray(COL, (i * VARIANTS + VARIANT.high) * 3);
    t.setHex(g.c);
    t.setRGB(t.r * L.wet[0], t.g * L.wet[1], t.b * L.wet[2]).toArray(COL, (i * VARIANTS + VARIANT.wet) * 3);
    lin(g.wood).toArray(WOOD, i * 3);
    lin(g.steep).toArray(STEEP, i * 3);
  });
  const SNOW = lin(L.grounds.snow.c), SAND = lin(L.grounds.sand.c), SEABED = lin(L.seabed), rock = new THREE.Color();
  const snowLine = W.mountain.snow;
  // a wild meadow's patches: how lush (dark) and how dry (gold) a place is, times how much its grounds wear them
  const WILD = new Float32Array(NG * VARIANTS), K = L.wild, GOLD = lin(K.gold[0]), wildOut = { lush: 0, dry: 0, bloom: 0 };
  names.forEach((g, i) => WILD.fill(g.wild || 0, i * VARIANTS, (i + 1) * VARIANTS));
  const wild = (x, z) => {
    const a = G.at(x, z);
    let k = 0;
    for (let i = 0; i < a.n; i++) k += a.w[i] * WILD[a.id[i]];
    k *= 1 - a.forest;
    const v = k > 0 ? 0.62 * noise2(x / K.size[0], z / K.size[0]) + 0.38 * noise2(x / K.size[1] + 41.7, z / K.size[1] - 13.1) : 0.5;
    wildOut.lush = k * smooth(K.lush[0], K.lush[1], v);
    wildOut.dry = k * smooth(K.dry[0], K.dry[1], v);
    wildOut.bloom = k > 0 ? k * smooth(K.bloom[1], K.bloom[2], noise2(x / K.bloom[0] - 71.3, z / K.bloom[0] + 29.9)) : 0;
    return wildOut;
  };

  const colour = (c, x, z, h, slope) => {
    const a = G.at(x, z), wood = a.forest * L.wood;
    let r = 0, g = 0, b = 0, sr = 0, sg = 0, sb = 0;
    for (let k = 0; k < a.n; k++) {
      const id = a.id[k] * 3, gr = ((a.id[k] / VARIANTS) | 0) * 3, w = a.w[k];
      r += w * (COL[id] + (WOOD[gr] - COL[id]) * wood);
      g += w * (COL[id + 1] + (WOOD[gr + 1] - COL[id + 1]) * wood);
      b += w * (COL[id + 2] + (WOOD[gr + 2] - COL[id + 2]) * wood);
      sr += w * STEEP[gr];
      sg += w * STEEP[gr + 1];
      sb += w * STEEP[gr + 2];
    }
    c.setRGB(r, g, b);
    // a steep side: its ground's rock, the more the steeper; a cliff is all rock
    const R = L.rock, side = Math.max(slope > R.from ? Math.min(R.most, (slope - R.from) * R.k) : 0, slope > R.cliff ? Math.min(1, (slope - R.cliff) * R.cliffK) : 0);
    if (side > 0) c.lerp(rock.setRGB(sr, sg, sb), side);
    // the snow cap (its edge wanders; on the ledges it lies lower than on the walls)
    let sn = snowLine + slope * L.snow.slope;
    for (const [m, kx, kz] of L.snow.waves) sn += m * Math.sin(x * kx + z * kz);
    if (h > sn - L.snow.soft) c.lerp(SNOW, Math.min(1, (h - sn + L.snow.soft) / L.snow.soft));
    // the beach and the sea's floor
    if (h < L.beach.seabed) c.copy(SEABED);
    else if (h < L.beach.h) c.lerp(SAND, Math.min(1, (L.beach.h - h) / L.beach.soft));
    // the points' own noise, so that a wide land is not one flat colour: a fine grain, and broad patches of lighter
    // and darker, warmer and cooler ground
    const N = L.grain, q = TAU / N.patch;
    const nn = 1 + (Math.sin(x * 0.173 + z * 0.091) + Math.sin(x * 0.051 - z * 0.137)) * N.fine
      + (Math.sin(x * q + z * q * 0.47 + 1.7) * Math.sin(z * q * 0.83 - x * q * 0.31) + 0.5 * Math.sin(x * q * 2.3 - z * q * 1.9)) * N.broad;
    const warm = Math.sin(x * q * 0.61 - z * q * 0.87 + 4.2) * N.warm;
    c.setRGB(c.r * nn * (1 + warm), c.g * nn, c.b * nn * (1 - warm));
    // a wild meadow's patches (not on the beach, the rock, the snow: what is not green keeps its colour)
    const m = wild(x, z), green = Math.min(1, Math.max(0, (c.g - Math.max(c.r, c.b)) * 12));
    if (green > 0 && m.lush + m.dry > 0) {
      const d = K.deep, l = m.lush * green;
      c.setRGB(c.r * (1 + (d[0] - 1) * l), c.g * (1 + (d[1] - 1) * l), c.b * (1 + (d[2] - 1) * l));
      c.lerp(GOLD, m.dry * green * K.gold[1]);
    }
    return c;
  };
  // the ground a place is most of
  const most = (x, z) => {
    const a = G.at(x, z);
    let best = 0;
    for (let k = 1; k < a.n; k++) if (a.w[k] > a.w[best]) best = k;
    return names[(a.id[best] / VARIANTS) | 0];
  };

  // which picture a cell wears: its ground on the level, and on a steep side
  const map = new Uint8Array(G.n * G.n * 2), PIC = names.map((g, i) => (g.pic ? GROUNDS.indexOf(g.pic) : i)); // (a ground that wears another's picture)
  for (let c = 0; c < G.n * G.n; c++) (map[c * 2] = PIC[G.flat[c]]), (map[c * 2 + 1] = PIC[G.steep[c]]);
  const mapTex = new THREE.DataTexture(map, G.n, G.n, THREE.RGFormat, THREE.UnsignedByteType);
  mapTex.needsUpdate = true; // (nearest, no smaller copies: a ground's number is not a colour to be mixed)
  const uniforms = {
    uGMap: { value: mapTex }, uGPic: { value: null }, uGOn: { value: 0 }, uGMetres: { value: 4 },
    uGBox: { value: new THREE.Vector3(G.half, G.cell, G.n) }, uGMean: { value: new Float32Array(NG * 3).fill(0.5) },
  };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
  const text = body(L), shore = shoreGround(W, L.beach); // (the shore in a painted look: wet sand, the swash, ripples; null: none)
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms, shore ? shore.uniforms : null);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 gWP;\nvarying float gUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ngWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\ngUp = normal.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>' + HEAD + (shore ? shore.head : '') + bumpHead(L, shore ? shore.bump : ''))
      .replace('#include <color_fragment>', '#include <color_fragment>\n{' + text + '}' + (shore ? shore.colour : ''))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + bump(L));
    if (shore) sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + shore.rough).replace('#include <opaque_fragment>', shore.shine + '#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => 'island-ground';
  pictures(uniforms);
  // (no tuft on the ground a kit laid: a path, a field, a square; fewer on trodden grass: shared/island-kits.js W.dress)
  const BARE = { earth: 1, cobble: 1, ash: 1, tilled: 1, crop: 1, wheat: 1, rape: 1, flax: 1, hay: 1, trod: 0.6 };
  const thin = (x, z) => Math.max(most(x, z).thin, (W.dress && BARE[W.dress.at(x, z)]) || 0);
  return { material, uniforms, colour, tuft: (x, z) => most(x, z).tuft, thin, wild };
}

// A smooth noise of the plane, 0..1, the same at every visit (a hash of the corners, eased between them): the meadow's
// patches (the page's own, no luck of the Sim's).
function hash2(i, j) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise2(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
}
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
