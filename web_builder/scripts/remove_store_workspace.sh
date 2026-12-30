#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -ne 2 ]; then
  echo "Usage: $0 <username> <store_home>" >&2
  exit 1
fi

USERNAME="$1"
STORE_HOME="$2"

# Processes the agent left running would keep writing into the directory.
if STORE_UID="$(id -u "$USERNAME" 2>/dev/null)" && [ "$STORE_UID" -ne 0 ]; then
  for PROC_DIR in /proc/[0-9]*; do
    if [ "$(stat -c %u "$PROC_DIR" 2>/dev/null || true)" = "$STORE_UID" ]; then
      kill -KILL "${PROC_DIR#/proc/}" 2>/dev/null || true
    fi
  done
fi

rm -rf -- "$STORE_HOME"
