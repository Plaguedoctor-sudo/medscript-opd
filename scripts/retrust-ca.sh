#!/usr/bin/env bash
# Re-trust the freshly generated MedScript Clinic Root CA on THIS machine.
# Run with sudo:  sudo bash scripts/retrust-ca.sh
#
# This also removes older MedScript CA certificates from the local trust
# stores, because the old CA private key was exposed in git history.

set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CA_CERT="$REPO/public/MedScript-Clinic-Root-CA.crt"
EXPECTED_FP="24:8C:63:E3:85:92:3C:6A:A8:8F:AB:D1:DE:15:23:52:1A:8C:FC:53:2C:05:A6:A5:9E:2D:09:F5:35:EB:3F:E6"
NICKNAME="MedScript Clinic Root CA (2026)"
DEST="/usr/local/share/ca-certificates/medscript-clinic-root-ca.crt"

if [[ $EUID -ne 0 ]]; then
  echo "ERROR: run with sudo (root required to change the system trust store)." >&2
  exit 1
fi

echo "== Verify new CA fingerprint =="
ACTUAL_FP="$(openssl x509 -in "$CA_CERT" -noout -fingerprint -sha256 | cut -d= -f2)"
if [[ "$ACTUAL_FP" != "$EXPECTED_FP" ]]; then
  echo "ERROR: certificate fingerprint mismatch." >&2
  echo "  expected: $EXPECTED_FP"
  echo "  actual:   $ACTUAL_FP"
  exit 1
fi
echo "OK: $ACTUAL_FP"

echo
echo "== Install new CA into the system store =="
# Remove any older MedScript CA files before installing the new one.
find /usr/local/share/ca-certificates -maxdepth 1 -type f -iname '*medscript*' \
  ! -name "$(basename "$DEST")" -print -delete || true
install -o root -g root -m 0644 "$CA_CERT" "$DEST"
update-ca-certificates --fresh

echo
echo "== Browser (NSS) stores =="
if command -v certutil >/dev/null 2>&1; then
  install_nss() {
    local db="$1" user="$2"
    [[ -d "$db" ]] || return 0
    echo "Updating $db ($user)"
    for nick in "MedScript Clinic Root CA" "$NICKNAME"; do
      certutil -d "sql:$db" -D -n "$nick" >/dev/null 2>&1 || true
    done
    certutil -d "sql:$db" -A -t "C,," -n "$NICKNAME" -i "$CA_CERT"
  }
  for db in /home/*/.pki/nssdb; do
    install_nss "$db" "$(basename "$(dirname "$(dirname "$db")")")"
  done
  for db in /home/*/.mozilla/firefox/*.default*; do
    [[ -d "$db" ]] && install_nss "$db" firefox
  done
else
  echo "certutil not installed. To update Chrome/Firefox stores later:"
  echo "  sudo apt install libnss3-tools && sudo bash $0"
fi

echo
echo "== Verify =="
openssl x509 -in /etc/ssl/certs/medscript-clinic-root-ca.pem -noout -fingerprint -sha256 -subject || true

echo
echo "Done on this machine. Remember to remove the OLD MedScript CA from other"
echo "clinic tablets/phones and install the new one from:"
echo "  https://<server-ip>:3000/MedScript-Clinic-Root-CA.crt"
echo
echo "Node.js CLI tools can trust it with:"
echo "  export NODE_EXTRA_CA_CERTS=$CA_CERT"
