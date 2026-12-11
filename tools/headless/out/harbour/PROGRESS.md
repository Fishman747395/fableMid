# The start frame at Тихая Гавань against the reference 220: where it stands

## What was done
The island's start (a beach, a thin stand-in stone, a wooden pier) became a ruined port laid by the Sim and drawn from
real assets:
- **The plan** (`shared/island-harbour.js`, numbers `shared/config/harbour.js`, called after the drill line): she
  begins on the quay 26 m along the shore from the pier, looking along the cove towards Город Надежды (the straight
  way to it turned 13° to the right); every place of the port is «m to her right, m ahead». Walls in `W.solids`:
  the stone, the hall, the low wall, barriers, signs, gate legs, lamps, big blocks and rocks, the ferry, piers.
- **The models** (`tools/blender/harbour.py` → `assets/models/harbour/harbour.glb`, 6.9 k triangles in 24 parts):
  waystone of split shards with a rune and light in its clefts, its platform of two block rings with a channel of
  light, the hall (panels, broken windows, shutter with claw marks, the QUIET HARBOR mural, ivy), the ferry (lofted
  hull, decks, bridge, funnel, mast, rails, SEA FERRY, holes), the QUARANTINE lattice gate with its board and flags,
  lamp, striped barrier, DANGER and NO ENTRY boards, drums, fence, overpass pier and decks, blocks, rocks, litter, grass.
- **The pictures** (`tools/textures/harbour-tex.py` → `assets/tex/harbour/`): five Poly Haven photographs (CC0,
  `assets/CREDITS-harbour.md`) regraded; one sheet of signs drawn and weathered here; the far city's skyline.
- **The drawing** (`client/harbour-view.js`, `client/harbour-ground.js`, fetched after the game's code from
  `client/beach-dress.js`): every part put by the plan and welded into one mesh a material; the quay's asphalt with
  cracks, tar, worn paint, moss, a ragged edge and puddles painted by the shader over the photograph; a puddle
  mirrors the sky and, worked out for each of its points, the rune's column, the lamps and the moon; the rune and the
  lamps light the port's own materials from six places (no three.js light); a little of the night sky's light on
  up-facing faces (moonlit tops); the rune, the lamps' glass and small halos are of what glows by night; Город
  Надежды as a lit picture at the town's own place, with no haze, fading out within 420–950 m of the town.
- **Also changed:** her standing car's neon pool is off until she drives it (`client/night-lights.js`: the
  orchestrator's word); the beach's dress keeps off the paving and lays no tyre tracks nor signpost there; the
  stand-in waystone is not drawn for the port's stone (its name stays); the three training posts stand behind her.

## The method
`REF-220.md` (the painting read thing by thing) → the same start camera every time (`harbour-shots.mjs`: nothing of
the camera overridden; a clean 3:2 frame for measuring, the 16:9 one with the game's words for the pairs) →
`ref-compare.py --mirror` after every change → a line in `LOG.md`, a small copy and a heat map in `iter/`.

## The frame is the painting MIRRORED, and why
On the island the cove lies south-west of the Tract and Город Надежды north-west of the port: whoever looks towards
the city has the sea on her LEFT. The painting has it on the right. Three ways out were weighed: turn her to look
along the coast with the sea on the right (then the city is behind her and its lights in the frame would be a lie);
carve water on the other side of the road (a new coast in the generator: every pack, kit and bot's number of the
island moves); or build the same scene mirrored. The third was taken: stone right-near, car left-near, ferry
left-mid in the sea, the city's lights far centre-left. The true hand needs the coast replanned: the owner's call.

## Numbers (night, 23:30, against the mirrored reference; 0..100)
| | score | mean dE | outline | palette |
|---|---|---|---|---|
| the game before (pristine) | 44.8 | 15.1 | 0.063 | 0.706 |
| first harbour frame (i02) | 39.0 | 19.7 | 0.113 | 0.592 |
| best measured (i13) | 48.8 | 15.1 | 0.171 | 0.718 |
| the final state (i15) | 45.3 | 15.3 | 0.150 | 0.616 |
For scale: the painting against its own mirror image scores 57.8, another painting of the same world (222) 54.9, so
the score has little room above 50; and it moves by ±2 from shot to shot with nothing changed but the clouds, the
wisps and the rune's pulse (i13 → i14 → i15 are nearly the same picture). The steady gains are in the parts: the
outlines' likeness 0.06 → 0.15, the mean lightness error 9.3 → 7.6; the colour by place and the palette did not
gain. Fifteen iterations (`score-curve.png`). **These numbers do not say it looks like 220; an outside judge must.**

## What is still off, and why
1. **The sky and the whole night's colour** (a third of the frame; the worst cells are there): the island's night
   is a saturated royal blue with dark clouds on it; the painting's is a desaturated navy with pale moonlit clouds,
   the moon in the frame, lighting from behind the scene. That is the game's look (`client/look.js` cycle), the same
   over all the island: not changed here. The game's moon stands behind the camera at this hour, so nothing is
   rim-lit as in the painting.
2. **Her figure and the camera:** the painting's camera is nearer and steeper (she is 0.35 of the frame, here 0.26).
   The scene was pulled towards the camera to put its things where the painting has them on the screen (the stone is
   6.1 m at 5 m, the gate 25 m off), so it is tighter than a real port.
3. **The hall** stands further on than in the painting, and only its near end is seen: the ground to her right must
   stay open, because a driver at the wheel of her car turns there to the nearest road (`autopilot-test`
   «her way by car»); and a pack's home 31 m ahead to the right keeps walls 8.5 m off.
4. **Missing things:** foam on the rocks and moon glitter on the sea; the far overpasses round the bay (one stands
   150 m on, hardly seen); a red wash under the tail lights; barbed wire and a second row of drums; the stone is
   one slab with shards, less carved than the painting's.
5. **The far city** is a picture standing at Hope's place: the town there has no towers yet. It is hidden within
   420 m of the town so that it never stands over the real houses.

## Cost (night, the same camera in both games)
395 → 423 draw calls (+28), 1 876 466 → 1 923 401 triangles (+47 k: the models are 6.9 k, laid some 900 times,
and drawn again into the shadow). By day 409 calls. Files: pictures 3.4 MB (the asphalt 1.07 MB), the model 0.67 MB,
asked for after the game's code; the start's code +20 KB (the plan), for which `load-test`'s guard was raised from
5.10 to 5.13 MB with its reason written beside it.

## How to go on
- The sky by the land: `client/gloom.js` already changes the sky towards МИД; a row for the port's night (darker,
  greyer, the moon before her) would move the score most, and is the owner's choice of look.
- Foam and glitter: a strip along the waterline (`W.harbour.rip` knows where the water begins at each metre).
- The stone: more shards and carved channels in `tools/blender/harbour.py stone()`; `--shots` shows each part in seconds.
- The quay road as a road of the map (`W.roads`), so that drivers and the pilot use it and the hall can stand
  where the painting has it.
- Every number of the layout is in `config/harbour.js`; `tools/headless/harbour-shots.mjs` then `ref-compare.py`.
