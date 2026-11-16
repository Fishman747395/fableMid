## The painted look (15 Nov, evening): the owner's art direction, «anime-urban», a GTA city painted like a Ghibli film

Built by one agent, stopped half-way, checked and finished by a second (its notes: `tools/headless/out/night/paint/PROGRESS.md`).

- **In the looks Средняя, Высокая, Ультра** (`paint` in `client/look.js`; `client/paint.js`, `clouds.js`, `grass.js`).
  «Как было» (`low`) has none of it: its picture at the start before and after is identical pixel for pixel
  (`paint-shots.mjs` with `LOOK=low` + `pixel-diff.py`: 0 of 518400 pixels differ at МИД's start and in open country; the one change in `low` is asked for: the old tufts no longer stand on the runway's tarmac, `terrain.js`); look-test checks no line of it runs there.
- **Clouds** (`clouds.js`): 22 big cumulus round the horizon (16 medium, 30 ultra), each a card standing 2.4–5.2 km
  off, turned to the camera, its heap painted by its own shader: a row of round puffs and a crown, each the dome of a
  ball, so it has a slope to be lit by: the side to the sun and the top white, the far side and the flat bottom a light
  blue, golden under a low sun, silver edges with the sun behind, lost in the haze low over the horizon, dim blue at
  night, drifting 7 m/s round. One draw call (2 triangles a cloud), one shader. Why cards: the flat sky's noise (kept,
  thinner: cover 0.16) seen low is a streak, never a tower; a volume marched by rays costs many times the picture.
- **Grass in the wind** (`grass.js`): tufts of blades in two bands round the camera, each a square of tiles sliding
  with it into fixed slots of its buffers (nothing made or freed in the game; 3 tiles filled a frame, the nearest
  first): near 20 m dense (8 tufts a m², 4 blades of 3 triangles; full to 12 m), far to 75 m sparse (1.6 tufts, 3 wide
  blades of one triangle), fading into each other and out by the distance in the shader. Where: asked of the map by
  cells of 1 m: the open land (off roads, rivers, ponds, villages, the airfield, walls, dungeons; thinner on steppe,
  forest, desert), МИД's lawns (`W.urb` grass, inside the plate's edge), Warsaw's greens and pitches but never its
  ways, the pavements beside its streets, its tracks, streams, water or squares (look-test walks every way within
  150 m of a park). A blade's root is the land's own colour under it, its tip lighter. The wind: a wave running across
  the field leans and lightens the blades, each flutters; the same waves are painted on the green land past the blades
  (`dressLand`). Lit as the ground (shadows, the hour; dark blue-green at night). The old static tufts are off in a
  painted look. Budget at high: 2 draw calls, 370 K triangles (medium 150 K; the graphics setting's `grass` scales it).
- **Light** (written once into three.js's lights chunks, `paintShaders`): the sun's diffuse light wrapped round a
  thing (`wrap` 0.45: soft forms); where a thing is shadowed from the sun, 35% of the sky's light added (a shadow is the
  sky's colour: blue by day, rose-violet at dusk, never a grey hole); the light from behind takes the sun's colour
  under a low sun. Her figure (`dressFigure`): a rim of the sky's light and a fill that grows at night (`night` 0.75:
  readable in the dark, never a black cut-out).
- **The three faults the owner named**: the golden hour's ground was lavender: the sky's light at 18.5 and 19.3 h is
  now warm (peach, rose) and the light from behind golden, so a square in a tower's shadow is warm brown; the violet
  starts at dusk (19.8 h on). Noon was washed out: the high sun's exposure is 0.88 (0.94 at 8 h, 0.92 at 15.3 h) and
  the grade's saturation 1.14 → 1.24, so a pale pavement keeps its colour and the sky is a deeper blue. Her figure at
  night: the rim and the fill above.
- **Haze**: the power 1.6 of the distance (near clear, far stronger), density 0.0021/m, thinning over the camera
  every 260 m, up to 0.92; the middle distance bluer than the horizon (×[0.74, 0.88, 1.12]) before it melts into it.
- **Water**: the map draws water, so it is painted (`paintWater`, `waterShader`): the old world's lakes, rivers and
  sea, МИД's water and the real cities' water layer mirror the sky by a Fresnel mirror (the horizon at a grazing look,
  the deep sky straight down), two trains of slow ripples, the sun's sparkle. No shore tint (no mesh knows its
  distance to the shore).
- **No shader built as the day turns** (everything is made with the game and drawn in its first frames; the hour
  moves uniforms only). `daynight-probe.mjs` at the start, 12 → 18.5 → 20.5 → 0 → 6 → 12 h: 0 shaders compiled, 0 programs linked at every hour, 86 programs throughout (before: 77 throughout), 278–308 draw calls, 1.14 M triangles (before: 278–304, 0.77 M).
  Measured by `paint-shots.mjs` (headless, software: counts true, timings not), before → after, at noon (the same at
  18.5 h but for the lamps' and the cars' lights); «compiled» is while the hour went 12 → 18.5:
  | place | draw calls | triangles | programs | compiled 12 → 18.5 h |
  |---|---|---|---|---|
  | МИД's start (HQ) | 286 → 292 | 774 K → 1138 K | 77 → 86 | 0 → 0 |
  | a МИД street | 261 → 262 | 771 K → 1147 K | 77 → 86 | 0 → 0 |
  | Warsaw's square | 317 → 282 | 732 K → 1000 K | 90 → 100 | 0 → 0 |
  | a Warsaw park | 250 → 241 | 709 K → 1064 K | 92 → 101 | 0 → 0 |
  | open country | 156 → 169 | 303 K → 658 K | 81 → 89 | 0 → 0 |
  | the lake | 170 → 181 | 261 K → 604 K | 83 → 91 | 0 → 0 |
  (the triangles added are the grass; the 8–10 programs are the look's own: clouds, grass, land, water, her figure)
- Pictures: `tools/headless/out/night/paint/` (`sheet-12.jpg`, `sheet-18_5.jpg`: before | after, a row a place: МИД's
  start by the HQ, a МИД street, Warsaw's square, a Warsaw park, open country, Warsaw's water; `paint-shots.mjs` →
  `paint-sheet.py`).
- Not done: the clouds are not in the cars' mirror; the creatures have no rim; grass does not bend under her or a
  car; no grass in Minsk's or the new lands' cities' yards; the shore tint; МИД's and the land's trees are not
  repainted; the owner has not seen it on a real video card (the grass's cost there is not measured: if it is felt,
  `per` in `PAINT.grass` or the graphics setting's `grass`).

