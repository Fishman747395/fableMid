#!/bin/bash
# The bridge to ChatGPT (tools/gpt/bridge.mjs): runs an agent's picture jobs through Codex on this Mac, kept awake
# while the window is open.
cd "$(dirname "$0")" || exit 1
if ! command -v node > /dev/null; then
  echo "Node.js не установлен: скачай LTS с https://nodejs.org, установи и запусти этот файл снова."
  read -r -p "Enter — закрыть окно"
  exit 1
fi
if [ ! -x "$HOME/.codex-cli/node_modules/.bin/codex" ] && ! command -v codex > /dev/null; then
  echo "Codex не установлен. В Терминале: npm install --prefix ~/.codex-cli @openai/codex,"
  echo "потом ~/.codex-cli/node_modules/.bin/codex login, потом запусти этот файл снова."
  read -r -p "Enter — закрыть окно"
  exit 1
fi
# (75: the bridge's file was changed by an agent, the new one is started; any other end closes it)
while :; do
  caffeinate -dis node tools/gpt/bridge.mjs --watch
  [ $? -eq 75 ] || break
done
