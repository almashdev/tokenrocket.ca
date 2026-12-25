#!/usr/bin/env bash
# Every check of the CI `check` job that can run on one machine, in the same order. All must pass before a push.
#   DATABASE_URL=postgres://... [WEB_PORT=3105] bash scripts/check-all.sh
set -euo pipefail
cd "$(dirname "$0")/.."
: "${DATABASE_URL:?set DATABASE_URL (a throwaway database: it is reset)}"
step() { echo; echo "== $1"; }
step "text check";        bash scripts/check-text.sh
step "check-in wording"; node node_modules/@almash/kit/bin/check-checkin-wording.mjs
step "learn check";       npm run -s learn:check
step "old features";      npm run -s check:old-features
step "lint";              npm run -s lint
step "types";             npm run -s typecheck
step "migration guard";   node node_modules/@almash/kit/bin/check-migrations.mjs
step "notification registry (REQ-030)"; node node_modules/@almash/kit/bin/check-notification-registry.mjs
step "what each event shows on a phone (REQ-044)"; node node_modules/@almash/kit/bin/notification-map.mjs
step "agents migration (REQ-050)"; node node_modules/@almash/kit/bin/agents-sql.mjs --check
step "unit tests";        npm test 2>&1 | grep -E '^(not ok|# (tests|pass|fail))' ; test "${PIPESTATUS[0]}" = 0
step "store app check";   node apps/tokenrocket/scripts/check-app.mjs
step "database suite";    bash scripts/db-test.sh
step "generated types";   npm run -s db:types && git diff --exit-code src/lib/db/types.ts
step "build";             NEXT_TELEMETRY_DISABLED=1 npm run -s build > ${TMPDIR:-/tmp}/tokenrocket-build.log 2>&1 || { tail -40 ${TMPDIR:-/tmp}/tokenrocket-build.log; exit 1; }
step "smoke, sign-in, contract, SEO audit"; node --experimental-strip-types --no-warnings scripts/smoke.ts | tail -4; test "${PIPESTATUS[0]}" = 0
step "end to end";    if npx playwright --version >/dev/null 2>&1 && ls "${PLAYWRIGHT_BROWSERS_PATH:-$HOME/.cache/ms-playwright}"/chromium* >/dev/null 2>&1; then npm run -s e2e; else echo "skipped: no browser on this machine (tests/e2e runs in CI)"; fi
step "npm audit";         npm audit --omit=dev --audit-level=high
echo; echo "ALL CHECKS PASSED"
