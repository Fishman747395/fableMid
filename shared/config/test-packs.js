// The test field by Город Надежды (shared/island-test-packs.js): a live pack of every kind of creature and sort, in a
// grid past the drill line, weak and seen by every level: the developer's, to see every kind move, strike and do its
// trick from the first minute (the owner's wish of 29 Nov: «сделай все пачки крипов рядом с надеждой как тест»).
// OFF before players come (TODO.md «Last»): a creature of a tier her level has not opened must not exist for her
// (CLAUDE.md), and this field breaks that on purpose (its creatures count as `tier`'s).
// Units: metres, seconds.
export const TEST_PACKS = {
  on: true,
  ahead: 40, // m past the drill line (DRILL.ahead), along her look from where the game begins: the field's near edge
  cols: 5, // packs in a row, across her look
  gap: 32, // m between two packs' middles: more than a pack's notice (SPECIES aggro, 13..16 m) twice, so one is fought at a time
  size: 2, // creatures a pack
  lv: 1, // their level
  tier: 'D', // the tier they count as: the first, open to every level (and weak by it: progress.js monGrow)
  respawn: 8, // s a pack waits after it fell, then stands again whole
  room: 4, // m round a pack's middle that must be free, dry ground off the road
};
