# VILLAS (was HOLLOWS): progress. Scratch: cloud /home/claude/hollows-agent/{base,game}; the task: tools/worldgen/VILLAS-TASK.md

## Phase 0: measured BEFORE (island 1 as on the device 20 Nov)
- `node tools/pace-bot.js --hours 3 --to 21` (archer): level 10 at 29.0 min, level 20 at 101.1 min, 21 at 110.4; 517 kills, 0 deaths;
  her time: going 84 %, fighting 7 %, waiting 8 %.

## 20 Nov, first deliverable: the villa's look (IN THE CLOUD COPY; nothing of the game changed on the device yet)
- `shared/config/villa.js` (the layout), `shared/villa-parts.js` (its parts as boxes), `tools/blender/villa.py` (the model from
  those very boxes; textures: the MegaKit's plaster, timber and stone, CC0; no Higgsfield).
- The model: 32 x 19 m house on a 32 x 48 m lot, 14.3 m high (three storeys + a glass box on the roof); 3354 triangles near,
  502 far, 56 for the lit panes; 10 materials; 415 KB.
- Pictures (Blender's Cycles, not the game yet): `tools/headless/out/mansion/day.jpg`, `day-side.jpg`, `night.jpg`,
  `cutaway-0.jpg`, `cutaway-1.jpg`, `cutaway-2.jpg` (each storey with everything over it taken away).
- The Sim already walks it (a script, the test comes): in by the door, up both stairs, to the boss's place, a jump under a
  ceiling stays under it, back down and out; a glass wall and a terrace's rail hold her.
- grab3d's «Luxury Beach House»: not in `tools/free-assets/grab3d/` when looked for; the villa by script goes on.

## Next
- monsters.js / herd.js rules (done in the cloud: packs that notice as one, floors, stairs), the test, the page's view, the bots.

## 20 Nov, later: the villas, the dungeons' packs and the kiting rules APPLIED to the owner's folder
(patches `_to_delete/hollows-agent/x/villas.patch`, `x2/delta.patch`, new files from `x/new.tgz`; originals of the changed files: `backups/hollows-20nov/`)
- New: shared/{villas,villa-parts,villa-ways,storeys}.js, shared/config/villa.js, client/villa-view.js, assets/models/villa/villa.{glb,json},
  tools/blender/{villa.py,villa-parts.mjs}, tools/{villas-test,villa-bot,dungeon-bot}.js, tools/headless/zone-shots-villa.mjs.
- Changed: shared/{grid,hero,monsters,herd,dungeons,progress,island,island-packs,archer,assassin,healer,warlock,pet,feats}.js,
  shared/world/dungeon.js, shared/worldgen/{stops,roads}.js, shared/config/{worldgen,dungeon,bestiary}.js, client/{island,map-cards}.js,
  tools/{dungeons,monsters,archer,island-forest,island-places,map-asks}-test.js, tools/lib/{pace-bot.js,world-print.json}, tools/headless/zone-shots.mjs,
  package.json (villas-test in test:fast), README, PLAN, CLAUDE.md.
- `node tools/world-same-test.js --save` was run ON PURPOSE: only «dungeons: changed» (packs where single creatures stood).
- The island of the game (seed 1): 7 villas, their crowds of levels 5, 6, 9, 10, 14, 18, 20; 95 packs, ~400 creatures of theirs.
  Six seeds: 6–8 spots each, worldgen-test 17 of 17 with SEEDS=1..6.

### Checked ON THE DEVICE
- `npx eslint .`: 0 errors, 0 warnings; `npx tsc -p .`: clean.
- test:fast file by file: all pass but `tools/map-asks-test.js`, which fails on ANOTHER agent's `W.parts` (shared/weather.js), not on the villas'
  (it passed 18 of 18 before that file came). villas-test 8 of 8; monsters-test with the two new tests; dungeons-test 11; online-test 36; island-test 22.
- `node tools/villa-bot.js` (an archer two levels under the crowd, 10 min, in the cloud copy; the same code): on the grounds 16–28 kills a minute
  against 4–7 roaming; ×1.2–3.3 the experience (seven villas: 1.17, 1.57, 1.62, 2.40, 1.72, 3.27, 2.85); fighting 34–67 % of the time against 6–14 %;
  0 deaths in 10 min at each (she flees 0–4 % of the time). Before `worth` (0.35 of a kill's experience) the first minutes ran at 8 times the land's pace.
- `node tools/pace-bot.js` (the whole zone, archer): before all this level 10 at 29.0 min, level 20 at 101.1, 0 deaths, fighting 7 %;
  with the villas 28.3 and 113.4; with the kiting rules too 28.4 and 123.4, 0 deaths, fighting 6 %, waiting 29 % (the bot now stands and waits for
  a villa's crowd to be back instead of roaming: its own way of choosing, ±20 % by a small change as ZONE1-PACE.md says). The zone did not collapse.
- Online (villas-test): on a villa's grounds the first snapshot carries 38 creatures in 1796 bytes, then 277 bytes a snapshot calm, 447 in a fight,
  914 at worst; the room steps 38 creatures (the rooms' packs only with a player within 36 m). PROTOCOL stays 13: nothing new on the wire.
- Headless Chrome (cloud, the same code, island 1, villa-5): no page error, no shader built after the villa is first in view (132 linked, the same
  at every shot). Draw calls a frame: from the lawn with its crowd low 149 / mid 195 / high 207; on the first floor among ~25 creatures 226 / 265 / 292;
  triangles 0.63 M / 1.47 M / 1.70 M (the world's; the villa itself is 3358). Sheet: `tools/headless/out/hollows/sheet.jpg`.
- Kiting, measured: running straight from a creature for 3.5 s, before: 0 blows, it fell 8–24 m behind (wolf 10.6, orc 18.9); now 2–3 blows, 1.6–2.8 m behind.
- Dungeons (`node tools/dungeon-bot.js`, Бобруйск, 15 min): before the kiting rules an archer of level 8: 58 kills, 9 880 XP an hour, 0 deaths. With them
  she fell at once (a flight dragged pack after pack: the leash was 70 m), so `DEN.leash.mob` is 32 m now: level 8: 100 kills, 19 628 XP an hour,
  1 death; level 16: 14 kills and a death. The bot does not come back after a fall (it rises at a place outside), so these are single dives, not a
  clearing: THE DUNGEONS' BALANCE IS NOT PROVEN and wants a person's play (packs of 4–5 at ×2 that run as fast as she does).

## Not done
- The glens and the quiet nooks by Hope (the task file's phase 7, with notes): not started.
- A cutaway of the roof: not built; the camera stays in the room by the walls' and ceilings' boxes (it asks them with a height already).
- Not looked at in the owner's browser: only headless pictures. The first-floor and top-floor pictures of the sheet were taken before the rooms were lit
  (the villa took its own roof's shadow); the ground floor's after.
