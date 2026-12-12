// Grass in the wind (client/look.js paint.grass), as in the owner's reference: lush blades in waves of wind on the
// lawns, the parks and the meadows, dense round the camera and thinning out with the distance, never on a road or a
// pavement; each blade of the ground's own colour at its root (it melts into the land under it), lighter at its tip.
//
// How. One shape of a tuft (a few blades, three triangles each), drawn as many tufts as there are places for it: two
// bands round the camera, each a square of tiles that slide with it (a tile that leaves one side is filled anew on the
// other: its slot of the buffers is written, nothing is made or freed in the game). The near band is dense, the far
// band sparse; each fades the other in and out by the distance, in the shader, so nothing pops. The wind is the
// shader's too: a wave travelling across the field leans the blades (the tip the most), and each flutters a little on
// its own; where the wave leans them they catch more light (the waves are seen running over a meadow). The blades are
// lit as the ground under them (their normal is the ground's): the sun, the sky, the shadows of the trees, the hour —
// at night they are dark blue-green. Two draw calls, one shader, made with the game: the day changes numbers only.
//
// Where grass grows is asked of the map, by cells of CELL m (kept while the camera is near): in a real city (Warsaw)
// its greens and pitches but not its paths, water or squares; in МИД its lawns (W.urb `g` grass); in the open land
// every land but the sea, off the roads, the rivers, the ponds, the villages' earth, the airfield and the walls.
import * as THREE from 'three';
import { U, painted } from './paint.js';
import { WX } from './weather.js';

const CELL = 1; // m: the side of a cell of the map asked whether grass grows there
const EDGE = CELL * 0.75; // m: a cell's corner from its middle: what is kept off a path's edge, so that no tuft of the cell stands on it
const KEEP = 120000; // cells remembered at most (then forgotten all at once: the camera has gone far)
const TAU = Math.PI * 2;
const TUFT = 0.11; // m: how far a tuft's blades stand from its middle (the far band's: 2.5 times: fewer tufts cover the ground)
const lin = hex => new THREE.Color(hex); // (sRGB → as three.js keeps colours)
const NONE = { lush: 0, dry: 0, bloom: 0 }; // (a lawn of a city: no wild patches)

// one tuft: `n` blades round its middle, each of five points (root, middle, tip) bent outwards; a nominal height of 1
// (the shader stretches it to the tuft's). aBlade: the blade's number (its own flutter) and how far up it a point is.
// `plain`: a blade is one triangle (the far band's: a blade there is a few pixels, its bend is not seen).
function tuftShape(n, wide, plain = false) {
  const pos = [], blade = [], idx = [];
  for (let b = 0; b < n; b++) {
    const a = b * 2.39996 + 0.3, ca = Math.cos(a), sa = Math.sin(a), k = 0.8 + 0.35 * ((b * 0.618) % 1), o = TUFT * (plain ? 2.5 : 1) * (0.4 + 0.6 * ((b * 0.382) % 1));
    // (across the blade: x; up: y; out from the tuft's middle: z — turned by `a`)
    for (const [x, y] of plain ? [[-0.5, 0], [0.5, 0], [0, 1]] : [[-0.5, 0], [0.5, 0], [-0.32, 0.5], [0.32, 0.5], [0, 1]]) {
      const lx = x * wide, lz = o + 0.18 * y * y; // (bent outwards, more at the tip)
      pos.push(lx * ca + lz * sa, y * k, -lx * sa + lz * ca);
      blade.push(b, y);
    }
    if (plain) idx.push(b * 3, b * 3 + 1, b * 3 + 2);
    else idx.push(...[0, 1, 2, 1, 3, 2, 2, 3, 4].map(k => b * 5 + k));
  }
  return { pos, blade, idx };
}

/** The grass's material: the ground's light (Lambert, as the land), placed and bent by its own vertex shader. @param {any} G  paint.grass */
function grassMaterial(G) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const tip = lin(G.tip[0]), w = G.wind, dir = [Math.sin(w.way), Math.cos(w.way)], k = TAU / w.wave, M = G.wild; // (the wild meadow's: not the map)
  const deep = lin(M.deep[0]), gold = lin(M.gold[0]), bloom = M.bloom.colors.map(lin);
  const f = n => (Number.isInteger(n) ? n.toFixed(1) : String(n)), v3 = c => `vec3( ${[c.r, c.g, c.b].map(f).join(', ')} )`;
  const fade = G.ring; // m: the ring, inside `near`, where the near band gives way to the far one
  // (the weather: client/weather.js. The wind's waves come in gusts, patches of calm between them, the harder the
  // wind blows; wet blades bent by a gust shine pale, seen against the light)
  const X = painted() && painted().weather ? painted().weather.grass : null, sheen = X ? lin(X.sheen[0]) : null, cross = [dir[1], -dir[0]];
  m.onBeforeCompile = sh => {
    sh.uniforms.uLookTime = U.uLookTime;
    if (X) Object.assign(sh.uniforms, { uWxWind: WX.uWxWind, uWxWet: WX.uWxWet, uLookSun: U.uLookSun });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aPos; // m: where the tuft stands (x, y, z) and its turn (rad)
attribute vec4 aLook; // its height (m: 0 none), the band (0 near, 1 far), its share (0..1: who goes first as it thins out), its tip (Grass.tipOf)
attribute vec3 aTint; // the ground's colour under it
attribute vec2 aBlade; // the blade's number, how far up it a point is (0..1)
uniform float uLookTime;
${X ? 'uniform float uWxWind, uWxWet;\nuniform vec3 uLookSun;\nvarying float vSheen;\n' : ''}varying float vGust;`)
      .replace('#include <color_vertex>', `{
	// (its tip: the meadow's light green; deep green in a lush patch, straw gold going to seed in a dry one; a
	// flower's colour in a drift of flowers)
	float lw = aLook.w;
	vec3 tipC = lw < 0.0 ? mix( ${v3(tip)}, ${v3(deep)}, - lw ) : lw < 1.5 ? mix( ${v3(tip)}, ${v3(gold)}, lw ) : lw < 2.5 ? ${v3(bloom[0])} : ${v3(bloom[1])};
	float tipK = lw < 0.0 ? mix( ${f(G.tip[1])}, ${f(M.deep[1])}, - lw ) : lw < 1.5 ? mix( ${f(G.tip[1])}, ${f(M.gold[1])}, lw ) : 1.0;
	vColor = mix( aTint * ${f(1 - G.root)}, mix( aTint, tipC, tipK ), aBlade.y );
}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3( 0.0, 1.0, 0.0 ); // (lit as the ground under it)')
      .replace('#include <begin_vertex>', `float gd = distance( aPos.xz, cameraPosition.xz );
	// (the near band out to its edge, the far band in from there and thinning out to its own: the tufts sink into the ground)
	float gk = aLook.y < 0.5 ? 1.0 - smoothstep( ${f(G.near - fade)}, ${f(G.near)}, gd )
		: smoothstep( ${f(G.near - fade)}, ${f(G.near)}, gd ) * ( 1.0 - smoothstep( ${f(G.far - G.fade)}, ${f(G.far)}, gd ) ) * smoothstep( aLook.z - 0.15, aLook.z, 1.0 - 0.7 * smoothstep( ${f(G.near)}, ${f(G.far)}, gd ) );
	float gh = aLook.x * gk, ct = cos( aPos.w ), st = sin( aPos.w );
	vec3 transformed = vec3( position.x * ct + position.z * st, position.y, - position.x * st + position.z * ct ) * gh;
	// the wind: a wave running along its way, the tip leaning the most; and each blade's own flutter
	float gw = 0.5 + 0.5 * sin( dot( aPos.xz, vec2( ${f(dir[0] * k)}, ${f(dir[1] * k)} ) ) - uLookTime * ${f(w.speed * k)} );
	gw *= gw;
${X ? `	// (gusts: broad fronts running a little across the waves, their line bent: where one passes the waves are deep, between two the grass all but stands)
	float gf = dot( aPos.xz, vec2( ${f(dir[0] * k * 0.23)}, ${f(dir[1] * k * 0.23)} ) ) - uLookTime * ${f(w.speed * k * 0.31)} + 1.9 * sin( dot( aPos.xz, vec2( ${f(cross[0] * k * 0.11)}, ${f(cross[1] * k * 0.11)} ) ) + 0.7 * sin( dot( aPos.xz, vec2( ${f(dir[0] * k * 0.07)}, ${f(dir[1] * k * 0.07)} ) ) ) );
	float gust = smoothstep( -0.35, 0.8, sin( gf ) );
	gw = gw * mix( 1.0, 0.25 + 1.15 * gust, ${f(X.gust)} ) * mix( 1.0, 0.75 + 0.25 * uWxWind, gust );
	float windK = 0.6 + 0.4 * uWxWind;` : '	float windK = 1.0;'}
	float lean = windK * ( ${f(w.lean)} * ( 0.3 + 0.7 * gw ) + ${f(w.sway)} * sin( uLookTime * 2.7 * windK + aLook.z * 31.0 + aBlade.x * 2.1 ) );
	float g2 = aBlade.y * aBlade.y;
	transformed.xz += vec2( ${f(dir[0])}, ${f(dir[1])} ) * lean * g2 * gh;
	transformed.y -= 0.5 * lean * lean * g2 * gh;
	transformed += aPos.xyz;
${X ? `	vec2 toIt = normalize( aPos.xz - cameraPosition.xz + 0.001 );
	vSheen = uWxWet * ${f(X.sheen[1])} * aBlade.y * ( 0.3 + 0.7 * min( gw, 1.0 ) ) * ( 0.35 + 0.65 * pow( max( dot( toIt, normalize( uLookSun.xz + 0.001 ) ), 0.0 ), 2.0 ) );
` : ''}	vGust = gw * aBlade.y;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGust;' + (X ? '\nvarying float vSheen;' : ''))
      // (both sides of a blade lit as its front: the ground's normal, no dark backs)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n\tnormal = normalize( vNormal );')
      // (a blade leaning in the wind shows more of its light side: the waves are seen running over the field)
      .replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb *= 1.0 + 0.22 * min( vGust, 1.2 );' + (X ? `\n\tdiffuseColor.rgb = mix( diffuseColor.rgb, ${v3(sheen)}, vSheen );` : ''));
  };
  m.customProgramCacheKey = () => 'paint-grass';
  return m;
}

/**
 * The land under the grass (client/terrain.js: its material, before it is first drawn): where it is green, the same
 * waves of wind run over it as over the blades, as broad strokes of light and shade, out to where no blade is drawn —
 * the far meadows move too. Nothing new is drawn: the land's own shader, built with the game, reads the hour's time.
 * @param material  the land's @param {any} G  the look's paint.grass
 */
export function dressLand(material, G) {
  const w = G.wind, k = TAU / w.wave, f = n => (Number.isInteger(n) ? n.toFixed(1) : String(n)), d = [Math.sin(w.way), Math.cos(w.way)];
  // (a land with a shader of its own, the island's pictures: client/island-ground.js, keeps it: this is worded after it)
  const own = Object.hasOwn(material, 'customProgramCacheKey') ? { word: material.onBeforeCompile, key: material.customProgramCacheKey() } : null;
  material.onBeforeCompile = sh => {
    if (own) own.word(sh);
    sh.uniforms.uLookTime = U.uLookTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLandW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvLandW = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uLookTime;\nvarying vec2 vLandW;')
      .replace('#include <color_fragment>', `#include <color_fragment>
	{
		// (how green the land is here: the waves run over meadows, not over sand, rock or snow)
		float green = clamp( ( diffuseColor.g - max( diffuseColor.r, diffuseColor.b ) ) * 8.0, 0.0, 1.0 );
		float gw = 0.5 + 0.5 * sin( dot( vLandW, vec2( ${f(d[0] * k)}, ${f(d[1] * k)} ) ) - uLookTime * ${f(w.speed * k)} );
		diffuseColor.rgb *= 1.0 + green * ${f(G.land)} * ( gw * gw - 0.35 );
	}`);
  };
  material.customProgramCacheKey = () => 'paint-land' + (own ? own.key : '');
}

// is a point (metres, x east, y north) inside rings of decimetres (even-odd)? (as client/real-city-scene.js inside)
function inside(rings, x, y) {
  let n = false;
  for (const r of rings)
    for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) {
      const ax = r[i] / 10, ay = r[i + 1] / 10, bx = r[k] / 10, by = r[k + 1] / 10;
      if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) n = !n;
    }
  return n;
}
// m from a point to a line of decimetre points
function lineDist(l, x, y) {
  let best = Infinity;
  for (let i = 2; i < l.length; i += 2) {
    const ax = l[i - 2] / 10, ay = l[i - 1] / 10, dx = l[i] / 10 - ax, dy = l[i + 1] / 10 - ay, q = dx * dx + dy * dy;
    const t = q > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / q)) : 0;
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

// A real city's greens, waters, ways, tracks, streams and squares by squares of BIN m (made once, the first time grass is asked there)
const BIN = 64;
const RAIL = 1.5, STREAM = 2; // m: half the bed of a railway's track, half a stream (client/real-city-scene.js draws them so wide)
const WALKED = new Set(['footway', 'path', 'cycleway', 'steps', 'pedestrian', 'crossing']); // the ways with no pavement beside them (real-city-scene.js FOOT)
function cityIndex(m) {
  const D = m.map, bins = new Map(), key = (a, b) => a * 4096 + b;
  const add = (kind, i, l, pad = 0) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let k = 0; k < l.length; k += 2) (x0 = Math.min(x0, l[k] / 10)), (x1 = Math.max(x1, l[k] / 10)), (y0 = Math.min(y0, l[k + 1] / 10)), (y1 = Math.max(y1, l[k + 1] / 10));
    for (let a = Math.floor((x0 - pad) / BIN); a <= Math.floor((x1 + pad) / BIN); a++)
      for (let b = Math.floor((y0 - pad) / BIN); b <= Math.floor((y1 + pad) / BIN); b++) {
        const k = key(a, b);
        if (!bins.has(k)) bins.set(k, { green: [], water: [], ways: [], areas: [], strips: [] });
        bins.get(k)[kind].push(i);
      }
  };
  D.green.forEach((g, i) => add('green', i, g[1]));
  D.water.forEach((p, i) => add('water', i, p[0]));
  D.r.forEach((r, i) => add('ways', i, r[2], r[0] / 20 + m.pavement + EDGE));
  // (the tracks' beds and the streams: lines of their own half width)
  const strips = [...(D.rail || []).map(r => [r[1], RAIL]), ...(D.streams || []).map(l => [l, STREAM])];
  strips.forEach((q, i) => add('strips', i, q[0], q[1] + EDGE));
  (D.areas || []).forEach((a, i) => add('areas', i, a[1]));
  return { bins, key, strips };
}

export class Grass {
  /**
   * @param scene @param W  the map @param {any} G  the look's paint.grass
   * @param land  the land's chunks (client/terrain.js): a meadow's blades take its colours under them
   */
  constructor(scene, W, G, land) {
    Object.assign(this, { scene, W, G, land });
    this.mat = grassMaterial(G);
    this.cells = new Map(); // the map's word on a cell: null (no grass) or {tint, lift, thick}
    this.cities = new WeakMap(); // a real city's index (cityIndex)
    this.lawns = null; // МИД's lawns by squares (urbLawns)
    this.k = 1; // the graphics setting's share of the tufts
    this.bands = [];
    this.build(1);
  }

  // The two bands' buffers, for a share of the tufts (the graphics setting: client/gfx.js `grass`)
  build(k) {
    for (const b of this.bands) this.scene.remove(b.mesh), b.mesh.geometry.dispose();
    const G = this.G;
    this.k = k;
    this.bands = [0, 1].map(band => {
      const T = G.tile[band], R = band ? G.far : G.near, n = Math.ceil((2 * R) / T) + 1, cap = Math.max(1, Math.round(T * T * G.per[band] * k));
      const shape = tuftShape(G.blades[band], G.wide[band] / ((G.high[0] + G.high[1]) / 2), band === 1), g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(shape.pos, 3));
      g.setAttribute('aBlade', new THREE.Float32BufferAttribute(shape.blade, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(shape.pos.length).fill(1), 3)); // (the shader colours it)
      g.setIndex(shape.idx);
      const count = n * n * cap, at = (name, size) => {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size);
        a.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(name, a);
        return a;
      };
      g.instanceCount = count;
      const attrs = { aPos: at('aPos', 4), aLook: at('aLook', 4), aTint: at('aTint', 3) };
      const mesh = new THREE.Mesh(g, this.mat);
      mesh.frustumCulled = false; // (it is wherever the camera is)
      mesh.receiveShadow = true; // (a tree's shadow lies on it as on the ground)
      mesh.name = 'grass';
      this.scene.add(mesh);
      return { band, T, R, n, cap, mesh, attrs, slots: new Array(n * n).fill(null) };
    });
  }

  /** The graphics setting: none on the lowest, its share of the tufts on the others. */
  setQuality(q) {
    const k = q.grass || 0;
    for (const b of this.bands) b.mesh.visible = k > 0;
    if (k > 0 && Math.abs(k - this.k) > 1e-6) this.build(k);
  }

  /**
   * Every frame: the tiles round the camera that are not filled yet, the nearest first, `tiles` of them (all at once
   * if `all`: as the game is built, or after a long way in one frame).
   * @param eye  the camera's place @param {boolean} [all]
   */
  update(eye, all = false) {
    if (!this.bands[0].mesh.visible) return;
    const want = [];
    for (const B of this.bands) {
      const h = (B.n - 1) / 2, ci = Math.floor(eye.x / B.T), cj = Math.floor(eye.z / B.T);
      for (let i = ci - Math.floor(h); i <= ci + Math.ceil(h); i++)
        for (let j = cj - Math.floor(h); j <= cj + Math.ceil(h); j++) {
          const s = (((i % B.n) + B.n) % B.n) + B.n * (((j % B.n) + B.n) % B.n), o = B.slots[s];
          if (o && o.i === i && o.j === j) continue;
          want.push({ B, s, i, j, d: Math.hypot((i + 0.5) * B.T - eye.x, (j + 0.5) * B.T - eye.z) });
        }
    }
    want.sort((a, b) => a.d - b.d);
    const n = all ? want.length : Math.min(want.length, this.G.tiles);
    for (let k = 0; k < n; k++) this.fill(want[k]);
    if (this.cells.size > KEEP) this.cells.clear();
  }

  // a tile into its slot: its tufts where the map has grass, the rest none (height 0)
  fill({ B, s, i, j }) {
    const W = this.W, G = this.G, { aPos, aLook, aTint } = B.attrs, base = s * B.cap;
    let seed = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ (B.band ? 0x5bd1e995 : 0)) | 0;
    const r = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
    for (let k = 0; k < B.cap; k++) {
      // (its place as the buffer keeps it, a 32-bit number: the map is asked of the very cell it stands in)
      const x = Math.fround((i + r()) * B.T), z = Math.fround((j + r()) * B.T), turn = r() * TAU, share = r(), tall = r(), tone = r(), c = this.at(x, z), o = base + k;
      if (!c || share > c.thick) {
        aLook.array[o * 4] = 0;
        continue;
      }
      aPos.array.set([x, Math.max(W.groundAt(x, z), c.lift), z, turn], o * 4);
      aLook.array.set([(G.high[0] + (G.high[1] - G.high[0]) * tall) * (1 + c.lush * G.wild.tall[0] + c.dry * G.wild.tall[1]), B.band, share / c.thick, this.tipOf(c, B.band, r())], o * 4);
      const v = 0.78 + 0.36 * tone; // (tuft by tuft lighter and darker: no two alike, as a lawn's are)
      aTint.array.set([c.tint[0] * v, c.tint[1] * v, c.tint[2] * (0.9 + 0.2 * tone)], o * 3);
    }
    for (const [a, size] of [[aPos, 4], [aLook, 4], [aTint, 3]]) {
      a.addUpdateRange(base * size, B.cap * size);
      a.needsUpdate = true;
    }
    B.slots[s] = { i, j };
  }

  // A tuft's tip (its aLook.w, the shader's words): less than 0 lush (deep green, as far as it is under 0), 0..1 dry
  // (gold), 2 a yellow flower, 3 a white one: in a drift of flowers (the far band only: near, the meadow's own
  // flowers stand, client/island-flora.js), a share of its tufts flower. @param c  the cell's word @param {number} band @param {number} luck  0..1, the tuft's own
  tipOf(c, band, luck) {
    const B = this.G.wild.bloom;
    if (band && c.bloom > 0 && luck < c.bloom * B.share) return luck < c.bloom * B.share * B.yellow ? 2 : 3;
    return c.dry > c.lush ? c.dry : -c.lush;
  }

  // the map's word on the cell a point is in (kept)
  at(x, z) {
    const a = Math.floor(x / CELL), b = Math.floor(z / CELL), key = a * 1048576 + b;
    let c = this.cells.get(key);
    if (c === undefined) this.cells.set(key, (c = this.ask((a + 0.5) * CELL, (b + 0.5) * CELL)));
    return c;
  }

  // does grass grow here: {tint: [r, g, b] linear, lift: m the ground it stands on is at least, thick: 0..1, lush, dry,
  // bloom: the wild meadow's patches there, 0..1 (island-ground.js wild)}, or null
  ask(x, z) {
    const W = this.W;
    if ((W.col && W.col.blocked(x, z)) || (W.dunAt && W.dunAt(x, z))) return null; // (a wall; a dungeon's stone floor)
    const m = W.realCityAt && W.realCityAt(x, z);
    if (m) return this.cityLawn(m, x, z);
    if (W.inCity(x, z, 4)) return this.urbLawn(x, z);
    if (W.cities && W.cities.slice(1).some(C => C.inside(x, z, 6))) return null;
    const land = W.biomeAt(x, z), A = W.decor && W.decor.airfield;
    if (land === 'sea' || (W.seaAt && W.seaAt(x, z)) || !W.roadClear(x, z, 1.5) || (W.riverAt && W.riverAt(x, z, 1.5))) return null;
    if (W.waterAt && W.waterAt(x, z) > W.groundAt(x, z)) return null; // (the island's water: a lake, a river's bed, the sea's edge)
    if (A && Math.abs(x - A.x) < A.len / 2 + 12 && z > A.z - A.w / 2 - 3 && z < A.z + 62) return null; // (the runway, its apron, the hangar)
    if (W.ponds.some(p => Math.hypot(x - p.x, z - p.z) < p.wr + 2) || W.villages.some(v => Math.hypot(x - v.x, z - v.z) < 70)) return null;
    if ((W.noVeg || []).some(q => x > q.minX && x < q.maxX && z > q.minZ && z < q.maxZ)) return null;
    if (W.infra && W.infra.paved(x, z, -0.4)) return null; // (a station's tarmac, a field's soil, a yard: shared/infra.js)
    if (W.camps.some(c => Math.hypot(x - c.x, z - c.z) < 12) || W.arenas.some(q => Math.hypot(x - q.x, z - q.z) < q.r + 20)) return null;
    const THIN = { desert: 0.2, canyon: 0.35, steppe: 0.7, mountains: 0.6, swamp: 0.8, forest: 0.5, taiga: 0.5 };
    // (the island's grounds say themselves how thick their grass is, none on its crust, glass, snow and sand: client/island-ground.js)
    const isle = this.land && this.land.isle, thin = isle ? isle.thin(x, z) : 0;
    if (thin >= 1) return null;
    const wild = isle ? isle.wild(x, z) : NONE; // (a wild meadow's patches: island-ground.js)
    return { tint: this.landTint(x, z), lift: -Infinity, thick: isle ? 1 - thin : THIN[land] ?? 1, lush: wild.lush, dry: wild.dry, bloom: wild.bloom };
  }

  // the land's own colour under a point: the vertex of its chunk nearest to it (client/terrain.js build)
  landTint(x, z) {
    const L = this.land, CH = 256, i = Math.floor(x / CH), j = Math.floor(z / CH), c = L && L.chunks.get(L.key(i, j));
    if (!c) return lin(this.G.lawn.park).toArray();
    const g = c.mesh.geometry, cs = g.attributes.color.array, STEP = g.attributes.position.array[3] - g.attributes.position.array[0];
    const nv = Math.round(CH / STEP) + 1, a = Math.round((x - i * CH) / STEP), b = Math.round((z - j * CH) / STEP), k = (b * nv + a) * 3;
    return [cs[k], cs[k + 1], cs[k + 2]];
  }

  // МИД's lawns (W.urb `g` grass): the plate's height is the ground they grow on
  urbLawn(x, z) {
    if (!this.lawns) {
      this.lawns = new Map();
      for (const o of this.W.urb)
        if (o.t === 'g' && o.k === 'grass')
          for (let a = Math.floor((o.x - o.w / 2) / BIN); a <= Math.floor((o.x + o.w / 2) / BIN); a++)
            for (let b = Math.floor((o.z - o.d / 2) / BIN); b <= Math.floor((o.z + o.d / 2) / BIN); b++) {
              const k = a * 4096 + b;
              if (!this.lawns.has(k)) this.lawns.set(k, []);
              this.lawns.get(k).push(o);
            }
    }
    const list = this.lawns.get(Math.floor(x / BIN) * 4096 + Math.floor(z / BIN)) || [];
    const o = list.find(q => Math.abs(x - q.x) < q.w / 2 - EDGE && Math.abs(z - q.z) < q.d / 2 - EDGE); // (no tuft over the plate's edge)
    if (!o) return null;
    // (the fountain in a park's middle stands in water)
    if (Math.hypot(x - o.x, z - o.z) < 5.5) return null;
    return { tint: lin(this.G.lawn.city).toArray(), lift: o.y, thick: 1, ...NONE };
  }

  // a real city's greens and pitches, off its ways, its water and its squares
  cityLawn(m, x, z) {
    let I = this.cities.get(m);
    if (!I) this.cities.set(m, (I = cityIndex(m)));
    const D = m.map, lx = x - m.x, ly = -(z - m.z), bin = I.bins.get(I.key(Math.floor(lx / BIN), Math.floor(ly / BIN)));
    if (!bin) return null;
    let wood = -1;
    for (const gi of bin.green) if (inside(D.green[gi].slice(1), lx, ly)) wood = Math.max(wood, D.green[gi][0] ? 1 : 0);
    let pitch = false;
    for (const ai of bin.areas) {
      const [kind, ...rings] = D.areas[ai];
      if (!inside(rings, lx, ly)) continue;
      if (D.areaKinds[kind] !== 'pitch') return null; // (a square, a car park, a playground lies over it)
      pitch = true;
    }
    if (wood < 0 && !pitch) return null;
    for (const wi of bin.water) if (inside(D.water[wi], lx, ly)) return null;
    // (a way, and the pavement each side of a street with cars; a track's bed)
    for (const ri of bin.ways) if (lineDist(D.r[ri][2], lx, ly) < D.r[ri][0] / 20 + (WALKED.has(D.roadKinds[D.r[ri][1]]) ? 0 : m.pavement) + EDGE) return null;
    for (const si of bin.strips) if (lineDist(I.strips[si][0], lx, ly) < I.strips[si][1] + EDGE) return null;
    return { tint: lin(wood > 0 ? this.G.lawn.wood : this.G.lawn.park).toArray(), lift: -Infinity, thick: wood > 0 ? 0.6 : 1, ...NONE };
  }
}
