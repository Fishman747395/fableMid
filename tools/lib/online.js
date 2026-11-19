// What the tests of the game online share (tools/online-test.js, tools/online-cars-test.js): a room with its players
// and what each was sent; the room's steps by their keys; two pages against a room over a made-up network.
import { TICK } from '../../shared/config/core.js';
import { Sim, NO_INPUT } from '../../shared/sim.js';
import { floorAt } from '../../shared/map.js';
import { rng } from '../../shared/noise.js';
import { packInput } from '../../shared/protocol.js';
import { setLevel } from '../../shared/progress.js';
import { MAX_LEVEL } from '../../shared/config/progress.js';
import { Room } from '../../server/room.js';
import { Link } from '../../client/link.js';
import { W, X0, Z0 } from './creatures.js';

export const EAST = Math.PI / 2;
export const put = (h, x, z, yaw = EAST) => Object.assign(h, { x, z, yaw, y: floorAt(W, x, z, Infinity), vx: 0, vz: 0, vy: 0, air: false, safe: 0 });
/** The players of a room at a level (online her level opens the tiers of creatures and her spells: shared/progress.js). */
export const levelled = (ps, lvl = MAX_LEVEL) => ps.forEach(p => setLevel(p.sim, lvl));
/** A room with no creatures but those a test puts into it (the room's own stand all round the runway). */
export function bare() {
  const room = new Room(W);
  room.herd.packs = [];
  return room;
}
/** A room of `n` players, each with what she has been sent; `wild`: with the room's own creatures. */
export function roomOf(n, wild = false) {
  const room = wild ? new Room(W) : bare(), got = [];
  const ps = Array.from({ length: n }, (_, i) => ((got[i] = []), room.join(m => got[i].push(JSON.parse(JSON.stringify(m))))));
  return { room, ps, got };
}
/** Her hero as her page has it from what she was sent (a snapshot carries what has changed of it: protocol.js fresh). */
export const heroSent = got => Object.assign({}, ...got.filter(m => m.t === 's').map(m => m.me.hero));
/** The steps of a room, each player pressing her keys (a function of the step's number). */
export function steps(room, ps, n, keys = () => NO_INPUT) {
  for (let i = 0; i < n; i++) {
    ps.forEach((p, j) => room.input(p, [packInput(p.seq + 1, keys(j, i))]));
    room.step();
  }
}
// A network as a player's may be: every message waits `base` ms and up to `jitter` more, and with the chance `stall`
// `stallMs` more (TCP sending a lost packet again); never out of its order. `rate`: bytes a ms the line carries at
// most (a slow line: a message waits for those before it to have gone through it); none: as many as come.
export function wire(rand, { base, jitter, stall = 0, stallMs = 250, rate = Infinity }) {
  let free = 0, through = 0;
  const q = [];
  return {
    put(t, msg) {
      through = Math.max(through, t) + msg.length / rate;
      free = Math.max(free, through + base + rand() * jitter + (rand() < stall ? stallMs : 0));
      q.push({ at: free, msg });
    },
    take(t) {
      const out = [];
      while (q.length && q[0].at <= t) out.push(q.shift().msg);
      return out;
    },
  };
}

/**
 * Two pages play `seconds` against a room over a network; their frames come at their own rates (60 and 75 a second).
 * keys(me, other, t): what a page presses, by where she is and where she sees the other.
 * start(A, B): where the two stand at first, if not across the runway; each page notes how far it has the other's
 * car (in her game: garage.js) from where the room had it at that step (`rode`).
 * net.down: what is other of the line to the pages (a slow one: `rate`); net.sleep: [from, to] ms the first page's
 * tab is hidden (no frames; a timer says her pings once a second, as client/online.js does). A ping back is taken as it
 * comes, the rest at the next frame (client/online.js).
 */
export function duel(seconds, net, keys, seed = 7, watch = c => {}, room = bare(), start = null) {
  const rand = rng(seed);
  let t = 0;
  const pages = [60, 75].map(hz => {
    const c = { hz, owed: 0, next: 0, up: wire(rand, net), down: wire(rand, { ...net, ...net.down }), link: null, p: null, drawn: [], beasts: [], rides: [], rode: [], inbox: [], behind: [], pings: [] };
    c.link = new Link(new Sim(room.world), s => c.up.put(t, s), () => t); // (a page builds the map its room is on)
    c.p = room.join(m => c.down.put(t, JSON.stringify(m)));
    watch(c);
    return c;
  });
  const [A, B] = pages.map(c => c.p.sim.hero);
  put(A, X0, Z0);
  put(B, X0 + 25, Z0 + 4, -EAST);
  if (start) start(A, B, pages);
  const history = new Map(); // the room's step → where the second player was (what the first page should draw)
  let serverNext = 0;
  for (; t < seconds * 1000; t++) {
    for (const c of pages)
      for (const m of c.up.take(t)) {
        const o = JSON.parse(m);
        if (o.t === 'i') room.input(c.p, o.k, o.at, o.c);
        else if (o.t === 'p') c.down.put(t, JSON.stringify({ t: 'p', c: o.c }));
        else if (o.t === 'h') room.hide(c.p, !!o.h);
      }
    for (const c of pages)
      for (const m of c.down.take(t)) {
        if (m.startsWith('{"t":"p",')) c.link.take(m), c.pings.push(c.link.stats.ping);
        else c.inbox.push(m);
      }
    const asleep = !!net.sleep && t >= net.sleep[0] && t < net.sleep[1], first = pages[0];
    if (net.sleep) first.link.hide(asleep);
    if (asleep && t % 1000 === 0) first.link.flush();
    if (net.sleep && t === net.sleep[1]) first.next = t; // (back to the tab: the page goes on from now, not from before)
    for (; serverNext <= t; serverNext += TICK * 1000) (room.step(), history.set(room.tick, { x: B.x, z: B.z, cars: pages.map(c => c.p.sim.car && { x: c.p.sim.car.x, z: c.p.sim.car.z }), beasts: room.herd.near.map(m => ({ id: -m.id, x: m.x, z: m.z })) }));
    for (const c of pages) {
      if (t < c.next || (asleep && c === first)) continue;
      const dt = 1 / c.hz;
      c.next += 1000 / c.hz;
      for (const m of c.inbox) c.link.take(m);
      c.inbox.length = 0;
      // (how far behind the room the newest snapshot her page has is, in steps)
      if (c.link.snaps.length) c.behind.push(room.tick - c.link.snaps.at(-1).k);
      c.owed += dt * c.link.pace;
      const other = [...c.link.others.values()][0];
      for (; c.owed >= TICK; c.owed -= TICK) c.link.step(keys(c.link.sim.hero, other || null, t, c === pages[0], c.link));
      c.link.flush();
      c.link.draw(dt);
      // (where the first page draws the second player, and where the room had her at that moment)
      const was = history.get(Math.floor(c.link.at));
      if (c === pages[0] && other && was) c.drawn.push(Math.hypot(other.at.x - was.x, other.at.z - was.z));
      // (the other's car in her game: put where it should be at the room's step her keys are stepped at, then stepped once with her game)
      // (that step is yet to come in the room: looked up at the end)
      const ride = c.link.sim.cars.find(o => o.theirs && !o.loose);
      if (ride) c.rides.push({ k: c.link.due + 1, x: ride.x, z: ride.z });
      // (and the creatures: each as far from where the room had it)
      if (was) for (const m of c.link.sim.monsters.near) for (const r of was.beasts) if (r.id === m.id) c.beasts.push(Math.hypot(m.x - r.x, m.z - r.z));
    }
  }
  pages.forEach((c, i) => {
    for (const r of c.rides) {
      const was = history.get(r.k)?.cars[1 - i];
      if (was) c.rode.push(Math.hypot(r.x - was.x, r.z - was.z));
    }
  });
  return { room, pages, A, B };
}
