// The players' progress online, kept on the server's disk: her level and her experience, one small JSON file a player
// in a data folder (DATA in the service's environment; on the developer's computer `data/` of the game's folder,
// which git never takes). The deploy never writes or removes that folder (deploy/deploy.ps1, deploy/setup.sh:
// tools/deploy-test.js checks it): it is the players' own.
// Who a player is: the wallet she signed in with (dev-gate.js), or else her browser's own random key. The file's name
// is a hash of that, so the folder holds no wallet's address and no key a stranger could play with.
// A file is written whole to a new name and then put in the old one's place (a rename is all or nothing): the server
// stopped mid-write leaves the last good record. A record that cannot be read is put aside, not written over.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { readProgress } from '../shared/progress.js';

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

  /** Her level and experience as kept, or null (a new player, or a record that could not be read: put aside). @param {string} id */
  read(id) {
    let text;
    try {
      text = fs.readFileSync(this.file(id), 'utf8');
    } catch {
      return null;
    }
    let rec = null;
    try {
      rec = readProgress(JSON.parse(text));
    } catch {}
    if (!rec) {
      try {
        fs.renameSync(this.file(id), this.file(id) + '.bad-' + Date.now());
      } catch {}
      console.error('A player\'s record could not be read and was put aside.');
    }
    return rec;
  }

  /** Her level and experience written. @param {string} id @param {{lvl:number, xp:number}} rec */
  write(id, rec) {
    const tmp = this.file(id) + '.tmp';
    try {
      fs.writeFileSync(tmp, JSON.stringify({ v: 1, lvl: rec.lvl, xp: rec.xp }));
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
