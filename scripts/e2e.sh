#!/usr/bin/env bash
# The browser tests at both widths side by side, each on its own stack: database, ports, server copy and files folder.
#   DATABASE_URL=postgres://... npm run e2e                     both widths; the desktop database is <name>_desktop
#   DATABASE_URL=postgres://... npm run e2e -- staff.spec.ts    one plain playwright run with those arguments
set -euo pipefail
cd "$(dirname "$0")/.."
: "${DATABASE_URL:?set DATABASE_URL (a throwaway database: it is reset)}"
if [ $# -gt 0 ]; then exec npx playwright test "$@"; fi

port=${WEB_PORT:-3105} control=${E2E_CONTROL_PORT:-3995}   # the desktop stack takes the next one of each
work=$(mktemp -d); phone='' desktop=''
trap 'kill $phone $desktop 2>/dev/null || true; rm -rf "$work" .next/standalone-desktop' EXIT
mkdir "$work/phone" "$work/desktop"
name=$(node -p 'new URL(process.env.DATABASE_URL).pathname.slice(1)')_desktop
desktop_url=$(NAME="$name" node -p 'const u = new URL(process.env.DATABASE_URL); u.pathname = process.env.NAME; u.href')
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -c "drop database if exists \"$name\" with (force)" -c "create database \"$name\""
# A running server writes its page cache into its own folder, so the second one gets a copy.
rm -rf .next/standalone-desktop; cp -a .next/standalone .next/standalone-desktop

TMPDIR="$work/phone" WEB_PORT=$port E2E_CONTROL_PORT=$control \
  npx playwright test --project phone-375 --output test-results/phone-375 > "$work/phone.log" 2>&1 & phone=$!
# Both stacks create and alter the same database roles: the second starts when the first one answers (or has stopped).
until curl -fs -o /dev/null "http://localhost:$port/api/health" || ! kill -0 "$phone" 2>/dev/null; do sleep 1; done
TMPDIR="$work/desktop" WEB_PORT=$((port + 1)) E2E_CONTROL_PORT=$((control + 1)) DATABASE_URL="$desktop_url" STANDALONE_DIR=.next/standalone-desktop \
  npx playwright test --project desktop-1440 --output test-results/desktop-1440 > "$work/desktop.log" 2>&1 & desktop=$!

failed=0
wait "$phone" || failed=1; phone=''; echo "== phone-375"; cat "$work/phone.log"
wait "$desktop" || failed=1; desktop=''; echo "== desktop-1440"; cat "$work/desktop.log"
exit "$failed"
