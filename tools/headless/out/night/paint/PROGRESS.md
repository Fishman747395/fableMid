# Painterly look: finishing (agent 2, Fable) — progress note

State found (15 Nov, 16:50 MSK): the first agent's work is whole on the device (clouds.js, grass.js, paint.js, wiring,
paint-shots.mjs, paint-sheet.py, pixel-diff.py, look-test.js extended). Its docs were NOT applied (PLAN/README).
Cloud workspace: /home/claude/paint2/ (after = device copy; before = /home/claude/paint-agent/before = backups/paint/before.tgz).

Done:
- [x] copy of device taken (now.tgz in this folder: may be moved to _to_delete at the end)
- [x] lint 0, typecheck ok, test:fast files pass in the cloud copy (i18n, deploy to run on the device)

Seen wrong in the first agent's shots, to fix:
- grass sparse / spiky; tufts on a park's paved path (Warsaw)
- golden hour (18.5) Warsaw square still lavender
- check: night figure, noon wash-out

Next: fix -> shots (5 places x 2 hours, before|after sheets) -> counts -> low pixel diff -> docs.

## 17:50 MSK — fixes applied on the device (patch/p1.json via patch/apply.py; originals in backups/paint2/)
- grass.js: no grass on a street's pavement, a track's bed, a stream (Warsaw); cells of 1 m; МИД lawn's edge kept;
  denser (near 8 tufts/m2 x 4 blades, far 1.6/m2 x 3 one-triangle wide blades; 370 K triangles at high), the near band full to 12 m.
- clouds.js: tops lit by the sky, lighter blue shade, more gold under a low sun.
- look.js: golden hour's sky light warm (18.5 h, 19.3 h), saturation 1.3 -> 1.24, lawns' greens gentler, her night fill 0.75.
- look-test.js: checks no grass on ways/pavements near the park. paint-shots.mjs: place `avenue` (a МИД street).
- look-test passes on the device (8).
Running in the cloud: after-shots (mid, avenue done; square, park, country, river to go). Then before-shots for avenue/country,
daynight-probe before/after, low pixel diff, sheets -> this folder, docs (PLAN.md top section, README.md).

## 18:00 MSK — p2.json applied (look.js: the high sun's exposure 0.88 at noon: pale paving not white)
- On the device: lint 0, typecheck ok, all 31 files of test:fast pass (tests.txt in this folder).
- Running in the cloud: final after-shots of 6 places (mid, avenue, square, park, country, river) x (12, 18.5 h).
Next: before-shots (avenue, country, river), daynight-probe before/after, low pixel diff, sheets, docs.

## 18:50 MSK
- p3.json applied (paint-shots: place `lake` in the place of `river`, which showed no water).
- After-shots of mid, avenue, square, park, country done and looked at (good); before-shots avenue, country, lake done.
- Seen wrong: the lake's ripples were a lattice of diamonds -> paint.js waterBody rewritten (4 uneven trains, stirred; ripple 0.07)
  in the cloud copy, NOT yet on the device (p4 to come after its picture is looked at).
- Running: after lake again; low pixel diff (before vs after, mid + country); then daynight-probe before/after.
Next: p4 -> device, sheets + logs -> this folder, docs (patch/docs-apply.py, patch/plan-section.md), final lint/typecheck/tests.

## 19:15 MSK — p4.json applied
- paint.js: the water's ripples (4 uneven trains; no lattice), look.js ripple 0.07. Lake picture looked at: good.
- terrain.js (coordinator's request): the OLD static tufts (looks without paint, e.g. low) no longer stand on the runway's tarmac.
  This is the one place where `low` differs from before, on purpose.
Still to do: low pixel diff result, daynight-probe before/after, sheets + logs here, docs, final lint/typecheck/tests on the device.

## 19:45 MSK — DONE
- low pixel diff (before vs after, МИД start + country): 0 pixels differ. daynight-probe: 0 compiled/linked at every hour, 86 programs throughout (before 77).
- Sheets: sheet-12.jpg, sheet-18_5.jpg (6 places, before | after); logs: paint-shots.log, daynight-probe.log, tests.txt (31 of 31).
- Docs applied (patch/docs-apply.py): PLAN.md (section «The painted look»), README.md, CLAUDE.md (one sentence, still 197 lines).
- Final on the device: lint 0, typecheck ok, all 31 test files pass. now.tgz moved to _to_delete/paint-now.tgz.
- Not done: see PLAN.md «Not done». Nothing committed to git (the owner commits).
