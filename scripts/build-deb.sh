#!/usr/bin/env bash
# ==============================================================================
# MedScript OPD - Native Debian (.deb) Package & Signed Update Manifest Builder
#
# Builds an installable Debian/Ubuntu/Linux Mint .deb package under dist/
# using dpkg-deb, plus SHA256SUMS and an optional local APT Packages index.
# ==============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if ! command -v dpkg-deb >/dev/null 2>&1; then
  echo "[ERROR] dpkg-deb is required to build a Debian .deb package." >&2
  exit 1
fi

VERSION="$(node -p "require('./package.json').version || '1.1.1'")"
ARCH="$(dpkg --print-architecture 2>/dev/null || echo amd64)"
PKG_NAME="medscript-opd"
DIST_DIR="$ROOT_DIR/dist"
DEB_STAGE="$ROOT_DIR/.deb-stage"
PKG_ROOT="$DEB_STAGE/${PKG_NAME}_${VERSION}_${ARCH}"
DEB_OUT="$DIST_DIR/${PKG_NAME}_${VERSION}_${ARCH}.deb"

echo "================================================================="
echo "     MEDSCRIPT OPD - DEBIAN (.DEB) PACKAGE & MANIFEST BUILDER"
echo "================================================================="
echo "Package: $PKG_NAME v$VERSION ($ARCH)"

if [ ! -d ".next/standalone" ]; then
  echo "Building Next.js standalone bundle..."
  npx next build
fi

rm -rf "$DEB_STAGE"
mkdir -p "$DIST_DIR" \
  "$PKG_ROOT/DEBIAN" \
  "$PKG_ROOT/opt/medscript-opd/.next" \
  "$PKG_ROOT/opt/medscript-opd/scripts" \
  "$PKG_ROOT/usr/local/sbin" \
  "$PKG_ROOT/usr/share/polkit-1/actions" \
  "$PKG_ROOT/usr/share/applications" \
  "$PKG_ROOT/etc/systemd/system"

cp -r .next/standalone/* "$PKG_ROOT/opt/medscript-opd/"
cp -r .next/static "$PKG_ROOT/opt/medscript-opd/.next/"
if [ -d "public" ]; then
  cp -r public "$PKG_ROOT/opt/medscript-opd/"
fi
cp "$ROOT_DIR/server.js" "$PKG_ROOT/opt/medscript-opd/server.js"
cp "$ROOT_DIR/scripts/generate-ssl.sh" "$PKG_ROOT/opt/medscript-opd/scripts/" 2>/dev/null || true
cp "$ROOT_DIR/scripts/linux-update-helper.sh" "$PKG_ROOT/usr/local/sbin/medscript-linux-updater"
chmod 0755 "$PKG_ROOT/usr/local/sbin/medscript-linux-updater"

cp "$ROOT_DIR/packaging/linux/io.github.plaguedoctor_sudo.medscript.updater.policy" \
  "$PKG_ROOT/usr/share/polkit-1/actions/io.github.plaguedoctor_sudo.medscript.updater.policy"
cp "$ROOT_DIR/packaging/linux/medscript-opd.desktop" \
  "$PKG_ROOT/usr/share/applications/medscript-opd.desktop"
cp "$ROOT_DIR/packaging/linux/medscript-auto-update.service" \
  "$PKG_ROOT/etc/systemd/system/medscript-auto-update.service"
cp "$ROOT_DIR/packaging/linux/medscript-auto-update.timer" \
  "$PKG_ROOT/etc/systemd/system/medscript-auto-update.timer"

# Remove dev/source artifacts from deb payload
find "$PKG_ROOT/opt/medscript-opd" -type f -name "*.map" -delete
find "$PKG_ROOT/opt/medscript-opd" -type d -name ".git" -exec rm -rf {} + 2>/dev/null || true

INSTALLED_SIZE="$(du -sk "$PKG_ROOT/opt" | awk '{print $1}')"

cat <<EOF > "$PKG_ROOT/DEBIAN/control"
Package: $PKG_NAME
Version: $VERSION
Section: misc
Priority: optional
Architecture: $ARCH
Installed-Size: $INSTALLED_SIZE
Depends: openssl, ca-certificates, libsqlite3-0
Recommends: unattended-upgrades
Maintainer: Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>
Description: Offline-First Outpatient Prescription & Clinical EMR Appliance
 MedScript OPD provides a sovereign HTTPS-only outpatient electronic medical
 records system with tamper-evident digital seals and Linux APT update integration.
EOF

cat <<'EOF' > "$PKG_ROOT/DEBIAN/postinst"
#!/usr/bin/env bash
set -e
mkdir -p /var/lib/medscript /var/lib/medscript/backups /var/lib/medscript/updates
chmod 700 /var/lib/medscript /var/lib/medscript/backups /var/lib/medscript/updates
if command -v systemctl >/dev/null 2>&1 && [ -d /run/systemd/system ]; then
  systemctl daemon-reload || true
fi
EOF
chmod 0755 "$PKG_ROOT/DEBIAN"
chmod 0755 "$PKG_ROOT/DEBIAN/postinst"

dpkg-deb --root-owner-group --build "$PKG_ROOT" "$DEB_OUT"

SHA256="$(sha256sum "$DEB_OUT" | awk '{print $1}')"
SIZE_BYTES="$(wc -c < "$DEB_OUT" | tr -d ' ')"
ISSUED_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
(cd "$DIST_DIR" && sha256sum "$(basename "$DEB_OUT")" > "$(basename "$DEB_OUT").sha256")

cat <<EOF > "${DEB_OUT}.manifest.json"
{
  "format": "medscript-linux-update-v1",
  "packageName": "$PKG_NAME",
  "version": "$VERSION",
  "architecture": "$ARCH",
  "artifactFilename": "$(basename "$DEB_OUT")",
  "sha256": "$SHA256",
  "sizeBytes": $SIZE_BYTES,
  "issuedAt": "$ISSUED_AT"
}
EOF

if command -v apt-ftparchive >/dev/null 2>&1; then
  (cd "$DIST_DIR" && apt-ftparchive packages . > Packages && gzip -kf Packages)
fi

rm -rf "$DEB_STAGE"
echo "✅ Built Debian package: $DEB_OUT"
echo "✅ SHA-256: $SHA256"
