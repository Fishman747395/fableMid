#!/bin/bash
# The Mac's start.bat: the game's own small server (node serve.js), then the page. The map is the island;
# the old world: start-world.command. A .command file opens in Terminal when double-clicked in Finder.
# Alone: http://localhost:8092   Online, two windows: http://localhost:8092/?online
cd "$(dirname "$0")" || exit 1
(sleep 1 && open http://localhost:8092) &
node serve.js
