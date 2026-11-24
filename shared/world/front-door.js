// Where a shop's front has its door: the one rule the page that draws a front (client/real-city-fronts.js), the shop
// room's street doors (world/shop-room.js) and the street's people who go in (peds.js) share. Apart from the shop room,
// which digs under the city (under.js: the old world's), so that the island's page, which steps the people too, never
// fetches what is dug (tools/load-test.js).
// Plain numbers: no DOM, no three.js, no Math.random.

const JAMB = 0.125, DOOR = 1; // m: the frame at a front's edge; a front's door's width (client/real-city-fronts.js FRONTS.door)

/** A front's door (w: its width, m): at its left or right end, as a number of its place (px, py: dm) says; s: m right of the place's point. */
export function frontDoor(px, py, w) {
  const right = hash(px, py) >= 0.5, s = w / 2 - JAMB - DOOR / 2;
  return { right, s: right ? s : -s };
}

// 0…1 of two whole numbers, the same every time
function hash(/** @type {number} */ a, /** @type {number} */ b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
