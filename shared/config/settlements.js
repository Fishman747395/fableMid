// The first zone's settlements and its quest places (agent SETTLE): the hamlets that give the zone of levels 1–20 its
// people and its lore, and the places outside them a side quest sends her to. Units: metres, shares of 1.
//
// ---- THE DATA THE QUESTS NAME (stable: shared/quest-places.js placeOf finds a plain key in W.questPlaces, then in
// W.sites; a task's thing lies at spots[0]; a giver stands by NPCS `at: <key>`. A field is added, never renamed)
//   W.settlements   [{key, name, face, land, lv, x, z, y, r, site, taken, pack, spots}] — one a settlement of SETTLEMENTS
//                   that the island has (another seed may lack one: ask by key, never by place in the list)
//       key         a word of its own, as in SETTLEMENTS ('inn', 'woodcut', ...); a lived settlement is also a place of
//                   W.sites under the same key (a quest's `go`, an NPC's `at`), the taken one a place of W.questPlaces
//       name        its Russian name, as on its board and on the map (M)
//       face        what it is: a key of FACES (its word on the map: FACES[face].word)
//       land        a key of LANDS ('hope', 'meadows', 'desert', 'woods'); lv: the level of the creatures about it (its nearest pack's)
//       x, z, y     its middle (a lived one's: its lot's, where she rises) and its ground's height; r: m it takes
//       site        the key of its place in W.sites, or null (the taken village)
//       taken       true: held by a pack of orcs (a quest frees it), its pack: the index in W.packs (else -1)
//       spots       [{name, x, z, y, yaw?}]: 'giver' first (by the hall's door, looking out at the square), then the
//                   face's own: inn 'stable'; woodcut 'saw'; abbey 'bell', 'chapel'; mine 'mouth'; outpost 'tower';
//                   herb 'pond'; ferry 'pier' (its landward end); shepherds 'pen'; smithy 'anvil'; the taken village
//                   'item' (a chest of what they took) first, 'chief' (its pack's home), 'cage' (a captive's)
//   W.questPlaces   [{key, name, kind, land, lv, x, z, y, r, near, spots}] — one a place of QUEST_PLACES the island has,
//                   and the taken village (kind 'taken', its key and spots as in W.settlements)
//       key, name   as in QUEST_PLACES; kind: a key of QUEST_KINDS (its word: QUEST_KINDS[kind].word)
//       near        the key of the nearest place of W.sites (who would send her there)
//       spots       [{name, x, z, y, yaw?}]: 'item' first (where a thing to fetch lies: a cave's mouth, a well's rim, a
//                   chest, a tomb), then 'foe' (where a foe would stand), and a grave's, a shrine's, a witch's, a
//                   hermit's 'giver' (a ghost, a pilgrim, the witch, the hermit), a tower's 'door'
//   Every spot stands on free ground (no wall within 0.5 m), on dry land, at the ground's height.
// ----
// Where they stand: each settlement by its want (generator, shared/worldgen/places.js settleHamlets: level dry ground
// within `snap` m of its plan point, the best for its want, `apart` m from every place and hamlet), reached by a side
// road of the generator's if no road comes within PLACE.reach of it (worldgen/roads.js); on the island its lot is
// laid by its road as a village's (island-places.js), dressed by its face (shared/settle-dress.js). The quest places:
// by their want near their plan point on the finished island, as kits of their own (shared/settle-places.js).
import { KITS } from './kits.js';
import { ISLE } from './island.js';
import { p } from './worldgen.js';

// what a face is called on the map (its card's line) and in a quest's words
export const FACES = {
  inn: { word: 'Постоялый двор' }, woodcut: { word: 'Деревня лесорубов' }, abbey: { word: 'Обитель' }, mine: { word: 'Посёлок рудокопов' },
  outpost: { word: 'Застава' }, herb: { word: 'Хутор' }, ferry: { word: 'Переправа' }, shepherds: { word: 'Деревня пастухов' },
  smithy: { word: 'Кузнечная слобода' }, taken: { word: 'Захвачена орками' },
};
/**
 * The settlements of the zone (the generator's plan of them): key, Russian name, face, land, its plan point (p(u, v): the
 * plan's units), want: what ground it looks for near it — 'edge': open ground by the forest's edge; 'hill': the
 * highest level ground; 'rocks': level ground under steep slopes; 'border': its land's ground by the next land;
 * 'shore': ground by the sea; 'open': open meadow, no forest near; 'road': by the Tract; cross: the island lays its
 * lot by the meeting of roads nearest it (a crossroads).
 */
export const SETTLEMENTS = [
  { key: 'inn', name: 'Трактир «Три дороги»', face: 'inn', land: 'meadows', at: p(545, 765), want: 'road', cross: true },
  { key: 'woodcut', name: 'Тесовая заимка', face: 'woodcut', land: 'hope', at: p(690, 790), want: 'edge' },
  { key: 'outpost', name: 'Застава следопытов', face: 'outpost', land: 'hope', at: p(640, 765), want: 'border' },
  { key: 'herb', name: 'Хутор травницы', face: 'herb', land: 'hope', at: p(702, 858), want: 'open' },
  { key: 'abbey', name: 'Обитель на холме', face: 'abbey', land: 'meadows', at: p(425, 900), want: 'hill' },
  { key: 'mine', name: 'Медные копи', face: 'mine', land: 'desert', at: p(462, 700), want: 'rocks' },
  { key: 'taken', name: 'Горелая слобода', face: 'taken', land: 'meadows', at: p(388, 792), want: 'open', taken: true },
  { key: 'ferry', name: 'Паромная пристань', face: 'ferry', land: 'desert', at: p(238, 566), want: 'shore' },
  { key: 'shepherds', name: 'Овечий лог', face: 'shepherds', land: 'meadows', at: p(470, 858), want: 'open' },
  { key: 'smithy', name: 'Кузнечная слобода', face: 'smithy', land: 'woods', at: p(650, 655), want: 'road' },
];
// The generator's numbers for them. snap: m from the plan point the ground is looked for; apart: m from every place of
// the plan and from another hamlet; ring: m at which a want looks round a cell; slope: the steepest ground it stands
// on; pack: m a pack's home of the plan keeps from a hamlet (a pack's luck is drawn whether it stands or not: one
// kept off shifts no other); cross: m from its plan point a
// crossroads is looked for on the island (none: by the Tract where it is); lots: m between its lot's edge and another place's
export const HAMLET = { snap: 380, apart: 360, ring: [100, 220, 340], slope: 0.15, pack: 170, cross: 600, lots: 80 };

// The settlements' lots (island-places.js): by face, as ISLE.sites.kinds (r: m, houses: at most, car: what waits by
// the road) and KITS.sites (how the houses stand: their ring, rows, arc, the hall and the kinds of the rest).
const LOTS = {
  inn: [{ r: 40, houses: 5, car: 'truck' }, { ring: 12, rows: 1, row: 12, arc: 4.6, hall: 'farmhouse', yard: 3, kinds: [['barn', 3], ['cottage', 2]] }],
  woodcut: [{ r: 36, houses: 5, car: 'truck' }, { ring: 11, rows: 1, row: 12, arc: 4.4, hall: 'farmhouse', yard: 3, kinds: [['cottage', 3], ['barn', 2]] }],
  abbey: [{ r: 38, houses: 4, car: 'sedan' }, { ring: 12, rows: 1, row: 12, arc: 4.2, hall: 'tower', yard: 3, kinds: [['farmhouse', 2], ['cottage', 2]] }],
  mine: [{ r: 34, houses: 4, car: 'truck' }, { ring: 10.5, rows: 1, row: 12, arc: 4.4, hall: 'barn', yard: 3, kinds: [['cottage', 4], ['barn', 1]] }],
  outpost: [{ r: 32, houses: 3, car: 'truck' }, { ring: 9.5, rows: 1, row: 10, arc: 3.8, hall: 'tower', yard: 3, kinds: [['cottage', 2], ['barn', 1]] }],
  herb: [{ r: 30, houses: 2, car: 'taxi' }, { ring: 10, rows: 1, row: 10, arc: 3.2, hall: 'cottage', yard: 3, kinds: [['barn', 1]] }],
  ferry: [{ r: 34, houses: 4, car: 'taxi' }, { ring: 10.5, rows: 1, row: 12, arc: 4.4, hall: 'farmhouse', yard: 3, kinds: [['cottage', 3], ['barn', 1]] }],
  shepherds: [{ r: 34, houses: 4, car: 'truck' }, { ring: 10.5, rows: 1, row: 12, arc: 4.2, hall: 'farmhouse', yard: 3, kinds: [['cottage', 2], ['barn', 2]] }],
  smithy: [{ r: 36, houses: 5, car: 'sedan' }, { ring: 11, rows: 1, row: 12, arc: 4.4, hall: 'corner', yard: 3, kinds: [['cottage', 2], ['townhouse', 1], ['barn', 1]] }],
};
for (const [face, [lot, plan]] of Object.entries(LOTS)) {
  const kinds = /** @type {Record<string, any>} */ (ISLE.sites.kinds), sites = /** @type {Record<string, any>} */ (KITS.sites);
  if (!(face in kinds)) kinds[face] = lot;
  if (!(face in sites)) sites[face] = plan;
}

// The taken village (shared/settle-places.js): its burnt houses round its square (`houses` of them, `ring` m from its
// middle), its orcs' tents, banners and fire; its pack: `size` orcs living at its middle; r: m it takes; road: m from
// the end of its road its middle lies (its square is no road)
export const TAKEN = { houses: 6, ring: [13, 19], tents: 3, size: 4, r: 30, road: 40 };

// what a quest place is called on the map, by its kind
export const QUEST_KINDS = {
  cave: { word: 'Пещера' }, well: { word: 'Заброшенный колодец' }, grave: { word: 'Могила героя' }, lair: { word: 'Логово разбойников' },
  tower: { word: 'Башня мага' }, convoy: { word: 'Разбитый обоз' }, shrine: { word: 'Святилище' }, adit: { word: 'Заброшенная штольня' },
  witch: { word: 'Изба ведьмы' }, cove: { word: 'Бухта контрабандистов' }, battle: { word: 'Старое поле битвы' }, barrow: { word: 'Курган' },
  chapel: { word: 'Разрушенная часовня' }, watch: { word: 'Сгоревшая вышка' }, hermit: { word: 'Келья отшельника' },
  taken: { word: 'Захвачена орками' }, // (the taken village: a settlement, and a place a quest names)
};
/**
 * The quest places of the zone: key, Russian name, kind, land, its plan point, want (as a settlement's, and
 * 'steep': at the foot of a slope, its mouth to the open; 'wood': inside the forest; 'beach': on the sand by the
 * sea; 'way': by a road, a few metres off its shoulder).
 */
export const QUEST_PLACES = [
  { key: 'wolf-cave', name: 'Волчья пещера', kind: 'cave', land: 'hope', at: p(735, 775), want: 'steep' },
  { key: 'old-well', name: 'Старый колодец', kind: 'well', land: 'hope', at: p(625, 830), want: 'open' },
  { key: 'barrow', name: 'Курган вождя', kind: 'barrow', land: 'hope', at: p(600, 790), want: 'hill' },
  { key: 'burnt-convoy', name: 'Сгоревший обоз', kind: 'convoy', land: 'hope', at: p(615, 865), want: 'way' },
  { key: 'spring-shrine', name: 'Святилище у родника', kind: 'shrine', land: 'hope', at: p(665, 810), want: 'wood' },
  { key: 'burnt-watch', name: 'Сгоревшая вышка', kind: 'watch', land: 'hope', at: p(690, 770), want: 'hill' },
  { key: 'bandit-lair', name: 'Логово атамана Сыча', kind: 'lair', land: 'hope', at: p(720, 845), want: 'wood' },
  { key: 'hero-grave', name: 'Могила витязя Ратибора', kind: 'grave', land: 'meadows', at: p(540, 860), want: 'hill' },
  { key: 'damp-cave', name: 'Сырая пещера', kind: 'cave', land: 'meadows', at: p(482, 742), want: 'steep' },
  { key: 'convoy', name: 'Разбитый обоз', kind: 'convoy', land: 'meadows', at: p(540, 820), want: 'way' },
  { key: 'witch-hut', name: 'Изба ведьмы Ягини', kind: 'witch', land: 'meadows', at: p(410, 860), want: 'wood' },
  { key: 'battlefield', name: 'Старое поле битвы', kind: 'battle', land: 'meadows', at: p(450, 810), want: 'open' },
  { key: 'mage-tower', name: 'Башня мага Велемира', kind: 'tower', land: 'meadows', at: p(355, 812), want: 'hill' },
  { key: 'old-adit', name: 'Заброшенная штольня', kind: 'adit', land: 'desert', at: p(440, 690), want: 'steep' },
  { key: 'smugglers-cove', name: 'Бухта контрабандистов', kind: 'cove', land: 'meadows', at: p(470, 930), want: 'beach' },
  { key: 'thunder-shrine', name: 'Капище Громовержца', kind: 'shrine', land: 'desert', at: p(360, 760), want: 'hill' },
  { key: 'ruined-chapel', name: 'Разрушенная часовня', kind: 'chapel', land: 'woods', at: p(590, 690), want: 'open' },
  { key: 'hermit-cell', name: 'Келья отшельника', kind: 'hermit', land: 'woods', at: p(660, 700), want: 'wood' },
];
// The island's numbers for them (shared/settle-places.js). look: m round its plan point it is looked for; grid: m
// between the points tried; apart: m from another quest place, place: m past a place's lot's edge, road: m from a
// carriageway (a 'way' place: [least, most]); steep: the slope a 'steep' want stands under; wood: the forest's depth
// (forest.js) a 'wood' want stands in; beach: m over the sea at most; tries: kits tried, the best points first;
// lane: m: a place this near a road gets a trodden lane to it
export const QUEST = { look: 520, grid: 30, apart: 300, place: 120, road: 22, way: [12, 26], steep: 0.3, wood: 0.25, beach: [0.3, 1.8], tries: 14, lane: 420 };

// The things of the settlements and the quest places that no kit had (their shapes: client/zone-shapes-settle.js; as
// KITS.things says: w: [half width, half depth] m of its wall; top: m its wall's height; small: no wall to a creature;
// sq: its wall that square any way it is turned; code: its shape is made by code; slope: the steepest land it stands on)
export const SETTLE_THINGS = {
  'house-burnt': { w: [2.9, 2.1], top: 2.6, code: true, slope: 0.16 }, // a house's burnt shell: walls with no roof, charred beams
  chapel: { w: [2.5, 3.6], code: true, slope: 0.16 }, // a stone chapel with a belfry, its door along +z
  bell: { w: [0.9, 0.3], small: true, code: true }, // a bell under a little roof on two posts
  'low-wall': { w: [2.0, 0.32], top: 2.0, code: true, slope: 0.35 }, // 4 m of a low stone wall (an abbey's, a ruin's)
  palisade: { w: [2.0, 0.28], top: 3.0, code: true, slope: 0.4 }, // 4 m of a palisade of pointed logs
  'mine-mouth': { w: [2.4, 1.2], top: 4.2, code: true, slope: 0.6 }, // a timbered mouth in a face of rock; its dark adit along -z
  rails: { code: true }, // 4 m of a narrow track
  'ore-cart': { w: [0.5, 0.8], small: true, code: true },
  spoil: { w: [1.9, 1.9], top: 1.4, sq: true, code: true, slope: 0.4 }, // a heap of spoil from a mine
  pond: { w: [3.6, 2.6], top: 0.2, small: true, code: true, slope: 0.08 }, // a pond with stones round it (no water of the map: a picture)
  sawpit: { w: [1.7, 0.7], small: true, code: true }, // a saw-pit: a log over a pit on trestles
  'log-pile': { w: [2.0, 1.0], top: 1.25, code: true }, // logs stacked to be sawn
  'cave-mouth': { w: [4.2, 2.4], top: 5, code: true, slope: 0.8 }, // a rock with a cave's mouth, its dark along -z
  tomb: { w: [0.9, 1.5], top: 1.1, code: true }, // a hero's tomb: a slab on a plinth, his sword on it, a stone at its head
  barrow: { w: [4.0, 4.0], top: 2.6, sq: true, code: true, slope: 0.3 }, // a grassy mound, a stone door in its side
  'herb-rack': { w: [1.0, 0.12], small: true, code: true }, // herbs hung to dry on a frame
};
for (const [kind, K] of Object.entries(SETTLE_THINGS)) if (!(kind in KITS.things)) /** @type {Record<string, any>} */ (KITS.things)[kind] = K;
