// What goes to the server, checked without a server:  node tools/deploy-test.js
// The deploy itself is the owner's to run (deploy-gtamidfable.bat): an agent never deploys. This checks what can be
// checked before: the list packed is what the page's server hands out and nothing more, the files are fit to run on
// Windows and on the server and to be shown on a stream, GTA MID's own folder is never deleted, and on the public
// server nobody is the developer.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeveloper, isOnline, dataDir } from '../serve.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const bytes = f => fs.readFileSync(path.join(ROOT, f)), text = f => bytes(f).toString('utf8');
const ps1 = text('deploy/deploy.ps1'), sh = text('deploy/setup.sh'), bats = ['deploy-gtamidfable.bat', 'restore-gtamid.bat'];

// PowerShell 5 reads a script with no BOM in the system's code page (its Russian words come out as garbage and may
// break a string); cmd wants CRLF and plain ASCII; bash wants no CR
const head = bytes('deploy/deploy.ps1');
assert.ok(head[0] === 0xef && head[1] === 0xbb && head[2] === 0xbf, 'deploy.ps1 has no BOM');
assert.ok(!sh.includes('\r'), 'setup.sh has Windows line ends');
for (const b of bats) assert.ok(text(b).includes('\r\n') && /^[\x00-\x7f]*$/.test(text(b)) && text(b).includes('deploy\\deploy.ps1'), `${b} is not a plain Windows batch file that runs deploy.ps1`);
assert.ok(text('restore-gtamid.bat').includes('-Mode restore'));

// the list packed: every entry is there; it is the page, its server (package.json makes its .js modules), the
// folders the server hands out, the game online's room and its one library (ws, as it lies here: no npm on the
// server), the setup; nothing of the tools, the copies, the notes
const list = ps1.match(/\$files = @\(([^)]*)\)/)[1].split(',').map(s => s.trim().replace(/"/g, ''));
for (const f of list) assert.ok(fs.existsSync(path.join(ROOT, f)), `the deploy packs ${f}, which is not there`);
assert.deepEqual([...list].sort(), ['assets', 'client', 'deploy/setup.sh', 'dev-gate.js', 'index.html', 'node_modules/ws', 'package.json', 'serve.js', 'server', 'shared', 'vendor'], 'the deploy packs another list than the page needs');
assert.equal(JSON.parse(text('node_modules/ws/package.json')).version, JSON.parse(text('package.json')).dependencies.ws, 'the ws packed is not the one package.json names');
// (what is packed replaces what was there: the old files go first, a renamed module must not stay)
assert.ok(/rm -rf client shared server node_modules vendor assets deploy index\.html serve\.js dev-gate\.js package\.json && tar/.test(ps1), 'the deploy does not take the old files of every folder it packs away first');
const served = text('serve.js').match(/const PUBLIC = \[([^\]]*)\]/)[1].split(',').map(s => s.trim().replace(/['/]/g, ''));
for (const dir of served) assert.ok(list.includes(dir), `the server hands out ${dir}/, the deploy does not pack it`);
// (no secret rides along in a packed folder)
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]));
for (const f of [...served, 'server', 'node_modules/ws'].flatMap(walk)) assert.ok(!/(^|\/)\.env|\.env$|host\.txt$|\.pem$|\.key$|launch.*\.json$/.test(f), `a secret file would go to the server: ${f}`);

// we stream: no address of a server is written in what the owner runs, and what ssh and scp answer goes through Hide
for (const f of ['deploy/deploy.ps1', 'deploy/setup.sh', ...bats]) assert.ok(!/\b\d{1,3}(\.\d{1,3}){3}\b/.test(text(f)), `${f} carries an address`);
for (const line of ps1.split(/\r?\n/).filter(l => /^\s*& (ssh|scp) /.test(l))) assert.ok(/\| Hide|2>\$null/.test(line), `this line of deploy.ps1 may print the server's address: ${line.trim().slice(0, 60)}`);

// GTA MID is stopped, never deleted: nothing removes its folder, its service is found by its whole name and given
// back if this game does not come up
assert.ok(!/rm\s+-[rf]+\s[^\n]*\/opt\/gtamid(\/|\s|"|'|$)/m.test(sh + ps1), 'the deploy deletes something of GTA MID');
assert.ok(sh.includes('grep -ixF "$OLD.service"') && sh.includes('OLD=gtamid\n') && /give_back # .*\nexit 1\s*$/.test(sh), 'setup.sh does not take the place of exactly `gtamid`, or does not give it back on a failure');
assert.ok(ps1.indexOf('gtamid-data-backup') < ps1.indexOf('deploy/setup.sh"') && ps1.includes('Выкладка остановлена'), 'the copy of GTA MID\'s saves is not made before it is stopped');

// on the public server nobody is the developer (the F8 replay is not for the visitors)
assert.ok(sh.includes('Environment=PUBLIC=1') && sh.includes('ExecStart=/usr/bin/node serve.js'));
// the public server plays on the island (the owner's word, 16 Nov): its service names the map, the page and the room build it
{
  const { mapName } = await import('../serve.js');
  assert.ok(sh.includes('Environment=MAP=island') && !sh.includes('Environment=MAP=world') && mapName({ PUBLIC: '1', ONLINE: '1', MAP: 'island' }) === 'island' && mapName({ PUBLIC: '1', ONLINE: '1' }) === 'island', 'the public server does not play on the island');
}
// but the developer's wallet (ADMIN_WALLET) is: it rides to the server from this game's own env file (GTA MID's while
// that one is not made), root's alone there, and is never printed on the way (we stream)
assert.ok(sh.includes('EnvironmentFile=-$ETC/admin.env') && sh.includes('install -m 600 "$ADMIN_FROM" "$ETC/admin.env"') && sh.includes('rm -f "$ADMIN_FROM"'), 'the developer\'s wallet is not kept for the service, root\'s alone');
assert.ok(ps1.includes('GTAMID\\deploy\\gtamid.env') && !/Write-Host[^\n]*\$adm\b/.test(ps1) && !/echo[^\n]*ADMIN/.test(sh), 'the developer\'s wallet may be printed');
assert.ok(ps1.includes('$ownEnv = Join-Path $here "deploy\\gtamidfable.env"') && ps1.indexOf('WalletLine $ownEnv') > 0 && ps1.indexOf('WalletLine $ownEnv') < ps1.indexOf('WalletLine $gmEnv'), 'the deploy does not take the wallet from this game\'s own env file first');
// (the env file's example is in git and holds names only, no value; the env file itself never goes to git)
const example = text('deploy/gtamidfable.env.example').split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#'));
assert.ok(example.includes('ADMIN_WALLET=') && example.every(l => /^[A-Z_]+=$/.test(l)), 'deploy/gtamidfable.env.example holds a value');
assert.ok(/^\*\.env$/m.test(text('.gitignore')) && /^!\*\.env\.example$/m.test(text('.gitignore')), 'git would take the env file, or leave out its example');
assert.ok(isDeveloper({}) === true && isDeveloper({ PUBLIC: '1' }) === false);
// the game online: on on the developer's computer; on the public server only by its service's word (ONLINE=1), which
// the setup gives
assert.ok(isOnline({}) && !isOnline({ PUBLIC: '1' }) && isOnline({ PUBLIC: '1', ONLINE: '1' }) && sh.includes('Environment=ONLINE=1'), 'the game online is not on on the public server');

// the players' progress online (server/players.js) is theirs: the folder is made for the service alone, the one it may
// write, and a deploy never removes it, writes over it or packs it; git never takes it
assert.ok(!list.some(f => /^data\b/.test(f)) && !/rm -rf[^\n]*\bdata\b/.test(ps1) && !/\brm\b[^\n]*\bdata\b/.test(sh), 'a deploy packs, writes over or removes the players\' progress');
assert.ok(sh.includes('install -d -o gtamidfable -g gtamidfable -m 700 "$STATE/data"') && sh.includes('Environment=DATA=$STATE/data') && sh.includes('ReadWritePaths=$STATE/data'), 'the service has no folder of its own to keep the players\' progress in, or may not write it');
assert.ok(sh.indexOf('"$STATE/data"') < sh.indexOf('systemctl restart gtamidfable') && /^\/data\/$/m.test(text('.gitignore')), 'the players\' folder is made after the service starts, or git would take it');
assert.ok(dataDir({ DATA: '/srv/x' }) === '/srv/x' && dataDir({}) === path.join(ROOT, 'data'), 'the page\'s server keeps the players\' progress elsewhere');

// the Mac's deploy (deploy/deploy.sh, run by deploy-gtamidfable.command; restore-gtamid.command): the same list,
// the same order (GTA MID's saves first), the same care for the stream and the wallet as deploy.ps1
{
  const dsh = text('deploy/deploy.sh'), cmds = ['deploy-gtamidfable.command', 'restore-gtamid.command'];
  assert.ok(!dsh.includes('\r') && cmds.every(c => !text(c).includes('\r')) && (fs.statSync(path.join(ROOT, 'deploy/deploy.sh')).mode & 0o111) !== 0, 'the Mac\'s deploy has Windows line ends or may not be run');
  assert.ok(text('deploy-gtamidfable.command').includes('bash deploy/deploy.sh\n') && text('restore-gtamid.command').includes('bash deploy/deploy.sh restore'), 'the Mac\'s launchers do not run deploy.sh');
  const macList = dsh.match(/^FILES=\(([^)]*)\)/m)[1].trim().split(/\s+/);
  assert.deepEqual([...macList].sort(), [...list].sort(), 'the Mac\'s deploy packs another list than deploy.ps1');
  assert.ok(dsh.includes(ps1.match(/\$remote = "([^"]*)"/)[1]), 'the Mac\'s deploy sets the server up otherwise than deploy.ps1');
  assert.ok(dsh.indexOf('gtamid-data-backup') < dsh.indexOf('bash deploy/setup.sh"') && dsh.includes('Выкладка остановлена'), 'the Mac\'s deploy does not copy GTA MID\'s saves before it is stopped');
  assert.ok(!/\b\d{1,3}(\.\d{1,3}){3}\b/.test(dsh + cmds.map(text).join('')), 'the Mac\'s deploy carries an address');
  for (const line of dsh.split('\n').filter(l => /^\s*(\S+="\$\()?(ssh|scp) /.test(l))) assert.ok(/\| hide|> \/dev\/null 2>&1/.test(line), `this line of deploy.sh may print the server's address: ${line.trim().slice(0, 60)}`);
  assert.ok(dsh.includes('OWN_ENV="$HERE/deploy/gtamidfable.env"') && !/(echo|say|printf)[^\n]*\$ADM\b(?![^\n]*> "\$ADM_FILE")/.test(dsh), 'the Mac\'s deploy may print the developer\'s wallet');
  assert.ok(dsh.includes('"$HOME/.ssh/mid_deploy_host"') && dsh.includes('"$HOME/.ssh/mid_deploy"'), 'the Mac\'s deploy keeps the address or the key in the game\'s folder (git could take them)');
}
console.log('  ok  the Mac\'s deploy (deploy.sh): the same list and setup as deploy.ps1, GTA MID\'s saves first, nothing of the server or the wallet printed');
console.log('  ok  the players\' progress online is kept in a folder of the service\'s own that no deploy packs, writes over or removes');
console.log('  ok  the deploy: the right files (and the game online with its ws), fit for Windows, the server and a stream; GTA MID is only stopped; no developer on the public server, the game online on; the developer\'s wallet from this game\'s own env file');
