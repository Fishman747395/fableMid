// The developer's door, as in GTA MID (its server/gate.js and server/common/chain.js, cut down to this one use):
//   POST /auth/nonce  {addr}             -> {nonce, text}  the text her wallet signs (good for 5 minutes, once)
//   POST /auth/verify {addr, nonce, sig} -> {sid}          the signature is checked here; the session is kept here
//   POST /auth/adm    {sid}              -> {adm}          is the wallet of this session the developer's?
//   POST /auth/out    {sid}              -> {ok}           the session ends
// The developer's wallet is ADMIN_WALLET of the service's environment (deploy/setup.sh: /etc/gtamidfable/admin.env,
// which deploy.ps1 takes from GTA MID's own env file: the same wallet). The address never leaves the server: the page
// is told yes or no. A signature moves nothing and costs nothing: no transaction is made.
// Sessions are kept in memory: a restart of the server ends them, and the developer signs again.
import crypto from 'node:crypto';

const NONCE_MS = 5 * 60e3; // ms a code to sign is good for
const SESSION_MS = 30 * 24 * 3600e3; // ms a session lives from its last use
const SID = /^[A-Za-z0-9_-]{20,64}$/; // what a session id looks like (anything else is refused before it is looked up)

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const B58I = new Map([...B58].map((c, i) => [c, i]));
/** A Solana address (base58) as its bytes, or null. */
export function b58decode(s) {
  if (typeof s !== 'string' || !s.length || s.length > 64) return null;
  let n = 0n;
  for (const c of s) {
    const v = B58I.get(c);
    if (v == null) return null;
    n = n * 58n + BigInt(v);
  }
  const out = [];
  while (n > 0n) out.push(Number(n & 255n)), (n >>= 8n);
  for (const c of s) {
    if (c !== '1') break;
    out.push(0);
  }
  return Buffer.from(out.reverse());
}
/** Bytes as base58 (the tests make a wallet with it). */
export function b58encode(buf) {
  let n = 0n;
  for (const b of buf) n = n * 256n + BigInt(b);
  let s = '';
  while (n > 0n) (s = B58[Number(n % 58n)] + s), (n /= 58n);
  for (const b of buf) {
    if (b !== 0) break;
    s = '1' + s;
  }
  return s;
}
export const isAddr = s => {
  const b = b58decode(s);
  return !!b && b.length === 32;
};

const SPKI = Buffer.from('302a300506032b6570032100', 'hex'); // the DER head of an Ed25519 public key: node wants the key so
/** Did the wallet `addr` sign `text` (the signature in base64)? */
export function verifySig(addr, text, sigB64) {
  try {
    const pub = b58decode(addr), sig = Buffer.from(String(sigB64 || ''), 'base64');
    if (!pub || pub.length !== 32 || sig.length !== 64) return false;
    const key = crypto.createPublicKey({ key: Buffer.concat([SPKI, pub]), format: 'der', type: 'spki' });
    return crypto.verify(null, Buffer.from(text, 'utf8'), key, sig);
  } catch {
    return false;
  }
}

export class DevGate {
  /** @param {{admin?: string, site?: string, now?: () => number}} [o]  admin: the developer's wallet; now: the clock (a test's own) */
  constructor(o = {}) {
    this.admin = String(o.admin || '').trim();
    this.site = /^[a-z0-9.:-]+$/i.test(o.site || '') ? String(o.site) : 'gta.mid.now';
    this.now = o.now || Date.now;
    /** A code to sign -> whose and when. @type {Map<string, {addr: string, at: number}>} */
    this.nonces = new Map();
    /** The hash of a session id -> its wallet and its last use. @type {Map<string, {addr: string, last: number}>} */
    this.sessions = new Map();
  }
  // the text the wallet signs: it names the game and its site, so that a code another site asked for is not this one
  text(addr, nonce) {
    return `GTA MID Fable — режим разработчика / developer mode\nСайт / site: ${this.site}\nКошелёк / wallet: ${addr}\nКод / code: ${nonce}\nПодпись ничего не стоит и ничего не переводит. / Signing is free and moves nothing.`;
  }
  nonce(addr) {
    if (!isAddr(addr)) return { err: 'addr' };
    const t = this.now();
    for (const [n, v] of this.nonces) if (t - v.at > NONCE_MS) this.nonces.delete(n);
    if (this.nonces.size > 5000) this.nonces.clear(); // (somebody asks for codes without end: the honest one asks again)
    const nonce = crypto.randomBytes(12).toString('base64url');
    this.nonces.set(nonce, { addr, at: t });
    return { nonce, text: this.text(addr, nonce) };
  }
  verify(addr, nonce, sig) {
    const n = this.nonces.get(String(nonce || ''));
    if (!isAddr(addr) || !n || n.addr !== addr || this.now() - n.at > NONCE_MS) return { err: 'nonce' };
    this.nonces.delete(String(nonce)); // (a code is good once)
    if (!verifySig(addr, this.text(addr, nonce), sig)) return { err: 'sig' };
    const sid = crypto.randomBytes(24).toString('base64url');
    this.sessions.set(this.key(sid), { addr, last: this.now() });
    return { sid };
  }
  key(sid) {
    return crypto.createHash('sha256').update(sid, 'utf8').digest('base64url'); // (the server keeps no session id itself)
  }
  /** The wallet of a session, or null. */
  session(sid) {
    if (typeof sid !== 'string' || !SID.test(sid)) return null;
    const k = this.key(sid), s = this.sessions.get(k);
    if (!s) return null;
    if (this.now() - s.last > SESSION_MS) return this.sessions.delete(k), null;
    s.last = this.now();
    return s.addr;
  }
  /** Is the wallet of this session the developer's? */
  adm(sid) {
    const a = this.session(sid);
    return !!(a && this.admin && a === this.admin);
  }
  out(sid) {
    if (typeof sid === 'string' && SID.test(sid)) this.sessions.delete(this.key(sid));
  }
}
