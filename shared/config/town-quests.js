// The far towns' people and tasks (ANALYSIS.md shortcoming 2: past level 20 there was nothing but packs). One formula
// a town of W.sites past the first zone, by its land's data: its commandant (who also leads her main thread on, to
// the next town) and a tracker, beside the town's smith (config/quests.js SMITHS); five side tasks a town: to fell the
// land's creatures round it, to find a place of the land (a dungeon's door, a shrine, a herd's ground), to bring back
// what lies at a pack's home, a bounty that comes back, and an order for the smith. Their words: client/town-words.js.
// Appended to QUESTS, NPCS and SIDES by config/quests.js, after all the others (a task's place on the wire, and a
// main task's in her record, is its place in its list: these come last).
// Units: metres, levels, shares of a level's experience (xp).

/**
 * The towns, in the order her main thread leads her through them. site: a key of W.sites; lv: [least, most] her level
 * for its side tasks (its land's band: config/worldgen.js LANDS); from: the level her main thread leads her there at
 * (its land's creatures exist for her from then: config/progress.js BANDS); kinds: the land's creatures to fell (near
 * the town, within `r` m); find: a place to reach (quest-places.js placeOf), `fr` m round it; bring: a place a thing
 * lies at; smith: false, the town has no smith (config/quests.js SMITHS) and so no order for him.
 */
export const TOWNS = [
  { site: 'sands', lv: [15, 30], from: 15, kinds: ['salamander', 'predator'], r: 1400, find: 'door:wars', fr: 30, bring: 'pack:predator@sands' },
  { site: 'cove', lv: [15, 30], from: 20, kinds: ['unicorn', 'nightmare'], r: 1400, find: 'kit:shrine@cove', fr: 25, bring: 'pack:nightmare@cove' },
  { site: 'steppe', lv: [30, 40], from: 30, kinds: ['centaur', 'wolf'], r: 1400, find: 'pack:centaur@steppe', fr: 40, bring: 'pack:wolf@steppe' },
  { site: 'refuge', lv: [30, 45], from: 34, kinds: ['naga'], r: 1600, find: 'door:minsk', fr: 30, bring: 'pack:naga@refuge' },
  { site: 'winter', lv: [40, 55], from: 40, kinds: ['yeti', 'wolf'], r: 1500, find: 'door:msk', fr: 30, bring: 'pack:yeti@winter' },
  { site: 'bastion', lv: [45, 60], from: 45, kinds: ['angel', 'djinn'], r: 2600, find: 'door:kiev', fr: 30, bring: 'pack:angel@bastion' },
  { site: 'west', lv: [60, 100], from: 60, kinds: ['dragon', 'deathTyrant'], r: 2600, find: 'door:throne', fr: 30, bring: 'pack:dragon@west', smith: false },
];
// how many of the land's creatures each task asks for, and its reward (a share of her level's experience; thing: a
// thing of this tier, alone only); main: her main thread's chapter in the land
export const TOWN_TASK = { hunt: { n: 12, xp: 0.8, thing: 3 }, find: { xp: 0.6 }, bring: { xp: 0.7, thing: 3 }, bounty: { n: 6, xp: 0.3 }, order: { xp: 0.3 }, main: { n: 30 } };
// where the two stand in the town: off m along its road and out from it (the smith stands at [13, 14]): clear of where
// she rises there, of its waystone and of the houses' doors (town-quests-test.js measures it)
export const TOWN_SPOT = { chief: [-13, 14], tracker: [13, -14] };

/** @type {Record<string, any>} */
export const TOWN_NPCS = {};
/** @type {any[]} */
export const TOWN_SIDES = [];
/** Her main thread past the orcs: to each town's commandant, then the land's chapter. @type {any[]} */
export const TOWN_QUESTS = [];
for (const T of TOWNS) {
  const chief = `chief-${T.site}`, tracker = `tracker-${T.site}`, T_ = TOWN_TASK;
  TOWN_NPCS[chief] = { at: T.site, off: TOWN_SPOT.chief, room: 2, far: 16, r: 0.45 };
  TOWN_NPCS[tracker] = { at: T.site, off: TOWN_SPOT.tracker, room: 2, far: 16, r: 0.45 };
  TOWN_SIDES.push(
    { id: `t-${T.site}-hunt`, by: chief, lv: T.lv, kill: T.kinds, n: T_.hunt.n, near: T.site, r: T.r, xp: T_.hunt.xp, thing: T_.hunt.thing },
    { id: `t-${T.site}-find`, by: tracker, lv: T.lv, find: T.find, r: T.fr, xp: T_.find.xp },
    { id: `t-${T.site}-bring`, by: tracker, after: [`t-${T.site}-find`], lv: T.lv, bring: T.bring, xp: T_.bring.xp, thing: T_.bring.thing },
    { id: `t-${T.site}-bounty`, by: tracker, lv: T.lv, kill: T.kinds, n: T_.bounty.n, near: T.site, r: T.r, xp: T_.bounty.xp, again: true },
  );
  if (T.smith !== false) TOWN_SIDES.push({ id: `t-${T.site}-order`, by: chief, to: `smith-${T.site}`, after: [`t-${T.site}-hunt`], lv: T.lv, xp: T_.order.xp });
  TOWN_QUESTS.push(
    { id: `go-${T.site}`, go: T.site, who: chief, r: 3, lv: T.from },
    { id: `land-${T.site}`, kill: T.kinds, n: T_.main.n, near: T.site, r: T.r, lv: T.from },
  );
}
