// The island on the page (the game's second map: shared/island.js). The land round the camera is drawn as on the old
// map (terrain.js: the island answers its questions); this is what the old map has not:
//   the far land   ONE coarse mesh of the whole island, always there: the ring of mountains, МИД on its peak, the
//                  view from the pass. The land is only loaded a kilometre round the camera and the haze hides the
//                  rest; this is cut away where the real land is loaded. Its colours are the lands' own, the same
//                  as the real land's (island-ground.js). Its haze is the island's (island-haze.js),
//                  the same as the real land's beside it: what is low lies in it, high ground stands out of it.
//   the spire      МИД's tower, seen over the ring of mountains from the far shores (island-spire.js)
//   the roads      their surfaces and the bridges (island-roads.js)
//   the places     the towns', villages' and camps' name boards (island-places.js)
//   the kits       the zone's dress: the places' houses and props, farms, camps, piers (island-kits.js), and the
//                  ground they wear: trodden squares, paths, fields (island-dress.js)
//   the flora      what grows round her feet, drawn only near: flowers, tall grass, bushes, wheat (island-flora.js)
//   the props      the lands' own things: hoodoos, crystals, skulls, dead trees, columns (island-props.js)
//   the water      the sea round the island with its bay, the lakes
// Built once, with the game: every shape and both shaders are there from the first frame.
import * as THREE from 'three';
import { paintWater, painted } from './paint.js';
import { Beyond, Beacon } from './vista.js';
import { groundOf, LOOK as GROUND_LOOK } from './island-ground.js';
import { buildSpire } from './island-spire.js';
import { buildIslandRoads } from './island-roads.js';
import { buildIslandPlaces } from './island-places.js';
import { IslandProps } from './island-props.js';
import { IslandKits } from './island-kits.js';
import { VillaView } from './villa-view.js';
import { buildGlens } from './glens.js';
import { IslandAnimals } from './island-animals.js';
import { IslandDress } from './island-dress.js';
import { IslandFlora } from './island-flora.js';
import { IslandSmoke } from './island-smoke.js';

/**
 * The map this page plays on, as its server says (serve.js: <body data-map>): 'island' (the default), or 'world'; or
 * the one a portal to the other map sent her to (?map= in the address: client/map-way.js). Online the server has a
 * room on each, and the page says which it is on (client/online.js).
 */
export const mapName = () => {
  const named = (typeof document !== 'undefined' && document.body?.dataset?.map) || 'island';
  const asked = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('map') : null;
  return asked === 'island' || asked === 'world' ? asked : named;
};

// The far land. every: it takes each so-manyth of the generator's cells (40 m); tiles: a side: so many pieces, each
// left out when the camera looks away; sink: m it lies under the true land (where both are drawn, the true one is
// seen); gap: m inside the loaded land's edge it is cut away from; drown: m under the sea a piece of it is not drawn at all;
// order: when it is drawn among what is seen through: after the clouds (clouds.js: -1), before everything else (0: the water, the smoke)
const FAR = { every: 2, tiles: 4, sink: 3, gap: 190, drown: 3, order: -0.5 };
// The snow on the far land is laid by its shader, a pixel at a time (its points are 40 m apart: a snow cap laid on
// them is a blur from afar): near the camera by the ground's own rule (island-ground.js: the snow's line, higher on a
// slope, its edge wandering), so that it is the snow the land round the camera wears where the two meet; further than
// SNOW.far m [from, to] the line wanders wider (SNOW.waves: [m, 1/m of x, of z]: the wide ones lay it higher on one
// massif than on the next, the short ones run it down the faces in tongues) and a steep face sheds a share of it
// (from the first slope on, `shed` of it from the second): from the zone the far range's upper faces are white in
// streaks over grey rock, not one white wall down to a level line (a white wall in the haze is as pale as the sky
// behind it).
// The faces' relief, for afar: under a high sun a steep face is one flat tone, and the haze takes the rest. Each point
// of the far land knows how far it stands over the mean of the land round it (RELIEF.round: m either way), a share
// of RELIEF.m m: a spur and a crest are lighter by `ridge` at most, a gully and a face's foot darker by `gully`. Laid
// by the snow's own distance (none near the camera: the land round her has none, and the two meet with no seam).
const RELIEF = { round: [80, 160], m: 70, ridge: 0.35, gully: 0.5 };
const SNOW = { far: [1500, 3000], waves: [[130, 0.0031, 0.0019], [80, -0.0053, 0.0041], [110, 0.019, -0.011], [70, -0.013, -0.023]], steep: [2.5, 7], shed: 0.65 };
// In a painted look (client/look.js paint.far) the mountains' lower slopes are dark with forest from afar, in patches,
// its upper edge wandering, and the snow lies lower from afar: a near range has its caps, and from the zone a
// mountain is three bands (wood, rock, snow), not one tone. Laid by the snow's own distance (none near the camera:
// the land round her wears the ground's own colours). `low` has none of it: its far land is as it was.
const FAR_WOOD = (P, f) => {
  if (!P) return '';
  const w = P.wood, c = new THREE.Color(w.c);
  return `
  float farWood = smoothstep(${f(w.from[0])}, ${f(w.from[1])}, vWorldP.y) * (1.0 - smoothstep(${f(w.top[0])}, ${f(w.top[1])}, vWorldP.y + ${f(w.wave[0])} * sin(vWorldP.x * ${f(w.wave[1])} + vWorldP.z * ${f(w.wave[2])})));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)}) * (1.0 + ${f(w.clump[2])} * sin(vWorldP.x * ${f(w.clump[0])} + 1.7 * sin(vWorldP.z * ${f(w.clump[1])})) * sin(vWorldP.z * ${f(w.clump[0])} - 1.3 * sin(vWorldP.x * ${f(w.clump[1])}))), farWood * farOff * ${f(w.k)});`;
};
const FAR_SNOW = (W, f = v => v.toFixed(4), P = painted() && painted().far) => {
  const L = GROUND_LOOK.snow, c = new THREE.Color(GROUND_LOOK.grounds.snow.c), wave = list => list.map(([m, kx, kz]) => `${f(m)} * sin(vWorldP.x * ${f(kx)} + vWorldP.z * ${f(kz)})`).join(' + ');
  return `{
  vec3 farN = normalize(vFarN);
  float farS = sqrt(max(0.0, 1.0 - farN.y * farN.y)) / max(farN.y, 0.05), farOff = smoothstep(${f(SNOW.far[0])}, ${f(SNOW.far[1])}, distance(vWorldP.xz, cameraPosition.xz));
  float farLine = ${f(W.mountain.snow)}${P ? ` - farOff * ${f(P.snow)}` : ''} + ${f(L.slope)} * mix(farS, min(farS, 2.0), farOff) + ${wave(L.waves)} + farOff * (${wave(SNOW.waves)});
  float farSnow = clamp((vWorldP.y + ${f(FAR.sink)} - farLine + ${f(L.soft)}) / ${f(L.soft)}, 0.0, 1.0) * (1.0 - farOff * ${f(SNOW.shed)} * smoothstep(${f(SNOW.steep[0])}, ${f(SNOW.steep[1])}, farS));${FAR_WOOD(P, f)}
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)}), farSnow);
  diffuseColor.rgb *= 1.0 + farOff * vFarRelief * (vFarRelief > 0.0 ? ${f(RELIEF.ridge)} : ${f(RELIEF.gully)});
}`;
};
// m: how far the camera sees on the island: the half-ring of mountains from its farthest shore (Город Надежды is 15.7
// km from МИД, the ring's ends 20 km from it). The depth's precision is the camera's near plane's, not this: nothing
// near is drawn coarser for it (game.js)
export const SEEN = 21000;
// The water. sea: a square of the sea is laid where the shore is nearer than `shore` m inland, in squares of `every`
// cells, and `skirt` m out past the generator's square; tile: m: the squares the lakes are drawn in
const WATER = { every: 4, shore: 60, skirt: 14000, tile: 1000 };

// ---------------------------------------------------------------- the far land
function farLand(group, W) {
  const G = W.island, k = FAR.every, step = G.g.cell * k, n = (G.g.n - 1) / k + 1, half = G.g.half;
  const H = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = W.heightAt(i * step - half, j * step - half);
  const at = (i, j) => H[Math.max(0, Math.min(n - 1, j)) * n + Math.max(0, Math.min(n - 1, i))];
  const uni = { uCam: { value: new THREE.Vector2() }, uHide: { value: 0 } };
  // (`transparent`, though nothing is seen through it, and drawn first of what is: right after the painted look's clouds,
  // cards of the sky that stand 2 to 5 km off and write no depth. The mountains stand before the clouds, as before
  // the sky: else every summit higher than a cloud's bottom is lost behind it. The land round her still hides it.)
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true }), snow = FAR_SNOW(W);
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float relief;\nvarying vec3 vWorldP;\nvarying vec3 vFarN;\nvarying float vFarRelief;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvFarN = objectNormal;\nvFarRelief = relief;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldP;\nvarying vec3 vFarN;\nvarying float vFarRelief;\nuniform vec2 uCam;\nuniform float uHide;')
      .replace('void main() {', 'void main() {\n  if (distance(vWorldP.xz, uCam) < uHide) discard;') // (its haze: the island's, as every thing's: island-haze.js)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + snow);
  };
  mat.customProgramCacheKey = () => 'island-far';
  const T = FAR.tiles, per = (n - 1) / T, c = new THREE.Color(), ground = groundOf(W), bare = W.mountain.snow - 100; // (m: no snow lies under this whatever its edge's waves)
  for (let tj = 0; tj < T; tj++)
    for (let ti = 0; ti < T; ti++) {
      const m = per + 1, pos = new Float32Array(m * m * 3), nor = new Float32Array(m * m * 3), cs = new Float32Array(m * m * 3), rel = new Float32Array(m * m), idx = [];
      for (let b = 0; b < m; b++)
        for (let a = 0; a < m; a++) {
          const i = ti * per + a, j = tj * per + b, v = b * m + a, x = i * step - half, z = j * step - half, h = at(i, j);
          pos.set([x, h - FAR.sink, z], v * 3);
          const nx = at(i - 1, j) - at(i + 1, j), nz = at(i, j - 1) - at(i, j + 1), l = Math.hypot(nx, 2 * step, nz), slope = Math.hypot(nx, nz) / (2 * step);
          nor.set([nx / l, (2 * step) / l, nz / l], v * 3);
          ground.colour(c, x, z, Math.min(h, bare), slope); // (the ground's colours, as the land round the camera wears them: island-ground.js; its snow is the shader's)
          cs.set([c.r, c.g, c.b], v * 3);
          let round = 0;
          for (const far of RELIEF.round) { const k = Math.round(far / step); round += at(i - k, j) + at(i + k, j) + at(i, j - k) + at(i, j + k); }
          rel[v] = Math.max(-1, Math.min(1, (h - round / (4 * RELIEF.round.length)) / RELIEF.m));
          if (a < per && b < per && Math.max(h, at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)) > -FAR.drown) idx.push(v, v + m, v + 1, v + 1, v + m, v + m + 1);
        }
      if (!idx.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
      g.setAttribute('relief', new THREE.BufferAttribute(rel, 1));
      g.setIndex(idx);
      g.computeBoundingSphere();
      const piece = new THREE.Mesh(g, mat);
      piece.renderOrder = FAR.order;
      group.add(piece);
    }
  return uni;
}

// ---------------------------------------------------------------- the water
// flat four-cornered pieces, each its corners a, b, c, d as twelve numbers (x, y, z of each; a, b, c and c, b, d are
// its triangles, seen from above), as one shape
function quads(list) {
  const pos = new Float32Array(list.length * 12), nor = new Float32Array(list.length * 12), idx = new Uint32Array(list.length * 6);
  list.forEach((q, k) => {
    pos.set(q, k * 12);
    for (let v = 0; v < 4; v++) nor[k * 12 + v * 3 + 1] = 1;
    idx.set([k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 2, k * 4 + 1, k * 4 + 3], k * 6);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}
const square = (x0, z0, x1, z1, y) => [x0, y, z0, x0, y, z1, x1, y, z0, x1, y, z1];

function sea(group, W) {
  const G = W.island, { n, cell, half } = G.g, k = WATER.every, list = [];
  for (let j = 0; j + k < n; j += k)
    for (let i = 0; i + k < n; i += k) {
      let wet = false;
      for (let b = 0; b <= k && !wet; b++) for (let a = 0; a <= k && !wet; a++) wet = G.shore[i + a + (j + b) * n] < WATER.shore;
      if (wet) list.push(square(i * cell - half, j * cell - half, (i + k) * cell - half, (j + k) * cell - half, W.sea));
    }
  const far = half + WATER.skirt; // (past the generator's square: sea to where nothing is seen)
  list.push(square(-far, -far, far, -half, W.sea), square(-far, half, far, far, W.sea), square(-far, -half, -half, half, W.sea), square(half, -half, far, half, W.sea));
  const mesh = new THREE.Mesh(quads(list), paintWater(new THREE.MeshStandardMaterial({ color: 0x2a6688, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.92 })));
  mesh.receiveShadow = true;
  mesh.frustumCulled = false; // (it lies round the whole island; and far-cull.js leaves the island's far things alone by it)
  group.add(mesh);
}

// The lakes, in squares of WATER.tile m, each a thing of the scene of its own: what lies past the haze is not drawn
// (far-cull.js).
function fresh(scene, W) {
  const G = W.island, { n, cell, half } = G.g, tiles = new Map();
  const put = (x, z, q) => {
    const key = Math.floor(x / WATER.tile) * 4096 + Math.floor(z / WATER.tile);
    let l = tiles.get(key);
    if (!l) tiles.set(key, (l = []));
    l.push(q);
  };
  // the lakes: a square a cell, and a ring of cells round them (to where the ground comes up to the water)
  for (let j = 1; j < n - 1; j++)
    for (let i = 1; i < n - 1; i++) {
      let id = G.lake[i + j * n];
      for (let b = -1; b <= 1 && !id; b++) for (let a = -1; a <= 1 && !id; a++) id = G.lake[i + a + (j + b) * n];
      const x = i * cell - half, z = j * cell - half;
      if (id) put(x, z, square(x - cell / 2, z - cell / 2, x + cell / 2, z + cell / 2, G.lakes[id - 1].level));
    }
  const mat = paintWater(new THREE.MeshStandardMaterial({ color: 0x3a7a96, roughness: 0.15, metalness: 0.05, transparent: true, opacity: 0.86 }));
  for (const list of tiles.values()) {
    const mesh = new THREE.Mesh(quads(list), mat);
    mesh.name = 'island-water';
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  return tiles.size;
}

/**
 * The island's own things on the stage: the far land and the water.
 * @param scene @param W  the island (shared/island.js buildIsland)
 * @returns {{group: import('three').Group, spire: any, roads: any, places: any, props: any, kits: any, dress: any, flora: any, smoke: any, animals: any, setQuality: (q: any) => void, update: (cam: {x:number, z:number}, loaded: number, t?: number, night?: number) => void}}
 *   update: every frame, with where the camera is, how far round it the real land is loaded, m, the page's time, s,
 *   and the night (0 by day .. 1)
 */
export function buildIslandView(scene, W) {
  const group = new THREE.Group();
  const uni = farLand(group, W);
  sea(group, W);
  scene.add(group);
  fresh(scene, W);
  const spire = buildSpire(scene, W); // (МИД's spire: a thing of the scene of its own)
  // (the painted looks' view: pale ranges beyond the sea, the spire's sign by day: client/vista.js; `low` has neither)
  const P = painted(), beacon = P && P.beacon ? new Beacon(scene, P.beacon, spire.halo.position) : null;
  if (P && P.beyond) new Beyond(scene, P.beyond);
  const roads = buildIslandRoads(scene, W); // (the roads' surfaces, the bridges, the tunnels' mouths: in squares of the map)
  const places = buildIslandPlaces(scene, W); // (the towns, villages and camps: their houses, yards and boards)
  const props = new IslandProps(scene, W); // (the lands' own things, in squares round the camera; the graphics setting tells it how far: game.js)
  const kits = new IslandKits(scene, W); // (the zone's dress: houses, props, farms, camps: in squares round the camera)
  const dress = new IslandDress(scene, W); // (the ground the kits wear: trodden squares, paths, fields)
  const flora = new IslandFlora(scene, W, kits.kit); // (what grows round her feet: flowers, tall grass, bushes, a field's wheat)
  const smoke = new IslandSmoke(scene, W, p => kits.baseOf(p)); // (the hearths' smoke, the camps' fires)
  const animals = new IslandAnimals(scene, W); // (the beasts of the pens and the pastures, near the camera)
  const villas = new VillaView(scene, W); // (the villas at their lanes' ends: one model, lit panes by night)
  buildGlens(scene, W); // (the glens' streams and the nooks' ponds: water on their beds, made with the game)
  return {
    group,
    spire,
    roads,
    places,
    props,
    kits,
    dress,
    flora,
    smoke,
    animals,
    villas,
    /** The graphics setting, for every part that takes one. */
    setQuality(q) {
      props.setQuality(q);
      kits.setQuality(q);
      dress.setQuality(q);
      flora.setQuality(q);
    },
    update(cam, loaded, t = 0, night = 0) {
      uni.uCam.value.set(cam.x, cam.z);
      uni.uHide.value = Math.max(0, loaded - FAR.gap);
      spire.update(t, night);
      if (beacon) beacon.update(t, night);
      props.update(cam, t, night);
      kits.update(cam, t, night);
      dress.update(cam, loaded);
      flora.update(cam);
      smoke.update(t, night);
      animals.update(cam, t);
      villas.update(cam, t, night);
    },
  };
}
