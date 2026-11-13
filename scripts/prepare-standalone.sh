#!/usr/bin/env bash
# After `next build`: the standalone server needs the static files and public folder beside it.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf .next/standalone/.next/static .next/standalone/public
cp -r .next/static .next/standalone/.next/static
cp -r public .next/standalone/public
