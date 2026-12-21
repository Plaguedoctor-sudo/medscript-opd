#!/usr/bin/env bash

# MedScript OPD - Clinic Local Area Network (LAN) Launcher
# Allows Tablets & Receptionist PCs to connect over clinic Wi-Fi/Ethernet
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

echo "================================================================="
echo "        MEDSCRIPT OPD - CLINIC MULTI-DEVICE LAN LAUNCHER"
echo "================================================================="
echo ""

# Find Local IP Address
LOCAL_IP="localhost"
if command -v hostname &> /dev/null; then
    LOCAL_IP=$(hostname -I 2>/dev/null | awk '{print $1}' || echo "localhost")
fi

if [ ! -d "node_modules" ]; then
    npm install
fi

if [ ! -d ".next" ]; then
    npm run build
fi

echo ""
echo "================================================================="
echo " MedScript OPD is running in Clinic Multi-Device Mode!"
echo ""
echo " • On this computer:        https://localhost:3000"
echo " • From Receptionist PC:    https://${LOCAL_IP}:3000"
echo " • From Tablet / iPad:      https://${LOCAL_IP}:3000"
echo " • Trust SSL on Devices:    https://${LOCAL_IP}:3000/trust"
echo " • Download Root CA (.crt): https://${LOCAL_IP}:3000/api/ssl/download-ca"
echo ""
echo " Press Ctrl+C in this terminal to stop the server."
echo "================================================================="
echo ""

# Start listening on all network interfaces with HTTPS
npm run start
