# Combat juice: finishing agent's progress (agent 2, Fable)

## Found on arrival
- Already in the game from the stopped agent: shared/knock.js, shared/aerial.js, KNOCK/PLUNGE config, client/juice-fx.js,
  client/numbers.js, client/kills.js, tests in fight-test/online-test/page-test, tools/headless/juice-shots.mjs, juice-probe.mjs.
- Not done: PLAN.md, README.md (no diff vs backups/juice/orig), no shots, no blow-gl result, no bench after.

## Steps
- [ ] lint, typecheck, every test of test:fast
- [x] lint 0, typecheck clean, all 31 files of test:fast pass one by one (backups/juice/fin2..fin4/summary.txt)
- [x] headless shots of every effect taken in the cloud copy (/home/claude/juice2) and LOOKED at; fixes:
  juice-shots.mjs (a stale `slam` event let the next shot fire at once; the archer's shots aimed off the creature),
  juice-fx.js (the plunge's two rings were one white disc: smaller star, weaker ring, the inner ring smaller; the
  assassin has her own crescents: OWN_RIBBON; the arrow's streak longer and wider)
- [x] 16 shots copied here (*.jpg), all looked at
- [x] blow-gl.mjs high blade: compileShader 0, linkProgram 0, texImage2D 0 in all 9 acts (incl. plunge, a fall, a critical cut)
- [x] juice-probe.mjs high: calls 188/198max before -> 203/251max after; programs 81 -> 86; built in the fight 0 / 0
- [x] bench (backups/juice/bench.mjs): Sim step 0.020 ms before, 0.020 ms after
- [x] after the last edits: lint 0, page-test 26 ok, fight-test, online-test, i18n-test pass
- [x] PLAN.md (section on top), README.md («Сочный бой»), CLAUDE.md (one task line)
## DONE. Left for the owner: play it; commit. Scratch files to remove if wished: backups/juice/xfer*.tgz, before.tgz, index-orig.html
