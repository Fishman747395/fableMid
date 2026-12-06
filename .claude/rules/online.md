---
paths:
  - "server/**"
  - "shared/{protocol,rivals,herd,garage,room-peds}.js"
  - "client/{link,online}.js"
  - "tools/{online,online-cars,island-online,city-online}-test.js"
  - "tools/lib/online.js"
  - "tools/headless/duel.mjs"
---
# Recipes: the game online (the room, the wire, the others)

**Check the game online:** `node tools/online-test.js`, `node tools/online-cars-test.js` (the room, and two pages over a bad network, seeded: `tools/lib/online.js`) → `node serve.js`, two windows of `localhost:8092/?online` (or `tools/headless/duel.mjs`); the developer sees the wire's numbers top right, F8 logs them.

**Change the creatures online:** a rule of the fight is `monsters.js`' (the herd inherits it: ask «who is near, whom to go for, whom a blow falls on» through `wakes`, `watched`, `bodies`, `foeOf`, `strike`, never `this.sim.hero`); what the page must know of a creature is a word of `protocol.js packMon`/`readMon` (`PROTOCOL` + 1) → a test in `tools/online-test.js` (`bare()` is a room with no creatures but the test's: `room.herd.add('wolf', x, z, { home })`).

**Make a class fight players online:** its blows already reach `Rivals.damage` if they go through `sim.monsters.damage`; its code must ask of what it strikes only a body's words (`x y z r h k id dead gone boss hp max`, `rivals.js Rival`), never `SPECIES[m.kind]` → its key in `NET.classes` → a test in `tools/online-test.js`. What it lays on a creature (`afflict`) lays nothing on a player yet.
