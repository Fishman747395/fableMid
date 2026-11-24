// The numbers of a real city's street life (Warsaw): its people (shared/peds.js), its trams (shared/trams.js). Units: metres, seconds, m/s.

// The people of the street, round her in a real city. They walk the city's pavements (the map's walks: W.pedLoops),
// turn into a shop's door or a house's entrance on their way and come out of it again; a car that is not a driver's
// runs them down as in GTA (config/vehicles.js RUNOVER: how), a driver's only pushes them aside; what frightens them
// makes them run.
//   most: how many at most round her (the map's own count of a city's walkers is the other limit: W.peds)
//   near: m round her where a new one comes; least: m from her it never comes nearer than (out of her way, often out of
//     sight); far: m from her past which one is gone
//   every: s between two looks at who is to go and who is to come; add: how many come at most at one look
//   r, h: m, a person's body (the cars' test of a hit); walk: m/s, as slow as this up to walk × (1 + pace); run: m/s
//   door: m from her way to a door she may turn into (the houses of a city's middle stand back from its pavements); chance: that she does, at a door she passes; inside: s she stays
//     in [least, most]; out: m out of its wall a door's spot is (out of the walls, which are a little wider than drawn);
//     comes: the share of new ones that come out of a door instead of walking up
//   scare: m round a fright she runs from (a fall of somebody by her, her blow); car: m/s a car must come at her at, from
//     no further than `ahead` m, to scare her; flee: s she runs; turn: rad she turns from a wall she runs into
//   down: s she lies after a car knocked her down (RUNOVER.down is the old game's, kept for her too); corpse: s one
//     run down dead lies before she is gone; slide: m/s² what she slides on loses after she lands; hp: her strength (a
//     blow of a car takes its speed ÷ RUNOVER.kill of it)
//   house: m a house is at least to have entrances; entry: m of a wall to one entrance, edge: m it keeps from a corner (a
//     wall shorter than a storey of the city's map + 2 × edge has none: as client/real-city-facade.js stands them, ENTRY)
//   cell: m of the squares the doors and the walks are looked up in
export const PEDS = {
  most: 40, near: 110, least: 35, far: 150, every: 0.5, add: 4,
  r: 0.3, h: 1.75, walk: 1.25, pace: 0.3, run: 4.6,
  door: 25, chance: 0.6, inside: [6, 30], out: 0.45, comes: 0.25,
  scare: 16, car: 9, ahead: 12, flee: 5, turn: 1.2,
  down: 2.5, corpse: 20, slide: 9, hp: 1,
  house: 4, entry: 18, edge: 0.3,
  cell: 32,
};

// The trams of a real city: on its tram tracks (the map's rails with their tram flag), by a timetable — where each is
// is worked out from the game's step alone (shared/trams.js), so every game that knows the step sees it in one place.
// A line is a run of the tracks from an end (or a fork) on, at every fork the straightest way; a tram goes it to its
// other end and back, stopping at every stop on the way (a shelter by the track), as often as the line is long.
//   speed: m/s at most; accel: m/s² it speeds up and slows down at; dwell: s at a stop; turn: s at a line's end
//   least, most: m a line is at least (shorter: no tram), at most (longer: it ends there); fork: rad a line turns at most
//     at a fork; spacing: m of a line to one tram each way
//   stop: m from the track a shelter is a stop; apart: m two stops are at least
//   units: cars a tram is of, each `unit` m long (assets/models/landmark/tram.glb), `gap` m apart; wide: m; tall: m
//   near: m round her a tram is in her game (it is drawn and met); step: m between the points its height is known at;
//     even: how many of them each way its height is evened over (a footway's slab it crosses is no step to a tram)
//   circle: m between the circles of a car of it (the body cars and people meet), their radius half its width
export const TRAMS = {
  speed: 11, accel: 1.1, dwell: 14, turn: 30,
  least: 500, most: 7000, fork: 1.0, spacing: 900,
  stop: 9, apart: 120,
  units: 2, unit: 13.5, gap: 0.6, wide: 2.4, tall: 3.9,
  near: 450, step: 4, even: 4, circle: 2.2,
};

// The buses of a real city: drivers of the street in a bus (traffic.js), who stop at the stops on their way (buses.js).
//   ahead: m ahead a shelter is seen at most; least: m ahead at least (nearer, it is passed); side: m to its right at most
//   at: m before the shelter it stands (its doors by it); dwell: s it stands; cell: m of the squares the shelters are
//   looked up in; color: its paint (Warsaw's buses: yellow; its skirt is the model's red)
//   types: what the drivers of a real city drive (as often as listed; elsewhere DRIVERS.types)
export const BUSES = {
  ahead: 45, least: 3, side: 9, at: 1.5, dwell: 8, cell: 48, color: 0xf2c200,
  types: ['sedan', 'taxi', 'bus', 'sedan', 'taxi', 'sport', 'bus', 'sedan', 'truck', 'taxi'],
};
