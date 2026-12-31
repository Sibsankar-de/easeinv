#!/usr/bin/env bash
set -euo pipefail

STORE_KEY="$1"
ROUTE_CONF="/etc/nginx/previews/$STORE_KEY.conf"

if [ -f "$ROUTE_CONF" ]; then
  rm "$ROUTE_CONF"
  /scripts/reload_nginx.sh
fi

if id -u "$STORE_KEY" >/dev/null 2>&1; then
  while pkill -KILL -u "$STORE_KEY"; do
    sleep 0.1
  done
fi

rm -rf -- "/previews/$STORE_KEY"
