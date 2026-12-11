// The field bosses in words (shared/field-bosses.js): each one's title by its land, its name as the screen says it
// (the news of one: hud.js SAY), and what the map marks. Read from the Sim's state: nothing here decides.
// English: client/i18n-fable.js.
import { beastOf } from '../shared/subs.js';
import { sees } from '../shared/progress.js';

/** A boss's title, by its key (its land's; 'super': the island's super boss). */
export const FIELD_TITLE = {
  hope: 'Вожак берега', meadows: 'Вожак лугов', desert: 'Вожак песков', woods: 'Вожак чащи', tundra: 'Вожак тундры',
  ice: 'Вожак льдов', swamps: 'Вожак топей', crags: 'Вожак утёсов', heart: 'Вожак кратера', super: 'Гроза острова',
};

/** A boss's name: «Вожак лугов: Волк». @param {{land:string, sup:boolean}} b @param {string} kind @param {string} [sub] */
export const fieldName = (b, kind, sub) => `${FIELD_TITLE[b.sup ? 'super' : b.land]}: ${beastOf(kind, sub || undefined).name}`;

/** The name of a creature that is a field boss, or ''. @param {import('../shared/sim.js').Sim} sim @param {{field?:number, kind:string, sub?:string}} m */
export function fieldNameOf(sim, m) {
  const b = m.field && sim.bosses ? sim.bosses.of(/** @type {any} */ (m)) : null;
  return b ? fieldName(b, m.kind, m.sub) : '';
}

/**
 * The bosses the map marks: those that walk now and are there for her (a tier her level has not opened is not).
 * @param {import('../shared/sim.js').Sim} sim
 * @returns {{k:'field', x:number, z:number, sup:boolean, name:string, tier:string, lv:number}[]}
 */
export function fieldMarks(sim) {
  const out = [];
  for (const b of (sim.bosses && sim.bosses.list) || []) if (b.m && !b.m.dead && sees(sim, b.tier)) out.push({ k: /** @type {const} */ ('field'), x: b.m.x, z: b.m.z, sup: b.sup, name: fieldName(b, b.kind, b.sub), tier: b.tier, lv: b.lv });
  return out;
}
