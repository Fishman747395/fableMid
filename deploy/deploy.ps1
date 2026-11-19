# GtaMidFable: выложить игру на сервер MID на место GTA MID (gta.mid.now показывает эту игру). Запускается из
# deploy-gtamidfable.bat; вернуть GTA MID на место: restore-gtamid.bat (-Mode restore).
# Служба gtamid останавливается, но НИЧЕГО её не удаляется: /opt/gtamid с сохранениями игроков и настройками остаётся
# как есть. Перед остановкой копия её папки data скачивается в ..\GTAMID\backups (как при выкладке самой GTA MID).
# Адрес сервера и ключ для входа те же, что у GTA MID: адрес из ..\GTAMID\deploy\host.txt или ..\server\deploy\host.txt,
# ключ ~\.ssh\mid_deploy.
# МЫ СТРИМИМ: адрес сервера нигде не печатается. Всё, что отвечают ssh и scp, идёт через Hide, который заменяет адрес на <SERVER_IP>.
param([string]$Mode = "")
$ErrorActionPreference = "Continue"
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
$here = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)   # ...\GtaMidFable
$up = Split-Path -Parent $here                                                 # the folder GTAMID and MID (server) lie in too
Set-Location $here
function Fail($m) { Write-Host $m -ForegroundColor Red; exit 1 }
foreach ($t in "ssh", "scp", "tar") { if (-not (Get-Command $t -ErrorAction SilentlyContinue)) { Fail "В Windows не найдена программа $t." } }

# the same two places GTA MID's own deploy looks in, in the same order
$own = Join-Path $up "GTAMID\deploy\host.txt"
$mid = Join-Path $up "server\deploy\host.txt"
$hostFile = if (Test-Path $own) { $own } elseif (Test-Path $mid) { $mid } else { $null }
if (-not $hostFile) { Fail "Не нашёл адрес сервера: нет ни ..\GTAMID\deploy\host.txt, ни ..\server\deploy\host.txt." }
$ip = (Get-Content $hostFile -Raw).Trim()
if ($ip -notmatch '^[0-9a-zA-Z\.\-:]+$') { Fail "В host.txt не адрес сервера." }
function Hide { process { ("$_" -replace [regex]::Escape($ip), "<SERVER_IP>") } }
Write-Host "Сервер: адрес из host.txt (не показываю: идёт стрим)"

$key = Join-Path (Join-Path $env:USERPROFILE ".ssh") "mid_deploy"
if (-not (Test-Path $key)) { Fail "Нет ключа ~\.ssh\mid_deploy. Его создаёт выкладка GTA MID (deploy-gtamid.bat)." }
$opts = @("-q", "-i", $key, "-o", "StrictHostKeyChecking=accept-new", "-o", "ConnectTimeout=20", "-o", "BatchMode=yes")
& ssh @opts "root@$ip" "echo ok" 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { Fail "Войти на сервер по ключу не получилось." }

if ($Mode -eq "restore") {
  Write-Host "Возвращаю GTA MID на её место..."
  & ssh @opts "root@$ip" "test -f /opt/gtamidfable/deploy/setup.sh && bash /opt/gtamidfable/deploy/setup.sh restore" 2>&1 | Hide
  if ($LASTEXITCODE -ne 0) { Fail "Вернуть не получилось. Пришлите Claude текст выше (адреса в нём уже скрыты)." }
  Write-Host ""
  Write-Host "  ГОТОВО. GTA MID снова на своём месте (https://gta.mid.now), служба GtaMidFable остановлена." -ForegroundColor Green
  exit 0
}

# Before GTA MID is stopped: a copy of its whole data folder (the players' saves, the wallets, the economy) to this
# computer, where GTA MID's own deploy keeps them. A failure here stops the deploy: the players' data come first.
# (tar ends with 1 when a file changed while it read — the server saves every 30 s: the copy is still good)
$bk = Join-Path $up "GTAMID\backups"
if (Test-Path $bk) {
  $bkData = Join-Path $bk ("gtamid-data-" + (Get-Date -Format "dd.MM.yyyy_HH.mm") + ".tgz")
  & ssh @opts "root@$ip" 'if test -d /opt/gtamid/data; then tar --warning=no-file-changed --warning=no-file-removed -czf /root/gtamid-data-backup.tgz -C /opt/gtamid data; [ $? -le 1 ]; else echo none; fi' 2>&1 | Hide | Tee-Object -Variable saved | Out-Null
  if ($LASTEXITCODE -ne 0) { Fail "Не удалось сделать копию сохранений GTA MID на сервере. Выкладка остановлена: GTA MID работает как прежде." }
  if ("$saved" -match "none") { Write-Host "  Папки data у GTA MID на сервере нет: копировать нечего." }
  else {
    & scp @opts "root@${ip}:/root/gtamid-data-backup.tgz" $bkData 2>&1 | Hide
    if ($LASTEXITCODE -ne 0) { Fail "Не удалось скачать копию сохранений GTA MID. Выкладка остановлена: GTA MID работает как прежде." }
    & ssh @opts "root@$ip" "rm -f /root/gtamid-data-backup.tgz" 2>$null | Out-Null
    Write-Host "  Копия сохранений GTA MID: ..\GTAMID\backups\$(Split-Path -Leaf $bkData)" -ForegroundColor Green
  }
} else { Write-Host "  Папки ..\GTAMID\backups нет: копию сохранений GTA MID не скачиваю (на сервере они остаются нетронутыми)." -ForegroundColor Yellow }

Write-Host "Собираю файлы игры..."
# what the page needs and nothing else: the page, its server, its code, three.js, the models and pictures; the game
# online's room (server\) and its one library, ws, as it lies here (no npm on the server) (tools\deploy-test.js checks the list)
if (-not (Test-Path (Join-Path $here "node_modules\ws\package.json"))) { Fail "Нет node_modules\ws (библиотека онлайна): в папке игры выполните npm install." }
$files = @("index.html", "serve.js", "dev-gate.js", "package.json", "client", "shared", "server", "node_modules/ws", "vendor", "assets", "deploy/setup.sh")
$pack = Join-Path $env:TEMP ("gtamidfable-" + (Get-Date -Format "dd.MM.yyyy.HH.mm.ss") + ".tgz")
& tar -czf $pack -C $here @files
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $pack)) { Fail "Не удалось собрать архив." }
Write-Host "Отправляю на сервер ($([math]::Round((Get-Item $pack).Length/1MB,1)) МБ)..."
& scp @opts $pack "root@${ip}:/root/gtamidfable-deploy.tgz" 2>&1 | Hide
$sent = $LASTEXITCODE
Remove-Item $pack -Force -ErrorAction SilentlyContinue
if ($sent -ne 0) { Fail "Не удалось отправить файлы." }

# The developer's wallet: the ADMIN_WALLET line of this game's own env file on this computer (deploy\gtamidfable.env,
# never in git: its form is deploy\gtamidfable.env.example), put on the server for this game's service only (setup.sh:
# /etc/gtamidfable/admin.env, root's alone). The developer signs in with it on the start screen (dev-gate.js). Where that
# file is not made yet, GTA MID's env file gives the line (the wallet is the same), and the deploy says so.
# WE STREAM: the line is read and sent, never printed.
function WalletLine($f) { if (Test-Path $f) { Get-Content $f | Where-Object { $_ -match '^\s*ADMIN_WALLET\s*=\s*\S' } | Select-Object -First 1 } }
$ownEnv = Join-Path $here "deploy\gtamidfable.env"
$gmEnv = Join-Path $up "GTAMID\deploy\gtamid.env"
$adm = WalletLine $ownEnv
if (-not $adm) {
  $adm = WalletLine $gmEnv
  if ($adm) { Write-Host "Нет deploy\gtamidfable.env со строкой ADMIN_WALLET: кошелёк разработчика взят из ..\GTAMID\deploy\gtamid.env. Сделайте свой файл: скопируйте deploy\gtamidfable.env.example в deploy\gtamidfable.env и перенесите туда строку ADMIN_WALLET." -ForegroundColor Yellow }
}
if ($adm) {
  $admFile = Join-Path $env:TEMP "gtamidfable-admin.env"
  [IO.File]::WriteAllText($admFile, ($adm.Trim() + "`n"))
  & scp @opts $admFile "root@${ip}:/root/gtamidfable-admin.env" 2>&1 | Hide
  $sentAdm = $LASTEXITCODE
  Remove-Item $admFile -Force -ErrorAction SilentlyContinue
  if ($sentAdm -ne 0) { Fail "Не удалось отправить кошелёк разработчика." }
  Write-Host "Кошелёк разработчика отправлен (не показываю: идёт стрим)"
} else {
  Write-Host "Ни в deploy\gtamidfable.env, ни в ..\GTAMID\deploy\gtamid.env нет ADMIN_WALLET: режим разработчика на сервере не включится (прежний кошелёк, если был, остаётся)." -ForegroundColor Yellow
}

Write-Host "Настраиваю и запускаю..."
# the old files go first (a renamed module must not stay); the players' progress, /opt/gtamidfable/data (server\players.js),
# is neither in this list nor in the pack: a deploy never writes or removes it (tools\deploy-test.js checks it)
$remote = "mkdir -p /opt/gtamidfable && cd /opt/gtamidfable && rm -rf client shared server node_modules vendor assets deploy index.html serve.js dev-gate.js package.json && tar -xzf /root/gtamidfable-deploy.tgz -C /opt/gtamidfable && rm -f /root/gtamidfable-deploy.tgz && sed -i 's/\r$//' deploy/setup.sh && bash deploy/setup.sh"
& ssh @opts "root@$ip" $remote 2>&1 | Hide
if ($LASTEXITCODE -ne 0) { Fail "Настройка на сервере завершилась с ошибкой. Пришлите Claude текст выше (адреса в нём уже скрыты)." }
Write-Host ""
Write-Host "  ГОТОВО. https://fable.mid.now (и gta.mid.now) показывает Fable (разработчик входит кошельком Phantom на стартовом экране)." -ForegroundColor Green
Write-Host "  Там только онлайн: все, кто заходит, играют вместе (одиночной игры на сервере нет)." -ForegroundColor Green
Write-Host "  GTA MID остановлена, её файлы, сохранения и настройки на сервере не тронуты. Вернуть её: restore-gtamid.bat." -ForegroundColor Yellow
Write-Host "  До возврата НЕ запускайте deploy-gtamid.bat в папке GTAMID: две службы не поделят один порт." -ForegroundColor Yellow
Write-Host "  Обновить игру после правок: запустите этот файл ещё раз."
