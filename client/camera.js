// The follow camera: the mouse turns it round the hero or the car, it stays out of walls, and behind a moving car
// it comes round by itself.
import { turnTo } from '../shared/hero.js';

export const CAM = {
  sens: 0.0022, // rad for a pixel of the mouse
  pitch: { min: -0.45, max: 1.2, rest: 0.2 }, // rad down from level: its limits; where it settles behind a moving car
  foot: { dist: 6, lift: 2, fov: 62 }, // m behind her, m over her feet it looks at, degrees
  // behind the car: perSpeed m further for each m/s, the view fovPerSpeed degrees wider (fovMax at most); it comes round
  // behind the car at `turn` a second once the mouse has been still for `hold` s and the car goes forward faster than `from` m/s
  car: { dist: 6.4, perSpeed: 0.05, lift: 1.45, fov: 62, fovPerSpeed: 0.45, fovMax: 84, turn: 3.5, hold: 1.2, from: 2 },
  ease: { out: 5, fov: 4, swap: 8 }, // a second: moving back out from a wall, the view's width, from her to the car and back
  wall: 0.35, // m kept between the camera and a wall
  step: 0.5, // m: the way back from her is tried for walls this often
  stepUnder: 0.1, // m: so often under the land (the underground's walls are 0.3 m thick: tried every 0.5 m, one was stepped over)
  near: 0.9, // m: never closer to what it looks at, unless a wall is nearer still: then `face` m before the wall's face
  face: 0.05,
  floor: 0.6, // m over the ground at least
  jump: 20, // m: the point it looks at moved further than this at once (a new place): there at once, no glide
};

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
/** How much of the way to go in dt at `rate` a second: the same motion at 60 and at 144 frames. */
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

/**
 * How far back from `from` along the unit vector `back` the way is free of walls, `max` at most. The way is tried
 * every CAM.step m (a thing the way passes over is not a wall: a point is asked with its height); where a wall is
 * met, the place of its face is then halved in on. (The last free half metre alone made the camera hop: turning
 * beside a wall, its distance changed half a metre at a time.)
 */
export function freeBehind(W, from, back, max) {
  const under = !!(W.underAt && W.underAt(from.x, from.z, from.y)); // (under the land only what was dug stops it: grid.js)
  const hit = s => W.col.blocked(from.x + back.x * s, from.z + back.z * s, true, from.y + back.y * s, under);
  const step = under ? CAM.stepUnder : CAM.step;
  for (let s = step; s < max + step; s += step) {
    const far = Math.min(s, max);
    if (!hit(far)) continue;
    let free = s - step, wall = far;
    for (let k = 0; k < 6; k++) {
      const mid = (free + wall) / 2;
      if (hit(mid)) wall = mid;
      else free = mid;
    }
    return free;
  }
  return max;
}

/**
 * How far back from `from` the camera stands, wanting `want` m: CAM.wall short of the first wall, and no nearer than
 * CAM.near; but never past the wall's face (her back to a wall, or hanging on one with the camera turned to it: the
 * nearest it may come would be inside the wall, so it stands just before the face).
 */
export function standBack(W, from, back, want) {
  const way = freeBehind(W, from, back, want + CAM.wall);
  return Math.max(0, Math.min(CAM.near, way - CAM.face), way - CAM.wall);
}

export class FollowCam {
  /** @param {import('three').PerspectiveCamera} camera @param W  the map */
  constructor(camera, W, yaw) {
    this.camera = camera;
    this.W = W;
    this.yaw = yaw; // where it looks, as a hero's yaw: 0 along +z, growing to the left
    this.pitch = CAM.pitch.rest;
    this.dist = CAM.foot.dist;
    this.fov = CAM.foot.fov;
    this.still = 0; // s since the mouse moved
    this.wasCar = false;
    this.fresh = true; // nothing to glide from yet
    this.shift = { x: 0, y: 0, z: 0 }; // what is left of the jump from her to the car (it fades, so the view glides)
    this.at = { x: 0, y: 0, z: 0 }; // the point it looks at
    this.zoom = 1; // its distance's share of what it wants (the stream's camera director: client/autopilot.js)
  }

  /**
   * @param {{x:number, y:number}} mouse  px since the last frame
   * @param {{x:number, y:number, z:number}} feet  where she stands (or the car's middle)
   * @param {{yaw:number, speed:number} | null} car  at the wheel: the car's nose and its speed along it
   */
  update(dt, mouse, feet, car) {
    if (mouse.x || mouse.y) {
      this.yaw -= mouse.x * CAM.sens;
      this.pitch = clamp(this.pitch + mouse.y * CAM.sens, CAM.pitch.min, CAM.pitch.max);
      this.still = 0;
    } else this.still += dt;
    // (only going forward: swinging round for every bit of backing up makes a three-point turn dizzy)
    if (car && this.still > CAM.car.hold && car.speed > CAM.car.from) {
      this.yaw += turnTo(this.yaw, car.yaw) * ease(CAM.car.turn, dt);
      this.pitch += (CAM.pitch.rest - this.pitch) * ease(CAM.car.turn, dt);
    }

    const m = car ? CAM.car : CAM.foot, v = car ? Math.abs(car.speed) : 0;
    const target = { x: feet.x, y: feet.y + m.lift, z: feet.z };
    if (this.fresh) this.shift = { x: 0, y: 0, z: 0 };
    else if (!!car !== this.wasCar) {
      // she got in or out: the point it looks at jumped. Keep the old one and let the difference fade
      this.shift = { x: this.at.x - target.x, y: this.at.y - target.y, z: this.at.z - target.z };
    }
    if (Math.hypot(this.shift.x, this.shift.y, this.shift.z) > CAM.jump) this.shift = { x: 0, y: 0, z: 0 };
    this.wasCar = !!car;
    this.fresh = false;
    const fade = 1 - ease(CAM.ease.swap, dt);
    for (const k of ['x', 'y', 'z']) (this.shift[k] *= fade), (this.at[k] = target[k] + this.shift[k]);

    // back from that point along the look, but no further than the first wall: in at once, out slowly (no popping)
    const cp = Math.cos(this.pitch);
    const back = { x: -Math.sin(this.yaw) * cp, y: Math.sin(this.pitch), z: -Math.cos(this.yaw) * cp };
    const want = (m.dist + v * (m.perSpeed || 0)) * this.zoom;
    const free = standBack(this.W, this.at, back, want);
    this.dist = free < this.dist ? free : this.dist + (free - this.dist) * ease(CAM.ease.out, dt);

    const cam = this.camera;
    cam.position.set(this.at.x + back.x * this.dist, this.at.y + back.y * this.dist, this.at.z + back.z * this.dist);
    // never under a hill (on a bridge the land is far below: nothing to do)
    if (!(this.W.underAt && this.W.underAt(cam.position.x, cam.position.z, cam.position.y))) cam.position.y = Math.max(cam.position.y, this.W.surfaceAt(cam.position.x, cam.position.z) + CAM.floor); // (under the land: a room's own walls hold it, under.js)
    cam.lookAt(this.at.x, this.at.y, this.at.z);
    const fov = Math.min(m.fovMax || m.fov, m.fov + v * (m.fovPerSpeed || 0));
    this.fov += (fov - this.fov) * ease(CAM.ease.fov, dt);
    if (Math.abs(cam.fov - this.fov) > 0.01) {
      cam.fov = this.fov;
      cam.updateProjectionMatrix();
    }
  }
}
