// What goes to the server, checked without a server:  node tools/deploy-test.js
// The deploy itself is the owner's to run (deploy-gtamidfable.bat): an agent never deploys. This checks what can be
// checked before: the list packed is what the page's server hands out and nothing more, the files are fit to run on
// Windows and on the server and to be shown on a stream, GTA MID's own folder is never deleted, and on the public
// server nobody is the developer.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeveloper } from '../serve.js';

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
// folders the server hands out, the setup; nothing of the tools, the copies, the notes
const list = ps1.match(/\$files = @\(([^)]*)\)/)[1].split(',').map(s => s.trim().replace(/"/g, ''));
for (const f of list) assert.ok(fs.existsSync(path.join(ROOT, f)), `the deploy packs ${f}, which is not there`);
assert.deepEqual([...list].sort(), ['assets', 'client', 'deploy/setup.sh', 'dev-gate.js', 'index.html', 'package.json', 'serve.js', 'shared', 'vendor'], 'the deploy packs another list than the page needs');
const served = text('serve.js').match(/const PUBLIC = \[([^\]]*)\]/)[1].split(',').map(s => s.trim().replace(/['/]/g, ''));
for (const dir of served) assert.ok(list.includes(dir), `the server hands out ${dir}/, the deploy does not pack it`);
// (no secret rides along in a packed folder)
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]));
for (const f of served.flatMap(walk)) assert.ok(!/(^|\/)\.env|\.env$|host\.txt$|\.pem$|\.key$|launch.*\.json$/.test(f), `a secret file would go to the server: ${f}`);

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
// but the developer's wallet (GTA MID's ADMIN_WALLET) is: it rides to the server from GTA MID's env file, root's alone there,
// and is never printed on the way (we stream)
assert.ok(sh.includes('EnvironmentFile=-$ETC/admin.env') && sh.includes('install -m 600 "$ADMIN_FROM" "$ETC/admin.env"') && sh.includes('rm -f "$ADMIN_FROM"'), 'the developer\'s wallet is not kept for the service, root\'s alone');
assert.ok(ps1.includes('GTAMID\\deploy\\gtamid.env') && !/Write-Host[^\n]*\$adm\b/.test(ps1) && !/echo[^\n]*ADMIN/.test(sh), 'the developer\'s wallet may be printed');
assert.ok(isDeveloper({}) === true && isDeveloper({ PUBLIC: '1' }) === false);

console.log('  ok  the deploy: the right files, fit for Windows, the server and a stream; GTA MID is only stopped; no developer on the public server');
