// The owner's downloader of what Higgsfield made (pictures, models, sounds):  node tools/hf/fetch.mjs [--watch]
// An agent's sandbox has no way to Higgsfield's file server, the owner's computer has: the agent writes what is
// wanted into tools/hf/manifest.json ({ "files": [{ "url", "to" }] }), this script brings each file once.
// It is kept narrow on purpose: only Higgsfield's file server, only into tools/hf/raw/, only the kinds of files an
// asset is, nothing over MAX_MB. It prints names and sizes, never an address (the address holds the account's id,
// and we stream).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MANIFEST = path.join(ROOT, 'tools/hf/manifest.json');
const INTO = path.join(ROOT, 'tools/hf/raw'); // the only folder written to
const HOSTS = ['d8j0ntlcm91z4.cloudfront.net']; // Higgsfield's file server
const KINDS = ['.png', '.jpg', '.jpeg', '.webp', '.glb', '.mp3', '.wav', '.ogg'];
const MAX_MB = 80; // MB a file at most
const EVERY = 3; // s between two looks at the manifest with --watch

/** Why an entry is refused, or '' when it is fine. */
export function refusal(entry) {
  let url;
  try { url = new URL(entry.url); } catch { return 'not an address'; }
  if (url.protocol !== 'https:' || !HOSTS.includes(url.hostname)) return 'not Higgsfield\'s file server';
  const to = path.resolve(INTO, String(entry.to));
  if (!to.startsWith(INTO + path.sep)) return 'outside tools/hf/raw';
  if (!KINDS.includes(path.extname(to).toLowerCase())) return 'not a kind of file an asset is';
  return '';
}

const failed = new Set();
async function bring() {
  if (!fs.existsSync(MANIFEST)) return 0;
  let files;
  try { files = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')).files; } catch { return 0; } // (half written: the next look)
  let got = 0;
  for (const entry of files || []) {
    const why = refusal(entry), to = path.resolve(INTO, String(entry.to)), name = path.relative(INTO, to);
    if (failed.has(name) || fs.existsSync(to)) continue; // (what failed is tried again at the next start, not every look)
    if (why) { console.log(`  refused  ${entry.to}: ${why}`); failed.add(name); continue; }
    try {
      const res = await fetch(entry.url);
      if (!res.ok) throw new Error('the server answered ' + res.status);
      const data = Buffer.from(await res.arrayBuffer());
      if (data.length > MAX_MB * 1e6) throw new Error(`over ${MAX_MB} MB`);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.writeFileSync(to + '.part', data);
      fs.renameSync(to + '.part', to); // (a file is there whole or not at all)
      console.log(`  ok  ${name}  ${(data.length / 1e6).toFixed(2)} MB`);
      got++;
    } catch (e) {
      console.log(`  failed  ${name}: ${e.message}`); // (the message of fetch names no address)
      failed.add(name);
    }
  }
  return got;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const watch = process.argv.includes('--watch');
  console.log(watch ? 'Higgsfield files: waiting for the manifest to change (close the window to stop)' : 'Higgsfield files: one pass');
  do {
    await bring();
    if (watch) await new Promise(r => setTimeout(r, EVERY * 1000));
  } while (watch);
}
