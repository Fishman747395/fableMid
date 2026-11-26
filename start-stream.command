#!/bin/bash
# The Mac's start-stream.bat: the stream studio (tools/stream/studio.js), the overlay, the owner's page.
cd "$(dirname "$0")" || exit 1
(sleep 1 && open http://127.0.0.1:8093/studio) &
node tools/stream/studio.js
