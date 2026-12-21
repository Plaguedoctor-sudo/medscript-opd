#!/usr/bin/env bash
set -euo pipefail
VAULT_MAPPER="medscript_secure"
MOUNT_POINT="/mnt/medscript-secure"

if [ "$EUID" -ne 0 ]; then
  echo "Please run as root: sudo bash $0"
  exit 1
fi

if mountpoint -q "$MOUNT_POINT"; then
  echo "[+] Unmounting $MOUNT_POINT..."
  umount "$MOUNT_POINT"
fi

if [ -e "/dev/mapper/$VAULT_MAPPER" ]; then
  echo "[+] Closing LUKS container /dev/mapper/$VAULT_MAPPER..."
  cryptsetup close "$VAULT_MAPPER"
fi

echo "[✓] MedScript encrypted vault is LOCKED and completely inaccessible."
