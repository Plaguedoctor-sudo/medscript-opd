#!/usr/bin/env bash

# MedScript OPD - Desktop Application Launcher (Auto-Starts Localhost)
# Ensures background service is up and active, then opens the consultation desk.
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$DIR"

# Include bundled node if present
if [ -x "$DIR/runtime/node/bin/node" ]; then
  export PATH="$DIR/runtime/node/bin:$PATH"
fi

URL="http://localhost:3000"

# 1. Ensure background service is running; auto-start if not responding
if ! curl -k -s -o /dev/null -w "%{http_code}" "$URL" 2>/dev/null | grep -qE "^(200|301|302|307|308)$"; then
  if [ -x "$DIR/scripts/medscript-service.sh" ]; then
    bash "$DIR/scripts/medscript-service.sh" start
  else
    nohup npm run start >/dev/null 2>&1 &
  fi
fi

# 2. Wait up to 10 seconds for HTTP/HTTPS readiness
for i in {1..10}; do
  if curl -k -s -o /dev/null -w "%{http_code}" "$URL" 2>/dev/null | grep -qE "^(200|301|302|307|308)$"; then
    break
  fi
  sleep 1
done

# 3. Launch UI in dedicated app window or default browser
if command -v google-chrome &>/dev/null; then
  exec google-chrome --app="$URL" --ignore-certificate-errors 2>/dev/null || true
elif command -v chromium &>/dev/null; then
  exec chromium --app="$URL" --ignore-certificate-errors 2>/dev/null || true
elif command -v brave-browser &>/dev/null; then
  exec brave-browser --app="$URL" --ignore-certificate-errors 2>/dev/null || true
elif command -v xdg-open &>/dev/null; then
  exec xdg-open "$URL" 2>/dev/null || true
elif command -v open &>/dev/null; then
  exec open "$URL" 2>/dev/null || true
fi
