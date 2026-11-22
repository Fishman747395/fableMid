// A creature's numbers: its kind's (SPECIES), or its sort's laid over them (SUBS). How it fights is asked here;
// what it is (card, taming, pet, bestiary) stays its kind's.
import { SPECIES, SUBS } from './config/bestiary.js';

/** @type {Map<string, import('./config/bestiary.js').Species>} */
const merged = new Map();

/** The numbers of a creature of `kind`, of the sort `sub` if it has one. */
export function beastOf(kind, sub) {
  if (!sub) return SPECIES[kind];
  const key = kind + '/' + sub;
  if (!merged.has(key)) {
    const S = SPECIES[kind], { mix: _where, hp, dmg, ...own } = SUBS[kind][sub]; // (where it stands is not how it fights)
    merged.set(key, { ...S, ...own, hp: S.hp * hp, dmg: S.dmg * dmg });
  }
  return /** @type {import('./config/bestiary.js').Species} */ (merged.get(key));
}

/** Every sort as 'kind/sub', in a fixed order (the wire sends a sort as its place here: protocol.js). */
export const SUB_KEYS = Object.entries(SUBS).flatMap(([kind, subs]) => Object.keys(subs).map(sub => kind + '/' + sub));

/**
 * The sort mixed into a pack of `kind` in `land` of `size` (SUBS mix): its last `n` are of it.
 * @returns {{sub: string, n: number} | null}
 */
export function mixOf(kind, land, size) {
  for (const [sub, U] of Object.entries(SUBS[kind] || {})) if (U.mix && U.mix.in === land && size >= U.mix.from) return { sub, n: U.mix.n };
  return null;
}
