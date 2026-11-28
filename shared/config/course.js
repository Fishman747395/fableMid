// The obstacle course by Город Надежды (shared/island-course.js lays it, shared/parkour.js is what it is for): a
// level floor with boxes of many heights, a gap, a wall with ledges and a tower, in a row from west to east (she runs
// it along +x, down its middle line `lane`). Units: metres.
export const COURSE = {
  len: 70, wide: 15, // the floor: along x, along z
  lane: 7, // m from the floor's north edge: the line the course is run along (a bot's, the tests')
  // where it is put: the nearest place to where the game begins, from[0] to from[1] m off (looked for every `pace` m,
  // `turns` ways round), where the ground under the floor differs by `level` m at most, off every road by `road` m, dry,
  // out of the village and the forest, `keep` m clear of what stands by the start (her, her car, the dummies, the
  // portals, the village's things, a pack's home); the floor's top lies `lift` m over the highest ground under it
  from: [30, 600], pace: 10, turns: 24, level: 0.5, road: 4, keep: 10, lift: 0.1,
  // what stands on the floor: [its name, from..to along x, from..to along z, its top over the floor; a plank's
  // thickness: it hangs (grid.js `base`)]. In the order she meets them:
  parts: /** @type {[string, number, number, number, number, number, number?][]} */ ([
    ['vault1', 8, 8.6, 4, 10, 1], // three low things to vault at a run: waist high and thin,
    ['vault2', 13, 14, 4, 10, 0.7], // knee high and a metre deep,
    ['vault3', 18, 18.5, 4, 10, 1.2], // chest high
    ['block', 23, 27, 4, 10, 2], // a wall to mantle: hands on the edge from the ground
    ['step', 27, 30, 4, 10, 3.2], // and a step up from its top
    ['far', 35, 38, 4, 10, 3.2], // past a gap of 5 m to jump; then down to the floor (a landing roll)
    ['tall', 23, 25, 11, 13.5, 4], // beside the line: a wall too high to mantle or to reach with a plain jump
    ['wall', 50, 50.6, 2, 12.5, 5.5], // the wall with ledges: planks on its west face
    ['ledge1', 49.7, 50, 4.5, 7.5, 2.6, 0.15], // one to hang from and shimmy along,
    ['ledge2', 49.7, 50, 9, 11.5, 2.6, 0.15], // one beside it, past a gap of 1.5 m,
    ['ledge3', 49.7, 50, 9, 11.5, 4, 0.15], // one above that; above it the wall's own top
    ['tower', 50.6, 54.6, 8, 12.5, 5.5], // the tower behind the wall: its far edge is the drop (a landing roll)
  ]),
};
