# What of the old world is dead after the switch (slice 5 of STAGE2-TASK.md)

16 Nov 2026. The island is the default map (`serve.js mapName`, `shared/island.js MAPS[0]`, `new Sim()`); the old world
is kept behind `MAP=world` (`start-world.bat`). **Nothing was deleted.** This is the list for the owner: what could go,
what must stay as long as the old map is the fallback, and why each is believed so. How it was found: the import graph
of every `.js` of `client/`, `shared/`, `server/`, `tools/` (entries: `client/main.js`, `serve.js`, `server/net.js`),
and, for every `export`, a count of the files that name it.

## 1. Dead on BOTH maps: no file is, a list of exports is

**No whole module of `client/`, `shared/` or `server/` is unreachable.** Every one is imported from `client/main.js`,
`serve.js` or `server/` (`client/rec.js` by its `<script>` in `index.html`). The reason is two static imports:
`shared/island.js` imports `shared/map.js` (`buildMap` for `MAP=world`, and `freeSpot`), which imports the whole old
builder; `client/game.js` imports every old drawer and calls it only `if (old)`.

Exports that no other module of the game and no test names (the name stands once in its own file: its declaration).
They were dead before the switch too; the switch changes nothing for them. Safe to delete one by one (lint will say
if a file's own code used it):

| file | exports nobody names |
|---|---|
| `client/aircraft.js` | `makeGunship`, `makeJet` |
| `client/drop.js` | `freeOwn` |
| `client/hero-model.js` | `warmModels`, `HeroModel` (the file is alive: `loadModel` is used by `views.js`, `plants.js`) |
| `client/sprites.js` | `loadSheets`, `setWingCamera`, `MonsterSprite` (imported only by `hero-model.js`) |
| `client/stadium.js` | `MidView` |
| `client/i18n.js` | `setLang` |
| `client/monster-models.js` | `MODEL_KINDS` |
| `shared/config/heroes.js` | `WINGS`, `FALL`, `CLIMB`, `CMD`, `SPELL_L`, `spellsOf`, `RATING` |
| `shared/config/items.js` | `RAR`, `BONUS_NAMES`, `upgPrice` |
| `shared/config/monsters.js` | `CAMP_LEASH` |
| `shared/config/vehicles.js` | `RAM`, `RUNOVER`, `CAR_BLAST`, `CAR_HP` |
| `shared/config/world.js` | `ACTIVE_R`, `VIEW_R` |
| `shared/progress.js` | `tiersAt` |

Note: `shared/config/heroes.js`, `items.js`, `monsters.js`, `token.js` and the aircraft of `vehicles.js` are «the old
game's numbers, waiting for their systems' rewrite» (CLAUDE.md): dead today on purpose. Not this list's to judge.

## 2. Alive ONLY for the old map (the fallback behind `MAP=world`): keep while the fallback is kept

These are reached on the island's page and server only as imports; nothing of them runs there. If the owner ever drops
the old map, all of this goes together (and `tools/world-same-test.js` with its print).

**The Sim's side** (reached only through `shared/map.js buildMap` → `shared/world.js`, `hq.js`, `home.js`, `floors.js`,
`gta/decor.js`; the graph with those five cut reaches none of them):

- `shared/world.js`, `shared/world/land.js`, `ground.js`, `roads.js`, `city.js`, `places.js`, `new-lands.js`,
  `vegetation.js`, `roadside.js`, `metro-plan.js`, `real-city.js`
- `shared/world/warsaw-data.js` (6.3 MB), `shared/world/minsk-data.js` (1.3 MB)
- `shared/mountain.js`, `shared/roadside.js`, `shared/hq.js`, `shared/home.js`, `shared/floors.js`, `shared/gta/decor.js`
- NOT in this list, used by the island too: `shared/world/dungeon.js`, `dungeon-data.js`, `util.js` (the six dungeons
  are laid by them: `island-doors.js`), `shared/map.js` (`freeSpot`, `floorAt`, ...), `shared/forest.js`, `trees.js`,
  `grid.js`, `noise.js`, `roads.js`; `shared/metro.js` is imported by `client/city-chunks.js` as well.

**The page's side** (called only `if (old)` in `client/game.js`: lines `buildScene`, `farMountain`, `buildStadium`,
`buildGtaScene`, `buildHq`):

- `client/farmountain.js`, `client/stadium.js`, `client/hq-view.js`, `client/gta-scene.js`, `client/gta-scene/*`
  (`airfield`, `city`, `country`, `pier`, `police`, `stunts`, `turf`, `util`), `client/aircraft.js`
- `client/scene.js buildScene` and what only it draws (`scene-outer.js`); `scene.js` itself stays: `makeRenderer`
  (main.js) and `roadTexture` (`island-roads.js`) are the island's too.
- Built on both maps but with nothing to draw on the island (its lists are empty: `W.cities`, `W.realCities`, `W.urb`,
  `W.lamps`): `client/city-chunks.js` (`CityChunks`), `client/real-city-*.js` (`buildRealCities`), `client/landmarks.js`,
  the city lamps of `client/night-lights.js` (`lampsOf`). They would draw Warsaw again if Warsaw is laid on the island
  (PROGRESS.md «What Warsaw needs»): keep.

**The tests and tools of the old map** (they build it by name: `buildMap()`, `tools/lib/creatures.js`, or
`document.body.dataset.map = 'world'`): `world-same-test.js` + `tools/lib/world-print.json`, `traffic-test.js` (new: the
street, the drivers, the police, the kerb, the ramp), `warsaw-test.js`, `floors-test.js`, `streets-test.js`,
`forest-test.js`, `trees-test.js`, `dungeons-test.js`, `look-test.js`, `looks-test.js`, `fronts-test.js`,
`page-test.js`, `online-test.js`, `online-cars-test.js`, `daytime-test.js` (its room), `serve-test.js` (its room), and
the old-world parts of `monsters-test.js`, `pet-test.js`, `progress-test.js` (`OLD.`). The headless picture scripts
whose recipe now says `MAP=world`: `archer-`, `assassin-`, `blow-`, `city-`, `daynight-`, `dungeon-`, `floors-`,
`healer-`, `hero-`, `juice-`, `look-`, `monster-`, `paint-`, `warsaw-shots.mjs`, `shots.mjs`, `blow-gl.mjs`,
`juice-probe.mjs`.

## 3. A cost of keeping the fallback this way (a finding, not a deletion)

The island's page and the public server still LOAD the old world's code and data, because the imports are static:
`shared/world/warsaw-data.js` (6.3 MB) and `minsk-data.js` (1.3 MB) are fetched and parsed by a page that never builds
them, and the server holds them in memory. Curing it needs `mapOf` to import the old builder only when asked
(`await import('./map-old.js')`), which makes `mapOf` (and so `client/game.js`, `serve.js`) wait: a change of its own,
not done here. The old systems that have no place on the island yet (PROGRESS.md): the street's traffic and the police
(`W.street === false`), the invasions (`shared/raid.js` asks `W.cityAt`: the island has no city, so none ever comes),
the show of every kind, the starter pack by the start, the shop's kiosk, Warsaw.

## 4. Scratch files that can go (an agent may not delete)

- `_to_delete/xfer-switch.tgz` (61 MB), `_to_delete/xfer-switch2.tgz` (4 MB), `_to_delete/xfer-switch3.tgz` (the
  check on this computer): this session's copies.
- `backups/switch/`: the files as they were before this slice (keep until the owner has played the switch).
- From earlier slices, already listed in PROGRESS.md: `backups/stage2/island-roads.client.js`,
  `backups/stage2/xfer-roads.tgz`, `_to_delete/xfer-forest*.tgz`, `_to_delete/xfer-places.tgz`, `backups/stage2/slice3/`,
  `backups/stage2/slice4/`.
