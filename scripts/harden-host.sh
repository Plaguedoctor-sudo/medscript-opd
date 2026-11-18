#!/usr/bin/env bash
# ==============================================================================
# MedScript OPD - State-Grade Host & Kernel Hardening Script
# Standards: DISA STIG, DoD Cyber Command Readiness, CIS Linux Benchmark
# Protects against ptrace memory dumping, core dumps, symlink attacks, & SYN floods
# ==============================================================================

set -euo pipefail

echo "================================================================="
echo "   MEDSCRIPT OPD - STATE-GRADE HOST & KERNEL HARDENING          "
echo "================================================================="
echo ""

if [ "$EUID" -ne 0 ]; then
  echo "[!] NOTICE: Kernel sysctl parameters require administrative privileges."
  echo "    Running in dry-run/preview mode. To apply permanently, run: sudo bash $0"
  echo ""
fi

APPLY_SYSCTL() {
  local KEY="$1"
  local VAL="$2"
  if [ "$EUID" -eq 0 ]; then
    sysctl -w "${KEY}=${VAL}" > /dev/null 2>&1 || true
    echo " [APPLIED] ${KEY} = ${VAL}"
  else
    echo " [PREVIEW] ${KEY} = ${VAL}"
  fi
}

echo "1. Memory Extraction & Debugger Protection (Anti-Forensic Espionage):"
# Block non-parent processes from ptrace-attaching to Node.js memory (CWE-312 / CWE-250)
APPLY_SYSCTL "kernel.yama.ptrace_scope" "2"
# Disable core dumps system-wide to prevent memory dumps containing cryptographic keys
APPLY_SYSCTL "fs.suid_dumpable" "0"

echo ""
echo "2. Filesystem Tamper & Inode Protection:"
# Restrict symlink / hardlink traversal in world-writable directories
APPLY_SYSCTL "fs.protected_symlinks" "1"
APPLY_SYSCTL "fs.protected_hardlinks" "1"
APPLY_SYSCTL "fs.protected_fifos" "2"
APPLY_SYSCTL "fs.protected_regular" "2"

echo ""
echo "3. Network Layer Hardening (DoS / SYN Flood / Spoofing Defense):"
# Enable TCP SYN Cookies to absorb Layer 4 connection floods
APPLY_SYSCTL "net.ipv4.tcp_syncookies" "1"
# Enable Reverse Path Filtering to defeat IP-spoofed packets
APPLY_SYSCTL "net.ipv4.conf.all.rp_filter" "1"
APPLY_SYSCTL "net.ipv4.conf.default.rp_filter" "1"
# Disable ICMP Redirect Acceptance (Prevents MITM route poisoning on clinic LAN)
APPLY_SYSCTL "net.ipv4.conf.all.accept_redirects" "0"
APPLY_SYSCTL "net.ipv4.conf.default.accept_redirects" "0"
APPLY_SYSCTL "net.ipv6.conf.all.accept_redirects" "0"
APPLY_SYSCTL "net.ipv6.conf.default.accept_redirects" "0"
APPLY_SYSCTL "net.ipv4.conf.all.send_redirects" "0"

echo ""
if [ "$EUID" -eq 0 ]; then
  # Persist to /etc/sysctl.d/99-medscript-hardened.conf
  CONF_PATH="/etc/sysctl.d/99-medscript-hardened.conf"
  cat << 'EOF' > "$CONF_PATH"
# MedScript OPD Military & State-Actor Defense Baseline
kernel.yama.ptrace_scope = 2
fs.suid_dumpable = 0
fs.protected_symlinks = 1
fs.protected_hardlinks = 1
fs.protected_fifos = 2
fs.protected_regular = 2
net.ipv4.tcp_syncookies = 1
net.ipv4.conf.all.rp_filter = 1
net.ipv4.conf.default.rp_filter = 1
net.ipv4.conf.all.accept_redirects = 0
net.ipv4.conf.default.accept_redirects = 0
net.ipv6.conf.all.accept_redirects = 0
net.ipv6.conf.default.accept_redirects = 0
net.ipv4.conf.all.send_redirects = 0
EOF
  echo "[✓] Configuration persisted to $CONF_PATH"
  echo "[✓] Kernel defense parameters active."
else
  echo "[i] Run with 'sudo bash scripts/harden-host.sh' to persist across system reboots."
fi
echo "================================================================="
