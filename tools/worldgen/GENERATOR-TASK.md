# Task: the world generator, stage 1 (a prototype that draws pictures)

For a new session on **Fable 5.2 with high reasoning effort**. Read `CLAUDE.md` first: its rules stand. Talk to the
owner in Russian; she is learning, explain the why. She streams: no secrets on screen.

## What was agreed (15 Nov 2026, with the owner)

The world is made anew. The plan she approved is `tools/headless/out/worldgen/world-plan-v6.jpg`; the script that
draws it, `tools/worldgen/plan-map.py`, holds every number of it (zones, roads, rivers, places) and is the spec.
The lore and the tables: the doc «Мир GtaMidFable — черновик», section «Земли мира»
(https://claude.ai/artifact/JA2YGTDfDVnMaAJcgU6pca, read it with the Docs tools).

- An island 20 x 20 km, the sea all round (no unseen walls).
- **МИД is the fallen city on a peak in the middle**, a rift with one bridge round it, a crater round that (rank A,
  levels 60-89), a ring of mountains round the crater with ONE pass, in the north-west.
- The game starts in **Город Надежды** (the Defenders' HQ) in the south-west corner. The player's way: the Tract,
  east along the south, north along the east, west along the north, the pass, the old ring road of МИД, the bridge.
- Twelve lands by level (the table in the doc), creatures by tier as `config/bestiary.js` has them, six dungeons with
  their entrances in the lands (not a row of portals by a city), names and levels as `config/dungeon.js`.
- **Warsaw is NOT on the island**: it stays a place behind a portal (as now), levels 22-45, by the invented port town
  Порт Рассвет (working name) in the south-east corner. Minsk is on hold: not on the map.
- Half an apocalypse: the nearer to МИД, the fewer people, the more wrecks, ruins, abandoned villages. An abandoned
  railway Hope - Port - МИД (no trains: an embankment to walk and drive).
- **The crater must not be seen from outside**: the rim is higher than anything outside it; the rift's oddities
  (crystals, floating rocks, dragon bones) exist only inside. The pass is the moment the view opens.
- Darkness by the distance to МИД (bright at Hope, permanent dusk in the crater, night at МИД): that is the look's
  task, NOT this one. Only leave a function `gloomAt(x, z)` 0..1 the look can read later.
- Cars matter: roads are the map's skeleton. Dirt tracks, fords, a bridge over the gorge, a salt flat for races.

## What to build in stage 1

A generator in NEW files (`shared/worldgen/*.js`, numbers in `shared/config/worldgen.js`), which the game does not
import yet. From a seed it gives, the same on every machine:

1. **Heights** on a grid: the crater, the rim, the peak, two spurs, the west cliffs, hills by land, with erosion so
   that valleys look like valleys.
2. **Rivers by flow**: from the rim down to the sea outside, into the rift inside; lakes where water gathers. A river
   never runs uphill.
3. **Lands** (the twelve) and biomes by height and wetness inside a land; forests thick where the plan says.
4. **Roads**: the Tract, side roads, the old ring and radials, dirt tracks, found as paths with a price for slope;
   no paved road steeper than `BRIDGE.grade` (0.07, `config/world.js`); bridges where a road crosses water; the three
   tunnels (shut).
5. **Places**: towns, villages, camps, dungeon entrances, the Warsaw portal, by the plan; side places (quests, bosses,
   races, ruins, wrecks) by rule, as `plan-map.py` does it.

And a tool `tools/worldgen/render.mjs` that writes pictures of it from above (the same view and legend as
`world-plan-v6.jpg`, plus a heights picture) into `tools/headless/out/worldgen/`, for 3 seeds.

## Rules that shape it

- Pure functions, no DOM, no three.js, no `Math.random()`, no clock: `rng(seed ^ its number)` (`shared/noise.js`),
  a stream of its own for each layer, so that a later layer does not shift an earlier one.
- Metres, x east, z south; the island's middle is the generator's own origin for now.
- Every tuning number in `shared/config/worldgen.js` with its unit. No magic numbers.
- Building must stay in seconds (today's `buildMap` takes about 3 s); say the time you measure.
- Do NOT touch `shared/world.js`, `shared/map.js`, the game, the tests' places, `PROTOCOL`, the server. Do not deploy.
- Small steps, in the foreground. Keep `tools/headless/out/worldgen/PROGRESS.md`: what is done, the next step.
- New files only; any edit of an existing file is a read-modify-write of exact strings.

## How it is proved (not by eye, not by yourself)

`tools/worldgen-test.js` (added to nothing yet; say so):
- the same seed gives the same world (a hash), another seed another one;
- every river goes down all its way and ends in the sea, a lake or the rift;
- every paved road is within the grade; every place of the plan is reached by road from Город Надежды, and the
  crater only through the pass;
- from no point outside the rim is the crater's floor seen (rays over the heights);
- on the Tract, the share of its length within 1 km of a place worth stopping for (the plan has 95%).
Then the pictures beside `world-plan-v6.jpg` for the owner: she decides.

## Stop and ask the owner

- Before stage 2 (putting the generator into the game, moving the tests' places, the cities' streets): it needs her
  yes on the pictures.
- If a rule of the plan cannot be kept (a road that cannot be both short and under 7%, a river that must cross the
  rim): say which, with a picture, and offer two ways.

## Not in this task

МИД's and the towns' street plans, buildings, the look (darkness, textures), quests' texts, the lore, loading the land
in pieces round the player (streaming) and LOD: each is a task of its own after stage 1.
