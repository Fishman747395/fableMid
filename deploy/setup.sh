#!/bin/bash
# GtaMidFable on the MID server: runs on the server after deploy.ps1 unpacked the site into /opt/gtamidfable.
# It stands in the place of GTA MID (the owner's decision: gta.mid.now shows this game): the running service `gtamid`
# is stopped, NOTHING of it is deleted (/opt/gtamid with its saves and its settings stays as it is), and this game's
# own service `gtamidfable` (its own system user; serve.js: the site and the game online) listens on the port `gtamid` had, so the
# address Cloudflare already sends there shows this game. MID itself is not touched.
# Until `restore`, do not deploy GTA MID (deploy-gtamid.bat): its service would fight this one for the port.
#
#   bash deploy/setup.sh           take the place of gtamid (the first time), or update this game in that place
#   bash deploy/setup.sh restore   gtamid runs again in its place, this game's service is stopped
set -e
# (STATE and UNITS are other folders only in a dry run of this script with stand-ins for systemctl, ss and curl)
STATE=${STATE:-/opt/gtamidfable}
UNITS=${UNITS:-/etc/systemd/system}
ETC=${ETC:-/etc/gtamidfable} # the developer's wallet, root's alone (dev-gate.js)
ADMIN_FROM=${ADMIN_FROM:-/root/gtamidfable-admin.env} # where deploy.ps1 put it
OLD=gtamid
busy() { ss -ltn 2>/dev/null | grep -q ":$1 "; }

# The service whose place was taken runs again; this game's is stopped.
give_back() {
  [ -s "$STATE/instead" ] || { echo "== место $OLD не занято: возвращать нечего"; return 0; }
  local unit
  unit=$(cat "$STATE/instead")
  systemctl disable --now gtamidfable >/dev/null 2>&1 || true
  systemctl enable --now "$unit" >/dev/null 2>&1
  rm -f "$STATE/instead" "$STATE/port.taken"
  echo "== $unit снова работает на своём месте"
}
# Takes the place of the running service $OLD: remembers its name and its port, stops it. (By the whole name, not by
# how it begins: the server has gtamid and gtamid1.)
take_place() {
  local unit pid port
  unit=$(systemctl list-units --type=service --state=running --no-legend 2>/dev/null | awk '{print $1}' | grep -ixF "$OLD.service" || true)
  if [ -z "$unit" ]; then echo "Работающей службы $OLD на сервере нет: не у кого взять порт." >&2; return 1; fi
  pid=$(systemctl show -p MainPID --value "$unit")
  port=$(ss -ltnp 2>/dev/null | grep "pid=$pid," | grep -oE ':[0-9]+ ' | head -1 | tr -d ': ')
  if [ -z "$port" ]; then echo "Не нашёл, какой порт слушает $unit." >&2; return 1; fi
  echo "$unit" > "$STATE/instead"
  echo "$port" > "$STATE/port.taken"
  systemctl disable --now "$unit" >/dev/null 2>&1
  echo "== $unit остановлена (её файлы, сохранения и настройки не тронуты); игра встаёт на её порт $port"
}

cd "$STATE"
if [ "$1" = restore ]; then give_back; exit 0; fi

echo "== Node.js"
if ! command -v node >/dev/null 2>&1 || [ "$(node -v | cut -c2- | cut -d. -f1)" -lt 20 ]; then
  echo "Нужен Node.js 20 или новее (его ставит MID: сначала выложите MID)." >&2
  exit 1
fi
node -v

echo "== пользователь и права"
id gtamidfable >/dev/null 2>&1 || useradd --system --home "$STATE" --shell /usr/sbin/nologin gtamidfable
# (the service reads the files as gtamidfable; it writes only its players' progress, below, which stays its alone)
find "$STATE" -path "$STATE/data" -prune -o -exec chmod a+rX {} +

echo "== прогресс игроков"
# The players' level and experience online (server/players.js): a folder of the service's own, its alone (it holds
# who they are, as hashes). Made if it is not there; what is in it is never removed or written over by a deploy.
install -d -o gtamidfable -g gtamidfable -m 700 "$STATE/data"
chown -R gtamidfable:gtamidfable "$STATE/data"
chmod -R go-rwx "$STATE/data"
echo "  игроков с сохранённым прогрессом: $(find "$STATE/data" -maxdepth 1 -name '*.json' | wc -l)"

[ -s "$STATE/instead" ] || take_place
PORT=$(cat "$STATE/port.taken")
case "$PORT" in ''|*[!0-9]*) echo "В $STATE/port.taken не номер порта: запустите restore-gtamid.bat и выложите ещё раз." >&2; exit 1 ;; esac
# (the port kept from the first deploy: ours if our service runs, else it must be free now that gtamid is stopped)
if busy "$PORT" && ! systemctl is-active --quiet gtamidfable; then
  echo "Порт $PORT занят другой программой:" >&2
  ss -ltnp | grep ":$PORT " | sed -E 's/[0-9]{1,3}(\.[0-9]{1,3}){3}/<IP>/g' >&2
  give_back
  exit 1
fi

echo "== кошелёк разработчика"
# (the same wallet as GTA MID's, sent by deploy.ps1; never printed: we stream. Not sent: the one kept before stays)
if [ -s "$ADMIN_FROM" ]; then
  mkdir -p "$ETC" && chmod 700 "$ETC"
  install -m 600 "$ADMIN_FROM" "$ETC/admin.env"
  rm -f "$ADMIN_FROM"
  echo "  есть (адрес не показываю)"
else
  echo "  не прислан"
fi

echo "== служба"
# PUBLIC=1: the visitors are strangers, nobody of them is the developer (serve.js: the F8 replay is not for them)
# ONLINE=1: the game online is on here (serve.js isOnline): WebSockets at /ws on the same port, through the same tunnel
# DATA: where the players' progress is kept (serve.js dataDir), the one folder the service may write (ReadWritePaths)
# MAP=island: the game is played on the island (shared/island.js; serve.js mapName names it to the page and the room).
# It is the default too, said here by name; the old world would be MAP=world (the owner's word first: strangers play here)
cat > "$UNITS/gtamidfable.service" <<UNIT
[Unit]
Description=GtaMidFable (serve.js: the site and the game online)
After=network-online.target
Wants=network-online.target

[Service]
User=gtamidfable
WorkingDirectory=$STATE
Environment=PORT=$PORT
Environment=PUBLIC=1
Environment=ONLINE=1
Environment=DATA=$STATE/data
Environment=MAP=island
EnvironmentFile=-$ETC/admin.env
ExecStart=/usr/bin/node serve.js
Restart=always
RestartSec=2
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=$STATE/data
ProtectHome=true
PrivateTmp=true
LimitNOFILE=4096

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable gtamidfable >/dev/null 2>&1
systemctl restart gtamidfable

# (the server builds the island before it listens: 10–30 s on this machine, more as the island grows; wait up to 2 min)
for i in $(seq 1 120); do
  sleep 1
  if curl -fsS -m 3 "http://localhost:$PORT/" >/dev/null 2>&1; then
    echo "== GtaMidFable работает на порту $PORT (только изнутри сервера), на месте службы $(cat "$STATE/instead")"
    echo "== её адрес (gta.mid.now) теперь показывает эту игру. Вернуть как было: restore-gtamid.bat"
    exit 0
  fi
done
echo "Игра не отвечает. Журнал:" >&2
journalctl -u gtamidfable -n 30 --no-pager | sed -E 's/[0-9]{1,3}(\.[0-9]{1,3}){3}/<IP>/g' >&2
give_back # (this game did not come up: the site whose place it took must not stay down for it)
exit 1
