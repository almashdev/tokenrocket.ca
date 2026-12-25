#!/usr/bin/env bash
# After `next build`: the standalone server needs the static files and public folder beside it.
set -euo pipefail
cd "$(dirname "$0")/.."
to="${STANDALONE_DIR:-.next/standalone}"
rm -rf "$to/.next/static" "$to/public"
cp -r .next/static "$to/.next/static"
cp -r public "$to/public"
