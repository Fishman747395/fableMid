// A creature's numbers: its kind's (SPECIES), or its sort's laid over them (SUBS), or its form's (config/forms.js: the
// kind small, grown or huge, a sort 'f1', 'f2', 'f3'). How it fights is asked here; what it is (card, taming, pet,
// bestiary) stays its kind's.
import { SPECIES, SUBS } from './config/bestiary.js';
import { FORMS, WILD } from './config/forms.js';

/** @type {Map<string, import('./config/bestiary.js').Species>} */
const merged = new Map();
const FORM = /^f([123])$/;

/** Is a creature's sort a form of its kind ('f1', 'f2', 'f3'), not a sort with a look and numbers of its own (SUBS)? */
export const isForm = sub => !!sub && FORM.test(sub);

/** The form a kind's own numbers are: 1 small, 2 grown, 3 huge (where its native tier stands among its forms'). @returns {1|2|3} */
export const nativeForm = kind => /** @type {1|2|3} */ (FORMS.tiers[SPECIES[kind].tier].indexOf(SPECIES[kind].tier) + 1);

/** The sort a form of a kind goes by ('f1', 'f2', 'f3'); none: its native form, the kind as it is. @param {string} kind @param {number} form */
export const formSub = (kind, form) => (form === nativeForm(kind) ? undefined : 'f' + form);

/**
 * The form of a creature of `kind` and the sort `sub`, 1..3: a form's own; a sort's by its tier among its kind's
 * forms' (the ice wolf, of tier B, is a wolf grown); else the kind's native one. @returns {1|2|3}
 */
export function formOf(kind, sub) {
  const f = sub && FORM.exec(sub), U = sub && !f && SUBS[kind] ? SUBS[kind][sub] : null;
  if (f) return /** @type {1|2|3} */ (+f[1]);
  const at = U && U.tier ? FORMS.tiers[SPECIES[kind].tier].indexOf(U.tier) : -1;
  return at < 0 ? nativeForm(kind) : /** @type {1|2|3} */ (at + 1);
}

/** A pet's form by its level (FORMS.pet.at): 1–49 small, 50–99 grown, 100 huge. @returns {1|2|3} */
export const formAt = lvl => /** @type {1|2|3} */ (FORMS.pet.at.filter(from => (lvl || 1) >= from).length || 1);

/** A form's size, × its kind's own (the native form's: 1). @param {string} kind @param {number} form */
export const formSize = (kind, form) => FORMS.size[form - 1] / FORMS.size[nativeForm(kind) - 1];

/** What a form of a kind is called: the kind's name in its native form, «Малый джинн», «Огромный скелет» in another. */
export function formName(kind, form) {
  const native = nativeForm(kind), name = SPECIES[kind].name;
  if (form === native) return name;
  const word = FORMS.names[form === 1 ? 'small' : form === 3 ? 'huge' : native === 1 ? 'big' : 'young'][FORMS.she.includes(kind) ? 1 : 0];
  return word + ' ' + name[0].toLowerCase() + name.slice(1);
}

/**
 * A form's health and blow (FORMS.power): its tier's middle, times the square root of how its kind stands in its own
 * native tier. (Math.sqrt is the same number on every machine; the health is whole, the blow to a tenth.)
 * @param {string} kind @param {number} form @returns {{hp: number, dmg: number}}
 */
export function formPower(kind, form) {
  const S = SPECIES[kind], T = FORMS.power[FORMS.tiers[S.tier][form - 1]], N = FORMS.power[S.tier];
  return { hp: Math.round(T.hp * Math.sqrt(S.hp / N.hp)), dmg: Math.round(T.dps * Math.sqrt(S.dmg / S.bat / N.dps) * S.bat * 10) / 10 };
}

// a form's numbers: its kind's, but its tier, its health and its blow (the band's: formPower) and its size
function formed(kind, form) {
  const S = SPECIES[kind];
  return { ...S, name: formName(kind, form), tier: FORMS.tiers[S.tier][form - 1], ...formPower(kind, form), size: formSize(kind, form) };
}

/**
 * The numbers of a creature of `kind`, of the sort or the form `sub` if it has one. A form's h, r, range and float
 * are its kind's own: its `size` × them is what the creature is made with (monsters.js make: its `k`).
 */
export function beastOf(kind, sub) {
  if (!sub) return SPECIES[kind];
  const key = kind + '/' + sub;
  if (!merged.has(key)) {
    const f = FORM.exec(sub);
    if (f) merged.set(key, formed(kind, +f[1]));
    else {
      const S = SPECIES[kind], { mix: _where, hp, dmg, ...own } = SUBS[kind][sub]; // (where it stands is not how it fights)
      merged.set(key, { ...S, ...own, hp: S.hp * hp, dmg: S.dmg * dmg });
    }
  }
  return /** @type {import('./config/bestiary.js').Species} */ (merged.get(key));
}

/**
 * Every sort and every form that is not its kind's native one as 'kind/sub', in a fixed order: the sorts, then the
 * forms kind by kind (the wire sends a creature's as its place here: protocol.js).
 */
export const SUB_KEYS = [
  ...Object.entries(SUBS).flatMap(([kind, subs]) => Object.keys(subs).map(sub => kind + '/' + sub)),
  ...Object.keys(SPECIES).flatMap(kind => [1, 2, 3].filter(f => f !== nativeForm(kind)).map(f => kind + '/f' + f)),
];

/**
 * The sort mixed into a pack of `kind` in `land` of `size` (SUBS mix): its last `n` are of it.
 * @returns {{sub: string, n: number} | null}
 */
export function mixOf(kind, land, size) {
  for (const [sub, U] of Object.entries(SUBS[kind] || {})) if (U.mix && U.mix.in === land && size >= U.mix.from) return { sub, n: U.mix.n };
  return null;
}

/**
 * The kind of a new pack in a land, by one number of luck: the share FORMS.share of a land's packs are its guests
 * (WILD: another land's kinds in the form of this land's band), the rest its own kinds; a land with no guests has
 * only its own, by the same number as ever.
 * @param {{key: string}} L  the land (config/worldgen.js LANDS)
 * @param {any[][]} own  its own kinds that may stand at the place: [kind, where, sort]
 * @param {number} pick  0..1
 * @returns {[string, string | undefined, string | undefined]}  [kind, where, sort or form]
 */
export function kindFor(L, own, pick) {
  const guests = WILD[L.key], share = FORMS.share;
  if (!guests) return /** @type {any} */ (own[Math.floor(pick * own.length)]);
  if (pick >= share) return /** @type {any} */ (own[Math.floor(((pick - share) / (1 - share)) * own.length)]);
  const [kind, form] = guests[Math.floor((pick / share) * guests.length)];
  return [kind, undefined, formSub(kind, form)];
}
