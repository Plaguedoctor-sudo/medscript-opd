#!/usr/bin/env bash

# MedScript OPD - Autostart Service & Desktop Integration Installer
# Installs autostart across Desktop sessions (XDG Autostart for Cinnamon/GNOME/KDE),
# systemd user service, and launches persistent background supervisor.
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
USER_NAME="$(whoami)"

echo "================================================================="
echo "        MEDSCRIPT OPD - AUTOSTART SERVICE INSTALLER"
echo "================================================================="
echo "• Project Directory: $DIR"
echo "• Current User:      $USER_NAME"
echo ""

# 1. Use bundled portable runtime if present
if [ -x "$DIR/runtime/node/bin/node" ]; then
    export PATH="$DIR/runtime/node/bin:$PATH"
fi

# 2. Check Node.js and npm
NODE_BIN="$(command -v node || echo "")"
NPM_BIN="$(command -v npm || echo "")"

if [ -z "$NODE_BIN" ] || [ -z "$NPM_BIN" ]; then
    echo "[ERROR] Node.js and npm are required but were not detected."
    echo "Please install Node.js 20+ from https://nodejs.org or package manager."
    exit 1
fi

NODE_DIR="$(dirname "$NODE_BIN")"
NPM_DIR="$(dirname "$NPM_BIN")"
SERVICE_PATH="$NODE_DIR:$NPM_DIR:$PATH:/usr/local/bin:/usr/bin:/bin"

# 3. Ensure dependencies exist
if [ ! -d "$DIR/node_modules" ]; then
    echo "📦 [1/6] Installing clinic dependencies..."
    cd "$DIR"
    npm install
fi

# 4. Ensure SSL certificates exist
if [ ! -f "$DIR/certificates/localhost.pem" ] || [ ! -f "$DIR/certificates/localhost-key.pem" ]; then
    echo "🔐 [2/6] Generating local clinic SSL/TLS certificates..."
    bash "$DIR/scripts/generate-ssl.sh"
fi

# 5. Ensure clean database schema is initialized (without demo patients)
if [ ! -f "$DIR/sqlite.db" ]; then
    echo "🌱 [3/6] Initializing clean clinic database schema..."
    cd "$DIR"
    if [ -x "$DIR/node_modules/.bin/tsx" ]; then
        "$DIR/node_modules/.bin/tsx" -e "import('./src/db/index.js').then(() => process.exit(0))"
    else
        npx tsx -e "import('./src/db/index.js').then(() => process.exit(0))"
    fi
fi

# 6. Ensure production bundle exists
if [ ! -d "$DIR/.next" ]; then
    echo "📦 [4/6] Building production bundle (one-time setup)..."
    cd "$DIR"
    npm run build
fi

# 7. Enforce secure POSIX file permissions on medical data
echo "🔒 [5/6] Enforcing secure permissions on medical database and backups..."
chmod -f 600 "$DIR"/sqlite.db* 2>/dev/null || true
mkdir -p "$DIR/backups"
chmod -f 700 "$DIR/backups" 2>/dev/null || true
chmod -f 600 "$DIR"/backups/*.db 2>/dev/null || true

# Make helper scripts executable
chmod +x "$DIR/scripts/medscript-service.sh" 2>/dev/null || true
chmod +x "$DIR/scripts/medscript-launcher.sh" 2>/dev/null || true

echo "⚙️ [6/6] Configuring autostart and desktop integrations..."

# 8. Configure XDG Desktop Autostart (~/.config/autostart)
# Supported natively by Cinnamon, GNOME, KDE, XFCE upon desktop login
AUTOSTART_DIR="$HOME/.config/autostart"
AUTOSTART_FILE="$AUTOSTART_DIR/medscript.desktop"

if mkdir -p "$AUTOSTART_DIR" 2>/dev/null; then
    cat <<EOF > "$AUTOSTART_FILE"
[Desktop Entry]
Version=1.0
Type=Application
Name=MedScript OPD Autostart
Comment=Starts MedScript OPD Clinical System in background upon login
Exec=/bin/bash $DIR/scripts/medscript-service.sh start
Terminal=false
Hidden=false
X-GNOME-Autostart-enabled=true
StartupNotify=false
EOF
    chmod +x "$AUTOSTART_FILE" 2>/dev/null || true
    echo "✓ XDG Desktop Autostart registered: $AUTOSTART_FILE"
else
    echo "ℹ️ $AUTOSTART_DIR is read-only or not available. Skipped XDG autostart."
fi

# 9. Configure systemd user service (~/.config/systemd/user)
SERVICE_DIR="$HOME/.config/systemd/user"
SERVICE_FILE="$SERVICE_DIR/medscript.service"
SYSTEMD_ENABLED=0

if mkdir -p "$SERVICE_DIR" 2>/dev/null; then
    cat <<EOF > "$SERVICE_FILE"
[Unit]
Description=MedScript OPD Clinical System
After=network.target

[Service]
Type=simple
WorkingDirectory=$DIR
ExecStart=$DIR/scripts/medscript-service.sh foreground
Restart=always
RestartSec=5
Environment=PATH=$SERVICE_PATH
Environment=NODE_ENV=production
Environment=PORT=3000
Environment=HOSTNAME=0.0.0.0

StandardOutput=journal
StandardError=journal

NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectControlGroups=true
ProtectKernelModules=true

[Install]
WantedBy=default.target
EOF
    echo "✓ Created $SERVICE_FILE"

    if command -v systemctl &>/dev/null; then
        if systemctl --user daemon-reload 2>/dev/null; then
            systemctl --user enable medscript.service 2>/dev/null || true
            SYSTEMD_ENABLED=1
            echo "✓ systemd user service enabled"
        fi
    fi
else
    echo "ℹ️ $SERVICE_DIR is read-only or not available. Systemd service file registration skipped."
fi

# 10. Install Desktop & Application Menu entry
APPS_DIR="$HOME/.local/share/applications"
ICONS_DIR="$HOME/.local/share/icons/hicolor/scalable/apps"

if mkdir -p "$APPS_DIR" "$ICONS_DIR" 2>/dev/null; then
    # Copy Icon
    if [ -f "$DIR/public/icon.svg" ]; then
        cp -f "$DIR/public/icon.svg" "$ICONS_DIR/medscript-opd.svg" 2>/dev/null || true
    elif [ -f "$DIR/packaging/flatpak/io.github.Plaguedoctor_sudo.MedScriptOPD.svg" ]; then
        cp -f "$DIR/packaging/flatpak/io.github.Plaguedoctor_sudo.MedScriptOPD.svg" "$ICONS_DIR/medscript-opd.svg" 2>/dev/null || true
    fi

    # Generate .desktop file
    DESKTOP_TARGET="$APPS_DIR/medscript-opd.desktop"
    cat <<EOF > "$DESKTOP_TARGET"
[Desktop Entry]
Version=1.0
Type=Application
Name=MedScript OPD
GenericName=Prescription & EMR Management System
Comment=Offline-First Outpatient Prescription and Clinical Records System for Doctors
Exec=$DIR/scripts/medscript-launcher.sh
Icon=medscript-opd
Terminal=false
Categories=MedicalSoftware;Office;Database;Healthcare;
Keywords=medical;prescription;opd;clinic;doctor;patient;records;emr;ehr;
StartupNotify=true
StartupWMClass=medscript-opd
MimeType=x-scheme-handler/medscript;
EOF
    chmod +x "$DESKTOP_TARGET" 2>/dev/null || true

    # Add to user's Desktop folder if it exists
    if [ -d "$HOME/Desktop" ] && [ -w "$HOME/Desktop" ]; then
        cp -f "$DESKTOP_TARGET" "$HOME/Desktop/MedScript-OPD.desktop" 2>/dev/null || true
        chmod +x "$HOME/Desktop/MedScript-OPD.desktop" 2>/dev/null || true
        if command -v gio &>/dev/null; then
            gio set "$HOME/Desktop/MedScript-OPD.desktop" metadata::trusted true 2>/dev/null || true
        fi
        echo "✓ Desktop shortcut created on $HOME/Desktop/MedScript-OPD.desktop"
    fi
    echo "✓ Desktop application registered at $DESKTOP_TARGET"
else
    echo "ℹ️ $APPS_DIR is read-only or not available. Desktop shortcut registration skipped."
fi

# Optional: Enable linger so it starts on boot even before graphical login
if command -v loginctl &> /dev/null; then
    loginctl enable-linger "$USER_NAME" 2>/dev/null || true
fi

# 11. Start persistent service now
echo ""
echo "🚀 Starting background service..."
if [ "$SYSTEMD_ENABLED" -eq 1 ] && command -v systemctl &>/dev/null; then
    systemctl --user restart medscript.service
else
    bash "$DIR/scripts/medscript-service.sh" start
fi

# 12. Display summary
LOCAL_IP="localhost"
if command -v hostname &> /dev/null; then
    RESOLVED_IP=$(hostname -I 2>/dev/null | awk '{print $1}')
    if [ -n "$RESOLVED_IP" ]; then
        LOCAL_IP="$RESOLVED_IP"
    fi
fi

echo ""
echo "================================================================="
echo " MedScript OPD is now configured to AUTOSTART on login!"
echo ""
echo " • Local Desk:             http://localhost:3000 (or https://localhost:3000)"
echo " • Other Clinic Devices:   https://${LOCAL_IP}:3000"
if [ -f "$HOME/Desktop/MedScript-OPD.desktop" ]; then
    echo " • Desktop Launcher:       $HOME/Desktop/MedScript-OPD.desktop"
fi
echo ""
echo " Service Management Commands:"
echo "   bash scripts/medscript-service.sh status   # Check service status"
echo "   bash scripts/medscript-service.sh restart  # Restart service"
echo "   bash scripts/medscript-service.sh stop     # Stop service"
echo "   bash uninstall-autostart.sh                # Uninstall autostart"
echo "================================================================="
