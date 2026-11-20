# hero-fine agent: progress (19 Nov)

Backups of every file touched: backups/hero-fine-19nov/. Scratch with Blender: cloud /home/claude/hero-fine-agent/.

## Found
- The raised arm: Meshy's Idle_02 itself (raw blade-idle2.glb, COMMON idle) holds her right forearm out to the side
  for the whole 1.9 s clip and hardly moves. Not a cut, not a turn. Fix: heroes.py COMMON idle `mirror` (the right arm
  takes the left one's pose, mirrored by her chest).

## Done
- (cloud copy) heroes.py: LOOKS (low / fine: raw folder, out folder, tris, picture, sharp), `mirror`, spare clips idle2 / idle3.

## Next
- client/hero-looks.js (fine on presets above «Низкие», silent fallback), client/hero-life.js (idles in turn, head, breath)
- tests, hero-sheet, shots, numbers

## Waiting for files (owner's hf-fetch.bat)
- tools/hf/raw/concept/hero/archer-fine.png, tools/hf/raw/model/hero-fine/archer-{base,attack,idle2,idle3}.glb

## State at 15:30 (cloud clock)
- DONE on the device: tools/hf/heroes.py (LOOKS, mirror, idle2/idle3), all six assets/models/hero/*.glb rebuilt (same mesh
  and picture, idle fixed, + clip idle2), client/hero-looks.js, client/hero-life.js (new), client/views.js, client/game.js,
  client/online.js (edits), tools/page-test.js, tools/looks-test.js (assertions). lint 0, typecheck, page-test, looks-test,
  archer, i18n, online, island-page, island-online, imports, load, first-sight: pass.
- !!! assets/models/hero/fine/archer.glb is a STAND-IN (the low-poly body built through the fine path, to test the page).
  It must be replaced by the real build when the fine raw files arrive, or moved to _to_delete/ if they never do.
- NEXT: headless pictures (hero-shots), gl numbers, hero-sheet before/after; then the real fine build when the files come.

## State at 16:40 (cloud clock)
- DONE besides the above: tools/hf/hero-sheet.py (fine rows, idle2/idle3 moments), tools/headless/hero-shots.mjs (GFX=),
  tools/headless/hero-gl.mjs (new: her cost and what she sends), CLAUDE.md + README.md, proof pictures in
  tools/headless/out/hero-fine/. hero-gl on mid with the stand-in: swap of models = noughts, idle2 = noughts.
- _to_delete/hero-fine-overlay-big.tar (624 MB) is this agent's mistake: delete it. tools/headless/out/night/hero-fine/overlay.tar (23 MB) too.
- WAITING: the fine raw files (hf-fetch.bat). When they come: stage them to the cloud scratch, look at Archery_Shot
  (strip.py), tune HEROES archer `fine` attack cut/hit/turn, build, sheet, replace assets/models/hero/fine/archer.glb,
  looks-test, page-test, hero-shots mid, hero-gl mid.

## 20 Nov: the files came
- The REAL detailed archer is built and in assets/models/hero/fine/archer.glb (30403 triangles, 2048 px, clips idle, idle2,
  idle3, walk, run, jump, attack; 2859 KB). The stand-in is kept as backups/hero-fine-19nov/archer-fine-STANDIN.glb.
- Archery_Shot is the same clip and length as the low-poly one's: the same cut (no `fine` override). Idle_03 is a
  stretch, arms symmetric: no mirror. Sheet: tools/headless/out/hero-fine/sheet.jpg.
- NEXT: hero-shots GFX=mid, hero-gl mid (real numbers).
- DONE: hero-shots GFX=mid (tools/headless/out/hero-fine/game-mid-fine.jpg, 0 page errors); hero-gl mid: a frame 152 draw
  calls both; 323737 triangles low-poly, 345705 detailed (+21968); standing/idle3, head, walk, shot, swap of models: all
  noughts (no shader, buffer or picture sent). looks-test, page-test, archer-test, lint (0), typecheck pass.
- Nothing left but the owner's eyes on a real video card (frame time is not measurable headless), and her word on
  deleting _to_delete/ and on the picture-only change in client/online.js.
