# Done on Opus that Fable would have done better

The owner's budget: Fable is for what truly needs it (hard 3D work, hard look problems); the rest is done on Opus.
Each line here is something done on Opus that a Fable session may look at again when the budget allows: what, where,
and what to check. Newest first.

- 20 Nov: the loot items' style (`tools/blender/items.py`, `tools/style/ITEM-STYLE.md`): Fable built only the gold ring and
  helmet (its budget ran out; `tools/style/ITEMS-PROGRESS.md` has its technique and its own list of weak points: the ring's
  flame tongues read as tentacles, the helmet's dome lacks fine carving, the heart reads as a marble, not a nebula, and
  metalness 1 will look dark in the game with no environment map). The other four slots and rarities, if done on Opus,
  are worth a Fable pass.
- 17 Nov: the first zone's dress was begun by Fable and finished on Opus (Fable's budget ran out): Opus added the lone
  trees and hedgerows of the open meadow (`island-kit-plans.js lone, hedge`, `KITS.open.mix`), the windmills and
  towers by the Tract on flat land (`KITS.hill`), the beach's own plants (`island-flora.js sand`), and the sheet
  `tools/headless/out/zone1-vs-concept.jpg`. Never pictured: the dens, homesteads, fields, waysides, shrines, henges,
  the night (windows, fire glow), gl-probe at the thickest place. Worth a Fable pass: the meadows' flatness against
  the concept (relief, far mountains, golden light), the beach (rocks, pines), the town's gate.
- 17 Nov: the elder's model joined by `tools/hf/npc.py` (Opus): his clips and size checked in Blender and in the talk
  scene's sheet (`tools/headless/out/talk-scene.jpg`); his look in the game's light not checked on a real screen.

- 17 Nov: the talk as a scene «as in San Andreas» (`client/talk-scene.js` FILM, `client/npc-view.js`, the bars and the
  line in `index.html`): the shots' framing (the over-the-shoulder distances, the close-up's height), the 0.8 s swing
  from behind her to the first shot (a cut may read better), no depth of field or light of its own for the faces, the
  line's type on the bar; seen only in headless pictures (`tools/headless/talk-shots.mjs`), never on a real screen.
- 16 Nov: «Кадры» frame pacing (`client/frame-pace.js`, `client/gfx.js` panel): the refresh is measured as the lower
  quarter of rAF gaps; never seen on a real 360 Hz screen with the cap on. Check the pace in Chrome's performance panel.
- 16 Nov: verification of the three Fable agents' work (trees, island ground, island props) was done on Opus by tests
  and by looking at their sheets only; the old map's tree approach strip, the island's `medium`/`ultra` looks and the
  props' night glow were never pictured.
