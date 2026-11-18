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
import { paintWater } from './paint.js';
import { groundOf } from './island-ground.js';
import { buildSpire } from './island-spire.js';
import { buildIslandRoads } from './island-roads.js';
import { buildIslandPlaces } from './island-places.js';
import { IslandProps } from './island-props.js';
import { IslandKits } from './island-kits.js';
import { IslandAnimals } from './island-animals.js';
import { IslandDress } from './island-dress.js';
import { IslandFlora } from './island-flora.js';
import { IslandSmoke } from './island-smoke.js';

/** The map this page plays on, as its server says (serve.js: <body data-map>): 'island' (the default), or 'world'. */
export const mapName = () => (typeof document !== 'undefined' && document.body?.dataset?.map) || 'island';

// The far land. every: it takes each so-manyth of the generator's cells (40 m); tiles: a side: so many pieces, each
// left out when the camera looks away; sink: m it lies under the true land (where both are drawn, the true one is
// seen); gap: m inside the loaded land's edge it is cut away from; drown: m under the sea a piece of it is not drawn at all
const FAR = { every: 2, tiles: 4, sink: 3, gap: 190, drown: 3 };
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
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldP;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldP;\nuniform vec2 uCam;\nuniform float uHide;')
      .replace('void main() {', 'void main() {\n  if (distance(vWorldP.xz, uCam) < uHide) discard;'); // (its haze: the island's, as every thing's: island-haze.js)
  };
  mat.customProgramCacheKey = () => 'island-far';
  const T = FAR.tiles, per = (n - 1) / T, c = new THREE.Color(), ground = groundOf(W);
  for (let tj = 0; tj < T; tj++)
    for (let ti = 0; ti < T; ti++) {
      const m = per + 1, pos = new Float32Array(m * m * 3), nor = new Float32Array(m * m * 3), cs = new Float32Array(m * m * 3), idx = [];
      for (let b = 0; b < m; b++)
        for (let a = 0; a < m; a++) {
          const i = ti * per + a, j = tj * per + b, v = b * m + a, x = i * step - half, z = j * step - half, h = at(i, j);
          pos.set([x, h - FAR.sink, z], v * 3);
          const nx = at(i - 1, j) - at(i + 1, j), nz = at(i, j - 1) - at(i, j + 1), l = Math.hypot(nx, 2 * step, nz), slope = Math.hypot(nx, nz) / (2 * step);
          nor.set([nx / l, (2 * step) / l, nz / l], v * 3);
          ground.colour(c, x, z, h, slope); // (the ground's colours, as the land round the camera wears them: island-ground.js)
          cs.set([c.r, c.g, c.b], v * 3);
          if (a < per && b < per && Math.max(h, at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)) > -FAR.drown) idx.push(v, v + m, v + 1, v + 1, v + m, v + m + 1);
        }
      if (!idx.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
      g.setIndex(idx);
      g.computeBoundingSphere();
      group.add(new THREE.Mesh(g, mat));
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
  const roads = buildIslandRoads(scene, W); // (the roads' surfaces, the bridges, the tunnels' mouths: in squares of the map)
  const places = buildIslandPlaces(scene, W); // (the towns, villages and camps: their houses, yards and boards)
  const props = new IslandProps(scene, W); // (the lands' own things, in squares round the camera; the graphics setting tells it how far: game.js)
  const kits = new IslandKits(scene, W); // (the zone's dress: houses, props, farms, camps: in squares round the camera)
  const dress = new IslandDress(scene, W); // (the ground the kits wear: trodden squares, paths, fields)
  const flora = new IslandFlora(scene, W, kits.kit); // (what grows round her feet: flowers, tall grass, bushes, a field's wheat)
  const smoke = new IslandSmoke(scene, W, p => kits.baseOf(p)); // (the hearths' smoke, the camps' fires)
  const animals = new IslandAnimals(scene, W); // (the beasts of the pens and the pastures, near the camera)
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
      props.update(cam, t, night);
      kits.update(cam, t, night);
      dress.update(cam, loaded);
      flora.update(cam);
      smoke.update(t, night);
      animals.update(cam, t);
    },
  };
}
