# The road map (the owner's order, 16 Nov 2026)

The order of the work from here, step by step: each step is done, proved and seen by the owner before the next.
English for the agents; the owner's summary of it is in Russian in the chat. A step's details go into its own task
file when it starts. Budget: Opus for most; Fable only for hard 3D/look work (`FABLE-LATER.md` lists what Opus did
that Fable may look at again).

## A. The island anew: plan v7 — **built 17 Nov** (all tests pass; the owner has not played it yet) (`tools/worldgen/plan-v7.py`, `tools/headless/out/worldgen/world-plan-v7.jpg`)

МИД at the top in the middle behind a half-ring of mountains (the sea behind it, one pass in its south); the start as
before (Город Надежды, south-west); the lands in bands by level from the start up to МИД; one big lake and one sea
bay instead of the twelve rivers. Task file: `tools/worldgen/STAGE3-TASK.md`.

1. The generator's geometry: МИД off the middle (the crater, the rim, the rift, the peak, the pass measured from МИД,
   not from 0,0); the half-ring of mountains meeting the north sea; the pass in its south.
2. The lands by plan v7 (bands by level, borders wandering), not by bearings round МИД.
3. The water: no rivers; one big lake; the sea bay (Рассветная бухта).
4. The places, doors, portal, the Tract and the other ways by plan v7.
5. The island on top of it (`shared/config/island.js`: the spire, the start, the wall) and everything that is laid
   over the land by rule (forest, ground, props, packs, sites) comes out right by itself; the tests find their places
   by what they are.
6. Proof: `worldgen-test` on six seeds, every island test, `test:fast`, pictures from above and on the ground; then
   the owner plays it.

## B. The first 20 levels (Берег Надежды 1–10, Южные луга 10–21): a vertical slice

1. The way of the player: a map of the zone with the route, the minutes and the levels; a bot that plays the route
   and measures the time to level 10 and 20; a test of how long a road goes with nothing worth stopping for.
2. The talk as a scene «as in GTA San Andreas»: the camera on the two of them, bars top and bottom, the lines. — **built 17 Nov** (`client/talk-scene.js`; the elder's own model `assets/models/npc/elder.glb` by `tools/hf/npc.py`; the owner has not looked yet)
3. The village of Hope alive: the elder (a rigged model), the other would-be heroes about (LORE.md), signs.
4. The tasks online (the room counts the kills; needs the owner's yes: it touches the server). — **built 17 Nov**
   (the room begins them as she comes in, counts a kill for each player who struck it, keeps them with her level in
   `DATA`; PROTOCOL 8: `me.quest` when it changes, a page of another tongue turned away at the door; `tools/quests-test.js`;
   the owner has not played it yet)
5. The zone filled by the route: packs by level, places worth stopping for, landmarks seen from afar, the first
   dungeon (Бобруйск).
   — **dressed 17 Nov, first pass** (`tools/worldgen/ZONE1-TASK.md`): MegaKit houses in the places, 22 kinds of
   kits, fields and paths, 25 plants, smoke; `tools/zone-test.js`. Beside the concept art: `tools/headless/out/zone1-vs-concept.jpg`.
   Left: the meadows are flat and their horizon empty (the terrain's relief, the mountains far off), the light is
   noon's; the pace's fixes (`tools/worldgen/ZONE1-PACE.md`); the town's gate and wall (no model).
   — **second pass 17 Nov** (three agents: `tools/worldgen/AGENTS-17NOV.md`, `MAP-TASK.md`, `RELIEF-TASK.md`,
   `FILL-TASK.md`): rolling hills (`ROLL`), the far view to 21 km, camps of light tents, patchwork fields, 18 mills,
   89 km of paths, stone circles on tops, a thing by every road each 75–150 m; the map on M dragged, zoomed, with
   cards. Left: pictures on the hills (`zone-shots` camp-path, patchwork, circle, strand, crossing, woodcut), the ring
   seen from the start, fences by farms, animals in the fields, the meadow's grass and the trees' look, the island's
   houses and fields painted on the map, gl-probe with the far plane on the owner's card.
   — **evening 17 Nov** (four agents: `tools/worldgen/AGENTS-17NOV-EVENING.md`; WORLD): the hills 1.3 times as steep
   (fields' slopes with them: as many farms), the Southern Gates (an arch across the Tract, towers, a wall round the
   town), fences along the roads by farms with gates, pens with a shelter, pastures, the beasts' places (their drawer
   waits for Quaternius' «Farm Animals»), the view from the start to МИД's spire (no forest in a wedge towards it).

   — **the road made full, 19 Nov** (`tools/worldgen/ROAD-FILL-TASK.md`; the owner drove it: «much more to see, paths I could not
   drive into»): knolls (`worldgen/knolls.js`), 40 stops by the zone's roads each with a dirt lane a car drives
   (`worldgen/stops.js`, `island-stops.js`: inns, camps, keeps, towers, stone circles, mills), 18 side tasks of their hosts
   and millers (PROTOCOL 13), `tools/road-fill-bot.js` (nothing to turn to: 45 s → 18 s), `tools/side-roads-test.js`.
   The owner has not driven it yet. Left: a tower she can climb, models for the hosts, footpaths clear of trees.

## C. Later

The cards (pets that are tamed, cars to ride and collect, AI agents' cards: LORE.md); the new taming is built (17 Nov: cards of any tier from any creature, a 3 s cast, then the kill decides; README «Приручение и карты»), not yet played by the owner; the other lands one by one;
the look polished last.
