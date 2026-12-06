// Her tasks, one after another (shared/quests.js). The words of each are the page's (client/quest-view.js), never here.
// go: reach the place of W.sites of this key; who: a person of that place (NPCS) she must walk up to, on foot, within
// r m of him (no `who`: within r m of the place's middle; a site's r is its lot's: the town's edge); kill: fell n
// creatures of these kinds, by her own hand or her pet's (near: only within r m of that place); lv: it waits until
// her level is this (a land's creatures exist for her from their tier's level on: progress.js sees). These are stand-ins until the lore is written (LORE.md: the
// first 20 levels): talk to the elder of Hope, then 15 wolves, then 50 orcs.
import { STOP_NPCS, STOP_SIDES } from './stop-quests.js';
import { HOPE_NPCS, HOPE_SIDES } from './hope-quests.js';
import { TOWN_NPCS, TOWN_SIDES, TOWN_QUESTS } from './town-quests.js';

export const QUESTS = [
  { id: 'hope', go: 'hope', who: 'elder', r: 3 },
  { id: 'wolves', kill: ['wolf'], n: 15 },
  { id: 'orcs', kill: ['orc'], n: 50 },
  // past the orcs: to each far town's commandant, and the chapter of his land (config/town-quests.js: lv, the level
  // each waits for; near and r, where its creatures are felled)
  ...TOWN_QUESTS,
];
// On a map that does not say where the game begins (the island does: Тихая Гавань's quay, island-drill.js) a new
// heroine first stands this far (m) out of Город Надежды, on the side of the map's start, and faces the town: the
// first task is to come there. Tried nearer by `step` m if the place is water or a wall; room: a body's, m.
export const ARRIVE = { far: 400, step: 50, room: 2 };
// The people of the places (shared/quest-places.js npcAt): the Sim knows only where each stands, the page draws him
// (client/npc-view.js). at: his place (a place's name as quest-places.js placeOf reads it: a key of W.sites, of
// W.questPlaces, or 'kit:<kind>@<site>', 'door:<dungeon>', 'pack:<kind>@<site>'); he stands by its middle (`off`
// m from it: along its road, out from its road; a place with no road: east, south), on the nearest spot with `room` m of
// free ground round him (so that the two of them and the camera of a talk fit), `far` m from there at most, facing the
// place's road (a place with no road: out of its middle); r: m, his body's radius (she does not walk through him);
// walk: he walks a round of the town of Hope instead (shared/hope-folk.js: where he is, is its word at a step).
// The elder gives her main tasks (QUESTS); the others give side tasks (SIDES): a person of a place the map does not
// have stands nowhere and gives nothing.
/** @type {Record<string, {at:string, room:number, far:number, r:number, off?:number[], walk?:any}>} */
export const NPCS = {
  elder: { at: 'hope-square', room: 2, far: 16, r: 0.45 }, // (on the square of the town of Hope, before its hall: hope-town.js)
  hunter: { at: 'kit:hunter@hope', room: 1.6, far: 14, r: 0.45 },
  woodcutter: { at: 'kit:woodcutter@hope', room: 1.6, far: 14, r: 0.45 },
  fisher: { at: 'fishers', room: 2, far: 16, r: 0.45 },
  innkeeper: { at: 'ford', room: 2, far: 16, r: 0.45 },
  keeper: { at: 'kit:lighthouse@oaks', room: 1.6, far: 18, r: 0.45 },
  scout: { at: 'gates', room: 2, far: 16, r: 0.45 },
  // the town of Hope's own: the smith at the door of his workshop on a back street (hope-town.js); the goatwife, the
  // child and the farmer walk its streets with the others who give tasks there (config/hope-quests.js HOPE_NPCS)
  smith: { at: 'hope-smithy', room: 1.4, far: 8, r: 0.45 },
  // the Old Fisherman (LORE.md: the creator's own cameo) on Тихая Гавань's quay, the first she meets: he gives no task, he talks
  oldfisher: { at: 'quay', room: 2, far: 16, r: 0.45 },
};

// A smith in every town (enchant.js: the anvil of the nearest takes her cubes): beside Hope's own, one by the square of
// each of these places of W.sites (the towns and the hubs), `smith-<its key>`; they give no task. off: m along the
// place's road and out from it: clear of where she rises there, of its waystone (waystones.js), of the lot's props and
// of its houses' doors in every one of these towns (4.5 m at the least, measured)
export const SMITHS = ['harbour', 'sands', 'cove', 'steppe', 'winter', 'refuge', 'bastion'];
for (const k of SMITHS) NPCS[`smith-${k}`] = { at: k, off: [13, 14], room: 1.4, far: 16, r: 0.45 };
/** The keys of all who keep an anvil (NPCS). */
export const SMITH_KEYS = ['smith', ...SMITHS.map(k => `smith-${k}`)];

// Side tasks (shared/side-quests.js): offered by a person (NPCS) when she walks up to him and presses F, several at
// once beside her main task. The words of each (its title, its line, its talks) are the page's (client/side-words.js).
//   by       who offers it; to: who it is handed in to (none: the one who offered it)
//   lv       [least, most]: offered only while her level is within (once taken, it is hers at any level)
//   after    the side tasks that must be handed in before it is offered
//   kill     fell n creatures of these kinds (by her hand or her pet's; online every player who struck one counts it);
//            near: only within r m of this place (none: anywhere)
//   bring    a thing lies at this place (on the free ground nearest its middle, or the place's first spot): she picks it
//            up with F and brings it back
//   find     reach this place (within r m of its middle)
//   deliver  (`to` and no other goal) the one who offers it gives her a thing to take to `to`
//   xp       her reward: this share of the experience her level needs (her level held within lv); card: a card of this
//            kind (a try at taming it); thing: a thing of this tier (1..5), of her level (cards and things only where
//            they are kept: not online yet)
//   again    it comes back once handed in (never kept as done: a bounty of the town of Hope, config/hope-quests.js)
// Places are named as NPCS' `at`. A task whose places the map does not have is not offered: a line naming a place of
// the settlements still to come (W.questPlaces, new W.sites) waits there quietly until the map has it.
export const SIDES = [
  // Город Надежды and round it (levels 1–9)
  { id: 'goat', by: 'goatwife', lv: [1, 6], bring: 'kit:shepherd@hope', xp: 0.5 },
  { id: 'wisps', by: 'hunter', lv: [1, 6], kill: ['wispBlue', 'wispRed'], n: 6, near: 'hope', r: 800, xp: 0.6, card: 'wispBlue' },
  { id: 'hides', by: 'hunter', to: 'fisher', after: ['wisps'], lv: [2, 9], xp: 0.6 },
  { id: 'saw', by: 'woodcutter', lv: [3, 9], bring: 'kit:hidden-shrine@hope', xp: 0.7, thing: 2 },
  // Рыбачий (levels 4–12)
  { id: 'den', by: 'fisher', lv: [4, 11], kill: ['wolf'], n: 8, near: 'pack:wolf@fishers', r: 350, xp: 0.7, card: 'wolf' },
  { id: 'wreck', by: 'fisher', lv: [5, 12], bring: 'kit:wreck@fishers', xp: 0.8, thing: 2 },
  { id: 'fish', by: 'fisher', to: 'innkeeper', after: ['den'], lv: [5, 12], xp: 0.6 },
  // Тихий Брод (levels 5–13)
  { id: 'door', by: 'innkeeper', lv: [5, 13], find: 'door:bobr', r: 30, xp: 0.8 },
  { id: 'banner', by: 'innkeeper', lv: [6, 13], bring: 'kit:castle@ford', xp: 0.9, thing: 3 },
  // the lighthouse by Дубрава (levels 9–19)
  { id: 'bones', by: 'keeper', lv: [9, 15], kill: ['skeleton'], n: 8, near: 'pack:skeleton@ford', r: 400, xp: 0.8, card: 'skeleton' },
  { id: 'oil', by: 'keeper', lv: [13, 19], bring: 'kit:ghost@oaks', xp: 0.8 },
  // Южные Врата (levels 12–20)
  { id: 'watch', by: 'scout', lv: [12, 18], kill: ['orc'], n: 12, near: 'pack:orc@gates', r: 400, xp: 0.9, thing: 3 },
  { id: 'oak', by: 'scout', lv: [12, 19], find: 'kit:old-oak@gates', r: 30, xp: 0.6 },
  { id: 'report', by: 'scout', to: 'elder', after: ['watch'], lv: [13, 20], xp: 1 },
  // inside the village of Hope, for her first minutes (levels 1–5): a child's toy lost in the fields, the smith's
  // horseshoes for the farmer, then the wolves that come for the farmer's sheep
  { id: 'toy', by: 'child', lv: [1, 5], bring: 'hope-park', xp: 0.35 }, // (lost in the town's park: hope-town.js)
  { id: 'shoes', by: 'smith', to: 'farmer', lv: [1, 5], xp: 0.3 },
  { id: 'sheep', by: 'farmer', after: ['shoes'], lv: [1, 6], kill: ['wolf'], n: 3, near: 'hope', r: 400, xp: 0.45, card: 'wolf' },
];
// most: side tasks she may have at once; main: how far in her main tasks (QUESTS' place) she must be before anybody
// offers one (1: she has spoken with the elder: the world is told to her first); talk: m from her to a person F
// reaches; pick: m from her to a thing F picks up; luck: the side tasks' own stream of luck (the things they give)
export const SIDE = { most: 5, main: 1, talk: 2.8, pick: 2.2, luck: 0x51de0 };
// the first zone's stops: their hosts, their millers and their tasks (config/stop-quests.js), after all the others;
// then the people who walk the town of Hope and theirs (config/hope-quests.js); then the far towns' (config/town-quests.js:
// last, so no task before them moves)
Object.assign(NPCS, STOP_NPCS, HOPE_NPCS, TOWN_NPCS);
SIDES.push(...STOP_SIDES, ...HOPE_SIDES, ...TOWN_SIDES);
