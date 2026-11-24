// A real city's street life, drawn: its people (peds-view.js) and its trams (trams-view.js). One thing for the game's
// page to make, to load the models of, and to update each frame; on the island (no real city) it asks for nothing and
// draws nothing.
import { PedViews } from './peds-view.js';
import { TramViews } from './trams-view.js';

export class CityLifeView {
  /** @param {import('three').Scene} scene */
  constructor(scene) {
    this.peds = new PedViews(scene);
    this.trams = new TramViews(scene);
  }

  /**
   * The models to ask for on this map, each with what to do with it when it has come. @param {any} W
   * @returns {[string, (g: any) => void][]}
   */
  wanted(W) {
    return [
      ...this.peds.wanted(W).map((file, i) => /** @type {[string, (g: any) => void]} */ ([file, g => this.peds.dress(g, i)])),
      ...this.trams.wanted(W).map(file => /** @type {[string, (g: any) => void]} */ ([file, g => this.trams.dress(g)])),
    ];
  }

  /**
   * @param {import('../shared/sim.js').Sim} sim @param {import('three').Vector3} eye the camera
   * @param {number} dt s of the picture (0: the game stands) @param {number} t s of the game, between two steps
   */
  update(sim, eye, dt, t) {
    this.peds.update(sim, eye, dt);
    this.trams.update(sim.world, sim.hero, t);
  }
}
