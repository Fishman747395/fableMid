// Adds files to the list the owner's downloader brings (tools/hf/fetch.mjs):
//   node tools/hf/want.mjs <to> <url> [<to> <url> ...]      `to` is a path inside tools/hf/raw/
// It prints the names only, never an address (we stream).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { refusal } from './fetch.mjs';

const MANIFEST = path.join(path.dirname(fileURLToPath(import.meta.url)), 'manifest.json');
const list = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : { files: [] };
const args = process.argv.slice(2);
for (let i = 0; i + 1 < args.length; i += 2) {
  const entry = { to: args[i], url: args[i + 1] }, why = refusal(entry);
  if (why) { console.log(`  refused  ${entry.to}: ${why}`); continue; }
  list.files = list.files.filter(f => f.to !== entry.to);
  list.files.push(entry);
  console.log(`  wanted  ${entry.to}`);
}
fs.writeFileSync(MANIFEST + '.part', JSON.stringify(list, null, 1));
fs.renameSync(MANIFEST + '.part', MANIFEST);
console.log(`${list.files.length} files in the list`);
