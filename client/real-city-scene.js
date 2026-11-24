// The real cities as they look (shared/world/real-city.js has where they are; Minsk was the first): the real ground (a river's valley,
// the hills), the parks with their trees, the water, the streets by their class with pavements and a dashed middle line, the bridges
// over the river, and the houses raised from their real footprints with windows (Mid-City's window shader: they light up at night).
// All from OpenStreetMap and SRTM, far past the edge of the world.
// A city is drawn in tiles of TILE m round the camera, and only while the camera is in it (one gets there through its portal): a
// tile is built when it comes within the fog's reach, one in a frame and not every frame (each is a long frame), freed when it is
// left far behind; a city one has left is freed whole. All of Warsaw at once would be three million triangles and a third of a
// gigabyte; so it is what the fog lets one see, and nobody who stays in the old world pays for a city, at the start or after.
// What is wider than a tile (the river, a big park, a long bridge) and the land round the square are one piece, there from the start.
// The ground is drawn with the same triangles the world collides with (the city's hAt); everything flat on it (parks, streets, lines)
// is cut into pieces no longer than DRAPE m and laid on it point by point, so it neither floats nor sinks into a slope. The layers lying
// on the ground are told apart by polygonOffset (as client/city-chunks.js's ground), not by centimetres of height: at a few hundred
// metres the depth buffer cannot tell centimetres apart and they would flicker.
// The trees are only drawn (no trunk to bump into): the server knows nothing of them.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { facadeMaterial, facadeUniforms, FRONT_KINDS, ALONG_SEED } from './real-city-facade.js';
import { wallRuns } from './real-city-walls.js';
import { LANDMARKS, under } from '../shared/config/landmarks.js';
import { groundMaterial, groundUniforms } from './real-city-ground.js';
import { crownMaterial, barkMaterial, fallingLeaves } from './real-city-wood.js';
import { signs, SIGNS } from './real-city-signs.js';
import { fronts } from './real-city-fronts.js';
import { buildShopRoom } from './shop-room.js';
import { buildStationHall } from './station-hall.js';
import { plates } from './real-city-plates.js';
import { tramLine, tramGrids } from './real-city-tram.js';
import { props } from './real-city-props.js';
import { buildUnder } from './under-view.js';
import { buildTrains } from './metro-view.js';
import { cityUniforms } from './city-chunks.js';
import { rng } from '../shared/noise.js';

const ROAD_COLOR = { primary: 0x3b3f45, primary_link: 0x3b3f45, secondary: 0x45494f, secondary_link: 0x45494f, tertiary: 0x4d5157,
  tertiary_link: 0x4d5157, residential: 0x55595e, unclassified: 0x55595e, living_street: 0x5a5e62, service: 0x62666a, pedestrian: 0xb9b2a4 };
const FOOT = new Set(['footway', 'path', 'cycleway', 'steps']);
// the patches of the ground the map has by kind (tools/real-city/osm-to-scene.py AREAS): [the layer it lies in, its colour] — a
// square and a platform with the footways (paved), a car park with the asphalt, a pitch with the green, the rest on the bare ground
const AREA = { plaza: [3, 0xcbc4b3], platform: [3, 0xa9a69c], parking: [6, 0x4e5257], pitch: [1, 0x5c9a58], playground: [1, 0xb39a6c], railway: [0, 0x8d877b], construction: [0, 0x9d927d] };
const ZEBRA = { bar: 0.5, gap: 0.5 }; // m: a crossing's white bars along the way one walks it, and the asphalt between them
const FOOT_COLOR = 0xc8c1b0, GROUND = 0xa9a89c, FIELD_GROUND = 0x9fa08f, GRASS = 0x86a35e, FOREST = 0x5f8445, WATER = 0x4f86b0, RAIL = 0x2b2622;
const PAVEMENT = 0xb3aea4; // each side of a street that has cars: the pavement (the city's `pavement` m wide), its edge reads as the kerb
const LINE = { color: 0xe8e6dc, w: 0.22, dash: 3, gap: 6, minW: 9 }; // the dashed middle line on streets at least minW m wide
const SETTS = 0xa29a8e; // a street of setts' tint over its picture
// m: a tram's gauge and a rail's width; m from a track's middle to its bed's edge (a tram's sleepers are 2.6 m long and the
// tram 2.4 m wide: a bed narrower than that is a ribbon a car hides; a railway's); m the rails stand over their bed; their colour
const RAILS = { tram: [1.435, 0.07], bed: { tram: 1.4, train: 1.5 }, up: 0.006, steel: 0x8e9196 };
const BRIDGE = { slab: 0.9, rail: 1.0, side: 0x9c9a94, parapet: 0x7d7f84 }; // m: the deck's thickness, the parapets' height
const WALLS = [0xe6dfd2, 0xd9d2c4, 0xcfc6b6, 0xe9e4da, 0xc9bfae, 0xdcd6cc, 0xbfb7a9];
const ROOF = [0x8d8a86, 0x7b7874, 0x6f6a66, 0x9a948c];
const TOWER = new THREE.Color(0x9fb2c2), TOWER_H = 40; // m: taller houses take a glassy tint and glass walls, to find one's way by them
const FIELD = { w: 1500, cell: 100 }; // m of coarse ground round the square (its edge's heights carried out), so it ends in land
const DRAPE = 8; // m: the longest piece of anything laid on the ground (the ground's cells are 10 m)
// m over the ground, by layer: a hair each, only to keep the layers in order where polygonOffset alone is not enough. Feet and wheels
// stand on the ground (the server's), so what is drawn must lie on it: with the asphalt 14 cm up the traffic's wheels sank into it.
const UP = { green: 0, foot: 0.01, pave: 0.01, rail: 0.02, road: 0.03, line: 0.05 };
const STRIP = 5; // m: a street's ribbon is cut across into strips no wider (two points across a 16 m avenue sagged up to half a metre off the ground)
const GREEN_PIECE = 20; // m: the parks' pieces (the ground is smooth: they keep to it; at 8 m they were a third of all of Minsk's triangles)
const SINK = 0.5; // m: a house's walls go this far under the lowest ground at its corners (no gap under it on a slope)
// The trees. A park is a wood, as one walks in a real one: a tree every `park` m (jittered), tall bare trunks, the crowns closed
// overhead (wood: the trunk's height, how thick it is, the crown's half width and half height — from, to, m; each crown is `balls`
// balls of leaves), and under them the young growth (sapling: beside `young` of the trees). Along the streets every `street` m at
// the pavement's outer edge, lower (lane). At most `tile` in a tile (then every k-th). One in `birch` of a wood's trees is a birch
// — a thin white trunk; `turned`: the share of the crowns that have turned gold (a wood in autumn: most; a street's trees: some).
// (They were 6 m, a hero is 2: a park read as a row of bushes.)
const TREES = { park: 9, street: 13, tile: 1100, birch: 0.3, young: 0.6,
  wood: { trunk: [9, 14], thick: [0.7, 1.2], wide: [4.2, 6.2], high: [3, 4.6], balls: 3, turned: 0.85 },
  lane: { trunk: [4.5, 6.5], thick: [0.8, 1.2], wide: [2.4, 3.2], high: [2.2, 3], balls: 2, turned: 0.4 },
  sapling: { trunk: [1.6, 3.6], thick: [0.25, 0.4], wide: [0.9, 1.7], high: [0.9, 1.6], balls: 1, turned: 0.9 },
  bark: [0x6e5b47, 0x57483a, 0x7d6a54, 0x4b3f35], birchBark: 0xe4dfd0,
  crown: [0x4f7a3a, 0x5d8a42, 0x6a9448, 0x86a03a],
  gold: [0xe2b21f, 0xe8c23a, 0xd9a520, 0xcf8f24, 0xdcc94a, 0xb96a1f, 0xeacb55, 0xc7591c] };
const TILE = 500; // m: the side of a tile (a multiple of the ground's 10 m cells)
const SHOW = 150; // m past the fog's far edge: a tile nearer than that is built and shown (it comes in behind the fog, unseen)
const DROP = 900; // m past the fog's far edge: a built tile further than that is freed
const NOW = 350; // m: a tile this near is built in the same frame (one stands by it: stepping out of the portal, under its swirl)
const EVERY = 6; // frames between two tiles built further off (a tile is one long frame, some 40 ms: never two in a row)
const OWN = 20; // a tile with this many trees of the map's own gets no guessed ones along its streets
const THIN = [[300, 1], [700, 0.6], [Infinity, 0.3]]; // a tile's trees: up to this far (m) from the camera, this share of them is drawn (times the graphics settings' `trees`)
// Mid-City's window styles (client/city-chunks.js, its shader): 1 flats, 2 glass tower, 3 narrow windows, 4 shops below + flats,
// 5 small windows, 6 a factory's strip of glass; 0 none
const STYLE = { apartments: 4, residential: 1, dormitory: 1, hotel: 1, house: 1, office: 4, commercial: 4, retail: 4, public: 3,
  university: 3, hospital: 5, school: 5, kindergarten: 5, industrial: 6, warehouse: 6, garages: 0, service: 0, guardhouse: 0, roof: 0 };

// Which picture of a front a house may wear (client/real-city-facade.js FRONT_KINDS; -1: none, the painted front), by what it
// is: glass where it is glass; brick where its own colour is a brick's; by its window style a factory's hall, a small house,
// an office (the map's offices and shops, and the houses with narrow windows: public ones); else concrete panels on a tall
// house of flats and plaster on a lower one.
//   WEAR.panel: m — a house of flats taller than this is of panels (five storeys and a roof)
//   WEAR.red: a wall is brick-red where its red is this many times its green, and its blue, and it is not pale (its green
//     under the third number, of 1: pink plaster is not brick)
//   WEAR.mat: by what its walls are made of (tools/real-city/osm-look.mjs MATS), the picture it wears (its window style, its height m)
const WEAR = {
  panel: 22, red: [1.45, 1.6, 0.22], office: new Set(['office', 'commercial', 'retail']),
  mat: {
    plaster: s => (s === 5 ? 'house' : 'plaster'), brick: () => 'brick', glass: () => 'glass', wood: () => 'house',
    concrete: (s, h) => (s === 6 ? 'hall' : h > WEAR.panel ? 'panel' : 'office'), stone: () => 'office', metal: s => (s === 6 ? 'hall' : 'office'),
  },
};
/** @param {number} style @param {boolean} glass @param {string} kind @param {number} high @param {THREE.Color} c @param {boolean} own @param {string | null} mat what its walls are made of, where the map says */
function frontOf(style, glass, kind, high, c, own, mat = null) {
  const k = name => FRONT_KINDS.indexOf(name);
  if (style === 0) return -1;
  if (glass) return k('glass');
  if (mat) return k(WEAR.mat[mat](style, high));
  if (own && c.r > c.g * WEAR.red[0] && c.r > c.b * WEAR.red[1] && c.g < WEAR.red[2]) return k('brick');
  if (style === 6) return k('hall');
  if (style === 5) return k('house');
  if (style === 3 || WEAR.office.has(kind)) return k('office');
  return k(high > WEAR.panel ? 'panel' : 'plaster');
}

export function buildRealCities(scene, W) {
  const cities = (W.realCities || []).map(m => ({ m, drawn: null }));
  // (what the graphics settings ask of a real city: the share of its trees drawn; the reach of its tiles follows the fog's)
  const look = { trees: 1 };
  let frame = 0;
  const shop = W.shopRoom ? buildShopRoom(scene, W) : null; // (the room under Warsaw every Rzabka's door leads into)
  const hall = W.stationHall ? buildStationHall(scene, W) : null; // (the Central station's hall under Warsaw)
  const unders = W.realCities.filter(m => m.under).flatMap(m => [buildUnder(scene, m), buildTrains(scene, m)]).filter(Boolean); // (their undergrounds: client/under-view.js; the metro's trains: metro-view.js)
  return {
    // the graphics settings (client/gfx.js): how many of the trees (whether the cities wear their pictures or their
    // painted look is thrown for every map by the page: game.js, real-city-pics.js)
    setQuality(q) {
      look.trees = q.trees;
    },
    // cam: the camera's position. The city the camera is in is drawn round it; one it has left is freed whole
    update(cam) {
      frame++;
      if (shop) shop.update(cam);
      if (hall) hall.update(cam);
      for (const u of unders) u.update(cam, W);
      for (const c of cities) {
        if (c.m.at(cam.x, cam.z)) (c.drawn ??= city(scene, W, c.m, look)).update(cam, frame);
        else if (c.drawn) c.drawn = c.drawn.free();
      }
    },
  };
}

// One city: its tiles and its wide piece, built and freed as the camera moves (update), all freed at the end (free)
function city(scene, W, m, look) {
  const D = m.map, half = m.half, n = Math.ceil((2 * half) / TILE);
  const hAt = m.hAt; // local metres, x east and y north → the ground's height over m.y
  const deckOf = new Map(m.decks.map(d => [d.r, d]));
  // (the map is x east, y north; three.js's ground is x east, z south: a shape in XY turned -90° about X lies right)
  const mats = [0, 1, 2, 3, 4, 5, 6, 7].map(l => groundMaterial(l)); // (by layer: client/real-city-ground.js)
  // (a square is of setts, not of the footways' slabs; a bridge's sides are plain, not a yard's earth)
  const squareMat = groundMaterial(3, 'ground-setts'), sideMat = groundMaterial(0, '');
  // the trams' overhead line: its wires and poles, steel in their own colours (client/real-city-tram.js); the tracks and roads it asks
  // the streets OpenStreetMap says are of setts (m.paved): the squares' setts at the streets' layer
  const settMat = groundMaterial(6, 'ground-setts'), paved = new Set(m.paved);
  const tramMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 }), trams = tramGrids(D);
  const winMat = facadeMaterial();
  const treeMats = [barkMaterial(), crownMaterial()]; // (each tree its own colour)
  const leaves = fallingLeaves();
  scene.add(leaves.points);

  // What goes into which tile: a thing by the middle of its box (x east, z south, metres); one wider than a tile into `wide`.
  // parks: the greens that reach into the tile (its trees stand in them), whichever piece draws them
  const bucket = () => ({ green: [], water: [], streams: [], roads: [], rail: [], houses: [], areas: [] });
  const tiles = [], wide = { items: bucket(), g: null };
  for (let iz = 0; iz < n; iz++)
    for (let ix = 0; ix < n; ix++)
      tiles.push({ ix, iz, x0: -half + ix * TILE, x1: Math.min(-half + (ix + 1) * TILE, half), z0: -half + iz * TILE, z1: Math.min(-half + (iz + 1) * TILE, half), items: bucket(), parks: [], g: null, trees: null, patches: [], own: [], signs: null });
  const at = v => Math.max(0, Math.min(n - 1, Math.floor((v + half) / TILE)));
  const box = l => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < l.length; i += 2) {
      x0 = Math.min(x0, l[i] / 10);
      x1 = Math.max(x1, l[i] / 10);
      z0 = Math.min(z0, -l[i + 1] / 10);
      z1 = Math.max(z1, -l[i + 1] / 10);
    }
    return [x0, z0, x1, z1];
  };
  const put = (kind, i, l) => {
    const b = box(l), t = b[2] - b[0] > TILE || b[3] - b[1] > TILE ? wide : tiles[at((b[1] + b[3]) / 2) * n + at((b[0] + b[2]) / 2)];
    t.items[kind].push(i);
    return b;
  };
  D.green.forEach((g, i) => {
    const b = put('green', i, g[1]);
    for (let iz = at(b[1]); iz <= at(b[3]); iz++) for (let ix = at(b[0]); ix <= at(b[2]); ix++) tiles[iz * n + ix].parks.push(i);
  });
  const wet = D.water.map((p, i) => ({ p, b: put('water', i, p[0]) }));
  D.streams.forEach((l, i) => put('streams', i, l));
  D.r.forEach((r, i) => put('roads', i, r[2]));
  D.rail.forEach((r, i) => put('rail', i, r[1]));
  D.b.forEach((b, i) => put('houses', i, b[3]));
  (D.areas || []).forEach((a, i) => put('areas', i, a[1]));
  // the places (their signs) and the trees the map has one by one: each in the tile it stands in
  // (a tile's places in squares of SIGNS.patch m: a square's signs are made while one is near it, so that a busy street's
  // hundreds are drawn where one walks, not the thousand of the tile at once)
  // (and the plates of the houses, the addresses' and the streets', in the same squares)
  const patchOf = p => {
    const t = tiles[at(-p[1] / 10) * n + at(p[0] / 10)], px = Math.floor(p[0] / 10 / SIGNS.patch), pz = Math.floor(-p[1] / 10 / SIGNS.patch);
    let P = t.patches.find(q => q.px === px && q.pz === pz);
    if (!P) t.patches.push((P = { px, pz, x: (px + 0.5) * SIGNS.patch, z: (pz + 0.5) * SIGNS.patch, list: [], homes: [], streets: [], things: [], signs: null }));
    return P;
  };
  m.places.forEach((p, i) => patchOf(p).list.push(i));
  m.plates.plates.forEach(p => patchOf(p).homes.push(p));
  m.plates.streets.forEach(p => patchOf(p).streets.push(p));
  m.props.props.forEach(p => patchOf([p[1], p[2]]).things.push(p));
  for (let i = 0; D.trees && i < D.trees.length; i += 2) tiles[at(-D.trees[i + 1] / 10) * n + at(D.trees[i] / 10)].own.push(i);

  // A piece (a tile, or the wide one) built and put into the scene
  const kinds = D.roadKinds, levels = D.waterLevel || [], col = new THREE.Color(), roof = new THREE.Color();
  const storey = (D.storey || 32) / 10; // m: a storey of the map's houses (the windows' rows)
  const marks = Object.values(LANDMARKS).filter(L => L.city === m.key);
  const make = t => {
    const g = new THREE.Group(), I = t.items;
    g.position.set(m.x, m.y, m.z);
    const add = (geos, material, keep = []) => {
      if (!geos.length) return null;
      const geo = mergeGeometries(geos.map(x => clean(x, keep)));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, material);
      mesh.receiveShadow = true;
      g.add(mesh);
      return mesh;
    };

    add([t === wide ? tint(field(m), FIELD_GROUND) : tint(terrain(m, t), GROUND)], mats[0]);
    add(I.green.map(i => {
      const [forest, ...p] = D.green[i];
      return tint(drape(flat(new THREE.ShapeGeometry(shape(p))), hAt, GREEN_PIECE, UP.green), forest ? FOREST : GRASS);
    }), mats[1]);
    // the water: flat at its own level (the ground under it is its bed: tools/real-city/osm-to-scene.py carved it)
    add([...I.water.map(i => tint(flat(new THREE.ShapeGeometry(shape(D.water[i]))).translate(0, (levels[i] || 0) / 10, 0), WATER)),
      ...I.streams.map(i => tint(onGround(D.streams[i], -2, 2, hAt), WATER))], mats[2]);

    const foot = [], roads = [], setts = [], pave = [], lines = [], decks = [], patch = { 0: [], 1: [], 3: [], 6: [] };
    for (const i of I.areas) {
      const [kind, ...p] = D.areas[i], [layer, hex] = AREA[D.areaKinds[kind]] || AREA.plaza;
      patch[layer].push(tint(drape(flat(new THREE.ShapeGeometry(shape(p))), hAt, GREEN_PIECE, layer === 6 ? UP.road : layer === 3 ? UP.foot : UP.green), hex));
    }
    add(patch[0], mats[0]);
    add(patch[1], mats[1]);
    for (const ri of I.roads) {
      const [w, k, l] = D.r[ri], name = kinds[k], wm = w / 10, deck = deckOf.get(ri);
      if (name === 'crossing') {
        // a zebra: white bars across the street, one walks along them
        lines.push(...dashes(l, wm, ZEBRA.bar, ZEBRA.gap, 0).map(d => tint(drape(d, hAt, DRAPE, UP.line), LINE.color)));
        continue;
      }
      if (deck) {
        // a bridge carries the street as it is on the ground: its asphalt, its pavements, its middle line; the parapets past them.
        // Where the other half of the avenue runs beside it on its own bridge (deck.innerL / innerR: shared/world/real-city.js), the asphalt
        // goes on to meet it, with no pavement and no parapet between: one wide street over the river.
        const y = deckY(deck), road = wm / 2, L = deck.innerL ? deck.halfL : road, R = deck.innerR ? deck.halfR : road;
        if (FOOT.has(name)) foot.push(tint(onDeck(-deck.halfR, deck.halfL, y), FOOT_COLOR));
        else {
          roads.push(tint(onDeck(-R, L, y, UP.road - UP.pave), ROAD_COLOR[name] ?? 0x55595e));
          if (!deck.innerL) pave.push(tint(onDeck(road, deck.halfL, y), PAVEMENT));
          if (!deck.innerR) pave.push(tint(onDeck(-deck.halfR, -road, y), PAVEMENT));
          if (wm >= LINE.minW) lines.push(...dashes(l, LINE.w, LINE.dash, LINE.gap).map(d => tint(lay(d, (x, z) => y.at(x, z) + UP.line - UP.pave), LINE.color)));
        }
        decks.push(...bridgeSides(deck, y));
        continue;
      }
      if (FOOT.has(name)) foot.push(tint(onGround(l, -wm / 2, wm / 2, hAt, UP.foot), FOOT_COLOR));
      else {
        if (paved.has(ri)) setts.push(tint(onGround(l, -wm / 2, wm / 2, hAt, UP.road), SETTS));
        else roads.push(tint(onGround(l, -wm / 2, wm / 2, hAt, UP.road), ROAD_COLOR[name] ?? 0x55595e));
        // (the pavements are two strips beside the asphalt, not one wide strip under it: under it, on a bend of the ground, it showed through)
        if (name !== 'pedestrian')
          for (const [a, b] of [[wm / 2, wm / 2 + m.pavement], [-wm / 2 - m.pavement, -wm / 2]]) pave.push(tint(onGround(l, a, b, hAt, UP.pave), PAVEMENT));
        if (wm >= LINE.minW && !paved.has(ri)) lines.push(...dashes(l, LINE.w, LINE.dash, LINE.gap).map(d => tint(drape(d, hAt, DRAPE, UP.line), LINE.color)));
      }
    }
    add(foot, mats[3]);
    add(patch[3], squareMat);
    add(pave, mats[4]);
    add(I.rail.flatMap(i => {
      const [tram, l] = D.rail[i], half = tram ? RAILS.bed.tram : RAILS.bed.train, bed = tint(onGround(l, -half, half, hAt, UP.rail), RAIL);
      if (!tram) return [bed];
      // a tram's two rails, steel on its dark bed, the gauge apart (1.435 m)
      const [g, w] = RAILS.tram;
      return [bed, ...[-1, 1].map(s => tint(onGround(l, s * g / 2 - w / 2, s * g / 2 + w / 2, hAt, UP.rail + RAILS.up), RAILS.steel))];
    }), mats[5]);
    const wires = tramLine(I.rail, D, hAt, trams.onRoad, trams.tracks);
    if (wires) add([wires], tramMat).receiveShadow = false;
    add([...roads, ...patch[6]], mats[6]);
    add(setts, settMat);
    add(lines, mats[7]);
    add(decks, sideMat);

    // the houses: walls tinted per house, roofs grey; aWin tells the window shader the style, the storey's height, a seed, the base;
    // aWall, which wall of the house a point is on (where it starts, how long it is: real-city-walls.js) for its entrances.
    // On a slope a house stands on the mean ground under its corners (its height counts from there); its walls reach down under the lowest.
    // Where the map knows a house's look (m.bc, m.roofs: OpenStreetMap's colours, glass, what its walls are made of, the roof's shape), it is drawn by it: its own
    // colours, glass only where it is glass (a stone tower is not), the walls up to the eaves and a pitched roof or a dome over them.
    const houses = [];
    for (const bi of I.houses) {
      const [h, base, , ...rings] = D.b[bi], r0 = rings[0];
      if (marks.some(L => under(L, r0))) continue; // (a landmark's model stands in its place: client/landmarks.js)
      let lo = Infinity, sum = 0;
      for (let i = 0; i < r0.length; i += 2) {
        const gh = hAt(r0[i] / 10, r0[i + 1] / 10);
        lo = Math.min(lo, gh);
        sum += gh;
      }
      const mid = sum / (r0.length / 2), hm = h / 10, bm = base / 10, bottom = bm > 0 ? mid + bm : lo - SINK, top = mid + hm;
      const look = m.bc ? m.bc[bi] : null, rf = m.roofs ? m.roofs[bi] : null, eaves = top - (rf ? rf[1] / 10 : 0);
      const seed = Math.abs((r0[0] * 7 + r0[1] * 13) | 0), own = look && look[0] >= 0;
      col.setHex(own ? look[0] : WALLS[seed % WALLS.length]);
      roof.setHex(look && look[1] >= 0 ? look[1] : ROOF[seed % ROOF.length]);
      const tall = hm > TOWER_H, glass = look ? look[2] === 1 || (tall && !own) : tall;
      if (glass && !own) col.lerp(TOWER, 0.45);
      let style = glass ? 2 : STYLE[D.buildingKinds[D.bk[bi]]] ?? (hm > 8 ? (seed % 3 ? 1 : 4) : 5);
      if (hm - bm < 3) style = 0;
      // (a piece that starts in the air — a tower on its podium — has no ground floor: no shops, no plinth)
      const raised = bm > 1;
      if (raised && style === 4) style = 1;
      // (aWin's first number: the style + 16 × (the picture's kind + 1) + 256 if it is raised)
      const code = (raised ? 256 : 0) + style + 16 * (frontOf(style, glass && style === 2, D.buildingKinds[D.bk[bi]], hm - bm, col, !!own, look && look[3] >= 0 ? m.mats[look[3]] : null) + 1);
      // (one piece: the walls with their flat top, or a pitched roof; coloured by the face — a top is the roof's, a side the walls')
      const piece = (geo, walls) => {
        const flat2 = geo.index ? geo.toNonIndexed() : geo, cnt = flat2.attributes.position.count, ny = flat2.attributes.normal.array;
        const c = new Float32Array(cnt * 3), win = new Float32Array(cnt * 4);
        for (let i = 0; i < cnt; i++) {
          const k = !walls || Math.abs(ny[i * 3 + 1]) > 0.5 ? roof : col;
          c.set([k.r, k.g, k.b], i * 3);
          win.set([walls ? code : 0, storey, seed % 97, m.y + mid + bm], i * 4);
        }
        flat2.setAttribute('color', new THREE.BufferAttribute(c, 3));
        flat2.setAttribute('aWin', new THREE.BufferAttribute(win, 4));
        // (the shader counts along a wall from the house's seed × ALONG_SEED: real-city-facade.js `along`)
        const runs = walls ? wallRuns(flat2.attributes.position.array, ny, m.x, m.z, (seed % 97) * ALONG_SEED) : new Float32Array(cnt * 2).fill(-1);
        flat2.setAttribute('aWall', new THREE.BufferAttribute(runs, 2));
        houses.push(flat2);
      };
      if (!rf || eaves - bottom > 0.05) {
        const geo = new THREE.ExtrudeGeometry(shape(rings), { depth: rf ? eaves - bottom : Math.max(top - bottom, 1), bevelEnabled: false });
        geo.rotateX(-Math.PI / 2);
        geo.translate(0, bottom, 0);
        piece(geo, true);
      }
      const top2 = rf && pitched(r0, rf, Math.max(eaves, bottom));
      if (top2) piece(top2, false);
    }
    const hm = add(houses, winMat, ['aWin', 'aWall']);
    if (hm) hm.castShadow = true;

    if (t !== wide) trees(g, t);
    scene.add(g);
    t.g = g;
  };
  const drop = t => {
    scene.remove(t.g);
    t.trees = null;
    for (const P of t.patches || []) if (P.signs) P.signs = void P.signs.dispose();
    t.g.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    t.g = null;
  };

  // Trees: two instanced meshes a tile (trunks, crowns), so hundreds cost two draw calls. In the parks on a jittered grid (the grid is
  // the park's own, the jitter a point's own: a park over several tiles gets the same trees whichever tile is built first); along the
  // tile's streets with cars at the pavement's outer edge. None in a house, none on a street's asphalt (checked against the walls'
  // boxes and a coarse grid of where the streets run — the tile's, its neighbours' and the wide ones), none in the water.
  const trees = (g, t) => {
    const spots = [], streets = new Set(), cell = 4;
    const key = (x, y) => Math.floor(x / cell) + ',' + Math.floor(y / cell);
    for (const u of [wide, ...tiles.filter(q => Math.abs(q.ix - t.ix) <= 1 && Math.abs(q.iz - t.iz) <= 1)])
      for (const ri of u.items.roads) {
        const [w, , l] = D.r[ri], hw = w / 20;
        for (let i = 0; i + 3 < l.length; i += 2) {
          const ax = l[i] / 10, ay = l[i + 1] / 10, bx = l[i + 2] / 10, by = l[i + 3] / 10, L = Math.hypot(bx - ax, by - ay);
          for (let d = 0; d <= L; d += cell / 2)
            for (let s = -hw; s <= hw; s += cell / 2) {
              const u2 = d / (L || 1), nx = -(by - ay) / (L || 1), ny = (bx - ax) / (L || 1);
              streets.add(key(ax + (bx - ax) * u2 + nx * s, ay + (by - ay) * u2 + ny * s));
            }
        }
      }
    const free = (x, y) => {
      if (Math.abs(x) > half - 5 || Math.abs(y) > half - 5 || streets.has(key(x, y))) return false;
      if (wet.some(q => x >= q.b[0] && x <= q.b[2] && -y >= q.b[1] && -y <= q.b[3] && inside(q.p, x, y))) return false;
      const p = m.toWorld(x, y);
      return !W.col.blocked(p.x, p.z);
    };
    // the parks: the points of each park's grid that lie in this tile (y north: the tile's z0…z1 is -y)
    const s = TREES.park;
    for (const gi of t.parks) {
      const rings = D.green[gi].slice(1), r0 = rings[0];
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < r0.length; i += 2) {
        x0 = Math.min(x0, r0[i] / 10);
        x1 = Math.max(x1, r0[i] / 10);
        y0 = Math.min(y0, r0[i + 1] / 10);
        y1 = Math.max(y1, r0[i + 1] / 10);
      }
      for (let a = Math.max(0, Math.ceil((t.x0 - x0) / s - 0.5)); x0 + (a + 0.5) * s < Math.min(x1, t.x1); a++)
        for (let b = Math.max(0, Math.ceil((-t.z1 - y0) / s - 0.5)); y0 + (b + 0.5) * s < Math.min(y1, -t.z0); b++) {
          const jx = x0 + (a + 0.5) * s + (hash(a, b, gi) - 0.5) * s * 0.8, jy = y0 + (b + 0.5) * s + (hash(b, a, gi + 7) - 0.5) * s * 0.8;
          if (inside(rings, jx, jy) && free(jx, jy)) spots.push([jx, jy, 1]);
        }
    }
    // the trees the map has one by one: a wood's tree in a park, a street's elsewhere
    for (const i of t.own) {
      const x = D.trees[i] / 10, y = D.trees[i + 1] / 10;
      if (free(x, y)) spots.push([x, y, t.parks.some(gi => inside(D.green[gi].slice(1), x, y)) ? 1 : 0]);
    }
    // along the streets (where the map has few trees of its own: it knows the streets' trees or it does not)
    for (const ri of t.items.roads) {
      const [w, k, l, br] = D.r[ri], name = kinds[k];
      if (br || FOOT.has(name) || name === 'service' || name === 'pedestrian' || name === 'crossing' || t.own.length >= OWN) continue;
      const off = w / 20 + m.pavement - 0.6;
      let next = TREES.street / 2;
      for (let i = 0, run = 0; i + 3 < l.length; i += 2) {
        const ax = l[i] / 10, ay = l[i + 1] / 10, bx = l[i + 2] / 10, by = l[i + 3] / 10, L = Math.hypot(bx - ax, by - ay);
        if (!L) continue;
        const nx = -(by - ay) / L, ny = (bx - ax) / L;
        while (next <= run + L) {
          const u = (next - run) / L, x = ax + (bx - ax) * u, y = ay + (by - ay) * u;
          for (const sd of [-1, 1]) if (free(x + nx * off * sd, y + ny * off * sd)) spots.push([x + nx * off * sd, y + ny * off * sd, 0]);
          next += TREES.street;
        }
        run += L;
      }
    }
    // (too many: every k-th, by a fixed rule)
    const step = Math.max(1, Math.ceil(spots.length / TREES.tile)), use = spots.filter((p, i) => i % step === 0);
    if (!use.length) return;
    const R = rng(m.x * 31 + 7 + t.ix * 131 + t.iz * 17);
    // (the trunk: 1 m tall, 0.26 m thick at the foot — stretched to each tree's height and thickness; the crown: balls of 1 m)
    const of = ([lo, hi]) => lo + R() * (hi - lo), pick = list => list[(R() * list.length) | 0], autumn = groundUniforms.uAutumn.value;
    const all = []; // a tree: {stem: [x, y, z, sx, sy, sz, colour], balls: [the same and the angle it is turned by, …]}
    const tree = (x, y, T, birch) => {
      const gy = hAt(x, y), tall = of(T.trunk), thick = of(T.thick) * (birch ? 0.6 : 1), wide = of(T.wide) * (birch ? 0.8 : 1), high = of(T.high);
      const hue = R() < T.turned * autumn ? TREES.gold : TREES.crown, balls = [];
      for (let k = 0; k < T.balls; k++) {
        // (the first ball over the trunk's top, the trunk going into it; the others beside it, smaller, a little lower or higher)
        const a = R() * 6.28, d = k ? wide * (0.45 + 0.3 * R()) : 0, s = k ? 0.6 + 0.25 * R() : 1;
        balls.push([x + Math.cos(a) * d, gy + tall + high * (0.3 + (k ? (R() - 0.5) * 0.7 : 0)), -y + Math.sin(a) * d, wide * s, high * s, wide * s, pick(hue), R() * 6.28]);
      }
      all.push({ stem: [x, gy, -y, thick, tall, thick, birch ? TREES.birchBark : pick(TREES.bark)], balls });
    };
    for (const [x, y, park] of use) {
      tree(x, y, park ? TREES.wood : TREES.lane, park && R() < TREES.birch);
      if (park && R() < TREES.young) {
        const a = R() * 6.28, d = 2 + R() * 2.5;
        if (free(x + Math.cos(a) * d, y + Math.sin(a) * d)) tree(x + Math.cos(a) * d, y + Math.sin(a) * d, TREES.sapling, false);
      }
    }
    // (in no order: far off only the first so many are drawn — THIN — and those must be any of them, not the first park's)
    for (let i = all.length - 1; i > 0; i--) {
      const j = (R() * (i + 1)) | 0;
      [all[i], all[j]] = [all[j], all[i]];
    }
    const nBalls = all.reduce((s, q) => s + q.balls.length, 0), upTo = []; // upTo[k]: the balls of the first k + 1 trees
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 1, 5, 1, true);
    trunkGeo.translate(0, 0.5, 0);
    const trunks = new THREE.InstancedMesh(trunkGeo, treeMats[0], all.length), crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), treeMats[1], nBalls);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    let b = 0;
    all.forEach(({ stem: [x, y, z, sx, sy, sz, hex], balls }, i) => {
      trunks.setMatrixAt(i, M.compose(p.set(x, y, z), q.identity(), sc.set(sx, sy, sz)));
      trunks.setColorAt(i, c.setHex(hex));
      for (const [bx, by, bz, wx, wy, wz, hue, a] of balls) {
        crowns.setMatrixAt(b, M.compose(p.set(bx, by, bz), q.setFromAxisAngle(up, a), sc.set(wx, wy, wz)));
        crowns.setColorAt(b++, c.setHex(hue));
      }
      upTo.push(b);
    });
    t.trees = { trunks, crowns, upTo };
    for (const o of [trunks, crowns]) {
      o.castShadow = true;
      o.computeBoundingSphere();
      g.add(o);
    }
  };

  // is the camera in a wood: over one of the greens of its tile (looked at now and then: a walk is slow)
  let wood = false, last = performance.now();
  const inWood = (lx, lz) => tiles[at(lz) * n + at(lx)].parks.some(gi => inside(D.green[gi].slice(1), lx, -lz));
  return {
    // cam: the camera's position (world); frame: the frame's number
    update(cam, frame) {
      const far = scene.fog ? scene.fog.far : 1700, lx = cam.x - m.x, lz = cam.z - m.z, t0 = performance.now();
      if (frame % 15 === 0) wood = Math.abs(lx) < half && Math.abs(lz) < half && inWood(lx, lz);
      leaves.update(wood && groundUniforms.uAutumn.value > 0.5, (t0 - last) / 1000);
      last = t0;
      if (scene.background && scene.background.isColor) facadeUniforms.uSky.value.copy(scene.background); // (the glass mirrors today's sky)
      let made = 0, next = null, nd = Infinity;
      if (!wide.g) (make(wide), made++);
      for (const t of tiles) {
        const d = Math.hypot(Math.max(t.x0 - lx, 0, lx - t.x1), Math.max(t.z0 - lz, 0, lz - t.z1));
        if (t.g) {
          if (d > far + DROP) drop(t);
          else t.g.visible = d < far + SHOW;
          if (t.g && t.trees) {
            const k = Math.ceil(t.trees.upTo.length * THIN.find(q => d < q[0])[1] * look.trees);
            t.trees.trunks.count = k;
            t.trees.crowns.count = k ? t.trees.upTo[k - 1] : 0;
          }
          // the signs of its places: a square's there while one is near enough to read them
          if (t.g)
            for (const P of t.patches) {
              const pd = Math.hypot(P.x - lx, P.z - lz);
              if (!P.signs && pd < SIGNS.near) (P.signs = street(m, P, D.placeKinds, hAt)), t.g.add(P.signs.mesh);
              else if (P.signs && pd > SIGNS.far) t.g.remove(P.signs.mesh), (P.signs = void P.signs.dispose());
              if (P.signs) P.signs.night(cityUniforms.uNight.value);
            }
        } else if (d < NOW) (make(t), made++);
        else if (d < far + SHOW && d < nd) (nd = d), (next = t);
      }
      if (next && frame % EVERY === 0) make(next);
      if (made > 1) window.REC?.note('city', `${m.key}: ${made} pieces built in ${Math.round(performance.now() - t0)} ms`); // (a long frame: the F8 log says why)
    },
    free() {
      for (const t of [wide, ...tiles]) if (t.g) drop(t);
      for (const q of [...mats, winMat, tramMat, settMat, ...treeMats]) q.dispose();
      scene.remove(leaves.points);
      leaves.dispose();
      return null;
    },
  };
}

// a square's places as they stand in the street: their signs and, under them, their fronts (client/real-city-fronts.js);
// the plates of its houses (client/real-city-plates.js); what stands on its streets (client/real-city-props.js)
function street(m, P, kinds, hAt) {
  const places = P.list.map(i => m.places[i]), S = places.length ? signs(places, kinds, hAt, m.brands) : null, F = fronts(places, P.list.map(i => m.wide[i] || 0), kinds, hAt, m.brands);
  const L = plates(P.homes, P.streets, m.plates, hAt), T = props(P.things, m.props.kinds, hAt), all = [S, F, L, T].filter(Boolean);
  const g = new THREE.Group();
  for (const a of all) g.add(a.mesh);
  return { mesh: g, night: k => all.forEach(a => a.night(k)), dispose: () => all.forEach(a => a.dispose()) };
}

// a number 0…1 of three whole numbers, the same every time (a tree's jitter in its park)
function hash(a, b, c) {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// A roof that is not flat, over a house's outline (its outer ring, decimetres), from the walls' top y0 up: every corner of the outline
// is joined to the nearest point of the ridge — rf: [kind, height, the ridge's two ends], worked out by tools/real-city/osm-to-scene.py:
// a line for a gabled or a hipped roof, one point for a pyramid, a spire, a dome. Kind 1 goes straight up the slope, kind 2 round (a
// dome, a barrel) in ROUND steps.
const ROUND = 4;
function pitched(r0, rf, y0) {
  const [kind, rh, ax, ay, bx, by] = rf, n = r0.length / 2, h = rh / 10, steps = kind === 2 ? ROUND : 1, pos = [];
  const a = [ax / 10, -ay / 10], dx = (bx - ax) / 10, dz = -(by - ay) / 10, L2 = dx * dx + dz * dz, P = [], Q = [];
  for (let i = 0; i < n; i++) {
    const x = r0[i * 2] / 10, z = -r0[i * 2 + 1] / 10, t = L2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)) : 0;
    P.push([x, z]);
    Q.push([a[0] + dx * t, a[1] + dz * t]);
  }
  // corner i at level k of `steps`: this share of its way to the ridge, this share of the height
  const at = (i, k) => {
    const u = ((k / steps) * Math.PI) / 2, s = kind === 2 ? 1 - Math.cos(u) : k / steps, up = kind === 2 ? Math.sin(u) : k / steps;
    return [P[i][0] + (Q[i][0] - P[i][0]) * s, y0 + h * up, P[i][1] + (Q[i][1] - P[i][1]) * s];
  };
  // (each face twice, wound both ways: over an outline with a bend in it a face may lean either way, and one seen from its back is
  // not drawn — a hole in the roof; the copy facing away is never drawn, so the two do not fight)
  const tri = (p, q, r) => {
    if (Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1e-4 || Math.hypot(r[0] - q[0], r[1] - q[1], r[2] - q[2]) < 1e-4 || Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]) < 1e-4) return; // (two corners at one point of the ridge: no face)
    pos.push(...p, ...q, ...r, ...p, ...r, ...q);
  };
  for (let i = 0; i < n; i++)
    for (let k = 0; k < steps; k++) {
      const j = (i + 1) % n, p = at(i, k), q = at(j, k), r = at(j, k + 1), s = at(i, k + 1);
      tri(p, q, r);
      tri(p, r, s);
    }
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals(); // (no index: each face its own flat normal)
  return geo;
}

// The ground of a tile: the cells of the city's grid in it, two triangles each, split along the same diagonal as
// shared/world/real-city.js's ground(). The normals come from the heights round each corner, not from the tile's own triangles: two
// tiles side by side are lit alike along their edge.
function terrain(m, t) {
  const G = m.map.ground, half = m.half;
  if (!G) return flat(new THREE.PlaneGeometry(t.x1 - t.x0, t.z1 - t.z0)).translate((t.x0 + t.x1) / 2, 0, (t.z0 + t.z1) / 2);
  const S = G.step, N = G.n, i0 = Math.round((t.x0 + half) / S), i1 = Math.min(Math.round((t.x1 + half) / S), N - 1);
  const j0 = Math.round((t.z0 + half) / S), j1 = Math.min(Math.round((t.z1 + half) / S), N - 1), w = i1 - i0 + 1, pos = [], nrm = [], idx = [];
  const gh = (i, j) => G.h[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))] / 10;
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      pos.push(-half + i * S, gh(i, j), -half + j * S);
      const nx = (gh(i - 1, j) - gh(i + 1, j)) / (2 * S), nz = (gh(i, j - 1) - gh(i, j + 1)) / (2 * S), L = Math.hypot(nx, 1, nz);
      nrm.push(nx / L, 1 / L, nz / L);
    }
  for (let j = 0; j < j1 - j0; j++)
    for (let i = 0; i < w - 1; i++) {
      const a = j * w + i, b = a + 1, c = a + w, d = c + 1; // a (i,j)  b (i+1,j)  c (i,j+1)  d (i+1,j+1)
      idx.push(a, c, b, d, b, c);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setIndex(idx);
  return geo;
}

// The land round the square, coarse, its edge's heights carried straight out (one cannot walk there: it is only the view)
function field(m) {
  const { w, cell } = FIELD, half = m.half, out = half + w, n = Math.round((2 * out) / cell), pos = [], idx = [];
  const h = (x, z) => m.hAt(Math.max(-half, Math.min(half, x)), -Math.max(-half, Math.min(half, z))) - 0.2;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) pos.push(-out + i * cell, h(-out + i * cell, -out + j * cell), -out + j * cell);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = -out + (i + 0.5) * cell, z = -out + (j + 0.5) * cell;
      if (Math.abs(x) < half && Math.abs(z) < half) continue; // (the square has its own fine ground)
      const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
      idx.push(a, c, b, d, b, c);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// Lay a flat geometry (in XZ, y = 0) on the ground: cut every triangle in two across its longest edge until no edge is longer than
// `piece` m, then lift each corner to the ground under it (+ up).
function drape(geo, hAt, piece = DRAPE, up = 0) {
  const src = (geo.index ? geo.toNonIndexed() : geo).attributes.position.array, out = [];
  const L2 = piece * piece;
  const cut = (a, b, c, depth) => {
    const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[2] - q[2]) ** 2;
    const ab = d2(a, b), bc = d2(b, c), ca = d2(c, a), mx = Math.max(ab, bc, ca);
    if (mx <= L2 || depth > 12) return out.push(...a, ...b, ...c);
    const mid = (p, q) => [(p[0] + q[0]) / 2, 0, (p[2] + q[2]) / 2];
    if (mx === ab) (cut(a, mid(a, b), c, depth + 1), cut(mid(a, b), b, c, depth + 1));
    else if (mx === bc) (cut(a, b, mid(b, c), depth + 1), cut(a, mid(b, c), c, depth + 1));
    else (cut(a, b, mid(c, a), depth + 1), cut(mid(c, a), b, c, depth + 1));
  };
  for (let i = 0; i < src.length; i += 9) cut([src[i], 0, src[i + 2]], [src[i + 3], 0, src[i + 5]], [src[i + 6], 0, src[i + 8]], 0);
  for (let i = 0; i < out.length; i += 3) out[i + 1] = hAt(out[i], -out[i + 2]) + up;
  const res = new THREE.BufferGeometry();
  res.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  res.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(out.length).map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return res;
}

// A polyline (decimetres) with a point at least every DRAPE m: [x, z (south), run], metres
function dense(l) {
  const pts = [];
  let run = 0;
  for (let i = 0; i + 1 < l.length; i += 2) {
    const x = l[i] / 10, z = -l[i + 1] / 10;
    if (pts.length) {
      const [px, pz] = pts[pts.length - 1], d = Math.hypot(x - px, z - pz), k = Math.ceil(d / DRAPE);
      for (let s = 1; s < k; s++) pts.push([px + ((x - px) * s) / k, pz + ((z - pz) * s) / k, run + (d * s) / k]);
      run += d;
    }
    pts.push([x, z, run]);
  }
  return pts;
}

// A strip along a street, from `a` to `b` m off its middle (+ to the left): each point pushed sideways along the mean of its two
// segments' normals; y(x, z, run) its height
function ribbon(pts, a, b, y) {
  const n = pts.length, pos = [], idx = [], cols = Math.max(1, Math.ceil((b - a) / STRIP)), row = cols + 1;
  for (let i = 0; i < n; i++) {
    const [x, z, run] = pts[i], p = pts[Math.max(i - 1, 0)], q = pts[Math.min(i + 1, n - 1)];
    let dx = q[0] - p[0], dz = q[1] - p[1];
    const L = Math.hypot(dx, dz) || 1;
    dx /= L;
    dz /= L;
    // (from the left edge, b, to the right, a: this winding faces up whichever way the street was drawn)
    for (let c = 0; c <= cols; c++) {
      const o = b + ((a - b) * c) / cols, px = x - dz * o, pz = z + dx * o;
      pos.push(px, y(px, pz, run), pz);
    }
    if (i)
      for (let c = 0; c < cols; c++) {
        const k = i * row + c, k0 = k - row;
        idx.push(k0, k, k0 + 1, k0 + 1, k, k + 1);
      }
  }
  return upward(pos, idx);
}
const onGround = (l, a, b, hAt, up = 0) => ribbon(dense(l), a, b, (x, z) => hAt(x, -z) + up);

// a bridge: its deck's height along the street (shared/world/real-city.js: hs at the street's own points), between them straight
function deckHeight(deck) {
  const run = [0];
  for (let i = 1; i < deck.xs.length; i++) run[i] = run[i - 1] + Math.hypot(deck.xs[i] - deck.xs[i - 1], deck.zs[i] - deck.zs[i - 1]);
  return r => {
    let i = 0;
    while (i + 2 < run.length && run[i + 1] < r) i++;
    const t = Math.max(0, Math.min(1, (r - run[i]) / (run[i + 1] - run[i] || 1)));
    return deck.hs[i] + (deck.hs[i + 1] - deck.hs[i]) * t;
  };
}
const deckLine = deck => deck.xs.flatMap((x, i) => [x * 10, -deck.zs[i] * 10]);
// a deck's height: along it (run, m) and at a point by it (the nearest of its points: they are DECK_STEP m apart)
function deckY(deck) {
  const h = deckHeight(deck), pts = dense(deckLine(deck));
  return {
    h,
    pts,
    at(x, z) {
      let best = 0, bd = Infinity;
      for (let i = 0; i < deck.xs.length; i++) {
        const d = (deck.xs[i] - x) ** 2 + (deck.zs[i] - z) ** 2;
        if (d < bd) (bd = d), (best = i);
      }
      return deck.hs[best];
    },
  };
}
function onDeck(a, b, y, up = 0) {
  return ribbon(y.pts, a, b, (x, z, run) => y.h(run) + up);
}
// set the height of every point of a flat geometry (a dash) by y(x, z)
function lay(geo, y) {
  const p = geo.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) p[i + 1] = y(p[i], p[i + 2]);
  return geo;
}
// its sides: the slab's edge down BRIDGE.slab under the deck, and a parapet BRIDGE.rail high on either edge; and its underside
function bridgeSides(deck, y) {
  const h = y.h, pts = y.pts, out = [];
  const under = ribbon(pts, -deck.halfR, deck.halfL, (x, z, run) => h(run) - BRIDGE.slab), ix = under.index.array;
  for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; // (turned to face down)
  under.attributes.normal.array.forEach((v, i, a) => (a[i] = -v));
  out.push(tint(under, BRIDGE.side));
  for (const sd of [-1, 1]) {
    if (sd > 0 ? deck.innerL : deck.innerR) continue; // (the side the avenue's other half joins: open)
    const w = 2 * (sd > 0 ? deck.halfL : deck.halfR);
    const pos = [], idx = [], col = [], nrm = [], cs = new THREE.Color(BRIDGE.side), cp = new THREE.Color(BRIDGE.parapet);
    for (let i = 0; i < pts.length; i++) {
      const [x, z, run] = pts[i], a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1];
      const L = Math.hypot(dx, dz) || 1;
      dx /= L;
      dz /= L;
      const ex = x - (sd * dz * w) / 2, ez = z + (sd * dx * w) / 2, y = h(run);
      pos.push(ex, y - BRIDGE.slab, ez, ex, y, ez, ex, y, ez, ex, y + BRIDGE.rail, ez);
      col.push(cs.r, cs.g, cs.b, cs.r, cs.g, cs.b, cp.r, cp.g, cp.b, cp.r, cp.g, cp.b);
      for (let v = 0; v < 4; v++) nrm.push(-sd * dz, 0, sd * dx); // (outward: a wall drawn both ways has no normal of its own)
      if (i) {
        const k = 4 * i, p = k - 4;
        for (const [u, v] of [[0, 1], [2, 3]]) idx.push(p + u, p + v, k + u, p + v, k + v, k + u, p + u, k + u, p + v, p + v, k + u, k + v);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setIndex(idx);
    out.push(geo);
  }
  return out;
}

// decimetre rings → a shape (the first ring the outline, the rest its holes)
function shape(rings) {
  const pts = r => {
    const a = [];
    for (let i = 0; i < r.length; i += 2) a.push(new THREE.Vector2(r[i] / 10, r[i + 1] / 10));
    return a;
  };
  const s = new THREE.Shape(pts(rings[0]));
  for (const hole of rings.slice(1)) s.holes.push(new THREE.Path(pts(hole)));
  return s;
}

// is a point (local metres) inside decimetre rings (even-odd)?
function inside(rings, x, y) {
  let n = false;
  for (const r of rings)
    for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) {
      const ax = r[i] / 10, ay = r[i + 1] / 10, bx = r[k] / 10, by = r[k + 1] / 10;
      if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) n = !n;
    }
  return n;
}

function flat(geo) {
  geo.rotateX(-Math.PI / 2);
  return geo;
}

// The dashes of a middle line: a short flat quad every dash + gap metres along the street, each `dash` long and w wide; none in the
// last `clear` m at either end, where a street meets another (else the side street's line runs across the avenue's crossing).
function dashes(l, w, dash, gap, clear = 12) {
  const out = [];
  let total = 0;
  for (let i = 0; i + 3 < l.length; i += 2) total += Math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1]) / 10;
  let next = clear;
  for (let i = 0, run = 0; i + 3 < l.length; i += 2) {
    const ax = l[i] / 10, ay = l[i + 1] / 10, bx = l[i + 2] / 10, by = l[i + 3] / 10, L = Math.hypot(bx - ax, by - ay);
    if (!L) continue;
    const ux = (bx - ax) / L, uy = (by - ay) / L;
    while (next + dash <= run + L && next + dash <= total - clear) {
      const t = next - run, x0 = ax + ux * t, y0 = ay + uy * t, x1 = x0 + ux * dash, y1 = y0 + uy * dash, h = w / 2;
      const pos = [x0 + uy * h, 0, -(y0 - ux * h), x0 - uy * h, 0, -(y0 + ux * h), x1 + uy * h, 0, -(y1 - ux * h), x1 - uy * h, 0, -(y1 + ux * h)];
      out.push(upward(pos, [0, 2, 1, 1, 2, 3]));
      next += dash + gap;
    }
    run += L;
  }
  return out;
}

function upward(pos, idx) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return geo;
}

function tint(geo, hex) {
  if (geo.attributes.color) return geo;
  const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < a.length; i += 3) (a[i] = c.r), (a[i + 1] = c.g), (a[i + 2] = c.b);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

// mergeGeometries wants the same attributes everywhere, indexed or not alike: position, normal, colour (+ keep), no index
function clean(geo, keep) {
  const out = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(out.attributes)) if (!['position', 'normal', 'color', ...keep].includes(k)) out.deleteAttribute(k);
  return out;
}
