// The page's start: the stage (the canvas, the video card, the light), the words over it, and the game on them.
import { makeRenderer } from './scene.js';
import { Hud } from './hud.js';
import { startGame } from './game.js';

const FAILED = 'Не загрузилось. Запусти игру через start.bat';

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
const hud = new Hud();
try {
  await startGame(makeRenderer(canvas), canvas, hud);
} catch (err) {
  hud.start(FAILED);
  throw err;
}
