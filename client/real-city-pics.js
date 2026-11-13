// Whether the real cities wear their pictures at all (client/real-city-tex.js), by the graphics settings (client/gfx.js: not
// on «Низкие» — there a city keeps its painted look, and the pictures cost neither the download nor the video card's memory).
// Whoever wants a picture asks here: how to fetch it and how to let it go. Turned off, every picture is let go; turned on
// again, fetched again. A fetch takes a while, and the switch may be thrown meanwhile — so a fetch is told how to learn, when
// its picture has come, whether it is still the one waited for (`still()`): a picture that comes late is thrown away, not shown.
// No three.js here: the rule is tested in Node (tools/pics-test.js).

/** @typedef {{ load: (still: () => boolean) => void, drop: () => void, live: boolean, turn: number }} Ask */
/** @type {Ask[]} */
const asks = [];
let on = true;

/** @param {Ask} a */
function start(a) {
  const turn = ++a.turn;
  a.live = true;
  a.load(() => a.live && a.turn === turn);
}

// load(still): fetch the picture and show it — if still() says so when it has come; drop(): stop showing it and free it
/** @param {(still: () => boolean) => void} load @param {() => void} drop */
export function ask(load, drop) {
  const a = { load, drop, live: false, turn: 0 };
  asks.push(a);
  if (on) start(a);
}

/** @param {boolean} want */
export function setPictures(want) {
  on = want;
  for (const a of asks) {
    if (want && !a.live) start(a);
    else if (!want && a.live) {
      a.live = false;
      a.drop();
    }
  }
}
