// The infrastructure of the island (shared/infra.js; drawn by client/infra-view.js): what stands by the main roads
// (a gas station, a motel, a checkpoint, billboards, bus stops, power poles) and round Город Надежды (farms, the
// scrapyard, the market, the cemetery, the pumping station, the power line). Metres, radians, seconds.
// A site's own frame: a m along its road (the way the road's points run), b m off the road's middle line to the
// site's side. A thing of a plan: [part, a, b, [da, db]: the way its front looks, more?], `more`: {dy: m over the
// ground, s: times its size, solid: false}. The parts are the models' (assets/models/infra/infra.glb).

// A part's wall: [m across (its x), m along (its z), m high, small?: a creature walks through it]; a part not named has none
export const PARTS = /** @type {Record<string, [number, number, number, boolean?]>} */ ({
  pole: [0.4, 0.4, 8.6, true], barrel: [0.7, 0.7, 0.95, true], 'barrel-red': [0.7, 0.7, 0.95, true], crate: [1, 1, 1, true], pallets: [1.5, 1.2, 1.5, true], trestle: [1.1, 0.5, 1.1, true],
  wreck: [1.8, 4.6, 1.3], 'wreck-b': [2.1, 4.5, 1.4], truck: [2.4, 9.4, 3.4], tanker: [2.6, 8.5, 3.6], cab: [2.0, 6.3, 2.8], tower: [3.4, 3.4, 9.5], billboard: [6, 0.9, 9, true],
  'bus-stop': [3.9, 1.6, 2.9], motel: [19.6, 16.4, 11.5], pump: [1, 0.64, 1.9], sandbags: [3, 0.6, 1.08], jersey: [2.4, 0.7, 0.9], boom: [0.6, 0.6, 1.45, true], booth: [2.6, 2.6, 2.7],
  lamp: [0.4, 0.4, 6, true], shop: [12.3, 6.3, 3.4], barn: [11.5, 12.3, 9], 'barn-big': [12, 12.8, 12], farmhouse: [14.6, 16.2, 9], greenhouse: [5.2, 8, 4.2], hoop: [5.1, 10, 2.8],
  windmill: [4.4, 4.4, 11], tractor: [2.2, 3.8, 2.2], scarecrow: [0.3, 0.3, 2.5, true], fence: [4, 0.14, 0.75, true], 'water-tower': [3.6, 3.6, 13], turbine: [1.6, 1.6, 34],
  crane: [6.5, 6.5, 17], garage: [13.6, 15.6, 6], 'sheet-a': [3, 0.3, 3], 'sheet-b': [3, 0.3, 3], 'sheet-c': [3, 0.5, 3], dumpster: [2.4, 1.3, 2], 'stack-2': [2.3, 4.7, 1.7], 'stack-3': [2.3, 4.7, 2.6],
  'stack-4': [2.6, 4.7, 3.5], 'tent-red': [0.3, 0.3, 2, true], 'tent-blue': [0.3, 0.3, 2, true], 'tent-sand': [0.3, 0.3, 2, true], stall: [3, 1, 0.9, true], grave: [0.8, 0.25, 0.9, true],
  'grave-cross': [0.8, 0.3, 1.4, true], 'grave-slab': [1, 2, 0.36, true], crypt: [6.6, 8.6, 5.8], pylon: [4.6, 4.6, 22], 'pump-house': [7, 5, 3.6], pipe: [6, 0.7, 0.9, true],
  reservoir: [14, 10, 0.55], farmer: [0.5, 0.5, 1.8, true], 'farmer-b': [0.5, 0.5, 1.8, true], trader: [0.5, 0.5, 1.8, true], guard: [0.5, 0.5, 1.8, true], mechanic: [0.5, 0.5, 1.8, true],
});

export const INFRA = {
  on: true,
  // the main roads the roadside is laid along (the others are lanes to a hamlet), and what a site keeps off by: m
  // from a pack's home to its round, from a portal, a task's place, a first-zone stop, the walled town's keep, the
  // abandoned town's round, where the game begins; m of bare ground between a thing's wall and any road's edge, and
  // between it and what stands there; m from a roadside site's round to another road's middle (a junction); the
  // most a thing's ground may lie over or under its road, by kind (else `rise`)
  roads: ['tract', 'west', 'east', 'hope-ring'],
  off: { pack: 6, portal: 18, task: 14, stop: 30, town: 12, atown: 16, start: 160, road: 1.2, wall: 1.0, junction: 18 },
  rise: 2.4,
  // the cadence: a site every `gap` m of a main road (± `jitter`), looked for up to `seek` m on along it, on either
  // side; `turn`: the kinds in turn (one that does not fit there: the next of `small`); none within `ends` m of a
  // road's end; maxGap: m with no site at all that the test still lets by (25 m/s: 30 s)
  gap: 470, jitter: 60, seek: 150, ends: 40, maxGap: 750,
  turn: ['billboard', 'bus-stop', 'motel', 'billboard', 'wreck', 'station', 'bus-stop', 'billboard', 'checkpoint', 'wreck'],
  small: ['billboard', 'wreck', 'bus-stop'],
  // the hero pair, where the owner's painting has it: on the Tract, m from the port's end; side 1: the right going to
  // Город Надежды. lot: its ground levelled to the road's own height along it, a from..to, b from..to, fading out
  // over [along, across] m (the Tract runs along a hillside there: the station is cut into it, the checkpoint filled)
  fixed: [
    { kind: 'station', road: 'tract', at: 1410, side: 1, rise: 6, lot: { a: [-21, 26], b: [3, 37], fade: [12, 15] } },
    { kind: 'checkpoint', road: 'tract', at: 1426, side: -1, rise: 4 },
  ],
  // the power poles: along these roads towards Город Надежды, [road, from m, to m of its length, side], one every
  // `step` m, `off` m from the road's edge; a wire hangs between two that are no more than `span` m apart, `sag` m low
  poles: { lines: /** @type {[string, number, number, number][]} */ ([['tract', 60, 1560, 1], ['hope-ring', 20, 650, 1]]), step: 46, off: 3.4, span: 100, sag: 1.1, arms: [[-1.55, 7.55], [1.55, 7.55], [0, 8.4]] },
  // the plans. r: the site's round m (what it keeps for itself); ground: [kind, a0, b0, a1, b1]; signs: [name, a, b,
  // m up, [da, db], m wide, m high]; lights: [a, b, m up, kind]
  plans: {
    station: {
      r: 30, mid: 21, rise: 1.6,
      ground: [['tarmac', -19.5, 6.8, 24, 35.5]],
      things: [
        ['canopy', 7, 15, [0, -1], { solid: false }], ['#post', 3.4, 15, 0.7, 0.7, 4.6], ['#post', 10.6, 15, 0.7, 0.7, 4.6],
        ['pump', 4.8, 15, [0, -1]], ['pump', 9.2, 15, [0, -1]], ['can', 6.1, 14.2, [0.6, -1]],
        ['shop', 11.5, 28.6, [0, -1]],
        ['truck', -12.5, 27.5, [0.94, -0.34]], ['tanker', -7.5, 31.8, [1, -0.12]], ['cab', -15.5, 19.5, [0.45, -1]],
        ['tyre', -16, 8.6, [1, 0]], ['tyre', -15.9, 8.7, [0.3, 1], { dy: 0.3 }], ['tyre', -15.9, 8.6, [1, 1], { dy: 0.6 }], ['tyre', -17.1, 9.3, [0, 1]], ['tyre', -14.9, 9.5, [0, 1]],
        ['barrel-red', -13.2, 8.2, [1, 0]], ['barrel', -12.3, 8.6, [0, 1]], ['barrel-red', -12.8, 9.3, [1, 1]], ['barrel', 17.5, 8.6, [1, 0]], ['barrel-red', 18.4, 9.1, [0, 1]],
        ['pallets', 20.6, 25.4, [0.2, -1]], ['crate', 19.2, 24.4, [0.4, -1]], ['crate', 22, 24.3, [-0.3, -1]],
        ['lamp', -18.5, 8.2, [0, 1]], ['lamp', 22.5, 8.4, [0, 1]], ['wreck', 21, 31.8, [-0.3, -1]],
        ['billboard', 21, 43, [-0.7, -0.7], { free: true }],
      ],
      signs: [['gas', 11.5, 25.2, 3.5, [0, -1], 5.6, 1.7], ['truck-stop', 10.6, 14.55, 2.6, [-0.2, -1], 1.9, 1.0], ['hope', 21, 43, 6.7, [-0.7, -0.7], 7.8, 4.0]],
      lights: [[7, 15, 4.3, 'canopy'], [-18.5, 9.4, 5.8, 'lamp'], [22.5, 9.6, 5.8, 'lamp'], [11.5, 25.3, 1.7, 'window'], [21, 43, 9.3, 'sign']],
    },
    checkpoint: {
      r: 10, mid: 10.5, rise: 1.2,
      ground: [['dirt', -10, 5.2, 9, 15.2]],
      things: [
        ['tower', -1, 12, [0, -1]], ['searchlight', -1, 12, [-0.8, -1], { dy: 9.45, solid: false }], ['booth', 5.6, 9.4, [0, -1]],
        ['sandbags', -5.2, 8, [0, -1]], ['sandbags', -5.2, 8.62, [0, -1]], ['sandbags', -7.6, 10.2, [-1, 0]],
        ['guard', 3.2, 7.6, [0.1, -1]], ['jersey', -9.2, 6.9, [-0.25, -1]], ['jersey', 1.6, 6.8, [0.15, -1]], ['boom', 8.6, 6.5, [-1, 0]], ['crate', -3.2, 10.6, [0.3, -1]], ['barrel', 3.2, 11.6, [1, 0]],
      ],
      signs: [['checkpoint', -1, 10.15, 3.4, [0, -1], 3.1, 1.5]],
      lights: [[-1, 12, 10.2, 'search'], [5.6, 8, 1.6, 'window'], [8.6, 6.5, 1.4, 'red']],
    },
    motel: {
      r: 24, mid: 20, rise: 1.5,
      ground: [['gravel', -18, 5.2, 18, 31]],
      things: [['motel', 0, 22.4, [0, -1]], ['pole', -15, 8, [0, -1], { s: 0.62 }], ['wreck-b', 10, 9.6, [1, 0.12]], ['truck', -11, 10.2, [-1, 0.06]], ['lamp', 15.5, 7.4, [0, 1]], ['barrel', 12.5, 13.4, [1, 0]], ['dumpster', -12.8, 27, [1, 0]]],
      signs: [['motel', -15, 8.3, 3.3, [-0.5, -1], 3.4, 1.5], ['vacancy', -15, 8.3, 2.1, [-0.5, -1], 2.4, 0.8]],
      lights: [[-15, 8.3, 3.4, 'sign'], [15.5, 8.6, 5.8, 'lamp'], [0, 13.6, 2, 'window']],
    },
    billboard: { r: 6, mid: 10, things: [['billboard', 0, 10, [-0.5, -1]]], signs: [['@board', 0, 10, 6.7, [-0.5, -1], 7.8, 4.0]], lights: [[0, 10, 9.3, 'sign']] },
    'bus-stop': { r: 6, mid: 8.4, rise: 1.2, ground: [['gravel', -4, 5.2, 4, 10.2]], things: [['bus-stop', 0, 8.4, [0, -1]], ['barrel', 3.2, 8.2, [1, 0]]], signs: [['bus', -2.6, 7, 2.3, [-0.4, -1], 0.9, 0.9]], lights: [] },
    wreck: { r: 10, mid: 11, rise: 1.6, things: [['truck', 0, 10.5, [0.86, 0.5]], ['trestle', -6, 6.8, [0, -1]], ['trestle', 5.5, 6.8, [0.2, -1]], ['barrel', 3.6, 13, [1, 0]], ['barrel-red', 4.4, 12.4, [0, 1]], ['tyre', -3.5, 13.5, [1, 0]], ['debris', -4.5, 9.5, [1, 0.3]]], signs: [], lights: [] },
  },
  boards: ['hope', 'gas-ahead', 'mid', 'motel-ahead'], // a billboard's faces, in turn
};

// Round Город Надежды (shared/infra-hope.js). A plan here is laid in a frame of its own: a m to the right of one who
// looks at it from the town, b m from its middle away from the town (its front, b < 0, looks at the town). A place is
// looked for by the bearing from the town's middle (degrees: 0 east, 90 south, -90 north) and how far from it, m: the
// nearest ring first, from the sector's middle outwards; `high`: of all that fit, the highest ground.
export const HOPE_INFRA = {
  seek: { ring: 14, arc: 4 }, // m between two rings looked at; degrees between two bearings
  // the farms: a yard (the house, the barn) and plots round it, each laid only where it fits: [m to the right, m away] of the yard's middle, in turn
  farms: [{ name: 'north', arc: [-114, -66], far: [268, 470] }, { name: 'west', arc: [148, 216], far: [262, 470], barn: 'barn-big' }],
  yard: {
    r: 27, rise: 2.2,
    ground: [['yard', -22, -17, 22, 17]],
    things: [
      ['farmhouse', -11, 4, [0, -1]], ['barn', 12.5, 5.5, [0, -1]], ['windmill', -19, -12.5, [0.4, -1]], ['tractor', 2.5, -10.5, [1, -0.3]],
      ['crate', 4.4, 1.2, [0.3, -1]], ['barrel', 5.6, 1.6, [1, 0]], ['pallets', 20, -4, [1, 0.2]], ['barrel', -2.2, -3.4, [1, 0]], ['farmer', 0.6, -6.2, [0.5, -1]], ['farmer-b', 7.5, -3.4, [-1, -0.2]],
    ],
    signs: [['farm', 12.5, -0.85, 6.6, [0, -1], 4.6, 1.75]], lights: [[-11, -4.4, 1.8, 'window'], [12.5, -1, 2.2, 'window']],
  },
  plot: { l: 30, w: 22, r: 19, rise: 3.4, row: 1.6, piece: 4, fence: 4, gate: 2 }, // m long, wide; its round; m between rows, a row's piece, a fence's piece; pieces left out for its gate
  plots: /** @type {[number, number][]} */ ([[40, 0], [-40, 0], [0, 31], [40, 31], [-40, 31], [72, 0], [-72, 0], [0, 56], [40, 56], [-40, 56], [72, 31], [-72, 31]]),
  crops: ['wheat', 'green', 'hoops', 'corn', 'green', 'wheat'], most: 6, tries: 14, enough: 3, // …; a yard is tried at so many places; the nearest with so many plots is taken (else the one with the most) // a farm's plots' kinds in turn; the most plots a farm
  scrapyard: {
    arc: [-28, 16], far: [272, 430],
    plan: {
      r: 35, rise: 3.2,
      ground: [['yard', -28, -20, 28, 20]],
      things: [
        ['garage', 16.5, 8, [0, -1]], ['crane', -15, 7, [0.9, -0.5]], ['mechanic', 13, -2, [0.2, -1]],
        ['stack-4', -24.5, -8, [0, 1]], ['stack-3', -21.3, -8.2, [0, 1]], ['stack-4', -18.1, -7.8, [0, 1]], ['stack-2', -14.9, -8, [0, 1]], ['stack-3', -11.7, -8.3, [0, 1]],
        ['stack-3', -24.5, 16, [0, 1]], ['stack-4', -21.2, 15.8, [0, 1]], ['stack-2', -8, 15.6, [1, 0.1]], ['stack-3', -2, 15.9, [1, 0]], ['stack-4', -7, 3, [0.3, 1]],
        ['wreck', 1.5, -14.5, [0, -1]], ['wreck-b', 5.2, -14.6, [0.08, -1]], ['wreck', 9, -14.4, [-0.06, -1]],
        ['tower', 24, -16, [-0.6, -1], { s: 0.72 }], ['dumpster', 25.3, 2, [-1, 0]], ['debris', -2, -5, [1, 0.3]], ['tyre', 7.5, 1.2, [1, 0]], ['tyre', 7.6, 1.3, [0, 1], { dy: 0.3 }], ['tyre', 8.6, 1.6, [1, 1]],
        ['barrel', 9.6, 0.6, [1, 0]], ['barrel-red', 24.4, 5, [1, 0]], ['pallets', 25, 13, [1, 0]], ['crate', -5, -14, [0.2, 1]], ['cab', -2, 7, [0.7, 0.7]],
      ],
      fence: { a: [-28, 28], b: [-20, 20], gate: [-6, 0], parts: ['sheet-a', 'sheet-b', 'sheet-a', 'sheet-c'], piece: 3 },
      signs: [['garage', 16.5, 0.05, 5.4, [0, -1], 5.2, 1.6], ['for-sale', 5.2, -17.6, 1.5, [0, -1], 2.2, 1.15], ['scrap', -10, -20.2, 2.2, [0, -1], 4.6, 1.4]],
      lights: [[16.5, 0, 3.6, 'window'], [24, -16.6, 7.2, 'lamp']],
    },
  },
  // the market before the gate, by the Tract: m back from the gate along it [nearest, furthest], either side
  market: {
    back: [24, 150],
    plan: {
      r: 20, mid: 29, rise: 2.6,
      ground: [['dirt', -16, 17, 16, 38]],
      things: [
        ['tent-red', -12, 22, [0, -1]], ['tent-blue', -6.4, 22.2, [0, -1]], ['tent-sand', -0.8, 22, [0, -1]], ['tent-red', 4.8, 22.3, [0, -1]], ['tent-blue', -11, 31.5, [0, -1]], ['tent-sand', -5, 31.8, [0.1, -1]],
        ['stall', 10.4, 21.4, [0, -1]], ['stall', 1.6, 30.8, [0, -1]], ['truck', 9.5, 34.6, [-1, 0.08]], ['cab', 12.8, 27, [0.2, -1]],
        ['crate', 12.4, 22.6, [0.3, -1]], ['crate', 8.4, 23, [-0.2, -1]], ['barrel', 5.2, 29.6, [1, 0]], ['barrel-red', 6, 30.2, [1, 1]], ['pallets', 13.6, 30.4, [1, 0.2]],
        ['trader', -12, 23.2, [0, -1]], ['trader', -0.8, 23.2, [0.1, -1]], ['farmer-b', 10.4, 22.4, [0, -1]], ['trader', -5, 33, [0, -1]], ['pole', -15, 18.4, [1, 0], { s: 0.5 }],
      ],
      signs: [['market', -15, 18.6, 3.5, [-0.35, -1], 3.6, 1.1]], lights: [[-6.4, 22.2, 2.6, 'lamp'], [4.8, 22.3, 2.6, 'lamp'], [-8, 31.6, 2.6, 'lamp']],
    },
  },
  // the cemetery on the hill in the north-east; what rises there by night is shared/graves.js's (GRAVES)
  cemetery: {
    arc: [-64, -30], far: [300, 520], high: true,
    plan: { r: 21, rise: 4.5, ground: [['plot', -17, -15, 17, 15]], things: [['crypt', 0, 8, [0, -1]]], rows: { a: [-13, 13], b: [-11, 1], da: 3.6, db: 3.8, parts: ['grave', 'grave-cross', 'grave', 'grave-slab'] }, fence: { a: [-17, 17], b: [-15, 15], gate: [-2, 2], parts: ['fence'], piece: 4 }, signs: [], lights: [] },
  },
  // the pumping station by its pond (a walled basin: the land's own water is the map's, never laid here)
  pumping: {
    arc: [18, 64], far: [270, 440],
    plan: {
      r: 20, rise: 1.4,
      ground: [['gravel', -17, -12, 17, 12]],
      things: [['reservoir', -7, 3, [0, -1]], ['pump-house', 9, 5.5, [0, -1]], ['water-tower', 12.5, -6.5, [0, -1]], ['pipe', 2.6, 6, [0, -1]], ['pipe', -1, -3.6, [1, 0]], ['barrel', 4.6, 1.6, [1, 0]], ['crate', 14.6, 1.4, [0.3, -1]], ['mechanic', 6.4, 1.6, [-0.4, -1]]],
      fence: { a: [-17, 17], b: [-12, 12], gate: [1, 5], parts: ['fence'], piece: 4 },
      signs: [['water', 9, 2.9, 2.75, [0, -1], 3.2, 1.2]], lights: [[9, 2.9, 2.2, 'window']],
    },
  },
  // the wind turbines in the north and the line of pylons from them to the town's wall
  wind: { arc: [-104, -76], far: [520, 700], n: 3, apart: 72, r: 7 },
  line: { step: 96, first: 20, shift: [0, 12, -12, 24, -24], arms: [[-4.8, 17], [4.8, 17], [-3.4, 20.2], [3.4, 20.2]], sag: 3.2, r: 4 },
};
// What rises in the cemetery by night (shared/graves.js): the kind (config/bestiary.js), how many at most, m from
// its middle she must be within for them to rise, s between two risings, the hours of the night [from, to)
export const GRAVES = { kind: 'skeleton', n: 3, near: 70, far: 140, every: 90, night: [21.5, 4.5] };
