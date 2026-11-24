// The car's physics: an arcade model, one pure step. The engine of the game (the Fable core's).
//
// The idea, in three lines:
//   1. the engine and the brakes change the speed along the nose;
//   2. the front wheels turn the nose as a bicycle's would (the faster it rolls, the less they are allowed to turn);
//   3. the tyres pull the speed across the car to zero, but no harder than the grip. Ask a bend for more
//      (the handbrake cuts the grip) and what is left over is the slide: a drift, not a scripted one.
// A full tyre model (slip angles, weight on each wheel) would drive more truly and take ten times the tuning.
//
// It knows no world and no car of its own. The land it drives on answers three questions (Land), its numbers come as a
// Spec: ../car.js binds it to the map (../map.js) and to a car's type. So the engine can be read, and tested, alone.

/**
 * @typedef {Object} Car
 * @property {number} x
 * @property {number} z
 * @property {number} yaw  0: the nose along +z; it grows turning left
 * @property {number} y  its height: the land under it, or more in the air
 * @property {number} vy  how fast it rises: up a slope with the land, in the air by its flight
 * @property {boolean} air  off the ground: no engine, no steering, no grip until it lands
 * @property {number} vx  its speed over the ground, m/s
 * @property {number} vz
 * @property {number} steer  the front wheels' angle now, rad (left is +)
 * @property {number} spin  rad/s: the turning a blow gave it (the steering's own turning is not kept: it follows the wheels)
 * @property {number} [skid]  s its tyres are still loose after a blow: they hold across the car by Spec.skidGrip of their grip
 *
 * @typedef {{throttle:number, steer:number, handbrake:boolean}} Pedals  throttle and steer in -1..1
 *
 * @typedef {Object} Land  the world, as a car asks it
 * @property {(x:number, z:number, y:number) => number} landAt  the land's height here, for wheels at about y (a deck
 *   high over it is not its land)
 * @property {(ox:number, oz:number, x:number, z:number, y:number) => boolean} landWall  is the way from (ox, oz) to
 *   (x, z) at height y into a wall of the land: a sudden rise, not a slope
 * @property {(p:{x:number, z:number}, r:number, y?:number) => any} pushOut  moves the circle p out of the walls;
 *   truthy if it touched one. y: its height when it is in the air (what is lower is flown over)
 *
 * @typedef {Object} Spec  a car's numbers (../config/vehicles.js CORE_CAR has each with its unit and meaning)
 * @property {number} len
 * @property {number} width
 * @property {number} wheelbase
 * @property {number} maxSpeed
 * @property {number} maxReverse
 * @property {number} accel
 * @property {number} brake
 * @property {number} roll
 * @property {number} grip
 * @property {number} steerMax
 * @property {number} steerRate
 * @property {{grip:number, decel:number, turn:number}} handbrake
 * @property {number} bounce
 * @property {number} scrape
 * @property {number} hitSpin
 * @property {number} spinMax
 * @property {number} spinDamp
 * @property {number} spinStop
 * @property {number} gravity
 * @property {number} wall
 * @property {number} landSoft
 * @property {number} landLoss
 * @property {boolean} [rough]  the land is flat triangles with an edge every few metres (the game's map): an edge
 *   lifts the car only if gravity and its springs cannot bring it down in the time the edge takes to pass under it
 *   (stepCar, 4)
 * @property {number} [springs]  m/s²: on a rough land, how hard the springs push the wheels down after the ground
 * @property {number} [vyMax]  m/s: it leaves the ground no faster up than this
 * @property {number} [skidGrip]  the share of the grip across the car that is left while its tyres are loose (Car.skid)
 * @property {number} [skidSpinDamp]  a second: how fast a spin dies while they are loose (spinDamp when they hold)
 *
 * @typedef {{hit:{x:number, z:number} | null, v:number, land:number | undefined}} Blows  what a step did to it: the
 *   wall it hit (the way out of it) and its speed into that wall, m/s; after a flight, how fast it came into the ground
 */

/** @returns {Car} */
export const newCar = at => ({ x: at.x, z: at.z, yaw: at.yaw, y: at.y || 0, vy: 0, air: false, vx: 0, vz: 0, steer: 0, spin: 0 });

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const approach = (v, to, step) => (Math.abs(to - v) <= step ? to : v + Math.sign(to - v) * step);

/** Its speed along its nose, m/s (backwards is negative). */
export const forwardSpeed = c => c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw);

// The body against walls is three circles along the car: the nose, the middle, the tail. A circle against a box is a few
// lines and never fails; a turned box against a box is a page of code for a difference nobody sees at this size.
const BODIES = new WeakMap();
/**
 * The body's circles of a car of these numbers: their radius, and where each is along the nose, m from the middle
 * (crash.js meets cars by them).
 * @param {Spec} S @returns {{r:number, at:number[]}}
 */
export function body(S) {
  let b = BODIES.get(S);
  // (three circles, nose, middle and tail, for a car; as many as close its sides for a longer one: a bus's three would
  // leave gaps a car's nose goes through)
  if (!b) {
    const n = Math.max(3, Math.ceil((S.len - S.width) / S.width) + 1), end = S.len / 2 - S.width / 2;
    BODIES.set(S, (b = { r: S.width / 2, at: Array.from({ length: n }, (_, i) => end - (2 * end * i) / (n - 1)) }));
  }
  return b;
}

/** The three circles of its body, where they are now. @param {Car} c @param {Spec} S */
export function carCircles(c, S) {
  const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), B = body(S);
  return B.at.map(at => ({ x: c.x + sn * at, z: c.z + cs * at, r: B.r, at }));
}

const NEAR = 0.5; // m to each side: the land's tilt is measured over a metre
// How the land rises along its way where it has just come down (rise / run), looking back along its flight: a landing
// along a downslope is not a blow.
function climb(W, c) {
  const v = Math.hypot(c.vx, c.vz);
  if (v < 0.1) return 0;
  const back = 0.6;
  return (W.landAt(c.x, c.z, c.y) - W.landAt(c.x - (c.vx / v) * back, c.z - (c.vz / v) * back, c.y)) / back;
}
// the harder of two blows (either may be null)
const harder = (a, b) => (!a || (b && b.v > a.v) ? b : a);

/**
 * One step of a car. Returns what the step did to it (Blows), or nothing: no wall, no landing.
 * @param {Car} c @param {Pedals} p @param {Land} W @param {Spec} S @param {number} dt @returns {Blows | undefined}
 */
export function stepCar(c, p, W, S, dt) {
  if (c.air) return fly(c, W, S, dt);
  let sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
  let vf = c.vx * sn + c.vz * cs; // along the nose
  let vl = c.vx * cs - c.vz * sn; // to its left
  const ox = c.x, oz = c.z;

  // 0. the slope: gravity pulls it down the hill, along its nose and across it (across, the tyres hold it: step 3)
  // (how the land rises here, along x and along z: rise / run)
  const gx = (W.landAt(c.x + NEAR, c.z, c.y) - W.landAt(c.x - NEAR, c.z, c.y)) / (2 * NEAR);
  const gz = (W.landAt(c.x, c.z + NEAR, c.y) - W.landAt(c.x, c.z - NEAR, c.y)) / (2 * NEAR);
  const up = gx * sn + gz * cs, across = gx * cs - gz * sn;
  vf -= ((S.gravity * up) / Math.hypot(1, up)) * dt;
  vl -= ((S.gravity * across) / Math.hypot(1, across)) * dt;

  // 1. the engine and the brakes. The pedal against the way it rolls is the brake, as hard as it is pressed; once that
  // has stopped it, what is left of the step is the engine's. (A step that only braked left a car on a hill standing
  // for ever with the gas down: every step the slope rolled it back a little, and every step the gas only stopped that.)
  let left = dt; // s of this step the engine has
  if (p.throttle * vf < 0) {
    const brake = S.brake * Math.abs(p.throttle) * dt;
    left = Math.abs(vf) > brake ? 0 : dt * (1 - Math.abs(vf) / brake);
    vf = approach(vf, 0, brake);
  }
  if (p.throttle > 0) vf += S.accel * p.throttle * Math.max(0, 1 - vf / S.maxSpeed) * left;
  else if (p.throttle < 0) vf += S.accel * p.throttle * Math.max(0, 1 + vf / S.maxReverse) * left;
  else vf = approach(vf, 0, S.roll * dt);
  if (p.handbrake) vf = approach(vf, 0, S.handbrake.decel * dt);

  // 2. the steering: no more lock than the tyres can hold at this speed (a bend's pull is v²/R, R = wheelbase / tan(steer))
  const hold = Math.atan((S.wheelbase * S.grip) / Math.max(vf * vf, 1e-6));
  c.steer = approach(c.steer, clamp(p.steer, -1, 1) * Math.min(S.steerMax, hold), S.steerRate * dt);
  // (tyres loose after a blow — Car.skid — steer by as little as they hold: the wheel does not catch a spin at once)
  const loose = c.skid > 0 && S.skidGrip ? S.skidGrip : 1;
  const turn = (vf / S.wheelbase) * Math.tan(c.steer) * (p.handbrake ? S.handbrake.turn : 1) * loose;
  c.vx = vf * sn + vl * cs;
  c.vz = vf * cs - vl * sn;
  c.yaw += (turn + c.spin) * dt;
  // (the tyres stop a spin; loose after a blow — Car.skid — they stop it slowly: the car comes round)
  c.spin -= c.spin * Math.min(1, (c.skid > 0 && S.skidSpinDamp !== undefined ? S.skidSpinDamp : S.spinDamp) * dt);
  if (Math.abs(c.spin) < S.spinStop) c.spin = 0;

  // 3. the tyres: the nose has turned, the speed has not yet. What now points across the car is taken away, up to the grip
  // (a blow may have left them loose for a moment: Car.skid)
  let grip = p.handbrake ? S.handbrake.grip : S.grip;
  if (c.skid > 0) {
    if (S.skidGrip) grip = Math.min(grip, S.grip * S.skidGrip);
    c.skid = Math.max(0, c.skid - dt);
  }
  sn = Math.sin(c.yaw);
  cs = Math.cos(c.yaw);
  vf = c.vx * sn + c.vz * cs;
  vl = approach(c.vx * cs - c.vz * sn, 0, grip * dt);
  c.vx = vf * sn + vl * cs;
  c.vz = vf * cs - vl * sn;

  // its speed is along the ground: up a slope it covers less of the map (the rest of it goes up)
  const v = Math.hypot(c.vx, c.vz), level = v > 0.1 ? 1 / Math.hypot(1, (gx * c.vx + gz * c.vz) / v) : 1;
  const blow = move(c, W, S, c.vx * dt * level, c.vz * dt * level);

  // 4. the land under it. It stays on the ground while the ground is where its own fall would take it or higher; where
  // the ground drops away faster (the lip of a ramp, a hill's crest at speed) it is in the air, with the speed up it had.
  const vy = S.vyMax ? Math.min(c.vy, S.vyMax) : c.vy;
  const land = W.landAt(c.x, c.z, c.y), fall = c.y + vy * dt - (S.gravity * dt * dt) / 2;
  // (A rough land — Spec.rough — is flat triangles: at every edge the ground's rise changes at once. A car is long: an
  // edge passes under it in wheelbase / v seconds, and in that time gravity and its springs turn its way down by
  // (g + springs) × that much. An edge that asks for less does not lift it: its wheels follow the land, as a real
  // car's do. So slowly it drives over any ridge, and the faster it goes the gentler the crest it flies off. A smooth
  // land needs none of it.)
  const hug = S.rough && v > 0.1 ? (S.gravity + (S.springs || 0)) * (S.wheelbase / v) * dt : 0;
  if (land < fall - 1e-3 - hug) {
    c.air = true;
    c.y = fall;
    c.vy = vy - S.gravity * dt;
  } else {
    // (its speed up is the land's own rise under it this step; a step up it drove onto, the low end of a ramp's side,
    // is not a slope and throws it nowhere)
    const rise = land - c.y, run = Math.hypot(c.x - ox, c.z - oz);
    c.vy = rise > S.wall * run ? 0 : rise / dt;
    c.y = land;
  }
  return blow ? { hit: blow, v: blow.v, land: undefined } : undefined;
}

// In the air: the speed it left the ground with carries it, gravity pulls, the walls still stop it. No engine, no
// steering, no grip. It lands where the land comes up to it; a landing along a downslope is soft, a flat one from high
// up costs speed.
function fly(c, W, S, dt) {
  c.vy -= S.gravity * dt;
  c.y += c.vy * dt;
  c.yaw += c.spin * dt;
  const blow = move(c, W, S, c.vx * dt, c.vz * dt);
  const land = W.landAt(c.x, c.z, c.y);
  if (c.y > land) return blow ? { hit: blow, v: blow.v, land: undefined } : undefined;
  const along = climb(W, c) * Math.hypot(c.vx, c.vz), hard = along - c.vy; // how fast it comes INTO the ground (the ground itself falls away on a downslope)
  c.y = land;
  c.vy = along;
  c.air = false;
  if (hard > S.landSoft) {
    const keep = Math.max(0.5, 1 - (hard - S.landSoft) * S.landLoss);
    c.vx *= keep;
    c.vz *= keep;
  }
  return { hit: blow, v: blow ? blow.v : 0, land: hard };
}

// Its way of this step, (dx, dz), against the walls. A fast car goes it in pieces no longer than a circle of its body is
// across: in one piece it could come down past a thin wall, or with its middle beyond the wall's own middle, and the
// shortest way out would be through. (At 60 steps a second only a car over 58 m/s takes two pieces; at the server's 30
// every car over 29 m/s does.) The first blow ends the step's way: what is left of it was into the wall.
function move(c, W, S, dx, dz) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / body(S).r));
  for (let k = 0; k < n; k++) {
    const ox = c.x, oz = c.z;
    c.x += dx / n;
    c.z += dz / n;
    const blow = harder(hitWalls(c, W, S), landWalls(c, W, S, ox, oz));
    if (blow) return blow;
  }
  return null;
}

// A wall of the land: a sudden rise in its way (the side or the back of a ramp, Land.landWall). Tried at its middle,
// at the end it leads with and at both its sides; it is put back where it was and bounced off, as from a house.
function landWalls(c, W, S, ox, oz) {
  const mx = c.x - ox, mz = c.z - oz, m = Math.hypot(mx, mz);
  if (m < 1e-6) return null;
  const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), end = (S.len / 2 - 0.3) * Math.sign(mx * sn + mz * cs), side = S.width / 2 - 0.1;
  const wall = (dx, dz) => W.landWall(ox + dx, oz + dz, c.x + dx, c.z + dz, c.y);
  if (!wall(0, 0) && !wall(sn * end, cs * end) && !wall(cs * side, -sn * side) && !wall(-cs * side, sn * side)) return null;
  c.x = ox;
  c.z = oz;
  const into = (c.vx * mx + c.vz * mz) / m; // (its speed along the way it was going: all of that goes into the wall)
  c.vx -= ((1 + S.bounce) * into * mx) / m;
  c.vz -= ((1 + S.bounce) * into * mz) / m;
  return { x: -mx / m, z: -mz / m, v: Math.max(0, into) };
}

const P = { x: 0, z: 0 }; // a circle of the body, shown to the walls (one object for every step: no litter)
/**
 * Each circle is pushed out of the walls; the car goes with it and loses its speed into the wall. A blow on its nose or
 * tail also spins it, as a push off the middle of any body does: so a glancing blow straightens it along the wall
 * instead of pinning its nose there. Returns the hardest blow: the way out of that wall and the speed into it, or null.
 * @param {Car} c @param {Land} W @param {Spec} S
 */
export function hitWalls(c, W, S) {
  const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), B = body(S);
  let blow = null;
  for (const at of B.at) {
    // (where this circle is now: a circle before it may have moved the car already)
    const fx = c.x + sn * at, fz = c.z + cs * at;
    P.x = fx;
    P.z = fz;
    if (!W.pushOut(P, B.r, c.air ? c.y : undefined)) continue;
    const dx = P.x - fx, dz = P.z - fz, d = Math.hypot(dx, dz);
    if (d < 1e-9) continue;
    c.x += dx;
    c.z += dz;
    const nx = dx / d, nz = dz / d; // out of the wall
    const into = c.vx * nx + c.vz * nz;
    if (into < 0) {
      if (!blow || -into > blow.v) blow = { x: nx, z: nz, v: -into };
      // the wall pushes along n at a point `at` m up the nose; turning moves that point along (cos, -sin): the lever
      c.spin = clamp(c.spin - S.hitSpin * into * at * (nx * cs - nz * sn), -S.spinMax, S.spinMax);
      c.vx -= (1 + S.bounce) * into * nx;
      c.vz -= (1 + S.bounce) * into * nz;
      // the scrape: along the wall it loses a share of what the blow took
      const tx = -nz, tz = nx, along = c.vx * tx + c.vz * tz;
      const lost = Math.min(Math.abs(along), -into * S.scrape) * Math.sign(along);
      c.vx -= lost * tx;
      c.vz -= lost * tz;
    }
  }
  return blow;
}
