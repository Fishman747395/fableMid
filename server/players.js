// The players' progress online, kept on the server's disk: her level, her experience and where she is in her tasks
// (shared/quests.js), her side tasks (shared/side-quests.js), her way chosen at the change of class (shared/spec.js) and
// what she wears (shared/loot.js: the things a kill or a chest gave her are hers on the server, not only in a browser)
// and carries, her cards, her cubes of enchanting, her drops' luck (`pity`) and the bestiary (the words `bag`, `cards`,
// `cubes`, `pity`, `book`: what a kill leaves her online is kept as the browser keeps it alone, shared/save.js)
// and her daily boss's record (shared/daily.js: the day she last tried, her points), the place of the island she was by and the towns she has found (shared/waystones.js: keys of places, never her x and z), one small JSON file a player in a data folder (DATA in the service's environment; on the
// developer's computer `data/` of the game's folder, which git never takes). The deploy never writes or removes that
// folder (deploy/deploy.ps1, deploy/setup.sh: tools/deploy-test.js checks it): it is the players' own.
// Who a player is: the wallet she signed in with (dev-gate.js), or else her browser's own random key. The file's name
// is a hash of that, so the folder holds no wallet's address and no key a stranger could play with.
// A file is written whole to a new name and then put in the old one's place (a rename is all or nothing): the server
// stopped mid-write leaves the last good record. A record whose level cannot be read is put aside, not written over.
// A word added later is read by the rule of a record kept before it (her task: by her level, quests.js firstQuest),
// and a word of it that is not what the server could have written is read so too: her level is never lost for it.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { readProgress } from '../shared/progress.js';
import { readQuest, firstQuest } from '../shared/quests.js';
import { readSide, noSide } from '../shared/side-quests.js';
import { readSpec } from '../shared/spec.js';
import { readWorn, readBag, readCards, readBook, copyItem } from '../shared/save.js';
import { readCubes } from '../shared/enchant.js';
import { readDaily } from '../shared/daily.js';
import { readPlace, readFound } from '../shared/waystones.js';

/** A player's record: her level, her experience, her task, her side tasks, her way, what she wears. @typedef {{lvl:number, xp:number, quest:{i:number, got:number}, side:{on:[string, number][], done:string[]}, spec?:string, worn?:(import('../shared/loot.js').Item | null)[], bag?:import('../shared/loot.js').Item[], cards?:Record<string, number>, cubes?:number[], pity?:number, book?:Record<string, [number, number, number]>, daily?:import('../shared/daily.js').Daily, at?:string, found?:string[]}} Kept */

const KEY = /^[A-Za-z0-9_-]{20,64}$/; // what a browser's own key looks like (client/dev.js playerKey); anything else is no key

/**
 * Whose record a player's is: by her wallet if she signed in with one, else by her browser's key. Null: neither (she
 * plays, and nothing of hers is kept). @param {{wallet?:string | null, key?:unknown}} who @returns {string | null}
 */
export function recordOf(who) {
  const id = who.wallet ? 'w:' + who.wallet : typeof who.key === 'string' && KEY.test(who.key) ? 'k:' + who.key : null;
  return id && crypto.createHash('sha256').update(id, 'utf8').digest('hex');
}

export class Players {
  /** @param {string} dir  the folder the records are kept in (made if it is not there) */
  constructor(dir) {
    this.dir = dir;
    fs.mkdirSync(dir, { recursive: true });
    this.failed = false; // (a write that failed is told once, not every few seconds)
  }

  file(id) {
    return path.join(this.dir, id + '.json');
  }

  /**
   * When her record was last written (ms), or null: she has none. The record is not opened (server/stats.js asks it,
   * to tell a new player from one who came back on another day). @param {string} id @returns {number | null}
   */
  when(id) {
    try {
      return fs.statSync(this.file(id)).mtimeMs;
    } catch {
      return null;
    }
  }

  /** Her record as kept, or null (a new player, or a record that could not be read: put aside). @param {string} id @returns {Kept | null} */
  read(id) {
    let text;
    try {
      text = fs.readFileSync(this.file(id), 'utf8');
    } catch {
      return null;
    }
    let rec = null;
    try {
      const o = JSON.parse(text), level = readProgress(o);
      const spec = readSpec(o.spec); // (her way: a record without one, or a word that is none, has chosen none)
      const worn = o.worn === undefined ? null : readWorn(o.worn); // (a record without it wears nothing; one of it that is not a thing the game made is read so too, and told)
      if (o.worn !== undefined && !worn) console.error('A player\'s things could not be read: she comes in with none.');
      // (what she carries, her cards, her cubes, the bestiary: a record without a word of them has none of it; a word
      // that is not what the game could have written is read so too, and told: her level is never lost for it)
      const word = (k, read) => {
        if (o[k] === undefined) return null;
        const got = read(o[k]);
        if (!got) console.error(`A player's ${k} could not be read: she comes in with none.`);
        return got;
      };
      const bag = word('bag', readBag), cards = word('cards', readCards), cubes = word('cubes', readCubes), book = word('book', readBook);
      const pity = typeof o.pity === 'number' && o.pity >= 0 && o.pity <= 1 ? o.pity : 0;
      const at = readPlace(o.at), found = readFound(o.found); // (the place of the island she was by, the towns she has found: a record without them, or with a word of them spoiled, begins where the game begins, with none found)
      const daily = readDaily(o.daily); // (a record without it has tried none; one of it spoiled is read so too: her day is not taken from her for it)
      if (level) rec = { ...level, quest: readQuest(o.quest) || firstQuest(level.lvl, level.xp), side: readSide(o.side) || noSide(), ...(spec && { spec }), ...(worn && { worn }), ...(bag && { bag }), ...(cards && { cards }), ...(cubes && { cubes }), ...(pity && { pity }), ...(book && { book }), ...(daily && daily.day >= 0 && { daily }), ...(at && { at }), ...(found && found.length && { found }) };
    } catch {}
    if (!rec) {
      try {
        fs.renameSync(this.file(id), this.file(id) + '.bad-' + Date.now());
      } catch {}
      console.error('A player\'s record could not be read and was put aside.');
    }
    return rec;
  }

  /**
   * Her record written (with no task given: none is written, and it is read by her level, as an older record's).
   * What she wears is written only when she wears something (with nothing on: no word, as an older record); so are
   * what she carries, her cards, her cubes, her drops' luck and the bestiary; her daily boss's record only once she
   * has tried one; the place she was by and the towns she has found only when there are any.
   * @param {string} id @param {{lvl:number, xp:number, quest?:Kept['quest'], side?:Kept['side'], spec?:string, worn?:Kept['worn'], bag?:Kept['bag'], cards?:Kept['cards'], cubes?:Kept['cubes'], pity?:number, book?:Kept['book'], daily?:Kept['daily'], at?:string, found?:string[]}} rec
   */
  write(id, rec) {
    const tmp = this.file(id) + '.tmp', any = o => !!o && Object.keys(o).length > 0;
    // (what a kill left her: each word only when there is something of it)
    const loot = { ...(any(rec.bag) && { bag: /** @type {any[]} */ (rec.bag).map(copyItem) }), ...(any(rec.cards) && { cards: { ...rec.cards } }), ...(rec.cubes && rec.cubes.some(n => n > 0) && { cubes: [...rec.cubes] }), ...(rec.pity && { pity: rec.pity }), ...(any(rec.book) && { book: rec.book }) };
    try {
      fs.writeFileSync(tmp, JSON.stringify({ v: 1, lvl: rec.lvl, xp: rec.xp, ...(rec.quest && { quest: { i: rec.quest.i, got: rec.quest.got } }), ...(rec.side && { side: { on: rec.side.on.map(([id, got]) => [id, got]), done: [...rec.side.done] } }), ...(rec.spec && { spec: rec.spec }), ...(rec.worn && rec.worn.some(Boolean) && { worn: rec.worn.map(it => it && copyItem(it)) }), ...loot, ...(rec.daily && rec.daily.day >= 0 && { daily: { ...rec.daily } }), ...(rec.at && { at: rec.at }), ...(rec.found && rec.found.length && { found: [...rec.found] }) }));
      fs.renameSync(tmp, this.file(id));
      this.failed = false;
      return true;
    } catch (e) {
      if (!this.failed) console.error('A player\'s record could not be written:', e && e.code);
      this.failed = true;
      return false;
    }
  }
}
