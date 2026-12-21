#!/usr/bin/env bash
# ==============================================================================
# MedScript OPD - Native Linux APT/DPKG Privilege-Separated Update Helper
#
# Designed to be invoked either as root, via systemd timer, or via Polkit:
#   pkexec /usr/local/sbin/medscript-linux-updater {check|security-upgrade|upgrade-all}
#   sudo bash scripts/linux-update-helper.sh {check|security-upgrade|upgrade-all|apply-deb|install-automation}
#
# Enforces APT GPG signature verification, pre-upgrade DB snapshots, and
# strict fixed subcommands with zero arbitrary command execution.
# ==============================================================================
set -euo pipefail

export PATH="/usr/sbin:/usr/bin:/sbin:/bin"
export LC_ALL=C
export LANG=C

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEFAULT_APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
APP_DIR="${MEDSCRIPT_APP_DIR:-$DEFAULT_APP_DIR}"
if [ ! -d "$APP_DIR" ] && [ -d "/opt/medscript-opd" ]; then
  APP_DIR="/opt/medscript-opd"
fi

APT_SECURITY_OPTS=(
  "-o" "Acquire::AllowInsecureRepositories=0"
  "-o" "Acquire::AllowDowngradeToInsecureRepositories=0"
  "-o" "APT::Get::AllowUnauthenticated=0"
)

require_root() {
  if [ "${EUID:-$(id -u)}" -ne 0 ]; then
    echo "[ERROR] Administrative privileges (root / pkexec / sudo) required for '$1'." >&2
    exit 1
  fi
}

create_pre_upgrade_snapshot() {
  local db_file="$APP_DIR/sqlite.db"
  local backup_dir="$APP_DIR/backups"
  if [ -f "$db_file" ]; then
    mkdir -p "$backup_dir"
    chmod 700 "$backup_dir" 2>/dev/null || true
    local ts
    ts="$(date -u +%Y-%m-%dT%H-%M-%SZ)"
    local snap="$backup_dir/pre-linux-upgrade-${ts}.db"
    cp "$db_file" "$snap"
    chmod 600 "$snap"
    echo "[SNAPSHOT] Created pre-upgrade safety backup: $snap (chmod 600)"
  fi
}

run_check() {
  if [ "${EUID:-$(id -u)}" -eq 0 ]; then
    echo "$ apt-get update (GPG verification enforced)"
    apt-get "${APT_SECURITY_OPTS[@]}" update
  fi
  echo "$ apt-get -s -o Debug::NoLocking=true dist-upgrade"
  apt-get -s -o Debug::NoLocking=true "${APT_SECURITY_OPTS[@]}" dist-upgrade
  if [ -f /var/run/reboot-required ]; then
    echo "[REBOOT REQUIRED] Kernel or core system update requires reboot:"
    cat /var/run/reboot-required.pkgs 2>/dev/null || true
  fi
}

run_security_upgrade() {
  require_root "security-upgrade"
  create_pre_upgrade_snapshot

  echo "$ apt-get update (GPG verification enforced)"
  apt-get "${APT_SECURITY_OPTS[@]}" update

  if command -v unattended-upgrade >/dev/null 2>&1; then
    echo "$ unattended-upgrade -v"
    unattended-upgrade -v
  elif command -v mintupdate-cli >/dev/null 2>&1; then
    echo "$ mintupdate-cli upgrade -s -y"
    mintupdate-cli upgrade -s -y
  else
    mapfile -t sec_pkgs < <(
      apt-get -s -o Debug::NoLocking=true "${APT_SECURITY_OPTS[@]}" dist-upgrade \
        | awk '/^Inst / && /-security/ { print $2 }' \
        | sort -u
    )
    if [ "${#sec_pkgs[@]}" -eq 0 ]; then
      echo "0 security packages pending upgrade."
      return 0
    fi
    echo "Applying ${#sec_pkgs[@]} security package(s): ${sec_pkgs[*]}"
    DEBIAN_FRONTEND=noninteractive apt-get install -y --only-upgrade "${APT_SECURITY_OPTS[@]}" "${sec_pkgs[@]}"
  fi
}

run_upgrade_all() {
  require_root "upgrade-all"
  create_pre_upgrade_snapshot

  echo "$ apt-get update (GPG verification enforced)"
  apt-get "${APT_SECURITY_OPTS[@]}" update

  echo "$ DEBIAN_FRONTEND=noninteractive apt-get upgrade -y"
  DEBIAN_FRONTEND=noninteractive apt-get upgrade -y "${APT_SECURITY_OPTS[@]}"
}

run_apply_deb() {
  require_root "apply-deb"
  local deb_input="${1:-}"
  local expected_sha="${2:-}"

  if [ -z "$deb_input" ] || [ -z "$expected_sha" ]; then
    echo "[ERROR] Usage: $0 apply-deb <deb-path> <sha256-hex>" >&2
    exit 1
  fi
  if ! [[ "$expected_sha" =~ ^[0-9a-fA-F]{64}$ ]]; then
    echo "[ERROR] Invalid SHA-256 hex digest format." >&2
    exit 1
  fi

  local real_deb
  real_deb="$(realpath -e "$deb_input" 2>/dev/null || true)"
  if [ -z "$real_deb" ] || [[ "$real_deb" != *.deb ]]; then
    echo "[ERROR] Debian package file does not exist or does not end in .deb." >&2
    exit 1
  fi

  local allowed=0
  for base in "/var/lib/medscript/updates" "$APP_DIR/updates" "$APP_DIR/dist"; do
    if [ -d "$base" ]; then
      local real_base
      real_base="$(realpath "$base")"
      if [[ "$real_deb" == "$real_base/"* ]]; then
        allowed=1
        break
      fi
    fi
  done
  if [ "$allowed" -ne 1 ]; then
    echo "[SECURITY ERROR] Refusing .deb outside approved updates/dist directory: $real_deb" >&2
    exit 1
  fi

  local actual_sha
  actual_sha="$(sha256sum "$real_deb" | awk '{print $1}')"
  if [ "${actual_sha,,}" != "${expected_sha,,}" ]; then
    echo "[SECURITY ERROR] SHA-256 mismatch for $real_deb" >&2
    exit 1
  fi

  echo "[VERIFIED] SHA-256 matched for $(basename "$real_deb")"
  dpkg-deb --info "$real_deb"
  create_pre_upgrade_snapshot

  DEBIAN_FRONTEND=noninteractive apt-get install -y "${APT_SECURITY_OPTS[@]}" "$real_deb"

  if systemctl is-active --quiet medscript.service 2>/dev/null; then
    echo "[SERVICE] Restarting medscript.service..."
    systemctl restart medscript.service
  fi
}

install_automation() {
  require_root "install-automation"
  local helper_dest="/usr/local/sbin/medscript-linux-updater"
  local polkit_src="$APP_DIR/packaging/linux/io.github.plaguedoctor_sudo.medscript.updater.policy"
  local polkit_dest="/usr/share/polkit-1/actions/io.github.plaguedoctor_sudo.medscript.updater.policy"
  local svc_src="$APP_DIR/packaging/linux/medscript-auto-update.service"
  local tmr_src="$APP_DIR/packaging/linux/medscript-auto-update.timer"

  install -o root -g root -m 0755 "$APP_DIR/scripts/linux-update-helper.sh" "$helper_dest"
  if [ -f "$polkit_src" ]; then
    install -o root -g root -m 0644 "$polkit_src" "$polkit_dest"
  fi
  if [ -f "$svc_src" ] && [ -f "$tmr_src" ]; then
    install -o root -g root -m 0644 "$svc_src" "/etc/systemd/system/medscript-auto-update.service"
    install -o root -g root -m 0644 "$tmr_src" "/etc/systemd/system/medscript-auto-update.timer"
    systemctl daemon-reload
    systemctl enable --now medscript-auto-update.timer
  fi

  echo "[✓] Installed Polkit updater helper, Polkit policy, and systemd auto-update timer."
}

COMMAND="${1:-check}"
case "$COMMAND" in
  check)
    run_check
    ;;
  security-upgrade)
    run_security_upgrade
    ;;
  upgrade-all)
    run_upgrade_all
    ;;
  apply-deb)
    run_apply_deb "${2:-}" "${3:-}"
    ;;
  install-automation)
    install_automation
    ;;
  *)
    echo "Usage: $0 {check|security-upgrade|upgrade-all|apply-deb <deb-path> <sha256>|install-automation}" >&2
    exit 1
    ;;
esac
