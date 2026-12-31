#!/usr/bin/env bash
set -euo pipefail

PORT="$1"
PORT_IN_USE_EXIT_CODE=98
START_TIMEOUT_SECONDS=60

hide_dev_logo() {
  node -e 'fetch(process.argv[1], { method: "POST" }).catch(() => {})' \
    "http://127.0.0.1:$PORT/__nextjs_disable_dev_indicator"
}

is_listening() {
  (exec 3<>"/dev/tcp/127.0.0.1/$PORT") 2>/dev/null
}

if is_listening; then
  exit "$PORT_IN_USE_EXIT_CODE"
fi

cd repository
setsid npm run dev -- --hostname 127.0.0.1 --port "$PORT" \
  >../preview.log 2>&1 </dev/null &
APP_PID=$!

for ((i = 0; i < START_TIMEOUT_SECONDS; i++)); do
  if is_listening; then
    hide_dev_logo
    exit 0
  fi
  if ! kill -0 "$APP_PID" 2>/dev/null; then
    break
  fi
  sleep 1
done

tail -n 50 ../preview.log >&2
exit 1
