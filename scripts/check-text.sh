#!/usr/bin/env bash
# The kit's text check (no long dash, no focused test, no obvious secret) over this repo's own files, then
# TokenRocket's own rules in scripts/check-text.extra.sh when that file exists. The kit is checked in its own repo.
set -euo pipefail
cd "$(dirname "$0")/.."
bash node_modules/@almash/kit/bin/check-text.sh
if [ -f scripts/check-text.extra.sh ]; then bash scripts/check-text.extra.sh; fi
echo "TEXT CHECK PASSED"
