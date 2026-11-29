#!/bin/bash
# The Mac's deploy: GtaMidFable to its own server (deploy/deploy.sh). A double click in Finder runs it.
cd "$(dirname "$0")" || exit 1
bash deploy/deploy.sh
echo
read -r -p "Enter — закрыть окно"
