// The page's start: the stage (the canvas, the video card, the light), the words over it, and the game on them.
// This game's own English words first: client/i18n.js (GTA MID's) builds its tables from the dictionary once, when it
// is first evaluated, and ES modules are evaluated depth-first in the order of their imports. i18n.js is first reached
// later, through game.js → dungeon-scene.js (scene.js and hud.js never reach it), so these words are in the dictionary
// by then. Put anything before this import and the English page loses them.
import './i18n-fable.js';
import { makeRenderer } from './scene.js';
import { Hud } from './hud.js';
import { startGame } from './game.js';
import { isTouch, keepScreen } from './phone.js';

const FAILED = 'Не загрузилось. Запусти игру через start.bat';

// (a phone's page from its start screen on: its places and words, index.html body.phone; its screen whole and
// unzoomed; its buttons: client/touch.js)
if (isTouch()) {
  document.body.classList.add('phone');
  keepScreen(document, document.getElementById('whole'));
}
const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
const hud = new Hud();
try {
  await startGame(makeRenderer(canvas), canvas, hud);
} catch (err) {
  hud.start(FAILED);
  throw err;
}
