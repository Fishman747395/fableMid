// The bridge to ChatGPT (tools/gpt/bridge.mjs), run against a stand-in `codex` (a script that draws nothing): a job
// becomes a picture in raw/ and moves to done/; a picture Codex left only in its own folder is fetched from there; a bad
// name, a picture outside the project and an empty prompt fail into failed/ with their reason; what the stand-in was told
// (the prompt, the size, the attached picture, the sandbox) is what the job asked.
// Usage: node tools/gpt-bridge-test.js
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0;
const ok = (cond, what) => (console.log((cond ? 'ok   ' : 'FAIL ') + what), cond || fails++);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gpt-bridge-')), bin = path.join(tmp, 'bin'), home = path.join(tmp, 'gpt'), codexHome = path.join(tmp, 'codex');
fs.mkdirSync(bin);
fs.mkdirSync(path.join(home, 'queue'), { recursive: true });
// The stand-in: writes what it was asked to told.txt; a prompt with COPY copies its picture into ./raw as asked, one
// without leaves it only in Codex's own folder (as the real one may)
const PNG = Buffer.from('89504e470d0a1a0a', 'hex');
fs.writeFileSync(path.join(bin, 'codex'), `#!/usr/bin/env node
const fs = require('fs'), path = require('path');
const args = process.argv.slice(2), cwd = args[args.indexOf('-C') + 1];
let ask = '';
process.stdin.on('data', d => (ask += d)).on('end', () => {
  fs.appendFileSync(path.join(${JSON.stringify(tmp)}, 'told.txt'), JSON.stringify({ args, ask }) + '\\n');
  const dir = path.join(${JSON.stringify(codexHome)}, 'generated_images', 'sess');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'ig_' + Date.now() + '.png'), Buffer.from('${PNG.toString('hex')}', 'hex'));
  const o = args.indexOf('-o');
  if (!ask.startsWith('$imagegen')) return fs.writeFileSync(args[o + 1], 'the review');
  const name = (ask.match(/\\.\\/raw\\/(.+?)\\.png/) || [])[1];
  if (ask.includes('TAKEN')) fs.renameSync(path.join(cwd, 'queue', 'g-taken.txt'), path.join(cwd, 'g-taken.txt')); // (paused while it ran)
  if (ask.includes('COPY')) fs.writeFileSync(path.join(cwd, 'raw', name + '.png'), Buffer.from('${PNG.toString('hex')}', 'hex'));
  console.log('session id: 0000-not-a-real-one');
});
`, { mode: 0o755 });

const job = (name, text) => fs.writeFileSync(path.join(home, 'queue', name + '.txt'), text);
job('a-copied', 'COPY a facade, flat front view\nsize: 1536x1024\nref: assets/tex/facades.jpg');
job('b-left', 'a sign with the word RAMEN');
job('bad name!', 'whatever');
job('c-outside', 'ref: ../../etc/hosts\na picture');
job('d-empty', 'size: 512x512\n');
job('e-review', 'kind: text\nmodel: gpt-6.2-astra\neffort: high\nref: assets/tex/facades.jpg\nWhat is weak in this picture?');
job('f-odd', 'kind: song\nsing');
job('g-taken', 'TAKEN a picture whose job is taken out of the queue while it is drawn');

const out = execFileSync('node', [path.join(ROOT, 'tools/gpt/bridge.mjs')], { env: { ...process.env, PATH: bin + ':' + process.env.PATH, GPT_HOME: home, CODEX_HOME: codexHome }, encoding: 'utf8', timeout: 30000 }); // (three bad jobs in a row must not rest the run: that rest is the watch's only)
const has = (d, f) => fs.existsSync(path.join(home, d, f));

ok(has('raw', 'a-copied.png') && has('done', 'a-copied.txt'), 'a job whose picture Codex copied lands in raw/, the job in done/');
ok(has('raw', 'b-left.png') && has('done', 'b-left.txt'), "a picture left only in Codex's own folder is fetched into raw/");
ok(has('failed', 'bad name!.txt') && has('failed', 'bad name!.why.txt'), 'a bad name fails with its reason');
ok(has('failed', 'c-outside.txt') && /no such picture in the project/.test(fs.readFileSync(path.join(home, 'failed', 'c-outside.why.txt'), 'utf8')), 'a picture outside the project is refused');
ok(has('failed', 'd-empty.txt'), 'an empty prompt fails');
ok(fs.readdirSync(path.join(home, 'queue')).length === 0, 'the queue is empty after a run');

const told = fs.readFileSync(path.join(tmp, 'told.txt'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
const a = told.find(t => t.ask.includes('COPY'));
ok(told.length === 4, 'only the four good jobs reached codex');
ok(has('raw', 'g-taken.png') && !has('done', 'g-taken.txt') && fs.existsSync(path.join(home, 'g-taken.txt')), 'a job taken out of the queue while it runs is left where it was put, and the bridge goes on (it fell over it once)');
const e = told.find(t => !t.ask.startsWith('$imagegen'));
ok(has('raw', 'e-review.md') && fs.readFileSync(path.join(home, 'raw', 'e-review.md'), 'utf8') === 'the review' && has('done', 'e-review.txt'), "a text job's answer lands in raw/<name>.md");
ok(e.args[e.args.indexOf('-s') + 1] === 'read-only' && e.args[e.args.indexOf('--model') + 1] === 'gpt-6.2-astra' && e.args.includes('model_reasoning_effort="high"') && e.args[e.args.indexOf('-i') + 1].endsWith('facades.jpg'), 'a text job only reads, with the model and effort it asked, its picture attached');
ok(!e.ask.includes('kind:') && !e.ask.includes('model:') && e.ask.startsWith('What is weak'), "a text job's words are its prompt, without its settings");
ok(has('failed', 'f-odd.txt') && /no such kind/.test(fs.readFileSync(path.join(home, 'failed', 'f-odd.why.txt'), 'utf8')), 'an unknown kind of job fails');
ok(a.ask.startsWith('$imagegen') && a.ask.includes('Size: 1536x1024') && !a.ask.includes('ref:'), 'the prompt: the image skill, the size asked, no ref line in it');
ok(a.args.includes('exec') && a.args[a.args.indexOf('-s') + 1] === 'workspace-write' && a.args[a.args.indexOf('-C') + 1] === home, 'codex exec in the bridge\'s folder, its sandbox writes only there');
ok(a.args[a.args.indexOf('--config') + 1] === 'approval_policy="never"', 'codex asks for no approval (nobody is there to give one)');
ok(a.args[a.args.indexOf('-i') + 1] === path.join(ROOT, 'assets/tex/facades.jpg'), 'the reference picture is attached by its path in the project');
ok(!out.includes('session id') && fs.readFileSync(path.join(home, 'work', 'a-copied.log'), 'utf8').includes('session id'), "codex's words (a session's id) go to the log, never to the window");

// watching, the bridge ends with its own code when its file changes (an agent made it better), so the window starts the new one
const self = path.join(tmp, 'tools', 'gpt', 'bridge.mjs');
fs.mkdirSync(path.dirname(self), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'tools/gpt/bridge.mjs'), self);
const watch = spawn('node', [self, '--watch'], { env: { ...process.env, PATH: bin + ':' + process.env.PATH, GPT_HOME: path.join(tmp, 'w'), CODEX_HOME: codexHome }, stdio: 'ignore' });
const ended = new Promise(done => watch.on('close', done));
await new Promise(r => setTimeout(r, 1500));
fs.utimesSync(self, new Date(), new Date(Date.now() + 5000));
const code = await Promise.race([ended, new Promise(r => setTimeout(() => r('still running'), 20000))]);
if (code === 'still running') watch.kill();
ok(code === 75, `a watching bridge whose file changed ends with 75 for the window to start the new one (it ended: ${code})`);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
