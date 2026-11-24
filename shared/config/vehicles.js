// The gameplay numbers (shared/config.js gathers them): cars and aircraft: their numbers, slopes, ramps, crashes, flights, the parachute. Units: metres, seconds.
export const SLOPE = { walk: 1.0, car: 2.0, slide: 7,
  // a car on a slope (shared/drive.js): coasting, the slope pulls by this part of g·slope; with the gas, at most climbPower of the
  // engine; the speed it can keep uphill: maxSpeed × (1 − slope × topLoss), topMin of it at least; faster than that (on momentum) gravity alone slows it
  // climbDrag (1/s): uphill, faster than that speed, it also loses this share of the excess every second (the air and an engine
  // that cannot hold it there) — gravity alone took a 25–45° mountain at 55–60 m/s
  coast: 0.6, climbPower: 0.85, topLoss: 1.5, topMin: 0.12, climbDrag: 0.5 }; // (car 0.75 → 2.0, ~63°: the cars go up the hills and mountains, only a cliff (2% of the hills) stops them)
// steeper than this (rise/run) is a wall for feet / wheels; m/s down a steep slope
// a stunt ramp (shared/gta/decor.js): length, height at the lip, width; off its lip a car flies up at most vy m/s, and a landing after
// a ramp hurts the car only above `soft` m/s (a jump in GTA lands softly)
export const RAMP = { len: 9, h: 3.2, w: 5, vy: 13, soft: 22 };
// A car in the air as in GTA:
// the ground falling away under it faster than it falls itself — it leaves the ground with the speed it had: off a cliff (`cliff` m
// of daylight under it in one step, at any speed), over a crest at speed (`gap` m, faster than `hop` m/s). Up off the ground at most
// `up` of its speed and as fast as its slope lifted it (a kerb is not a ramp). It lands on its wheels and drives on; only a landing
// harder than `soft` m/s (into the ground, not along a slope) slows it, harder than `hurt` breaks it. A crash — a wall, a landing, a boss run over — never blows a car up: it breaks it down to
// `floor` of its strength at most (smoke); only weapons and blasts blow it up
// vyMax: m/s up at most off a hill (as off a stunt ramp); lift: off a crest it springs up this much more than the slope's last
// lift (a little higher than flat off the top); noseEase: how fast in the air its nose turns to the way it flies (1/s: slowly);
// ahead: s — over a crest it takes off only if this much later it would still be in the air (a bump on a climb is not a crest)
export const CARFLY = { ahead: 0.2, cliff: 0.3, gap: 0.05, roadGap: 0.5, hop: 12, up: 0.7, soft: 8, hurt: 14, floor: 0.25, vyMax: 13, lift: 1.2, noseEase: 1.2 }; // roadGap: on a road a crest lifts it only by more // (up 0.3 → 0.7: off a crest it flies on up as it climbed)
// the hero's own car (called with C) is drawn as this 3D model (client/views/hypercar.js; made by tools/models/hypercar.py);
// its bodies of this size only — a truck or an armoured van keeps its own look
export const OWN_CAR = { glb: 'assets/models/hypercar.glb', bodies: ['sport', 'sedan', 'taxi', 'police', 'super'] };
// the other cars (traffic, parked, the police) as Blender models by type (tools/models/traffic.py, drawn by client/views/traffic.js);
// amb, fire: a truck on a call (its `svc` in the snapshot) is the ambulance or the fire engine
export const TRAFFIC = {
  sedan: 'assets/models/car-sedan.glb', taxi: 'assets/models/car-taxi.glb', police: 'assets/models/car-police.glb', sport: 'assets/models/car-sport.glb',
  super: 'assets/models/car-super.glb', truck: 'assets/models/car-truck.glb', armor: 'assets/models/car-armor.glb',
  amb: 'assets/models/car-amb.glb', fire: 'assets/models/car-fire.glb', bus: 'assets/models/car-bus.glb',
};
export const CARS = {
  sport: { len: 4.6, maxSpeed: 62, accel: 16, grip: 7 },
  sedan: { len: 4.6, maxSpeed: 48, accel: 11, grip: 7 },
  taxi: { len: 4.6, maxSpeed: 48, accel: 11, grip: 7 },
  police: { len: 4.6, maxSpeed: 52, accel: 13, grip: 7 },
  truck: { len: 5.4, maxSpeed: 38, accel: 8, grip: 5 },
  super: { len: 4.6, maxSpeed: 74, accel: 21, grip: 8 },
  armor: { len: 5.4, maxSpeed: 44, accel: 10, grip: 6 },
  // the aircraft of Форт Змеиный (AIR): on the ground they roll like a car of these numbers
  heli: { len: 9, maxSpeed: 42, accel: 14, grip: 5 },
  jet: { len: 14, maxSpeed: 95, accel: 14, grip: 5 },
  drake: { len: 9, maxSpeed: 8, accel: 8, grip: 6 }, // the dragon (AIR.drake): on the ground it walks
  bus: { len: 12, maxSpeed: 17, accel: 6, grip: 6, width: 2.5 }, // (a real city's bus: buses.js; its own width. Last: a kind's place in CARS goes on the wire, protocol.js)
};
// The car of this game (shared/core/car.js, bound to the map in shared/car.js). A car's top speed, engine, length and
// grip are its type's (CARS); these are the rest of its feel, the same for every car, and what the map needs of it.
export const CORE_CAR = {
  width: 2, // m: every car's
  wheelbase: 0.63, // of its length: front to rear axle (2.9 m for a 4.6 m car)
  maxReverse: 12, // m/s
  brake: 30, // m/s²: the pedal against the way it rolls
  roll: 1.2, // m/s²: it slows by this with no pedal
  grip: 20, // m/s²: the most the tyres of a sport car hold across it (a bend asking for more is a slide); the other cars' by their CARS grip
  steerMax: 0.6, steerRate: 2.8, // rad: the front wheels' full lock; rad/s: how fast they follow the keys
  // Space: the tyres' hold across (m/s²), m/s² of braking, × how fast it comes round. A short slide, not a long one: at
  // grip 6 the car slid sideways for 7.5 s from 54 m/s (the slide is what the hold across eats); at 14, ~2.5 s, swinging
  // round 100-150°. decel stays 9: it is also what stops a parked car shoved by another (tools/sim-test.js)
  handbrake: { grip: 14, decel: 9, turn: 1.5 },
  bounce: 0.25, // a wall gives back this share of the speed into it
  scrape: 0.5, // sliding along a wall it loses this share of the blow's speed
  // a blow to its nose or tail spins it: rad/s for each m/s of the blow and m of lever; spinMax rad/s at most; the tyres
  // stop the spin at spinDamp a second; a spin slower than spinStop rad/s is over
  hitSpin: 0.5, spinMax: 3.5, spinDamp: 6, spinStop: 0.01,
  gravity: 14, // m/s²: for a car in the air and on a slope
  step: 0.5, wall: 2.5, // a rise of more than `step` m, steeper than `wall` (rise / run), is a wall (the side of a ramp, the end of a deck); less is driven onto
  landSoft: 6, landLoss: 0.035, // a landing harder than landSoft m/s into the ground takes this share of its speed for each m/s over
  // what the game's map asks for (the core's own city needs none of it):
  // m/s²: the springs. The map is flat triangles, an edge every few metres; at an edge the car stays down if gravity
  // and the springs together can turn its way down in the time the edge passes under it (shared/core/car.js stepCar).
  // 0: every crest at speed is a hop (86 take-offs in 11 min of roads at 62 m/s, the game's own car made 26); 14: 58
  springs: 14,
  vyMax: 13, // m/s: it leaves the ground no faster up than this (CARFLY.vyMax, RAMP.vy: as high as off a stunt ramp)
  // tyres broken loose by a blow (Car.skid s: the police's PIT, when the police come): they hold across the car, and steer, by this share of
  // their grip (sliding sideways it loses 10 m/s²); the spin dies at skidSpinDamp a second instead of spinDamp: it comes round
  skidGrip: 0.5, skidSpinDamp: 0.7,
  deck: 1.2, // m over its wheels: a bridge's deck higher than this is over the car, not under it
  cliff: 0.3, // m: rock steeper than wheels climb (SLOPE.car) is a wall only where it stands this much over the car
  aiBrake: 18, // m/s²: how hard a driver that is not a player brakes (its `brake`; a player's Space is the handbrake)
};
// car against car (shared/core/crash.js): the share of the closing speed that comes back; how much of a glancing blow
// grips along their sides. A car weighs by its type (config/core.js MASS); the car she drives is no heavier for it
export const CORE_CRASH = { bounce: 0.2, friction: 0.4 };
// ================= aircraft =================
// heli: W/S forward/back, A/D turn, Space up, Shift down; the rotor spins up first (spin s). jet: W/S throttle, A/D bank and turn,
// Space nose up, Shift nose down; it takes off from lift m/s with the nose up, stalls under stall m/s; lands gently (gear) or crashes.
// free: where the mouse may turn the guns from the nose — [± yaw, pitch down, pitch up] rad (the helicopter's turret; the jet
// has none: its guns look along the nose and lock on by themselves, the red box)
// gun: the machine gun (LMB held): a shot every `rate` s at the nearest target within `cone` rad of the nose and `range` m;
// rocket (RMB): flies at `spd`, blows up on what it meets (r, dmg to people and monsters, car to cars), one every `cd` s.
// car against car (shared/carhit.js, shared/drive.js):
// friction — how much a glancing blow grips across (of the blow); bounce — how much of the closing speed comes back; spin — how hard a blow off the middle turns a car, spinMax rad/s at most;
// alongCut — how much less a blow along the car (bumper to bumper) turns it; a blow that changes a car's speed by more than skidFrom
// m/s takes the tyres' hold across the car away for (dv - skidFrom) * skidPer s (skidMax at most): that grip × skidGrip, the spin dies at skidSpinDamp /s
// car against car, the damage (shared/sim/cars.js carsMet): a closing speed over `sparks` m/s throws sparks; from `from` m/s it hurts,
// (v - from)^pow × k, shared by weight (× share), at most `cap` of a car's strength (a ram at 30 m/s takes ~a fifth). Into a wall
// faster than `wall` m/s: speed × wallK of damage
export const RAM = { sparks: 3, from: 8, pow: 1.2, k: 1.6, share: 1.2, cap: 0.3, wall: 14, wallK: 0.6 };
// A car into a person of the street (shared/sim/runover.js), as in GTA. By how fast the car comes at her, m/s: slower than
// `nudge` she is only moved aside; from it she is knocked down and hurt — all her strength at `kill` and over: dead; thrown on
// at the car's speed × throw, `aside` m/s out of its way, and up at its speed × lift (liftMax m/s at most); down: s she lies
// before she gets up; side: the share of a car's speed that counts when it only brushes her with its side; g: m/s² she falls
// at; land: the share of her speed left when she lands (the rest she slides off); keep: the share of its speed the car keeps;
// margin: m round the car's shape that still hits
export const RUNOVER = { nudge: 2, kill: 11, throw: 0.9, aside: 1.5, lift: 0.4, liftMax: 10, down: 2.5, side: 0.35, g: 22, land: 0.6, keep: 0.96, margin: 0.1 };
// a car blowing up: r m round it, hurt to people and monsters, cars to the cars round it (low: no chains of blasts)
export const CAR_BLAST = { r: 7, hurt: 120, cars: 50 };
// push: a hero's car weighs this many times more against a car of the road (it shoves it); yield: s a driver of the road brakes
// and gives way after any touch of a hero's car. pit*: a push on a car's rear quarter from the side (shared/carhit.js) — from how far
// back on it (behind its middle; full at 0.4 of its half-length behind), the spin ×(1 + pitSpin), at least pitMin rad/s, the tyres loose pitSkid s; pitSpeed: m/s the
// shoved car itself goes — slower than the first no PIT at all (it is moved aside), in full from the second; standSpin: the share of a blow's spin a car
// that stands takes (its tyres hold it; in full at pitSpeed's second);
// scrub: m/s² a car sliding sideways (faster than slideFrom m/s across itself) loses (shared/drive.js);
// parkBrake: m/s² a moving car with nobody at the wheel loses (it stands on its brake); shed: m/s² a car thrown by a blow faster
// than its engine drives (over its top speed, or backwards) loses of that extra speed; wreckDrag: m/s² a shoved wreck loses
export const HIT = { parkBrake: 9, shed: 10, wreckDrag: 14, push: 3, yield: 1.5, pitFrom: 0, pitSpin: 2, pitMin: 3.2, pitSkid: 1.6, pitSpeed: [3, 9], standSpin: 0.35, scrub: 12, slideFrom: 2, friction: 0.25, bounce: 0.3, spin: 1.0, spinMax: 3.6, alongCut: 0.55, skidFrom: 2, skidPer: 0.1, skidMax: 1.6, skidGrip: 0.12, skidSpinDamp: 0.7 };
// Every aircraft has, besides its flight numbers: gunAt — where its gun (a dragon's mouth) is, [m ahead, m up] of its middle; exit — m
// further aside one gets out of it than out of a car; parts — its solid shape for somebody on foot, [half-width, from, to (m along
// it), top, underside (m over its y)] (shared/sim/hero-motion.js carParts). The kinds of aircraft: AIR_TYPES (shared/air.js isAir).
export const AIR_TYPES = ['heli', 'jet', 'drake'];
export const AIR = {
  // the helicopter: its cabin and its tail boom
  heli: { speed: 44, back: 12, acc: 13, turn: 1.5, climb: 13, sink: 11, vAcc: 16, spin: 2.2, ceil: 900, hp: 650, r: 3.2, land: 7, gunAt: [3, 1.1], exit: 1.2,
    parts: [[1.5, -2.2, 2.4, 3, 0], [0.35, -7.4, -2.2, 2.6, 1.4]],
    gun: { rate: 0.09, dmg: 16, car: 14, cone: 0.26, range: 220, down: 0.22, turret: [-1.3, 0.35], free: [1.75, -1.3, 0.35] }, rocket: { spd: 80, cd: 1.1, r: 7, dmg: 170, car: 180, life: 3 } },
  // the jet: its body and its wings
  jet: { max: 100, lift: 34, stall: 26, acc: 15, airBrake: 9, brake: 22, turn: 0.95, pitch: 1.0, bank: 1.05, ceil: 1200, hp: 520, r: 4.2, land: 8, gunAt: [3, 1.1], exit: 1.8,
    parts: [[1.0, -6, 8.5, 2.6, 0.6], [5.5, -3.6, 0.5, 1.7, 1.2]],
    gun: { rate: 0.07, dmg: 20, car: 18, cone: 0.15, range: 280, down: 0 }, rocket: { spd: 120, cd: 0.8, r: 8, dmg: 200, car: 220, life: 3 } },
  // the dragon (shared/air.js drake): a beast one rides like an aircraft. On the ground it walks (walk m/s, W/S, A/D) and takes off at
  // once with Space (its wings open in spin s); in the air W forward (with Shift: a dive, dive × faster), S slows to a hover and back,
  // A/D turn, Space up, Shift down; let go it hovers, beating its wings; nobody on its back, it glides down and lands.
  // gun: the fire of its mouth (the left button held, short: `range` m, aimed with the mouse as the helicopter's); rocket: a fireball;
  // colors: its scales (one red at the airfield, one green by the portal); flare: under this many m over the ground it comes down at
  // soft m/s at most; parts: its body (the saddle on top), the neck up to the head, the tail
  drake: { speed: 50, back: 6, walk: 7, dive: 1.35, acc: 15, turn: 1.7, climb: 15, sink: 13, vAcc: 20, spin: 0.6, ceil: 900, hp: 750, r: 3.0, land: 10, flare: 7, soft: 4,
    gunAt: [4.8, 3.3], exit: 1.4, colors: [0xa8321f, 0x2f7d46],
    parts: [[1.0, -1.2, 1.6, 2.95, 1.1], [0.45, 1.6, 4.4, 3.9, 2.3], [0.4, -6.8, -1.2, 2.3, 1.2]],
    gun: { rate: 0.1, dmg: 14, car: 11, cone: 0.32, range: 60, down: 0.2, free: [1.3, -1.1, 0.35], fire: true }, rocket: { spd: 60, cd: 1.3, r: 6.5, dmg: 160, car: 170, life: 3, fire: true } },
  chute: 14, // m/s down under a parachute (out of an aircraft in the air) (5.5 was too slow, then 9 too)
  // the canopy is a wing: it flies forward at fwd m/s along her yaw; W faster forward and down (dive: +dive m/s), S brakes (both less),
  // A/D turn at turn rad/s; the wind (stateless: a slow field over the map, the same on the server and in the browser) wind m/s at most;
  // free: the limit of a fall without one (sky divers: about 55 m/s)
  chuteFly: { fwd: 9, dive: 4, brake: 5, turn: 1.5, acc: 5, wind: 3.5, free: 55 },
  back: 400, // m: left this far from the base (and nobody near it) it is back at its place
  // the paint: the army's (olive, grey) and the airfield's own (white-and-orange helicopter, dark blue jet); the client draws by it
  colors: { army: { heli: 0x4b5320, jet: 0x7d8790 }, civil: { heli: 0xe8eaed, jet: 0x1f3a68 } },
};
// the solid shape of a car for somebody on foot (the same as its 3D model): the body (bonnet, boot) and the cabin with the roof
export const CAR_SHAPE = { wid: 2.0, body: 1.1, roof: 1.82, cabWid: 1.72, cab: { truck: [0.6, 1.8], other: [-0.15, 2.3] } }; // cab: [centre along, length]
export const CAR_HP = 200, CAR_RESPAWN = 30;
