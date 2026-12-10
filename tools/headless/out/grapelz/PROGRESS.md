# The starting world of Grapelz: stage 1, the first quarter (9 Dec)

The owner's task: the first 25 % of the starting world from nine reference pictures (2050: cars, cyberpunk, magic,
monsters, ruins; night always; every text in the world English). Route of the whole world: Тихая Гавань (a ruined
port) → the Tract (a road through the wastes) → the main gate in the wall of Город Надежды on its hill → a living
street inside.

## How to run it
- `node serve.js`, then `localhost:8092/?map=grapelz&solo`; or in the game: the ring «Портал в Grapelz» in the
  island's line of portals by Город Надежды (the last of the line: Minsk, Warsaw, Neon City, Grapelz, 9 m apart; the
  three older rings stand exactly where they stood). The ring back stands 16 m behind where the game begins here.
- Played alone only (`island.js ALONE`): the server builds no room of it, online the island's ring leads nowhere.

## What is built
Map `grapelz`: `shared/grapelz-map.js` (numbers `shared/config/grapelz.js`), drawn by `client/grapelz-view.js`. An
island as the trainee island is: its own generator grids (5.6 km square, cells of 20 m), laid by the island's layers,
so the land, the sea, the road, her car, the camera and the creatures are the game's own.

Detailed and playable (the first 1.15 km):
- **Тихая Гавань, the start** (reference 220): she stands on the road looking north along it. Left and ahead the
  waystone (a jagged rock 7.5 m tall with a cyan rune ring, on stepped round stones with a glowing ring; a wall), past
  it the harbour hall with its shutter and the QUIET HARBOR sign; right the red car on the road, its nose along it;
  right-mid the wreck of the ferry SEA FERRY listing at the shore (a wall), rubble of the breakwater, a DANGER sign,
  striped barriers; ahead the QUARANTINE ZONE frame over the road and a NO ENTRY sign; far ahead over the bay the
  lights of Город Надежды: the wall, the lit gate, the towers. Ruins of the elevated highway in the middle distance.
- **The coastal exit** (222): the road along the bay's shore with a guardrail (walls) and sodium lamps; a pack of
  three wolves among rocks on the land side at 390 m.
- **The broken overpass** (223) at 705 m: THE TRACT / HOPE CITY 3.1 KM on its deck, a board WASTES / HOPE CITY and
  DANGER by it; the road turns inland there. A sign HOPE CITY x KM at 650, 1600, 2600, 3300 m: the true distance.
- **The abandoned diner** (224) at 1150 m: a red and white house left of the road with DINER on its roof (lit red),
  three wrecks in its lot (cars of the map: they can be pushed), a DANGER sign, a pack of four wolves on the slope
  behind it and two across the road.

Skeleton, at full scale:
- **The rest of the Tract**, 2.65 km more: paved, on the land (cuts and banks by the island's road layer), grade
  4.2 % at most, a lamp every 150 m on the outside of each bend, a wolf pack every ~450 m, off the road.
- **Город Надежды**: a level top 46 m over the sea; the wall 1000 × 700 m, 12 m thick, 44 m tall, 26 towers, all of
  it boxes of `W.solids`; the gatehouse in the middle of the south wall with a lit arch 34 × 42 m, **shut** (a wall;
  striped blocks across the road 16 m before it); 64 towers behind the wall (70..240 m, lit windows: warm, some teal
  and pink) and the landmark behind the gate (360 m and a spire of 90). Drawn with no haze (`fog: false`), so its
  light is seen from the port (2.8 km) and from the whole road. Nothing inside the wall yet.

## Design choices
- **The bay.** The city stands across the water from the port, 16° to the right of where she looks, so nothing can
  hide it at the start (the test checks her sight line to the gate's arch and to the landmark's top against the
  land and the walls); the road goes round the bay, so the lights are on her right for the first kilometre and
  ahead for the last. This is the «weenie» of level design: a tall lit landmark that gives the direction at all times.
- **Places are «m along the Tract, m to its right»** (`tractLine().spot`): moving the road moves its things.
- **The port's lamps stand on the land side**, so none stands before the city in the start frame.
- **Signs**: the Sim holds a sign's kind and its km, the page its English words (`BOARDS`), all on one picture.

## Drive time and beats (tools/grapelz-test.js, a driver at the pedals by the Sim's fixed steps)
The driver aims at the right lane ahead and takes each bend at 5.5 m/s² across (the sport car's tyres hold 7): a brisk
player, not a racer. No creature in this count. From her car to a stop before the barrier: **3757 m in 90.8 s, 149
km/h on the mean (41.4 m/s), 214 km/h at the fastest**, never more than 3.9 m off the road's middle.

| beat | m along the Tract | s | where a player may stop by her own will |
|---|---|---|---|
| start reveal: waystone, ferry, the city's lights | 0 | 0 | yes: the waystone (5 m), the hall, the ferry at the shore |
| at the wheel of her car | ~9 | 0.8 | |
| coastal exit (the guardrail begins) | 150 | 6.0 | |
| wolf pack on the rocks | 390 | 10.6 | yes: her first fight, 26 m off the road |
| sign HOPE CITY 3.1 KM | 650 | 15.3 | |
| overpass THE TRACT | 705 | 16.8 | maybe: the ruin, the fork of signs |
| the diner | 1150 | 28.5 | yes: wrecks, the DINER light, six wolves round it |
| (the skeleton: five packs, a sign each km) | 1600..3350 | 38..78 | only the packs: nothing to see yet |
| the gate fills the view (300 m before it) | 3499 | 82.1 | |
| the shut gate | 3757 | 91.2 | yes: the wall and the arch up close; nothing to do there yet |

Reading: three reasons to stop in the first 30 s of driving, then 55 s with nothing but wolves and the growing city:
the skeleton stretch is the next stage's work (pillar 2: «something worth stopping for ≤ 30 s by car» fails between
1.2 and 3.5 km).

## Pictures and counts (`tools/headless/grapelz-shots.mjs`; headless Chrome, software drawing, look `high`, preset
`high`, 960 × 540; counts are true, timings are not; a whole frame: shadows, world, glow)
What `client/grapelz-view.js` itself draws: **11 meshes, 10 008 triangles** (the rest of a frame is the island's
land, grass, sea, road, her, her car).

| picture | what | draw calls | triangles |
|---|---|---|---|
| `grapelz-start.jpg` | the game's own camera as the game begins (nothing moved) | 538 | 1.06 M |
| `grapelz-coast.jpg` | the coastal exit from her car's camera, the city over the bay | 96 | 0.66 M |
| `grapelz-tract.jpg` | before the overpass THE TRACT, the km sign | 88 | 0.56 M |
| `grapelz-diner.jpg` | the diner, its wrecks, DANGER, wolves in the field | 131 | 0.74 M |
| `grapelz-gate.jpg` | the shut gate from the road, 150 m before it | 75 | 0.55 M |
| `grapelz-wall.jpg` | the wall and its towers from the wastes | 77 | 0.67 M |
| `grapelz-above.jpg` | the port from above | 79 | 0.62 M |
| `grapelz-portals.jpg` | the island's line of portals with the new ring (map `island`) | 451 | 2.10 M |

(The start frame's count is taken as the game begins, with the first frames' own work in it; the same place a few
seconds later is as the others. `MAP=island node tools/headless/grapelz-shots.mjs` shoots the island's start by the
same camera: the «before» of a pair.)

## Left for the next 75 %
- The gate open: the gatehouse's passage, guards' booths, the queue of cars; the wall's solids split there.
- The street inside (references 226, 227, 229): the avenue, the night market, the alley; people; the tram.
- The wall overlook (231): a way up, the view back over the wastes to the port.
- The skeleton stretch of the Tract dressed: wrecks, barricades, ruins, a reason to stop every 30 s (pillar 2).
- Models and pictures from Higgsfield (the waystone, the ferry, the diner, the gate, wet cracked asphalt, rust):
  everything here is boxes from code; the asphalt is the island's own clean one.
- The waystone as a real waystone (`shared/waystones.js`: only the island's sites have stones now).
- The moon in the start frame, wet road mirrors, surf at the shore, wolves ON the rocks (they stand among them).
- Whether the game should begin here (now it is reached by a portal): the owner's word; then online (a room).

## Not checked
- Not played by a hand; no real video card (pictures by SwiftShader): frame times unknown.
- Looks `low` and the other graphics presets were not pictured (only `?look=high`, preset `high`).
- A phone's screen; English UI of the new strings beyond the portal's name.
- The auto-battle and the stream's bot on this map.

## The island's route as it was (the «before»)
`route-before.md`: the island's first route walked from its own data and camera (where the road is empty, where the
way could be lost, when Hope first reads as safe: never, it has no wall), with `island-start.jpg`, `island-route.jpg`.
`ba-start.jpg`: the start frame before/after, the same camera (the game's own, nothing moved) on both maps.
