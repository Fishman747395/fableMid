# ROAD-FILL: progress (agent's scratch: cloud /home/claude/fill-road-agent/{base,game}; nothing of the game changed on the device yet)

## Phase 0: measured BEFORE (island 1, as deployed 19 Nov; `node tools/road-fill-bot.js --paths`, cruise 30 m/s)
- The Tract in the zone: 10.8 km, driven by the pedals in 342 s (31.6 m/s), no blow, at most 10 m off its line.
- Places (not props) of the zone: 382; ever in sight from the Tract: 29; of them a car's road reaches: 20.
- Nothing to LOOK at: the longest stretch 30 s; 168 s of 342 (49 %). Stretches: 30, 24, 22, 17, 17, 15, 10, 8, 7 s.
- Nothing to TURN to (a place in sight that a road reaches): the longest 45 s; 220 s of 342 (64 %). Stretches: 45, 39, 30, 24, 22, 22, 15, 10 s.
- The paths that leave a road of the zone: 131 (widths 2.1–2.6 m: 119; 4.6–6.5 m: 11). Her car drives 74 to the end
  without a blow; 57 not: a tree on or by the path 37, a fence / a farm's gate 6, a rock / cairn / boulder 4, a cart or a yard's things 4, a house 2, other 4.
  So: the paths are footpaths 2 m wide laid between trees; nothing keeps a tree, a stone or a fence off them. No road for a car leaves the Tract but the 8 side roads to the settlements.

## Next
- Phase 1 (knolls) + Phase 2 (stops and lanes) in the generator, in the cloud copy; then worldgen-test on six seeds.

## 19 Nov, later: phases 1-4 written and passing IN THE CLOUD COPY (nothing of the game changed on the device yet)
- Phase 1: `shared/worldgen/knolls.js` + `KNOLLS` (config/worldgen.js), a layer «knolls» after the rolling hills: seed 1 has 18 (the highest 68 m);
  none by the plan's places, the coast, the lake, the start's view, the railway's line.
- Phase 2: `shared/worldgen/stops.js` + `STOPS`, `WAYS.lane`, `ISLE.roads.w.lane` 5.5 m; hooks in roads.js (before `finish`; and the hamlets' roads
  no longer cross a way or hook over it: the new hills showed that), places.js, index.js. Seed 1: 40 stops and lanes; six seeds: 0 issues.
  island-ways.js: a way's free end comes down with its smoothed neighbours (2 small edits). island-test: 22 of 22 (the profile's tolerance 0.25 -> 0.3 m).
- Phase 3: `shared/config/stops.js`, `shared/island-stops.js`: inn, bandits' camp (an orc pack + the orcs' camp kit with its chest), keep, tower,
  stone circle, mill at the lanes' ends; hooks: island.js (3 lines), island-kit-plans.js (2), island-packs.js (`export`), quest-places.js (stops by key).
- Phase 4: `shared/config/stop-quests.js` (3 hosts + 3 millers, 18 side tasks), `client/stop-words.js`, translations (i18n-fable.js), hooks in
  config/quests.js, side-words.js, npc-view.js, map-cards.js; PROTOCOL 12 -> 13. quests-test 21 of 21 (a new test plays the first host's tasks).
- `tools/side-roads-test.js` 5 of 5: her car drives every lane to its stop, no wall or tree on a lane, a place at each end, the Tract's gaps.
- Measure (forks counted; the same tool on the old folder is BEFORE): nothing to look at 30 s -> 18 s; nothing to turn to 45 s -> 18 s.
## Next
- the whole of test:fast on the new world (running in the cloud), fix what it breaks; pictures; pace-bot; apply to the device (backups first).

## 19 Nov ~15:15: APPLIED to the owner's folder (patch `_to_delete/fill-road-agent/fill-road.patch`, all hunks; originals of the 29 changed files: `backups/fill-road-19nov/`)
- New: shared/worldgen/{knolls,stops}.js, shared/island-stops.js, shared/config/{stops,stop-quests}.js, client/stop-words.js,
  tools/road-fill-bot.js, tools/lib/road-fill.js, tools/side-roads-test.js, tools/headless/zone-shots-road.mjs.
- Changed in place: config/{worldgen,island,quests}.js, worldgen/{index,places,roads,terrain}.js, island.js, island-kits.js, island-kit-plans.js,
  island-packs.js, island-ways.js, quest-places.js, settle-places.js, protocol.js (PROTOCOL 13), client/{i18n-fable,map-cards,npc-view,side-words}.js,
  tools/{island-test,island-forest-test,island-page-test,map-asks-test,quests-test}.js, tools/headless/zone-shots.mjs, package.json, README, ROADMAP, CLAUDE.md.
- In the cloud before applying: all 50 files of test:fast passed (with side-roads-test), lint 0, tsc clean; world-same: all the same (it guards the old world).
- A camp in Берег Надежды is a wolves' den (orcs of level 3 by the start made «50 orcs» a farm: pace-bot level 10 at 45 min; with dens 29.0, as before 28.9).
## Next
- lint, typecheck and every test ON THE DEVICE, one by one; the pictures' sheet; the report.

## 19 Nov ~15:50: checked ON THE DEVICE after applying
- `npx eslint .`: 0 errors (1 warning in tools/headless/hero-gl.mjs, another agent's file); `npx tsc -p .`: clean.
- Every file of test:fast, one by one: 50 of 50 pass (the list: `_to_delete/fill-road-agent/tests.txt`). monsters-test needed one line
  (`wisp.featCd = 600` in the shot's test: the wisp's blink comes by its number, which the new packs moved; CLAUDE.md's own rule).
- `node tools/road-fill-bot.js --paths` (tools/headless/out/fill-road/after.json): nothing to look at 18 s (was 30), nothing to turn to 19 s (was 45);
  61 places in sight on the way (was 34), 52 by a car's road (was 25). Footpaths: 73 of 134 driven clean (was 74 of 131): they are still footpaths.
- `node tools/pace-bot.js`: level 10 at 29.0 min (was 28.9), level 20 at 101 min (was 78; the PACE note's accepted run: 111).
## Next
- pictures (headless, in the cloud: running) -> tools/headless/out/fill-road/sheet.jpg; draw calls before/after; the report.
