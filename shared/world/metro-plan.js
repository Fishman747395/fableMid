// Part of the world builder (shared/world.js): the plan of Mid-City (the metropolis) round its old middle.
// Each step reads what the steps before it made from the context C and adds what the steps after it need.
import { METRO } from '../config.js';
import { midCityPlan, planGrid } from '../metro.js';
import { hyp } from './util.js';

// ================= the metropolis: Mid-City grows round its old 6×6 middle on the same grid (shared/metro.js) =================
export function metroPlan(C) {
  const { CELL, N, ROAD, W, addFeat, seed } = C;
  const MP = midCityPlan(seed, METRO);
  const coreCell = (i, j) => i >= -N / 2 && i < N / 2 && j >= -N / 2 && j < N / 2;
  const MG = planGrid({
    id: 'city', name: 'Мид-Сити', ox: 0, oz: 0, C: CELL, ROAD, y: 0, cells: MP.cells, seed: seed * 911 + 5, core: coreCell, district: MP.district, top: 235, dtR: 460,
    specials: METRO.specials, curbCars: 0.04, mallName: 'ТЦ «МИД-ГАЛЕРЕЯ»',
  });
  W.metro = MG;
  W.metro.edge = MP.edge;
  W.inCity = (x, z, pad = 0) => (pad > 80 ? hyp(x, z) < MP.edge(Math.atan2(z, x)) + 60 + pad : MG.inside(x, z, pad));
  {
    let r = 0;
    for (const c of MG.cells.values()) r = Math.max(r, Math.abs(c.cx) + CELL / 2, Math.abs(c.cz) + CELL / 2);
    W.cityR = r + ROAD / 2; // the square round the whole city (its shape is rounder: W.inCity)
  }
  // the city is flat at height 0: everywhere on its cells and streets, the hills come back over 170 m past its edge
  const metroDist = (x, z) => Math.max(0, hyp(x, z) - MP.edge(Math.atan2(z, x)) - 85);
  addFeat({ kind: 'flat', dist: metroDist, x: 0, z: 0, r: 0, b: 170, h: 0, rad: W.cityR * 1.45 + 260, clearFn: (x, z) => MG.inside(x, z, 6) });
  // the cities: Mid-City first; the new ones join it (the outer part below)
  W.cities = [{ id: 'city', name: 'Мид-Сити', x: 0, z: 0, hx: W.cityR - ROAD / 2, hz: W.cityR - ROAD / 2, Rx: W.cityR, Rz: W.cityR, y: 0, nx: MG.i1 - MG.i0 + 1, nz: MG.j1 - MG.j0 + 1, style: 'mid', inside: (x, z, m = 0) => W.inCity(x, z, m) }];
  Object.assign(C, { MG });
}
