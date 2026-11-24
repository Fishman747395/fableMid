// The people of a real city's streets online: the room's, one street for everybody (as the creatures are: herd.js).
// The same people (peds.js), living round every player in a real city; the cars that run them down are the players'
// own (each moved in its owner's game: crash.js), and the trams of the room's step; what frightens them, every blow
// that landed in the room's step. A player's own game has none of its own (`off`): her page is sent those round her
// (protocol.js packPed) and draws them; the room's word is what happens to them.
import { TICK } from './config/core.js';
import { TRAMS } from './config/city-life.js';
import { Peds } from './peds.js';
import { Trams, tramsAt } from './trams.js';

export class RoomPeds extends Peds {
  /** @param {any} world the room's map */
  constructor(world) {
    // (what a person asks of a game: the map, the step, the telling; she is the players', not a hero's)
    const room = { world, tick: 0, hero: null, awake: new Set(), monsters: { hits: [] }, tell() {} };
    super(/** @type {any} */ (room));
    /** The games of the players in the room this step. @type {{sim:import('./sim.js').Sim}[]} */
    this.players = [];
    /** Where the blows of this step landed. @type {{x:number, z:number}[]} */
    this.now = [];
  }

  /**
   * One step of the room's street: after every player's game has stepped.
   * @param {{sim:import('./sim.js').Sim}[]} players @param {{x:number, z:number}[]} blows @param {number} tick the room's step
   */
  stepRoom(players, blows, tick, dt = TICK) {
    this.players = players;
    this.now = blows;
    this.sim.tick = tick;
    this.step(dt);
    // (the trams of the room's step, round each player, knock down those on their way)
    if (!this.list.length) return;
    const seen = new Set();
    for (const p of players)
      for (const tr of tramsAt(this.sim.world, p.sim.hero, tick * TICK)) {
        if (seen.has(tr.id)) continue;
        seen.add(tr.id);
        for (const u of tr.units) {
          const ks = Trams.circles(u);
          for (const o of this.list) if (Math.abs(o.x - u.x) < 14 && Math.abs(o.z - u.z) < 14) this.meet({ x: u.x, z: u.z, y: u.y, vx: tr.vx, vz: tr.vz, tall: TRAMS.tall }, ks, o);
        }
      }
  }

  round() {
    return this.players.map(p => p.sim.hero);
  }
  movers() {
    return this.players.filter(p => p.sim.car && p.sim.awake.has(p.sim.car)).map(p => ({ c: p.sim.car, sim: p.sim }));
  }
  blows() {
    return this.now;
  }
}
