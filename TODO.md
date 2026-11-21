# TODO — the owner's open requests

A short running list of what the owner has asked for and is not built yet. The order of the work is `ROADMAP.md`. The finished work and its reasons go in
`PLAN.md`; this is only the backlog. Newest first.

## Not started
- **Players must not read my code; obfuscate it** (15 Nov, the owner saw a viewer open the debugger on stream).
  Note before doing it: client-side JavaScript in the browser can always be read — obfuscation only makes it slower
  and uglier to read, it never hides the code. The real protection is already in place for the part that matters:
  **the server is the only source of truth** (`server/room.js`), so reading the client cannot let a player cheat
  (give herself health, hit from afar, drive through walls). So this task is about keeping casual lookers out and
  hiding how the page works, not about security of the game. When built: a build step that minifies and obfuscates
  `client/` and `shared/` into what the page serves, while the source the agents work on stays readable (no build
  step today is a stated feature: this adds one only for what is shipped, `deploy/`); keep the F8 replay and source
  maps for the developer only, never on the public server; never obfuscate `dev-gate.js`'s check in a way that can be
  turned off from the page. Decide with the owner: a tool (e.g. a bundler + javascript-obfuscator) is a new
  dependency and a real change to how the game is served.

## The old world's (Warsaw, `MAP=world`): not the island's, kept for the record

### In flight on 15 Nov
- Doors on every house + the landmark models (palace, castle, mermaid, tram) placed in Warsaw.
- Warsaw map fixes: the floating towers' missing lower floors (InterContinental), the bridge to the far bank, kerbs a
  car can drive over.
- English for this game's own on-screen text (done, ships with the above).
- Sound down to 10% with a limiter (done, shipped).

### Known, waiting on the owner's word
- Warsaw's trees are the small painted ones with huge noisy crowns on thin poles: give it the big-tree system
  (`shared/trees.js`). It needed a change to a copied file; since the fork (15 Nov) every file is ours, so only
  the owner's word is left.
- The show row is 187 m long (the runway's 11 m gap): shorten it so all 18 creatures are near?
- Pedestrians, trams and a police station in Warsaw.
