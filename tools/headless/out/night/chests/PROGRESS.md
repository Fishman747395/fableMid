# Chests (20 Nov) — progress: done

Backups of every changed file: `backups/chests-20nov/`. The patches as applied: `_to_delete/chests-agent/chests.patch`, `docs.patch`.

- [x] 1. Read the code (drops, loot, enchant, room, protocol, link, herd, island).
- [x] 2. `shared/config/chests.js`, `shared/chests.js` (spotsOf, Pool, Chests, give); F and the step in `sim.js`; `loot.roll` takes a stream.
- [x] 3. Online: `server/room.js` (Pool, unlock, `ch`/`chx`, `me.worn`), `protocol.js` PROTOCOL 13 → 14, `client/link.js`, `rivals.js arena` (share).
- [x] 4. `tools/chests-test.js`: 15 tests pass on the device (24 s); in `test:fast`.
- [x] 5. The model `assets/models/prop/chest.glb` (`tools/blender/chest.py`, the kit's Chest_Wood, CC0), `client/chests-view.js`, `client/chest-feed.js`, the F hint, i18n; a chest block in `tools/island-page-test.js`.
- [x] 6. The device: new files written, 12 files patched, package.json, README.md, PLAN.md.
- [x] 7. On the device: `tsc` clean, `eslint .` 0 errors 0 warnings, every file of `test:fast` run one by one: all pass but
      `i18n-test.js`, which now fails on `client/weather.js` (another agent's new file, 6 strings with no English yet; it
      passed with the chests' words before that file came).
- [x] 8. Headless: `tools/headless/out/chests/sheet.jpg` (10 pictures, `high`); GL in the two seconds of an opening, `high` and `low`:
      compileShader 0, linkProgram 0, texImage2D 0, bufferData 0 (texSubImage2D: her model's bones, as with nothing done).

Numbers: 4877 of the island's 6400 squares (256 m) have a chest; 23225 places (rock 10847, tree 7823, ruin 2306, open 2205,
water 44); rarities over the island 3043 / 1239 / 478 / 117; the wire: 39 bytes of chests in 200 snapshots (2 chests in
sight, one opened), her worn things 203 bytes once, the opening's news 267 bytes once.

Left for the owner / the next agent: see PLAN.md «The chests».
