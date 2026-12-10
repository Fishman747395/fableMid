// A phone: the game played with fingers (client/touch.js: its stick and buttons, fetched only on a phone, as
// client/autopilot.js only for ?bot). What the start of every page must know of it is here, and small: whether this is
// one, what its screen may cost, and that the screen is the game's.

// ratio: the most screen pixels drawn for a CSS pixel (a phone's screen has 3, and every one costs its battery and heat)
export const PHONE = { ratio: 1.5 };

/**
 * The page is played with fingers: a touch screen with no mouse beside it (a tablet with a mouse is played as a
 * computer), or `?touch` in the address (a test, or a computer that wants the buttons).
 */
export const isTouch = () =>
  typeof location !== 'undefined' && (/[?&]touch\b/.test(location.search) ||
    (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches));

/**
 * A phone's game fills its screen, unzoomed, from the start screen on. Full screen is lost by the phone's own gestures
 * (a swipe from the edge, a call, another app) and a page may ask for it only in answer to a finger: so every tap that
 * finds the game out of it asks again, as it is lifted (a finger's pointerup gives a page that right, its pointerdown
 * does not). Two fingers never zoom the page: an iPhone's Safari zooms whatever the viewport says (its own gesture
 * events, stopped here); index.html's `touch-action: none` stops every other browser's zoom and a double tap's.
 * An iPhone has no full screen for a page (only video), only from the home screen (index.html's manifest): where it
 * cannot be asked for and the page is not there, `hint` is shown, which says how to put it there.
 * @param {Document} doc @param {HTMLElement | null} hint
 */
export function keepScreen(doc, hint) {
  const root = doc.documentElement, win = /** @type {any} */ (doc.defaultView);
  const home = !!win?.navigator?.standalone || !!win?.matchMedia?.('(display-mode: fullscreen), (display-mode: standalone)').matches;
  if (hint) hint.hidden = !!root.requestFullscreen || home;
  // (heard on its way down, before any button of the page can keep it to itself)
  doc.addEventListener('pointerup', e => {
    if (e.pointerType === 'mouse' || doc.fullscreenElement || !root.requestFullscreen) return;
    Promise.resolve(root.requestFullscreen({ navigationUI: 'hide' }))
      .then(() => win?.screen?.orientation?.lock?.('landscape'))
      .catch(() => {});
  }, true);
  for (const kind of ['gesturestart', 'gesturechange']) doc.addEventListener(kind, e => e.preventDefault());
}
