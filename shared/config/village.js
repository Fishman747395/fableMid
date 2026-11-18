// The numbers of the village of Hope alive (shared/hope-village.js; drawn by client/hope-village.js): the other
// would-be heroes about it (LORE.md: she is one of many newcomers, all of them out to free МИД), its notice board on
// the square and its signpost where its way meets the road. Units: metres, seconds, m/s, radians.
export const HOPE = {
  place: 'hope', // the village: its key in W.sites (the start: where every newcomer comes first)
  // The notice board on its square: it stands between `r` m from the middle (the elder's), looking at it (as near as
  // a quarter turn lets it: its wall is a box along the map's axes), `way` m
  // from the way to the road at least and `room` m from every wall and every thing of the square's dress; its board
  // `w` m wide and `h` m high, its lower edge `foot` m over the ground; its wall a box `deep` m deep (a wall to her
  // and to a car, none to a creature)
  board: { r: [6.5, 11], way: 3.2, room: 1.4, w: 1.8, h: 1.1, foot: 0.85, deep: 0.3 },
  // The signpost where the village's way meets the road: `out` m from the road's edge on the village's side, `side` m
  // along the road from the way (the kit's own signpost stands on the way's other side); its post `h` m high; its
  // arms point along each road that meets there to the next place on it (a place within `by` m of the road, `far` m
  // along at most), and one to the village's middle; post: m, its wall's half side
  post: { out: 2.4, side: -4.5, h: 2.7, by: 140, far: 16000, post: 0.12 },
  // The other would-be heroes: `n` of them, in the models of `classes` in turn (client/views.js HERO_MODELS), each
  // walking `walk` m/s (least, most: her own walk is 5.5) round `stops` spots of the village again and again, staying
  // at each by its kind `stay` s (least, most); a door's: in the house. Their ways keep `r` m from every wall (found
  // on squares of `cell` m: once for a map), over the village's lot and `pad` m round it.
  folk: {
    n: 7,
    classes: ['archer', 'blade', 'healer', 'warlock'],
    walk: [2.3, 2.9],
    stops: 5,
    stay: { board: [8, 16], fire: [25, 50], dummy: [12, 24], well: [5, 9], stall: [8, 14], elder: [10, 18], door: [15, 35] },
    r: 0.6,
    cell: 0.5,
    pad: 6,
  },
  // where they stand at each kind of spot: m from the thing, looking at it (an elder's listeners stand `elder[0]` m
  // from him, `elder[1]` rad to either side of where he looks: not in her way to him)
  at: { board: 1.9, fire: 2.5, dummy: 1.4, well: 1.5, stall: 1.4, elder: [3, 1.2], door: 0.7 },
};
