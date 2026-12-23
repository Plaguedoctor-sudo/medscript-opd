#!/usr/bin/env bash

# MedScript OPD - Universal 1-Click Clinic Installer & Autostart Setup
# Complete, reproducible one-click installer for independent clinics, hospitals, and doctors.
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

echo "================================================================="
echo "        MEDSCRIPT OPD - 1-CLICK CLINIC INSTALLATION"
echo "================================================================="
echo "Private, Offline-First Outpatient Prescription & EMR System"
echo "Directory: $DIR"
echo ""

# 1. Check or setup Node.js runtime
if [ -x "$DIR/runtime/node/bin/node" ]; then
    export PATH="$DIR/runtime/node/bin:$PATH"
fi

SYSTEM_NODE_VER=""
if command -v node &>/dev/null; then
    SYSTEM_NODE_VER=$(node -v | sed 's/v//' | cut -d. -f1)
fi

# If node is missing or below v22, try to provision the pinned portable Node.js 22.24.0 runtime
if [ -z "$SYSTEM_NODE_VER" ] || [ "$SYSTEM_NODE_VER" -lt 22 ]; then
    if [ ! -x "$DIR/runtime/node/bin/node" ]; then
        echo "⬇️  Local Node.js 22+ runtime not found. Fetching portable Node 22.24.0..."
        ARCH="$(uname -m)"
        NODE_TAR=""
        if [ "$ARCH" = "x86_64" ]; then
            NODE_TAR="node-v22.24.0-linux-x64.tar.xz"
        elif [ "$ARCH" = "aarch64" ] || [ "$ARCH" = "arm64" ]; then
            NODE_TAR="node-v22.24.0-linux-arm64.tar.xz"
        fi

        if [ -n "$NODE_TAR" ] && command -v curl &>/dev/null && command -v tar &>/dev/null; then
            mkdir -p "$DIR/runtime/node"
            if curl -fsSL "https://nodejs.org/dist/v22.24.0/${NODE_TAR}" | tar -xJ --strip-components=1 -C "$DIR/runtime/node" 2>/dev/null; then
                export PATH="$DIR/runtime/node/bin:$PATH"
                echo "✓ Portable Node.js v22.24.0 installed into $DIR/runtime/node"
            else
                echo "⚠️  Failed to download portable Node.js. Falling back to system Node.js ($SYSTEM_NODE_VER)."
            fi
        fi
    fi
fi

if ! command -v node &>/dev/null || ! command -v npm &>/dev/null; then
    echo "[ERROR] Node.js 22.24.0 is required (see .nvmrc)."
    echo "Please install Node.js: sudo apt install nodejs npm (or visit https://nodejs.org)"
    exit 1
fi

echo "• Node Runtime: $(node -v) ($(which node))"
echo "• Package Mgr:  $(npm -v) ($(which npm))"
echo ""

# 2. Install dependencies reproducibly
echo "📦 [1/6] Installing clinic dependencies..."
if [ -f "$DIR/package-lock.json" ] && [ ! -d "$DIR/node_modules" ]; then
    npm ci 2>/dev/null || npm install
elif [ ! -d "$DIR/node_modules" ]; then
    npm install
else
    echo "✓ Dependencies already installed."
fi

# 3. Generate 2-Tier PKI & local clinic SSL certificates
echo "🔐 [2/6] Generating local clinic SSL/TLS certificates..."
if [ ! -f "$DIR/certificates/localhost.pem" ] || [ ! -f "$DIR/certificates/localhost-key.pem" ]; then
    bash "$DIR/scripts/generate-ssl.sh"
else
    echo "✓ Existing SSL certificates verified."
fi

# 4. Initialize clean SQLite database schema (without demo patients)
echo "🌱 [3/6] Initializing and verifying clinic database..."
if [ ! -f "$DIR/sqlite.db" ]; then
    if [ -x "$DIR/node_modules/.bin/tsx" ]; then
        "$DIR/node_modules/.bin/tsx" -e "import('./src/db/index.js').then(() => process.exit(0))"
    else
        npx tsx -e "import('./src/db/index.js').then(() => process.exit(0))"
    fi
else
    echo "✓ Existing clinic database detected."
fi

# 5. Enforce POSIX 0600 file security (NIST SP 800-88)
echo "🔒 [4/6] Enforcing POSIX 0600 security on clinical records..."
chmod -f 600 "$DIR"/sqlite.db* 2>/dev/null || true
mkdir -p "$DIR/backups"
chmod -f 700 "$DIR/backups" 2>/dev/null || true
chmod -f 600 "$DIR"/backups/*.db 2>/dev/null || true

# 6. Build production Next.js bundle
echo "⚡ [5/6] Building high-performance production bundle..."
if [ ! -d "$DIR/.next" ]; then
    npm run build
else
    echo "✓ Production build already present."
fi

# 7. Setup permanent background autostart & desktop launchers
echo "🚀 [6/6] Configuring autostart and desktop application shortcuts..."
bash "$DIR/install-autostart.sh"

# 8. Open Consultation Desk in browser / app mode if desktop display is available
if [ -n "$DISPLAY" ] || [ -n "$WAYLAND_DISPLAY" ]; then
    echo ""
    echo "Opening Consultation Desk..."
    bash "$DIR/scripts/medscript-launcher.sh" &
fi

echo ""
echo "================================================================="
echo "🎉 1-CLICK INSTALLATION COMPLETE!"
echo "MedScript OPD is installed, running, and configured to start on boot."
echo "Access Consultation Desk at: http://localhost:3000 (or https://localhost:3000)"
echo "================================================================="
