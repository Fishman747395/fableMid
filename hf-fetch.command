#!/bin/bash
# The Mac's hf-fetch.bat: brings what Higgsfield made (tools/hf/manifest.json) into tools/hf/raw and keeps waiting.
cd "$(dirname "$0")" || exit 1
node tools/hf/fetch.mjs --watch
