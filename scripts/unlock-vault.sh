#!/usr/bin/env bash
set -euo pipefail
VAULT_IMAGE="/var/medscript-vault.img"
VAULT_MAPPER="medscript_secure"
MOUNT_POINT="/mnt/medscript-secure"

if [ "$EUID" -ne 0 ]; then
  echo "Please run as root: sudo bash $0"
  exit 1
fi

if [ ! -e "/dev/mapper/$VAULT_MAPPER" ]; then
  echo "[+] Unlocking MedScript LUKS encrypted vault..."
  cryptsetup open "$VAULT_IMAGE" "$VAULT_MAPPER"
fi

mkdir -p "$MOUNT_POINT"
if ! mountpoint -q "$MOUNT_POINT"; then
  mount "/dev/mapper/$VAULT_MAPPER" "$MOUNT_POINT"
  chown -R medscript:medscript "$MOUNT_POINT"
fi

echo "[✓] MedScript encrypted vault is UNLOCKED and MOUNTED at $MOUNT_POINT."
