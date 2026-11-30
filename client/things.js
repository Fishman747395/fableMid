// The things of stage 1 as the page shows them, gathered for game.js: their models (item-models.js), a thing's card
// (item-card.js) and what she wears seen on her (hero-wear.js). Fetched after the game has begun (game.js import()):
// the page's start does not wait for it; until it has come a thing on the ground is its plain shape.
import { ItemModels, warm } from './item-models.js';
import { ItemCard } from './item-card.js';
import { WearFx } from './hero-wear.js';

export class Things {
  /**
   * @param scene @param {import('./views.js').HeroView} heroView
   * @param {import('./drops-view.js').DropsView} dropsView  what lies on the ground: it draws the models from now
   * @param {HTMLElement} cardEl  the card by a thing on the ground (index.html #thing) @param {boolean} can3d  there is a video card
   */
  constructor(scene, heroView, dropsView, cardEl, can3d) {
    this.models = new ItemModels();
    dropsView.useModels(this.models, warm);
    this.card = new ItemCard(cardEl, this.models, can3d);
    this.wear = new WearFx(scene, heroView);
  }

  /**
   * @param {import('../shared/sim.js').Sim} sim @param {{x:number, y:number, z:number}} at  where she is drawn
   * @param {number} t  s of the page's clock @param {import('./inventory.js').Inventory} bag  her bag's window
   * @param {{x:number, z:number}} eye  where the camera is
   */
  update(sim, at, t, bag, eye) {
    this.models.tick();
    this.wear.update(sim, at, t, eye);
    this.card.update(sim, t, bag);
  }
}
