// The walls of a real city's houses (client/real-city-scene.js): MeshStandardMaterial plus a shader that paints a believable front
// on a plain box — nobody has the real fronts of Warsaw, but a front has parts, and a wall with those parts reads as a house:
//   windows set back in the wall (a frame, a sill, a shadow under the lintel), glass that mirrors the sky and moves with the eye,
//   curtains in some, light in some at night, each its own colour;
//   the wall itself uneven (weather, stains under the sills), a darker plinth, seams between panels or a string course a storey;
//   shops along the ground floor of the houses that have them: big panes, a signboard of the shop's own colour, lit at night;
//   a glass tower: panes between thin mullions, an opaque band at each floor, the sky in the glass.
// Mid-City keeps its own, simpler one (client/city-chunks.js windowMaterial): its boxes stand square to the map; here a wall
// runs any way, so the windows are counted along the wall itself, in metres.
// A vertex carries, as there: aWin = [style (+ the picture's kind, + whether the piece starts in the air: FRAG_COLOR), a storey's
// height, a seed, the height of the house's foot], its colour, its normal.
// Styles: 0 none (a roof, a shed), 1 flats, 2 a glass tower, 3 narrow windows (offices of stone), 4 shops below and flats over
// them, 5 small windows, 6 a factory's strip of glass.
import * as THREE from 'three';
import { texInfo, picture, meanOf, flat } from './real-city-tex.js';
import { ask } from './real-city-pics.js';
import { cityUniforms } from './city-chunks.js';

// The pictures of fronts (assets/tex/facades.jpg: fronts drawn like photographs, on one sheet; client/real-city-tex.js). A house
// of a kind that has pictures wears one of them instead of the painted front: the picture is repeated along the wall (mirrored
// every other time: it meets itself without a seam whatever the picture) and up it (as it is: a window stays the right way up),
// over a plinth, and tinted towards the house's own colour. A house with shops gets a picture of a shop for each along its
// ground floor. Its light at night stays the shader's, by where the picture's windows are. The roofs get theirs too: roofing
// felt on a flat one, tiles on a pitched one, in the roof's own colour. Until the pictures have come — or with none — every
// front and roof is painted. What a picture is (its windows, its bay's width, its plinth) is told beside it: tools/textures/pack.py.
//   FRONT_KINDS: the kinds of pictures; a house's is in its aWin (client/real-city-scene.js frontOf); the last is the shops'
//   FRONT_FAR: px of the sheet under one pixel of the screen from which a front fades into its mean colour (beyond the cell's
//     border on the sheet a shrunken picture would take on its neighbour's colour)
export const FRONT_KINDS = ['plaster', 'panel', 'brick', 'glass', 'office', 'house', 'hall', 'shop'];
const FRONTS = 24, SHOP = FRONT_KINDS.indexOf('shop'), FRONT_FAR = 12;
// uSky: the sky's colour at the horizon this frame (the scene's background), for the glass to mirror; uNight: 0 day … 1 night;
// uSheet, uSheetOn: the sheet and whether it has come; uSheetGrid: its cells across, down, a cell's side and its border in px;
// of the i-th picture — uLay[i]: its windows across, its storeys, its cell on the sheet, m a bay is wide (0: a storey's height);
// uBox[i]: its window's box in a bay and a storey (from, to across; from, to up); uFoot[i]: m of plinth under it, how far it
// goes towards the house's colour; uMean[i]: its mean colour. uKinds[k]: the first picture of kind k, how many there are.
// The roofs' pictures (uFelt…, uTile…: client/real-city-tex.js flat) are added where the material is made.
export const facadeUniforms = { uNight: cityUniforms.uNight, uSky: { value: new THREE.Color(0x9cc3e6) },
  uSheet: { value: /** @type {THREE.Texture | null} */ (null) }, uSheetOn: { value: 0 }, uSheetGrid: { value: new THREE.Vector4(1, 1, 640, 16) },
  uLay: { value: Array.from({ length: FRONTS }, () => new THREE.Vector4(4, 3, 0, 3)) }, uBox: { value: Array.from({ length: FRONTS }, () => new THREE.Vector4(0.2, 0.8, 0.1, 0.7)) },
  uFoot: { value: Array.from({ length: FRONTS }, () => new THREE.Vector2(0, 0)) }, uMean: { value: Array.from({ length: FRONTS }, () => new THREE.Color(0.5, 0.5, 0.5)) },
  uKinds: { value: FRONT_KINDS.map(() => new THREE.Vector2(0, 0)) } };

// Ask for the sheet (once: the first wall material made does; it comes and goes with the graphics settings: real-city-pics.js)
let asked = false;
function loadFronts() {
  if (asked) return;
  asked = true;
  const U = facadeUniforms;
  ask(still => texInfo().then(info => {
    // (in the order of their kinds, as the shader counts them)
    const fronts = FRONT_KINDS.flatMap(k => ((info && info.fronts) || []).map((f, i) => ({ ...f, i })).filter(f => f.kind === k)).slice(0, FRONTS);
    if (fronts.length && still()) picture('facades.jpg', tex => {
      if (!still()) {
        tex.dispose();
        return;
      }
      U.uSheetGrid.value.set(info.cols, info.rows, info.cell, info.gutter);
      fronts.forEach((f, n) => {
        U.uLay.value[n].set(f.bays, f.storeys, f.i, f.bay);
        U.uBox.value[n].set(f.box[0], f.box[1], f.box[2], f.box[3]);
        U.uFoot.value[n].set(f.foot, f.tint);
        meanOf(U.uMean.value[n], f.mean);
      });
      FRONT_KINDS.forEach((k, g) => U.uKinds.value[g].set(Math.max(0, fronts.findIndex(f => f.kind === k)), fronts.filter(f => f.kind === k).length));
      U.uSheet.value = tex;
      U.uSheetOn.value = 1;
    });
  }), () => {
    U.uSheetOn.value = 0;
    if (U.uSheet.value) U.uSheet.value.dispose();
    U.uSheet.value = null;
  });
}

const FRAG_HEAD = `
uniform float uNight, uSheetOn, uFeltOn, uFeltM, uTileOn, uTileM;
uniform vec3 uSky, uFeltMean, uTileMean;
uniform sampler2D uSheet, uFelt, uTile;
uniform vec4 uSheetGrid;
uniform vec4 uLay[${FRONTS}];
uniform vec4 uBox[${FRONTS}];
uniform vec2 uFoot[${FRONTS}];
uniform vec3 uMean[${FRONTS}];
uniform vec2 uKinds[${FRONT_KINDS.length}];
varying vec3 vLP;
varying vec4 vWin;
varying vec3 vWP;
varying vec3 vWN;
// (no sin(): one window, one value, on every graphics card — as client/city-chunks.js's)
float fHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float fNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(fHash(i), fHash(i + vec2(1.0, 0.0)), u.x), mix(fHash(i + vec2(0.0, 1.0)), fHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
// 1 inside the band lo…hi of x, with an edge one pixel soft (e: how much x changes over a pixel)
float fBand(float x, float lo, float hi, float e) { return smoothstep(lo - e, lo + e, x) * (1.0 - smoothstep(hi - e, hi + e, x)); }
`;

// What it does to the colour, the roughness and the light a wall gives off. Metres throughout: hy over the house's foot, `along`
// the wall. far: 0 near … 1 so far that a window is thinner than a pixel — there the front is its average, not a shimmer.
const FRAG_COLOR = `
float fGlass = 0.0, fLit = 0.0;
vec3 fGlow = vec3(0.0);
{
  vec3 N = normalize(vWN);
  // (aWin.x: the style + 16 × (the kind of picture it may wear + 1) + 256 for a piece that starts in the air)
  float code = floor(vWin.x + 0.5), raised = floor(code / 256.0), st = mod(code, 16.0), grp = floor(mod(code, 256.0) / 16.0) - 1.0;
  float sd = floor(vWin.z + 0.5), hy = vWP.y - vWin.w, fl = max(vWin.y, 2.0);
  vec3 wall = diffuseColor.rgb;
  if (abs(N.y) > 0.5) {
    // a roof: its picture in the roof's own colour — tiles down a pitched one (across it and down its slope), felt on a flat
    // one — or, with none, gravel and patches. (By the place in the city, not in the world: client/real-city-ground.js)
    float patches = 0.94 + 0.12 * fNoise(vWP.xz * 0.2);
    if (N.y > 0.0 && N.y < 0.97 && uTileOn > 0.5) {
      vec2 q = vec2(dot(vLP.xz, normalize(vec2(-N.z, N.x))), vLP.y / max(length(N.xz), 0.25)) / uTileM;
      diffuseColor.rgb = wall * texture2D(uTile, q).rgb / max(uTileMean, vec3(0.05)) * patches;
    } else if (uFeltOn > 0.5) diffuseColor.rgb = wall * texture2D(uFelt, vLP.xz / uFeltM).rgb / max(uFeltMean, vec3(0.05)) * patches;
    else diffuseColor.rgb = wall * (0.92 + 0.16 * fNoise(vWP.xz * 0.35) + 0.06 * fNoise(vWP.xz * 2.3));
  } else {
    vec2 tan2 = normalize(vec2(-N.z, N.x));
    float along = dot(vWP.xz, tan2) + sd * 3.7;
    // the wall: weather over the whole of it, darker at the foot
    float weather = 0.88 + 0.24 * fNoise(vec2(along * 0.11, hy * 0.07) + sd) + 0.06 * fNoise(vec2(along, hy) * 1.7);
    wall *= weather * mix(0.7, 1.0, smoothstep(0.15, 0.75, hy)) * (1.0 - 0.1 * smoothstep(0.0, 0.6, fNoise(vec2(along * 0.9, sd)) - 0.45) * fNoise(vec2(along * 3.0, hy * 0.2))); // (and streaks down it)
    if (st > 0.5) {
      // the bays: how wide one is, the window in it (half its width and where it stands in the storey), by the style
      float bay = 3.1, wHalf = 0.62, y0 = 0.9, y1 = 2.55;
      bool tower = st > 1.5 && st < 2.5, shops = st > 3.5 && st < 4.5;
      if (tower) { bay = 1.5; wHalf = 0.7; y0 = 0.85; y1 = fl; }
      else if (st > 2.5 && st < 3.5) { bay = 2.4; wHalf = 0.42; y0 = 0.95; y1 = 2.7; }
      else if (st > 4.5 && st < 5.5) { bay = 3.4; wHalf = 0.5; y0 = 1.1; y1 = 2.3; }
      else if (st > 5.5) { bay = 6.0; wHalf = 2.7; y0 = fl * 0.55; y1 = fl * 0.9; }
      float gx = along / bay, fx = (fract(gx) - 0.5) * bay, storey = floor(hy / fl), fy = hy - storey * fl;
      vec2 id = vec2(floor(gx), storey);
      float e = max(fwidth(along), fwidth(hy)), far = smoothstep(0.25, 0.9, e / wHalf);
      // (the wall's slope on the screen, taken here: every pixel of a wall comes this way, and a slope asked for where its
      // neighbour went another way — a shop under a picture — is not defined)
      vec2 slopeX = vec2(dFdx(along), dFdx(hy)), slopeY = vec2(dFdy(along), dFdy(hy));
      float h1 = fHash(id + vec2(sd * 7.31, sd * 1.97)), h2 = fHash(id.yx + sd + 11.0), hb = fHash(vec2(sd, 3.0));
      bool ground = storey < 0.5;
      // a picture instead of the painted front: the house's kind of them, or — along the ground floor of a house with shops — a shop's
      bool shopPic = ground && shops && uKinds[${SHOP}].y > 0.5;
      float kind = shopPic ? ${SHOP.toFixed(1)} : grp;
      bool pic = uSheetOn > 0.5 && kind > -0.5 && (shopPic || !(ground && shops));
      // (the pictures need WebGL 2 — a slope given by hand to the texture, an array read by a number worked out here; on the
      // rare browser with WebGL 1 only, the front stays painted rather than the shader failing and the houses with it)
      vec2 kd = vec2(0.0);
#if __VERSION__ >= 300
      if (pic) kd = uKinds[int(kind)];
#endif
      if (pic && kd.y > 0.5) {
#if __VERSION__ >= 300
        // which of its kind's: a house's by its seed, a shop's by the shop (each as wide as the storey is high)
        float which = shopPic ? floor(fHash(vec2(floor(along / fl), sd)) * kd.y) : mod(sd, kd.y);
        int n = int(kd.x + min(which, kd.y - 1.0));
        vec4 lay = uLay[n];
        float bays = lay.x, floors = lay.y, bayW = lay.w > 0.0 ? lay.w : fl;
        // (it starts over the plinth; over a shop, at the first storey)
        float foot = shopPic || raised > 0.5 ? 0.0 : (shops ? fl : uFoot[n].x);
        vec2 t = vec2(along / (bays * bayW), (hy - foot) / (floors * fl));
        vec2 mm = vec2(1.0 - abs(mod(t.x, 2.0) - 1.0), fract(t.y));
        float inner = uSheetGrid.z - 2.0 * uSheetGrid.w;
        vec2 sheet = uSheetGrid.xy * uSheetGrid.z, org = vec2(mod(lay.z, uSheetGrid.x), uSheetGrid.y - 1.0 - floor(lay.z / uSheetGrid.x));
        // (the sheet's px under a pixel: by the wall's own slope, not the jump where the picture starts again. A wall seen
        // at a slant is read along its long side (the texture's anisotropy, 8), so what counts is its short side — and never
        // more than the cell's border, beyond which the front beside it would bleed in)
        vec2 perM = inner / vec2(bays * bayW, floors * fl);
        vec2 dx = slopeX * perM, dy = slopeY * perM;
        float la = length(dx), lb = length(dy), span = max(min(la, lb), max(la, lb) / 8.0), fit = min(1.0, uSheetGrid.w / max(span, 0.0001));
        vec3 px = textureGrad(uSheet, (org * uSheetGrid.z + uSheetGrid.w + mm * inner) / sheet, dx * fit / sheet, dy * fit / sheet).rgb;
        float away = smoothstep(${FRONT_FAR.toFixed(1)}, ${(FRONT_FAR * 2.5).toFixed(1)}, span);
        px = mix(px, uMean[n], away);
        // towards the house's own colour (as far as the picture's mean is from it), under the same weather as a painted wall
        vec3 own = clamp(diffuseColor.rgb / max(uMean[n], vec3(0.04)), 0.4, 2.2);
        vec3 front = px * mix(vec3(1.0), own, uFoot[n].y) * (wall / max(diffuseColor.rgb, vec3(0.02)));
        if (hy < foot && !shops) front = wall * (0.5 + 0.12 * fNoise(vec2(along * 2.3, hy * 5.0))); // (the plinth: dark stone)
        // the windows: the picture's box in each bay and storey; glass is what is dark in it (a curtain is not)
        vec2 wq = fract(vec2(mm.x * bays, mm.y * floors)), wid = floor(t * vec2(bays, floors));
        vec4 bx = uBox[n];
        float box = fBand(wq.x, bx.x, bx.y, 0.01) * fBand(wq.y, bx.z, bx.w, 0.01) * step(foot, hy);
        float lum = dot(px, vec3(0.3, 0.5, 0.2)), dark = 1.0 - smoothstep(0.02, 0.09, lum);
        fGlass = (tower ? 0.75 : box * dark * 0.8) * (1.0 - away);
        // light at night: one window in four, each its own warmth, the picture showing through; a shop is lit, as it is;
        // far off, the front's share of them
        float w1 = fHash(wid + vec2(sd * 7.31, sd * 1.97)), w2 = fHash(wid.yx + sd + 11.0);
        vec3 lamp2 = mix(vec3(1.0, 0.72, 0.42), mix(vec3(1.0, 0.92, 0.78), vec3(0.62, 0.78, 1.0), step(0.85, w2)), step(0.45, w2));
        float lit = box * step(tower ? 0.82 : 0.72, w1) * (0.4 + 0.6 * w2) * (0.45 + 0.9 * lum);
        fGlow = shopPic ? px * box * 1.2 * (1.0 - away) : mix(lamp2 * lit, vec3(1.0, 0.8, 0.55) * 0.06, max(away, far));
        diffuseColor.rgb = front;
#endif
      } else {
      // the window's box in its bay: half its width, its foot and its top over the storey's floor
      float xh = wHalf, ya = y0, yb = y1, sign = 0.0, door = 0.0;
      if (ground && shops) {
        // a shop: a pane almost a bay wide from the plinth up, its signboard over it
        float shop = floor(along / 6.2);
        xh = bay * 0.44; ya = 0.55; yb = 2.85;
        sign = fBand(fy, 3.0, 3.6, e) * step(0.25, fHash(vec2(shop, sd)));
        vec3 board = 0.25 + 0.6 * vec3(fHash(vec2(shop, sd + 1.0)), fHash(vec2(shop, sd + 2.0)), fHash(vec2(shop, sd + 3.0)));
        wall = mix(wall, board * board, sign * (1.0 - far));
        fGlow += board * sign * 0.5;
        h1 = 0.99; // (a shop is lit)
      } else if (ground && tower) { xh = 0.72; ya = 0.25; yb = min(fl, 4.4); }
      else if (ground && fHash(vec2(id.x, sd + 9.0)) > 0.82) { door = 1.0; xh = 0.6; ya = 0.02; yb = 2.4; } // (a door: one bay in six)
      float win = fBand(fx, -xh, xh, e) * fBand(fy, ya, yb, e);
      // the wall round the windows: seams of panels or a string course a storey, a sill and the stain under it
      if (tower) {
        float band = 1.0 - fBand(fy, y0, fl, e);
        wall = mix(wall, wall * 0.55, band * 0.6);
      } else {
        float seam = hb < 0.5 ? max(1.0 - smoothstep(0.0, 0.03 + e, abs(fy - 0.03)), (1.0 - smoothstep(0.0, 0.03 + e, abs(abs(fx) - bay * 0.5))) * 0.7) : 0.0;
        float course = hb >= 0.5 ? fBand(fy, 0.0, 0.16, e) : 0.0;
        wall *= 1.0 - 0.22 * seam * (1.0 - far);
        wall = mix(wall, wall * 1.14 + 0.02, course * (1.0 - far));
        float sill = fBand(fx, -xh - 0.08, xh + 0.08, e) * fBand(fy, ya - 0.1, ya, e) * (1.0 - door);
        float stain = fBand(fx, -xh, xh, e) * fBand(fy, ya - 0.9, ya - 0.1, e) * (0.5 + 0.5 * h2);
        wall = mix(wall, wall * 1.18 + 0.03, sill * (1.0 - far));
        wall *= 1.0 - 0.07 * stain * (1.0 - far);
      }
      // the window: a frame round it, a bar down its middle, the lintel's shadow on the top of the glass
      float fw = ground && shops ? 0.09 : 0.07;
      float frame = win * (1.0 - fBand(fx, -xh + fw, xh - fw, e) * fBand(fy, ya + fw, yb - fw, e));
      if (!tower) frame = max(frame, win * (1.0 - smoothstep(0.02, 0.03 + e, abs(fx))) * (ground && shops ? 0.0 : 1.0));
      if (tower) frame = win * (1.0 - smoothstep(0.03, 0.04 + e, bay * 0.5 - abs(fx)));
      vec3 frameCol = tower ? vec3(0.07, 0.08, 0.09) : mix(vec3(0.9, 0.9, 0.87), vec3(0.2, 0.17, 0.14), step(0.7, hb));
      if (ground && shops) frameCol = vec3(0.12, 0.12, 0.13);
      // the glass mirrors the sky where the eye's ray goes off it: pale at the horizon, deep overhead, dark towards the ground
      vec3 R = reflect(normalize(vWP - cameraPosition), N);
      vec3 sky = mix(uSky * 0.35, mix(uSky, uSky * vec3(0.45, 0.62, 0.95), smoothstep(0.05, 0.7, R.y)), smoothstep(-0.25, 0.05, R.y));
      float fres = 0.35 + 0.65 * pow(1.0 - abs(dot(normalize(cameraPosition - vWP), N)), 2.0);
      vec3 room = vec3(0.045, 0.05, 0.06) + 0.05 * h2;
      // (curtains: in a third of the windows, drawn down to a height of their own)
      float curtain = !tower && !ground ? step(0.66, h2) * step(ya + (yb - ya) * (0.35 + 0.5 * fHash(id + 5.0)), fy) : 0.0;
      room = mix(room, vec3(0.62, 0.58, 0.5) * (0.5 + 0.5 * h1), curtain * 0.8);
      vec3 glass = mix(room, sky, fres * (tower ? 0.85 : 0.6) * (1.0 - 0.9 * uNight));
      if (!tower) glass *= 1.0 - 0.45 * smoothstep(yb - 0.5, yb - 0.1, fy); // (the lintel's shadow)
      // (a door: wood, a pane in its upper half)
      vec3 leaf = mix(vec3(0.16, 0.1, 0.07), vec3(0.1, 0.16, 0.14), step(0.5, h2));
      if (door > 0.5) glass = mix(leaf, glass, fBand(fy, 1.3, 2.1, e) * fBand(abs(fx), 0.12, 0.42, e));
      vec3 front = mix(wall, mix(glass, frameCol, frame), win);
      // far off: the front's own average
      float cover = tower ? 0.7 : (2.0 * wHalf / bay) * ((y1 - y0) / fl); // (the share of the front that is glass)
      front = mix(front, mix(wall, mix(room, sky, 0.5 * (1.0 - 0.9 * uNight)), cover), far);
      diffuseColor.rgb = front;
      fGlass = win * (1.0 - frame) * (1.0 - far) * (1.0 - door);
      // light in the window at night: one in four, each its own warmth; the shops all
      float on = step(tower ? 0.82 : 0.72, h1);
      vec3 lamp = mix(vec3(1.0, 0.72, 0.42), mix(vec3(1.0, 0.92, 0.78), vec3(0.62, 0.78, 1.0), step(0.85, h2)), step(0.45, h2));
      fLit = win * (1.0 - frame) * on * (0.4 + 0.6 * h2) * mix(1.0, 0.55, curtain) * (1.0 - door);
      fGlow = fGlow * (1.0 - far) + lamp * mix(fLit, cover * 0.28 * (tower ? 0.6 : 1.0), far);
      }
    } else diffuseColor.rgb = wall;
  }
}`;

export function facadeMaterial() {
  loadFronts();
  const felt = flat('roof-felt'), tile = flat('roof-tiles');
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, facadeUniforms, { uFelt: felt.tex, uFeltOn: felt.on, uFeltM: felt.metres, uFeltMean: felt.mean,
      uTile: tile.tex, uTileOn: tile.on, uTileM: tile.metres, uTileMean: tile.mean });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aWin;\nvarying vec4 vWin;\nvarying vec3 vWP;\nvarying vec3 vWN;\nvarying vec3 vLP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWin = aWin;\nvLP = transformed;\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>' + FRAG_HEAD)
      .replace('#include <color_fragment>', '#include <color_fragment>' + FRAG_COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.1, fGlass);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += fGlow * uNight * 0.9;');
  };
  m.customProgramCacheKey = () => 'realfacade7';
  return m;
}
