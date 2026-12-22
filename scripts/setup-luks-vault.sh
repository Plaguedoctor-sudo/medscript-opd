#!/usr/bin/env bash
# ==============================================================================
# MedScript OPD - Automated LUKS2 Encrypted Storage Vault Setup
# Grounded in DoD STIG, NIST SP 800-88, and ISO 27799 Healthcare Storage Standards
# ==============================================================================

set -euo pipefail

VAULT_IMAGE="/var/medscript-vault.img"
VAULT_MAPPER="medscript_secure"
MOUNT_POINT="/mnt/medscript-secure"
APP_DIR="/home/medscript/medscript-opd"
APP_USER="medscript"
VAULT_SIZE="20G"

echo "================================================================="
echo "       MedScript OPD - LUKS2 Encrypted Storage Vault Setup       "
echo "================================================================="

# 1. Root verification
if [ "$EUID" -ne 0 ]; then
  echo "[!] ERROR: This script requires administrative privileges."
  echo "    Please run with: sudo bash $0"
  exit 1
fi

# 2. Check cryptsetup
if ! command -v cryptsetup &>/dev/null; then
  echo "[+] Installing cryptsetup..."
  apt-get update && apt-get install -y cryptsetup
fi

# 3. Create raw image container
if [ ! -f "$VAULT_IMAGE" ]; then
  echo "[+] Allocating $VAULT_SIZE encrypted container at $VAULT_IMAGE..."
  fallocate -l "$VAULT_SIZE" "$VAULT_IMAGE"
  chmod 600 "$VAULT_IMAGE"

  echo ""
  echo "-----------------------------------------------------------------"
  echo " [!] MASTER PASSPHRASE CONFIGURATION"
  echo " You will now be prompted by LUKS to format the container."
  echo " 1. Type uppercase 'YES' when prompted."
  echo " 2. Enter a strong, secret encryption passphrase for the clinic."
  echo "-----------------------------------------------------------------"
  echo ""
  cryptsetup luksFormat \
    --type luks2 \
    --cipher aes-xts-plain64 \
    --key-size 512 \
    --hash sha512 \
    --pbkdf argon2id \
    "$VAULT_IMAGE"
else
  echo "[*] Existing vault image detected at $VAULT_IMAGE"
fi

# 4. Open LUKS container
if [ ! -e "/dev/mapper/$VAULT_MAPPER" ]; then
  echo "[+] Unlocking LUKS volume..."
  cryptsetup open "$VAULT_IMAGE" "$VAULT_MAPPER"
else
  echo "[*] Volume /dev/mapper/$VAULT_MAPPER is already unlocked."
fi

# 5. Format filesystem if new
if ! blkid "/dev/mapper/$VAULT_MAPPER" | grep -q "ext4"; then
  echo "[+] Formatting decrypted volume with ext4..."
  mkfs.ext4 -L "MedScriptVault" "/dev/mapper/$VAULT_MAPPER"
fi

# 6. Mount volume
mkdir -p "$MOUNT_POINT"
if ! mountpoint -q "$MOUNT_POINT"; then
  echo "[+] Mounting /dev/mapper/$VAULT_MAPPER at $MOUNT_POINT..."
  mount "/dev/mapper/$VAULT_MAPPER" "$MOUNT_POINT"
fi

chown -R "$APP_USER:$APP_USER" "$MOUNT_POINT"
chmod 700 "$MOUNT_POINT"

# 7. Migrate SQLite database
echo "[+] Checking database migration..."
mkdir -p "$MOUNT_POINT/data"
mkdir -p "$MOUNT_POINT/backups"

# If sqlite.db exists and is NOT already a symlink, migrate it safely
if [ -f "$APP_DIR/sqlite.db" ] && [ ! -L "$APP_DIR/sqlite.db" ]; then
  echo "[+] Migrating live SQLite database to encrypted storage..."
  cp -a "$APP_DIR"/sqlite.db* "$MOUNT_POINT/data/"
  mv "$APP_DIR/sqlite.db" "$APP_DIR/sqlite.db.pre-luks-bak"
  [ -f "$APP_DIR/sqlite.db-wal" ] && mv "$APP_DIR/sqlite.db-wal" "$APP_DIR/sqlite.db-wal.pre-luks-bak" || true
  [ -f "$APP_DIR/sqlite.db-shm" ] && mv "$APP_DIR/sqlite.db-shm" "$APP_DIR/sqlite.db-shm.pre-luks-bak" || true

  ln -s "$MOUNT_POINT/data/sqlite.db" "$APP_DIR/sqlite.db"
  [ -f "$MOUNT_POINT/data/sqlite.db-wal" ] && ln -s "$MOUNT_POINT/data/sqlite.db-wal" "$APP_DIR/sqlite.db-wal" || true
  [ -f "$MOUNT_POINT/data/sqlite.db-shm" ] && ln -s "$MOUNT_POINT/data/sqlite.db-shm" "$APP_DIR/sqlite.db-shm" || true
  echo "[✓] Database linked to encrypted storage."
fi

# If backups directory exists and is NOT a symlink, migrate it
if [ -d "$APP_DIR/backups" ] && [ ! -L "$APP_DIR/backups" ]; then
  echo "[+] Migrating backups directory to encrypted storage..."
  cp -a "$APP_DIR/backups/." "$MOUNT_POINT/backups/"
  mv "$APP_DIR/backups" "$APP_DIR/backups.pre-luks-bak"
  ln -s "$MOUNT_POINT/backups" "$APP_DIR/backups"
  echo "[✓] Backups linked to encrypted storage."
fi

chown -R "$APP_USER:$APP_USER" "$MOUNT_POINT"
chown -h "$APP_USER:$APP_USER" "$APP_DIR"/sqlite.db* "$APP_DIR/backups" || true

# 8. Create Unlock Script
cat << 'EOF' > "$APP_DIR/scripts/unlock-vault.sh"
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
EOF

# 9. Create Lock Script
cat << 'EOF' > "$APP_DIR/scripts/lock-vault.sh"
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
EOF

chmod +x "$APP_DIR/scripts/unlock-vault.sh" "$APP_DIR/scripts/lock-vault.sh"
ln -sf "$APP_DIR/scripts/unlock-vault.sh" "$APP_DIR/unlock-vault.sh"
ln -sf "$APP_DIR/scripts/lock-vault.sh" "$APP_DIR/lock-vault.sh"
chown -h "$APP_USER:$APP_USER" "$APP_DIR/unlock-vault.sh" "$APP_DIR/lock-vault.sh"

echo ""
echo "================================================================="
echo "   [✓] LUKS ENCRYPTED VAULT INSTALLATION COMPLETED SUCCESSFULLY   "
echo "================================================================="
echo "Encrypted Device : /dev/mapper/$VAULT_MAPPER (AES-XTS 512-bit)"
echo "Mount Point      : $MOUNT_POINT"
echo "Database Symlink : $APP_DIR/sqlite.db -> $MOUNT_POINT/data/sqlite.db"
echo "Backups Symlink  : $APP_DIR/backups -> $MOUNT_POINT/backups"
echo ""
echo "Helper Scripts:"
echo "  To Unlock: sudo bash $APP_DIR/unlock-vault.sh"
echo "  To Lock:   sudo bash $APP_DIR/lock-vault.sh"
echo "================================================================="
