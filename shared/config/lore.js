// Her journal's notes of the world (shared/journal.js opens them; their words are the page's: client/lore-words.js).
// Each note opens once, the first time one of its causes holds, and stays open (kept between visits: save.js `lore`).
// A cause is read from the Sim's state alone (no luck, no clock), so every game that plays the same keys opens the
// same notes at the same steps:
//   ['start']           as her tasks are given (the game has begun)
//   ['quest', i]        her main tasks (config/quests.js QUESTS) are done up to i: 1 — she has spoken with the elder
//   ['side', id]        this side task is handed in (config/quests.js SIDES)
//   ['place', key]      she stands within the place's lot (W.sites: its r, and `near` m more)
//   ['sees', kind]      a living creature of this kind is within `sight` m of her
//   ['lvl', n]          her level is n or more
//   ['car']             she sits in a car
//   ['card']            she holds a card of taming
//   ['pet']             she has a pet
export const NOTES = [
  { id: 'arrival', by: [['start']] },
  { id: 'hope', by: [['place', 'hope'], ['quest', 1]] },
  { id: 'elder', by: [['quest', 1]] },
  { id: 'cities', by: [['quest', 1]] },
  { id: 'mid', by: [['quest', 1]] },
  { id: 'bane', by: [['quest', 1]] },
  { id: 'heroes', by: [['quest', 1], ['lvl', 3]] },
  { id: 'wolves', by: [['sees', 'wolf'], ['quest', 1]] },
  { id: 'orcs', by: [['sees', 'orc'], ['quest', 2]] },
  { id: 'riders', by: [['place', 'gates'], ['lvl', 10]] },
  { id: 'cars', by: [['car']] },
  { id: 'cards', by: [['card'], ['lvl', 5]] },
  { id: 'pets', by: [['pet']] },
  { id: 'agents', by: [['lvl', 10], ['quest', 3]] },
  { id: 'fishers', by: [['place', 'fishers']] },
  { id: 'ford', by: [['place', 'ford']] },
];

// every: steps between two looks at the causes (a look is cheap, but no need for sixty a second); sight: m (a
// creature she sees); near: m past a place's lot that still counts as being there
export const LORE = { every: 30, sight: 45, near: 10 };
