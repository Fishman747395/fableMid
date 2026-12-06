// ANALYSIS ONLY: what a room of the game online costs the server's one thread, by the number of players in it.
//   node tools/analysis/room-cost.mjs [minutes of the game = 3] [players... = 1 4 8 16]
// Each player is a page (client/link.js) played by the auto-battle against the island's room over a perfect line,
// as tools/autobattle-test.js «online» does it. Timed: room.input + room.step only (the pages' own work is not the
// server's). Bytes: what the room sends all the pages (JSON, before the wire's deflate).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { TICK, NET } from '../../shared/config/core.js';
import { ISLE } from '../../shared/config/island.js';
import { NOOB } from '../../shared/config/noob.js';
import { buildIsland } from '../../shared/island.js';
import { Sim, NO_INPUT } from '../../shared/sim.js';
import { readInput } from '../../shared/protocol.js';
import { AutoBattle } from '../../shared/autobattle.js';
import { Room } from '../../server/room.js';
import { Players, recordOf } from '../../server/players.js';
import { Link } from '../../client/link.js';

const mins = +(process.argv[2] || 3), counts = process.argv.slice(3).map(Number);
if (!counts.length) counts.push(1, 4, 8, 16);
const W = buildIsland(ISLE.seed);
console.log(`NET.players ${NET.players}, a step is ${(TICK * 1000).toFixed(1)} ms of the clock`);
for (const n of counts) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'room-cost-'));
  const room = new Room(W, new Players(dir));
  const pages = [];
  for (let i = 0; i < n; i++) {
    const id = recordOf({ key: `the-room-cost-key-${String(i).padStart(6, '0')}` });
    // (levels spread: the players stand in different lands, as a real room's would)
    fs.writeFileSync(path.join(dir, id + '.json'), JSON.stringify({ v: 1, lvl: NOOB.done + (i % 4) * 4, xp: 0, quest: { i: 1, got: 0 }, side: { on: [], done: [] } }));
    const c = { toPage: [], toRoom: [], bytes: 0 };
    c.link = new Link(new Sim(W), m => c.toRoom.push(m));
    c.p = room.join(m => { const s = JSON.stringify(m); c.bytes += s.length; c.toPage.push(s); }, () => {}, id);
    if (!c.p) { console.log(`player ${i + 1} was not let in`); continue; }
    c.bot = new AutoBattle(c.link.sim);
    pages.push(c);
  }
  let server = 0, worst = 0, over = 0;
  const steps = Math.round(mins * 60 / TICK), times = [];
  for (let s = 0; s < steps; s++) {
    for (const c of pages) {
      for (const m of c.toPage.splice(0)) c.link.take(m);
      c.link.step(c.link.id && !c.link.why ? c.bot.take() : { ...NO_INPUT });
      c.link.flush();
    }
    const t = performance.now();
    for (const c of pages)
      for (const m of c.toRoom.splice(0)) {
        const o = JSON.parse(m);
        if (o.t === 'i' && o.k.every(k => readInput(k))) room.input(c.p, o.k, o.at, o.c);
      }
    room.step();
    const dt = performance.now() - t;
    server += dt; times.push(dt);
    if (dt > worst) worst = dt;
    if (dt > TICK * 1000) over++;
    for (const c of pages) c.link.draw(TICK);
  }
  times.sort((a, b) => a - b);
  const bytes = pages.reduce((a, c) => a + c.bytes, 0), kills = pages.reduce((a, c) => a + c.bot.report().kills, 0);
  console.log(`${String(pages.length).padStart(3)} players, ${mins} min: a step ${(server / steps).toFixed(3)} ms mean, p99 ${times[Math.floor(times.length * 0.99)].toFixed(2)} ms, worst ${worst.toFixed(1)} ms, ${over} steps over the clock's ${(TICK * 1000).toFixed(1)} ms; the thread's share ${(100 * server / (steps * TICK * 1000)).toFixed(1)} %; sent ${(bytes / pages.length / (mins * 60) / 1024).toFixed(1)} KB/s a player (raw JSON); kills ${kills}; heap ${(process.memoryUsage().heapUsed / 1e6).toFixed(0)} MB`);
}
