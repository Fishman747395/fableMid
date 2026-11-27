#!/bin/bash
# The Mac's start.bat: the game's own small server (node serve.js), then the page. The map is the island;
# the old world: start-world.command. A .command file opens in Terminal when double-clicked in Finder.
# Alone: http://localhost:8092   Online, two windows: http://localhost:8092/?online
cd "$(dirname "$0")" || exit 1
if ! command -v node > /dev/null; then
  echo "Node.js не установлен: скачай LTS с https://nodejs.org, установи и запусти этот файл снова."
  read -r -p "Enter — закрыть окно"
  exit 1
fi
# (the page is opened once the server answers: it builds the maps first, which takes seconds)
(for _ in $(seq 1 120); do curl -s -o /dev/null http://localhost:8092/ && break; sleep 1; done; open http://localhost:8092) &
node serve.js
