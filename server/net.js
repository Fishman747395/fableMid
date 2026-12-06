// The wire of the game online: WebSockets at /ws on the page's own server (serve.js), the rooms' steps by the clock.
// A room (room.js) is the game; this is only how the players' pages reach it, and when it steps.
// ws (npm, the one dependency of the server): a WebSocket server with no server of its own (`noServer`), so it shares
// the page's port and its tunnel; a message is JSON, compressed on the way (permessage-deflate: a snapshot is much
// like the one before it).
// A page's first word is the tongue she speaks and who she is ({t:'in'}: shared/protocol.js): her wallet's session, or
// her browser's own key; by it her level, experience and task are kept (server/players.js). Only then is she let
// into the room; a page of another tongue (an old one the browser kept) never is: told so, it loads itself again.
// A room a map (the island, the old world): her page says which, and through which portal she came (shared/map-ways.js:
// she stands before its twin). The maps are all built as the server starts, never while somebody plays: building one
// takes the server's thread for seconds, and every room would stand meanwhile. One player is in one room at a time,
// and the places (NET.players) are counted over all the rooms.
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { TICK, NET } from '../shared/config/core.js';
import { Room } from './room.js';
import { PROTOCOL } from '../shared/protocol.js';
import { Players, recordOf } from './players.js';
import { BotGuard } from './bot-guard.js';
import { Stats } from './stats.js';
import { handOver } from './away.js';

// who connects: behind the Cloudflare tunnel every connection comes from this computer, and then (only then) its header names the visitor
const visitor = req => {
  const a = (req.socket.remoteAddress || '').replace(/^::ffff:/, ''), cf = req.headers['cf-connecting-ip'];
  return (a === '127.0.0.1' || a === '::1') && typeof cf === 'string' && cf.length < 64 ? cf : a;
};

/**
 * The game online on an HTTP server: its WebSockets, its rooms and their clock. Returns the first room (the server's
 * own map's: a page that names no map comes there), every room by its map's name, a stop, a way to write every
 * player's progress at once (the server is being stopped), and what the game counts of its players (server/stats.js:
 * kept in `stats` of the data folder; none without one).
 * @param {import('node:http').Server} server @param {Record<string, any>} maps  the maps by name (island.js MAPS,
 *   loadMap), each built: the first is the one a page that names none comes to
 * @param {{gate?:import('../dev-gate.js').DevGate, dev?:(sid:unknown) => boolean, data?:string, bots?:string[]}} [o]  gate: the
 *   wallets' sessions (a player who signed in is kept by her wallet); dev: is a session the developer's; data: the
 *   folder the players' progress is kept in, and the game's numbers in its `stats` (none: nowhere); bots: the records of the bots of the stream
 *   (server/bot-guard.js: one guard for every room, its falls counted whichever room it is in)
 */
export function goOnline(server, maps, o = {}) {
  const store = o.data ? new Players(o.data) : null, wss = new WebSocketServer({ noServer: true, maxPayload: NET.size, perMessageDeflate: { threshold: 256 } });
  const rooms = new Map(Object.entries(maps).map(([name, W]) => [name, new Room(W, store)])), first = [...rooms.values()][0];
  const guard = new BotGuard(o.bots || []), stats = o.data ? new Stats(path.join(o.data, 'stats')) : null;
  // (one count for every room: she goes from the trainee island's to the big island's by the ship)
  for (const room of rooms.values()) (room.dev = o.dev || (() => false)), (room.guard = guard), (room.stats = stats);
  const everyone = () => [...rooms.values()].reduce((n, r) => n + r.players.size, 0);
  const from = new Map(); // a visitor → her pages open now

  server.on('upgrade', (req, socket, head) => {
    const who = visitor(req), n = from.get(who) || 0;
    if (new URL(req.url || '/', 'http://localhost').pathname !== '/ws' || n >= NET.perIp) return void socket.destroy();
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req, who));
  });

  wss.on('connection', (ws, req, who) => {
    from.set(who, (from.get(who) || 0) + 1);
    // (a page that does not take what is sent piles it up in the server's memory: it is shut out. Her snapshots are
    // skipped long before, while bytes wait (NET.slack): only a page that takes nothing at all for long gets here)
    const send = msg => ws.readyState === ws.OPEN && (ws.bufferedAmount > NET.backlog ? ws.terminate() : ws.send(JSON.stringify(msg)));
    /** @type {import('./room.js').Player | null} */
    let p = null, asked = false, room = first;
    let heard = Date.now(), second = 0, said = 0;
    // (a hidden tab sleeps: after some minutes Chrome runs its timers once a minute, and its page says nothing for
    // longer than NET.quiet. So the socket itself is pinged each second: a browser answers that ping from its network
    // code, asleep or not, and its answer counts as heard. A page that answers nothing is gone for real)
    const quiet = setInterval(() => (Date.now() - heard > NET.quiet * 1000 ? ws.terminate() : ws.readyState === ws.OPEN && ws.ping()), 1000);
    ws.on('pong', () => (heard = Date.now()));
    ws.on('message', (data, binary) => {
      heard = Date.now();
      // (more messages a second than a page sends is no page: it is shut out before it costs the room its steps)
      if (Math.floor(heard / 1000) !== second) (second = Math.floor(heard / 1000)), (said = 0);
      if (++said > NET.rate) return void ws.terminate();
      if (binary) return;
      let m = null;
      try {
        m = JSON.parse(String(data));
      } catch {}
      if (!m || typeof m !== 'object') return;
      if (!p) {
        // (her first word says who she is, in this tongue; a page that says anything else first, or says it in
        // another, speaks another tongue)
        if (asked) return;
        asked = true;
        if (m.t !== 'in' || m.v !== PROTOCOL) return void (send({ t: 'no', why: 'protocol' }), ws.close(1008, 'protocol'));
        const wallet = o.gate ? o.gate.session(m.sid) : null, mine = recordOf({ key: m.key }), record = recordOf({ wallet, key: m.key });
        room = (typeof m.map === 'string' && rooms.get(m.map)) || first;
        // (the same player in a room already, this one or another: her other page is let go first, and her progress
        // written, so that she comes in with it: the page she left through a portal may not have closed yet. One the
        // room plays with no page (server/away.js) is taken over: she comes in where she is, told what she did)
        let was = null;
        for (const r of rooms.values())
          for (const twin of [...r.players.values()].filter(q => record && q.record === record)) {
            if ((twin.orphan || twin.robot) && r === room) was = handOver(twin, r.tick);
            twin.send({ t: 'no', why: 'elsewhere' }), r.leave(twin.id), twin.close();
          }
        if (everyone() >= NET.players) return void (send({ t: 'no', why: 'full' }), ws.close(1013, 'full'));
        // (busy: what was sent her has not gone yet, her line is slow: her snapshots are skipped, room.js ready; at: the
        // portal she came through, its twin's word, shared/map-ways.js: a word that is none puts her where the game begins)
        p = room.join(send, () => ws.close(4000, 'out'), record, { from: wallet ? mine : null, by: wallet ? 'wallet' : 'browser', busy: () => ws.bufferedAmount > NET.slack, at: typeof m.at === 'string' && m.at.length <= 32 ? m.at : null, was });
        if (!p) ws.close(1013, 'full');
        return;
      }
      if (m.t === 'i') room.input(p, m.k, m.at, m.c);
      else if (m.t === 'lv' && Number.isFinite(m.by)) room.levelTo(p, p.sim.hero.lvl + m.by, m.sid);
      else if (m.t === 'p' && Number.isFinite(m.c)) send({ t: 'p', c: m.c });
      else if (m.t === 'h') room.hide(p, !!m.h);
      else if (m.t === 'a') room.auto(p, m.a === 1); // (her auto-battle on or off: server/away.js)
    });
    ws.on('error', () => {}); // (a page that went away mid-word: its close follows)
    ws.on('close', () => {
      clearInterval(quiet);
      from.set(who, from.get(who) - 1);
      if (!from.get(who)) from.delete(who);
      if (p) room.gone(p.id); // (she leaves; her auto-battle on, she stays and the room plays her: server/away.js)
    });
  });

  // The room's clock: a step every TICK of real time. A timer of Node is late by a millisecond or more, and never
  // early: so the steps owed are counted from the start, and as many are taken as are owed (after a long stall, a
  // few at most: the rest is let go, as the page does after a hidden tab). A step that fails is told (once a minute
  // at most) and the room goes on: one broken step must not take the site down with it.
  const ms = TICK * 1000, start = performance.now();
  let done = 0, timer = null, told = -Infinity;
  const loop = () => {
    const owed = Math.floor((performance.now() - start) / ms);
    if (owed - done > 5) done = owed - 5;
    for (; done < owed; done++)
      for (const room of rooms.values()) {
        if (!room.players.size) continue; // (a room nobody is in costs nothing: its creatures stand)
        try {
          room.step();
        } catch (e) {
          if (performance.now() - told > 60e3) (told = performance.now()), console.error('A step of the room failed:', e && e.stack);
        }
      }
    timer = setTimeout(loop, Math.max(1, start + (done + 1) * ms - performance.now()));
  };
  loop();
  return { room: first, rooms, stats, stop: () => (clearTimeout(timer), wss.close()), save: () => (rooms.forEach(room => room.players.forEach(p => room.keep(p))), stats?.close()) };
}
