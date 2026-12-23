#!/usr/bin/env bash

# MedScript OPD - Linux & macOS 1-Click Clinic Launcher
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

echo "================================================================="
echo "                MEDSCRIPT OPD - CLINIC EMR LAUNCHER"
echo "================================================================="
echo ""

# 1. Check Node.js (use bundled portable runtime if present)
if [ -x "$DIR/runtime/node/bin/node" ]; then
    export PATH="$DIR/runtime/node/bin:$PATH"
fi

if ! command -v node &> /dev/null; then
    echo "[ERROR] Node.js is not installed."
    echo "Please install Node.js 18+ or 20+ from https://nodejs.org"
    echo "Or run the installer provided in the 'Installers-Prerequisites' folder on this USB."
    exit 1
fi

# 2. Check dependencies
if [ ! -d "node_modules" ]; then
    echo "[INFO] Installing dependencies (first-time run)..."
    npm install
fi

# 3. Initialize empty database schema if missing (never auto-seed demo patients in clinic mode)
if [ ! -f "sqlite.db" ]; then
    echo "[INFO] Initializing clean clinic database schema..."
    if [ -x "$DIR/node_modules/.bin/tsx" ]; then
        "$DIR/node_modules/.bin/tsx" -e "import('./src/db/index.js').then(() => process.exit(0))"
    else
        npx tsx -e "import('./src/db/index.js').then(() => process.exit(0))"
    fi
fi

# 4. Check production build
if [ ! -d ".next" ]; then
    echo "[INFO] Building application for high-speed production..."
    npm run build
fi

# 5. Open browser in standalone app window or default browser
(
    sleep 2
    if command -v google-chrome &> /dev/null; then
        google-chrome --app="https://localhost:3000" &> /dev/null || true
    elif command -v chromium &> /dev/null; then
        chromium --app="https://localhost:3000" &> /dev/null || true
    elif command -v brave-browser &> /dev/null; then
        brave-browser --app="https://localhost:3000" &> /dev/null || true
    elif command -v xdg-open &> /dev/null; then
        xdg-open "https://localhost:3000" &> /dev/null || true
    elif command -v open &> /dev/null; then
        open "https://localhost:3000" &> /dev/null || true
    fi
) &

echo ""
echo "================================================================="
echo " MedScript OPD is LIVE! (HTTPS ONLY)"
echo " Consultation Desk (HTTPS): https://localhost:3000"
echo " Protocol Security:         Plain HTTP is disabled for patient PHI protection"
echo " Press Ctrl+C in this terminal to stop the server."
echo "================================================================="
echo ""

export ENABLE_HTTPS=true
export FORCE_HTTPS=true
npm run start
