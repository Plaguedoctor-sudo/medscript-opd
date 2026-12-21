#!/usr/bin/env bash
# MedScript OPD - Trust Localhost Certificate on Operating System & Browsers
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CERT_DIR="$DIR/certificates"
CA_CERT="$CERT_DIR/MedScript-Clinic-Root-CA.crt"

if [ ! -f "$CA_CERT" ]; then
    echo "⚠️ Root CA certificate not found at $CA_CERT"
    echo "Generating new clinic SSL certificates first..."
    bash "$DIR/scripts/generate-ssl.sh"
fi

echo "================================================================="
echo "   MEDSCRIPT OPD - LOCALHOST & CLINIC ROOT CA TRUST INSTALLER"
echo "================================================================="
echo "• Certificate: $CA_CERT"
echo ""

OS_TYPE="$(uname -s)"

if [ "$OS_TYPE" = "Darwin" ]; then
    echo "🍎 Detected macOS System"
    echo "Adding certificate to System Keychain (requires admin password)..."
    sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain "$CA_CERT"
    echo "✅ macOS System Keychain successfully updated!"
elif [ "$OS_TYPE" = "Linux" ]; then
    echo "🐧 Detected Linux System"
    
    INSTALLED=0

    # 1. Debian / Ubuntu / Mint
    if [ -d "/usr/local/share/ca-certificates" ] && command -v update-ca-certificates &>/dev/null; then
        echo "Installing to /usr/local/share/ca-certificates/medscript-clinic-ca.crt..."
        sudo cp -f "$CA_CERT" /usr/local/share/ca-certificates/medscript-clinic-ca.crt
        sudo update-ca-certificates
        INSTALLED=1
    fi

    # 2. RHEL / CentOS / Fedora / Alma
    if [ -d "/etc/pki/ca-trust/source/anchors" ] && command -v update-ca-trust &>/dev/null; then
        echo "Installing to /etc/pki/ca-trust/source/anchors/..."
        sudo cp -f "$CA_CERT" /etc/pki/ca-trust/source/anchors/medscript-clinic-ca.crt
        sudo update-ca-trust extract
        INSTALLED=1
    fi

    # 3. Arch Linux
    if [ -d "/etc/ca-certificates/trust-source/anchors" ] && command -v trust &>/dev/null; then
        echo "Installing via p11-kit trust anchor..."
        sudo trust anchor "$CA_CERT"
        INSTALLED=1
    fi

    # 4. Chrome / Chromium NSS DB (if user has ~/.pki/nssdb and certutil is installed)
    if [ -d "$HOME/.pki/nssdb" ] && command -v certutil &>/dev/null; then
        echo "Updating Chrome/Chromium NSS database in $HOME/.pki/nssdb..."
        certutil -d "sql:$HOME/.pki/nssdb" -A -t "C,," -n "MedScript Clinic Root CA" -i "$CA_CERT" 2>/dev/null || true
    fi

    if [ "$INSTALLED" -eq 1 ]; then
        echo ""
        echo "✅ System certificate store updated successfully!"
    else
        echo "⚠️ Could not auto-detect distribution certificate directory."
        echo "You can manually trust the certificate using p11-kit:"
        echo "   sudo trust anchor \"$CA_CERT\""
    fi
else
    echo "⚠️ Unsupported OS: $OS_TYPE. For Windows, run trust-certificate.bat as Administrator."
fi

echo ""
echo "================================================================="
echo "💡 INSTANT 10-SECOND BROWSER FIX FOR LOCALHOST:"
echo "• Google Chrome / Edge / Brave:"
echo "  1. Paste this URL in your browser: chrome://flags/#allow-insecure-localhost"
echo "  2. Switch the setting to: ENABLED"
echo "  3. Click 'Relaunch'"
echo "  -> Chrome will now permanently trust https://localhost without any warning!"
echo ""
echo "• Mozilla Firefox:"
echo "  1. Open about:preferences#privacy"
echo "  2. Scroll down to Certificates -> View Certificates -> Authorities tab"
echo "  3. Click 'Import...', select: $CA_CERT"
echo "  4. Check 'Trust this CA to identify websites' -> OK"
echo "================================================================="
