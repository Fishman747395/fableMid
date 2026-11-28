import { buildIsland } from './shared/island.js';
const W = buildIsland(), C = W.course, S = W.begin;
console.log(C.x - S.x, C.z - S.z, C.y, 'ground corners', [[0, 0], [C.len, 0], [0, C.wide], [C.len, C.wide]].map(([a, b]) => (C.y - W.groundAt(C.x + a, C.z + b)).toFixed(2)).join(' '));
