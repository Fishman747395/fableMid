#!/bin/bash
# The game's log on its server, saved for an agent to read (deploy/server-log.sh): nothing on the server changes and
# nothing is shown on the screen. A double click in Finder runs it.
cd "$(dirname "$0")" || exit 1
bash deploy/server-log.sh "$@"
echo
read -r -p "Enter — закрыть окно"
