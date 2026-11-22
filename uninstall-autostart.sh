#!/usr/bin/env bash

# MedScript OPD - Autostart Service & Desktop Integration Uninstaller
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE_FILE="$HOME/.config/systemd/user/medscript.service"
AUTOSTART_FILE="$HOME/.config/autostart/medscript.desktop"
APP_FILE="$HOME/.local/share/applications/medscript-opd.desktop"
DESKTOP_SHORTCUT="$HOME/Desktop/MedScript-OPD.desktop"

echo "================================================================="
echo "       MEDSCRIPT OPD - AUTOSTART SERVICE UNINSTALLER"
echo "================================================================="

# Stop service supervisor
if [ -f "$DIR/scripts/medscript-service.sh" ]; then
    bash "$DIR/scripts/medscript-service.sh" stop 2>/dev/null || true
fi

# Stop and disable systemd user service if present
if command -v systemctl &>/dev/null; then
    if systemctl --user is-active --quiet medscript.service 2>/dev/null; then
        echo "Stopping medscript.service..."
        systemctl --user stop medscript.service 2>/dev/null || true
    fi

    if systemctl --user is-enabled --quiet medscript.service 2>/dev/null; then
        echo "Disabling medscript.service..."
        systemctl --user disable medscript.service 2>/dev/null || true
    fi
fi

if [ -f "$SERVICE_FILE" ]; then
    rm -f "$SERVICE_FILE"
    echo "✓ Removed systemd service: $SERVICE_FILE"
fi

if [ -f "$AUTOSTART_FILE" ]; then
    rm -f "$AUTOSTART_FILE"
    echo "✓ Removed XDG autostart entry: $AUTOSTART_FILE"
fi

if [ -f "$APP_FILE" ]; then
    rm -f "$APP_FILE"
    echo "✓ Removed application launcher: $APP_FILE"
fi

if [ -f "$DESKTOP_SHORTCUT" ]; then
    rm -f "$DESKTOP_SHORTCUT"
    echo "✓ Removed desktop shortcut: $DESKTOP_SHORTCUT"
fi

if command -v systemctl &>/dev/null; then
    systemctl --user daemon-reload 2>/dev/null || true
fi

echo "✓ MedScript OPD autostart and desktop entries successfully uninstalled."
echo "================================================================="
