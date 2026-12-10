// The look of the picture: four of them, and which one this browser has chosen.
//
// The graphics setting (client/gfx.js: Low … Ultra) says HOW MUCH of the world is drawn and how finely. This says HOW
// it is lit and coloured: the day going round (a golden sunset, the night with the city's lights), the haze in the air,
// the sky itself, the picture's colours, what the cars' paint mirrors. The shapes of the world are the same in every look.
//
// `low` is the game as it was before the looks: nothing here touches the picture, not a shader, not a light, and its
// day stands at noon. It is the look of a browser that has not chosen.
//
// A look is taken ONCE, as the page loads (client/atmosphere.js: it changes the shaders every material is built from,
// before the first one is built). So choosing another reloads the page; a look is never changed in the game: every
// material of the world would need a new shader in the frame after, and the picture would hang.
//
// No three.js here: the numbers and the choice (a test reads them: tools/look-test.js).

// The parts of a look; a part that is null is not there (its code never runs).
//
// light: what of the light stands all day (the light itself goes with the hour: `cycle`).
//   shadowBox: m: the side of the square round the camera the sun's shadows are drawn in (the game as it was: 160).
//     Wider: the shadows reach further and end less in sight (a low sun's are long); their edge is as much softer
//     (the shadow map's size is the graphics setting's: client/gfx.js).
//   ground: the colour of the light the ground throws back up at the walls (sRGB).
//   exposure: what the light is multiplied by before the picture's tone curve (the game as it was: client/light.js),
//     times the hour's own (`cycle` exp).
// grade: the picture's colours, done in the tone curve itself (no pass over the picture: that is forbidden here).
//   contrast: 1 none; over 1 the dark is darker and the bright brighter, round `pivot` (0..1 of the screen's light).
//   saturation: 1 none; over 1 colours are fuller.
//   shadows, lights: the colour the dark and the bright parts of the picture are multiplied by ([r, g, b]): cool
//     shadows and warm lights are the film look of GTA.
// air: the haze.
//   density: 1/m: how fast a thing fades into the haze with the distance, at the camera's own height.
//   height: m: over the camera's height the haze thins out, e times for every `height` m up (a tower rises out of it).
//   max: 0..1: no thing is hidden by the haze more than this (the fog of the map's own hides the rest further off).
// sky: this look's own sky in the place of the map's.
//   (its colours are the hour's, `cycle`: they darken with the horizon in a dungeon or the forest)
//   from, to: the sine of the height over the horizon where the deepening starts and where it is full; under `from`
//     the sky is the fog's very colour, so the land fading into the fog melts into it.
//   glow, glowP: the warm light of the sky round the sun: how strong, and how narrow (a power of the cosine); a low
//     sun's is `low` times as strong and `wide` times as wide, and comes down to the horizon.
//   disc: rad: the sun's own radius in the sky; discGain: how many times brighter than white it is.
//   clouds: cover: how much of the sky they take (0..1); size: smaller is bigger clouds; wind: how fast they drift,
//     the sky's own units a second; low: the sine of the height under which they thin out into the haze.
// shine: what mirrors the sky: three small pictures of the sky all round (the day's, a low sun's, the night's: `cycle`
//   mirror), made once as the page loads, and the one mirrored is mixed of them by the hour (one small pass now and
//   then: never a shader built, never a picture made in the game).
//   cars: how strongly a car mirrors the sky (0 none, 1 as a mirror would).
//   paint: a car's paint: roughness (0 a mirror … 1 chalk) and metalness (0..1) in the place of its model's own.
//   world: how strongly everything else of the world mirrors it (the glass, the asphalt, the walls), or 0: only cars.
//     Everything then also takes a little more of its shade's light from that picture.
//   floor: the colour (sRGB) of the ground in the mirror, under the horizon.
const LIGHT = { shadowBox: 160, ground: 0x6f6252, exposure: 1.0 };

// cycle: the day goes round (shared/daytime.js: the hour from the room's steps, the same for everybody): the light, the
// sky and the haze are this table's by the hour, in the place of the day's own (client/daynight.js KEYS); the city's
// lights come on at night (`lights`). null: the day stands at noon (the look `low`). The colours are the game's
// painted, anime look (one light for the city and the wilds): a blue haze by day, a warm saturated gold as the sun
// goes down, a pink and violet dusk, a deep blue night (never black) for the warm lights of the city; the shade is
// always a colour (blue, violet), never grey. The night is a navy sky over a moonlit land: the moon is its light (its
// shadows are seen), the sky's light is less (a meadow and a crown lit from above by a strong blue sky are a day
// under a blue glass, their green still bright).
//   keys: the day, a row a moment, each colour (sRGB) and number eased straight to the next row's:
//     h: the hour; fog: the sky at the horizon and the haze's colour (a thing far off fades into it);
//     band: the colour of a low sun's band over the horizon (orange → purple → the deep blue overhead), or none;
//     zenith: the sky straight up; sun: the colour of the sun's light (by night the moon's); sunI: its strength;
//     sky: the strength of the sky's light (all the shade gets), skyC: its colour (cool against a warm sun);
//     exp: what the light is multiplied by before the tone curve (the night a little brighter, as an eye gets used to it;
//       the high sun a little darker: a pale pavement in it keeps its colour, the noon is not washed out);
//     glass: which picture of the sky the mirror (shine) shows: 0 the day's, 1 a low sun's, 2 the night's, or between.
//   way: the sun's and the moon's way over the sky (x east, z south). rise, set: h the sun stands on the horizon;
//     top: rad, how high it climbs at noon (37°: never overhead, so the long day is a soft afternoon's, its shadows
//     long and its light warm, as the concept's; a noon at 57° is flat and white); south: how far to the south it rises and sets (0 due east and west,
//     1 as far south as at noon); low: rad, the light never comes from lower than this (a sun lower still draws its
//     shadows in long stripes; it is all but out by then); moon, moonLow: rad, how high the moon climbs at midnight
//     and where it rises; dist: m, how far the light stands from what it lights (its shadows' box: scene.js).
//   night: the city's lights by the hour: on, full: h they start to come on and are all on; off, out: h they start to
//     go out and are out (the windows, the street lamps, the stars, the cars' lights).
//   mirror: the hours of the three pictures of the sky the mirror is made of (glass 0, 1, 2).
//   disc: rad, the moon's radius in the sky; moonGain: how bright it is; moonC: its colour (sRGB).
//   band: the band's height: where it is fullest and where it is gone (the sine of the height over the horizon).
//   back: what the light from behind (client/light.js LIGHT.back) is of this table's sun.
const CYCLE = {
  keys: [
    { h: 0, fog: 0x26355e, zenith: 0x0c1442, sun: 0xa8bce8, sunI: 0.6, sky: 0.6, skyC: 0x5a6ca8, exp: 1.3, glass: 2 },
    { h: 4.9, fog: 0x26355e, zenith: 0x0c1442, sun: 0xa8bce8, sunI: 0.6, sky: 0.6, skyC: 0x5a6ca8, exp: 1.3, glass: 2 },
    { h: 5.5, fog: 0x5a4c8c, band: 0x6a4c90, zenith: 0x1a2466, sun: 0xa8bce8, sunI: 0.05, sky: 0.62, skyC: 0x6a68b8, exp: 1.22, glass: 2 },
    { h: 5.95, fog: 0xe08aa0, band: 0x9a6ab0, zenith: 0x2a3c8a, sun: 0xff8a50, sunI: 0, sky: 0.75, skyC: 0x9a88cc, exp: 1.12, glass: 1.4 },
    { h: 6.3, fog: 0xffaa84, band: 0xe88aa0, zenith: 0x3450a8, sun: 0xff9a52, sunI: 0.8, sky: 0.85, skyC: 0x9e9ad8, exp: 1.05, glass: 1 },
    { h: 6.8, fog: 0xffd4b0, zenith: 0x3a70d0, sun: 0xffb070, sunI: 1.9, sky: 1.0, skyC: 0x9cb4f0, exp: 1, glass: 0.4 },
    { h: 8, fog: 0xb4cef0, zenith: 0x3672d4, sun: 0xffd29c, sunI: 2.5, sky: 1.12, skyC: 0xa8c0f4, exp: 0.96, glass: 0 },
    { h: 12, fog: 0xb2cef0, zenith: 0x3674d2, sun: 0xffd09a, sunI: 2.75, sky: 1.12, skyC: 0xa8c0f0, exp: 0.94, glass: 0 },
    { h: 15.3, fog: 0xb6cdec, zenith: 0x3870cc, sun: 0xffca8e, sunI: 2.65, sky: 1.08, skyC: 0xb0bce8, exp: 0.96, glass: 0.1 },
    { h: 17.3, fog: 0xc6d0e4, zenith: 0x3c6ac8, sun: 0xffbc78, sunI: 2.65, sky: 1.0, skyC: 0xc0b8e0, exp: 0.98, glass: 0.4 },
    { h: 18.5, fog: 0xffcf8c, band: 0xffb894, zenith: 0x4a7ad4, sun: 0xffa848, sunI: 2.9, sky: 0.95, skyC: 0xecc8a8, exp: 1, glass: 1 },
    { h: 19.3, fog: 0xffaa6c, band: 0xf48c9a, zenith: 0x3a58b0, sun: 0xff8c3c, sunI: 2.3, sky: 0.92, skyC: 0xdcb0b8, exp: 1, glass: 1 },
    { h: 19.8, fog: 0xff8c64, band: 0xd8649c, zenith: 0x2e3e96, sun: 0xff6e34, sunI: 0.8, sky: 0.92, skyC: 0xbca0dc, exp: 1.04, glass: 1 },
    { h: 20.05, fog: 0xf07c84, band: 0xa85ab0, zenith: 0x26307e, sun: 0xff5c3a, sunI: 0, sky: 0.9, skyC: 0xb4a0dc, exp: 1.08, glass: 1.1 },
    { h: 20.4, fog: 0xc06aa0, band: 0x7650a8, zenith: 0x1e2870, sun: 0xa8bce8, sunI: 0, sky: 0.85, skyC: 0x9c94d8, exp: 1.15, glass: 1.5 },
    { h: 20.9, fog: 0x544a8a, band: 0x3c3a80, zenith: 0x121c50, sun: 0xa8bce8, sunI: 0.3, sky: 0.68, skyC: 0x7080c0, exp: 1.25, glass: 2 },
    { h: 21.6, fog: 0x26355e, zenith: 0x0c1442, sun: 0xa8bce8, sunI: 0.6, sky: 0.6, skyC: 0x5a6ca8, exp: 1.3, glass: 2 },
    { h: 24, fog: 0x26355e, zenith: 0x0c1442, sun: 0xa8bce8, sunI: 0.6, sky: 0.6, skyC: 0x5a6ca8, exp: 1.3, glass: 2 },
  ],
  way: { rise: 5.95, set: 20.05, top: 0.64, south: 0.3, low: 0.06, moon: 0.75, moonLow: 0.25, dist: 250 },
  night: { on: 19.4, full: 21.2, off: 5.2, out: 6.5 },
  mirror: [13, 19.4, 0],
  disc: 0.022, moonGain: 2.2, moonC: 0xdfe8ff,
  band: { mid: 0.16, top: 0.5 },
  back: 0.5,
};

// lights: the city's lights at night (client/night-lights.js), pictures of light where the lamps are, never a lamp of
// three.js each: every real light makes every shader of the world dearer. null: none (the look `low`).
//   lamps: the street lamps of the city she plays in, along its streets. every: m between two along a side; wide: a
//     street at least this wide (m) has them on both sides, a narrower one on one; from: m from a street's ends to the
//     first; high: m, the lamp's head over the street; out: m the head leans in over the road from the kerb; size: m,
//     the glow round a head; color (sRGB); pool: m, the radius of the light it throws on the ground; poolK: how bright
//     that is (0..1); poolC: its colour (sRGB); far: m from the camera past which no pool is drawn (the glows: as far
//     as the haze lets one see); every2: s between two choices of the lamps round the camera; most, mostPools: at most
//     so many glows and pools drawn (what the video card is given room for, once).
//     walk: the lamps along the city's footways (its squares and parks are crossed by them): kinds: the map's kinds of
//     ways that have them; every, from: m as a street's; high: m; pool: m. One lamp stands on a way's right, upright.
//   cars: the cars' lamps. size: m, the glow of one; head, tail: their colours (sRGB); front, back: the share of the
//     car's half-width the two stand apart at; up: m over its wheels' middle.
//   signals: the traffic lights at the city's crossings (glows of the cars' lamps' size): high: m over the ground;
//     red, green: their colours (sRGB), one or the other at each crossing.
//   beam: her headlights on the road: the one real light (a spot light, no shadows), before the car she drives; null:
//     none (the look `medium`, the cheapest). power: its strength at night; reach: m it lights to; angle: rad, the
//     cone's half; soft: the share of the cone's edge that fades (0..1); ahead: m before the car it points at; down: m
//     under the lamps; color (sRGB).
const LIGHTS = {
  lamps: { every: 34, wide: 9, from: 8, high: 7.5, out: 1.2, size: 5, color: 0xffc27a, pool: 7, poolK: 0.85, poolC: 0xffa850, far: 260, every2: 0.5, most: 12000, mostPools: 3000,
    walk: { kinds: ['footway', 'pedestrian'], every: 30, from: 6, high: 4.5, pool: 5 } },
  cars: { size: 1.3, head: 0xfff2d8, tail: 0xff2a1a, front: 0.7, back: 0.75, up: 0.15,
    // neon under a car at night (client/night-lights.js): under hers and the fast kinds'; m across and along (an
    // ellipse of light on the street), m over it, how bright, its colours (by the car's number; hers the first)
    under: { kinds: ['sport', 'super'], w: 4.2, l: 7.4, up: 0.18, see: 1.8, colors: [0x18e0ff, 0xff2bd0, 0x9b5bff, 0x3dff9a] } },
  signals: { high: 2.8, red: 0xff3a24, green: 0x3cff8a },
  beam: null,
  // neon on the town of Hope's main street (client/real-city-facade.js NEON_FN): m a tube's width; how bright its
  // letters are of the tube round them; how lit a sign is far off (its average); m the light round it on the wall;
  // colours (linear rgb); the shops' signs: the share of shops without one, the share of a cell's width left at each
  // side, m over the ground storey its foot and its top; the tall signs: m apart along the wall (one cell each), m from
  // the cell's start, m wide, m over the ground storey, m tall, the share of cells without one; how dark its panel;
  // its light by day and at night (× its colour), the light round it at night
  neon: {
    tube: 0.05, letters: 0.9, farLit: 0.35, halo: 0.25,
    colors: [[0.05, 0.85, 1.0], [1.0, 0.1, 0.65], [1.0, 0.55, 0.08], [0.55, 0.25, 1.0], [0.3, 1.0, 0.35]],
    sign: { skip: 0.15, inset: 0.1, from: 0.2, to: 0.85 },
    blade: { every: 11, at: 1.2, wide: 0.8, from: 0.9, tall: 4.6, skip: 0.3 },
    panel: 0.9, day: 0.6, night: 2.6, glow: 0.55,
    // a lamp's light on the wet asphalt at night (client/hope-town-view.js streaksOf): one lamp in `every` has it (a
    // streak under every lamp read as a field of yellow blobs on the ground); m long at most, m behind the lamp's foot
    // it may reach, m wide, m over the ground; how bright
    wet: { every: 7, len: 18, back: 0.6, wide: 1.2, lift: 0.2, see: 1.2 },
    // the town's glow over it from afar (client/hope-town-view.js skyGlowOf): m over its middle the dome's foot; m
    // wide and tall; from the first m from it on it shows, whole from the second; how bright; its two colours (sRGB)
    dome: { up: -10, wide: 520, tall: 170, near: [220, 520], see: 0.45, colors: [0xff2bd0, 0x18c8ff] },
  },
};
const BEAM = { power: 60, reach: 55, angle: 0.55, soft: 0.6, ahead: 20, down: 1.2, color: 0xfff0d8 };
const GRADE = { contrast: 1.12, pivot: 0.3, saturation: 1.14, shadows: [0.93, 0.98, 1.08], lights: [1.05, 1.0, 0.93] };
const AIR = { density: 0.0016, height: 110, max: 0.8 }; // (its colour is the hour's: `cycle` fog)
const SKY = { from: 0.07, to: 0.5, glow: 0.22, glowP: 10, low: 3, wide: 3, disc: 0.03, discGain: 30, clouds: { cover: 0.3, size: 0.9, wind: 0.004, low: 0.2 } };

// paint: the painted, anime-urban look of the owner's art direction (a Ghibli-like meadow made in a browser: big soft
// cumulus lit by the sun, lush grass in waves of wind, soft coloured light, the far land melting into blue, water that
// mirrors the sky), one palette and one light for the city and the wilds (client/paint.js puts it on the stage).
// null: none (`low`). Every part is built as the page loads and drawn in its first frames: the day changes numbers only.
//   light: written into the shaders every lit material is built from (client/paint.js paintShaders):
//     wrap: 0..1, how far round its side a thing is lit by the sun (0: as physics has it, the shade's edge hard; 0.5: the
//       sun reaches a quarter turn past the edge): painted, soft forms, the low sun warms more of the ground.
//     shade: 0..1, the share of the sky's light added where a thing would be in the sun but is in a shadow: the shadow
//       is the sky's colour (blue by day, violet at dusk), never a grey hole.
//     bounce: 0..1, how far the light from behind (client/light.js LIGHT.back: the light the lit world throws back into
//       the shade) takes the sun's colour under a low sun: the golden hour's shade warm, not lavender; bounceUp: and
//       how much stronger it is then (0: as by day; 1: twice).
//     rim, rimP: her figure's edge lit by the sky: how strong (a share of the sky's light) and how narrow (a power).
//     rimSun: and by the sun from behind her (a share of the sun's light).
//     rimNight, rimC, rimOwn: and at night by the city's neon: how strong, its colour (sRGB), how much of it is its own
//       colour and not her clothes' — the sky's own rim is all but out then, and her figure on a dark street would be a
//       dark cut-out
//     fill: the sky's light on her own figure, a share, all day; night: more of it at night (her figure readable in the
//       dark: the moon's and the city's light on her, no lamp of three.js).
//   haze: the blue distance, over `air` (whose density and height it takes the place of): density: 1/m; curve: the
//     power of the distance (over 1: the near stays clear and the far is hazed the more); height: m, over the camera's
//     height the haze thins e times every `height` m; max: 0..1 at most; blue: the haze of the middle distance is the
//     hour's haze times this ([r, g, b], linear): the far land and the towers go blue before they melt into the horizon.
//   grade: the picture's colours (as `grade` above, in its place): fuller at noon so the day is not washed out.
//   sky: the sky's own heaps (as SKY.clouds above, in its place): fewer and higher, the big ones are `clouds`.
//   clouds: big cumulus round the horizon (client/clouds.js): painted cards turned to the camera, as far as the sky.
//     count: how many; far: [from, to] m from the camera; base: [from, to] the height of a cloud's flat bottom over the
//     camera, a share of its distance; tall: [from, to] its height, a share of its distance; wide: [from, to] its width,
//     times its height; wind: m/s they drift round the camera; puffs: the heaps a cloud is made of (its shape);
//     belly: how dark its underside is (0 as its top … 1 black); rim: the sun's light on a cloud's edges when the sun is
//     behind it; haze: how much a cloud near the horizon is lost in the haze (0..1); gold: the power of the sun's
//     lowness its tops take the sun's colour by (over 1: white through the afternoon, gold only at sunset); shade:
//     its shaded side: sky: how far from the horizon's colour to the zenith's, white: how far to white by day, k: how
//     bright [by night, more by day]; lumps: its small billows in the light: [so many across a cloud's height, how
//     strongly they bend its slope].
//   grass: blades in the wind on the lawns, the parks and the meadows (client/grass.js), round the camera only:
//     near: m, the dense grass round the camera (its tiles: tile m, `per` tufts a square metre); far: m, the sparse grass
//     out to there (tile, per), fading out over its last `fade` m; ring: m, the last of `near` over which the dense
//     grass gives way to the sparse; blades: blades a tuft (near, far: a far blade is one triangle); high: [from, to] m a
//     blade's height; wide: m a blade's width at its root (near, far: wider, fewer cover the ground); tip: the colour (sRGB) a blade's tip goes towards from the
//     ground's under it, and how far (0..1); root: how dark a blade is at its root (0..1); wind: the wind's way (rad,
//     0 along +z), speed m/s its waves travel, wave m between two, lean rad the tip leans in a wave, sway rad its own
//     flutter; land: how much lighter and darker the waves make the green land under the blades and past them (0..1:
//     the far meadows move too); tiles: how many tiles are filled in a frame at most; lawn: the colours (sRGB) of the city's lawns (МИД's,
//     Warsaw's) and of a wood's floor.
//     wild: the island's wild meadow (its patches: client/island-ground.js LOOK.wild), not a lawn: tall: how much taller
//     a blade is in a lush patch and in a dry one (a share of its height); deep: the tip's colour (sRGB) in a lush patch
//     and how far towards it; gold: the same going to seed in a dry one (a seed head in the sun); bloom: in a drift of
//     flowers, the share of the far band's tufts that flower, the share of those that are yellow, the colours (yellow,
//     white) of their tips: a drift seen from tens of metres, past the meadow's own flowers.
//   water: the ponds, the rivers, the sea and the cities' water (client/paint.js paintWater): mirror: how much of the
//     sky it shows straight down (0..1), all of it at a grazing look; ripple: how strongly the waves bend what it
//     mirrors; size: m, the length of its waves; speed: m/s; glint: how bright the sun's sparkle on it is; deep: the
//     colour (sRGB) of the water itself.
//   shore: where the sea meets the sand (client/shore.js: written into the sea's and the ground's own shaders):
//     sand: the wet sand along the waterline: top: m over the sea its band ends (ragged); dark: its colour times this
//       ([r, g, b]); rough: its roughness (the sun's and the moon's sheen on it); sheen: how much of the sky it mirrors
//       at a slant, mirror: the share of that straight down.
//     swash: the water's edge running up the sand and back: lo, hi: m over the sea it runs between; period: s of a
//       run; along: m of shore that run together, apart: how far out of step two stretches are (turns); wobble: m its
//       line wanders; front: m of height its front of solid foam takes, trail: m of height the lace thins out over
//       behind it; lace: 1/m, the lace's cells; film: how much of the shallow water's colour the film over the sand has.
//     foam: c: its colour (sRGB), k: how thick at most (0..1); lit by the sky's light times `sky` and the sun's
//       (the moon's) times `sun`: by night it is faint, never out.
//     sea: shallow, deep: the water's own colour over sand and over the deep (sRGB); clear: m of depth over which it
//       goes e times from the one to the other, and from clear to thick: alpha [over the shallows, over the deep];
//       edge: m of depth over which it comes in at the sand; mirror, most: the share of the sky it mirrors straight
//       down and at a grazing look (a pond: all of it); lift: how much higher up the sky it mirrors (the sine: a swell
//       turns its faces up); glint: the sun's sparkle; shade: the share of its light a shadow takes; facet: how much
//       lighter a ripple's face turned to the light is (times its slope).
//     surf: the breakers: from: m of depth they break at; gap: m of depth between two crests; period: s between two;
//       front: the share of a gap that is solid foam, trail: and that the lace thins out over; lace: 1/m; along: m of
//       shore a crest is ragged over, ragged: by how much of a gap; swell: how much lighter a crest is before it breaks.
//     ripple: the wind's ripples on dry sand, in the light only: size: m from crest to crest; deep: m; way: rad, the
//       wind's (0 along +z); grain: how much lighter and darker the sand's grains are, grit: m, a grain's size.
//     map: m over the sea [from, to] the picture of the island's heights holds (a step is a 255th of it).
//   sun: the sun's glare (client/vista.js SunGlare): a card towards the sun, `far` m off, `wide` rad from its middle to
//     its edge; core: the bright heart by the disc [how strong, how narrow]; veil: the wide soft light round it [how
//     strong, how fast it falls]; cover: how much of the sky behind it its light takes the place of (0: only added); deep: how much fuller than the sun's own its colour is away from the disc (0..1); from: the shafts begin this far from the disc [none, whole], shares of `wide`; spokes: the shafts: two rows, so many a turn each; sharp: how thin a shaft is (a
//     power); reach: how fast they fade outward; turn: rad/s they turn; rays: how strong the shafts are [a high sun's,
//     a low sun's]; day, low: the whole glare's strength under a high sun and a low one; order: when it is drawn among
//     what is seen through (after the far land: island.js FAR.order).
//   beyond: pale ranges beyond the sea round the island's north and east (client/vista.js Beyond): the island lies in
//     a greater world; null: none. ranges: [m from the island's middle, its saddles' and its summits' height, m], the
//     nearest first; cols: the strips round a full turn; middle: the bearing (degrees, 0 north, 90 east) they stand
//     round; arc: degrees either side of it: whole within the first, none past the second (the south and the west are
//     open sea: the sun sets into it); waves: a ridge's waves: [so many round a turn, its share, how sharp its
//     saddles]; sink: m under the sea its foot goes; keep: the share of the camera's reach it is drawn at; pale,
//     deep: the furthest range's colour and the nearest's, times the horizon's; facet, shade: how its faces are lit
//     from the sun's side; snow: m: its snow line [from, whole]; white: how white [the furthest, the nearest];
//     snowK, sunK: the snow's colour: the horizon's times this, and this much of the sun's; foot: m over the sea its
//     foot is lost in the haze; order: drawn after the clouds, before the far land.
//   beacon: МИД's spire by day (client/vista.js Beacon): glow: its two colours (sRGB); halo: m, the glow's radius;
//     beam: m, half its width and its height; lift: m towards the camera; keep: as the spire's (before it); alpha: how
//     thick [the glow, the beam]; day, night: its strength; beat: its pulse (rad/s, the share that beats).
//   far: the far land's own (client/island.js: the island's coarse mesh): wood: its mountains' lower slopes dark with
//     forest from afar: c (sRGB); from: m over the sea it begins [none, whole]; top: m where it ends [whole, none];
//     k: how much of it; clump: its patches [1/m of x, of z, how much lighter and darker]; wave: its upper edge
//     wanders [m, 1/m of x, of z]; snow: m lower the snow lies on them from afar (a near range has its caps).
//   weather: a storm front over the land (client/weather.js; WHEN the sky closes and how hard it rains is the room's
//     step's: shared/weather.js). Every part is made with the game; the weather moves numbers only.
//     slate: the storm's own hue (sRGB): its sky and its haze are this hue at the hour's own brightness times `fog`
//       (the horizon and the haze), `zenith` (overhead), `deck` (the cloud deck: [its dark masses, their lighter
//       swells]); hue: how much of the hour's own colour stays in them (a storm at sunset is not a noon's);
//     gap: where the deck is torn the high sky behind it: [its colour (sRGB), times the hour's brightness]; warm: how
//       far a low sun colours it;
//     sun: cut: the share of its light a closed deck takes (less where the sun comes through: the round's `gap`);
//       pale: how far its colour goes to white;
//     sky: the sky's light under the deck: up: how much stronger by day (the land stays bright under a dark sky: the
//       picture's whole point), night: and by night (darker); c: its colour (sRGB), k: how far towards it;
//     exp: how much brighter the picture's exposure is under the deck;
//     shade: the clouds' shadows drifting over the land: size: m, a shadow's; fair, storm: [how dark (the share of the
//       sun's light taken), how much of the land is in shadow (0..1)] on a fair day and under the deck; sky: the share
//       of the sky's light a shadow takes too (under the deck the sun is weak: the patches are the sky's); wind: m/s
//       they drift (along the grass's wind); far: m from the camera [from, to] over which, under the deck, the land
//       goes wholly into shadow (the far land stands in the storm's rain: dark shapes under the dark sky);
//     clouds: the big cumulus under the deck: tall, wide: how much bigger (a share), low: how much lower their bottoms;
//     haze: the rain's murk: far, near: the shares of the map's own fog's far edge and near edge it takes in full rain;
//     rain: drops: streaks round the camera (one draw call); box: m [wide, high] of the box they fall in; fall: m/s;
//       slant: how far they lean with the wind (a share of the fall); len, wide: m, a streak's; k: how thick it is
//       (0..1); c: its colour (sRGB), times the hour's brightness;
//     road: a wet road: dark: its colour times this; rough: its roughness; rut, pot: how much lower the puddles'
//       levels are (more of them: island-roads.js LOOK.puddle); sheen: how much of the sky all of it mirrors at a
//       slant; sky: how much of the torn sky's light a puddle mirrors (0: the horizon's own colour);
//     grass: gust: how gusty the wind's waves are on a fair day (0 an even swell .. 1 patches of calm and of gusts);
//       sheen: wet blades bent by a gust, seen against the light: [its colour (sRGB), how much];
//     flash: lightning: c: its colour (sRGB); sky: the sky's light it adds; fog: how far the haze goes to it; deck: how
//       bright the deck round the bolt is; bolt: the bolt's own brightness; high: the sine of the height its top is at;
//       view: rad either side of where she looks a bolt falls (the WHEN is the room's, the WHERE the picture's: a bolt
//       behind her back is a storm nobody sees);
//     storm: the deck in the storm's heart does not shut the whole sky: its trailing edge stays low over the downwind
//       horizon, a band of bright sky on one side: open: where it stands (a share of the sky crossed, 1 = shut), sway:
//       how far it wanders, period: s of its wander.
const WEATHER = {
  slate: 0x4a5a56, hue: 0.1, fog: 0.05, zenith: 0.09, deck: [0.06, 0.17], gap: [0xdfe8e4, 0.95], warm: 0.5,
  sun: { cut: 0.75, pale: 0.5 }, sky: { up: 0.9, night: -0.3, c: 0xd8e2c8, k: 0.7 }, exp: 0.2,
  shade: { size: 100, fair: [0.42, 0.36], storm: [0.65, 0.6], sky: 0.3, wind: 9, far: [500, 2200] },
  clouds: { tall: 0.1, wide: -0.1, low: 0.4 },
  haze: { far: 0.3, near: 0.6 },
  rain: { drops: 4800, box: [32, 24], fall: 17, slant: 0.3, len: 0.6, wide: 0.01, k: 0.4, c: 0xb4c4c8 },
  road: { dark: 0.66, rough: 0.4, rut: 0.36, pot: 0.18, sheen: 0.1, sky: 0.7 },
  grass: { gust: 0.7, sheen: [0xd8ead8, 0.8] },
  flash: { c: 0xcfd8ff, sky: 3.4, fog: 0.22, deck: 0.9, bolt: 14, high: 0.42, view: 0.9 },
  storm: { open: 0.8, sway: 0.06, period: 70 },
};
const PAINT = {
  light: { wrap: 0.45, shade: 0.35, bounce: 0.9, bounceUp: 0.8, rim: 0.6, rimP: 3, rimSun: 0.12, rimNight: 0.9, rimC: 0x5fc8ff, rimOwn: 0.35, fill: 0.12, night: 0.75 },
  haze: { density: 0.0014, curve: 1.6, height: 260, max: 0.92, blue: [0.74, 0.88, 1.12] },
  grade: { contrast: 1.12, pivot: 0.3, saturation: 1.22, shadows: [0.9, 0.96, 1.1], lights: [1.07, 1.0, 0.9] },
  sky: { ...SKY.clouds, cover: 0.16, size: 0.6 },
  clouds: { count: 22, far: [2400, 5200], base: [0.05, 0.13], tall: [0.24, 0.42], wide: [1.3, 2.2], wind: 7, puffs: 9, belly: 0.45, rim: 1.6, haze: 0.4, gold: 2, shade: { sky: 0.6, white: 0.16, k: [0.5, 0.3] }, lumps: [6, 0.8] },
  grass: {
    near: 20, far: 75, fade: 18, ring: 8, tile: [8, 16], per: [8, 1.6], blades: [4, 3], high: [0.24, 0.62], wide: [0.06, 0.15],
    tip: [0x9cbc5a, 0.34], root: 0.58, wind: { way: 0.6, speed: 5, wave: 22, lean: 0.38, sway: 0.08 }, land: 0.14, tiles: 3,
    lawn: { city: 0x5a9048, park: 0x64984c, wood: 0x4f7a3a },
    wild: { tall: [0.4, 0.8], deep: [0x406a2c, 0.5], gold: [0xdcc67e, 0.7], bloom: { share: 0.32, yellow: 0.72, colors: [0xf4d02a, 0xf6f2e6] } },
  },
  water: { mirror: 0.3, ripple: 0.07, size: 3.2, speed: 0.6, glint: 6, deep: 0x1f4e66 },
  shore: {
    sand: { top: 0.8, dark: [0.4, 0.4, 0.42], rough: 0.36, sheen: 0.6, mirror: 0.06 },
    swash: { lo: 0.03, hi: 0.3, period: 7, along: 16, apart: 1.5, wobble: 0.05, front: 0.03, trail: 0.2, lace: 1.5, film: 0.5 },
    foam: { c: 0xf2f7f5, k: 0.85, sky: 0.7, sun: 0.22 },
    sea: { shallow: 0x38c2b6, deep: 0x15488a, clear: 1.1, alpha: [0.35, 0.95], edge: 0.1, mirror: 0.1, most: 0.62, lift: 0.45, glint: 6, shade: 0.35, facet: 2.5 },
    surf: { from: 0.8, gap: 0.16, period: 4, front: 0.06, trail: 0.55, lace: 2.2, along: 17, ragged: 0.5, swell: 0.18 },
    ripple: { size: 0.6, deep: 0.06, way: 0.9, grain: 0.1, grit: 0.02 },
    map: [-12, 3],
  },
  sun: { far: 15000, wide: 0.6, core: [1.3, 140], veil: [0.5, 4.5], cover: 0.75, deep: 0.3, spokes: [28, 13], sharp: 2, from: [0.07, 0.24], reach: 3, turn: 0.01, rays: [0.6, 1.8], day: 0.36, low: 1, order: -0.4 },
  beyond: {
    ranges: [[23000, 500, 2500], [28000, 800, 3600], [34000, 1200, 4800], [41000, 1700, 6200]], cols: 720, middle: 40, arc: [95, 130],
    waves: [[9, 1, 1.4], [23, 0.8, 1.4], [61, 0.45, 1.1], [151, 0.15, 1]], sink: 60, keep: 0.96, pale: [0.8, 0.88, 1.02], deep: [0.42, 0.56, 0.86],
    facet: 3, shade: 0.12, snow: [1500, 2300], white: [0.35, 0.75], snowK: 1.15, sunK: 0.04, foot: 700, order: -0.75,
  },
  beacon: { glow: [0xff3a50, 0xb050ff], halo: 620, beam: [110, 2600], lift: 160, keep: 0.93, alpha: [0.75, 0.8], day: 1, night: 0.6, beat: [0.9, 0.3], order: 3 },
  far: { wood: { c: 0x2c6a3c, from: [150, 330], top: [760, 1060], k: 0.8, clump: [0.017, 0.011, 0.3], wave: [90, 0.0041, 0.0029] }, snow: 300 },
  weather: WEATHER,
};

export const LOOKS = {
  low: { name: 'Как было', light: null, grade: null, air: null, sky: null, shine: null, cycle: null, lights: null, paint: null },
  medium: { name: 'Средняя', light: LIGHT, grade: GRADE, air: AIR, sky: SKY, shine: null, cycle: CYCLE, lights: LIGHTS,
    paint: { ...PAINT, clouds: { ...PAINT.clouds, count: 16 }, grass: { ...PAINT.grass, near: 14, far: 50, ring: 6, per: [5, 1.1] }, weather: { ...WEATHER, rain: { ...WEATHER.rain, drops: 3000 } } } },
  high: { name: 'Высокая', light: { ...LIGHT, shadowBox: 200 }, grade: GRADE, air: AIR, sky: SKY, shine: { cars: 1, paint: { roughness: 0.2, metalness: 0.35 }, world: 0, floor: 0x6a6258 }, cycle: CYCLE, lights: { ...LIGHTS, beam: BEAM }, paint: PAINT },
  ultra: { name: 'Ультра', light: { ...LIGHT, shadowBox: 240 }, grade: GRADE, air: AIR, sky: SKY, shine: { cars: 1, paint: { roughness: 0.16, metalness: 0.4 }, world: 0.25, floor: 0x6a6258 }, cycle: CYCLE, lights: { ...LIGHTS, beam: BEAM },
    paint: { ...PAINT, clouds: { ...PAINT.clouds, count: 30 }, grass: { ...PAINT.grass, near: 24, far: 90, per: [8, 1.5] }, weather: { ...WEATHER, rain: { ...WEATHER.rain, drops: 6500 } } } },
};
export const LOOK_ORDER = ['low', 'medium', 'high', 'ultra'];
export const LOOK_DEFAULT = 'low'; // (with nothing known of the video card: a test, a page with no storage and no guess)
// The look a browser that chose none gets, by its graphics preset (client/gfx.js: kept, or guessed by the video
// card): the painted looks are the game as it is meant to be seen, `low` only what a weak card can draw.
export const LOOK_OF_GFX = { low: 'low', mid: 'medium', high: 'high', ultra: 'ultra' };

const KEY = 'gtamidfable.look';

/**
 * The look this page is drawn in: the address's `?look=` (a test's, a headless picture's: not kept), else what this
 * browser chose, else the look of its graphics preset (`LOOK_OF_GFX`), else `low`.
 * @param {string} [search]  the address's query @param {{getItem(k:string):string|null}} [store]
 * @param {string} [gfx]  this browser's graphics preset (client/gfx.js firstGfx)
 */
export function chosenLook(search = location.search, store = safeStore(), gfx = '') {
  const asked = new URLSearchParams(search).get('look'), kept = store.getItem(KEY);
  const is = k => LOOK_ORDER.includes(k); // (not LOOKS[k]: «toString» is a word of every object)
  return is(asked) ? asked : is(kept) ? kept : (Object.hasOwn(LOOK_OF_GFX, gfx) && LOOK_OF_GFX[gfx]) || LOOK_DEFAULT;
}

// (a browser may refuse the page its storage: then nothing is kept, and the look is `low`)
function safeStore() {
  return {
    getItem: k => {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    },
    setItem: (k, v) => {
      try {
        localStorage.setItem(k, v);
      } catch {}
    },
  };
}

/** The game's second from which its day's clock shows `hour` (client/daynight.js hourOf: second 0 is nine in the morning). @param {number} hour @param {number} day  s of a game day */
export const clockAt = (hour, day) => ((((hour - 9) % 24) + 24) % 24) / 24 * day;

const ease = (a, b, x) => {
  const q = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return q * q * (3 - 2 * q);
};

/**
 * Where the sun and the moon stand at an hour, as unit vectors from the ground to them (x east, y up, z south): `sun`
 * the true sun (under the horizon at night: y below 0), `moon`, and `light`: where the light of the stage comes from,
 * the sun while it is up (never lower than `low`), else the moon.
 * @param {typeof CYCLE.way} w @param {number} hour
 */
export function skyWay(w, hour) {
  const dir = (p, el, south) => {
    const hx = Math.cos(Math.PI * p), hz = south + (1 - south) * Math.sin(Math.PI * p), k = Math.hypot(hx, hz);
    return [(hx / k) * Math.cos(el), Math.sin(el), (hz / k) * Math.cos(el)];
  };
  const p = (hour - w.rise) / (w.set - w.rise), sunEl = w.top * Math.sin(Math.PI * Math.max(-0.5, Math.min(1.5, p)));
  const q = ((((hour - w.set) % 24) + 24) % 24) / (24 - (w.set - w.rise)); // (the night's way, 0..1 from sunset to sunrise)
  const moon = dir(Math.min(1, q), w.moonLow + (w.moon - w.moonLow) * Math.sin(Math.PI * Math.min(1, q)), w.south);
  const sun = dir(p, sunEl, w.south);
  return { sun, moon, light: sunEl > 0 ? dir(p, Math.max(w.low, sunEl), w.south) : moon };
}

/** How much of the night it is at an hour (0 the day … 1 all the city's lights on). @param {typeof CYCLE.night} n @param {number} hour */
export const nightAt = (n, hour) => (hour < 12 ? 1 - ease(n.off, n.out, hour) : ease(n.on, n.full, hour));

/**
 * The row of the looks on the start screen. A click keeps the choice and loads the page anew: the look is taken as
 * the page loads, never in the game.
 * @param el  the row's element @param {string} key  the look of this page
 */
export function mountLooks(el, key, store = safeStore()) {
  if (!el) return;
  el.innerHTML = '<span>🎬 Картинка:</span>' + LOOK_ORDER.map(k => `<button data-k="${k}" class="${k === key ? 'on' : ''}">${LOOKS[k].name}</button>`).join('') + '<small>(выбор перезагрузит страницу)</small>';
  el.onclick = e => e.stopPropagation(); // (a click on the row is no click into the game)
  for (const b of el.querySelectorAll('button'))
    b.onclick = e => {
      e.stopPropagation();
      if (b.dataset.k === key) return;
      store.setItem(KEY, b.dataset.k);
      const u = new URL(location.href);
      u.searchParams.delete('look'); // (the address's word would win over the choice)
      location.replace(u.toString());
    };
}
