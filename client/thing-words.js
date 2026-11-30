// A thing's card in words: its name in its rarity's colour, what it gives, and how it differs from what she wears in
// its slot, each number green or red. The bag's window (inventory.js) and the card by a thing on the ground
// (item-card.js) show the same lines. What a thing gives and which of two is the better is shared/loot.js's rule
// (itemGives, itemDiff): nothing of it is decided here.
import { LOOT, AFFIX } from '../shared/config/bestiary.js';
import { ENCHANT } from '../shared/config/enchant.js';
import { itemName, itemGives, itemDiff } from '../shared/loot.js';

export const SLOT_NAMES = ['Оружие', 'Шлем', 'Доспех', 'Сапоги', 'Кольцо', 'Амулет']; // (config/bestiary.js SLOTS, in their order)
/** A thing against what she wears, in a word (shared/loot.js itemDiff `better`). */
export const VERDICT = { up: '▲ Лучше надетого', down: '▼ Хуже надетого' };
const num = v => String(+Math.abs(v).toFixed(2)), sg = v => (v < 0 ? '−' : '+') + num(v);
// what a thing gives, a key of loot.js Bonus and its value, in words (signed: a difference reads the same)
const WORD = { dmg: v => `${sg(v)} урон`, hp: v => `${sg(v)} здоровье`, armor: v => `${sg(v)}% брони`, speed: v => `${sg(v)}% скорость`, crit: v => `${sg(v)}% крит`, regen: v => `${sg(v)} здоровья/с` };
/** A number a thing gives (or a difference of two things), in words. @param {string} k @param {number} v */
export const word = (k, v) => (WORD[k] ? WORD[k](v) : `${sg(v * 100)}% ${AFFIX[k].what}`);

/**
 * The lines of a thing's card, as HTML of the game's own words and numbers only.
 * @param {import('../shared/loot.js').Item} it @param {import('../shared/loot.js').Item | null} was  what she wears in its slot
 * @param {boolean} [worn]  it is the very thing she wears
 */
export function thingLines(it, was, worn = false) {
  const out = [`<div class="name" style="color:${LOOT.colors[it.tier]}">${itemName(it)}</div>`, `<div>${SLOT_NAMES[it.slot]} · ${LOOT.tiers[it.tier]}, ур. ${it.lv}</div>`];
  const mine = itemGives(it);
  for (const k in mine) out.push(`<div>${word(k, mine[k])}</div>`);
  if (it.en) out.push(`<div class="up">Заточка +${it.en}: всё на ${Math.round(ENCHANT.add[it.en] * 100)}% сильнее</div>`);
  if (worn) out.push('<h4>НАДЕТО</h4>');
  else if (!was) out.push('<h4>В ЭТОМ СЛОТЕ НИЧЕГО НЕ НАДЕТО</h4>');
  else {
    const { rows, better } = itemDiff(it, was);
    out.push(`<h4>ПРОТИВ НАДЕТОГО: ${itemName(was)}</h4>`);
    if (better) out.push(`<div class="${better > 0 ? 'up' : 'down'}"><b>${better > 0 ? VERDICT.up : VERDICT.down}</b></div>`);
    out.push(...(rows.length ? rows.map(([k, d]) => `<div class="${d > 0 ? 'up' : 'down'}">${word(k, d)}</div>`) : ['<div>Ничем не отличается</div>']));
  }
  return out.join('');
}
