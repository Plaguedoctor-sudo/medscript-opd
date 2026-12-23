#!/usr/bin/env bash

# MedScript OPD - Persistent Background Service & Supervisor Daemon
# Keeps MedScript OPD running continuously in the background on localhost:3000,
# with automated auto-restart supervision upon unexpected exits or crashes.
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PID_FILE="$DIR/.medscript-service.pid"
LOG_FILE="$DIR/medscript.log"
URL="http://localhost:3000"

# 1. Select the pinned Node runtime from .nvmrc
PINNED_NODE="$(tr -d '[:space:]' < "$DIR/.nvmrc" 2>/dev/null || true)"
PINNED_NODE_BIN="$HOME/.volta/tools/image/node/${PINNED_NODE}/bin/node"
if [ -n "$PINNED_NODE" ] && [ -x "$PINNED_NODE_BIN" ]; then
    export PATH="$(dirname "$PINNED_NODE_BIN"):$PATH"
elif [ -x "$DIR/runtime/node/bin/node" ] && [ -n "$PINNED_NODE" ]; then
    if "$DIR/runtime/node/bin/node" -v | grep -q "v${PINNED_NODE}"; then
        export PATH="$DIR/runtime/node/bin:$PATH"
    fi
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

KMS_ENV_FILE="$DIR/security/local-kms.env"

# Local development fallback for appliances with no attached hardware KMS device.
# Operator-injected secrets and a connected KMS device always take precedence.
ensure_local_kms_keys() {
    [ "${MEDSCRIPT_HOST_BOUND_KEYS:-}" = "true" ] && return 0
    [ -f "$KMS_ENV_FILE" ] && { chmod 600 "$KMS_ENV_FILE" 2>/dev/null || true; return 0; }
    [ -n "${MEDSCRIPT_KMS_KEY:-}" ] && return 0
    [ -n "${SESSION_SECRET:-}" ] && return 0
    if command -v adb >/dev/null 2>&1 && adb devices 2>/dev/null | grep -q $'\tdevice'; then
        return 0
    fi

    echo "⚠️  No external KMS device detected; provisioning local development keys at $KMS_ENV_FILE" >&2
    mkdir -p "$DIR/security"
    chmod -f 700 "$DIR/security" 2>/dev/null || true
    local session_key phi_key
    session_key="$("$NODE_BIN" -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))")"
    phi_key="$("$NODE_BIN" -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))")"
    ( umask 077
      cat > "$KMS_ENV_FILE" <<EOF
# LOCAL DEVELOPMENT FALLBACK ONLY - not for production appliances.
# Delete this file (or provision a hardware KMS device) to remove these keys.
MEDSCRIPT_KMS_KEY=$session_key
MEDSCRIPT_PHI_KEY=$phi_key
EOF
    )
    chmod -f 600 "$KMS_ENV_FILE" 2>/dev/null || true
}

load_local_kms_keys() {
    if [ -f "$KMS_ENV_FILE" ]; then
        set -a
        # shellcheck disable=SC1090
        . "$KMS_ENV_FILE"
        set +a
    fi
}

start_foreground() {
    cd "$DIR"
    chmod -f 600 "$DIR"/sqlite.db* 2>/dev/null || true

    ensure_local_kms_keys
    load_local_kms_keys

    # Export the full runtime environment BEFORE the fail-closed boot check.
    export NODE_ENV="${NODE_ENV:-development}"
    export PORT=3000
    export HOSTNAME=0.0.0.0
    export PHI_PER_RECORD_DEK=true

    # Fail closed if external KMS/PHI keys are unavailable or invalid
    "$DIR/node_modules/.bin/tsx" scripts/boot-security-check.ts

    # Prevent unbounded log growth from previous restarts
    if [ -f "$LOG_FILE" ] && [ "$(wc -c < "$LOG_FILE" 2>/dev/null || echo 0)" -gt 5242880 ]; then
        : > "$LOG_FILE"
    fi

    # Systemd tracks the foreground node PID directly rather than a detached supervisor PID
    rm -f "$PID_FILE"

    exec "$NODE_BIN" server.js >> "$LOG_FILE" 2>&1
}

start_service() {
    # Check if already listening
    if is_server_listening; then
        echo "✓ MedScript OPD is already running and answering on $URL"
        return 0
    fi

    # If managed by systemd user service, start via systemd so cgroup supervision is preserved
    if command -v systemctl &>/dev/null && systemctl --user is-enabled --quiet medscript.service 2>/dev/null; then
        echo "🚀 Starting MedScript OPD systemd user service..."
        systemctl --user start medscript.service
        for i in {1..15}; do
            if is_server_listening; then
                echo "✅ SUCCESS! MedScript OPD is LIVE at $URL (systemd user service)"
                return 0
            fi
            sleep 1
        done
        echo "⚠️ Systemd service started but has not responded on $URL yet. Check: journalctl --user -u medscript.service"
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
            ensure_local_kms_keys
            load_local_kms_keys
            export NODE_ENV="${NODE_ENV:-development}"
            export PORT=3000
            export HOSTNAME=0.0.0.0
            export PHI_PER_RECORD_DEK=true

            # Fail closed if external KMS/PHI keys are unavailable or invalid
            if ! "$DIR/node_modules/.bin/tsx" scripts/boot-security-check.ts; then
                echo "[$(date '+%Y-%m-%d %H:%M:%S')] Boot security check failed; refusing to start server." >> "$LOG_FILE"
                exit 1
            fi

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

    if command -v systemctl &>/dev/null && systemctl --user is-active --quiet medscript.service 2>/dev/null; then
        systemctl --user stop medscript.service 2>/dev/null || true
    fi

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
        SUPERVISOR_PID="$(cat "$PID_FILE" 2>/dev/null || echo "")"
        if [ -z "$SUPERVISOR_PID" ] && command -v systemctl &>/dev/null; then
            SUPERVISOR_PID="$(systemctl --user show -p MainPID --value medscript.service 2>/dev/null || echo "")"
        fi
        if [ -z "$SUPERVISOR_PID" ] || [ "$SUPERVISOR_PID" = "0" ]; then
            SUPERVISOR_PID="$(pgrep -f "node.*server\.js" 2>/dev/null | head -n 1 || echo "Unknown")"
        fi
        echo "✅ MedScript OPD is RUNNING"
        echo " • URL:            $URL"
        echo " • Service PID:    $SUPERVISOR_PID"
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
    foreground)
        start_foreground
        ;;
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
        echo "Usage: $0 {foreground|start|stop|restart|status}"
        exit 1
        ;;
esac
