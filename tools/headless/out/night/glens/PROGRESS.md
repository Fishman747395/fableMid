# GLENS: progress. Scratch: cloud /home/claude/glens-agent/{base,game}; the task: tools/worldgen/GLENS-TASK.md

## Phase 0: measured BEFORE (island 1 as on the device 20 Nov, in the cloud copy)
- `node tools/pace-bot.js --hours 3 --to 21` (archer): level 10 at 28.4 min, level 20 at 123.4, 21 at 137.9; 579 kills, 0 deaths;
  going 64 %, fighting 6 %, waiting 29 %.
- Round Hope (3 km): 171 packs' homes (the zone's every ~420 m), 14 stops, 2 villas; the land is evenly filled: «empty» is
  measured by the distance to the generator's packs, stops, places, villas and ways.
- Nothing of the game changed on the device yet.

## 20 Nov, later (after a restart of the agent's server): BUILT IN THE CLOUD COPY, not applied here yet
- New (cloud): shared/glens.js, shared/glen-kits.js, shared/config/glens.js, client/glens.js, tools/glens-test.js (12 tests pass),
  tools/glen-bot.js, tools/headless/glen-shots.mjs, glen-sheet.py. Hunks: shared/island.js, island-kit-plans.js, island-flora.js,
  client/island.js, island-dress.js, map-cards.js, tools/map-asks-test.js, package.json.
- Island 1: 4 glens (0.9–2.2 km from Hope, 222–330 m long, levels 2–5, 7–12 groups, 14–22 creatures each), 5 nooks
  (ravine, pond, hut, oak, spring; 0.85–1.5 km from Hope). The generator's world is untouched (its print is the same).
- glen-bot (archer of the glen's level): a run through 330 m: 21 kills in ~49 s, 2–2.5 s between fights, 0 deaths.
- pace-bot with the glens: level 10 at 31.7 min, 20 at 108.5, 0 deaths (before 28.4 / 123.4).
- Next: pictures (the stream was drawn face down: fixed), tune, counts on low/mid/high before/after, all tests, apply.

## 20 Nov, afternoon: APPLIED to the owner's folder and checked there
(files from `_to_delete/glens-agent/glens-apply.tgz`; originals of the changed files: `backups/glens-20nov/`; the files changed
were the same as the agent's base when it applied: md5 checked)
- New: shared/{glens,glen-kits}.js, shared/config/glens.js, client/glens.js, tools/{glens-test,glen-bot}.js,
  tools/headless/{glen-shots.mjs,glen-sheet.py}, tools/worldgen/GLENS-TASK.md.
- Changed: shared/{island,island-kit-plans,island-flora}.js, client/{island,island-dress,map-cards}.js,
  tools/{map-asks,zone,island-places}-test.js (the glens' packs stand closer than the land's: as the villas'), package.json
  (glens-test in test:fast), README.md, PLAN.md. CLAUDE.md NOT touched (it is 200 lines: a «Change a glen» line wants a line freed).
- world-same-test: passes, no `--save` (the old world is not touched). The generator's print of the island is the same.

### Checked ON THE DEVICE
- `npx eslint .`: 0; `npx tsc -p .`: clean; test:fast file by file: all 55 files pass (glens-test 12 of 12); `SEEDS=1,2,3,4,5,6 node tools/worldgen-test.js`: 17 of 17.
- Island 1: 4 glens (Волчья лощина 0.7 km from Hope, lv 2; Ручей Огоньков 1.2 km, lv 3; Сырой лог 2.1 km, lv 4; Каменный ручей 2.2 km,
  lv 4–5), 5 nooks (Глухой овраг, Тихая заводь, Старая сторожка, Одинокий дуб, Забытый родник: 0.85–1.5 km). Seeds 2–6: 7–9 of both each.
- `node tools/glen-bot.js --min 8` (archer of the glen's level): a run through: 21 / 24 / 22 / 14 kills in 50 / 53 / 49 / 30 s
  (25–28 a minute), 2.5–2.8 s between two fights (the longest 4), her lowest health 100 %, 0 deaths. Staying 8 min: 10.5–13.6
  kills a minute against 4.3–5.3 roaming; experience ×0.82, 1.18, 1.44, 1.40 of roaming (`worth` 0.7).
- `node tools/pace-bot.js --hours 3 --to 21`: before level 10 at 28.4 min, 20 at 123.4, 0 deaths; after 31.7 and 108.0, 0 deaths
  (within the ±20 % a small change of the layout moves it, ZONE1-PACE.md).
- Headless Chrome (cloud, the same code), the same cameras before / after, draw calls and triangles a frame (18 creatures in view after):
  on a glen's bed: low 128 → 172 calls, 0.59 → 0.70 M; mid 264 → 303, 1.24 → 1.69 M; high 472 → 563, 1.70 → 2.20 M
  (with the banks' plants at 0.92 thick it was 1.98 M and 2.52 M: thinned to 0.55, `island-flora.js ON.glen`: the knob if it is heavy);
  by the pond: low 102 → 126, 0.44 → 0.44 M; mid 173 → 186, 1.04 → 1.10 M; high 205 → 217, 1.51 → 1.57 M.
  No page error; no shader built after the game is made (linked the same at every shot; one more than before in all: the water's).
- Sheet: `tools/headless/out/glens/sheet.jpg` (taken before the banks' plants were thinned).

## Not done / to look at
- Not looked at in the owner's browser: headless pictures only. The stream's look (pale, mirrors the sky) and the nooks (the lone
  oak is a thin tall tree; the spring is small) want an eye.
- A car's lane to a glen (the generator's ways): none, a trodden path from the nearest road. A nook is on the map from the start.
- The bot never gets hurt in a glen (it plays without a miss): whether a person finds it too easy is the owner's to say
  (`GLENS.packs`: size, every, hp).
- Leftovers: `_to_delete/glens-agent/` (two tarballs of the folder, 144 MB; may be deleted).
