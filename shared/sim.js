// The game itself: the map, the hero, the cars, the dummies, and one fixed step that moves them.
// It knows nothing of the page (no DOM, no three.js) and uses no clock and no Math.random: the same inputs give the
// same game, in the browser and in Node. That is why it can be tested without a browser (tools/sim-test.js), and why
// a server can later run this very file and the page predict with it.
import { Peds } from './peds.js';
import { Trams } from './trams.js';
import { Station } from './station.js';
import { TICK, HERO, SLASH, DUMMY, SEAT, MASS, CRASH } from './config/core.js';
import { CAR_SHAPE } from './config/vehicles.js';
import { floorAt, footWall, isFree, outOfCircle, pushOut, startOf, carStartOf } from './map.js';
import { buildIsland } from './island.js';
import { newHero, stepHero, turnTo } from './hero.js';
import { newCar, stepCar, carCircles, hitWalls, specOf } from './car.js';
import { carsMeet } from './crash.js';
import { driverPedals, letGo, streetLife, parkedLife } from './traffic.js';
import { roadsOf } from './roads.js';
import { Police } from './police.js';
import { Monsters } from './monsters.js';
import { Pet } from './pet.js';
import { Raid } from './raid.js';
import { RoadEvents } from './road-events.js';
import { Quests } from './quests.js';
import { Noob } from './noob.js';
import { Waystones } from './waystones.js';
import { DailyFight } from './daily-fight.js';
import { Loot } from './loot.js';
import { Drops } from './drops.js';
import { Chests } from './chests.js';
import { Book } from './book.js';
import { stepLife } from './life.js';
import { stepSpells } from './spells.js';
import { closeIn } from './close-in.js';
import { chooseWay } from './spec.js';
import { dive, landed } from './aerial.js';
import { Archer } from './archer.js';
import { Assassin } from './assassin.js';
import { Healer } from './healer.js';
import { Warlock } from './warlock.js';
import { Dungeons } from './dungeons.js';
import { Shops } from './shops.js';
import { UnderWays } from './under-ways.js';
import { MetroRide } from './metro-ride.js';
import { Garage } from './garage.js';
import { FieldBosses } from './field-bosses.js';
import { keepSafe } from './hope-wall.js';

/**
 * What the player asks for in one step. The page fills all of it from the same keys; the Sim reads the part that fits
 * (on foot: mx, mz, run, jump, attack, aim; at the wheel: throttle, steer, handbrake).
 * @typedef {Object} Input
 * @property {number} mx  where to walk, in the world (any length; 0, 0: stand)
 * @property {number} mz
 * @property {boolean} run
 * @property {boolean} jump
 * @property {boolean} attack
 * @property {number} aim  the yaw the camera looks along
 * @property {number} tilt  the slope of her aim, rad up from level (down: below 0): from her chest to the point the middle of the screen looks at (the page's: client/aim.js); only her arrows fly by it (archer.js)
 * @property {boolean} use  F: into the car, out of it
 * @property {number} throttle  -1..1
 * @property {number} steer  -1..1, left is +
 * @property {boolean} handbrake
 * @property {boolean} dash  Q: a dash the way she goes (spells.js)
 * @property {number} roll  Ctrl with A or D: a roll to her left (1) or her right (-1), across her aim; 0: none (spells.js)
 * @property {string | null} spell  the spell of her class she casts in this step (config/classes.js CLASSES: the right button, E, R, 1 to 4)
 * @property {boolean} swap  C: her car is called to her side (garage.js), alone and online
 * @property {boolean} tame  T: the taming cast at the creature by her she holds a card of (pet.js)
 * @property {boolean} [pvp]  P: online, her PvP on, or off after a wait (rivals.js stepPvp); alone it does nothing
 * @property {{x:number, y:number, z:number, dx:number, dy:number, dz:number} | null} order  Ctrl + click: her order to the pet, as the ray from the camera through the middle of the screen (from where, and its way, a unit)
 * @property {{do:BagDo, i:number} | null} [bag]  what she asks of her bag in this step (the bag's window, I, and the smith's: loot.js act)
 * @property {string | null} [spec]  her answer to the elder at the change of class: the way she chooses (spec.js chooseWay)
 * @property {string | null} [daily]  her choice at the challenge stone: the boss she fights today (daily-fight.js start)
 *
 * @typedef {'wear' | 'off' | 'drop' | 'dropWorn' | 'enchant' | 'enchantWorn' | 'salvage' | 'salvageUnder' | 'lock' | 'way'} BagDo  what she asks of her bag (loot.js act), or of a waystone ('way': waystones.js)
 * @typedef {{x:number, y:number, z:number, hp:number, hit:number, down:number, dir:number}} Dummy
 *   hit: s it still shows a blow; down: s it still lies (0: it stands); dir: the yaw it fell along
 */

/** @type {Input} */
export const NO_INPUT = Object.freeze({ mx: 0, mz: 0, run: false, jump: false, attack: false, aim: 0, tilt: 0, use: false, throttle: 0, steer: 0, handbrake: false, dash: false, roll: 0, spell: null, swap: false, tame: false, order: null, bag: null, spec: null, daily: null });
const PARKED = Object.freeze({ throttle: 0, steer: 0, handbrake: true }); // nobody at the wheel: the handbrake is on

export class Sim {
  /**
   * @param {ReturnType<typeof buildIsland> | ReturnType<typeof import('./old-map.js').buildMap>} [world]  the map (island.js
   * loadMap: the island, unless another is given). It is only read: several games may share one (the tests do)
   */
  constructor(world = buildIsland()) {
    this.world = world;
    const W = world, at = startOf(W);
    this.hero = newHero({ x: at.x, z: at.z, yaw: at.yaw, y: W.surfaceAt(at.x, at.z) });
    this.nextId = 1; // a car keeps its number for life (the page knows a car by it)
    /** Every car of the world: the ones standing about the map, and the ones of the street round her. @type {import('./car.js').Car[]} */
    this.cars = [];
    // (her own car is the map's starter car, put where she starts; the map itself is only read)
    for (const p of W.cars) if (MASS[p.type]) this.addCar(p.starter ? { ...p, ...carStartOf(W) } : p).hers = !!p.starter;
    /** The car she drives, or drove last (at the start: the one that waits for her). @type {import('./car.js').Car} */
    this.car = this.cars.find(c => c.hers);
    /** The cars that moved in this step. @type {Set<import('./car.js').Car>} */
    this.awake = new Set();
    /** The junctions taken: a junction's number → the number of the car that has it. @type {Map<number, number>} */
    this.crossings = new Map();
    this.life = 0; // s until the street is looked over again (traffic.js streetLife)
    this.police = new Police(this); // her stars and the cars that are after her
    /** What has happened to her of late, for the page to tell: its kind, its number, the step, and what it was about. @type {{kind:string, n:number, tick:number, [more:string]:any}[]} */
    this.events = [];
    this.told = 0; // how many events there have been
    this.loot = new Loot(this); // her cards, what she wears and what she carries
    this.drops = new Drops(this); // what kills left on the ground (the game alone)
    this.chests = new Chests(this); // the chests lying about the island, and which of them she has opened (chests.js)
    this.book = new Book(this); // the bestiary: of each kind, how many she has seen, felled, tamed
    this.monsters = new Monsters(this); // the creatures round the cities
    this.pet = new Pet(this); // the taming, and her pet
    this.raid = new Raid(this); // the invasions of the cities
    this.bosses = new FieldBosses(this); // the field bosses that roam the island's lands (the game alone: the page sets `on`)
    /** The gate's defenders of the walled town (hope-guards.js): the page's game alone fetches them; null: nobody fights there. @type {import('./hope-guards.js').Guards | null} */
    this.guards = null;
    this.peace = true; // inside a walled town nothing goes for her (hope-wall.js keepSafe); off: a test of a fight by a house of the town
    this.roadEvents = new RoadEvents(this); // the small happenings by the first zone's roads (the game alone: the page sets `on`)
    /** What rises in the cemetery by night (graves.js): the page's game alone fetches it, as the defenders. @type {import('./graves.js').Graves | null} */
    this.graves = null;
    this.quests = new Quests(this); // her tasks (quests.js): only where her level counts
    this.noob = new Noob(this); // the lessons of the trainee island (noob.js): only on its map
    this.daily = new DailyFight(this); // the daily boss challenge: her record, her fight in her arena (daily-fight.js)
    this.stones = new Waystones(this); // the towns she has found, their stones, the place her record keeps (waystones.js)
    /** The classes she may be (classes.js openClasses); null: every one. @type {(keyof typeof import('./config/classes.js').CLASSES)[] | null} */
    this.classes = null;
    /** Her level counts (progress.js): kills give experience, a fall costs some, her level opens spells and tiers of creatures. The page's game and every game online; off: every spell and tier, nothing earned (the older tests). */
    this.levels = false;
    /** Her car, which C calls to her side: alone the one that waited for her at the start, online one of her own; and online the other players' cars in her game (garage.js). @type {Garage} */
    this.garage = new Garage(this);
    this.archer = new Archer(this); // what the archer's bow and spells put into the world: arrows, traps, rains
    this.assassin = new Assassin(this); // the assassin's daggers, and what her spells put into the world: smoke, the mark of death
    this.healer = new Healer(this); // the healer's bolts, and what she lays on her friends: renewals, shields, the sanctuary
    this.warlock = new Warlock(this); // the warlock's bolts, her curses on the creatures, the thread of her leech, her rune
    this.dungeons = new Dungeons(this); // their portals and their seals (their creatures are the monsters')
    this.shops = new Shops(this); // the shops' doors in Warsaw and the room they lead into (shops.js)
    this.station = new Station(this); // the Central station's doors, its hall and its way down to the trains (station.js)
    this.underWays = new UnderWays(this); // down into a city's underground and up (under-ways.js)
    this.metro = new MetroRide(this); // a ride in the metro to the next station (metro-ride.js)
    this.peds = new Peds(this); // the people of a real city's streets round her (peds.js)
    this.trams = new Trams(this); // the trams of a real city round her, where its timetable has them (trams.js)
    this.seed = (W.seed ^ 0x9e3779b9) >>> 0; // where the game's own random numbers are (random())
    // the dummies: by the start, on her right (none where the map's start says so: the mine's, mine-map.js)
    const right = { x: -Math.cos(at.yaw), z: Math.sin(at.yaw) }, ahead = { x: Math.sin(at.yaw), z: Math.cos(at.yaw) };
    /** @type {Dummy[]} */
    this.dummies = /** @type {any} */ (at).dummies === false ? [] : (/** @type {any} */ (at).dummies || DUMMY.at).map(([r, a]) => {
      const x = at.x + right.x * r + ahead.x * a, z = at.z + right.z * r + ahead.z * a;
      return { x, y: W.surfaceAt(x, z), z, hp: DUMMY.hp, hit: 0, down: 0, dir: 0 };
    });
    roadsOf(W); // (the roads' junctions are found now, once for a map, not in the first step: that was a quarter of a second of a frozen picture as she set off)
    parkedLife(this); // (the cars parked round where she starts: there before the first step, not made in it)
    this.tick = 0;
  }

  /** The next of the game's own random numbers, 0..1 (mulberry32): the same in every run. */
  random() {
    this.seed = (this.seed + 0x6d2b79f5) >>> 0;
    let t = this.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Something has happened that the page is to tell her (the last forty are kept). */
  tell(kind, more = {}) {
    this.events.push({ kind, n: ++this.told, tick: this.tick, ...more });
    if (this.events.length > 40) this.events.shift();
  }

  /** One more car in the world, standing on the ground. @param {{x:number, z:number, yaw:number, type:string, color:number}} at */
  addCar(at) {
    const c = newCar(at, this.nextId++, this.world);
    this.cars.push(c);
    return c;
  }

  /** One step of dt seconds (the game always steps by TICK). @param {Input} inp */
  step(inp, dt = TICK) {
    const h = this.hero, was = { x: h.x, y: h.y, z: h.z };
    if (h.dead || this.metro.step(dt)) inp = NO_INPUT; // (she lies, fallen, or rides the metro: nothing she asks for is done)
    if (inp.use && !this.quests.use() && !this.noob.use() && !this.daily.use() && !this.drops.pick() && !this.chests.use() && !this.dungeons.use() && !this.shops.use() && !this.station.use() && !this.underWays.use() && !this.metro.use() && !(this.canUse() !== 'enter' && this.stones.use())) this.useCar(); // (F: a person or a task's thing by her first, quests.js; then a drop; then a chest; then a portal to the other map; then a shop's door; then the station's; then the underground's; then a train; then a waystone's board, unless a car stands in her reach; then her car)
    if (inp.bag) inp.bag.do === 'way' ? this.stones.go(inp.bag.i) : this.loot.act(inp.bag);
    if (inp.spec) chooseWay(this, inp.spec); // (her way, chosen at the elder: spec.js)
    if (inp.daily) this.daily.start(inp.daily); // (the boss of the day, chosen at the stone)
    if (inp.swap) this.garage.call(inp.aim); // (C: her car, by her side)
    stepSpells(this, inp, dt);
    streetLife(this, dt);
    this.moveCars(h.inCar ? inp : null, dt);
    if (h.inCar) {
      const c = this.car;
      h.x = c.x; // (she rides: the camera and the next step out find her where the car is)
      h.y = c.y;
      h.z = c.z;
      h.yaw = c.yaw;
    } else {
      // (the blade has landed, or the arrow leaves the bow, or a dagger has landed, or a bolt leaves her hand: of light, of shadow)
      // (her blow begun as she falls is a plunge, every class's: it lands with her; aerial.js)
      if (stepHero(h, dive(this, inp) ? { ...inp, attack: false } : inp, this.world, dt)) h.cls === 'archer' ? this.archer.loose('arrow') : h.cls === 'assassin' ? this.assassin.stab() : h.cls === 'healer' ? this.healer.bolt() : h.cls === 'warlock' ? this.warlock.shade() : this.cut();
      closeIn(this); // (her cut just begun steps her to the creature before her)
      landed(this);
      this.keepOff(h);
    }
    this.dungeons.step(was); // (a seal holds her back; a portal she stepped into takes her through)
    this.police.step(dt);
    stepLife(this, dt);
    keepSafe(this); // (after her life's step, before the creatures: inside the town's wall nothing goes for her, hope-wall.js)
    if (this.guards) this.guards.step(dt);
    this.bosses.step(dt); // (before the creatures: who of the bosses is one of them in this step)
    this.monsters.step(dt);
    this.drops.step();
    this.chests.step();
    this.book.step();
    this.archer.step(dt);
    this.assassin.step(dt);
    this.healer.step(dt);
    this.warlock.step(dt);
    this.pet.step(inp, dt);
    this.raid.step(dt);
    this.roadEvents.step();
    if (this.graves) this.graves.step();
    this.quests.step();
    this.noob.step();
    this.daily.step(dt);
    this.stones.step();
    this.stepDummies(dt);
    this.trams.step(); // (after the cars: a tram pushes them out of its way)
    this.peds.step(dt); // (after the cars, the trams and the blows of the step: what they did to the people)
    this.tick++;
  }

  /** @param {import('./car.js').Pedals | null} hers  her pedals; null: she is not at the wheel */
  moveCars(hers, dt) {
    this.awake.clear();
    for (const c of this.cars) {
      const pedals = c === this.car && hers ? hers : c.theirs ? c.pedals : !c.driver ? null : c.cop ? this.police.pedals(c, dt) : driverPedals(this, c, dt);
      // (a car at rest with nobody in it stays as it is: nothing to work out. Most of the map's cars are such)
      if (!pedals && !c.vx && !c.vz && !c.spin && !c.air) continue;
      stepCar(c, pedals || PARKED, this.world, dt);
      this.awake.add(c);
    }
    for (const c of carsMeet(this.cars, this.awake, (a, b, v, va, vb) => (a.theirs || b.theirs ? this.garage.met(a, b) : this.police.met(a, b, v, va, vb)))) hitWalls(c, this.world);
  }

  // Is a car's body where she is, by height? (On the bridge over it, or under the bridge it is on, she does not touch it.)
  level(c, h) {
    return h.y < c.y + CAR_SHAPE.roof && h.y + HERO.h > c.y;
  }

  // she cannot stand inside a car, a standing dummy or a creature (then the walls again: a push may have put her into one)
  keepOff(h) {
    const ox = h.x, oz = h.z;
    let pushed = false;
    for (const c of this.cars) {
      if (Math.abs(c.x - h.x) > CRASH.near || Math.abs(c.z - h.z) > CRASH.near || !this.level(c, h)) continue;
      for (const k of carCircles(c)) if (outOfCircle(h, HERO.r, k, k.r)) pushed = true;
    }
    for (const d of this.dummies) if (!d.down && outOfCircle(h, HERO.r, d, DUMMY.r)) pushed = true;
    // (carried by a dash or the lunge she goes through the creatures: a crowd does not hold her, the lunge cuts all by her way)
    for (const m of this.monsters.near) if (!h.rush && !m.dead && Math.abs(m.y - h.y) < HERO.h && outOfCircle(h, HERO.r, m, m.r)) pushed = true;
    if (!pushed) return;
    pushOut(this.world, h, HERO.r, h.y);
    if (footWall(this.world, ox, oz, h.x, h.z, h.y, h.air)) (h.x = ox), (h.z = oz); // (never up a wall of the land)
  }

  // the car nearest to her within reach of F, slow enough to get into: the car, or null
  carInReach() {
    const h = this.hero;
    let best = null, bd = SEAT.enterR;
    for (const c of this.cars) {
      const d = Math.hypot(h.x - c.x, h.z - c.z);
      // (not a police car that is after her: its crew is in it; not another player's)
      if (d < bd && !c.cop && !c.theirs && Math.abs(c.y - h.y) < SEAT.level && Math.hypot(c.vx, c.vz) < SEAT.exitSpeed) (bd = d), (best = c);
    }
    return best;
  }

  /** May F do something now? The page shows the hint by it. @returns {'enter' | 'exit' | null} */
  canUse() {
    const { hero: h, car: c } = this;
    if (h.inCar) return Math.hypot(c.vx, c.vz) < SEAT.exitSpeed ? 'exit' : null;
    return !h.air && this.carInReach() ? 'enter' : null;
  }

  useCar() {
    const { hero: h, world: W } = this;
    const can = this.canUse();
    if (can === 'enter') {
      const c = (this.car = this.carInReach());
      if (c.driver) {
        // its driver is out, the car is hers: a crime
        letGo(this, c);
        c.driver = null;
        c.patrol = false;
        this.police.crime('jack');
      }
      h.inCar = true;
      h.vx = h.vz = 0;
      h.swing = -1;
    } else if (can === 'exit') {
      const c = this.car, S = specOf(c);
      // out by the driver's door; a wall there: the other door, then behind, then in front; no room at all: she stays in
      const side = S.width / 2 + HERO.r + SEAT.doorGap, end = S.len / 2 + HERO.r + SEAT.doorGap;
      const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
      const spots = [[cs * side, -sn * side], [-cs * side, sn * side], [-sn * end, -cs * end], [sn * end, cs * end]];
      const clear = (x, z, o, r) => Math.hypot(x - o.x, z - o.z) > HERO.r + r;
      const spot = spots.find(([dx, dz]) => {
        const x = c.x + dx, z = c.z + dz;
        // (a floor at the car's own level: not past the edge of a bridge, not up a ledge)
        if (Math.abs(floorAt(W, x, z, c.y) - c.y) > SEAT.level || !isFree(W, x, z, HERO.r, c.y)) return false;
        if (!this.dummies.every(d => d.down || clear(x, z, d, DUMMY.r))) return false;
        return this.cars.every(o => o === c || Math.abs(o.x - x) > CRASH.near || Math.abs(o.z - z) > CRASH.near || carCircles(o).every(k => clear(x, z, k, k.r)));
      });
      if (!spot) return;
      h.inCar = false;
      h.x = c.x + spot[0];
      h.z = c.z + spot[1];
      h.y = floorAt(W, h.x, h.z, c.y);
      h.vy = 0;
      h.air = false;
    }
  }

  // the blade has landed: every creature and every standing dummy within its reach and its arc takes the blow
  cut() {
    const h = this.hero;
    this.monsters.cut();
    for (const d of this.dummies) {
      if (d.down) continue;
      const dx = d.x - h.x, dz = d.z - h.z;
      if (Math.hypot(dx, dz) > SLASH.range * SLASH.reach[h.combo] + DUMMY.r || Math.abs(turnTo(h.yaw, Math.atan2(dx, dz))) > SLASH.arc) continue;
      d.hp -= SLASH.dmg * SLASH.dmgK[h.combo];
      d.hit = DUMMY.flash;
      if (d.hp <= 0) this.fell(d, h.yaw);
    }
  }

  fell(d, dir) {
    d.down = DUMMY.respawn;
    d.dir = dir;
  }

  stepDummies(dt) {
    const by = (c, d) => Math.abs(c.x - d.x) < CRASH.near && Math.abs(c.z - d.z) < CRASH.near && Math.abs(c.y - d.y) < CRASH.over;
    const over = (c, d) => carCircles(c).some(k => Math.hypot(k.x - d.x, k.z - d.z) < k.r + DUMMY.r);
    for (const d of this.dummies) {
      d.hit = Math.max(0, d.hit - dt);
      if (d.down) {
        d.down = Math.max(0, d.down - dt);
        // it stands up again, whole, once nothing is over its place
        if (!d.down) {
          const busy = this.cars.some(c => by(c, d) && over(c, d)) || (!this.hero.inCar && Math.hypot(this.hero.x - d.x, this.hero.z - d.z) < HERO.r + DUMMY.r);
          if (busy) d.down = dt;
          else d.hp = DUMMY.hp;
        }
      } else {
        // run over by a car that rolls: it falls the way the car went
        for (const c of this.awake) if (Math.hypot(c.vx, c.vz) > 0.5 && by(c, d) && over(c, d)) this.fell(d, Math.atan2(c.vx, c.vz));
      }
    }
  }
}
