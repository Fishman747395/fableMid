// What goes to the server, checked without a server:  node tools/deploy-test.js
// The deploy itself is the owner's to run (deploy-gtamidfable.command): an agent never deploys. This checks what can
// be checked before: the list packed is what the page's server hands out and nothing more, the files are fit to run on
// the Mac and the server and to be shown on a stream, the players' progress is copied first and never removed, and on
// the public server nobody is the developer.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeveloper, isOnline, dataDir, mapName, botIds } from '../serve.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const runnable = f => (fs.statSync(path.join(ROOT, f)).mode & 0o111) !== 0;
const sh = text('deploy/setup.sh'), dsh = text('deploy/deploy.sh'), move = text('deploy/move-data.sh');
const scripts = ['deploy/setup.sh', 'deploy/deploy.sh', 'deploy/move-data.sh', 'deploy-gtamidfable.command'];

// bash wants no CR; the Mac runs the launcher and the scripts
for (const f of scripts) assert.ok(!text(f).includes('\r'), `${f} has Windows line ends`);
assert.ok(['deploy/deploy.sh', 'deploy/move-data.sh', 'deploy-gtamidfable.command'].every(runnable), 'a script of the deploy may not be run');
assert.ok(text('deploy-gtamidfable.command').includes('bash deploy/deploy.sh\n'), 'the Mac\'s launcher does not run deploy.sh');

// the list packed: every entry is there; it is the page, its server (package.json makes its .js modules), the
// folders the server hands out, the game online's room and its one library (ws, as it lies here: no npm on the
// server), the setup; nothing of the tools, the copies, the notes
const list = dsh.match(/^FILES=\(([^)]*)\)/m)[1].trim().split(/\s+/);
for (const f of list) assert.ok(fs.existsSync(path.join(ROOT, f)), `the deploy packs ${f}, which is not there`);
assert.deepEqual([...list].sort(), ['assets', 'client', 'deploy/setup.sh', 'dev-gate.js', 'index.html', 'node_modules/ws', 'package.json', 'serve.js', 'server', 'shared', 'vendor'], 'the deploy packs another list than the page needs');
assert.equal(JSON.parse(text('node_modules/ws/package.json')).version, JSON.parse(text('package.json')).dependencies.ws, 'the ws packed is not the one package.json names');
// (what is packed replaces what was there: the old files go first, a renamed module must not stay)
assert.ok(/rm -rf client shared server node_modules vendor assets deploy index\.html serve\.js dev-gate\.js package\.json && tar/.test(dsh), 'the deploy does not take the old files of every folder it packs away first');
const served = text('serve.js').match(/const PUBLIC = \[([^\]]*)\]/)[1].split(',').map(s => s.trim().replace(/['/]/g, ''));
for (const dir of served) assert.ok(list.includes(dir), `the server hands out ${dir}/, the deploy does not pack it`);
// (no secret rides along in a packed folder)
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]));
for (const f of [...served, 'server', 'node_modules/ws'].flatMap(walk)) assert.ok(!/(^|\/)\.env|\.env$|host\.txt$|\.pem$|\.key$|launch.*\.json$/.test(f), `a secret file would go to the server: ${f}`);

// we stream: no address of a server is written in what the owner runs, the address and the key live outside the
// game's folder, and what ssh and scp answer goes through hide
for (const f of scripts) assert.ok(!/\b\d{1,3}(\.\d{1,3}){3}\b/.test(text(f)), `${f} carries an address`);
assert.ok(dsh.includes('"$HOME/.ssh/mid_deploy_host"') && dsh.includes('"$HOME/.ssh/mid_deploy"'), 'the deploy keeps the address or the key in the game\'s folder (git could take them)');
for (const s of [dsh, move]) for (const line of s.split('\n').filter(l => /^\s*(\S+="\$\()?(ssh|scp) /.test(l))) assert.ok(/\| hide|> \/dev\/null 2>&1/.test(line), `this line may print the server's address: ${line.trim().slice(0, 60)}`);

// the server is the game's own: nothing of GTA MID is taken, stopped or touched; the service listens where the
// tunnel's routes point, and serve.js only inside the server (the tunnel is the one way in)
assert.ok(!/gtamid\b|\/opt\/gtamid\//.test(sh + dsh + move), 'the deploy still reaches for GTA MID');
assert.ok(/^PORT=8092 /m.test(sh) && sh.includes('Environment=PORT=$PORT'), 'the service does not listen on the port the tunnel points at');
assert.ok(/\.listen\(PORT, '127\.0\.0\.1'/.test(text('serve.js')), 'serve.js listens beyond the server itself');
// a fresh server has no Node.js: the setup brings the official one, its checksum checked, and the service runs it
assert.ok(sh.includes('nodejs.org/dist/latest-v$NODE_MAJOR.x') && sh.includes('sha256sum -c') && sh.includes('ExecStart=$NODE serve.js'), 'the setup does not bring a checked Node.js, or the service does not run it');

// on the public server nobody is the developer (the F8 replay is not for the visitors)
assert.ok(sh.includes('Environment=PUBLIC=1'));
assert.ok(isDeveloper({}) === true && isDeveloper({ PUBLIC: '1' }) === false);
// the public server plays on the island (the owner's word): its service names the map, the page and the room build it
assert.ok(sh.includes('Environment=MAP=island') && !sh.includes('Environment=MAP=world') && mapName({ PUBLIC: '1', ONLINE: '1', MAP: 'island' }) === 'island' && mapName({ PUBLIC: '1', ONLINE: '1' }) === 'island', 'the public server does not play on the island');
// the game online: on on the developer's computer; on the public server only by its service's word (ONLINE=1)
assert.ok(isOnline({}) && !isOnline({ PUBLIC: '1' }) && isOnline({ PUBLIC: '1', ONLINE: '1' }) && sh.includes('Environment=ONLINE=1'), 'the game online is not on on the public server');

// the developer's wallet (ADMIN_WALLET) rides to the server from this game's own env file, root's alone there, and
// is never printed on the way (we stream)
assert.ok(sh.includes('EnvironmentFile=-$ETC/admin.env') && sh.includes('install -m 600 "$ADMIN_FROM" "$ETC/admin.env"') && sh.includes('rm -f "$ADMIN_FROM"'), 'the developer\'s wallet is not kept for the service, root\'s alone');
assert.ok(dsh.includes('OWN_ENV="$HERE/deploy/gtamidfable.env"') && !/(echo|say|printf)[^\n]*\$ADM\b(?![^\n]*> "\$ADM_FILE")/.test(dsh) && !/echo[^\n]*ADMIN/.test(sh), 'the deploy may print the developer\'s wallet');
// the bots of the stream (BOT_IDS: server/bot-guard.js) ride the same way, to a file of their own, never printed
assert.ok(sh.includes('EnvironmentFile=-$ETC/bots.env') && sh.includes('install -m 600 "$BOTS_FROM" "$ETC/bots.env"') && sh.includes('rm -f "$BOTS_FROM"'), 'the bots of the stream are not kept for the service, root\'s alone');
assert.ok(dsh.includes("grep -E -m1 '^[[:space:]]*BOT_IDS") && !/(echo|say|printf)[^\n]*\$BOTS\b(?![^\n]*> "\$BOTS_FILE")/.test(dsh) && !/echo[^\n]*BOT_IDS/.test(sh), 'the deploy may print the bots of the stream');
assert.ok(botIds({ BOT_IDS: `${'a'.repeat(64)}, x ${'b'.repeat(64)}` }).length === 2 && !botIds({}).length && !botIds({ BOT_IDS: 'k:not-a-record' }).length, 'serve.js reads BOT_IDS wrong');
// (the env file's example is in git and holds names only, no value; the env file itself never goes to git)
const example = text('deploy/gtamidfable.env.example').split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#'));
assert.ok(example.includes('ADMIN_WALLET=') && example.includes('BOT_IDS=') && example.every(l => /^[A-Z_]+=$/.test(l)), 'deploy/gtamidfable.env.example holds a value');
assert.ok(/^\*\.env$/m.test(text('.gitignore')) && /^!\*\.env\.example$/m.test(text('.gitignore')), 'git would take the env file, or leave out its example');

// the players' progress online (server/players.js) is theirs: copied to the Mac before a deploy changes anything (a
// failed copy stops it), the folder made for the service alone, the one it may write; a deploy never removes it,
// writes over it or packs it; git never takes it
assert.ok(dsh.indexOf('fable-data-backup') > 0 && dsh.indexOf('fable-data-backup') < dsh.indexOf('FILES=(') && dsh.includes('Выкладка остановлена'), 'the deploy does not copy the players\' progress before it changes anything');
assert.ok(!list.some(f => /^data\b/.test(f)) && !/rm -rf[^\n]*\bdata\b/.test(dsh) && !/\brm\b[^\n]*\bdata\b/.test(sh), 'a deploy packs, writes over or removes the players\' progress');
assert.ok(sh.includes('install -d -o gtamidfable -g gtamidfable -m 700 "$STATE/data"') && sh.includes('Environment=DATA=$STATE/data') && sh.includes('ReadWritePaths=$STATE/data'), 'the service has no folder of its own to keep the players\' progress in, or may not write it');
assert.ok(sh.indexOf('"$STATE/data"') < sh.indexOf('systemctl restart gtamidfable') && /^\/data\/$/m.test(text('.gitignore')), 'the players\' folder is made after the service starts, or git would take it');
assert.ok(dataDir({ DATA: '/srv/x' }) === '/srv/x' && dataDir({}) === path.join(ROOT, 'data'), 'the page\'s server keeps the players\' progress elsewhere');
// the move to a new server: never over a progress already there, a copy kept on the Mac, nothing removed but its own pack
assert.ok(move.includes('переносить поверх него не буду') && move.indexOf('wc -l') < move.indexOf('fable-data-move.tgz') && move.includes('fable-backups') && !/rm -rf|\brm\s+(-\w+\s+)*\S*gtamidfable\/data/.test(move), 'the move of the players\' progress may write over or lose it');

console.log('  ok  the deploy: the right files (and the game online with its ws), fit for the Mac, the server and a stream; the game\'s own server, Node.js brought and checked; no developer on the public server, the game online on; the developer\'s wallet and the bots of the stream from this game\'s own env file');
console.log('  ok  the players\' progress online: copied to the Mac before a deploy, kept in a folder of the service\'s own that no deploy packs, writes over or removes; moved to a new server never over a newer one');
