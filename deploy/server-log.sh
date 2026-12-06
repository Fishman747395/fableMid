#!/bin/bash
# GtaMidFable: the game's log on its server, for an agent to read (why the service fell, what failed). Run by
# server-log.command (a double click). It changes nothing on the server: it reads the service's journal and what the
# machine has (cores, memory), and writes them to backups/server-log/ of the game's folder, never to the screen:
# we stream. Every address is masked on the way (the server's own by hide, as deploy.sh does; any other IP, and a long
# base58 word: a wallet or a signature), and the server's name.
set -o pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
cd "$HERE" || exit 1
fail() { printf '\033[31m%s\033[0m\n' "$1"; exit 1; }

HOST_FILE="$HOME/.ssh/mid_deploy_host"
KEY="$HOME/.ssh/mid_deploy"
[ -f "$HOST_FILE" ] || fail "Нет файла ~/.ssh/mid_deploy_host с адресом сервера (README, «Новый сервер»)."
[ -f "$KEY" ] || fail "Нет ключа ~/.ssh/mid_deploy (README, «Новый сервер»)."
IP="$(tr -d ' \t\r\n' < "$HOST_FILE")"
[[ "$IP" =~ ^[0-9a-zA-Z.:-]+$ ]] || fail "В ~/.ssh/mid_deploy_host не адрес сервера."
hide() { local esc="${IP//./\\.}"; sed -e "s/$esc/<SERVER_IP>/g"; }
mask() { sed -E -e 's/[0-9]{1,3}(\.[0-9]{1,3}){3}/<IP>/g' -e 's/[0-9a-fA-F:]*::[0-9a-fA-F:]*/<IP6>/g' -e 's/([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}/<IP6>/g' -e 's/[1-9A-HJ-NP-Za-km-z]{32,88}/***/g'; }
OPTS=(-q -i "$KEY" -o StrictHostKeyChecking=accept-new -o ConnectTimeout=20 -o BatchMode=yes)

SINCE="${1:-6 hours ago}"
mkdir -p backups/server-log || fail "Не удалось сделать папку backups/server-log."
OUT="backups/server-log/server-$(date +%d.%m.%Y_%H.%M).txt"
# (the journal's lines with ISO times, the server's name taken out; the service's restarts and memory; the machine)
REMOTE="H=\$(hostname); journalctl -u gtamidfable --since '$SINCE' --no-pager -o short-iso | sed \"s/ \$H / server /\" | tail -n 3000;
echo '--- service'; systemctl show gtamidfable -p NRestarts -p ExecMainStartTimestamp -p MemoryCurrent -p MemoryPeak -p Result;
echo '--- kernel (out of memory?)'; journalctl -k --since '$SINCE' --no-pager -o short-iso | grep -iE 'oom|killed process' | sed \"s/ \$H / server /\" | tail -n 20;
echo '--- machine'; nproc; free -m; uptime"
ssh "${OPTS[@]}" "root@$IP" "$REMOTE" 2>&1 | hide | mask > "$OUT"
[ $? -eq 0 ] || fail "Не удалось прочитать журнал сервера (вход по ключу?)."
printf '\033[32m%s\033[0m\n' "Журнал сервера сохранён в $OUT ($(wc -l < "$OUT") строк). На экран не вывожу: идёт стрим."
