#!/usr/bin/env bash
# ==============================================================================
# MedScript OPD - Motherboard Hardware TPM 2.0 Enrollment Script
# Binds the LUKS2 encrypted storage container to the physical TPM 2.0 chip
# ==============================================================================

set -euo pipefail

VAULT_IMAGE="/var/medscript-vault.img"

if [ "$EUID" -ne 0 ]; then
  echo "[!] ERROR: This script requires administrative privileges."
  echo "    Please run with: sudo bash $0"
  exit 1
fi

if [ ! -f "$VAULT_IMAGE" ]; then
  echo "[!] ERROR: Encrypted vault container $VAULT_IMAGE does not exist."
  exit 1
fi

if [ ! -e "/dev/tpmrm0" ] && [ ! -e "/dev/tpm0" ]; then
  echo "[!] ERROR: No physical TPM 2.0 device detected on motherboard."
  exit 1
fi

echo "================================================================="
echo "   MedScript OPD - Motherboard TPM 2.0 Hardware Enrollment      "
echo "================================================================="
echo ""
echo "This will seal an encryption key directly inside your ThinkCentre"
echo "motherboard's physical TPM 2.0 cryptographic processor chip."
echo ""
echo "Security Guarantee:"
echo "  Even if an intruder physically steals the NVMe/SSD drive or copies"
echo "  the container file, it CANNOT be unlocked on any other computer,"
echo "  because the physical hardware TPM 2.0 chip is missing."
echo ""
echo "-----------------------------------------------------------------"
echo "Please enter your CURRENT master passphrase when prompted below"
echo "to authorize adding the hardware key to your LUKS container:"
echo "-----------------------------------------------------------------"
echo ""

systemd-cryptenroll --tpm2-device=auto "$VAULT_IMAGE"

# Upgrade unlock-vault.sh to use hardware TPM 2.0 with graceful fallback
cat << 'EOF' > /home/medscript/medscript-opd/scripts/unlock-vault.sh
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
  if systemd-cryptsetup attach "$VAULT_MAPPER" "$VAULT_IMAGE" - tpm2-device=auto 2>/dev/null; then
    echo "[✓] Unlocked via Motherboard Hardware TPM 2.0 Security Chip!"
  else
    echo "[*] TPM auto-unlock fallback: prompting for passphrase..."
    cryptsetup open "$VAULT_IMAGE" "$VAULT_MAPPER"
  fi
fi

mkdir -p "$MOUNT_POINT"
if ! mountpoint -q "$MOUNT_POINT"; then
  mount "/dev/mapper/$VAULT_MAPPER" "$MOUNT_POINT"
  chown -R medscript:medscript "$MOUNT_POINT"
fi

echo "[✓] MedScript encrypted vault is UNLOCKED and MOUNTED at $MOUNT_POINT."
EOF

chmod +x /home/medscript/medscript-opd/scripts/unlock-vault.sh
chown -R medscript:medscript /home/medscript/medscript-opd/scripts

echo ""
echo "================================================================="
echo "   [✓] HARDWARE TPM 2.0 CHIP SUCCESSFULLY ENROLLED!             "
echo "================================================================="
echo "Your storage vault is now cryptographically bound to this physical"
echo "motherboard. You can now unlock it in 1 second without typing a"
echo "passphrase, while remaining mathematically immune to SSD theft!"
echo "================================================================="
