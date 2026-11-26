#!/bin/bash
# The Mac's start-world.bat: the game on the OLD world (Mid-City, Warsaw, the street's traffic and police).
# Alone: http://localhost:8092   Online, two windows: http://localhost:8092/?online
cd "$(dirname "$0")" || exit 1
(sleep 1 && open http://localhost:8092) &
MAP=world node serve.js
