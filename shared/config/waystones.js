// The waystones (shared/waystones.js): a stone in every town of the island (W.sites of these kinds, and the camps
// named in `also`: the crater's has no town) that takes her to another town she has stood in, and the place her
// record keeps between visits. Metres, seconds. None of it changes a fight: only where she stands.
export const WAYSTONES = {
  kinds: ['start', 'hub', 'town'], // the sites that have a stone, by kind
  also: ['west'], // and these, by key: «Рубеж», the one place of the crater
  // where a town's stone stands: `side` m to the right of where she rises there and `ahead` m before her, on the
  // nearest free ground with `room` m round it off the roads, `far` m from there at most
  side: 5, ahead: 4, room: 1.4, far: 14, keep: 4.5, // keep: m from where a game begins, its car, the dummies, a portal, a kit's thing, a smith
  r: 1.1, // m: the stone's ring (the page draws it; nothing is a wall to her)
  reach: 2.6, // m past its ring at which F asks it, on foot
  // a town is found when she stands within its lot and `more` m, or `more` m of its stone (the town of Hope: within its own round); looked at
  // every `every` steps
  more: 18, every: 30,
};
