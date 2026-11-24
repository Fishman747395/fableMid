// The hall of Warsaw's Central station one goes into through its street doors (shared/world/station-hall.js digs it under
// the city; shared/station.js takes her in and out and down to the trains; client/station-hall.js draws it). What the Sim
// walks and what the page draws are made from these numbers, so what is walked is what is seen.
// Units: metres. The hall's own frame, as the shop room's: x east (to the LEFT of one who comes in: she looks along +z),
// z away from its doors (into the hall), y up from its floor. A thing is [x0, z0, x1, z1, height, kind]; its kind is how
// the page draws it.

export const STATION_HALL = {
  name: 'Warszawa Centralna',
  at: [48, -1258], // m east, north of the city's middle: where the station stands (OpenStreetMap's point of it)
  near: 140, // m from there its street doors are looked for at most
  ways: 8, // directions out from its middle a door is looked for along
  doors: 4, // street doors at most
  open: 4, // m of open ground before a door
  w: 36, // m across
  d: 24, // m from the doors' wall to the back wall
  h: 8, // m to the ceiling
  thick: 0.4, // m: a wall's (and the ceiling's) thickness
  deep: 40, // m its floor is under the land at its place (under the metro and the passages)
  off: [44, 0], // m east, south of the city's middle its doors' wall's middle is (under the land: away from the shop room)
  door: 4, // m wide, the glass doors in the middle of the front wall (shut: she goes out with F)
  use: 2.2, // m from a street door that F takes her in
  leave: 4.5, // m from the hall's doors that F takes her out (she comes in `in` m from them)
  in: 4, // m into the hall she stands as she comes in, looking in
  out: 1.2, // m out of the station's wall she comes out at, looking away from it
  stairs: [13, 16, 17.5, 23.6], // the stairs down to the trains, [x0, z0, x1, z1]: F at them takes her to the passages
  down: 3, // m from the stairs' middle that F takes her down
  things: [
    [-17.6, 21.5, -6, 23.6, 2.6, 'kasa'], // the ticket windows along the back wall, on her right as she comes in
    [-4, 21.5, 6, 23.6, 2.2, 'machines'], // ticket machines beside them
    [-12, 9, -3, 9.6, 0.5, 'bench'], // rows of benches in the middle
    [-12, 12, -3, 12.6, 0.5, 'bench'],
    [-12, 15, -3, 15.6, 0.5, 'bench'],
    [3, 9, 12, 9.6, 0.5, 'bench'],
    [3, 12, 12, 12.6, 0.5, 'bench'],
    [-17.6, 6, -14.6, 10, 2.4, 'kiosk'], // a newsagent's kiosk on the right
    [-9, 4.6, -8.2, 5.4, 8, 'column'], // the hall's columns
    [8.2, 4.6, 9, 5.4, 8, 'column'],
    [-9, 18.6, -8.2, 19.4, 8, 'column'],
    [8.2, 18.6, 9, 19.4, 8, 'column'],
  ],
  board: [-6, 23.55, 6, 5.2, 7.4], // the departures' board on the back wall over the machines: x0, z, x1, from, to (m up)
};
