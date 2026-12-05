// Росток from above as numbers, for a picture of its plan (noob-plan.py draws it): the land, the ring road, the
// lessons' places in their order and the metres between them.
//   node tools/headless/noob-plan.mjs [the game's folder] > plan.json     (a folder: another build's, to compare)
//   python3 tools/headless/noob-plan.py plan.json plan.png
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const ROOT = path.resolve(process.argv[2] || '.'), from = f => import(pathToFileURL(path.join(ROOT, f)).href);
const { buildNoob } = await from('shared/noob-island.js'), { NOOB } = await from('shared/config/noob.js');
const W = buildNoob(), T = W.noob, STEP = 8, half = NOOB.edge - 180, n = Math.round((2 * half) / STEP);
const land = [];
for (let iz = 0; iz < n; iz++) {
  let row = '';
  for (let ix = 0; ix < n; ix++) {
    const x = -half + ix * STEP, z = -half + iz * STEP, g = W.groundAt(x, z);
    row += g <= W.sea ? '0' : g < 1.2 ? '1' : g > 16 ? '3' : '2'; // sea, beach, land, the hill
  }
  land.push(row);
}
const P = T.places, at = p => [Math.round(p.x), Math.round(p.z)];
// the way of the lessons: on foot from place to place, the car's lesson along the ring
const stops = [['лагерь', W.start], ['площадка', P.yard], ['луг', P.meadow], ['сундук', T.chest], ['поляна', P.glade], ['орки', P.den], ['босс', P.boss], ['причал', T.pier.mid]];
console.log(JSON.stringify({ half, step: STEP, land, stops: stops.map(([name, p]) => ({ name, at: at(p) })), gate: at(P.gate), garage: at(P.garage), kind: NOOB.packs.meadow.kind }));
