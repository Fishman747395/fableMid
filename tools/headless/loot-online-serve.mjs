// The game's server for tools/headless/loot-online.mjs: serve.js as it is, but every kill leaves a card, a cube and a
// gold thing (luck made sure), and a wolf of one health stands by each player who comes in: a headless page, at a
// frame a second, could not fell enough of the room's own creatures to see a drop by luck.
//   PORT=8231 DATA=/tmp/loot-online-data node tools/headless/loot-online-serve.mjs
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Room } from '../../server/room.js';

const join = Room.prototype.join;
Room.prototype.join = function (...args) {
  const p = join.apply(this, args);
  if (!p) return p;
  const L = p.sim.loot, h = p.sim.hero, at = { x: h.x + 7 * Math.sin(h.yaw), z: h.z + 7 * Math.cos(h.yaw) };
  L.fate = L.deck = L.enchant.deck = () => 0;
  Object.assign(this.herd.add('wolf', at.x, at.z, { home: at, lv: 1 }), { hp: 1, featCd: 600 });
  return p;
};
const serve = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../serve.js');
process.argv[1] = serve; // (serve.js starts only as the program run)
await import(pathToFileURL(serve).href);
