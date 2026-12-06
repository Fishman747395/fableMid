---
paths:
  - "shared/{monsters,feats,subs,pet,pet-skills,knock,drops,boss-moves,glens,island-packs}.js"
  - "shared/config/{bestiary,forms,pets,monsters,progress,glens}.js"
  - "client/monster-*.js"
  - "client/tame-fx.js"
  - "tools/{monsters,feats,forms,pet,hunt-pace,monster-rig,boss-moves}-test.js"
  - "tools/forms-bot.js"
  - "tools/lib/creatures.js"
  - "tools/hf/build.py"
  - "assets/models/mon/**"
---
# Recipes: the creatures (kinds, sorts, forms, tricks, the pet, models, the hunt)

**Add a kind of creature:** its line in `SPECIES` (`config/bestiary.js`: tier, size, health, blow, `shot` if it shoots, `float` if it hovers, `feat`: its trick, one of the five of `FEATS`) → its look in `client/monster-models.js BUILD` under the same key (feet at 0, looking along +z; limbs named `leg0..`, `arm0..`, `wing0..` are moved by the view) → `node tools/monsters-test.js` (it counts the kinds: 18; a sort is no kind) → look at it: `tools/headless/monster-shots.mjs`. Its plain shapes are the look every kind must have; its two models are the next task. **A sort of a kind** (a stronger skeleton, another dragon: the kind's card, taming, pet and bestiary, its own numbers and tricks): its line in `SUBS` (`config/bestiary.js`: × the kind's hp and dmg, its own speed, shot, feat, `tier` if not its kind's, where it mixes in) → its packs as a land's kind with the sort as the third word (`LANDS`) → its look under the sort's key (`monster-models.js BUILD`; another kind's model tinted: `monster-looks.js AS`) → `node tools/monsters-test.js`. Code asks a creature's numbers by `beastOf(m.kind, m.sub)` (`shared/subs.js`), never `SPECIES[m.kind]`, wherever it fights.

**Add or change a creature's form** (small, grown, huge: `shared/config/forms.js` is the ONE table): a form's tier per native tier, the tiers' power, the sizes, the pet's levels and steps in `FORMS`; which kind stands in which form in which land in `WILD` (a guest is of its land's tier; no new model: its kind's, tinted by `client/monster-looks.js FORM_LOOK`) → a form is a sort `f1..f3` (`subs.js`: `beastOf`, `formSub`, `formOf`; never store a pet's form: it is `formAt(lvl)`) → `node tools/forms-test.js`, `node tools/forms-bot.js` (the pay by level, before and after), `node tools/world-same-test.js`, look: `tools/headless/forms-shots.mjs`.

**Make or change a creature's model** (Higgsfield; `tools/hf/`): a picture of it on white, whole, from the front (a four-legged one: front-left), nothing of it pure white (on a white ground Tripo takes it for a hole), one for each look → `generate_3d`: `tripo_p2_image_to_3d` with `face_limit` 6000 for `low`, `meshy_v7_image_to_3d` with `target_polycount` 12000 for `fine` → `node tools/hf/want.mjs model/<look>/<kind>.glb <url>`, the owner's `hf-fetch.bat` brings it → in your workspace `python3 tools/hf/build.py`, then `tools/hf/preview.py` with `YAW=0`: every model must show its front (askew: its angle in `TURN`) → copy `assets/models/mon/` back → `node tools/looks-test.js`.

**Add or change a creature's trick** (`shared/feats.js`; five sorts: leap, charge, slam, blink, howl): its numbers in `FEATS` (`config/bestiary.js`), its branch in `BEGIN` (and `stepDash` if it moves the creature), where it will fall drawn in `client/monster-views.js warnOf`, its sound in `client/sound.js FEAT` → `node tools/feats-test.js`. A trick is always wound up where she sees it (`wind` s) and takes no luck (`firstWait` is by the creature's number).

**Add or change a pet's skill, an event of the game:** a skill is a line of its kind's kit in `config/pets.js KITS` (its level, its own Russian name, one of the eight types and its numbers; the page words it from the numbers: `hud.js skillText`); a new TYPE is a branch in `pet-skills.js` (`cast`, and `tick` or `attackOf` for when it is used) and its words in `skillText`; a thing laid on a creature is a key of `AIL` and its rule in `monsters.js` (`afflict`, `stepOne`) → `node tools/pet-test.js` (it uses every skill of every kind in a fight). An event: `sim.tell('kind', {...})` where it happens, its words in `hud.js SAY`.

**Test a creature:** the monsters are tried in `tools/monsters-test.js`, her fight (the chain, the dash, the spells, a leader's guard) in `tools/fight-test.js`, the pet, the invasions and the drops in `tools/pet-test.js`; their helpers are `tools/lib/creatures.js`: `alone()` is a game with no packs and no invasions; put a creature on the field (`tools/lib/isle.js`) with `beast(sim, 'orc', X0 + 5, Z0)`; make luck sure with `sim.pet.random = () => 0` (never `Math.random`).

**Change the hunt's pace or its danger** (how many packs, how big, back how soon, how strong for her gear, what a level costs): `ISLE.packs` (`zone`, `fields`, `size`, `respawn`: the island's own; the other maps keep `TIER.pack`, `TIER.respawn`), `MON_GROW.worn`, `NEED.hunt` → `node tools/hunt-pace-test.js` (short seeded hunts: she fights ≥ 35 % of her clock, ≥ 8 kills a minute, bare she falls, dressed she sweats) → the long form, `node tools/analysis/soak2.mjs --hours 10 --hand` and without `--hand`, read by `soak2-read.mjs` (say before and after: `tools/analysis/out/w1tune-*.txt`), then `step-cost.mjs`, `room-cost.mjs`. They move together: never one alone. A pack's home said `open` is stood without a look for walls (`monsters.js make`): a new layer of thousands must say it, or making a game grows the whole forest.
