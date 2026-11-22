// The names over the dummies of the drill line (shared/island-drill.js W.drill): each its kind and its level, in the
// gold line under it, as over a portal (dungeon-scene.js nameSprite). They are the map's: built once, with the game.
import * as THREE from 'three';
import { nameSprite } from './dungeon-scene.js';
import { SPECIES } from '../shared/config/bestiary.js';

const OVER = 1.6; // m over the top of its head, its size's
const SIZE = 0.5; // times a portal's name (dungeon-scene.js): the dummies stand a few metres apart, their names must not run into each other

/** The names over the drill line's dummies, if the map has one. @param {THREE.Scene} scene @param W  the map */
export function buildDrillNames(scene, W) {
  if (!W.drill) return null;
  const group = new THREE.Group();
  group.name = 'drill-names';
  for (const d of W.drill.list) {
    const S = SPECIES[d.kind], s = nameSprite(S.name, d.lv);
    s.scale.multiplyScalar(SIZE * Math.max(1, d.k / 2)); // (the big dragon's, seen from afar, bigger)
    s.position.set(d.x, W.groundAt(d.x, d.z) + (S.h + (S.float || 0)) * d.k + OVER, d.z);
    group.add(s);
  }
  scene.add(group);
  return group;
}
