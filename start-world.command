#!/bin/bash
# The Mac's start-world.bat: the game on the OLD world (Mid-City, Warsaw, the street's traffic and police).
# Alone: http://localhost:8092   Online, two windows: http://localhost:8092/?online
cd "$(dirname "$0")" || exit 1
if ! command -v node > /dev/null; then
  echo "Node.js не установлен: скачай LTS с https://nodejs.org, установи и запусти этот файл снова."
  read -r -p "Enter — закрыть окно"
  exit 1
fi
(for _ in $(seq 1 120); do curl -s -o /dev/null http://localhost:8092 && break; sleep 1; done; open http://localhost:8092) &
MAP=world node serve.js
