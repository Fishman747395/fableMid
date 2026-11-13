// The look of the picture in numbers (client/daynight.js lights the world by them). No three.js here: a test reads them.

// The look of the picture: a warm sun, a cool sky, and a light from behind.
// tone: the tone curve of the picture ('aces': contrast and full colour; 'agx': softer, greyer), exposure: what the light is
//   multiplied by before the curve.
// skyWhite: how far the sky light's colour is taken from the sky's own blue towards white (0 blue .. 1 white): the shade is
//   lit by the sky alone, so this is the colour of every shadow — bluish against the warm sun. skyWhiteNight: the same deep
//   in the night: the night sky is almost black, and its light as blue as by day left the land outside the towns black.
// back: a second light with no shadows, from opposite the sun and low over the horizon (el, degrees): the side of a figure
//   turned away from the sun gets a shape instead of being one dark blot against a bright sky (two bandits by their fire
//   were black cut-outs). k: its strength as a share of the sun's (at night: the moon's); color (sRGB); dungeon: its
//   strength under the rock, where there is no sun to take a share of.
// shadowSoft: how wide the blurred edge of a shadow is, m (client/gfx.js turns it into texels of the shadow map).
export const LIGHT = { tone: 'aces', exposure: 1.05, skyWhite: 0.4, skyWhiteNight: 0.55, back: { k: 0.5, el: 26, color: 0xc2d2ff, dungeon: 0.3 }, shadowSoft: 0.2 };

// how white the sky's light is, by how deep the night is (0 by day .. 1 deep in the night)
export const skyWhiteAt = night => LIGHT.skyWhite + (LIGHT.skyWhiteNight - LIGHT.skyWhite) * Math.min(1, Math.max(0, night));
