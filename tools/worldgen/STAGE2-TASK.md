# Task: the world generator, stage 2 (the island becomes the game's world)

For a new session on **Fable 5.2 with high reasoning effort**. Read `CLAUDE.md` first: its rules stand. Then
`tools/headless/out/worldgen/PROGRESS.md` (what stage 1 built, its decisions, what it does not do). Talk to the owner in
Russian; she is learning, explain the why. She streams: no secrets on screen.

## What was agreed (15 - 16 Nov 2026, with the owner)

- Stage 1 stands: `generate(seed)` (`shared/worldgen/`, numbers `shared/config/worldgen.js`), proved by
  `tools/worldgen-test.js` on seeds 1..60. She said «ok» to: МИД is not seen from outside the rim; the railway's
  branch into the crater is a fallen-in tunnel. She wants to be INSIDE the world as soon as it can be done.
- **Online goes to the new world at once** (her word, 16 Nov): the island is played alone AND online from the first
  slice on her computer (`localhost:8092/?online`), not alone first. This is her yes to touching the room and the server.
- **When the map is ready, deploy at once** (her word). An agent never deploys: it prepares the step, runs
  `node tools/deploy-test.js`, and tells her to run `deploy-gtamidfable.bat`. «Ready» is the bar below, unless she moves it.
- The island is a SECOND map behind a switch until it is ready; the old map stays the default meanwhile, so the game
  and its 31 test files keep working at every step. Do not rewrite the old tests before slice 2.5.

## What the game asks of a map (read these before anything)

- `shared/map.js` (the questions the hero and a car ask), `shared/world.js` and `shared/world/ground.js` (the ground is
  the very triangles of the 4 m mesh the page draws: `MESH_STEP`, `groundAt`, `slopeAt`, `surfaceAt`, `standAt`).
- About 60 members of `W` are read in `shared/*.js` and about 70 in `client/*.js` (`grep -ohE "\bW\.[a-zA-Z]+"`): `col`,
  `roads`, `floorAt`, `deckAt`, `clampEdge`, `zoneAt`, `seaAt`, `riverAt`, `vegCell`, `forest`, `trees`, `cities`, `home`,
  `hq`, `dungeons`, `portals`... The island must answer each, or the part of the game that asks must be told there is none.
- `client/terrain.js`: the ground is already loaded in 256 m chunks round the camera (`LOAD_R` 950 m). Nothing is drawn
  beyond that: the rim, МИД and the view from the pass need ONE far mesh of the whole island (as `client/farmountain.js`
  does for the old mountain).
- `buildMap()` is called by `shared/sim.js` (a Sim's default), `serve.js` (the room's map) and the tests. The page and
  the room must build the same map: let the server say which (as `serve.js` says `data-online` on `<body>`), so that
  the wire need not change; if it must, `PROTOCOL` + 1.

## What to build: five slices, each playable and proved before the next

1. **The land underfoot.** `buildIsland(seed)`: a map of the island that answers the game's questions. Heights between
   the generator's 20 m cells drawn smooth (no steps at 4 m), the sea, the lakes' and rivers' water, the world's edge,
   the rim a wall to feet and wheels by the slope rules that exist (`SLOPE`), the start in Город Надежды, the far mesh.
   Alone and online on her computer. What the island has not yet (traffic, police, packs, Warsaw, dungeons) is off there.
2. **The roads in the land.** A road's bed cut and banked into the ground by its profile, asphalt drawn, decks over
   water (`deckAt`, rails), fords, the tunnels' mouths shut, the gorge's and the rift's bridges; a hairpin is a loop of
   a road's radius; `W.roads` in the form the drivers read.
3. **Forest and beds.** The game's forest and trees layer over the generator's forest map; the rivers' beds and the
   lakes cut into the ground; nothing grows on a way.
4. **The places.** Villages, towns and camps by one template each (safe, she rises there, a car waits), the six
   dungeons' doors where the plan has them (the dungeons themselves stay as they are), the portal to Warsaw by Порт
   Рассвет, the packs by their lands' tiers (alone and the room's herd).
5. **The switch.** The island is the default; the old tests' places move to places found on the island by what they
   are; what of the old world is dead is listed for the owner (deleting files: ask first).

## Rules that shape it

- New files where it can be done (`shared/island*.js`, `client/island*.js`); an edit of an existing file is a
  read-modify-write of exact strings, a copy in `backups/` before a big one. No file over about 600 lines.
- `shared/` stays pure: no clock, no `Math.random()`; the generator's own files keep to + - * / and sqrt.
- Nothing may compile a shader in the middle of the game (`first-sight.js`, `prewarm.js`): the owner hates that hitch.
- Players' data: before the switch, read `shared/save.js` and `server/players.js` for anything kept that is tied to a
  place of the old map (a position, a car's place); a record must still load. Say what you found.
- Small steps, in the foreground. Keep `tools/headless/out/worldgen/PROGRESS.md`: what is done, the next step.
- Run more seeds than the pictures' three after a change of the generator (`SEEDS=4,5,6 node tools/worldgen-test.js`).

## How it is proved (not by eye, not by yourself)

- `npm run lint`, `npm run typecheck`, `npm run test:fast`: all pass with the old tests untouched (until slice 5).
- One test of «a map answers what the game asks», run on BOTH maps.
- `tools/island-test.js`: she walks 500 m from the start; a car keyed by the Sim drives the Tract (slice 2: from Город
  Надежды over the pass to МИД) and never falls through, hangs or leaves the grade; the rim is climbed neither on foot
  nor on wheels at points all round it; the ground is the mesh's own triangles.
- Online on the island: the room and two pages over a bad network (`tools/lib/online.js`), as `online-test.js` does.
- Headless pictures at named places (the start, a bridge, the pass's summit, МИД's top), no error of the page, the
  count of shaders built after the first frame is 0 (`gl-probe.mjs`); the time `buildIsland` takes, said.
- Then the owner plays it on her video card, alone and in two windows, with F8.

## «Ready» for the deploy (the owner may move this bar)

All five slices; every test above passes on the island; she has played it alone and in two windows; `node
tools/deploy-test.js` passes and the deploy packs `shared/worldgen/` and the new files. Strangers play on the public
server: do not hand her a deploy before that, and never run it.

## Stop and ask the owner

- Before slice 5 (it moves the old tests' places and names what to delete).
- If a slice cannot keep the old game working behind the switch, or needs a new dependency.
- If players' records hold anything the switch would break.

## Not in this task

МИД's and the towns' streets and buildings, the look (darkness by `gloomAt`, textures, the canyons' red walls), quests'
texts, the lore, finer far land (LOD beyond the one far mesh): each is a task of its own.
