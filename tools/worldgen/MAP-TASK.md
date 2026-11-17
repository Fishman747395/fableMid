# The map on M, as in GTA (agent MAP, 17 Nov)

Read first: `CLAUDE.md`, `tools/worldgen/AGENTS-17NOV.md` (two other agents work beside you), `client/world-map.js`
(309 lines: the world painted once into a 4096 px picture, the marks drawn over it each frame; `MAP.zoom` steps on the
wheel; `marksOf(sim)`: her, the car, the packs, an invasion, the pet, the police, the quest), `client/input.js`
(M toggles `input.map`; the mouse is pointer-locked while the game runs), `client/game.js` (`worldMap.update(sim,
input.map && playing, dt, !playing)`), `tools/page-test.js` (its part «the map of the world (M)»).

## What the owner wants (her words, translated)

«Change the map on M. I want to turn it about and look at it as in GTA. When the mouse is over a camp, let it say
what camp it is there.»

## What to build

1. **Drag to pan.** While the map is open the mouse is the map's: the pointer is free (leave pointer lock while the map
   is open, take it back when it closes, without the click that closes it reaching the game) and a cursor is seen.
   Hold the left button and drag: the map moves under the cursor, 1:1. It opens centred on her, as now; a key
   (Space, or the middle button) puts it back on her. The picture never leaves the world's bounds by more than half
   a screen.
2. **Zoom to the cursor.** The wheel zooms smoothly (eased over ~0.15 s, not in jumps) toward the point under the
   cursor, between the nearest and the farthest of `MAP.zoom` (keep the numbers in `MAP`, units in comments).
   Also `+`/`-` keys.
3. **Hover = a card.** Under the cursor (within ~12 px of a mark) a small card: for a pack/camp — what the place is by
   the kit that stands there (`W.kits` / `W.dress`: orc-camp → «Лагерь орков», wolf-den → «Волчье логово», ruin →
   «Руины», wisp-stones → «Камни огоньков», wreck → «Обломки корабля»; a pack with no kit: «Стая»), the creatures'
   Russian name (the page's existing names: `client/monster-models.js` / `hud.js` — find where the HUD names a kind),
   their level (`W.packs[i].lv`; tiers she has not opened are not shown at all: `sees()` as `marksOf` does), how many
   are alive now when the Sim knows it; for a village/town — its name and what is there (the elder, «задание»); for
   a dungeon's door / a landmark — its name. Words of the page are Russian; each new one gets its English in
   `client/i18n-fable.js` (`node tools/i18n-test.js`).
4. **Look as in GTA**: the map fills the screen, a dark rim, the marks with outlines, the legend in a corner (exists:
   `legend()`), the names of places by zoom. Keep it cheap: the world is still painted once; a frame only lays the
   picture and the marks (measure: the frame's cost of the open map in `tools/page-test.js` timings or a counter).
5. Mobile/touch is not needed.

## Proof
- `tools/page-test.js`, the map's part: a drag moves the view by the drag; the wheel at a point keeps that point
  under the cursor; a hover over a pack's mark gives a card with its camp's and its creatures' names; closing gives
  the pointer back to the game. `npm run lint`, `npm run typecheck`, the whole `test:fast` (in chunks: see the lead's
  `/tmp/runsome.sh` recipe in AGENTS-17NOV / below).
- Pictures: `tools/headless/map-shots.mjs` (new: open the map at the start, drag, zoom in on a camp, hover it) →
  `tools/headless/out/map/*.jpg`; LOOK at them yourself.
- README: one paragraph «Карта (M)» in Russian (how to drag, zoom, hover).

Run tests on the device: `cd $HOME/mnt/GtaMidFable && node tools/page-test.js` (each `device_bash` call ≤ 180 s;
a background process dies when the call returns). The fast suite in chunks:
`node -e "const s=require('./package.json').scripts['test:fast']; console.log(s.split('&&').map(x=>x.trim()).join('\n'))" > /tmp/map-list.txt`
then run the lines a few at a time, each with `timeout 160`.
