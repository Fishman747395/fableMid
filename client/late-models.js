// The models that come after the game has begun: her detailed one, the other classes', the people's.
//
// The game begins with one hero model: the low-poly one of the class she is (views.js loadModels). The rest are 10 MB
// she does not need in order to play: her detailed model (it takes the low-poly one's place in the frame it has
// come), the other classes' models (the cards of the start screen, the would-be heroes of Hope, the givers of side
// tasks wear them, and the other players online) and the people's own (the elder). They are asked for here, as
// details (stream-loader.js: fetched after what the game waits for, read after its first frame), and each is handed
// to the views that wear it when it has come. A model whose shader is not one built at the start (another class's
// paint: the assassin's is see-through) has it built beside the frames before any view wears it (stream-loader.js
// built): none is built in the frame that first draws it.
import { HERO_MODELS, climbsBy } from './views.js';
import { HERO_FINE } from './hero-looks.js';
import { loadModel } from './hero-model.js';
import { dressFigure } from './paint.js';
import { PRIO, stream } from './stream-loader.js';

/** The models that came with the game, by their files (the people who wear one of them stand from the first frame: npc-view.js). @param {Record<string, any>} hero  a class → its glTF */
export const filesOf = hero => Object.fromEntries(Object.keys(hero).map(cls => [HERO_MODELS[cls], hero[cls]]));

/**
 * Asks for every model the game began without, and hands each to its views as it comes.
 * @param {{models:{hero:Record<string, any>, fine:Record<string, any>}, heroView:import('./views.js').HeroView, npcs:import('./npc-view.js').NpcViews,
 *   hopeVillage:import('./hope-village.js').HopeVillage, bladeFx:import('./blade-fx.js').BladeFx, net:import('./online.js').Online | null,
 *   cityLife?:import('./city-life-view.js').CityLifeView, W?:any}} on  what wears them (cityLife: a real city's people and trams, on a map W with one)
 * @param {string} cls  the class she is: its detailed model is the first of the details
 */
export function lateModels({ models, heroView, npcs, hopeVillage, bladeFx, net, cityLife, W }, cls) {
  const lost = file => e => console.warn('a model did not load:', file, e && e.message);
  // a real city's people and trams: only on a map that has one (the island's page asks for nothing of them)
  if (cityLife)
    for (const [file, dress] of cityLife.wanted(W)) loadModel(file, PRIO.land).then(g => (dressFigure([g]), stream.built([g.scene]).then(() => dress(g)))).catch(lost(file));
  // the detailed models: hers first
  for (const c of Object.keys(HERO_FINE).sort((a, b) => Number(b === cls) - Number(a === cls)))
    loadModel(HERO_FINE[c], c === cls ? PRIO.hers : PRIO.land).then(g => {
      if (!g.scene || !g.animations.some(clip => clip.name === 'idle')) return; // (no model of hers: the low-poly one stays)
      dressFigure([g]); // (the painted look's rim, as on every figure: before it is first drawn)
      models.fine[c] = g;
      return heroView.add(c, g, true).then(() => net && net.model(c, g, true));
    }).catch(lost(HERO_FINE[c]));
  // the other classes' models and the people's, each file once
  const worn = new Map(); // a file → the people who wear it and wait for it
  for (const [key, file] of npcs.waiting()) (worn.get(file) || worn.set(file, []).get(file)).push(key);
  // (a file may be the model of two classes: Лерони wears the blade's)
  const classesOf = file => Object.keys(HERO_MODELS).filter(c => HERO_MODELS[c] === file);
  for (const file of new Set([...Object.values(HERO_MODELS), ...worn.keys()])) {
    const all = classesOf(file), cs = all.filter(c => !models.hero[c]);
    if (all.length && !cs.length) continue; // (it came with the game)
    loadModel(file, PRIO.land).then(g => {
      dressFigure([g]);
      // (her view first: it makes the model see-through if its class may be, and has its shader built)
      return (cs.length ? Promise.all(cs.map(c => heroView.add(c, g))) : stream.built([g.scene])).then(() => {
        // (the people's copies before her view moves the model itself)
        for (const key of worn.get(file) || []) npcs.dress(key, g);
        for (const c of cs) {
          models.hero[c] = g;
          hopeVillage.add(c, g);
          if (c === 'blade') bladeFx.haunt(heroView.rigs.blade);
          if (net) net.model(c, g, false);
        }
      });
    }).catch(lost(file));
  }
  // parkour's picture (code she begins without): her poses in a move, and the obstacle course's boxes on a map that
  // has one, in the scene once their shader is built
  import('./hero-climb.js').then(m => climbsBy(m.HeroClimb)).catch(lost('hero-climb.js'));
  // the daily boss's stone and arenas (a map that has them), in the scene once their shader is built
  if (W && W.dailyStone)
    import('./daily-arena-view.js').then(m => {
      const meshes = m.dailyMeshes(W);
      return stream.built(meshes).then(() => meshes.forEach(o => heroView.scene.add(o)));
    }).catch(lost('daily-arena-view.js'));
  // the towns' waystones (a map that has places: shared/waystones.js), in the scene once their shader is built
  if (W && W.sites && W.sites.length)
    import('./way-stones.js').then(m => {
      const meshes = m.stoneMeshes(W);
      return stream.built(meshes).then(() => meshes.forEach(o => heroView.scene.add(o)));
    }).catch(lost('way-stones.js'));
  // the town's grey boxes (a map that has a town: shared/town.js), in the scene once their shader is built
  if (W && W.town)
    import('./town-view.js').then(m => {
      const meshes = m.townMeshes(W);
      return stream.built(meshes).then(() => meshes.forEach(o => heroView.scene.add(o)));
    }).catch(lost('town-view.js'));
  // the abandoned town (shared/atown.js)
  if (W && W.atown)
    stream.hold(import('./atown-view.js').then(m => m.atownView(W)).then(meshes => stream.built(meshes).then(() => meshes.forEach(o => heroView.scene.add(o))))).catch(lost('atown-view.js'));
  if (W && W.course)
    import('./course-view.js').then(m => {
      const mesh = m.courseMesh(W);
      return stream.built([mesh]).then(() => heroView.scene.add(mesh));
    }).catch(lost('course-view.js'));
}
