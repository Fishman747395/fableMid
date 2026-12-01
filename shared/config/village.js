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
    n: 0, // (none now: Город Надежды is a town of its own people, few of them, who give her tasks: hope-folk.js)
    classes: ['archer', 'blade', 'healer', 'warlock'],
    walk: [2.3, 2.9],
    stops: 5,
    stay: { board: [8, 16], fire: [25, 50], dummy: [12, 24], well: [5, 9], stall: [8, 14], elder: [10, 18], door: [15, 35], forge: [10, 20], tavern: [20, 40] },
    r: 0.6,
    cell: 0.5,
    pad: 6,
  },
  // where they stand at each kind of spot: m from the thing, looking at it (an elder's listeners stand `elder[0]` m
  // from him, `elder[1]` rad to either side of where he looks: not in her way to him)
  at: { board: 1.9, fire: 2.5, dummy: 1.4, well: 1.5, stall: 1.4, elder: [3, 1.2], door: 0.7, forge: 1.1, tavern: 1.9 },
  // The tavern's sign (hope-village.js settleHope; drawn by client/hope-village.js): over the door of the house whose
  // door has the tavern's table within `by` m of its step; `side` m to the side of the door, its arm `arm` m out of the
  // wall `h` m up; its board `w` by `hb` m
  tavern: { by: 4, side: 1.2, arm: 0.9, h: 2.5, w: 0.8, hb: 0.55 },
  // The start's own dress (shared/hope-dress.js), m in the place's frame (t along the road, n from the road in):
  //   street  the market along the way in: a stall every `every` m from `from` m past the square's edge to `road` m
  //           short of the road, `off` m either side of the way's middle, `room` m from what stands there; its cart
  //           `cart` m off the way; its flower beds `bed[0]` m off the way, one every `bed[1]` m, `bed[2]` m round
  //   lamps   along the way, `off` m from its middle, every `every` m from `from` m past the square; `ring` round its edge
  //   smithy  its roof's middle `t` m off the way (tried in turn), `n` m along it (tried in turn)
  //   tavern  its table `out` m before the door, `side` m to the door's right
  //   path    to the nearest forest within `far` m, `past` m past the lot at most, `w` m wide, bending `bend` m; it
  //           passes `room` m from a house's wall at least; it leaves the square no nearer the road than `front` (the cosine); `turn` m of wood's distance is worth a tenth of a turn less between its two ends
  //   pen     `w` by `d` m, `gap` m from the barn's walls
  //   fields  `n` at most, `step` rad apart round the lot, `r` m from the middle, `w` m a side; none where the way in is
  //           (the direction's n under `front`); no fence `apart` m from another
  //   mill    `r` m from the middle (tried), on the highest; `out` m past the lot it may stand; not before `front`
  dress: {
    street: { from: 2.2, every: 6, road: 4, off: 4.6, room: 2.4, cart: 8.5, bed: [3.1, 1.8, 0.9] },
    lamps: { off: 3.0, every: 7, from: 1.2, ring: 4 },
    smithy: { t: [11, 13.5, 16], n: [-13, -17, -21] },
    tavern: { out: 2.6, side: 1.6 },
    path: { far: 260, past: 40, w: 2.2, bend: 4, room: 1.6, front: -0.45, turn: 12 },
    pen: { w: 10, d: 8, gap: 2.5 },
    fields: { n: 6, step: 0.55, r: [33, 42], w: [8, 13], front: -0.3, apart: 3.5 },
    mill: { r: [44, 50, 56], out: 12, front: -0.2 },
  },
};
