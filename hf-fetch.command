#!/bin/bash
# The Mac's hf-fetch.bat: brings what Higgsfield made (tools/hf/manifest.json) into tools/hf/raw and keeps waiting.
cd "$(dirname "$0")" || exit 1
if ! command -v node > /dev/null; then
  echo "Node.js не установлен: скачай LTS с https://nodejs.org, установи и запусти этот файл снова."
  read -r -p "Enter — закрыть окно"
  exit 1
fi
node tools/hf/fetch.mjs --watch
