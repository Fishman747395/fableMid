# TODO — the owner's open requests

A short running list of what the owner has asked for and is not built yet. The order of the work is `ROADMAP.md`. The finished work and its reasons go in
`PLAN.md`; this is only the backlog. Newest first.

## Not started
- **Parkour, and an obstacle course by Город Надежды — FOR FABLE** (23 Nov, the owner: «эту задачу надо отдать FABLE»).
  The owner's video (a 28 s clip of a third-person parkour demo; one frame a second: `tools/parkour/parkour-video-1.jpg`,
  `-2.jpg`): she vaults a knee-to-waist box at a run without stopping; mantles a chest-high ledge (hands on the edge, up,
  stands on it); jumps at a wall and hangs from a ledge; shimmies sideways along it; jumps from the hang to a ledge above
  or beside; drops and rolls on landing from a height (our `ROLL` exists). The course in the video: boxes of many
  heights, walls with planks for ledges, gaps to jump, a tower to drop from.
  What to build:
  1. The rules in the Sim (a new `shared/parkour.js`, called from `hero.js`; its numbers in `config/core.js`): vault,
     mantle, hang, shimmy, climb up / jump up / drop from a hang, the landing roll. A ledge is found by asking the map
     what is ahead at the hands' height (`W.col` boxes' tops, `floorAt`, `footWall`: heights are the world's). Input
     driven, deterministic, so online works by itself (the room steps the same keys); new hero state goes into the
     snapshot only if the page must draw another player in it (`protocol.js`, `PROTOCOL` + 1: ask the owner first).
  2. The course by Город Надежды on the island (a builder like `island-drill.js` / `map-ways.js islandWays`: a free
     spot near `W.start`, clear of the road, the portals, the dummies): boxes of every height, a wall with ledges, gaps,
     a tower; their walls in `W.solids` (`top` for what is stood on, `base` for a ledge that hangs); drawn by the page
     in the video's «prototype» look (grey, a checker) or the zone's, the owner's choice.
  3. A bot that runs the whole course (the proof, not the agent's word), and tests: «a 1 m box is vaulted, a 2 m wall
     is mantled, a 4 m wall is not, a ledge at 2.6 m is hung from, a gap of N m is jumped»; `map-asks-test` (a new
     `W.something` on both maps or listed), `load-test` (the island's start budget).
  4. Her poses: hands on the edge, the hang, the shimmy, the mantle. Code first (bones turned in `client/hero-life.js`'s
     way, taken off before the mixer runs again); real clips from Meshy (`animation_actions`, a clip a call) when the
     owner has Higgsfield credits (1.41 left on 23 Nov).
  5. Look at it in the game (camera at a wall and in a hang is where it breaks), and with F8.
  Open for the owner: may she climb any house's wall (Warsaw's roofs become a parkour city, as in Assassin's Creed), or
  only low ledges and the course? Asked on 23 Nov, not answered yet.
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
- ~~Pedestrians, trams~~ built 24 Nov (README «Живой город»); a police station in Warsaw: not Grapelz (no police).
