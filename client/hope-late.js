// Город Надежды's drawing, all of it fetched after the game has begun: the village's people and signs
// (client/hope-village.js, which fetches the town's houses in turn), its wall and gate with the defenders
// (client/hope-wall-view.js), and, in the game alone, the defenders' fight (shared/hope-guards.js). The game's frame
// loop holds this in their place from its first frame: it hands on a class's model, the graphics preset and each
// frame to whichever of them has come. Their code is not in the page's start (tools/load-test.js). The infrastructure
// by the roads and round the town (shared/infra.js; client/infra-view.js) comes the same way, and is lit by the same night.
import * as THREE from 'three';
import { stream } from './stream-loader.js';

/**
 * @param scene @param W  the map @param {Record<string, any>} gltfs  her model for each class that came with the game
 * @param {any} neon  the look's neon for the town's main street, or nothing @param glow  the root of what glows (client/glow.js)
 * @param sim  her game @param {boolean} alone  the game is played alone: the defenders fight
 */
export function hopeLate(scene, W, gltfs, neon, glow, sim, alone) {
  const models = { ...gltfs }, lost = file => e => console.warn('a part did not load:', file, e && e.message);
  let village = null, wall = null, infra = null, q = null;
  if (W.infra) stream.hold(import('./infra-view.js').then(m => m.infraView(W)).then(v => v && stream.built(v.things).then(() => (scene.add(v.root), glow.add(v.glow), (infra = v))))).catch(lost('infra-view.js'));
  // (the cemetery's dead rise by night: shared/graves.js; the game alone, as the gate's defenders fight)
  if (alone && W.infra) import('../shared/graves.js').then(m => ((sim.graves = new m.Graves(sim)).on = true)).catch(lost('graves.js'));
  if (W.hope || W.hopeTown) {
    // (a holder in the scene's place: what the village draws is in the picture once its shaders are built)
    const hold = new THREE.Group(), stage = { add: o => hold.add(o), get background() { return scene.background; } };
    stream.hold(import('./hope-village.js').then(m => {
      const v = new m.HopeVillage(stage, W, models, neon);
      v.setQuality(q);
      return stream.built([hold]).then(() => (scene.add(hold), (village = v)));
    })).catch(lost('hope-village.js'));
  }
  if (W.hopeWall) {
    stream.hold(import('./hope-wall-view.js').then(m => m.hopeWallView(W, sim)).then(v => {
      for (const c in models) v.add(c, models[c]);
      return stream.built(v.things).then(() => (scene.add(v.root), glow.add(v.glow), (wall = v)));
    })).catch(lost('hope-wall-view.js'));
    if (alone) import('../shared/hope-guards.js').then(m => ((sim.guards = new m.Guards(sim)).on = true)).catch(lost('hope-guards.js'));
  }
  return {
    /** A class's model has come (late-models.js). */
    add(cls, g) {
      models[cls] = g;
      if (village) village.add(cls, g);
      if (wall) wall.add(cls, g);
    },
    /** The graphics preset (gfx.js). */
    setQuality(v) {
      q = v;
      if (village) village.setQuality(v);
    },
    update(dt, t, her, night) {
      if (village) village.update(dt, t, her, night);
      if (wall) wall.update(dt, t, her, night);
      if (infra) infra.update(dt, t, her, night);
    },
  };
}
