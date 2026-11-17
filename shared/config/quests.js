// Her tasks, one after another (shared/quests.js). The words of each are the page's (client/quest-view.js), never here.
// go: reach the place of W.sites of this key; who: a person of that place (NPCS) she must walk up to, on foot, within
// r m of him (no `who`: within r m of the place's middle; a site's r is its lot's: the town's edge); kill: fell n
// creatures of these kinds, by her own hand or her pet's. These are stand-ins until the lore is written (LORE.md: the
// first 20 levels): talk to the elder of Hope, then 15 wolves, then 50 orcs.
export const QUESTS = [
  { id: 'hope', go: 'hope', who: 'elder', r: 3 },
  { id: 'wolves', kill: ['wolf'], n: 15 },
  { id: 'orcs', kill: ['orc'], n: 50 },
];
// A new heroine first stands this far (m) out of Город Надежды, ahead along the way the start looks, and faces the
// town: the first task is to run there. Tried nearer by `step` m if the place is water or a wall; room: a body's, m.
export const ARRIVE = { far: 400, step: 50, room: 2 };
// The people of the places (shared/quests.js npcAt): the Sim knows only where each stands, the page draws him
// (client/npc-view.js). at: the key of his place in W.sites; he stands by its middle, on the nearest spot with `room` m
// of free ground round him (so that the two of them and the camera of a talk fit), `far` m from the middle at most,
// facing the place's road; r: m, his body's radius (she does not walk through him).
export const NPCS = {
  elder: { at: 'hope', room: 2, far: 16, r: 0.45 },
};
