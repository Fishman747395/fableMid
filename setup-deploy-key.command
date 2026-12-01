#!/bin/bash
# Once on a new Mac: the deploy's key and the server's address (deploy/deploy.sh reads them), and the server told to
# let the key in. A double click in Finder runs it. Both files live outside the game's folder (git never takes them):
# ~/.ssh/mid_deploy, ~/.ssh/mid_deploy_host. Nothing secret is printed, the address neither (a stream).
#   1. the keys tried: this Mac's ~/.ssh/mid_deploy, and the old computer's, if its ~/.ssh came packed as a zip
#      (Downloads, Desktop: *ssh*.zip); the addresses: ~/.ssh/mid_deploy_host, and the servers the old computer knew
#   2. the pair whose server holds the game (/opt/gtamidfable or /opt/gtamid) is kept: the key in ~/.ssh/mid_deploy
#      (a different one that was there is kept beside it as mid_deploy.mac-new), the address in ~/.ssh/mid_deploy_host
#   3. none: a new key (if there is none), the address asked for, the server asked once for root's password
cd "$(dirname "$0")" || exit 1
done_() { echo; read -r -p "Enter — закрыть окно"; exit "$1"; }
mkdir -p ~/.ssh && chmod 700 ~/.ssh
KEY="$HOME/.ssh/mid_deploy" HOST="$HOME/.ssh/mid_deploy_host"
OLD="$(mktemp -d)"
trap 'rm -rf "$OLD"' EXIT
ZIP="$(find "$HOME/Downloads" "$HOME/Desktop" -maxdepth 2 -iname '*ssh*.zip' 2> /dev/null | head -1)"
[ -n "$ZIP" ] && unzip -q -o "$ZIP" -d "$OLD" 2> /dev/null && echo "Нашёл архив старого компьютера: $(basename "$ZIP")"
OLD_KEY="$(find "$OLD" -name mid_deploy -type f 2> /dev/null | head -1)"
[ -n "$OLD_KEY" ] && chmod 600 "$OLD_KEY"
KEYS=() HOSTS=()
[ -f "$KEY" ] && KEYS+=("$KEY")
[ -n "$OLD_KEY" ] && KEYS+=("$OLD_KEY")
[ -s "$HOST" ] && HOSTS+=("$(tr -d ' \t\r\n' < "$HOST")")
for h in $(find "$OLD" -type f -name 'known_hosts*' -exec cat {} + 2> /dev/null | awk '{print $1}' | tr ',' '\n' | sed -e 's/^\[//' -e 's/\]:.*$//' | grep -E '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$' | sort -u); do HOSTS+=("$h"); done
game_at() { ssh -i "$1" -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=8 "root@$2" 'test -d /opt/gtamidfable || test -d /opt/gtamid' 2> /dev/null; }
echo "Пробую ключей: ${#KEYS[@]}, адресов: ${#HOSTS[@]}..."
for k in "${KEYS[@]}"; do
  for h in "${HOSTS[@]}"; do
    game_at "$k" "$h" || continue
    if [ "$k" != "$KEY" ]; then
      [ -f "$KEY" ] && mv -f "$KEY" "$KEY.mac-new" && { [ -f "$KEY.pub" ] && mv -f "$KEY.pub" "$KEY.mac-new.pub"; }
      cp "$k" "$KEY" && chmod 600 "$KEY"
      if [ -f "$k.pub" ]; then cp "$k.pub" "$KEY.pub"; else ssh-keygen -y -f "$KEY" > "$KEY.pub"; fi
      echo "Ключ старого компьютера подошёл: он теперь в ~/.ssh/mid_deploy."
    fi
    printf '%s\n' "$h" > "$HOST"
    printf '\033[32m%s\033[0m\n' "Готово: сервер игры найден и пускает по ключу. Теперь можно запускать deploy-gtamidfable.command."
    done_ 0
  done
done
echo "Ни один ключ не подошёл ни к одному из известных серверов."
# a key of this Mac's own, the address, and root's password once
[ -f "$KEY" ] || { ssh-keygen -q -t ed25519 -f "$KEY" -N "" -C "mac-deploy" && echo "Создан новый ключ: ~/.ssh/mid_deploy"; }
[ -f "$KEY.pub" ] || ssh-keygen -y -f "$KEY" > "$KEY.pub"
read -r -p "Адрес сервера (IP из панели хостинга или письма Bacloud; пусто — выйти): " IP
IP="$(printf '%s' "$IP" | tr -d ' \t\r\n')"
[ -n "$IP" ] || done_ 1
[[ "$IP" =~ ^[0-9a-zA-Z.:-]+$ ]] || { echo "Это не похоже на адрес."; done_ 1; }
printf '%s\n' "$IP" > "$HOST"
hide() { local esc="${IP//./\\.}"; sed -e "s/$esc/<SERVER_IP>/g"; }
echo "Сервер один раз спросит пароль root (при вводе символы не видны — так и должно быть)."
ssh-copy-id -i "$KEY.pub" -o StrictHostKeyChecking=accept-new "root@$IP" 2>&1 | hide
if game_at "$KEY" "$IP"; then printf '\033[32m%s\033[0m\n' "Готово: сервер пускает по ключу. Теперь можно запускать deploy-gtamidfable.command."; done_ 0; fi
pbcopy < "$KEY.pub"
printf '\033[33m%s\033[0m\n' "Не вышло: пароль не подошёл, вход по паролю выключен или по этому адресу нет игры. Открытая половина ключа в буфере обмена."
echo "В панели хостинга открой веб-консоль сервера, войди как root и выполни (вместо КЛЮЧ вставь из буфера):"
echo '  mkdir -p /root/.ssh && echo "КЛЮЧ" >> /root/.ssh/authorized_keys'
echo "Потом запусти этот файл ещё раз."
done_ 1
