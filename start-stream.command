#!/bin/bash
# The Mac's start-stream.bat: the stream studio (tools/stream/studio.js), the overlay, the owner's page.
cd "$(dirname "$0")" || exit 1
if ! command -v node > /dev/null; then
  echo "Node.js не установлен: скачай LTS с https://nodejs.org, установи и запусти этот файл снова."
  read -r -p "Enter — закрыть окно"
  exit 1
fi
(for _ in $(seq 1 120); do curl -s -o /dev/null http://127.0.0.1:8093/studio && break; sleep 1; done; open http://127.0.0.1:8093/studio) &
node tools/stream/studio.js
