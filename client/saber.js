// The colour of Лерони's blade of light: the player's choice on her card (class-pick.js), green unless she chose
// another. It is a thing of the picture only (the Sim knows nothing of it), kept in this browser. Online the others
// see her blade green for now: her colour is not on the wire (shared/protocol.js).
const KEY = 'gtamidfable.saber';

/** The colours there are: a key → its name on the card and its light. The first is the one she has unless she chose. */
export const SABERS = {
  green: { name: 'Зелёный', color: 0x5dff7a },
  blue: { name: 'Синий', color: 0x4fa8ff },
  purple: { name: 'Фиолетовый', color: 0xb873ff },
  yellow: { name: 'Жёлтый', color: 0xffdf4a },
  orange: { name: 'Оранжевый', color: 0xff9a3c },
  white: { name: 'Белый', color: 0xeef4ff },
};
const FIRST = 'green';

let now = FIRST;
try {
  const kept = localStorage.getItem(KEY);
  if (kept && Object.hasOwn(SABERS, kept)) now = kept; // (anything else kept there is not a colour of hers: green)
} catch {
  // (no storage in this browser: green, not kept)
}

/** The key of her blade's colour now. */
export const saberNow = () => now;
/** Its light. @returns {number} */
export const saberColor = () => SABERS[now].color;

/** She chose a colour: it is hers from now, kept in this browser. Not a colour of hers: nothing changes. */
export function setSaber(key) {
  if (!Object.hasOwn(SABERS, key)) return;
  now = key;
  try {
    localStorage.setItem(KEY, key);
  } catch {
    // (no storage: hers until the page is closed)
  }
}
