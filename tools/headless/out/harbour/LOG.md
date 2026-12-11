# The harbour's start frame against the reference 220: the log of iterations

Each line: a night shot from the game's own start camera (`harbour-shots.mjs`, the clean 960×640 frame), measured by
`ref-compare.py --mirror` (the reference flipped left to right: on the island the sea lies on her LEFT as she looks
towards Город Надежды; why: `PROGRESS.md`). Score 0..100; dE: mean colour difference of the 16×9 grid (CIE Lab);
outline: mean correlation of the edge maps by region; palette: histogram overlap and lightness curve.

| shot | what changed | score | dE | outline | palette | worst three cells; worst outline region |
|---|---|---|---|---|---|---|
| i00-pristine | the game before the work (pristine copy), night | 44.8 | 15.1 | 0.063 | 0.706 | col 15 row 3 (dE 59, dL -6), col 16 row 3 (dE 55, dL -7), col 13 row 3 (dE 52, dL -4); outline col 1 row 2 (-0.35) |
| i02 | first harbour frame: models placed, asphalt pad with puddles, local lights, far skyline; she looks along the shore towards Hope | 39.0 | 19.7 | 0.113 | 0.592 | col 13 row 2 (dE 76, dL +75), col 14 row 1 (dE 74, dL +69), col 13 row 3 (dE 73, dL +65); outline col 3 row 2 (-0.18) |
| i03 | lights and glow tamed; stone bigger and nearer; blocks, car, sign recomposed; puddles mirror the sky; cracks thinner; skyline smaller | 43.6 | 17.1 | 0.107 | 0.679 | col 13 row 2 (dE 52, dL +48), col 14 row 1 (dE 48, dL +47), col 13 row 1 (dE 44, dL +42); outline col 4 row 1 (-0.14) |
| i04 | stone a little smaller and further; blocks as broken chunks, more of them; fisherman by the sign; hull and rock pictures lighter and greyer; lamp stronger; bigger grass | 45.0 | 16.8 | 0.123 | 0.701 | col 14 row 1 (dE 48, dL +44), col 13 row 2 (dE 47, dL +44), col 13 row 3 (dE 42, dL +37); outline col 3 row 3 (-0.09) |
| i05 | the models' tints read as meant (they were twice too dark); rune's light on the stone much weaker; stone lower and nearer | 44.9 | 16.3 | 0.097 | 0.716 | col 14 row 1 (dE 44, dL +41), col 15 row 1 (dE 42, dL +39), col 13 row 2 (dE 41, dL +40); outline col 2 row 2 (-0.10) |
| i06 | the glow's wash off the stone (halos and mist nearly out, the rune cyan, not white); rune lower on the stone; asphalt paler; ring's light on the platform stronger | 44.7 | 16.4 | 0.117 | 0.680 | col 13 row 3 (dE 43, dL +39), col 13 row 4 (dE 38, dL +33), col 11 row 6 (dE 33, dL -25); outline col 2 row 2 (-0.11) |
| i07 | rune's bloom nearly off; the night sky's fill on the port's up-facing faces (moonlit tops); platform's blocks bigger, its channel wider and its light stronger; asphalt paler | 43.2 | 17.4 | 0.124 | 0.649 | col 11 row 6 (dE 36, dL -24), col 6 row 7 (dE 35, dL +12), col 13 row 6 (dE 31, dL -17); outline col 3 row 3 (-0.06) |
| i08 | fill neutral and weaker; the platform's channel seen over a low outer ring; the lamp by the wall, its arm along it, stronger | 44.4 | 16.1 | 0.110 | 0.665 | col 16 row 2 (dE 50, dL +41), col 16 row 1 (dE 47, dL +42), col 11 row 6 (dE 35, dL -27); outline col 2 row 2 (-0.15) |

Note (the orchestrator's word, after i07): every line of this log, i00 included, is scored against the reference
FLIPPED left to right (`--mirror`); the pristine frame against the reference as painted scores 44.4. From i09 on: a
parked car's neon pool off, the far city redrawn as a wall with a lit arch and modern towers on a hill.

| shot | what changed | score | dE | outline | palette | worst three cells; worst outline region |
|---|---|---|---|---|---|---|
| i09 | her standing car's neon pool off; the far city a wall with a lit arch and modern towers on a hill; (from i08) lamp by the wall | 43.7 | 16.1 | 0.114 | 0.634 | col 16 row 2 (dE 50, dL +41), col 16 row 1 (dE 47, dL +42), col 11 row 6 (dE 36, dL -27); outline col 4 row 2 (-0.08) |
| i10 | far city raised onto its hill and larger; hall shorter (clear of a pack's home); the overpass moved off another pack's home | 44.1 | 16.2 | 0.118 | 0.646 | col 16 row 2 (dE 51, dL +42), col 16 row 1 (dE 48, dL +41), col 11 row 6 (dE 35, dL -26); outline col 4 row 2 (-0.08) |
| i11 | grass clumps by the blocks; the broken overpass ahead beside the gate; far city higher | 44.0 | 16.0 | 0.109 | 0.645 | col 16 row 2 (dE 51, dL +41), col 16 row 1 (dE 48, dL +41), col 11 row 6 (dE 36, dL -27); outline col 4 row 2 (-0.08) |
| i12 | lamp's light on the wall softer; the platform's ring of light stronger | 44.2 | 15.7 | 0.111 | 0.641 | col 16 row 2 (dE 39, dL +31), col 16 row 1 (dE 38, dL +33), col 11 row 6 (dE 36, dL -28); outline col 4 row 2 (-0.07) |
| i13 | the whole scene recomposed nearer the camera, to the painting's places on the screen: stone 6.8 m at 5 m, gate at 25 m, hall, sign, lamps, ferry nearer | 48.8 | 15.1 | 0.171 | 0.718 | col 16 row 1 (dE 55, dL +48), col 15 row 1 (dE 47, dL +44), col 6 row 2 (dE 31, dL +3); outline col 4 row 1 (-0.02) |
| i14 | stone a little smaller; the lamp's halo and light softer | 46.7 | 15.0 | 0.145 | 0.665 | col 16 row 1 (dE 31, dL +26), col 6 row 2 (dE 30, dL -0), col 6 row 7 (dE 27, dL -9); outline col 2 row 2 (-0.03) |
| i15 | hall moved past an open way from her car to the Tract (the driver's test), its mural by its near end; the fisherman on the road ahead, clear of the car; overpass further on | 45.3 | 15.3 | 0.150 | 0.616 | col 6 row 2 (dE 30, dL -1), col 6 row 7 (dE 28, dL -10), col 15 row 5 (dE 28, dL +11); outline col 1 row 3 (-0.01) |
