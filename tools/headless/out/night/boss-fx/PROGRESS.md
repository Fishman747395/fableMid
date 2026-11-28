# Boss FX (the daily bosses' acting and moves) — progress note
State: DONE in the tree (code, tests, sheets). Nothing committed to git (the agent never writes with git).
Cloud scratch was /home/claude/boss-fx (from backups/boss-fx-src.tgz); server PORT=8171.

## What is in the tree
- shared/boss-moves.js (new): crash, rush, combo. Numbers: shared/config/daily.js MOVES, DAILY.moveAt, each boss's `moves`.
- shared/feats.js (hooks: a boss with `moves` takes turns), monsters.js (fields act/chain/after/waved/turn/moves; a
  broken guard stops a trick: no hanging in a leap), daily-fight.js (the boss is made with its moves).
- shared/protocol.js: PROTOCOL 20, a leader's words (LEADER bit); client/link.js blends slam/after.
- client/boss-act.js (new, behind import()): the whole body's acting. client/boss-fx.js (new, behind import()):
  dust, cracks, dark shock ring, streak, shake. client/monster-views.js: pose, marks of the moves, the wave.
- tests: tools/boss-moves-test.js (new, in test:quick and test:fast), daily-test.js (+1 online), page-test.js (+1).
- tools/headless/boss-fx-shots.mjs, boss-fx-sheet.py: the strips. tools/daily-bot.js reads the fight's own `won`.

## Proof here
- before-yeti-blow-sheet.jpg, after-*-sheet.jpg, yeti-blow-before-over-after.jpg, stills/
- bot-before.txt, bot-after.txt (6/6, 6/6, 1/6, 2/6 at the least gear)
- cerberus-fight.log: 16 s of a fight, shaders linked: 0

## Known
- tools/page-test.js fails on the device at «two classes wear one model» (5 !== 6): the new class another agent is
  adding (kinetic), not this work; in the copy taken before it, page-test passed with the bosses' part.
