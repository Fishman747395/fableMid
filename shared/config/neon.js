// Neon City, the cyberpunk city as a map of its own (shared/neon-map.js lays it; client/neon-view.js draws it), reached
// alone through a portal beside the island's pair to Warsaw and Minsk by Город Надежды (map-ways.js islandWays), and
// one in each of those cities of the old world (neonWay). Its first cut, the greybox:
// the city's streets and the shapes of its houses, to judge its scale from her camera and from her car before it is
// dressed. Night always. Units: metres, storeys of `storey` m.
export const NEON = {
  key: 'neon', // the map's name (island.js MAPS) and the start of its portals' keys ('neon-warsaw', 'neon-minsk')
  name: 'Neon City', // the city's own name (in the world, English)
  portal: 'Портал в Neon City', // the name over the old world's rings to it (the page's words)
  seed: 9,
  edge: 1200, // m each way from the middle: the map's square (the shell: under-shell.js; nobody gets past the city's wall)
  deep: -40, // m: the land under the city, never seen (the city's ground lies over it)
  y: 0, // m: the city's ground
  half: 300, // m each way from the middle: the city's square, its wall at its edge
  wall: { t: 6, h: 130 }, // m: the city's wall all round (thick, as tall as it is drawn): a ring of towers to the eye
  hour: 23.5, // the hour its sky stands at, whatever the look (the page's DayClock)
  // ---- the grid, out from the two avenues that cross at the middle: `road` m of carriageway either side of a
  // street's middle line, `walk` m of pavement past it; a block `block` m [least, most] along each way, a street after
  // each; a block left at a wall shorter than `least` joins the one before it
  avenue: { road: 7, walk: 5 },
  street: { road: 4, walk: 3 },
  block: [55, 80],
  // ---- a block's houses: in two rows back to back with a back alley `alley` m wide between them when it is deeper
  // than `twoRows` m; each row cut into lots `lot` m [least, most] along its street, an alley `alley` m wide after a
  // lot by the share `alleys`
  alley: 5,
  twoRows: 50,
  lot: [14, 26],
  alleys: 0.3,
  // ---- a house: a podium of `podium` storeys [least, most] on the whole lot (none by the share `bare`), a tower over
  // it set back `setback` m [least, most] from the podium's edges; the tower's storeys `tower` [at the wall, at the
  // middle] × a share of [0.6, 1.4] by its luck, a spire (× `spire`) by the share `spires`; the middle block's house is
  // the city's landmark, `mega` storeys
  storey: 3.3,
  podium: [1, 4],
  bare: 0.25,
  setback: [2, 5],
  tower: [8, 42],
  spire: 1.6,
  spires: 0.12,
  mega: 72,
  // ---- the plaza one comes in at: the block by the south wall east of the north-south avenue, open; the three rings
  // (to Minsk, to Город Надежды, to Warsaw) `apart` m apart, `in` m in from its north edge; she stands `ahead` m south of them, looking
  // north, her car `car` m to her right (past the rings' places to come out at)
  plaza: { apart: 10, in: 14, ahead: 8, car: 17 },
  // ---- the walkway over the north-south avenue's east pavement (the city's second level): from `from` to `to` m
  // along z, its top `top` m over the street, `thick` m thick, `w` m wide; a stair at each end, steps of `rise` m up
  // and `run` m along; posts `post` m a side every `every` m at the pavement's outer edge; rails `rail` m high
  deck: { from: -150, to: 110, top: 8, thick: 0.4, w: 3.2, rise: 0.32, run: 0.42, post: 0.6, every: 24, rail: 1.1 },
};
