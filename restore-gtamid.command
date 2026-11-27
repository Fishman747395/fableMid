#!/bin/bash
# The Mac's restore-gtamid.bat: GTA MID runs again at gta.mid.now; the service of GtaMidFable is stopped (deploy/deploy.sh restore)
cd "$(dirname "$0")" || exit 1
bash deploy/deploy.sh restore
echo
read -r -p "Enter — закрыть окно"
