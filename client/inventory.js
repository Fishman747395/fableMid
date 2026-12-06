// Her bag's window (I): three tabs. «Сумка»: what she wears (a cell a slot) and what she carries (DROPS.bag cells),
// each in its tier's colour; pointed at, a thing's card says what it gives and how it differs from what she wears in
// its slot, with its buttons (wear, take off, throw down; a double click wears or takes off; a thing of her bag is
// broken into cubes of its colour, «Разобрать», or locked against that, «Запереть»); under her bag, «разобрать всё
// ниже»: the colour she chooses (client/salvage-choice.js: the auto-battle breaks by it too) and its button. «Карты питомцев»: her
// cards as tiles (the kind, its tier's colour, how many, the chance of a try) and her pet. «Бестиарий»: of every kind
// of the tiers she sees, how many she has seen, felled and tamed (shared/book.js). «Кузница»: only by the smith of
// Hope (F at him opens it, shared/enchant.js atSmith): her things, her cubes of enchanting, and for the thing chosen
// its next level's chance, its cost and what it would give then (a thing enchanted shows «+N» in its cell).
// It decides nothing: what she asks of her bag goes into her next step's input (input.ask → shared/loot.js act).
// The mouse is the window's while it is open (client/input.js toggleBag); the game runs on under it.
// The window is written as HTML of the game's own words and numbers only (no player's text is ever put into it), and
// written again only when what it shows has changed.
import { LOOT, SPECIES, TIER, TIERS, DROPS, PET } from '../shared/config/bestiary.js';
import { itemName, itemGives } from '../shared/loot.js';
import { SLOT_NAMES, word, thingLines } from './thing-words.js';
import { cardTier } from '../shared/drops.js';
import { sees } from '../shared/progress.js';
import { tryOf } from '../shared/enchant.js';
import { isTouch } from './phone.js';
import { ENCHANT } from '../shared/config/enchant.js';
import { salvage, chooseSalvage } from './salvage-choice.js';

export const TABS = /** @type {const} */ (['bag', 'cards', 'book', 'forge']);
const TAB_NAMES = { bag: 'Сумка', cards: 'Карты питомцев', book: 'Бестиарий', forge: 'Кузница' };
const GLYPH = ['⚔', '⛑', '⛨', '≫', '◯', '✧'];
/** What a thing gives (shared/loot.js itemGives: the one rule of it). */
export const gives = itemGives;

/** @typedef {{at:'bag' | 'worn', i:number}} Ref  a cell of the window: of her bag, or of a slot she wears */
const refOf = s => {
  const [at, i] = String(s || '').split(':');
  return at === 'bag' || at === 'worn' ? { at, i: +i } : null;
};
const same = (a, b) => !!a && !!b && a.at === b.at && a.i === b.i;
/** The thing in a cell, or null. @param {import('../shared/sim.js').Sim} sim @param {Ref | null} r */
const thingAt = (sim, r) => (!r ? null : r.at === 'bag' ? sim.loot.bag[r.i] || null : sim.loot.worn[r.i] || null);

// a cell: a thing in its tier's colour, or an empty place (of a slot: the slot's sign and name)
function cell(it, ref, sel, slot = -1) {
  if (!it) return slot < 0 ? '<div class="cell empty"></div>' : `<div class="cell empty"><b>${GLYPH[slot]}</b>${SLOT_NAMES[slot]}</div>`;
  const c = LOOT.colors[it.tier];
  const en = (it.en ? `<i class="en">+${it.en}</i>` : '') + (it.lk ? '<i class="lk">🔒</i>' : '');
  return `<div class="cell${sel ? ' sel' : ''}" data-ref="${ref}" style="border-color:${c};background:${c}26">${en}<b style="color:${c}">${GLYPH[it.slot]}</b>ур. ${it.lv}</div>`;
}

/** The card of the thing in a cell: what it is, what it gives, how it differs from what she wears, its buttons. @param {import('../shared/sim.js').Sim} sim @param {Ref | null} r */
export function thingCard(sim, r) {
  const it = thingAt(sim, r);
  if (!it || !r) return isTouch() ? '<div>Нажми на вещь, чтобы увидеть её</div><div>На её карточке — надеть, снять, выбросить</div>' : '<div>Наведи на вещь, чтобы увидеть её</div><div>Двойной щелчок — надеть или снять</div><div>X — разобрать на кубы, L — запереть</div>'; // (a phone: no pointer to hover, no double click)
  const out = ['<div class="model"></div>', thingLines(it, sim.loot.worn[it.slot], r.at === 'worn')]; // (.model: where the thing's turning model is put, item-card.js)
  const n = ENCHANT.salvage[it.tier];
  out.push(r.at === 'bag' ? `<button data-do="wear">Надеть</button><button data-do="lock">${it.lk ? 'Отпереть' : 'Запереть'}</button><button class="away" data-do="salvage">Разобрать: +${n} ${cubesWord(n)}</button><button class="away" data-do="drop">Выбросить</button>` : '<button data-do="off">Снять</button><button class="away" data-do="dropWorn">Выбросить</button>');
  return out.join('');
}

const cubesWord = n => (n % 10 === 1 && n % 100 !== 11 ? 'куб' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'куба' : 'кубов');
const UNDER = { 2: 'зелёных', 3: 'синих', 4: 'красных', 5: 'золотых' }; // «ниже ...»: a tier 2..5

/** «Разобрать всё ниже»: the colours to choose from, the button (how many things of her bag it would break), the auto-battle's part. @param {import('../shared/sim.js').Sim} sim */
export function salvageRow(sim) {
  const n = sim.loot.bag.filter(it => it.tier < salvage.under && !it.lk).length;
  const pick = [2, 3, 4, 5].map(t => `<button data-under="${t}"${t === salvage.under ? ' class="on"' : ''} style="border-color:${LOOT.colors[t]}">${UNDER[t]}</button>`).join('');
  return `<div class="salv"><h4>РАЗОБРАТЬ ВСЁ НИЖЕ</h4>${pick}<button class="go${n ? '' : ' off'}" data-do="salvageUnder"${n ? '' : ' disabled'}>Разобрать: ${n}</button><div class="note">Вещь становится кубами заточки своего цвета. Надетое и запертое 🔒 не разбирается.</div><div class="note">Автобой разбирает сам: <button data-auto="1">${salvage.auto ? 'да' : 'нет'}</button></div></div>`;
}

/** The bag's tab: what she wears, what she carries, and the card of the thing pointed at (or chosen). @param {import('../shared/sim.js').Sim} sim @param {Ref | null} shown @param {Ref | null} sel */
export function bagPage(sim, shown, sel) {
  const L = sim.loot, worn = L.worn.map((it, i) => cell(it, `worn:${i}`, same(sel, { at: 'worn', i }), i)).join('');
  const bag = Array.from({ length: DROPS.bag }, (_, i) => cell(L.bag[i], `bag:${i}`, same(sel, { at: 'bag', i }))).join('');
  return `<div><h4>НАДЕТО</h4><div class="grid worn">${worn}</div></div><div><h4>СУМКА ${L.bag.length} / ${DROPS.bag}</h4><div class="grid cells">${bag}</div>${salvageRow(sim)}</div><div class="card">${thingCard(sim, shown)}</div>`;
}

/** Her cubes of enchanting, by colour. @param {import('../shared/sim.js').Sim} sim */
const cubesLine = sim => sim.loot.enchant.cubes.map((n, i) => `<span class="cube" style="color:${LOOT.colors[i + 1]}">■ ${n}</span>`).join('');

/** The smith's card of the thing chosen: its next level's chance and cost, what it gives now and would then. @param {import('../shared/sim.js').Sim} sim @param {Ref | null} r */
export function forgeCard(sim, r) {
  const it = thingAt(sim, r);
  const rule = `<div class="note">Неудача: кубы сгорают, вещь остаётся с прежней заточкой и не ломается</div>`;
  if (!it || !r) return `<div>Выбери вещь, надетую или из сумки</div><div>Нужны кубы заточки её цвета: они выпадают из монстров</div>${rule}`;
  const out = [`<div class="name" style="color:${LOOT.colors[it.tier]}">${itemName(it)}</div>`, `<div>${SLOT_NAMES[it.slot]} · ${LOOT.tiers[it.tier]}, ур. ${it.lv}</div>`];
  const next = tryOf(it);
  if (!next) return out.concat('<h4>ЗАТОЧКА НА ПРЕДЕЛЕ</h4>').join('');
  const has = sim.loot.enchant.cubes[it.tier - 1], now = gives(it), then = gives(it, next.to);
  out.push(`<h4>+${it.en || 0} → +${next.to}</h4>`, `<div>Шанс: <b>${Math.round(next.chance * 100)}%</b></div>`);
  out.push(`<div class="${has >= next.cost ? '' : 'down'}">Кубов нужно: ${next.cost} (есть ${has})</div>`);
  for (const k in then) out.push(`<div class="up">${word(k, now[k])} → ${word(k, then[k])}</div>`);
  out.push(rule, has >= next.cost ? '<button data-do="enchant">Заточить</button>' : '<button class="off" disabled>Мало кубов</button>');
  return out.join('');
}

/** The smith's tab: her things (worn, in her bag), her cubes, the card of the thing chosen. @param {import('../shared/sim.js').Sim} sim @param {Ref | null} shown @param {Ref | null} sel */
export function forgePage(sim, shown, sel) {
  const L = sim.loot, worn = L.worn.map((it, i) => cell(it, `worn:${i}`, same(sel, { at: 'worn', i }), i)).join('');
  const bag = Array.from({ length: DROPS.bag }, (_, i) => cell(L.bag[i], `bag:${i}`, same(sel, { at: 'bag', i }))).join('');
  const smith = '<h4>КУЗНИЦА: ЗАТОЧКА ДО +10</h4><div class="cubes">' + cubesLine(sim) + '</div>';
  return `<div><h4>НАДЕТО</h4><div class="grid worn">${worn}</div></div><div>${smith}<div class="grid cells">${bag}</div></div><div class="card">${forgeCard(sim, sel || shown)}</div>`;
}

/** The cards' tab: a tile for each kind she holds cards of (the rarest first), and her pet. @param {import('../shared/sim.js').Sim} sim @param {string[]} petLines */
export function cardsPage(sim, petLines) {
  const L = sim.loot, kinds = Object.keys(L.cards).sort((a, b) => TIER[SPECIES[b].tier].lv - TIER[SPECIES[a].tier].lv || SPECIES[a].name.localeCompare(SPECIES[b].name));
  const tiles = kinds.map(k => {
    const c = LOOT.colors[cardTier(k)];
    return `<div class="tile" style="border-color:${c}"><b style="color:${c}">${SPECIES[k].name} [${SPECIES[k].tier}]</b><em>×${L.cards[k]}</em><div>шанс ${Math.round(sim.pet.chance(k) * 100)}%</div></div>`;
  });
  const how = `<h4>КАРТЫ ПРИРУЧЕНИЯ: ${kinds.length} из ${Object.keys(SPECIES).length} видов</h4><div>T у монстра этого вида: ${PET.tame.cast} с стоя, потом убей его. Одна карта — одна попытка</div>`;
  return `<div style="flex:1">${how}<div class="tiles" style="margin-top:8px">${tiles.join('') || '<div>Карт пока нет: они выпадают из монстров, подбери их, пройдя по ним</div>'}</div></div><div class="pet">${petLines.join('\n')}</div>`;
}

/** The bestiary's tab: every kind of the tiers she sees, the weakest first; a kind she has not met is «???». @param {import('../shared/sim.js').Sim} sim */
export function bookPage(sim) {
  const B = sim.book.kinds, kinds = Object.keys(SPECIES).filter(k => sees(sim, SPECIES[k].tier)).sort((a, b) => TIERS.indexOf(SPECIES[a].tier) - TIERS.indexOf(SPECIES[b].tier) || SPECIES[a].name.localeCompare(SPECIES[b].name));
  const met = kinds.filter(k => B[k]).length;
  const rows = kinds.map(k => {
    const [seen, fell, tamed] = B[k] || [0, 0, 0], c = LOOT.colors[cardTier(k)];
    return B[k] ? `<tr><td style="color:${c}">${SPECIES[k].name}</td><td>${SPECIES[k].tier}</td><td class="n">${seen}</td><td class="n">${fell}</td><td class="n">${tamed}</td></tr>` : `<tr class="unknown"><td>???</td><td>${SPECIES[k].tier}</td><td class="n">0</td><td class="n">0</td><td class="n">0</td></tr>`;
  });
  return `<div style="flex:1"><h4>ВСТРЕЧЕНО ВИДОВ: ${met} из ${kinds.length}</h4><table><tr><th>Вид</th><th>Ранг</th><th>Видено</th><th>Убито</th><th>Приручено</th></tr>${rows.join('')}</table></div>`;
}

export class Inventory {
  /**
   * @param {HTMLElement} el  the window (index.html #inv)
   * @param {import('./input.js').Input} input  what she asks goes into her next step (input.ask)
   * @param {import('./hud.js').Hud} hud  her pet's lines
   */
  constructor(el, input, hud) {
    this.el = el;
    this.input = input;
    this.hud = hud;
    /** @type {typeof TABS[number]} */
    this.tab = 'bag';
    /** @type {Ref | null} */
    this.hover = null; // the cell pointed at
    /** @type {Ref | null} */
    this.sel = null; // the cell chosen (its card stays while the mouse is elsewhere)
    this.html = ''; // what the window shows now
    this.key = '';
    this.sim = null;
    this.seen = -1; // the last of the Sim's events looked at (F at the smith opens his tab)
    el.addEventListener('mouseover', e => (this.hover = refOf(/** @type {HTMLElement} */ (e.target).closest?.('[data-ref]')?.dataset.ref)));
    el.addEventListener('mouseleave', () => (this.hover = null));
    el.addEventListener('click', e => {
      const t = /** @type {HTMLElement} */ (e.target), tab = t.closest?.('[data-tab]'), cellEl = t.closest?.('[data-ref]'), btn = t.closest?.('[data-do]');
      const under = t.closest?.('[data-under]'), auto = t.closest?.('[data-auto]');
      if (under) return void chooseSalvage({ under: +(/** @type {HTMLElement} */ (under).dataset.under || 0) || salvage.under });
      if (auto) return void chooseSalvage({ auto: !salvage.auto });
      if (tab) this.show(/** @type {any} */ (tab.dataset.tab));
      else if (btn) this.ask(/** @type {any} */ (btn.dataset.do));
      else if (cellEl) this.sel = refOf(cellEl.dataset.ref);
    });
    // (X on the thing pointed at or chosen breaks it into cubes, L locks it or frees it: the bag's tab only)
    if (typeof addEventListener === 'function') addEventListener('keydown', e => !el.hidden && this.tab === 'bag' && !e.repeat && (e.code === 'KeyX' ? this.ask('salvage') : e.code === 'KeyL' && this.ask('lock')));
    el.addEventListener('dblclick', e => {
      const r = refOf(/** @type {HTMLElement} */ (e.target).closest?.('[data-ref]')?.dataset.ref);
      if (r) (this.sel = r), this.ask(r.at === 'bag' ? 'wear' : 'off');
    });
  }

  /** The thing whose card the window shows now (its turning model: item-card.js), or null. @param {import('../shared/sim.js').Sim} sim */
  thing(sim) {
    if (this.el.hidden || (this.tab !== 'bag' && this.tab !== 'forge')) return null;
    return thingAt(sim, this.tab === 'forge' ? this.sel || this.hover : this.hover || this.sel);
  }

  /** A tab is shown. @param {typeof TABS[number]} tab */
  show(tab) {
    if (TABS.includes(tab)) (this.tab = tab), (this.hover = this.sel = null);
  }

  /** What she asks of the chosen thing (or the one pointed at) goes into her next step. @param {'wear' | 'off' | 'drop' | 'dropWorn' | 'enchant' | 'salvage' | 'salvageUnder' | 'lock'} what */
  ask(what) {
    const r = this.sel || this.hover;
    if (what === 'salvageUnder') return void (this.input.ask = { do: what, i: salvage.under }); // (all of her bag under the colour chosen)
    if (what === 'lock') return void (r && r.at === 'bag' && (this.input.ask = { do: what, i: r.i })); // (the thing stays chosen)
    if (what === 'enchant') return void (r && (this.input.ask = { do: r.at === 'bag' ? 'enchant' : 'enchantWorn', i: r.i })); // (the thing stays chosen: try again)
    if (!r || (r.at === 'bag') !== (what === 'wear' || what === 'drop' || what === 'salvage')) return;
    this.input.ask = { do: what, i: r.i };
    this.sel = this.hover = null;
  }

  /** @param {import('../shared/sim.js').Sim} sim @param {boolean} open */
  update(sim, open) {
    // (F at the smith with nothing of a task to say: his tab opens; walked away from him, it is gone)
    const fresh = this.seen >= 0; // (the events before the window's first look are not news)
    for (const e of sim.events) {
      if (e.n <= this.seen) continue;
      if (fresh && (e.kind === 'sideChat' || e.kind === 'sideWait') && String(e.by).startsWith('smith') && sim.loot.enchant.atSmith()) {
        if (!this.input.bag) this.input.toggleBag();
        open = this.input.bag;
        if (this.tab !== 'forge') this.show('forge');
      }
      this.seen = e.n;
    }
    if (this.seen < 0) this.seen = 0;
    const smith = sim.loot.enchant.atSmith();
    if (this.tab === 'forge' && !smith) this.show('bag');
    this.el.hidden = !open;
    if (!open) return void ((this.key = ''), (this.hover = this.sel = null));
    if (!thingAt(sim, this.sel)) this.sel = null;
    const L = sim.loot, p = sim.pet.it;
    const key = JSON.stringify([this.tab, smith, this.hover, this.sel, this.tab === 'bag' ? [L.worn, L.bag, salvage.under, salvage.auto] : this.tab === 'forge' ? [L.worn, L.bag, L.enchant.cubes] : this.tab === 'cards' ? [L.cards, p && [p.kind, p.lvl], L.bonus.tame] : [sim.book.kinds, sim.hero.lvl]]);
    if (key === this.key) return;
    this.key = key;
    const tabs = TABS.filter(t => t !== 'forge' || smith).map(t => `<button data-tab="${t}"${t === this.tab ? ' class="on"' : ''}>${TAB_NAMES[t]}</button>`).join('') + (isTouch() ? '<i>✕ — закрыть</i>' : '<i>I или Esc — закрыть</i>'); // (a phone: client/touch.js)
    const page = this.tab === 'bag' ? bagPage(sim, this.hover || this.sel, this.sel) : this.tab === 'forge' ? forgePage(sim, this.hover, this.sel) : this.tab === 'cards' ? cardsPage(sim, this.hud.petLines(sim)) : bookPage(sim);
    this.html = `<div class="tabs">${tabs}</div><div class="page">${page}</div>`;
    this.el.innerHTML = this.html;
  }
}
