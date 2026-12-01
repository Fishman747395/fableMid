#!/bin/bash
# GtaMidFable on its own server: runs on the server after deploy.sh unpacked the site into /opt/gtamidfable, the first
# time and at every update. The service `gtamidfable` (its own system user; serve.js: the site and the game online)
# listens inside the server only (serve.js: localhost); Cloudflare's tunnel (cloudflared, set up once by hand: README «Новый сервер») brings
# fable.mid.now and gta.mid.now to it, so the server opens no port of the game to the world.
#
#   bash deploy/setup.sh
set -e
# (STATE and UNITS are other folders only in a dry run of this script with stand-ins for systemctl and curl)
STATE=${STATE:-/opt/gtamidfable}
UNITS=${UNITS:-/etc/systemd/system}
ETC=${ETC:-/etc/gtamidfable} # the developer's wallet, root's alone (dev-gate.js)
ADMIN_FROM=${ADMIN_FROM:-/root/gtamidfable-admin.env} # where deploy.sh put it
BOTS_FROM=${BOTS_FROM:-/root/gtamidfable-bots.env} # the bots of the stream (server/bot-guard.js), where deploy.sh put them
PORT=8092       # serve.js's port; the tunnel's routes point at http://localhost:8092
NODE_MAJOR=22   # the Node.js line the game and its tools are run on (CLAUDE.md, «Stack»)
START_WAIT=120  # s: the server builds the island before it listens (10–30 s, more as the island grows)

cd "$STATE"

echo "== Node.js"
# A fresh server has none (Ubuntu's own is too old): the official build from nodejs.org, its checksum checked
if ! command -v node >/dev/null 2>&1 || [ "$(node -v | cut -c2- | cut -d. -f1)" -lt "$NODE_MAJOR" ]; then
  case "$(uname -m)" in x86_64) ARCH=x64 ;; aarch64) ARCH=arm64 ;; *) echo "Нет сборки Node.js для $(uname -m)." >&2; exit 1 ;; esac
  BASE="https://nodejs.org/dist/latest-v$NODE_MAJOR.x"
  TMP=$(mktemp -d)
  curl -fsSL "$BASE/SHASUMS256.txt" -o "$TMP/SUMS"
  PKG=$(grep -oE "node-v[0-9.]+-linux-$ARCH\.tar\.xz" "$TMP/SUMS" | head -1)
  curl -fsSL "$BASE/$PKG" -o "$TMP/$PKG"
  (cd "$TMP" && grep " $PKG\$" SUMS | sha256sum -c --quiet -)
  tar -xJf "$TMP/$PKG" -C /usr/local --strip-components=1
  rm -rf "$TMP"
  hash -r
fi
NODE=$(command -v node)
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

echo "== кошелёк разработчика"
# (sent by deploy.sh, never printed. Not sent: the one kept before stays)
if [ -s "$ADMIN_FROM" ]; then
  mkdir -p "$ETC" && chmod 700 "$ETC"
  install -m 600 "$ADMIN_FROM" "$ETC/admin.env"
  rm -f "$ADMIN_FROM"
  echo "  есть (адрес не показываю)"
else
  echo "  не прислан"
fi

echo "== бот стрима"
# (sent by deploy.sh, never printed. Not sent: the one kept before stays)
if [ -s "$BOTS_FROM" ]; then
  mkdir -p "$ETC" && chmod 700 "$ETC"
  install -m 600 "$BOTS_FROM" "$ETC/bots.env"
  rm -f "$BOTS_FROM"
  echo "  есть (не показываю)"
else
  echo "  не прислан"
fi

echo "== служба"
# PUBLIC=1: the visitors are strangers, nobody of them is the developer (serve.js: the F8 replay is not for them)
# ONLINE=1: the game online is on here (serve.js isOnline): WebSockets at /ws on the same port, through the same tunnel
# DATA: where the players' progress is kept (serve.js dataDir), the one folder the service may write (ReadWritePaths)
# MAP=island: the game is played on the island (shared/island.js; serve.js mapName names it to the page and the room)
# admin.env, bots.env: the developer's wallet (ADMIN_WALLET) and the bots of the stream (BOT_IDS: serve.js botIds)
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
EnvironmentFile=-$ETC/bots.env
ExecStart=$NODE serve.js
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

for _ in $(seq 1 "$START_WAIT"); do
  sleep 1
  if curl -fsS -m 3 "http://localhost:$PORT/" >/dev/null 2>&1; then
    echo "== GtaMidFable работает на порту $PORT (только изнутри сервера)"
    systemctl is-active --quiet cloudflared || echo "!! cloudflared не запущен: снаружи игру не видно (README, «Новый сервер»)"
    exit 0
  fi
done
echo "Игра не отвечает. Журнал:" >&2
journalctl -u gtamidfable -n 30 --no-pager | sed -E 's/[0-9]{1,3}(\.[0-9]{1,3}){3}/<IP>/g' >&2
exit 1
