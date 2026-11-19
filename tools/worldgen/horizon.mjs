// The horizon as a place of the island sees it, drawn from the generator's heights alone: no page, no browser, a
// few seconds. For shaping the half-ring's mountains (config/worldgen.js MOUNTS) and the far haze: what stands
// against the sky from the zone, range behind range, and where МИД's spire stands among them. Look here first; the
// game's own picture is tools/headless/zone-shots.mjs (start-view, gates-view, crest), minutes a frame.
//   node tools/worldgen/horizon.mjs [folder] [seed]        (the folder: tools/headless/out/horizon; the seed: 1)
// Writes horizon-<view>.png for each of VIEWS and prints, for each, how high (degrees over the level) the land
// stands at each bearing of the frame and how far off that land is.
// The picture is a sketch of the game's, not the game's: the ground's colours are three (grass, rock, snow), the
// light is one sun; the haze is the island's own rule and numbers (client/island-haze.js HAZE) on the noon's sky.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import './../lib/three.js';
import { GEN, MID, PLACES, GROUND, RIM, polar } from '../../shared/config/worldgen.js';
import { ISLE } from '../../shared/config/island.js';
import { generate } from '../../shared/worldgen/index.js';
import { sample } from '../../shared/worldgen/grid.js';

const { HAZE } = await import('../../client/island-haze.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2), OUT = path.resolve(args.find(a => !/^\d+$/.test(a)) || path.join(ROOT, 'tools/headless/out/horizon'));
const SEED = Number(args.find(a => /^\d+$/.test(a)) || GEN.seeds[0]);
// The frame: the game's (960 x 540, the camera's 62 degrees: client/camera.js CAM.foot), her eye `eye` m over the ground.
const PIC = { w: 960, h: 540, fov: 62, eye: 4, far: 22000 };
// sky: at the horizon (the noon's fog: client/look.js) and overhead; sun: where the light comes from (noon: the
// south, high); the three grounds; under: m the land must stand over the sea to be rock, not grass
const LOOK = { fog: [0.66, 0.8, 0.94], zenith: [0.25, 0.47, 0.86], sun: [0.25, 0.8, 0.55], grass: [0.4, 0.6, 0.26], rock: [0.49, 0.47, 0.45], snow: [0.93, 0.95, 0.97], spire: [0.3, 0.27, 0.36], under: [120, 320] };
const place = key => PLACES.find(q => q.key === key).at;
// The views: from where (m), looking at where. `high`: from the highest ground within so many m of the place (she
// climbs a hill to look: a place of the plan lies in a hollow as often as not).
const VIEWS = [
  { name: 'start', from: place('hope'), to: MID },
  { name: 'gates', from: place('gates'), high: 500, to: MID },
  { name: 'ford', from: place('ford'), high: 500, to: MID },
  { name: 'port', from: place('port'), high: 500, to: MID },
  { name: 'crater', from: place('west'), to: polar(RIM.crest / 1000, 200) }, // (inside: the wall from the camp «Запад»)
];

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
function png(rgb, w, h) {
  const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 'ascii');
    data.copy(out, 8);
    let c = -1;
    for (let i = 4; i < 8 + data.length; i++) c = CRC[(c ^ out[i]) & 255] ^ (c >>> 8);
    out.writeUInt32BE((c ^ -1) >>> 0, 8 + data.length);
    return out;
  };
  const raw = Buffer.alloc((w * 3 + 1) * h), head = Buffer.alloc(13);
  for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

const W = generate(SEED), { g, h: H } = W;
const heightAt = (x, z) => sample(H, g.n, (x + g.half) / g.cell, (z + g.half) / g.cell);
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hazeBlue = LOOK.fog.map((v, k) => Math.min(1, v * HAZE.blue[k]));
/** A point's colour as the island's haze leaves it (client/island-haze.js): c its own, y m over the sea, d m off. */
function hazed(c, y, d) {
  const clear = Math.max(step(HAZE.low[0], HAZE.low[1], y), HAZE.under) * step(HAZE.from[0], HAZE.from[1], d);
  const thin = (1 - Math.exp(-d / HAZE.thin[0])) * HAZE.thin[1] * (1 - HAZE.high[2] * step(HAZE.high[0], HAZE.high[1], y));
  return mix(mix(c, LOOK.fog, step(300, 2500, d) * 0.92), mix(c, hazeBlue.map((v, k) => v * (HAZE.deep ? HAZE.deep[k] + (1 - HAZE.deep[k]) * step(HAZE.pale[0], HAZE.pale[1], d) : 1)), thin), clear);
}
// МИД's spire: its radius at a height (a share of its foot's: island-spire.js SPIRE's tiers, near enough)
const S = ISLE.spire, spireR = y => S.r * (y < 0.06 ? 1 : y < 0.765 ? 0.86 - 0.62 * ((y - 0.06) / 0.705) : y < 0.8 ? 0.4 : 0.33 * (1 - (y - 0.8) / 0.2) + 0.03);

fs.mkdirSync(OUT, { recursive: true });
for (const V of VIEWS) {
  let [ex, ez] = V.from;
  for (let dx = -(V.high || 0); dx <= (V.high || 0); dx += 40) for (let dz = -(V.high || 0); dz <= (V.high || 0); dz += 40) if (heightAt(V.from[0] + dx, V.from[1] + dz) > heightAt(ex, ez)) [ex, ez] = [V.from[0] + dx, V.from[1] + dz];
  const ey = heightAt(ex, ez) + PIC.eye, look = Math.atan2(V.to[0] - ex, V.to[1] - ez), f = PIC.h / 2 / Math.tan((PIC.fov * Math.PI) / 360);
  const rgb = new Uint8Array(PIC.w * PIC.h * 3), put = (x, y, c) => rgb.set([c[0] * 255, c[1] * 255, c[2] * 255].map(v => Math.max(0, Math.min(255, Math.round(v)))), (y * PIC.w + x) * 3);
  const spireFar = Math.hypot(S.x - ex, S.z - ez), spireAt = Math.atan2(S.x - ex, S.z - ez), foot = heightAt(S.x, S.z), line = [];
  for (let px = 0; px < PIC.w; px++) {
    const off = Math.atan((px + 0.5 - PIC.w / 2) / f), a = look - off, sx = Math.sin(a), sz = Math.cos(a), depth = Math.cos(off); // (the frame's x grows to her right: the yaw falls)
    let top = PIC.h, best = -1, bestFar = 0, done = false;
    const fill = (y, c) => { for (let k = Math.max(0, y); k < top; k++) put(px, k, c); top = Math.min(top, Math.max(0, y)); };
    for (let d = 30; d < PIC.far; d += Math.max(10, d * 0.004)) {
      // the spire, when the ray comes by it: its part over what hides it
      if (!done && d >= spireFar) {
        done = true;
        const aside = Math.abs(Math.sin(a - spireAt)) * spireFar;
        for (let y = S.top; y > foot; y -= 10) {
          if (spireR((y - foot) / (S.top - foot)) < aside) continue;
          fill(Math.round(PIC.h / 2 - (f * (y - ey)) / (spireFar * depth)), hazed(LOOK.spire, y, spireFar));
          break;
        }
      }
      const x = ex + sx * d, z = ez + sz * d;
      if (Math.abs(x) > g.half || Math.abs(z) > g.half) break;
      const y = heightAt(x, z), py = Math.round(PIC.h / 2 - (f * (y - ey)) / (d * depth));
      if (py >= top) continue;
      const e = 30, nx = heightAt(x - e, z) - heightAt(x + e, z), nz = heightAt(x, z - e) - heightAt(x, z + e), l = Math.hypot(nx, 2 * e, nz), slope = Math.hypot(nx, nz) / (2 * e);
      const light = 0.5 + 0.7 * Math.max(0, (nx * LOOK.sun[0] + 2 * e * LOOK.sun[1] + nz * LOOK.sun[2]) / l);
      const snowLine = GROUND.snow + 130 * Math.sin(x * 0.0031 + z * 0.0019) + 80 * Math.sin(-x * 0.0053 + z * 0.0041);
      let c = mix(LOOK.grass, LOOK.rock, Math.max(step(LOOK.under[0], LOOK.under[1], y), step(0.5, 0.9, slope)));
      c = mix(c, LOOK.snow, step(snowLine - 40, snowLine + 40, y) * (1 - step(1.6, 3, slope) * 0.75));
      if (y <= 0.2) c = [0.2, 0.42, 0.56];
      fill(py, hazed(c.map(v => v * light), y, d));
      const up = (Math.atan2(y - ey, d) * 180) / Math.PI;
      if (up > best) (best = up), (bestFar = d);
    }
    for (let k = 0; k < top; k++) put(px, k, mix(LOOK.fog, LOOK.zenith, Math.min(1, ((PIC.h / 2 - k) / (PIC.h / 2)) ** 0.8)));
    line.push([best, bestFar]);
  }
  fs.writeFileSync(path.join(OUT, `horizon-${V.name}.png`), png(rgb, PIC.w, PIC.h));
  const every = 60, rows = [];
  for (let px = every / 2; px < PIC.w; px += every) rows.push(`${line[px][0].toFixed(1)}°@${(line[px][1] / 1000).toFixed(0)}km`);
  console.log(`${V.name}: the spire ${(spireFar / 1000).toFixed(1)} km off, its top ${((Math.atan2(S.top - ey, spireFar) * 180) / Math.PI).toFixed(1)}° up\n   ${rows.join(' ')}`);
}
console.log('written to', OUT);
