// The gameplay numbers (shared/config.js gathers them): the world layout: the city, the lands, the roads, the rivers, the villages, the mountain, the zones; how far the world is alive. Units: metres, seconds.
import { MINSK } from './minsk.js';
import { WARSAW } from './warsaw.js';
export const WORLD = {
  seed: 7,
  BLOCK: 60, // a city block
  ROAD: 18, // a city street
  N: 6, // 6x6 blocks
  edge: 6900, // the world is the square ±edge: 13.8 x 13.8 km (three times the 8 x 8 km it was)
  inner: 4000, // the old world (8 x 8 km, ±inner) stays exactly as it was; the new lands lie round it (OUTER)
  fieldsR: 1950, // the fields reach this far from the city centre; past them every side has its own land (1250 → 1950, the city grew)
  sea: 0, // the sea level (the far south is the sea)
};
// ================= the metropolis: Mid-City on the grid of its old 6×6 middle =================
// C: the cell (a block and a street), M: cells each way from the middle at most, R0 / P: the rounded square of its shape
// (|x|^P + |z|^P < R0^P, wandering a little); specials: the big lots over several cells (cells i,j: x from C*i to C*(i+1))
export const METRO = {
  C: 78, M: 14, R0: 960, P: 2.4, //
  specials: [
    { kind: 'stadium', i0: 1, i1: 2, j0: -5, j1: -5 }, // round the MID stadium
    { kind: 'bigpark', i0: -5, i1: -2, j0: -9, j1: -7 }, // the central park
    { kind: 'mall', i0: -9, i1: -8, j0: 1, j1: 2 },
    { kind: 'mall', i0: 6, i1: 7, j0: 6, j1: 6 },
    ...[[0, -12], [-1, 11], [11, 0], [-12, -1], [7, 8], [-8, 8], [8, -8], [-7, -7], [3, 4], [-5, -3]].map(([i, j]) => ({ kind: 'gas', i0: i, i1: i, j0: j, j1: j })),
  ],
};
// ================= the new lands round the old world =================
// past ±inner, by the compass: the taiga north, the red canyons east, the desert west, the coast south and the sea beyond it.
// coast: where the shore runs (z, wandering a little; straight by the port's docks); depth: the sea's bottom
export const OUTER = {
  blend: 450, // m past ±inner the old lands turn into the new ones
  coast: { z: 5450, wander: 170, port: { x: -900, half: 560, z: 5330 } },
  bay: { x: 250, w: 260, d: 620 }, // the bay east of the port (the suspension bridge crosses it): its middle, half-width, how far in
  depth: -16,
};
// the new cities: a grid of blocks like Mid-City (BLOCK + ROAD), nx × nz; style: their look (the port: docks, cranes, the beach;
// the desert: casinos and neon on the Strip)
export const CITIES = [
  { id: 'port', name: 'Порт-Мид', x: -900, z: 5050, nx: 6, nz: 4, style: 'port' },
  { id: 'vegas', name: 'Песковегас', x: -5500, z: -200, nx: 5, nz: 7, style: 'vegas' },
];
// the new villages: safe hubs out in the new lands
export const OUTER_VILLAGES = [
  { id: 'v_tg', name: 'Кедровка', x: -300, z: -5350 },
  { id: 'v_tn', name: 'Медвежий Угол', x: 3600, z: -4800 },
  { id: 'v_cn', name: 'Красный Яр', x: 5350, z: -350 },
  { id: 'v_ce', name: 'Каменка', x: 4900, z: 3400 },
  { id: 'v_cs', name: 'Рыбачий', x: 1900, z: 5150 },
  { id: 'v_ds', name: 'Оазис', x: -5300, z: -3300 },
  { id: 'v_dw', name: 'Барханы', x: -4790, z: 2890 },
];
// the motorways (4 lanes) between the three cities: where they cross another road they go over it (a flyover)
export const MOTORWAYS = [
  { id: 'M1', name: 'Автострада Мид — Песковегас', w: 20, pts: [[-243, -156], [-560, -360], [-1100, -720], [-1900, -860], [-2800, -900], [-3700, -760], [-4500, -460], [-5000, -220], [-5296, -161]] },
  { id: 'M2', name: 'Автострада Мид — Порт', w: 20, pts: [[-243, 156], [-560, 420], [-780, 820], [-860, 1300], [-940, 1900], [-1080, 2500], [-1160, 3200], [-1100, 3900], [-960, 4500], [-900, 4885]] },
  { id: 'M3', name: 'Береговая автострада', w: 20, pts: [[-5539, 82], [-5470, 700], [-5300, 1700], [-4950, 2650], [-4300, 3600], [-3400, 4400], [-2400, 4900], [-1600, 5050], [-1143, 5050]] },
];
// the new highways and the roads between the villages (laid after the old world is made)
export const OUTER_ROADS = [
  { id: 'P', name: 'Объезд озера', w: 10, pts: [[-180, 2300], [-480, 2260], [-760, 2330], [-1020, 2420]] },
  { id: 'B', name: 'Набережная', w: 12, pts: [[-657, 5050], [-300, 5010], [150, 4990], [650, 5010], [1300, 5110], [1780, 5150], [1900, 5150]] },
  { id: 'T', name: 'Таёжный тракт', w: 10, pts: [[40, -2950], [-180, -3400], [-420, -3900], [-380, -4450], [-300, -5000], [-300, -5240]] },
  { id: 'K', name: 'Каньонная трасса', w: 12, pts: [[2950, -110], [3350, -420], [3900, -560], [4500, -460], [5000, -380], [5230, -350]] },
  { id: 'O', name: 'Дорога к оазису', w: 10, pts: [[-5461, -482], [-5440, -1300], [-5380, -2200], [-5320, -2900], [-5300, -3180]] },
  { id: 'L1', name: 'Северный тракт', w: 10, pts: [[-420, -5350], [-1500, -5150], [-2900, -4350], [-4300, -3700], [-5180, -3330]] },
  { id: 'L2', name: 'Таёжная дорога', w: 10, pts: [[-180, -5350], [1000, -5650], [2300, -5350], [3480, -4830], [3720, -4770], [4600, -3600], [5200, -2000], [5350, -470]] },
  { id: 'L3', name: 'Восточная дорога', w: 10, pts: [[5350, -230], [5600, 1000], [5350, 2400], [4930, 3280], [4870, 3520], [3900, 4400], [2900, 5000], [2020, 5150]] },
];
// rivers: from the source down to the mouth (the sea, a lake); w — the width of the water. Every road over one crosses a bridge.
export const RIVERS = [
  { id: 'r_taiga', name: 'Таёжная', w: 26, pts: [[4600, -6500], [3200, -5950], [1800, -5300], [500, -4720], [-1200, -4520], [-2800, -4900], [-4200, -5500], [-4850, -5850]], lake: { x: -5050, z: -5980, r: 260 } },
  { id: 'r_red', name: 'Красная', w: 24, pts: [[6500, -3800], [5600, -2500], [4700, -1300], [4520, 200], [4700, 1800], [4300, 3300], [3800, 4500], [3600, 5700]] },
  { id: 'r_mid', name: 'Мидка', w: 22, pts: [[2150, 3300], [2350, 3800], [2200, 4400], [2600, 5000], [2700, 5700]] },
  { id: 'r_reed', name: 'Камышовка', w: 22, pts: [[-2700, 1700], [-3300, 2500], [-3900, 3300], [-4300, 4200], [-4100, 5000], [-4000, 5700]] },
];
export const BRIDGE = { clear: 1.8, grade: 0.07, cut: 6, fly: 8.5, bay: 24 }; // a deck where the road runs this high over the ground; the steepest grade of a road; the deepest cut into a hill; a flyover over a road; the deck over the bay
// safe hubs out in the wild: you respawn at the nearest one, monsters never come in, cars wait there
export const VILLAGES = [
  { id: 'v_n', name: 'Сосновка', x: 0, z: -1650 },
  { id: 'v_w', name: 'Камышино', x: -1650, z: 120 },
  { id: 'v_e', name: 'Сухой Лог', x: 1650, z: -100 },
];
export const VILLAGE_R = 120;
// boss arenas at the far ends of the three highways
export const ARENAS = [
  { id: 'a_scrap', kind: 'scrap', x: 0, z: -3350, r: 48, mons: ['ironbear', 'bandit', 'bandit'] },
  { id: 'a_pool', kind: 'pool', x: -3350, z: 200, r: 46, mons: ['catfishking', 'shishiga', 'shishiga'] },
  { id: 'a_kurgan', kind: 'kurgan', x: 3350, z: -150, r: 50, mons: ['threehead', 'ashwolf', 'ashwolf'] },
  // the summit of Лысая гора (MOUNTAIN): the serpentine ends here
  { id: 'a_summit', kind: 'summit', x: 760, z: 2980, r: 38, mons: ['baldwitch', 'harpy', 'harpy'] },
];
// Лысая гора, the big mountain of the far south (like Mount Chiliad): a ~320 m peak with ledges and 20 m walls of rock, a snow cap,
// a serpentine round and round to the summit (the boss arena), and high grounds (mesas) around its foot.
// R: the foot (the cone ends), H: the cone's height (the summit plateau of radius `top` is a little lower), land: the mountain land
// reaches this far; u0: the serpentine starts at this share of R on the side that looks at `start` (a point of the southern road);
// terr: the ledges (S m a step, c: the share of a step that is the wall, q: the share of its height that is the ledge)
export const MOUNTAIN = {
  name: 'Лысая гора', x: 760, z: 2980, R: 1000, H: 470, top: 55, land: 1280, grade: 0.075, u0: 0.95, dir: 1, start: [60, 2050],
  road: { id: 'M', name: 'Серпантин Лысой горы', w: 11 },
  terr: { S: 24, c: 0.15, q: 0.15 },
  snow: 330, // the snow line (m)
  mesas: 6, // high grounds round the foot: flat tops 20–40 m up, walls of rock, a path up on one side
};
export const LAKE = { x: -350, z: 2560, r: 150 };
// highways (control points of smooth curves). They start where a city street leaves the city and run through the villages.
export const ROADS = [
  { id: 'N', name: 'Северная трасса', w: 12, pts: [[0, -243], [0, -520], [70, -900], [-50, -1280], [0, -1560], [0, -1650], [0, -1740], [90, -2100], [-70, -2550], [40, -2950], [0, -3290]] },
  { id: 'W', name: 'Западная трасса', w: 12, pts: [[-243, 0], [-520, 0], [-900, 60], [-1280, -40], [-1560, 110], [-1650, 120], [-1740, 130], [-2100, 40], [-2550, 200], [-2950, 120], [-3290, 200]] },
  { id: 'E', name: 'Восточная трасса', w: 12, pts: [[243, 0], [520, 0], [900, -60], [1280, 30], [1560, -90], [1650, -100], [1740, -110], [2100, -20], [2550, -200], [2950, -110], [3290, -150]] },
  { id: 'S', name: 'Южная дорога', w: 10, pts: [[0, 243], [0, 520], [-60, 900], [50, 1280], [0, 1600], [0, 1700], [60, 2050], [-90, 2240], [-180, 2300]] },
  { id: 'R', name: 'Кольцевая', w: 10, closed: true, pts: [[0, -1650], [850, -1420], [1400, -860], [1650, -100], [1480, 700], [900, 1380], [0, 1700], [-880, 1420], [-1450, 800], [-1650, 120], [-1430, -820], [-860, -1420]] },
];
export const ZONES = {
  city: { name: 'Мид-Сити', sub: 'город · безопасно', safe: true },
  mines: { name: 'Затопленные шахты', sub: 'подземелье · монстры ур. 8–12' },
  mines_gate: { name: 'Затопленные шахты', sub: 'вход · портал наверх · безопасно', safe: true },
  airfield: { name: 'Аэродром', sub: 'вертолёт, истребитель, драконы · безопасно', safe: true },
  v_n: { name: 'Сосновка', sub: 'посёлок · безопасно', safe: true },
  v_w: { name: 'Камышино', sub: 'посёлок · безопасно', safe: true },
  v_e: { name: 'Сухой Лог', sub: 'посёлок · безопасно', safe: true },
  fields: { name: 'Поля', sub: 'монстры ур. 1–3' },
  hills: { name: 'Южные холмы', sub: 'монстры ур. 2–4' },
  swamp: { name: 'Болота', sub: 'монстры ур. 3–6' },
  forest: { name: 'Тёмный лес', sub: 'монстры ур. 4–7' },
  steppe: { name: 'Степь', sub: 'монстры ур. 6–9' },
  mountains: { name: 'Горы', sub: 'Лысая гора · монстры ур. 7–10' },
  coast: { name: 'Побережье', sub: 'монстры ур. 3–6' },
  sea: { name: 'Море', sub: 'без лодки не пройти' },
  desert: { name: 'Пустыня', sub: 'монстры ур. 6–9' },
  taiga: { name: 'Тайга', sub: 'монстры ур. 5–9' },
  canyon: { name: 'Красные каньоны', sub: 'монстры ур. 7–10' },
  port: { name: 'Порт-Мид', sub: 'город · безопасно', safe: true },
  vegas: { name: 'Песковегас', sub: 'город · безопасно', safe: true },
  [MINSK.id]: { name: MINSK.name, sub: MINSK.sub, safe: true }, // (its name lives with the rest of Minsk: config/minsk.js)
  [WARSAW.id]: { name: WARSAW.name, sub: WARSAW.sub, safe: true },
  v_tg: { name: 'Кедровка', sub: 'посёлок · безопасно', safe: true },
  v_cn: { name: 'Красный Яр', sub: 'посёлок · безопасно', safe: true },
  v_cs: { name: 'Рыбачий', sub: 'посёлок · безопасно', safe: true },
  v_ds: { name: 'Оазис', sub: 'посёлок · безопасно', safe: true },
  v_tn: { name: 'Медвежий Угол', sub: 'посёлок · безопасно', safe: true },
  v_ce: { name: 'Каменка', sub: 'посёлок · безопасно', safe: true },
  v_dw: { name: 'Барханы', sub: 'посёлок · безопасно', safe: true },
  a_scrap: { name: 'Свалка', sub: 'босс Железный медведь · ур. 8+' },
  a_pool: { name: 'Омут', sub: 'босс Сом-Царь · ур. 7+' },
  a_kurgan: { name: 'Курган', sub: 'босс Змей Горыныч · ур. 9+' },
  a_summit: { name: 'Вершина Лысой горы', sub: 'босс Ведьма Лысой горы · ур. 10' },
  stadium: { name: 'Стадион MID', sub: 'дуэли 1×1 · F у ворот', safe: true },
};
// ================= the MID stadium: 1×1 duels as MID in the main game (server/mid1x1.js), its numbers in metres (1 m = 40 units) =========
// The lane runs along the world x axis: u = x - (x - L/2) from 0 (team 0, «Свет», west) to L (team 1, «Тьма», east); v = z - z0 across.
export const STADIUM = { x: 150, z: -345, L: 100, Y: 8.5, wall: 10.5, end: 3, hg: 2.0, gate: 2.6 };
// how far the world is alive around a hero (a server will use the same numbers)
export const ACTIVE_R = 360; // monsters and people further than this from every hero sleep
export const VIEW_R = 520; // a snapshot carries the moving things this close to its hero
// the people of the streets as Blender models (tools/models/people.py, drawn by client/views/person.js): a body for each kind of
// person; `far` (m): a person farther from the camera than this is neither drawn nor animated (a few pixels, a draw call each)
export const PEOPLE = {
  glb: { a: 'assets/models/ped-a.glb', b: 'assets/models/ped-b.glb', cop: 'assets/models/cop.glb', traffic: 'assets/models/cop-traffic.glb', swat: 'assets/models/cop-swat.glb', army: 'assets/models/soldier.glb', gang: 'assets/models/gang.glb' },
  far: 150,
};
// the trees, bushes, reeds and rocks as Blender models (tools/models/plants.py, drawn instanced by client/plants.js): a near and a far
// shape for every kind the world grows (shared/world/vegetation.js)
export const PLANTS = { glb: 'assets/models/plants.glb' };
