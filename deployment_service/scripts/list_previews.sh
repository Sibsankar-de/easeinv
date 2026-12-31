#!/usr/bin/env bash
set -euo pipefail

shopt -s nullglob
for ROUTE_CONF in /etc/nginx/previews/*.conf; do
  read -r _ UPSTREAM < "$ROUTE_CONF"
  PORT="$(grep -oE '[0-9]+;$' <<< "$UPSTREAM" | tr -d ';')"
  if (exec 3<>"/dev/tcp/127.0.0.1/$PORT") 2>/dev/null; then
    echo "$(basename "$ROUTE_CONF" .conf) $PORT"
  fi
done
