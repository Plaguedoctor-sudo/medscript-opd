#!/usr/bin/env bash

# MedScript OPD - Linux System Component Upgrade Wrapper
# Emulates Linux apt-get update & apt-get upgrade workflows for MedScript OPD.
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$DIR"

# Prepend bundled node runtime if present
if [ -x "$DIR/runtime/node/bin/node" ]; then
    export PATH="$DIR/runtime/node/bin:$PATH"
fi

COMMAND="${1:-check}"
TARGET="${2:-}"

case "$COMMAND" in
    check|update)
        node "$DIR/scripts/system-upgrade.js" check
        ;;
    upgrade)
        node "$DIR/scripts/system-upgrade.js" upgrade $TARGET
        ;;
    list)
        node "$DIR/scripts/system-upgrade.js" list
        ;;
    history)
        node "$DIR/scripts/system-upgrade.js" history
        ;;
    *)
        echo "Usage: $0 {check|upgrade [package]|list|history}"
        exit 1
        ;;
esac
