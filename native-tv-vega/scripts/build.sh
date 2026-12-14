#!/bin/bash
# Builds the Vega package outside iCloud (~/Documents makes "name 2" copies inside build folders).
# Usage: scripts/build.sh Debug|Release    Needs Amazon's Vega SDK (`vega --version`).
set -euo pipefail
TYPE="${1:-Debug}"
case "$TYPE" in Debug | Release) ;; *) echo "Use Debug or Release"; exit 1 ;; esac
command -v vega >/dev/null || { echo "Vega SDK not found. See native-tv-vega/README.md."; exit 1; }

SRC="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$HOME/Library/Caches/hightop-native-tv-vega"
VERSION="$(sed -n 's/^export const APP_VERSION = "\(.*\)";$/\1/p' "$SRC/src/config.ts")"
BUILD="$(sed -n 's/^export const BUILD_NUMBER = \([0-9]*\);$/\1/p' "$SRC/src/config.ts")"
[ -n "$VERSION" ] && [ -n "$BUILD" ] || { echo "No version in src/config.ts"; exit 1; }

mkdir -p "$WORK"
rsync -a --delete --exclude node_modules --exclude build --exclude .tmp --exclude '* 2*' "$SRC/" "$WORK/"
cd "$WORK"
npm ci
npm run typecheck
npm run build -- --build-type "$TYPE" --build-version "$VERSION" --build-number "$BUILD" 2>&1 | tee build.log
# A package the SDK can't match is left out of the manifest with only a warning, and the app crashes on launch.
if grep -q "Skipping module lineage" build.log; then
  echo "A package isn't linked: use the SDK's own version range, build suffix included (native-tv-vega/README.md)."
  exit 1
fi
find "$WORK/build" -name '*.vpkg'
