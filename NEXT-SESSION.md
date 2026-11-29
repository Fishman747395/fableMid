# Next session: where GtaMidFable stands

## 29 Nov 2026, morning: the yeti on bones, the wisps as flame (`PLAN.md` «Creatures that move like creatures»), uncommitted
- All 75 files of `test:fast` pass on the Mac, lint and typecheck too. PROTOCOL stays 20.
- Next: the other creatures on bones (`TODO.md`), one at a time; decide with the owner which tab does it (another
  tab rigs the orc and the wolf in the same folder). The owner has not yet seen the yeti or the wisps in a real browser.
- The Mac sleeps at night unless `caffeinate -dis` runs in a Terminal: the night of 28-29 Nov stood from ~01:45.

## 28 Nov 2026, evening: the daily bosses act (Fable; `PLAN.md` «The daily bosses act»), PROTOCOL 20, uncommitted
- Checked by the lead on the Mac: lint, typecheck; boss-moves, daily, feats, fight, monsters, online, island-online,
  load, first-sight, page; the bot's naga 1/6, cerberus 2/6. Another session is adding a class «kinetic» in the same
  folder (`shared/kinetic.js`, `client/kinetic-fx.js`): not ours.

## 28 Nov 2026, morning: the daily boss (`PLAN.md` «The daily boss»), alone and online, PROTOCOL 19
- Built and proved by tests and the bot (all of `test:fast`, lint, typecheck); not played by the owner yet, not
  committed. Online changed (PROTOCOL 19): the owner plays it in two windows before a deploy.

## 27 Nov 2026, night: READ THIS FIRST (the 26 Nov section below still holds for the Mac and the tests)
- **Stage 2.2 built, nothing committed** (`PLAN.md` «The hunt's rhythm»): fields along the first zone's roads, elites
  (20 % of the packs, the seasoned grade, a sure thing), camps (105: always an elite, the square's chest by the fire).
  All of `test:fast` passed file by file, lint and typecheck too.
- **Parkour built, then switched off by the owner** (`PARKOUR.on: false`: its poses are poor; `PLAN.md` «Parkour»; checked again by the lead on the Mac: parkour, villas, map-asks, camera, page,
  online tests pass, lint and typecheck clean). Open: `hero.park` rides in snapshots without `PROTOCOL` + 1 (the owner's
  call). Files (Fable agents, uncommitted; their note `tools/headless/out/night/parkour/PROGRESS.md`): `shared/parkour.js`,
  `config/course.js`, `island-course.js`, `client/hero-climb.js`, `course-view.js`, `tools/parkour-*`. The owner's open
  question was decided for the night: any wall or box within the reach limits (config), houses out of reach by height.
- The Mac slept 17:40–19:48 and the work stood: before a night's work, `caffeinate -dis` in a Terminal.
- An elite is marked (the lead's call, the owner asleep): a golden ring at its feet, a golden diamond over its head.
- **Road map 1.5 built**: what she wears is kept on the server with her level (`PLAN.md`). Next by value: 1.2 a thing's
  card, 1.3 things seen on her; or stage 5's daily boss (now unblocked).

## 26 Nov 2026, evening: READ THIS FIRST (everything below is older; CLAUDE.md is the truth on the rules)
- **The owner works on a Mac now**: the project is `~/Documents/GitHub/fableMid` (GitHub Desktop), reached through the
  `mcp__remote-devices__` tools (device_bash: `$HOME/mnt/fableMid`). macOS guards `Documents`: Claude has Full Disk
  Access, or the folder does not mount in the device shell. `node_modules` is not in git: `npm ci` after a fresh clone.
  The device shell kills a call after 180 s and a background process with it: run tests in portions.
  Launch on the Mac: `start.command`, `start-world.command`, `start-stream.command`, `hf-fetch.command` (double-click).
  The deploy (`deploy-gtamidfable.bat` → `deploy/deploy.ps1`) is still Windows-only: not ported, the owner's to decide.
- The F8 recordings: `videos10secforcloud/` inside the project folder (the Windows path in CLAUDE.md is the old one).
- Tests: `npm run test:quick` (~100 s, 23 files: the Sim, the fight, the classes, saves, online, the words) after each
  step; `npm run test:fast` (all 67 files, ~9 min) before a step is done. On 26 Nov all 67 passed, lint and typecheck too.
- The public address in the clip is `fable.mid.now` (`client/clip.js CLIP.site`).
- The road map: `ROADMAP.md` (stage 0 done on 26 Nov but the commit; next stage 1, the loot moment, pillar 1). From
  22 to 24 Nov the work went to Warsaw (the old world), not the road map: steer back to the island's pillars.
- Open, the owner's word: parkour on any wall or only the course (`TODO.md`); what is on-chain; Warsaw frozen or not.

## 16 Nov 2026, afternoon (older)
- The game has a second map, **the island** (`shared/island.js buildIsland`, over the generator `shared/worldgen/`): stage 2 of
  `tools/worldgen/STAGE2-TASK.md`, slices 1-4 built and proved by tests (land, water, roads, forest, river beds, places, dungeons'
  doors, packs; МИД's boss spire). Slice 5 (the island the default, the old tests moved, the dead old world listed) waits for the
  owner's yes. Its full state, every decision and what is not done: `tools/headless/out/worldgen/PROGRESS.md`.
- Local: `start-island.bat` (MAP=island) or `start.bat` (the old world, still the default). The public server is prepared to play
  on the island (`deploy/setup.sh` MAP=island); the owner runs `deploy-gtamidfable.bat` herself.
- On Windows `serve.js` took the owner's computer for the public server (Windows' own PUBLIC variable): fixed (`isPublic`), so F8
  and the game online work locally again. F8's files are written by the local server into `videos10secforcloud\`.
- The camera's lag on turning (on the server too, both maps): the F8 video of 16 Nov 05:38 shows the picture standing ~150 ms, then
  turning ~75 degrees in one frame; the page's frames are short (6 ms). The F8 log now carries the mouse frame by frame
  (`client/mouse-trace.js`: moves a frame, their age): the next F8 tells whether the browser holds the moves back.
- `npm run test:fast` takes about 6 minutes now (39 files): run the files one by one through the device shell (180 s a call).
- The owner's open list from the cleanup review (16 Nov): split test:fast, one function for the 4 m mesh's triangle (world/ground.js
  and island-land.js), split shared/monsters.js (731 lines), dead exports (sprites.js, hero-model.js...), 1.1 GB in backups/ and
  _to_delete/ to delete with her permission, CLAUDE.md to rewrite with slice 5 (it still says the game begins in МИД).


You continue a long working session with the owner. She streams live, she is learning, and she talks in **Russian**: every answer, plan and report to her is in Russian. Prompts and reports between agents are in English.

## 0. First steps
1. The project is on her Windows computer, `C:\Users\fishm\Downloads\GtaMidFable`. Work on it through the `mcp__remote-devices__` tools (device_bash: `$HOME/mnt/GtaMidFable`).
2. Read `CLAUDE.md`, `README.md`, the top sections of `PLAN.md`, `TODO.md` and `.claude/rules/`. They hold the rules; this file holds only the state of things.
3. Read-only folders she may connect:
   - `Downloads\GTAMID`: the old game, now an archive.
   - `Downloads\server`: MID, the game of mid.now. Read ONLY `client/js/sim/*dun*` and `tools/dungeons/` there. Everything else in it is wallet scripts and secrets: never list, open or grep it.
   - `Downloads\mid`, `Downloads\MID-main\client\js`, `Downloads\MID_patch_0.4.0\game`.
4. Before anything else, check that the game is consistent: `npm run lint`, `npm run typecheck`, then every file of `test:fast` one by one (the device shell kills a call after ~180 s). At 16:31 lint, typecheck and sim, fight, look, daytime, progress and dungeons tests all passed. The full list was not re-run after the last interrupted agents.

## 1. Lessons from the last session (important)
- **Background agents kept dying.** They were stopped every time the owner sent a message while they ran (and by server restarts). Tell her up front: while agents work, do not send messages.
  - Run long work in the **foreground**, in small steps.
  - Each agent writes a progress note in the repo as it goes, `tools/headless/out/night/<task>/PROGRESS.md`: what is done and the next step.
  - After a stop, `SendMessage` to the agent says whether it is alive ("queued") or was stopped.
- **Several agents in one folder:** apply each edit on the device as a read-modify-write with exact old→new strings, never write a whole file from an old copy, and put new features in new files. Each agent uses its own scratch folder `/home/claude/<task>-agent/`.
- **Fable 5.2 is available.** The owner wants Fable for hard work (rendering, shaders, look, architecture), Opus for the rest.
- **Higgsfield credits: surface textures only**, until she says otherwise. Images come onto her computer only through her `hf-fetch.bat` (the sandbox never fetches Higgsfield files, never prints `manifest.json` or file addresses).

## 2. The owner's decisions (all approved)
- **Fork from GTAMID.** Every file is this game's own; GTAMID is a read-only archive for the rules of systems not rebuilt yet.
- **Online first.** Rules live in `shared/` and the server decides. Changing the wire means `PROTOCOL` + 1 (it is 6 now). Never deploy: the owner runs the deploy herself after playing.
- **Art direction: ANIME-URBAN.**
  - A GTA city (cars, police, neon at night) painted like a Studio Ghibli film: soft saturated light, shadows tinted blue or violet, blue haze, huge cumulus clouds, grass in the wind.
  - One palette for the city and the countryside, so there is no seam between them.
  - Her reference: a Fable-made Ghibli meadow video with a flying dragon.
- **Low poly only on «Низкое».** From «Среднее» up the game must be detailed (LOD, chosen at start). «Низкое» = today's picture, pixel-identical.
- **Graphics settings** are chosen before the game (or with a reload). Nothing may compile a new shader mid-game: that is the hitch she hates.
- **Full-scene post-processing** (bloom, SSAO) is ALLOWED behind a setting whose OFF state is the current picture; fix hitches with shader precompile.
- **The world** (draft: https://claude.ai/artifact/JA2YGTDfDVnMaAJcgU6pca):
  - The home city is **МИД**; the heroes' organization is **Defenders**.
  - Monsters woke under the city and were pushed out; raids into the city are the heroes' calls.
  - Warsaw stays as it is.
- **Progression:**
  - Levels 1–100. Death costs 10% XP and never takes a level.
  - Hero ranks D 1–21, C 22–44, B 45–59, A 60–89, S 90–100.
  - Monster tiers appear from a level: D 1, C 15, B 30, A 45, S 60 (no dragons or tyrants below 60, in any form).
  - Spells unlock by level, but LMB, RMB and the ultimate are always there. Spells will be redesigned later.
  - Online login: a Phantom wallet, or without it a browser key.
- **Combat:** NOT constant hordes; packs and raids stay. Take the feel of her reference video: knockback and launch, air attacks, star bursts and shock rings, weapon trails, hit-stop and shake, floating damage numbers, a kill counter.

## 3. Done and verified (details in PLAN.md)
1. **Look presets** (Fable): `client/look.js` and `atmosphere.js` with low, medium, high and ultra; low proven identical to the old picture.
2. **Fork**: CLAUDE.md rewritten; `world-same-test` guards our own map print; car Blender scripts in `tools/blender/`; `deploy.ps1` reads `deploy\gtamidfable.env`. **The owner must create that file herself.**
3. **Day and night**: `shared/daytime.js` (the hour from the step, the same for everyone online, 24 min a day), golden hour, dusk, a starry night, ~49k street lamps and traffic lights in Warsaw, car lights, `?time=21.5`, dev key `]`. No shader compiles between hours.
4. **Progression**: `shared/progress.js`, `config/progress.js` and `server/players.js`. XP curve 30·L·1.05^L. Server-side records are stored in `/opt/gtamidfable/data`, which no deploy touches. Dev keys PageUp/PageDown change her level. PROTOCOL 5.
5. **МИД and the dungeons**:
   - She starts in МИД at the «ШТАБ DEFENDERS» tower.
   - Six portals stand by the northern road.
   - The six dungeons are imported from MID's plans: bobr, minsk, wars, msk, kiev, and kiev mirrored as «Трон тирана».
   - MID's rules are kept: creatures ×4, seal gates held by wardens, a boss, respawn.
   - The server decides who may enter. PROTOCOL 6.

6. **Painterly look** (finished and verified by Fable, 15 Nov evening):
   - `client/clouds.js`, `grass.js`, `paint.js`: cumulus clouds, wind grass (370 K triangles at high, 2 draw calls), wrap light, warm golden hour, night fill and rim on her figure, painterly water.
   - No shader compiles between hours (86 programs). «low» is pixel-identical except that the old static tufts no longer stand on the runway.
   - Notes and sheets: `tools/headless/out/night/paint/`.
   - Not seen on a real GPU; the cost of the grass is unmeasured.
7. **Combat juice** (finished and verified by Fable):
   - `shared/knock.js` (push and launch by weight) and `shared/aerial.js` (air blow, plunge). PROTOCOL 7.
   - `client/juice-fx.js` (stars, rings, ribbons, streaks), `numbers.js` (damage numbers), `kills.js` (kill counter).
   - The Sim's cost is unchanged. `blow-gl` noughts were checked for the blade only.
   - Not done: throws on players online; the keys line overlaps the health bar for some classes.
   - Shots: `tools/headless/out/night/juice/`.

8. **Spawn at the airfield** (the owner's wish, 15 Nov 20:20): `HQ.spawn: 'airfield'` in `shared/config/core.js`. She comes in, and rises after a fall, by the pad facing the show (every creature in a row); `'hq'` puts her back at the Defenders' HQ in МИД. Tests follow the switch. All 31 test files, lint and typecheck pass.

## 4. Not started
- **Painterly textures** (an earlier Fable agent was stopped; nothing landed in `assets/tex`). The Higgsfield balance and any started jobs are unknown: check the generations list first. Images come only through the owner's `hf-fetch.bat`; tell her when to run it.

## 5. Backlog, in the order I'd take it
1. First, the owner plays all of the above on her real video card (FPS with grass, F8 while turning the camera) and online in two windows.
2. Fix the keys line overlapping the health bar.
3. Painterly surface textures for МИД and Warsaw via Higgsfield (Fable).
4. Detailed geometry on medium and up, with LOD (Fable). Building detail generated from footprints (recessed windows matching the facade textures, cornices, balconies, roof gear), detailed cars, richer trees and props. Sim walls stay unchanged.
5. Warsaw is unreachable from МИД (the airfield/real-city portals are not walkable): make them walkable. Light МИД at night: `W.lamps` holds 1032 posts; there are 61 streets in `W.roads` (`cz…`).
6. Post-processing (bloom, SSAO) behind a setting, with precompile.
7. More detailed cars (`tools/blender/`) and richer street props.
8. Calls: raids become quests with a marker, a timer and a reward (XP from calls and bosses). Monster variants by level: size, tint, name prefix.
9. Each dungeon its own look (today all six are the same sand stone).

## 6. Things for the owner
- Create `deploy\gtamidfable.env` from the example, copying the `ADMIN_WALLET=` line from GTAMID's env file.
- Nothing is committed. Commit through GitHub Desktop after looking at the diff. `backups/` is git-ignored.
- Do not deploy before playing it herself: online changed a lot (PROTOCOL 6, player records on the server).
- A full copy taken before the night is in `backups/before-night-15nov.tar`. `_to_delete/daynight-xfer.tgz` (60 MB) can be deleted.

## 7. The new world (agreed 15 Nov, late evening): read before anything of the map
- The owner decided to make the world anew: an island 20 x 20 km, fallen МИД on a peak in the middle of a crater, the
  start in Город Надежды in the south-west, the way round the crater and in through one pass. Warsaw is off the island
  (a portal, levels 22-45). The plan she approved: `tools/headless/out/worldgen/world-plan-v6.jpg`, drawn by
  `tools/worldgen/plan-map.py`; the lore and tables in the doc «Мир GtaMidFable — черновик», «Земли мира».
- Sections 0-5 above describe the game as it stands on the OLD map; their backlog items about МИД's place, Warsaw's
  walkable portals and МИД's lamps are superseded by this.
- **Stage 1 of the generator is built** (15 Nov, night; `tools/worldgen/GENERATOR-TASK.md`): `shared/worldgen/*`,
  `shared/config/worldgen.js`, `tools/worldgen/render.mjs`, `tools/worldgen-test.js` (12 tests, not in `test:fast`);
  the game imports none of it. Its state, the decisions taken and what is left: `tools/headless/out/worldgen/PROGRESS.md`.
  **Next: stage 2, `tools/worldgen/STAGE2-TASK.md`** (the island into the game, five slices; the owner's yes of 16 Nov:
  online on the new world at once, a deploy by her as soon as the map is ready). Nothing of it is coded yet.
- Still to do with the owner, on medium effort: the lore (she wants to work it out together; `PLAN.md` still says the
  story is not to be proposed: ask her to confirm that the world's lore is allowed and only story missions wait).
- Section 0's check was not finished this session (only started: lint was interrupted by the owner).
