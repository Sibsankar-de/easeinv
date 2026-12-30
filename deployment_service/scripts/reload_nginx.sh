#!/usr/bin/env bash
set -euo pipefail

# The reload signal returns while the old workers still serve the previous routes.
WORKER_TITLE="nginx: worker process"
OLD_WORKERS="$(pgrep -d, -f "^$WORKER_TITLE$" || true)"

nginx -s reload

while ps -o args= -p "$OLD_WORKERS" 2>/dev/null | grep -qx "$WORKER_TITLE"; do
  sleep 0.1
done
