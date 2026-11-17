// What grows round her feet, on the page (the Sim's: shared/island-flora.js): flowers, clover, ferns, tall grass,
// bushes, pebbles, a field's wheat and a crop's plants. Drawn only near the camera, and thinner the further: each
// plant has its own reach (some are seen from the whole reach, some from a third of it) and sinks into the ground
// over the last part of it (zone-kit.js: no dots, nothing pops, the meadow thins out with the distance).
//   a kind      ONE instanced thing for all its plants round the camera (twenty kinds: twenty calls for the whole
//               near layer, whatever its squares), its instances written anew as the camera moves `move` m: of each
//               square in reach, the plants that are seen from that far (they lie in the order of their reach)
//   a square    its plants' places, once worked out (the height of the ground under each), are kept while it is near
// One material (the kit's, worded for plants: zone-kit.js), built with the game; the instanced things are in the
// scene from the frame the models have come, with no plant in them yet: no shader is built later. They throw no
// shadow (a meadow's flowers would be the dearest shadow of the picture) and take the shadows of what stands by.
import * as THREE from 'three';
import { FLORA } from '../shared/config/kits.js';
import { floraOf, FLORA_KINDS, FLORA_ALIAS } from '../shared/island-flora.js';
import { kitMaterial } from './zone-kit.js';

// (the picture's own numbers, not the game's)
// reach: m: how far the plants are drawn at the graphics' full grass (times its share: none where there is none);
// least: the share of the reach the shortest-lived plants are seen from; move: m the camera goes before the
// instances are written anew; most: plants of one kind drawn at once at most; cells: squares worked out in a frame
// at most; keep: squares kept; tint: a plant is this much darker .. lighter than its picture
export const FLORA_VIEW = { reach: 64, least: 0.3, move: 3, most: 7000, cells: 3, keep: 900, tint: [0.84, 1.1] };

export class IslandFlora {
  /** @param scene  the three.js scene @param W  the island @param kit  the kit's models (zone-kit.js loadKit) */
  constructor(scene, W, kit) {
    this.scene = scene;
    this.W = W;
    this.flora = W.dress ? floraOf(W) : null;
    this.root = new THREE.Group();
    this.root.name = 'island-flora';
    scene.add(this.root);
    this.fade = { value: new THREE.Vector4(FLORA_VIEW.reach, FLORA_VIEW.least, 0, 0) };
    this.mat = kitMaterial('flora', this.fade);
    this.reach = FLORA_VIEW.reach;
    /** A kind's instanced thing (by the kind's number), once its model has come. */
    this.kinds = [];
    this.cells = new Map(); // a square → its plants by kind: [{kind, n, m: places, o: their own numbers}]
    this.at = null; // where the camera was when the instances were last written
    this.stale = true;
    this.count = 0; // plants drawn now (for the tests and the probe)
    if (kit && this.flora) kit.ready.then(() => this.arrived(kit));
  }
  arrived(kit) {
    FLORA_KINDS.forEach((name, k) => {
      const S = kit.shapes.get(name), alias = !S && kit.shapes.get(FLORA_ALIAS[name]);
      if (!S && !alias) return;
      // (a kind drawn with another's model has a copy of it: its plants' own numbers are an attribute of the shape)
      const g = S ? S.near : alias.near.clone(), N = FLORA_VIEW.most, im = new THREE.InstancedMesh(g, this.mat, N);
      g.setAttribute('floraOwn', new THREE.InstancedBufferAttribute(new Float32Array(N), 1));
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3);
      im.count = 0;
      im.frustumCulled = false; // (they stand all round the camera)
      im.castShadow = false;
      im.receiveShadow = true;
      this.root.add(im);
      this.kinds[k] = im;
    });
    this.stale = true;
  }

  /** The graphics setting: how far the plants are drawn (as the grass: none on the lowest). */
  setQuality(q) {
    this.reach = q.grass > 0 ? FLORA_VIEW.reach * Math.min(1.25, 0.7 + 0.3 * q.grass) : 0;
    this.fade.value.x = Math.max(1, this.reach);
    this.stale = true;
  }

  // a square's plants as the instances' numbers, by kind, in the order of their reach
  made(ix, iz) {
    const c = this.flora.cell(ix, iz), W = this.W, by = [];
    if (c.n) {
      const n = new Int32Array(FLORA_KINDS.length);
      for (let i = 0; i < c.n; i++) n[c.kind[i]]++;
      const of = [];
      n.forEach((count, kind) => count && this.kinds[kind] && by.push((of[kind] = { kind, n: 0, m: new Float32Array(count * 16), c: new Float32Array(count * 3), o: new Float32Array(count) })));
      const T = FLORA_VIEW.tint;
      for (let i = 0; i < c.n; i++) {
        const K = of[c.kind[i]];
        if (!K) continue;
        const x = c.at[i * 4], z = c.at[i * 4 + 1], s = c.at[i * 4 + 2], yaw = c.at[i * 4 + 3], cs = Math.cos(yaw) * s, sn = Math.sin(yaw) * s, j = K.n * 16, own = c.own[i];
        K.m.set([cs, 0, -sn, 0, 0, s, 0, 0, sn, 0, cs, 0, x, W.groundAt(x, z) - 0.02, z, 1], j);
        const t = T[0] + (T[1] - T[0]) * ((own * 7.13) % 1);
        K.c.set([t, t, t], K.n * 3);
        K.o[K.n++] = own;
      }
    }
    return by;
  }

  /** Once a frame. @param eye  the camera's place */
  update(eye) {
    if (!this.kinds.length || !this.reach) {
      if (this.count) for (const im of this.kinds) if (im) im.count = 0;
      this.count = 0;
      return;
    }
    const V = FLORA_VIEW, C = FLORA.cell, R = this.reach;
    if (!this.stale && this.at && Math.hypot(eye.x - this.at.x, eye.z - this.at.z) < V.move) return;
    // the squares in reach, the nearest first: those not worked out yet, a few a frame (the rest next frame)
    const ci = Math.floor(eye.x / C), cj = Math.floor(eye.z / C), n = Math.ceil(R / C), near = [];
    for (let i = ci - n; i <= ci + n; i++)
      for (let j = cj - n; j <= cj + n; j++) {
        const d = Math.hypot(Math.max(0, i * C - eye.x, eye.x - (i + 1) * C), Math.max(0, j * C - eye.z, eye.z - (j + 1) * C));
        if (d < R) near.push({ i, j, d });
      }
    near.sort((p, q) => p.d - q.d);
    if (this.cells.size > V.keep) this.cells.clear();
    let fresh = 0, left = false;
    const fill = new Int32Array(FLORA_KINDS.length);
    for (const { i, j, d } of near) {
      const key = i * 8192 + j;
      let by = this.cells.get(key);
      if (!by) {
        if (fresh >= V.cells) {
          left = true;
          continue;
        }
        fresh++;
        this.cells.set(key, (by = this.made(i, j)));
      }
      // (of this square: the plants seen from as far as it is, and a step more)
      const least = Math.max(0, ((d - V.move) / R - V.least) / (1 - V.least));
      for (const K of by) {
        const im = this.kinds[K.kind];
        let count = K.n;
        if (least > 0) {
          // (their own numbers fall along the list: the first that is too small)
          let lo = 0, hi = K.n;
          while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (K.o[mid] >= least) lo = mid + 1;
            else hi = mid;
          }
          count = lo;
        }
        count = Math.min(count, V.most - fill[K.kind]);
        if (count <= 0) continue;
        const at = fill[K.kind];
        im.instanceMatrix.array.set(K.m.subarray(0, count * 16), at * 16);
        im.instanceColor.array.set(K.c.subarray(0, count * 3), at * 3);
        im.geometry.attributes.floraOwn.array.set(K.o.subarray(0, count), at);
        fill[K.kind] += count;
      }
    }
    this.count = 0;
    this.kinds.forEach((im, k) => {
      if (!im) return;
      im.count = fill[k];
      this.count += fill[k];
      for (const a of [im.instanceMatrix, im.instanceColor, im.geometry.attributes.floraOwn]) {
        // (only the plants that are drawn go to the video card, not the whole of the list's room)
        a.clearUpdateRanges();
        if (fill[k]) a.addUpdateRange(0, fill[k] * a.itemSize);
        a.needsUpdate = fill[k] > 0;
      }
    });
    this.at = { x: eye.x, z: eye.z };
    this.stale = left; // (squares still to be worked out: again next frame)
  }
}
