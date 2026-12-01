#!/bin/bash
# GtaMidFable: put the game on its own server from the Mac. Run by deploy-gtamidfable.command (a double click).
# The players' progress on the server is copied to ~/Documents/fable-backups first, then the game's files are sent and
# deploy/setup.sh sets the server up (the first time: Node.js, the user, the service) and restarts the game.
# The server's address is one line in ~/.ssh/mid_deploy_host, the key ~/.ssh/mid_deploy (both outside the game's
# folder: git never takes them; README «Новый сервер»).
# We stream: the address is never printed. Whatever ssh and scp answer goes through hide, which writes <SERVER_IP> for it.
set -o pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
cd "$HERE" || exit 1
fail() { printf '\033[31m%s\033[0m\n' "$1"; exit 1; }
say() { printf '\033[%sm%s\033[0m\n' "$1" "$2"; }
for t in ssh scp tar; do command -v "$t" > /dev/null || fail "На Mac не найдена программа $t."; done

HOST_FILE="$HOME/.ssh/mid_deploy_host"
KEY="$HOME/.ssh/mid_deploy"
[ -f "$HOST_FILE" ] || fail "Нет файла ~/.ssh/mid_deploy_host с адресом сервера (README, «Новый сервер»)."
IP="$(tr -d ' \t\r\n' < "$HOST_FILE")"
[[ "$IP" =~ ^[0-9a-zA-Z.:-]+$ ]] || fail "В ~/.ssh/mid_deploy_host не адрес сервера."
hide() { local esc="${IP//./\\.}"; sed -e "s/$esc/<SERVER_IP>/g"; }
echo "Сервер: адрес из ~/.ssh/mid_deploy_host (не показываю: идёт стрим)"

[ -f "$KEY" ] || fail "Нет ключа ~/.ssh/mid_deploy (README, «Новый сервер»)."
# (accept-new: a new server's key is learned at the first visit, a changed one later is refused)
OPTS=(-q -i "$KEY" -o StrictHostKeyChecking=accept-new -o ConnectTimeout=20 -o BatchMode=yes)
ssh "${OPTS[@]}" "root@$IP" "echo ok" > /dev/null 2>&1 || fail "Войти на сервер по ключу не получилось."

# Before anything changes: a copy of the players' progress (their levels, tasks, what they wear) to this computer.
# A failure here stops the deploy: the players' data come first.
# (tar ends with 1 when a file changed while it read — the server saves every few seconds: the copy is still good)
BK="$HOME/Documents/fable-backups"
mkdir -p "$BK" || fail "Не удалось сделать папку ~/Documents/fable-backups. Выкладка остановлена: на сервере ничего не менялось."
SAVED="$(ssh "${OPTS[@]}" "root@$IP" 'if test -d /opt/gtamidfable/data; then tar --warning=no-file-changed --warning=no-file-removed -czf /root/fable-data-backup.tgz -C /opt/gtamidfable data; [ $? -le 1 ]; else echo none; fi' 2>&1 | hide)"
[ $? -eq 0 ] || fail "Не удалось сделать копию прогресса игроков на сервере. Выкладка остановлена: на сервере ничего не менялось."
if [[ "$SAVED" == *none* ]]; then
  echo "  Прогресса игроков на сервере ещё нет: копировать нечего."
else
  BK_DATA="$BK/fable-data-$(date +%d.%m.%Y_%H.%M).tgz"
  scp "${OPTS[@]}" "root@$IP:/root/fable-data-backup.tgz" "$BK_DATA" 2>&1 | hide
  [ $? -eq 0 ] || fail "Не удалось скачать копию прогресса игроков. Выкладка остановлена: на сервере ничего не менялось."
  ssh "${OPTS[@]}" "root@$IP" "rm -f /root/fable-data-backup.tgz" > /dev/null 2>&1
  say 32 "  Копия прогресса игроков: ~/Documents/fable-backups/$(basename "$BK_DATA")"
fi

echo "Собираю файлы игры..."
# what the page needs and nothing else: the page, its server, its code, three.js, the models and pictures; the game
# online's room (server/) and its one library, ws, as it lies here (no npm on the server) (tools/deploy-test.js checks the list)
[ -f node_modules/ws/package.json ] || fail "Нет node_modules/ws (библиотека онлайна): в папке игры выполните npm ci."
FILES=(index.html serve.js dev-gate.js package.json client shared server node_modules/ws vendor assets deploy/setup.sh)
PACK="${TMPDIR:-/tmp}/gtamidfable-$(date +%d.%m.%Y.%H.%M.%S).tgz"
# (the Mac's tar would add its own hidden ._ files and extended attributes, which the server's tar does not know)
COPYFILE_DISABLE=1 tar --no-xattrs -czf "$PACK" "${FILES[@]}" 2> /dev/null || COPYFILE_DISABLE=1 tar -czf "$PACK" "${FILES[@]}" || fail "Не удалось собрать архив."
echo "Отправляю на сервер ($(du -m "$PACK" | cut -f1) МБ)..."
scp "${OPTS[@]}" "$PACK" "root@$IP:/root/gtamidfable-deploy.tgz" 2>&1 | hide
SENT=$?
rm -f "$PACK"
[ $SENT -eq 0 ] || fail "Не удалось отправить файлы."

# The developer's wallet: the ADMIN_WALLET line of this game's own env file on this computer (deploy/gtamidfable.env,
# never in git: its form is deploy/gtamidfable.env.example), put on the server for this game's service only (setup.sh:
# /etc/gtamidfable/admin.env, root's alone). Without the file the wallet sent before stays on the server.
# We stream: the line is read and sent, never printed.
OWN_ENV="$HERE/deploy/gtamidfable.env"
ADM="$( [ -f "$OWN_ENV" ] && grep -E -m1 '^[[:space:]]*ADMIN_WALLET[[:space:]]*=[[:space:]]*[^[:space:]]' "$OWN_ENV" )"
if [ -n "$ADM" ]; then
  ADM_FILE="${TMPDIR:-/tmp}/gtamidfable-admin.env"
  printf '%s\n' "$(echo "$ADM" | tr -d '\r')" > "$ADM_FILE"
  scp "${OPTS[@]}" "$ADM_FILE" "root@$IP:/root/gtamidfable-admin.env" 2>&1 | hide
  SENT_ADM=$?
  rm -f "$ADM_FILE"
  [ $SENT_ADM -eq 0 ] || fail "Не удалось отправить кошелёк разработчика."
  echo "Кошелёк разработчика отправлен (не показываю: идёт стрим)"
else
  say 33 "Нет deploy/gtamidfable.env со строкой ADMIN_WALLET: на сервере остаётся кошелёк, отправленный раньше (на новом — никакого)."
fi

# The bot of the stream: the BOT_IDS line of the same file (the records its page shows once, ?bot&id: README «Автострим»),
# put on the server for this game's service only (setup.sh: /etc/gtamidfable/bots.env, root's alone), the same way.
# Without the line the bots sent before stay on the server. We stream: read and sent, never printed.
BOTS="$( [ -f "$OWN_ENV" ] && grep -E -m1 '^[[:space:]]*BOT_IDS[[:space:]]*=[[:space:]]*[^[:space:]]' "$OWN_ENV" )"
if [ -n "$BOTS" ]; then
  BOTS_FILE="${TMPDIR:-/tmp}/gtamidfable-bots.env"
  printf '%s\n' "$(echo "$BOTS" | tr -d '\r')" > "$BOTS_FILE"
  scp "${OPTS[@]}" "$BOTS_FILE" "root@$IP:/root/gtamidfable-bots.env" 2>&1 | hide
  SENT_BOTS=$?
  rm -f "$BOTS_FILE"
  [ $SENT_BOTS -eq 0 ] || fail "Не удалось отправить бота стрима."
  echo "Бот стрима отправлен (не показываю: идёт стрим)"
else
  say 33 "Нет строки BOT_IDS в deploy/gtamidfable.env: на сервере остаётся бот, отправленный раньше (на новом — никакого)."
fi

echo "Настраиваю и запускаю..."
# the old files go first (a renamed module must not stay); the players' progress, /opt/gtamidfable/data (server/players.js),
# is neither in this list nor in the pack: a deploy never writes or removes it (tools/deploy-test.js checks it)
REMOTE="mkdir -p /opt/gtamidfable && cd /opt/gtamidfable && rm -rf client shared server node_modules vendor assets deploy index.html serve.js dev-gate.js package.json && tar -xzf /root/gtamidfable-deploy.tgz -C /opt/gtamidfable && rm -f /root/gtamidfable-deploy.tgz && sed -i 's/\r$//' deploy/setup.sh && bash deploy/setup.sh"
ssh "${OPTS[@]}" "root@$IP" "$REMOTE" 2>&1 | hide
[ $? -eq 0 ] || fail "Настройка на сервере завершилась с ошибкой. Пришлите Claude текст выше (адреса в нём уже скрыты)."
echo
say 32 "  ГОТОВО. https://fable.mid.now (и gta.mid.now) показывает игру (разработчик входит кошельком Phantom на стартовом экране)."
say 32 "  Там только онлайн: все, кто заходит, играют вместе (одиночной игры на сервере нет)."
echo "  Обновить игру после правок: запустите deploy-gtamidfable.command ещё раз."
