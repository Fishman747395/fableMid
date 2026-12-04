// The drill line on the island (shared/island-drill.js): every kind of creature as a dummy, in a row on the shore by
// Тихая Гавань's quay, where the game begins and she rises. A dummy stands, strikes nobody, falls under her blows
// and stands again; it gives nothing (no experience, things, cards, tasks): a thing a bot could beat for ever must be
// worth nothing (VISION.md, pillar 6). Seen by every level: it is a dummy, not a creature of a tier she has not opened.
// Units: metres, seconds.
export const DRILL = {
  quay: 12, // m inland of the landward end of Тихая Гавань's pier: where the game begins and she rises, looking inland at the line (no pier there: where the map's start is)
  car: 5, // m to her right of the spawn: her car waits there
  fisher: [3, -4], // m [ahead, to her right] of the spawn: the Old Fisherman (LORE.md) stands on the quay, the first she meets (W.questPlaces 'quay')
  ahead: 22, // m from the spawn to the line, along her look
  from: 48, way: 4, // m to her right of straight ahead the line begins (it runs to her left: the whole of it within a player's sight of her, NET.sight); m either side of straight ahead left clear of a dummy's round (her way inland)
  gap: 4, // m between two dummies' rounds
  back: 3, // s from a dummy's fall to its standing again, whole
  wake: 400, // m: a dummy lives (is drawn, takes blows) while somebody is this near (the big dragon is seen from afar)
  // the line, from her left to her right: every kind at its tier's first level (config/progress.js BANDS), the
  // strongest last; then the three dragons. lv: its level (the game's own growth: progress.js monGrow); k: times its
  // kind's size; hp: times its health at that level (the dragon of level 1 is a young one: about an orc's health)
  dragons: [
    { lv: 1, k: 0.5, hp: 0.04 },
    { lv: 40, k: 1, hp: 1 },
    { lv: 100, k: 8, hp: 1 }, // (as big as an aeroplane: 29 m tall)
  ],
};
