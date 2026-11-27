#!/bin/bash
# The Mac's deploy-gtamidfable.bat: GtaMidFable to the server, in the place of GTA MID (deploy/deploy.sh).
# GTA MID is stopped, nothing of it is deleted. Back: restore-gtamid.command
cd "$(dirname "$0")" || exit 1
bash deploy/deploy.sh
echo
read -r -p "Enter — закрыть окно"
