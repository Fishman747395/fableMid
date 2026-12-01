// The numbers of the glens and the quiet nooks by the place the game begins in (shared/glens.js, shared/glen-kits.js;
// tools/worldgen/GLENS-TASK.md). A glen: a winding trough dug into the island's land down its own slope, a shallow
// stream on its bed, steep banks, the land's creatures in small groups every few steps of it: a run through it is a
// chain of short fights. A nook: a quiet corner off every way, one creature or a pair at most, or none.
// Units: metres, seconds, shares of 1, radians where said.

export const GLENS = {
  seed: 0x61e45, // their own stream of numbers (rng(the map's seed ^ this ^ a place's own number)): nothing else draws from it
  lands: ['hope', 'meadows', 'woods'], // the lands a glen or a nook may lie in (the dressed ones: config/kits.js KITS.lands)
  n: 4, // glens at most
  // Where a glen may lie. ring: m from the start's place [from, to]; step: m: the grid its head is looked for on;
  // apart: m between two glens' lines; road: its bed keeps this far from every carriageway, and one of its ends lies
  // no further from a road than `reach` (a trodden path leads from that end to the road); place, stop, villa, pack,
  // poi: m its line keeps from a place's lot's edge, a stop, a villa's middle, a generator's pack's home, a point of
  // the plan; coast: m from the sea; view: it lies this far outside the view from the start (in the view's own widths)
  ring: [420, 2500], step: 50, apart: 320, road: 55, reach: 330, place: 110, stop: 110, villa: 150, pack: 45, poi: 80, coast: 110, view: 0.35,
  // Its line: len: m [least, most] (it ends where the land along it lies lowest past the least); seg: m between two of its points; it goes down the land's slope (read `grade` m
  // about a point), keeping `keep` of the way it went, and winds by `wind` rad with a wave of `wave` m [least, most]
  len: [180, 330], seg: 6, grade: 30, keep: 0.55, wind: 0.62, wave: [70, 115],
  // Its trough. depth: m the bed lies under the land, over `head` m from its upper end and `mouth` m from its lower
  // one coming to nothing (she walks in at either end); most: m: a line whose bed would lie deeper anywhere is not
  // taken; fall: the land falls this much at least from end to end; rise: m a metre its bed may rise on its way down (over a
  // swell of the land: the eye does not see it); sill: m the bed may lie under the land at its
  // lower end (a pool: its banks there are a ramp of `out` m a metre; more: the trough would end in a pit); bed: m: half its bed's width [least, most], `pool` m more
  // round a group's place; bank: a stretch of `stretch` m of a bank is a rock wall (it rises `wall` m a metre: she
  // slides down it, SLOPE.walk) or a side she climbs (`easy`), a wall in `walls` of them; least: m: no bank is narrower
  depth: 6, head: 30, mouth: 36, most: 10.5, fall: 2.5, rise: 0.012, sill: 3.2, bed: [3.4, 4.6], pool: 2.4,
  bank: { stretch: 26, wall: 1.45, easy: 0.5, out: 0.36, walls: 0.62, least: 4 },
  // Its creatures (W.packs, layer 'glen'): a group every `every` m of the bed [least, most], the first `first` m from
  // an end; of the land's own kinds that stand anywhere, at the land's own level; `size` creatures [least, most], in
  // the `ends` share of the bed by each end `few` at most; back `respawn` s after the last fell, once nobody is
  // within `far` m; a creature lets go `leash` m from its place and notices from `aggro` m at most (the next group
  // does not wake), stands within `spread` m of its place and strolls `roam` m; hp, worth: its health and the
  // experience a kill gives, times these (quick kills; the place is no experience farm: tools/glen-bot.js)
  packs: { every: [20, 30], first: 26, size: [1, 3], ends: 0.3, few: 2, respawn: 60, far: 42, leash: 26, aggro: 11, spread: 2.6, roam: 3, hp: 1, worth: 0.7 },
  beside: [8, 9, 10, 11], // m to each side of a trough's line (past its bed and banks) where the land must not lie under its bed
  out: 24, // m: an older pack whose home lies in a glen's trough or on a nook is moved this far out of it
  names: ['Волчья лощина', 'Ручей Огоньков', 'Сырой лог', 'Каменный ручей', 'Ольховый ручей', 'Тёмная лощина'],
  word: 'Лощина', // what it is called on the map (M)
  // The stream (the page's alone: client/glens.js; the Sim's bed is dry): w: half its width, a share of half the bed's; lift: m over the bed
  stream: { w: 0.4, lift: 0.07 },
};

// The quiet nooks. ring: m from the start's place; road: m from every carriageway at least (off the beaten track);
// apart: m between two nooks; glen: m from a glen's line; the rest as the glens'. kinds, in the order they are
// looked for: want: what its ground is chosen by ('steep': the steepest, 'hollow': the lowest under the land `round`
// m about it, 'wood': in the forest, 'rise': the highest over the land about it, 'far': the furthest from everything);
// r: m: its round; pack: [a kind's place among its land's kinds, how many] (none: nobody); pond: m [its water's
// radius, its depth]; blind: a ravine's line, m long, a wall at its upper end.
export const NOOKS = {
  ring: [380, 2000], step: 60, road: 140, apart: 400, glen: 150, place: 150, stop: 170, villa: 190, pack: 85, poi: 120, coast: 150, view: 0.3, round: 90,
  kinds: [
    { kind: 'ravine', want: 'steep', r: 26, blind: [70, 95], pack: [2, 1], name: 'Глухой овраг' },
    { kind: 'pond', want: 'hollow', r: 24, pond: [9.5, 0.95], name: 'Тихая заводь' },
    { kind: 'shed', want: 'wood', r: 22, pack: [0, 2], name: 'Старая сторожка' },
    { kind: 'oak', want: 'rise', r: 22, name: 'Одинокий дуб' },
    { kind: 'spring', want: 'far', r: 18, pond: [3.6, 0.5], pack: [1, 1], name: 'Забытый родник' },
  ],
  slope: 0.14, // the steepest land a nook that is no ravine lies on (the generator's slope of its cell)
  ravine: { depth: 6, most: 11, mouth: 26, slope: [0.1, 0.45] }, // its trough: m deep, a line deeper anywhere is not taken, its lower end's ramp; the land's slope it is looked for on [least, most]
  packs: { respawn: 180, far: 60, leash: 30, aggro: 12, spread: 3, roam: 4 },
  word: 'Тихий уголок', // what it is called on the map (M)
};
