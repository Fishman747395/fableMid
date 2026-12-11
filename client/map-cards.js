// What the map of the world (M, client/world-map.js) tells of the mark under the cursor, in a small card: a pack —
// what its home is (the kit laid there: shared/island-kits.js), its creatures, their level, how many are alive now;
// a place — its name, what it is, who is there and whether her task leads there; a dungeon's door, a landmark — its
// name. And the places the map marks besides the Sim's own marks: the places, the doors, the landmarks; and the card
// and the legend as they are drawn on the map's canvas. Like the rest of the page it decides nothing: it reads the
// world and the Sim. Its words are the page's (Russian; their English: client/i18n-fable.js).
import { SPECIES } from '../shared/config/bestiary.js';
import { beastOf } from '../shared/subs.js';
import { NPCS } from '../shared/config/quests.js';
import { TEXT as TASKS } from './quest-view.js';
import { PEOPLE as NAMES, SIDE_TEXT } from './side-words.js';
import { STOP } from '../shared/config/stops.js';
import { VILLAS } from '../shared/config/villa.js';
import { GLENS, NOOKS } from '../shared/config/glens.js';
import { FACES, QUEST_KINDS } from '../shared/config/settlements.js';
import { isTouch } from './phone.js';

// a pack's home by the kit laid at it (shared/island-kit-plans.js AT_PACK); a pack with none is «a pack»
export const CAMPS = { 'orc-camp': 'Лагерь орков', 'wolf-den': 'Волчье логово', ruin: 'Руины', 'wisp-stones': 'Камни огоньков', wreck: 'Обломки корабля' };
const PACK = 'Стая';
// what a place is, by its kind (the island's: config/worldgen.js PLACES; the old map's: a city, a village)
const PLACE = { start: 'Город', hub: 'Портовый город', town: 'Город', village: 'Деревня', camp: 'Лагерь защитников', city: 'Город' };
// the landmarks: the kits laid at the plan's points, by their kind (shared/island-kit-plans.js AT_POI)
export const LANDMARKS = { windmill: 'Мельница', watch: 'Сторожевая башня', henge: 'Каменный круг', hermit: 'Хижина отшельника', ghost: 'Заброшенный хутор', farm: 'Ферма', race: 'Старт гонки' };
// the people of the places (config/quests.js NPCS), by their key (client/side-words.js)
const PEOPLE = NAMES;

/**
 * Her side tasks on the map (shared/side-quests.js), read from the Sim: the people with a task for her («!») or one
 * to take back («?»), and where each of her side tasks leads her now. @param {import('../shared/sim.js').Sim} sim
 * @returns {{k:'giver'|'side', x:number, z:number, key?:string, sign?:string, id?:string}[]}
 */
export function sideMarks(sim) {
  const S = sim.quests && sim.quests.side, out = [];
  if (!S || !S.open()) return out;
  for (const key in NPCS) {
    const sign = S.mark(key), n = sign && sim.quests.who(key); // (a walking townsman where he is now: hope-folk.js)
    if (n) out.push({ k: 'giver', x: n.x, z: n.z, key, sign });
  }
  for (const t of S.targets()) out.push({ k: 'side', x: t.x, z: t.z, id: t.id });
  return out;
}

/** Where a pack's home is, as a key (a pack of the Sim is a copy of the world's: the same x, z). */
export const homeKey = (x, z) => `${x},${z}`;

/** The kits laid at the packs' homes: their kind by the home's key (none on a map with no kits). @returns {Map<string, string>} */
export function campsOf(W) {
  const out = new Map();
  if (!W.kits || !W.packs) return out;
  for (const s of W.kits.sets) {
    const i = typeof s.at === 'string' && s.at.startsWith('pack') ? Number(s.at.slice(4)) : -1;
    if (W.packs[i] && CAMPS[s.kind]) out.set(homeKey(W.packs[i].x, W.packs[i].z), s.kind);
  }
  return out;
}

/**
 * The places the map marks besides the Sim's marks, once: the places (the island's, the old map's villages and
 * cities), the dungeons' doors and the portals that stand in the world (not those inside a dungeon), the landmarks.
 * @returns {{k:'site'|'door'|'mark', x:number, z:number, name:string, kind:string, big?:boolean, key?:string, sub?:string, closed?:boolean}[]}
 */
export function placesOf(W) {
  const out = [], E = W.edge, inside = p => Math.abs(p.x) <= E && Math.abs(p.z) <= E;
  for (const s of W.sites || []) out.push({ k: 'site', x: s.x, z: s.z, name: s.name, kind: s.kind, key: s.key, big: s.kind === 'start' || s.kind === 'hub' });
  for (const c of W.cities || []) out.push({ k: 'site', x: c.x, z: c.z, name: c.name, kind: 'city', big: true });
  for (const c of W.villages || []) out.push({ k: 'site', x: c.x, z: c.z, name: c.name, kind: 'village' });
  for (const p of W.portals || []) if (!p.inner && p.name && inside(p)) out.push({ k: 'door', x: p.x, z: p.z, name: p.name, kind: p.dun ? 'dungeon' : 'portal', sub: p.sub || '', closed: !!p.closed });
  for (const s of (W.kits && W.kits.sets) || []) if (LANDMARKS[s.kind] && typeof s.at === 'string' && s.at.startsWith('poi')) out.push({ k: 'mark', x: s.x, z: s.z, name: LANDMARKS[s.kind], kind: s.kind });
  // the zone's quest places and the village the orcs hold (shared/settle-places.js): their names, what they are
  for (const q of W.questPlaces || []) out.push({ k: 'mark', x: q.x, z: q.z, name: q.name, kind: q.kind, sub: (QUEST_KINDS[q.kind] || {}).word });
  // the first zone's stops at their lanes' ends (shared/island-stops.js)
  for (const s of W.stops || []) out.push({ k: 'mark', x: s.x, z: s.z, name: s.name, kind: s.kind, sub: STOP.words[s.kind] });
  // the villas the creatures hold (shared/villas.js): what it is, the level of its crowd
  for (const v of W.villas || []) out.push({ k: 'mark', x: v.x, z: v.z, name: v.name, kind: 'villa', sub: `${VILLAS.word} · ур. ${v.lv}` });
  // the glens and the quiet nooks by the start (shared/glens.js): what each is, a glen's creatures' levels
  for (const g of W.glens || []) out.push({ k: 'mark', x: g.x, z: g.z, name: g.name, kind: 'glen', sub: `${GLENS.word} · ур. ${g.lv[0] === g.lv[1] ? g.lv[0] : `${g.lv[0]}–${g.lv[1]}`}` });
  for (const q of W.nooks || []) out.push({ k: 'mark', x: q.x, z: q.z, name: q.name, kind: 'nook', sub: NOOKS.word });
  return out;
}

/** A pack's mark's title: its home's name. @param {Map<string, string>} camps */
export const campName = (camps, m) => CAMPS[camps.get(homeKey(m.x, m.z))] || PACK;

/**
 * The card of a mark: its title and its lines; null: a mark that has no card.
 * @param m  a mark of the map (world-map.js marksOf, or one of placesOf) @param {import('../shared/sim.js').Sim} sim
 * @param {Map<string, string>} camps  campsOf(W) @returns {{title:string, lines:string[], color?:string}|null}
 */
export function cardOf(m, sim, camps) {
  const task = sim.quests && sim.quests.now, title = task && TASKS[task.id] ? TASKS[task.id].title : '', said = title ? `Задание: ${title}` : '';
  if (m.k === 'pack') {
    const S = SPECIES[m.kind] && beastOf(m.kind, m.sub), lines = [S ? (m.lv ? `${S.name} · ур. ${m.lv}` : S.name) : '', `ранг ${m.tier}`];
    if (m.alive !== undefined) lines.push(`живых: ${m.alive} из ${m.size}`); // (online the packs are the room's: how many are alive, her game does not know)
    if (said && task.kill && task.kill.includes(m.kind)) lines.push(said);
    return { title: campName(camps, m), lines: lines.filter(Boolean) };
  }
  if (m.k === 'site') {
    const lines = [PLACE[m.kind] || (FACES[m.kind] && FACES[m.kind].word) || PLACE.village, 'Безопасное место'];
    for (const key in NPCS) if (NPCS[key].at === m.key && PEOPLE[key]) lines.push(PEOPLE[key]);
    if (said && task.go && task.go === m.key) lines.push(said);
    return { title: m.name, lines };
  }
  if (m.k === 'door') return { title: m.name, lines: [m.kind === 'dungeon' ? 'Подземелье' : 'Портал', m.closed ? 'Путь пока закрыт' : m.sub].filter(Boolean) };
  if (m.k === 'mark') return { title: m.name, lines: [m.sub || 'Достопримечательность'] };
  if (m.k === 'quest') return { title: 'Цель задания', lines: title ? [title] : [] };
  if (m.k === 'giver') {
    const S = sim.quests.side, back = S.ready(m.key).map(t => SIDE_TEXT[t.id] && SIDE_TEXT[t.id].title).filter(Boolean);
    return { title: PEOPLE[m.key] || '', lines: m.sign === '?' ? ['Сдать задание:', ...back] : ['Есть задание для тебя'] };
  }
  if (m.k === 'side') return { title: 'Цель задания', lines: SIDE_TEXT[m.id] ? [SIDE_TEXT[m.id].title] : [] };
  if (m.k === 'car') return { title: 'Твоя машина', lines: [] };
  if (m.k === 'pet' && sim.pet.it) return { title: 'Питомец', lines: [`${beastOf(sim.pet.it.kind, sim.pet.it.sub).name} · ур. ${sim.pet.it.lvl}`] };
  if (m.k === 'boss' && sim.raid.on) return { title: 'Вторжение', lines: [`${SPECIES[sim.raid.on.boss.kind].name} · ранг ${sim.raid.on.boss.tier}`] };
  if (m.k === 'mob') return { title: 'Вторжение', lines: [] };
  if (m.k === 'field') return { title: m.name, lines: [m.sup ? 'Супербосс острова' : 'Полевой босс', `ур. ${m.lv} · ранг ${m.tier}`] };
  if (m.k === 'cop') return { title: 'Полиция', lines: [] };
  return null;
}

// ---------- the card and the legend on the map's canvas (with the map's numbers it is given: client/world-map.js MAP)

const SCALES = [50, 100, 200, 500, 1000, 2000, 5000]; // m the scale's bar may stand for
// what the keys do, and what the marks are
const KEYS = isTouch() ? ['Тащи карту пальцем', 'Два пальца — масштаб', '✕ — закрыть карту'] : ['ЛКМ — тащить карту', 'Колёсико, + и − — масштаб', 'Пробел, средняя кнопка — к себе', 'M — закрыть карту']; // (a phone: client/touch.js)
const LEGEND = [['her', 'Ты'], ['car', 'Твоя машина'], ['quest', 'Цель задания'], ['giver', 'Даёт задание (!), ждёт тебя (?)'], ['site', 'Город, деревня'], ['door', 'Подземелье, портал'], ['mark', 'Достопримечательность'], ['camp', 'Лагерь монстров'], ['raid', 'Вторжение'], ['field', 'Полевой босс'], ['pet', 'Питомец']];
const box = (g, x, y, w, h, r) => (g.beginPath(), g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h));

/**
 * The card of the mark under the cursor: a ring round the mark (`ring` px), the card beside the cursor, turned inward
 * at the screen's edges; its title in `color` (a pack's: its tier's) or white.
 * @param g  the map's 2D context @param v  its view (world-map.js toScreen) @param m  the mark @param {{title:string, lines:string[]}} c  its card
 * @param {{x:number, y:number}|null} mouse @param {number} ring @param {string} color
 */
export function paintCard(g, v, m, c, mouse, ring, color) {
  const sx = v.w / 2 + (m.x - v.cx) * v.s, sy = v.h / 2 + (m.z - v.cz) * v.s;
  g.beginPath();
  g.arc(sx, sy, ring, 0, Math.PI * 2);
  g.lineWidth = 2;
  g.strokeStyle = '#fff';
  g.stroke();
  const T = 15, L = 13, pad = 10;
  g.font = `700 ${T}px system-ui, sans-serif`;
  let wide = g.measureText(c.title).width;
  g.font = `500 ${L}px system-ui, sans-serif`;
  for (const l of c.lines) wide = Math.max(wide, g.measureText(l).width);
  const bw = wide + 2 * pad, bh = pad * 2 + T + c.lines.length * (L + 5);
  const mx = mouse ? mouse.x : sx, my = mouse ? mouse.y : sy;
  const x = mx + 18 + bw > v.w ? mx - 18 - bw : mx + 18, y = Math.min(v.h - bh - 8, Math.max(8, my + 14));
  box(g, x, y, bw, bh, 8);
  g.fillStyle = '#0b1622ee';
  g.fill();
  g.lineWidth = 1.5;
  g.strokeStyle = color || '#ffffff55';
  g.stroke();
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.font = `700 ${T}px system-ui, sans-serif`;
  g.fillStyle = color || '#fff';
  g.fillText(c.title, x + pad, y + pad);
  g.font = `500 ${L}px system-ui, sans-serif`;
  g.fillStyle = '#d8dde6';
  c.lines.forEach((l, i) => g.fillText(l, x + pad, y + pad + T + 5 + i * (L + 5)));
}

/**
 * The legend in the lower left corner: the scale's bar, what the marks are, the packs' colours by the tiers she
 * sees, the keys. @param g @param v  the map's view @param {string[]} tiers @param M  the map's numbers (MAP)
 * @param {(tier:string) => string} tierColor
 */
export function paintLegend(g, v, tiers, M, tierColor) {
  const L = 13, row = 19, pad = 12, col = 164, bw = 2 * pad + col + 180, r = M.mark * 0.8;
  const bh = pad * 2 + 22 + Math.ceil(LEGEND.length / 2) * row + row + KEYS.length * 17 + 4, x = 14, y = v.h - bh - 14;
  box(g, x, y, bw, bh, 10);
  g.fillStyle = '#0b1622dd';
  g.fill();
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.font = `600 ${L}px system-ui, sans-serif`;
  // the scale's bar
  const m = SCALES.find(d => d * v.s >= 70) || SCALES[SCALES.length - 1], len = m * v.s;
  let cy = y + pad + 8;
  g.strokeStyle = g.fillStyle = '#fff';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x + pad, cy - 5);
  g.lineTo(x + pad, cy + 2);
  g.lineTo(x + pad + len, cy + 2);
  g.lineTo(x + pad + len, cy - 5);
  g.stroke();
  g.fillText(m >= 1000 ? `${m / 1000} км` : `${m} м`, x + pad + len + 8, cy);
  cy += 22;
  // the marks, in two columns
  const fills = { her: M.her, car: M.car, quest: M.quest, giver: M.quest, site: M.site, door: M.door, mark: M.landmark, camp: tierColor(tiers[tiers.length - 1] || 'D'), raid: M.raid, field: M.field[0], pet: M.pet };
  LEGEND.forEach(([k, text], i) => {
    const lx = x + pad + (i % 2) * col, ly = cy + Math.floor(i / 2) * row, ix = lx + 7;
    g.beginPath();
    if (k === 'her') (g.moveTo(ix, ly - 7), g.lineTo(ix + 6, ly + 6), g.lineTo(ix, ly + 3), g.lineTo(ix - 6, ly + 6), g.closePath());
    else if (k === 'camp') box(g, ix - 5, ly - 5, 10, 10, 3);
    else if (k === 'mark') (g.moveTo(ix, ly - 6), g.lineTo(ix + 6, ly), g.lineTo(ix, ly + 6), g.lineTo(ix - 6, ly), g.closePath());
    else g.arc(ix, ly, r, 0, Math.PI * 2);
    g.fillStyle = fills[k];
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = '#000';
    g.stroke();
    g.fillStyle = '#e8ecf2';
    g.fillText(text, lx + 18, ly);
  });
  cy += Math.ceil(LEGEND.length / 2) * row;
  // the packs by their tier's colour
  g.fillStyle = '#e8ecf2';
  g.fillText('Стаи по рангу:', x + pad, cy);
  let tx = x + pad + g.measureText('Стаи по рангу:').width + 10;
  for (const t of tiers) {
    g.beginPath();
    g.arc(tx + 5, cy, r, 0, Math.PI * 2);
    g.fillStyle = tierColor(t);
    g.fill();
    g.strokeStyle = '#000';
    g.stroke();
    g.fillStyle = '#e8ecf2';
    g.fillText(t, tx + 13, cy);
    tx += 30;
  }
  cy += row;
  g.font = '500 12px system-ui, sans-serif';
  g.fillStyle = '#aab4c3';
  KEYS.forEach((k, i) => g.fillText(k, x + pad, cy + i * 17));
}
