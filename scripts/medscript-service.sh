#!/usr/bin/env bash

# MedScript OPD - Persistent Background Service & Supervisor Daemon
# Keeps MedScript OPD running continuously in the background on localhost:3000,
# with automated auto-restart supervision upon unexpected exits or crashes.
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PID_FILE="$DIR/.medscript-service.pid"
LOG_FILE="$DIR/medscript.log"
URL="http://localhost:3000"

# 1. Use bundled portable Node runtime if present
if [ -x "$DIR/runtime/node/bin/node" ]; then
    export PATH="$DIR/runtime/node/bin:$PATH"
fi

NODE_BIN="$(command -v node || echo "")"
NPM_BIN="$(command -v npm || echo "")"

if [ -z "$NODE_BIN" ]; then
    echo "[ERROR] Node.js is required but not found in PATH." >&2
    exit 1
fi

is_server_listening() {
    curl -k -s -o /dev/null -w "%{http_code}" "$URL" 2>/dev/null | grep -qE "^(200|301|302|307|308)$"
}

is_pid_alive() {
    local pid="$1"
    [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null
}

start_service() {
    # Check if already listening
    if is_server_listening; then
        echo "✓ MedScript OPD is already running and answering on $URL"
        return 0
    fi

    # Clean up stale PID file if present
    if [ -f "$PID_FILE" ]; then
        OLD_PID="$(cat "$PID_FILE" 2>/dev/null || echo "")"
        if ! is_pid_alive "$OLD_PID"; then
            rm -f "$PID_FILE"
        fi
    fi

    echo "🚀 Starting MedScript OPD background service..."
    cd "$DIR"

    # Enforce database file permissions before launching
    chmod -f 600 "$DIR"/sqlite.db* 2>/dev/null || true

    # Launch supervisor in background
    (
        while true; do
            cd "$DIR"
            export NODE_ENV=production
            export PORT=3000
            export HOSTNAME=0.0.0.0
            
            # Run server and stream output to log
            "$NODE_BIN" server.js >> "$LOG_FILE" 2>&1
            EXIT_CODE=$?

            # If stopped intentionally (flag file present), break supervisor loop
            if [ -f "$DIR/.medscript-service.stop" ]; then
                rm -f "$DIR/.medscript-service.stop"
                break
            fi

            echo "[$(date '+%Y-%m-%d %H:%M:%S')] MedScript server exited (code: $EXIT_CODE). Auto-restarting in 2s..." >> "$LOG_FILE"
            sleep 2
        done
    ) >/dev/null 2>&1 &
    
    SUPERVISOR_PID=$!
    echo "$SUPERVISOR_PID" > "$PID_FILE"

    # Wait up to 15 seconds for HTTP/HTTPS readiness
    echo -n "Waiting for consultation desk on $URL "
    READY=0
    for i in {1..15}; do
        if is_server_listening; then
            READY=1
            break
        fi
        echo -n "."
        sleep 1
    done
    echo ""

    if [ "$READY" -eq 1 ]; then
        echo "✅ SUCCESS! MedScript OPD is LIVE at $URL (Supervisor PID: $SUPERVISOR_PID)"
    else
        echo "⚠️ Server started but has not responded on $URL yet. Check logs: $LOG_FILE"
    fi
}

stop_service() {
    echo "🛑 Stopping MedScript OPD service..."
    touch "$DIR/.medscript-service.stop"

    if [ -f "$PID_FILE" ]; then
        SUPERVISOR_PID="$(cat "$PID_FILE" 2>/dev/null || echo "")"
        if is_pid_alive "$SUPERVISOR_PID"; then
            kill "$SUPERVISOR_PID" 2>/dev/null || true
        fi
        rm -f "$PID_FILE"
    fi

    # Terminate any remaining server.js processes
    pkill -f "node.*server\.js" 2>/dev/null || true
    sleep 1
    rm -f "$DIR/.medscript-service.stop"

    if ! is_server_listening; then
        echo "✓ MedScript OPD stopped successfully."
    else
        echo "ℹ️ Note: Port 3000 still has an active process; forcing kill..."
        fuser -k 3000/tcp 2>/dev/null || true
    fi
}

status_service() {
    if is_server_listening; then
        SUPERVISOR_PID="$(cat "$PID_FILE" 2>/dev/null || echo "Unknown")"
        echo "✅ MedScript OPD is RUNNING"
        echo " • URL:            $URL"
        echo " • Supervisor PID: $SUPERVISOR_PID"
        echo " • Log File:       $LOG_FILE"
        exit 0
    else
        echo "⚪ MedScript OPD is STOPPED (No response on $URL)"
        if [ -f "$PID_FILE" ]; then
            echo " • Stale PID file exists: $(cat "$PID_FILE")"
        fi
        exit 1
    fi
}

case "${1:-start}" in
    start)
        start_service
        ;;
    stop)
        stop_service
        ;;
    restart)
        stop_service
        sleep 1
        start_service
        ;;
    status)
        status_service
        ;;
    *)
        echo "Usage: $0 {start|stop|restart|status}"
        exit 1
        ;;
esac
