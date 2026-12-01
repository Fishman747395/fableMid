// A phone: the game played with fingers (client/touch.js: its stick and buttons, fetched only on a phone, as
// client/autopilot.js only for ?bot). What the start of every page must know of it is here, and small: whether this is
// one, and what its screen may cost.

// ratio: the most screen pixels drawn for a CSS pixel (a phone's screen has 3, and every one costs its battery and heat)
export const PHONE = { ratio: 1.5 };

/**
 * The page is played with fingers: a touch screen with no mouse beside it (a tablet with a mouse is played as a
 * computer), or `?touch` in the address (a test, or a computer that wants the buttons).
 */
export const isTouch = () =>
  typeof location !== 'undefined' && (/[?&]touch\b/.test(location.search) ||
    (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches));
