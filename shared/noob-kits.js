// What the trainee island's places wear (noob-island.js; the kits' own rules: island-kits.js Kit): the landing camp's
// tents and fire, the yard's fence and racks, a scarecrow on the meadow, a chest by an old wall, the glade's stones,
// the sign where she calls her car, the stronger ones' camp behind its stakes, the boss's ring of stones, the pier.
// Every thing is a thing of the island's kit (config/kits.js KITS.things): the page draws it as it draws the big
// island's (client/island-kits.js). Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { KITS } from './config/kits.js';
import { sin, cos, PI, TAU } from './worldgen/det.js';
import { quarterTo } from './island-places.js';
import { pier } from './island-kit-plans.js';

/**
 * Lays the trainee island's kits. @param env  the kits' world (island-kits.js) @param {Function} kit  a kit to be laid
 * @param {Record<string, {x:number, z:number, r:number, yaw:number}>} P  the places @param {{pier:any, chest:any}} laid  told back: the pier's seaward end, the chest
 */
export function layNoobKits(env, kit, P, laid) {
  let n = 0;
  // a kit at a place, its front the quarter nearest the place's look; put(kind, r, f, o): a thing r m to the PLACE's
  // right and f m ahead of its middle (the place looks any way; the kit's own frame is turned by quarters)
  const at = (key, kind) => {
    const p = P[key], k = kit(kind, p.x, p.z, quarterTo(sin(p.yaw), cos(p.yaw)), n++, { at: key, open: true });
    /** @returns {[number, number]} */
    const own = (r = 0, f = 0) => k.own(p.x - cos(p.yaw) * r + sin(p.yaw) * f, p.z + sin(p.yaw) * r + cos(p.yaw) * f);
    return {
      k,
      put: (thing, r, f, o = {}) => k.put(thing, ...own(r, f), { room: 0.2, ...(KITS.things[thing].w && !KITS.things[thing].sq ? {} : { face: own(0, 0) }), ...o }),
      disc: (ground, r, f, size) => k.disc(ground, ...own(r, f), size),
      ring: (thing, count, far, o = {}, from = 0, skip = (_a = 0, _i = 0) => false) => {
        for (let i = 0; i < count; i++) {
          const a = from + (i / count) * TAU;
          if (!skip(a, i)) k.put(thing, ...own(sin(a) * far, cos(a) * far), { room: 0.2, face: own(0, 0), ...o });
        }
      },
    };
  };

  // ---- the landing camp: she stands 6 m behind its fire, the tents behind her, the yard ahead
  {
    const c = at('camp', 'noob-camp');
    c.disc('trod', 0, 0, 13);
    c.disc('ash', 0, 0, 2);
    c.put('campfire', 0, 0, { lit: 1, s: 1.3 });
    c.put('tent-bell', -9, -11, { s: 1.15 });
    c.put('tent-a', 9.5, -10, { s: 1.2 });
    c.put('tent-a', -13, -2, { s: 1.1 });
    c.put('log', -2.6, 2.2);
    c.put('log', 2.8, 1.6);
    c.put('cauldron', 1.6, -1.6);
    c.put('crate', -6.5, -5.5);
    c.put('crate', -7.4, -4.6, { s: 0.8 });
    c.put('barrel', -5.6, -6.6);
    c.put('barrel-apples', 12, -5);
    c.put('bag', 11, -6.4);
    c.put('banner', -4.5, 9);
    c.put('banner', 4.5, 9);
    c.put('rowboat', -3, -19, { low: 0.08 });
    c.put('rowboat', 4, -21, { low: 0.08 });
    c.put('signpost', 6, 11);
    c.put('woodpile', 12.5, 1.5);
    c.k.commit();
  }
  // ---- the training yard: trodden ground inside a fence, open towards the camp and towards the island
  {
    const c = at('yard', 'noob-yard'), k = c.k, half = 13;
    c.disc('trod', 0, 0, 15);
    for (const [a0, b0, a1, b1] of [[-half, -half, half, -half], [-half, half, half, half], [-half, -half, -half, half], [half, -half, half, half]]) k.fence(a0, b0, a1, b1, [[half - 4, half + 4]]);
    c.put('weapons', -10.5, 9);
    c.put('weapons', -10.5, 7);
    c.put('shield', -9, 10);
    c.put('dummy', 9, 8, { s: 1.2 });
    c.put('dummy', 10.5, 5, { s: 1.2 });
    c.put('bench', 10.5, -8);
    c.put('banner', -11.5, -11.5);
    c.put('banner', 11.5, -11.5);
    c.put('crate', -10, -9);
    c.put('barrel', -8.8, -10.2);
    c.put('hay-bale', 9, -10);
    c.put('hay-bale', 10.2, -9.2);
    k.commit();
  }
  // ---- the meadow of the weak ones: a scarecrow in the flowers
  {
    const c = at('meadow', 'noob-meadow');
    c.disc('bloom', 0, 0, 30);
    c.disc('lush', 12, 8, 14);
    c.put('scarecrow', 0, 0);
    c.put('hay-bale', 3, 2);
    c.put('hay-bale', -2.5, 3.2);
    c.put('boulder', -9, -6);
    c.k.commit();
  }
  // ---- the chest: by an old wall, among bones
  {
    const c = at('chest', 'noob-chest');
    c.disc('earth', 0, 0, 7);
    c.put('wall-ruin', 0, -3.2);
    c.put('wall-ruin', -5.4, -1.2, { turn: 1 });
    c.put('bones', 2.4, 1.2);
    c.put('bones', -2, 2.6, { s: 0.8 });
    c.put('cairn', 4.6, -2.4);
    c.put('vase', -3.4, -2.2);
    c.k.commit();
    laid.chest = { x: P.chest.x, z: P.chest.z }; // (the chest itself is the lessons': client/noob-view.js draws it, closed or open)
  }
  // ---- the glade of the ones to tame: old stones and a fallen log
  {
    const c = at('glade', 'noob-glade');
    c.disc('glade', 0, 0, 24);
    c.ring('menhir', 5, 5.5, { s: 1.1 }, 0.3, (a, i) => i === 2);
    c.put('log', 2, -1);
    c.put('totem', 0, 0);
    c.k.commit();
  }
  // ---- where she calls her car: a sign and a lamp by the ring road
  {
    const c = at('garage', 'noob-garage');
    c.disc('trod', 0, 0, 8);
    c.put('signpost', -3, 2);
    c.put('lamp-post', 3, 2);
    c.put('bench', 0, -5);
    c.put('barrel', 4.5, -3);
    c.put('crate', 5.4, -2);
    c.k.commit();
  }
  // ---- the stronger ones' camp: tents round a fire behind stakes, open towards the road
  {
    const c = at('den', 'noob-den');
    c.disc('trod', 0, 0, 17);
    c.disc('ash', 0, 0, 2.3);
    c.put('campfire', 0, 0, { lit: 1, s: 1.5 });
    c.ring('tent-a', 5, 22, { s: 1.2 }, PI / 5, (a, i) => i === 2);
    c.put('tent-bell', 0, -24, { s: 1.2 });
    c.ring('totem', 2, 6, {}, PI / 2);
    c.ring('stakes', 26, 30, {}, 0, a => Math.abs(a - PI) > 2.6 || cos(a * 3) < -0.6);
    c.put('weapons', 4, -4);
    c.put('bones', -4, 3);
    c.put('cauldron', 2.2, 1.4);
    c.put('crate', -5, -5);
    c.put('barrel', -6, -4);
    c.k.commit();
  }
  // ---- the boss's place on the hill: a ring of standing stones
  {
    const c = at('boss', 'noob-boss');
    c.disc('ash', 0, 0, 9);
    c.ring('menhir', 9, 15, { s: 1.5 }, 0.2, (a, i) => i === 0);
    c.put('slab', 0, -11);
    c.put('bones', 3, 4);
    c.put('bones', -4, -2, { s: 1.2 });
    c.put('cairn', -8, 9);
    c.k.commit();
  }
  // ---- the pier (the big island's own: island-kit-plans.js): its deck out into the sea, a path to the ring road's side
  const set = pier(env, (kind, x, z, q, m, o) => kit(kind, x, z, q, n++, o), { x: P.pier.x, z: P.pier.z, r: 0, key: 'pier' }, 1);
  if (set) {
    const q = set.q, fx = [0, 1, 0, -1][q], fz = [1, 0, -1, 0][q], half = KITS.things.pier.w[1];
    laid.pier = { x: set.x + fx * half, z: set.z + fz * half, yaw: (q * PI) / 2, mid: { x: set.x, z: set.z }, half, wide: KITS.things.pier.w[0] };
  }
}
