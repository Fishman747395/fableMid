// The dress of the beach where the game begins (shared/beach-scatter.js says where each piece lies, client/beach-dress.js
// draws it): numbers of the picture, not of the game. Nothing of it is a wall or a thing of the Sim: she walks through a
// tuft of grass or a shell. Units: metres over the sea (`h`), metres on the map.
export const BEACH = {
  r: 170, // m round where the game begins (W.begin) that is dressed
  step: 1.6, // m: the side of a cell; each cell may hold one piece, put at a place of its own inside it
  keep: { spawn: 6, car: 3.5, fisher: 2.5, stone: 3.2, kit: 1.2, road: 1.6, laid: 1.2, track: 2.2 }, // m kept clear round each
  // dune grass: on the dry sand from `h[0]` to `h[1]` m over the sea, in clumps where a slow noise of `clump` m is over
  // `from` (full at `to`), `share` of a cell at most; `alone`: the share of a cell with a tuft anywhere on the dry sand
  grass: { h: [0.75, 4], clump: 15, from: 0.55, to: 0.85, share: 0.55, alone: 0.015, size: [0.75, 1.5] },
  // shells, pebbles, seaweed: most along the wrack line (`line` [from, to] m over the sea), `lineShare` of a cell
  // there; `share` of a cell anywhere else on the sand over `h0` m; `size` m across
  bits: { h0: 0.15, line: [0.22, 0.65], lineShare: 0.55, share: 0.05, size: [0.18, 0.5],
    // how often each of the picture's sixteen cells lies (client/beach-dress.js, assets/tex/beach-bits: four shells;
    // pebbles, a starfish, seaweed, a crab; driftwood, a rope's end, a cork, an oar's grip; a sand dollar, a tuft, a
    // coil of rope, a fish's bones)
    cells: [5, 4, 4, 4, 6, 1, 6, 0.6, 2, 0.8, 0.6, 0.4, 2, 2, 0.5, 0.4] },
  rock: { h: [0.1, 1.4], share: 0.012, clump: 0.6, size: [0.18, 0.55] }, // a cell's share; a second, smaller one by it
  wood: { h: [0.3, 1.6], share: 0.006, len: [1.2, 2.8] }, // driftwood: lies where the high water leaves it
  // her car's tyre tracks from where it waits to the nearest road: two ruts `apart` m apart, each `w` m wide, a piece
  // every `every` m along, bending `bend` m sideways over the way at most
  track: { apart: 1.55, w: 0.4, every: 1.5, bend: 2.5 },
  // the signpost where the tracks meet the road's shoulder: `back` m before the road's edge, to the right of the way
  sign: { back: 5, side: 2.6 },
};
