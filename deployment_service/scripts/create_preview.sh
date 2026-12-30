#!/usr/bin/env bash
set -euo pipefail

STORE_KEY="$1"
PREVIEW_HOME="/previews/$STORE_KEY"

if ! id -u "$STORE_KEY" >/dev/null 2>&1; then
  useradd -M -d "$PREVIEW_HOME" -s /bin/bash "$STORE_KEY"
fi

install -d -m 700 -o "$STORE_KEY" -g "$STORE_KEY" "$PREVIEW_HOME"
