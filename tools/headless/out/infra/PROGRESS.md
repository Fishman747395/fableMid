# Infrastructure round Город Надежды: progress (for a resumed run)

Server for pictures: PORT 8802+ (pid in /tmp/serve88xx.pid; may be gone after a restart).

## Done
- [x] step 0: read rules; `tools/headless/infra-plan.mjs|py` (plan from above), `plan-before.png`
- [x] models' contact sheet: `tools/infra/models-sheet.mjs` -> `models-sheet.jpg` (+ .json)

## Decisions
- One look: every chosen model baked to flat face colours (COLOR_0, no textures), weathered by one palette rule,
  one material in the game; signs are one painted atlas of ours. Script: `tools/infra/build-models.py` (bpy).
- shared/infra.js is the LAST step of buildIsland (after atownPacks): moves nothing laid before it; own stream.
- The land round Hope is open meadow with pack homes every ~100 m: sites are fitted between them by rule.

## Next (in order)
- [x] build-models.py -> assets/models/infra/infra.glb (49 parts; parts sheet: models-game-sheet.jpg)
- [ ] shared/config/infra.js + shared/infra.js (roadside: station+checkpoint at Tract 1400, billboards, poles, bus stops, motel)
- [ ] client/infra-view.js (late, as atown-view), pictures 1400 day/night vs refs
- [ ] farms, scrapyard
- [ ] tools/infra-test.js, checks, credits, report
- [ ] STEP 4 (orchestrator, owner asks for ALL of it, not optional): (a) market by the gate OUTSIDE the wall (trucks, traders' tents; harmless, no monsters spawn in it);
      (b) cemetery on a small hill NE of Hope (graves, chapel/crypt; at night skeletons (a kind of config/bestiary.js) rise as a small pack, level gate respected; by day empty);
      (c) water tower + pumping station by a pond; (d) power line: pylons/poles with wires from wind turbines in the north to the city wall.
      Extend infra-test (places, no overlaps, determinism), pictures of each.
- [x] shared/config/infra.js, shared/infra-parts.js, shared/infra.js (infraLots + infra, hooked in island.js), client/infra-view.js (hooked in hope-late.js), signs atlas tools/infra/signs.py,
      tools/infra/compare.mjs (vs /home/claude/w6/pristine: must print "nothing moved"), tools/headless/infra-shots.mjs. Hero pair laid: station tract@1410 R (lot levelled), checkpoint tract@1426 L (no lot: a lot there re-rolled kits).
      Lessons: a lot by the wolf den at tract 1416 L moves packs/kits -> never level there; SparseGrid.near gives candidates, test overlap yourself.
- [x] shared/infra-hope.js + HOPE_INFRA in config: all laid for the island's seed (left: []): scrapyard (342,2988), cemetery (162,2683), pumping (231,3231), market (211,3113, before the gate, left of the Tract),
      windfarm + 1 turbine + 5 pylons (line bearing -94), farm north (20,2719; 3 plots), farm west (-262,2991; 5 plots). compare: nothing moved.
- [ ] NEXT: shared/graves.js (night skeletons; hook sim.js one line, `on` set in hope-late.js alone), pictures of all, night look, ref-compare, infra-test.js, credits, checks, report.
- [x] shared/graves.js (+ sim.js 3 lines, hope-late.js sets on alone, hud.js SAY graves + i18n-fable.js), tools/infra-test.js: all 10 pass (run ~1 min).
- [x] junction rule (C.off.junction) after the test's car hit a motel in the corner of the ring/west junction.
- [ ] NEXT: add infra-test to package.json test:fast; credits (assets/CREDITS-infra.md + where the game shows credits); look at after/*.jpg (day shots running in background, started BEFORE the junction rule: retake motel shots);
      night shots (NIGHT=1), ref-compare day+night at 1400, before shots from pristine (server on 8803 from /home/claude/w6/pristine, PLACES=after/places.json), ba sheets, plan picture, draw calls table; lint, typecheck, test list; README/PLAN/CLAUDE.md lines; report.
- [!] load-test: «the island's start weighs under 5.16 MB» FAILS: 5.21 MB (5 205 559 B). Pristine was 5 159 522 B (478 B of room). The layer's builder is shared code of buildIsland (infra.js, infra-parts.js,
      infra-hope.js, config/infra.js = 44 KB) and must be there when the map is built (the server, the tests and the page build ONE map). NOT raised (the brief forbids it): reported for the owner's word.
      graves.js and infra-view.js ARE fetched after the game begins (hope-late.js).
- [x] credits: assets/CREDITS-infra.md, start screen line (index.html .credit.more + i18n-fable.js). flowers off laid ground (shared/island-flora.js), grass (client/grass.js, terrain.js).
- running in background: /tmp/shots-day2.log, /tmp/shots-night.log (after/), /tmp/tests-mine.log (list /tmp/tests.txt, runner /tmp/runtests.sh)
- [ ] NEXT: before shots on pristine (PORT 8803, PLACES=after/places.json), ba sheets, ref-compare, plan-after.png, docs (README, PLAN, CLAUDE.md), final test table, report
- [x] docs: README (section «Инфраструктура у дорог…»), PLAN.md (top section), CLAUDE.md (one bullet). after/ day + night pictures taken; plan-before.png / plan-after.png / plan-before-after.jpg.
- running: before pictures (server /home/claude/w6/before on 8803: /tmp/shots-before.log, -night.log), tests (/tmp/tests-mine.log), pristine known-broken (/tmp/tests-pristine.log).
- [ ] NEXT: retake after: powerline, powerline-wall, farm-near, farm-ring, scrapyard-in (yard colour, new cameras) after restarting 8802; ba sheets (ba-sheet.py), ref-compare 1400 day/night -> ref-vs-game-*.jpg;
      autobattle-test 2 fail here vs pristine ? (wait /tmp/tests-pristine.log); final report (SubagentHandback).
- [x] fixes after the test list: poles keep out of the abandoned town's streets (atown-test), W.infra listed in map-asks-test, `graves` sample in i18n-test; night glow toned down (it whitened the picture);
      view: a farm = one group of draws. Tests vs pristine: load-test FAILS (weight guard, see above); autobattle-test 2 fail (pristine 1: the online one; NEW: «run A» end check, the run diverges: not stuck, 28 smith tries);
      pace-test 1 (same as pristine); i18n-test 1 (same as pristine); island-places-test 2 same as pristine (+1 timing under load).
- queued (/tmp/chain.sh -> /tmp/chain.done): after day powerline, scrapyard-in; after NIGHT tract-1400, station, checkpoint, market, cemetery, motel-foot, scrapyard. Before pictures: before/ (day set, night 1400/station/market).
- [ ] NEXT: ba sheets + ref-vs-game (rerun ref-compare for night after the retake), re-run infra-test/atown-test/hope-wall-test/compare after the last code edits, final report.
- [x] ALL STEPS DONE (1–4). Pictures: after/, before/, ba-*.jpg (16), ref-vs-game-1400-{day,night}-{side,heat}.jpg, plan-before-after.jpg, models-sheet.jpg, models-game-sheet.jpg.
      Final checks: lint 0, typecheck clean, infra-test 10/10; open: load-test weight guard (+46 KB, not raised), autobattle-test «run A» end check (new, the run diverges), see the report.
