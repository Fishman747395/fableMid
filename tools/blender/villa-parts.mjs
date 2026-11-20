// The villa's layout and its parts as JSON, for tools/blender/villa.py (which draws the model from them):
//   node tools/blender/villa-parts.mjs
import { VILLA } from '../../shared/config/villa.js';
import { partsOf } from '../../shared/villa-parts.js';
console.log(JSON.stringify({ villa: VILLA, parts: partsOf() }));
