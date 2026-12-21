#!/usr/bin/env bash
# Prepare a clean public git history WITHOUT losing the original audit trail.
#
# What it does:
#   1. Creates a private bare mirror of the current repository (full original history).
#   2. Rewrites the working repository to remove the two PKI private-key files from
#      every commit, while keeping all other commits, authors, dates and messages.
#   3. Expires reflogs and prunes dangling objects locally.
#   4. Verifies that no history references the removed files and re-runs gitleaks.
#
# It deliberately does NOT push anything. Review the output, then follow the
# printed force-push commands manually.
#
# Prerequisites:
#   python3 -m pip install --user git-filter-repo
#   (gitleaks optional; set GITLEAKS=/path/to/gitleaks if not on PATH)

set -euo pipefail

REPO="/home/alpha/medscript-opd"
MIRROR="/home/alpha/medscript-opd-private-mirror"
ORIGIN="git@github.com:Plaguedoctor-sudo/medscript-opd.git"
REMOVED_PATHS=(
  "certificates/localhost-key.pem"
  "certificates/medscript-ca.key"
)

cd "$REPO"

echo "== Preflight =="
command -v git-filter-repo >/dev/null 2>&1 || {
  echo "ERROR: git-filter-repo not found. Install with:"
  echo "  python3 -m pip install --user git-filter-repo"
  exit 1
}
if [ -n "$(git status --porcelain)" ]; then
  echo "ERROR: working tree is not clean. Commit or stash changes first."
  exit 1
fi
if [ "$(git branch --show-current)" != "main" ]; then
  echo "ERROR: run this from the main branch."
  exit 1
fi
if [ -e "$MIRROR" ]; then
  echo "ERROR: mirror already exists at $MIRROR. Choose another path or remove it."
  exit 1
fi
for p in "${REMOVED_PATHS[@]}"; do
  echo "  will remove from all commits: $p"
done

echo
echo "== 1. Private mirror backup (full original history) =="
git clone --mirror "$REPO" "$MIRROR"
echo "Backup saved to: $MIRROR"
echo "Keep this mirror private. Consider pushing it to a private remote for off-machine safety."

echo
echo "== 2. Rewrite working history =="
git filter-repo --force --invert-paths \
  --path "${REMOVED_PATHS[0]}" \
  --path "${REMOVED_PATHS[1]}"

# filter-repo removes the origin remote by design; restore it for later force-push.
git remote remove origin 2>/dev/null || true
git remote add origin "$ORIGIN"

echo
echo "== 3. Purge local reflogs and dangling objects =="
git reflog expire --expire=now --all
git gc --prune=now --aggressive

echo
echo "== 4. Verification =="
echo "-- commits still referencing removed paths (expect none): --"
git log --all --oneline -- "${REMOVED_PATHS[@]}" || true
GITLEAKS="${GITLEAKS:-gitleaks}"
if command -v "$GITLEAKS" >/dev/null 2>&1; then
  "$GITLEAKS" git . --log-opts=--all --no-banner --redact
else
  echo "gitleaks not on PATH; verify manually with:"
  echo "  gitleaks git . --log-opts=--all --no-banner --redact"
fi

echo
echo "== Done. Before publishing: =="
echo "  1. Regenerate certificates: bash scripts/generate-ssl.sh"
echo "  2. Re-trust the new CA on every device that trusted the old one."
echo "  3. Force-push rewritten refs (this invalidates collaborators' clones):"
echo "       git push --force --all origin"
echo "       git push --force --tags origin"
echo "  4. Re-create any Dependabot/open PRs against the rewritten branch."
echo "  5. Only then make the repository public and enable code scanning."
