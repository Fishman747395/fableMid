// The shop one goes into through every Rzabka's door in Warsaw (shared/world/shop-room.js digs it under the city;
// shared/shops.js takes her in and out; client/shop-room.js draws it). ONE room for all of them: what the Sim walks and
// what the page draws are made from these numbers, so what is walked is what is seen.
// Units: metres. The room's own frame: x east (to the LEFT of one who comes in: she looks along +z, south), z away from
// its door (into the room), y up
// from its floor. A thing is [x0, z0, x1, z1, height, kind]; its kind is how the page draws it.

export const SHOP_ROOM = {
  chain: 'Rzabka', // the chain whose doors lead into it (tools/real-city/brands.mjs: its game name)
  w: 9, // m across
  d: 11, // m from the door's wall to the back wall
  h: 3.2, // m to the ceiling
  wall: 0.3, // m: a wall's (and the ceiling's) thickness
  deep: 24, // m its floor is under the land at the city's middle (local 0, 0 of its map)
  door: 1.6, // m wide, in the middle of the front wall (shut: glass she does not walk through)
  use: 1.6, // m from a street door (its front on the pavement) that F takes her in
  leave: 3.6, // m from the room's glass door that F takes her out (she comes in `in` m from it)
  out: 0.9, // m out of the street door's wall she comes out at, looking away from it
  clear: 2.5, // m further out a street door may be stood, where the Sim's wall of its house reaches past the drawn one
  in: 3, // m into the room from its door she stands as she comes in, looking in (the camera behind her has room)
  things: [
    [-4.5, 10.3, 4.5, 11, 2.1, 'fridge'], // drinks along the back wall
    [-4.5, 2.6, -3.8, 10.3, 2.1, 'fridge'], // and along the left
    [-2.4, 3.2, -1.6, 8.6, 1.5, 'shelf'], // two rows of shelves in the middle
    [0, 3.2, 0.8, 8.6, 1.5, 'shelf'],
    [2.6, 1.4, 3.4, 5.8, 1.05, 'counter'], // the till along the east wall (on her left as she comes in), its coffee and its hot dogs on it
    [4.0, 1.4, 4.5, 5.8, 2.2, 'back'], // the shelf behind the till
    [3.6, 7.2, 4.5, 10.3, 1.2, 'bake'], // the oven's case of rolls
  ],
};
