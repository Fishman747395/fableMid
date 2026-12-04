#!/bin/bash
# Once, when the game moves to a new server: the players' progress (/opt/gtamidfable/data) from the old server to the
# new one, through this Mac (a copy stays in ~/Documents/fable-backups). Run it BEFORE the first deploy to the new
# server:   bash deploy/move-data.sh
# The old server's address: one line in ~/.ssh/mid_old_host; the new one's: ~/.ssh/mid_deploy_host; the key for both:
# ~/.ssh/mid_deploy. We stream: no address is printed.
set -o pipefail
fail() { printf '\033[31m%s\033[0m\n' "$1" >&2; exit 1; }
KEY="$HOME/.ssh/mid_deploy"
OPTS=(-q -i "$KEY" -o StrictHostKeyChecking=accept-new -o ConnectTimeout=20 -o BatchMode=yes)
read_host() { [ -f "$1" ] || fail "Нет файла ${1/#$HOME/~} с адресом сервера."; tr -d ' \t\r\n' < "$1"; }
OLD="$(read_host "$HOME/.ssh/mid_old_host")" || exit 1
NEW="$(read_host "$HOME/.ssh/mid_deploy_host")" || exit 1
[ "$OLD" != "$NEW" ] || fail "В mid_old_host и mid_deploy_host один и тот же адрес."
hide() { sed -e "s/${OLD//./\\.}/<OLD_IP>/g; s/${NEW//./\\.}/<SERVER_IP>/g"; }
for h in "$OLD" "$NEW"; do ssh "${OPTS[@]}" "root@$h" "echo ok" > /dev/null 2>&1 || fail "Войти по ключу на один из серверов не получилось."; done

# Never over a newer progress: the new server must have none yet
HAS="$(ssh "${OPTS[@]}" "root@$NEW" "find /opt/gtamidfable/data -maxdepth 1 -name '*.json' 2>/dev/null | wc -l" 2>&1 | hide)"
[ "$HAS" = "0" ] || fail "На новом сервере уже есть прогресс игроков ($HAS): переносить поверх него не буду."

echo "Беру прогресс игроков со старого сервера..."
ssh "${OPTS[@]}" "root@$OLD" 'test -d /opt/gtamidfable/data || exit 3; tar --warning=no-file-changed --warning=no-file-removed -czf /root/fable-data-move.tgz -C /opt/gtamidfable data; [ $? -le 1 ]' 2>&1 | hide
case $? in 0) ;; 3) echo "На старом сервере прогресса игроков нет: переносить нечего."; exit 0 ;; *) fail "Не удалось собрать прогресс на старом сервере." ;; esac
mkdir -p "$HOME/Documents/fable-backups" || fail "Не удалось сделать папку ~/Documents/fable-backups."
LOCAL="$HOME/Documents/fable-backups/fable-data-moved-$(date +%d.%m.%Y_%H.%M).tgz"
scp "${OPTS[@]}" "root@$OLD:/root/fable-data-move.tgz" "$LOCAL" 2>&1 | hide || fail "Не удалось скачать прогресс."
ssh "${OPTS[@]}" "root@$OLD" "rm -f /root/fable-data-move.tgz" > /dev/null 2>&1
echo "  копия: ~/Documents/fable-backups/$(basename "$LOCAL") ($(tar -tzf "$LOCAL" | grep -c '^data/[^/]*\.json$') игроков)"

echo "Кладу его на новый сервер..."
scp "${OPTS[@]}" "$LOCAL" "root@$NEW:/root/fable-data-move.tgz" 2>&1 | hide || fail "Не удалось отправить прогресс на новый сервер."
# (the owner and the rights are set by setup.sh at the deploy: the service's user may not be made yet)
ssh "${OPTS[@]}" "root@$NEW" "mkdir -p /opt/gtamidfable && tar -xzf /root/fable-data-move.tgz -C /opt/gtamidfable && rm -f /root/fable-data-move.tgz && chmod 700 /opt/gtamidfable/data" 2>&1 | hide || fail "Не удалось распаковать прогресс на новом сервере."
printf '\033[32m%s\033[0m\n' "  ГОТОВО. Прогресс игроков на новом сервере. Теперь выкладка: deploy-gtamidfable.command."
