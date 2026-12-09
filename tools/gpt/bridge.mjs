// The bridge to ChatGPT: OpenAI's Codex CLI, signed in with the owner's ChatGPT plan, draws what an agent asks for.
// An agent's shell cannot reach OpenAI (its network is closed to it), the owner's Mac can: the agent writes a job into
// the project's folder, this runs it on the Mac and lays the picture where the agent reads it.
//   a job        tools/gpt/queue/<name>.txt: the prompt; a line `ref: <path from the project>` attaches a picture,
//                `size: WxH` asks a size (both edges multiples of 16, at most 3840); `kind: text` asks words, not a
//                picture (a review of the pictures attached); `model: <id>` and `effort: <low|medium|high|xhigh>` the
//                model that reads the job and how hard it thinks (none: Codex's own choice)
//   its result   tools/gpt/raw/<name>.png (a text job's: <name>.md); the job moves to done/ (kept: how each was asked
//                for) or failed/
//   Codex's words go to work/<name>.log: they carry the session's id, so the window prints only a job's name, ok or
//   not, and its seconds (the owner streams)
// Usage: node tools/gpt/bridge.mjs [--watch]       (gpt-bridge.command runs it with the Mac kept awake)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// (GPT_HOME: another folder for the queue and the pictures, for the bridge's test)
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..', '..'), GPT = process.env.GPT_HOME || HERE;
const DIR = Object.fromEntries(['queue', 'raw', 'done', 'failed', 'work'].map(d => [d, path.join(GPT, d)]));
// codex: installed into the home folder (npm install --prefix ~/.codex-cli @openai/codex: no admin rights needed), or on PATH
const HOME_CODEX = path.join(os.homedir(), '.codex-cli', 'node_modules', '.bin', 'codex');
const CODEX = process.env.CODEX_BIN || (fs.existsSync(HOME_CODEX) ? HOME_CODEX : 'codex');
const IMAGES = path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'generated_images');
const BRIDGE = {
  every: 10, // s between looks into the queue
  limit: 8 * 60, // s a job may take before it is stopped
  size: '1024x1024', // when a job asks none
  pause: 10 * 60, // s of rest after `strikes` failures in a row (the plan's limit spent, the network gone)
  strikes: 3,
};
const NAME = /^[a-z0-9][a-z0-9._-]{0,60}$/i;
for (const d of Object.values(DIR)) fs.mkdirSync(d, { recursive: true });

/** A job's text read: its prompt, its pictures (only inside the project), its size, kind, model and effort. */
function readJob(text) {
  const refs = [], lines = [];
  const job = { size: BRIDGE.size, kind: 'picture', model: '', effort: '' };
  for (const line of text.split('\n')) {
    const ref = line.match(/^ref:\s*(.+?)\s*$/), sz = line.match(/^size:\s*(\d+)x(\d+)\s*$/), word = line.match(/^(kind|model|effort):\s*([a-z0-9.-]+)\s*$/);
    if (ref) {
      const p = path.resolve(ROOT, ref[1]);
      if (!p.startsWith(ROOT + path.sep) || !fs.existsSync(p)) throw new Error(`no such picture in the project: ${ref[1]}`);
      refs.push(p);
    } else if (sz) job.size = `${sz[1]}x${sz[2]}`;
    else if (word) job[word[1]] = word[2];
    else lines.push(line);
  }
  const prompt = lines.join('\n').trim();
  if (!prompt) throw new Error('an empty prompt');
  if (!['picture', 'text'].includes(job.kind)) throw new Error(`no such kind of job: ${job.kind}`);
  return { ...job, prompt, refs };
}

/** The newest picture Codex laid in its own folder since `t` (ms), or null. */
function newestSince(t) {
  let best = null;
  const walk = d => {
    for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(png|jpe?g|webp)$/i.test(e.name)) {
        const m = fs.statSync(p).mtimeMs;
        if (m > t && (!best || m > best.m)) best = { p, m };
      }
    }
  };
  walk(IMAGES);
  return best?.p ?? null;
}

/** One job run through Codex: resolves to its result's path (a picture, or a text job's words), or throws. */
async function run(name, job) {
  const text = job.kind === 'text', out = path.join(DIR.raw, name + (text ? '.md' : '.png')), log = fs.openSync(path.join(DIR.work, name + '.log'), 'w'), t0 = Date.now();
  const ask = text
    ? [job.prompt, 'Give your whole answer as your final message. Create, change or delete no file, and run no command.'].join('\n\n')
    : [
        '$imagegen Make exactly one image, and nothing else.',
        `Size: ${job.size}.`,
        job.prompt,
        `When it is made, copy the image as a PNG file to ./raw/${name}.png (relative to the working folder).`,
        'Do not create, change or delete any other file, and run no other command.',
      ].join('\n\n');
  // (approvals never: nobody is there to give one, and `codex exec` refuses every request it gets anyway; a text job
  // only reads: its sandbox writes nothing, its words are the answer Codex itself writes to `out`)
  const args = ['exec', '--skip-git-repo-check', '-C', GPT, '-s', text ? 'read-only' : 'workspace-write', '--config', 'approval_policy="never"', '-o', text ? out : path.join(DIR.work, name + '.last.txt')];
  if (job.model) args.push('--model', job.model);
  if (job.effort) args.push('--config', `model_reasoning_effort="${job.effort}"`);
  if (job.refs.length) args.push('-i', job.refs.join(','));
  args.push('-');
  const code = await new Promise(done => {
    const p = spawn(CODEX, args, { stdio: ['pipe', log, log] });
    const stop = setTimeout(() => p.kill('SIGTERM'), BRIDGE.limit * 1000);
    p.on('error', e => (fs.writeSync(log, `\n[bridge] ${e.message}\n`), clearTimeout(stop), done(-1)));
    p.on('close', c => (clearTimeout(stop), done(c)));
    p.stdin.end(ask);
  });
  fs.closeSync(log);
  if (fs.existsSync(out) && fs.statSync(out).mtimeMs > t0 && fs.statSync(out).size > 0) return out;
  if (text) throw new Error(`no answer (codex ended with ${code})`);
  // (Codex keeps what it draws in its own folder: if it did not copy the picture, the newest one there is this job's)
  const made = newestSince(t0);
  if (!made) throw new Error(code === -1 ? 'codex did not start: is it installed (npm install --prefix ~/.codex-cli @openai/codex)?' : `no picture (codex ended with ${code})`);
  const to = path.join(DIR.raw, name + path.extname(made).toLowerCase());
  fs.copyFileSync(made, to);
  return to;
}

const WATCH = process.argv.includes('--watch');
// A job moved on to done/ or failed/; one taken out of the queue while it ran (an agent paused it) is left where it is
// now: the bridge must not fall over it
const moveJob = (from, to) => {
  try {
    fs.renameSync(from, to);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
};
let strikes = 0;
async function once() {
  const jobs = fs.readdirSync(DIR.queue).filter(f => f.endsWith('.txt')).sort();
  for (const f of jobs) {
    const name = f.slice(0, -4), from = path.join(DIR.queue, f), t = Date.now();
    let asked = false; // (a job written wrong is the agent's fault, not a sign of the plan's limit: it is no strike)
    try {
      if (!NAME.test(name)) throw new Error('a name of letters, digits, dots, dashes only');
      const job = readJob(fs.readFileSync(from, 'utf8'));
      asked = true;
      const got = await run(name, job);
      moveJob(from, path.join(DIR.done, f));
      strikes = 0;
      console.log(`✓ ${name}  ${Math.round((Date.now() - t) / 1000)} с  → ${path.relative(ROOT, got)}`);
    } catch (e) {
      moveJob(from, path.join(DIR.failed, f));
      fs.writeFileSync(path.join(DIR.failed, name + '.why.txt'), String(e.message) + '\n');
      console.log(`✗ ${name}  ${Math.round((Date.now() - t) / 1000)} с  (причина: tools/gpt/failed/${name}.why.txt)`);
      if (asked && ++strikes >= BRIDGE.strikes && WATCH) {
        console.log(`${strikes} задания подряд не вышли: жду ${BRIDGE.pause / 60} мин (кончился лимит ChatGPT? не вошёл: codex login).`);
        await new Promise(r => setTimeout(r, BRIDGE.pause * 1000));
        strikes = 0;
      }
    }
  }
}

// (the bridge's own file changed: an agent made it better. It ends with this code, and gpt-bridge.command starts the
// new one, so the owner need not close the window and open it again)
const ANEW = 75, SELF = fileURLToPath(import.meta.url), born = fs.statSync(SELF).mtimeMs;
if (WATCH) {
  console.log('Мост к ChatGPT открыт: жду задания в tools/gpt/queue/. Не закрывай окно (Ctrl+C — закрыть).');
  for (;;) {
    await once();
    if (fs.statSync(SELF).mtimeMs !== born) {
      console.log('Мост обновился: запускаю новый.');
      process.exit(ANEW);
    }
    await new Promise(r => setTimeout(r, BRIDGE.every * 1000));
  }
} else await once();
