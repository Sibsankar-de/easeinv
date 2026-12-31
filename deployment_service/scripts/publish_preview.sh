#!/usr/bin/env bash
set -euo pipefail

STORE_KEY="$1"
HOST="$2"
PORT="$3"

echo "$HOST 127.0.0.1:$PORT;" > "/etc/nginx/previews/$STORE_KEY.conf"
/scripts/reload_nginx.sh
