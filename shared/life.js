// Her health: the blows she takes, how it comes back, her fall and her rising where she came into the world (the
// square by the tower: map.js startOf), or, on a map with safe places, in the one nearest to where she fell (riseOf).
// Plain functions of the Sim, called by what hurts her (monsters.js) and once a step (Sim.step).
import { FIGHT } from './config/bestiary.js';
import { floorAt, freeSpot, riseOf } from './map.js';
import { fallCost } from './progress.js';

/**
 * A blow to her. Her armour takes its share; in the moments after she rose nothing hurts her. Returns what it took.
 * @param {import('./sim.js').Sim} sim @param {number} dmg
 * @param {boolean} [pvp]  another player's blow: a fall to it costs her no experience (progress.js fallCost)
 */
export function hurtHero(sim, dmg, pvp = false) {
  const h = sim.hero;
  if (h.dead || h.safe > 0 || h.dodge > 0 || h.aegis > 0) return 0; // (fallen; just risen; in a dash or a spell that carries her; the bot's shield)
  const miss = sim.loot.bonus.dodge;
  if (miss > 0 && sim.pet.luck() < miss / 100) return 0; // (her pet's gift: now and then a blow misses her)
  // (what her armour lets through meets the healer's shield first: a blow it takes whole is no blow to her)
  const through = dmg * (1 - Math.min(sim.loot.bonus.armor, FIGHT.armorMax) / 100), left = sim.healer.ward('hero', through);
  h.calm = 0;
  if (left <= 0 && through > 0) return 0;
  const took = Math.min(h.hp, left);
  h.hp -= took;
  h.hurt = FIGHT.flash;
  h.unseen = 0; // (a blow taken: the assassin is seen again)
  // (in the healer's sanctuary she does not fall; a pet with the skill for it keeps her on her feet, once in a long while)
  if (h.hp <= 0 && !sim.healer.keeps('hero') && !sim.pet.saves()) fall(sim, pvp);
  return took;
}

/** Health back to her, no more than she can have. */
export function healHero(sim, hp) {
  const h = sim.hero;
  if (!h.dead) h.hp = Math.min(sim.loot.hpMax, h.hp + hp);
}

// she has fallen: out of her car, lying where she was until she rises; a fall to a creature costs her experience
function fall(sim, pvp = false) {
  const h = sim.hero;
  h.hp = 0;
  h.dead = FIGHT.down;
  h.inCar = false;
  h.vx = h.vz = 0;
  h.swing = -1;
  sim.tell('died');
  if (!pvp) fallCost(sim);
}

// she rises, whole, where she came into the world (the island: in the safe place nearest to where she fell)
function rise(sim) {
  const h = sim.hero, W = sim.world, at = riseOf(W, h.x, h.z);
  const spot = freeSpot(W, at.x, at.z, h.r, W.surfaceAt(at.x, at.z)) || at;
  Object.assign(h, { x: spot.x, z: spot.z, yaw: at.yaw, vx: 0, vz: 0, vy: 0, air: false, dead: 0, hp: sim.loot.hpMax, safe: FIGHT.safe, calm: 0 });
  h.y = floorAt(W, h.x, h.z, W.surfaceAt(h.x, h.z));
  sim.tell('rose', { place: at.name });
}

/** One step of her health: lying, she waits to rise; left alone long enough, she heals. */
export function stepLife(sim, dt) {
  const h = sim.hero, B = sim.loot.bonus, max = sim.loot.hpMax;
  h.hurt = Math.max(0, h.hurt - dt);
  h.safe = Math.max(0, h.safe - dt);
  if (h.dead) {
    if ((h.dead -= dt) <= 0) rise(sim);
    return;
  }
  h.calm += dt;
  h.mendT = Math.max(0, h.mendT - dt);
  const back = B.regen + (h.calm > FIGHT.calm ? max * FIGHT.regen * (1 + B.rgK) : 0) + (h.mendT > 0 ? h.mend : 0);
  h.hp = Math.min(max, h.hp + back * dt);
}
