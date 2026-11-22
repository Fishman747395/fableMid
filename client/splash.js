// The splash (index.html #splash): over the page from its first moment until the game is built. The page answers no
// click while it builds the world (seconds of its one thread), so the menu is shown only after: under the splash it
// would be a menu that does not answer. The splash says the step the game is at, the steps before it done; its portal
// turns by CSS alone, which the browser plays while the page's thread is busy.
// Its words are game.js's (TEXT): the step's key is said with them.

// the steps of its list (index.html data-step), in order; the old world's city is part of its map
const ORDER = ['code', 'world', 'scene', 'models'];
const STEP = { world: 'world', scene: 'scene', city: 'scene', models: 'models' };
const FADE = 0.6; // s: as index.html #splash's transition

const $ = id => (typeof document !== 'undefined' ? document.getElementById(id) : null);

/** The game is at the step `key` (game.js say): its words, the bar, the list. */
export function splashStep(key, text) {
  const el = $('splash'), at = ORDER.indexOf(STEP[key] || key);
  if (!el || at < 0) return;
  for (const li of el.querySelectorAll('li')) {
    const i = ORDER.indexOf(li.dataset.step);
    li.className = i < at ? 'done' : i === at ? 'now' : '';
  }
  $('splashText').textContent = text;
  $('splashFill').style.width = `${Math.round(((at + 0.5) / ORDER.length) * 100)}%`;
}

/** The game is built: the splash fades, and is gone. */
export function splashDone() {
  const el = $('splash');
  if (!el) return;
  $('splashFill').style.width = '100%';
  el.classList.add('gone');
  setTimeout(() => el.remove(), FADE * 1000);
}
