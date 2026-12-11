// The field bosses (shared/field-bosses.js): in every land of the island one boss roams, the land's most common
// creature grown and gone dark; and one super boss on the whole island, in its strongest land. Vision's pillar 4
// (Rappelz's field bosses) and 6 (value from what a bot does not farm: the auto-battle goes round a leader).
// The game alone for now: online they will be the room's (PLAN.md). Units: metres, seconds, × (times).
export const FIELD_BOSS = {
  seed: 0xf1b055, // its own stream of luck (where one stands at first, where it is back): no other system's numbers move
  ids: 9_000_000, // a boss's number is this and over: the creatures' own numbers (monsters.js nextId) are not spent on them
  /**
   * The two sorts, by a creature's `field` (1: a land's boss, 2: the super boss).
   * grade: its grade (config/dungeon.js GRADES: 3 a warden's, 4 a dungeon's final boss's): its health (× 14, × 45 a
   *   creature's of its kind, form and level), its blow (× 2.6, × 3) and its experience (× 14, × 45) are that grade's, one rule
   *   for a dungeon's strong ones and the field's;
   * hp: × the health instead of the grade's, if the owner wants a boss lighter or heavier than a warden (none: the grade's);
   * size: × the size of a creature of its kind and form (the owner's: 1.5 and 2);
   * respawn: s after it fell until it walks again (10 min, 60 min);
   * least: its thing's colour at least (LOOT.tiers: 3 blue, 4 red; rolled as from the tier over its own, as a leader's);
   * card: it always leaves a card of its own kind (else a card as any creature of its tier does).
   */
  sorts: {
    1: { grade: 3, hp: 0, size: 1.5, respawn: 600, least: 3, card: false },
    2: { grade: 4, hp: 0, size: 2, respawn: 3600, least: 4, card: true },
  },
  // The super boss's land: the strongest that has creatures (the crater: levels 60–100, tier S). Its kind is the
  // land's most common one that is not the land's own boss already (two of a kind in one land would be one boss twice).
  superLand: 'heart',
  // Which packs count for «the most common kind» and whose homes its way goes by: the open field's (the generator's
  // have no layer; not a villa's rooms, a stop's hosts, a glen's).
  layers: ['', 'zone', 'first', 'field'],
  walk: 2, // m/s: how fast it walks its way, whatever its kind (a slow walk: it is met, not chased)
  leash: 60, // m from where it left its way: led further, it lets her go, walks back and is whole again (and never out of its land)
  told: 90, // s at least between two «a boss is near» of one boss
  // Its way: `stops` places spread over its land (each the furthest from those taken), joined by hops from one pack's
  // home to another, each hop [least, most] m and looked over every `sample` m (its land's own dry open ground, out
  // of every place by its leash); `most` points at most; no home nearer than `keep` m to where the game begins, nor
  // of the layer `skip` (the young ones round the first town); walked there and back.
  route: { stops: 6, hop: [50, 260], sample: 5, most: 48, keep: 350, skip: ['first'], tries: 8 },
};
