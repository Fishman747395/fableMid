# The yeti's skeleton and clips: progress note
State: DONE in the tree (code, models, tests, pictures). Nothing committed to git (the agent never writes with git).
Cloud scratch was /home/claude/yeti-rig (game copy from backups/yeti-rig/repo.tgz), server PORT=8173.

## What is in the tree
- assets/models/mon/fine/yeti.glb, low/yeti.glb: the yeti on Mixamo's skeleton (33 bones), 9 clips: idle, walk,
  attack (Mutant Swiping), attack2 (Mutant Punch), slam (Zombie Attack), crash (Mutant Jump Attack), roar, hit, death;
  marks in the scene's extras. The plain models: tools/blender/raw/yeti/*.glb (and backups/yeti-rig/yeti-plain-*.glb).
- tools/blender/yeti-rig.py: Mixamo's FBX (tools/blender/raw/mixamo/) → those two files; --sheets: the clips' pictures.
  tools/blender/yeti-keyed.py: the fallback (own bones and keyframed clips), a rough first pass, writes to backups/ only.
- client/monster-rig.js (new, behind import()): plays a rigged creature's clips by the Sim's state.
  client/monster-looks.js, monster-views.js: a model with clips is copied with its skeleton and played; others as before.
- tests: tools/monster-rig-test.js (new, in test:quick and test:fast), tools/lib/glb-pose.js (new), looks-test.js
  (BONES: the yeti's file, marks, the arm at the blow), page-test.js (the leader's whole-body acting now on an orc;
  a new part: the yeti on bones). tools/headless/boss-fx-shots.mjs: scenes `walk`, `death`.

## Proof here
- yeti-{blow,ring,crash}-before-over-after.jpg; after-yeti-*-sheet.jpg (+ walk, death, fight), low-yeti-*-sheet.jpg,
  before-yeti-*-sheet.jpg; clip-<look>-<clip>.jpg (Blender); *.log: shaders linked 0 in every strip (16 s fights on
  high and on low too); bot-after.txt: 6/6.

## Open
- run.fbx (Mixamo «Mutant Run», in place, without skin) is not in tools/blender/raw/mixamo/: the walk clip is 1.4 m/s,
  the Sim moves the yeti at 5.2: its walk is played 1.8 times faster at most and its feet slide the rest. With the
  file there: python3 tools/blender/yeti-rig.py (needs bpy), the page takes `run` by itself.
- roar is made and not used by the yeti's own moves (it is the wind-up of a howl, a charge, a blink: other kinds').
- The other tab's orc and wolf (assets/models/mon/rig/, rig.json): monster-rig.js rigOf(g, marks) reads marks given
  beside the file and plays `die` as death, `run`; monster-looks.js does not load mon/rig/ (their page side).
