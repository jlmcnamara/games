#!/bin/sh
# Builds the page and lays the game into a checkout of jlmcnamara/games: the playable file, the source beside it,
# and the arcade's WebGL guard. Usage: sh tools/ship.sh /path/to/games
set -e
REPO="${1:?path to the games repo}"; HERE="$(cd "$(dirname "$0")/.." && pwd)"
cd "$HERE" && node build.mjs
mkdir -p "$REPO/beachcombers/source"
cp dist/index.html "$REPO/beachcombers/index.html"
rm -rf "$REPO/beachcombers/source/src" "$REPO/beachcombers/source/tests" "$REPO/beachcombers/source/tools"
cp -r src tests tools build.mjs package.json package-lock.json NOTES.md "$REPO/beachcombers/source/" 2>/dev/null || cp -r src tests tools build.mjs package.json package-lock.json "$REPO/beachcombers/source/"
[ -f README.md ] && cp README.md "$REPO/beachcombers/README.md"
cd "$REPO" && node tools/apply-webgl-guard.mjs && ls -la beachcombers/index.html
