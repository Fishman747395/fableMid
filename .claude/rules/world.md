---
paths:
  - "shared/{world,old-map,map,island,forest,trees,floors,home,villas,villa-parts,villa-ways,deep-map,dungeons,noob,noob-island,noob-kits}.js"
  - "shared/island-*.js"
  - "shared/hope-*.js"
  - "shared/world/**"
  - "shared/worldgen/**"
  - "shared/config/{world,worldgen,island,landmarks,villa,deep,dungeon,hope-town,hope-quests,noob,stops,stop-quests,city-trees}.js"
  - "client/{trees,tree-looks,tree-wear,tree-shapes,forest,forest-air,landmarks,hope-town-view,hope-words,noob-view,noob-words,stop-words}.js"
  - "client/real-city-*.js"
  - "client/island*.js"
  - "tools/{world-same,worldgen,forest,trees,fronts,villas,deep,dungeons,hope,noob,side-roads,island-places,island-forest}-test.js"
  - "tools/worldgen/**"
  - "tools/dungeons/**"
  - "tools/blender/{villa,palace}.py"
  - "tools/hf/landmarks.py"
  - "assets/models/landmark/**"
---
# Recipes: the map (the island, forest, trees, towns, the villa, dungeons, landmarks, Росток)

**Change the map** (a street, a bridge, a city's data, the forest, where the game is played): its builder in `shared/world.js`, `shared/world/*`, `floors.js`, `forest.js`, `trees.js`, `home.js` → `node tools/world-same-test.js` names what changed (meant: `--save`, and say so) → `npm run test:fast`. The island: its plan's numbers `config/worldgen.js`, `config/island.js` → `SEEDS=1,2,3,4,5,6 node tools/worldgen-test.js`, look from above: `tools/worldgen/render.mjs`, in the game: `tools/headless/world-shots.mjs`. Its mountains (`MOUNTS`: only inside the rim, `worldgen-test "move nothing"`): the horizon from the zone in seconds, `node tools/worldgen/horizon.mjs`, before the game's own pictures (minutes a frame). The first zone's stops at the ends of dirt lanes: `STOPS`, `KNOLLS` there (`worldgen/stops.js`, `knolls.js`), what stands at one `shared/island-stops.js` + `config/stops.js`, its hosts' tasks `config/stop-quests.js` + `client/stop-words.js` → also `node tools/side-roads-test.js`, `node tools/road-fill-bot.js` (the gaps).

**Change the forest:** how thick, how tall, how far from a road: `FOREST` (`config/core.js`) → `node tools/forest-test.js` (a car drives its road, she walks between its trunks). How it looks: the trees in `WOOD` and `LOOK` (`client/tree-looks.js`), the fallen leaves in `FLOOR` (`client/forest.js`), the haze, the light and the falling leaves in `AIR` (`client/forest-air.js`) → `tools/headless/forest-probe.mjs` (pictures, and draw calls and triangles a frame: say them before and after). A crown's lobes, the forest's dress and rim, the swap of near and far: `tree-looks.js`, `tree-wear.js`; with no browser: `trees-dump.mjs` + `trees-soft.py` (seconds). The page draws only the Sim's trees: never a tree of its own.

**Add trees to a map** (a new city, a park): in `buildMap` after `growTrees(W)`, `W.trees.plant([{x, z, kind, s?, y?}])` (`kind`: a key of `TREES.kinds`; `own: true` if the map already made the trunk's wall; a tree gets its height by its kind and its crown by the room to the nearest wall) → `node tools/trees-test.js`. A list the older builders fill is emptied there, so its old drawer draws none. A new KIND: its line in `TREES.kinds` (`config/core.js`: height, crown) and in `LOOK` (`client/tree-looks.js`: trunk's shape, bark's colour, clusters, the far ball), its crown's picture on black cut out by `tools/hf/cutout.py` into `assets/tex/tree-crown-<kind>.png`, the game's `.webp` of it by `tools/textures/web-pics.py` (its `PICS`) → `tools/headless/tree-probe.mjs` (pictures and counts: say them before and after).

**Add a landmark** (a known building or statue as a model of its own): its line in `shared/config/landmarks.js` (where on the city's map, its front's yaw, its true size; `clear` if it stands in the place of the map's houses: those wholly under it are not drawn, the Sim's walls stay the map's, so make it cover them) → its raw model fitted by `python3 tools/hf/landmarks.py` (`TURN` until `tools/hf/preview.py` with `YAW=0` shows its front) into `assets/models/landmark/` → `node tools/looks-test.js` → look: `tools/headless/city-shots.mjs <folder> mark`. A model that is not good enough keeps its line with `show: false`; a building an image-to-3D model fails at is built from numbers in Blender (`tools/blender/palace.py`).

**Change the city's fronts** (`assets/tex/facades.jpg` + `tex.json`, packed by `tools/textures/pack.py`; drawn by `client/real-city-facade.js`): a front's picture repeats up the wall, so a door lives only in a one-cell picture (`shop`, or `entry` `of` a kind), stood on the ground storey every `ENTRY.every` m of a wall, counted from the wall's corner (`aWall`: `client/real-city-walls.js`) → `node tools/fronts-test.js` → look by day and `NIGHT=1`, and `GFX=low` (painted fronts): `tools/headless/city-shots.mjs`.

**Change the town of Hope** (Город Надежды: `shared/hope-town.js`, where it stands: `hopeAt`, the world's `W.cities.hope` or the plan's village): its streets and houses' numbers `config/hope-town.js`; its townsfolk's rounds `hope-folk.js` (her game's, replayed steps never counted twice), their tasks `config/hope-quests.js` (appended to SIDES; `again`: never kept as done), words `client/hope-words.js`; drawn by `client/hope-town-view.js` → `node tools/hope-test.js` → look: `tools/headless/hope-shots.mjs` (`NIGHT=1`).

**Change the villa** (one design at every spot; `shared/config/villa.js` is its ONLY layout): a storey's rect and walls, a stair, a thing → `python3 tools/blender/villa.py --shots` (the model from the very boxes the Sim walks: `villa-parts.js`; look at `tools/headless/out/mansion/`) → `node tools/villas-test.js`; a box of `W.solids` with `base` hangs (a floor, a rail upstairs: `grid.js`); a creature finds the door and the stairs by `villa-ways.js`; its packs' numbers `VILLAS`, measured by `node tools/villa-bot.js`.

**Add or change a dungeon:** its line in `DEEP` (`config/deep.js`; the old world's: `DUNGEONS`, `config/dungeon.js`): MID's plan, its levels, MID's families → our kinds (a sort: `'wolf/ice'`) of tiers its first level has opened, its wardens and boss with their names; a plan of MID's anew: `node tools/dungeons/import-mid.mjs <MID's 60a-bigdun-data.js>` → `node tools/deep-test.js`, `node tools/dungeons-test.js`, `node tools/world-same-test.js --save` (say so).

**Change the trainee island or a lesson** (Росток, the map `noob`: a heroine under level 5 begins there, `client/which-game.js`; README «Остров новичков»): the island's numbers, places, packs and `LESSONS` in `config/noob.js` → its builder `shared/noob-island.js`, its places' things `noob-kits.js`, a lesson's rule `shared/noob.js` (where she is among them is her level and experience, a lesson's mark `to`: never keep it apart, and keep the marks growing), its words `client/noob-words.js` → `node tools/noob-test.js`, `node tools/noob-bot.js`, look: `tools/headless/noob-shots.mjs`.
