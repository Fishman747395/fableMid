# The abandoned town by the Tract: the look's iterations

References: `tools/gpt/raw/atown2-road-day.png`, `atown2-road-night.png` (paint-overs of the chase camera on the
Tract), `atown2-inside-day.png` (the main street), `atown2-aerial.png` (the layout). Pictures: `tools/headless/atown-shots.mjs`
(view `road`: her car on the Tract BACK m before the junction, the chase camera, as the reference's). Scores:
`tools/headless/ref-compare.py` (0..100: 40 % colour by place, 35 % outlines, 25 % palette). The town stands on the
right of the Tract and the paintings have the square on the left, so the reference is mirrored (`--mirror`) from
iteration 4 on. The same camera on the copy with no town scores 35.7 (day, not mirrored).

| # | What changed | road day | road night | Seen |
|---|---|---|---|---|
| 1 | grey boxes dressed: plaster photo, tints, ivy, roof rafters, models; town 68 m off the road on one side (BACK 58) | – | – | walls ochre and dark, asphalt black (the port's night asphalt), the town a far strip at the frame's right edge; the «above» camera failed |
| 2 | lot's middle 44 m off the road, three ruins across the Tract, the roadside row 3 m nearer; plaster greyed, asphalt ×2.3 (BACK 72) | – | – | ruins on both sides now; walls still brown, asphalt still black (a tint cannot lift a dark photo) |
| 3 | plaster, concrete lighter; the streets' own asphalt picture (asphalt_02 regraded); BACK 42 | 41.4 (not mirrored) / 36.7 mirrored | – | walls cream, read as ruins; the square hidden behind the roadside row: nothing of the fountain from the Tract |
| 4 | layout 2: the square 25 m off the Tract and open to it from the harbour's side, one house before it; iron bars and chimneys on the ruins | 35.0 | – | the houses beside the car are outside the frame at BACK 42; asphalt and square too white; weeds are dark squares |
| 5 | BACK 70; asphalt ×0.6, square ×1.25; weeds smaller and lighter | 38.6 | 46.6 | composition as the mirrored painting's: a tall ruin left, a house right, the road between; walls blotched as a cow's hide, too pink, too light by night; KEEP OUT not seen |
| 6 | the wall photograph flattened by half (its blotches), tiled 3.6 m, greyer tints; KEEP OUT nearer the camera | 38.1 | 45.9 | walls read as orange brick under the painted look's warm sun; street view vs `atown2-inside-day` 30.2 |
| 7 | the wall photograph nearly grey (sat 0.08), cool tints, the square grey; the town laid LAST over an unchanged land (its trees kept but in the houses and on the paving) | 25.1 | – | walls are grey concrete now; but the land's forest stands between the Tract and the houses and hides the town: worse |
| 8 | the map's plants cleared in the whole round (nothing else of the land moves: measured) | 39.5 | 47.4 | the final one: the town stands open in the fields on both sides of the Tract; street view vs `atown2-inside-day` 30.5 |

The same camera with no town (the copy before the work), against the mirrored paintings: day 23.2, night 39.4.
Final pictures: `road-day.jpg`, `road-night.jpg`, `street-*.jpg`, `square-*.jpg`, `boss-*.jpg`, `above-day.jpg`;
`ref-vs-game.jpg` (the paintings mirrored | the game: road by day, road by night, the main street); `ba-*.jpg`.

What still differs from the paintings: their houses are ornate masonry with arches, brick patches and timber roofs,
ours are plain concrete shells of the Sim's boxes with broken tops, rafters and ivy; their road is wet cobbles with
puddles and a kerb, ours the island's Tract as it is; they have big trees overhanging the frame and rubble at the
road's very edge, a lamp still burning by night, a moon; their houses stand along the road, ours askew to it (a wall
is a box along the map's axes and the Tract runs 39 degrees askew there); the fountain is seen from the Tract only
once the car is past the first house. The numbers are low-signal at this distance from a painting: they moved with
the big things (walls' lightness, the forest in front), not with detail.
