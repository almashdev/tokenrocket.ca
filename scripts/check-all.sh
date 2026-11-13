#!/usr/bin/env bash
# Every check of the CI `check` job that can run on one machine, in the same order. All must pass before a push.
#   DATABASE_URL=postgres://... [WEB_PORT=3105] bash scripts/check-all.sh
set -euo pipefail
cd "$(dirname "$0")/.."
: "${DATABASE_URL:?set DATABASE_URL (a throwaway database: it is reset)}"
step() { echo; echo "== $1"; }
step "text check";        bash packages/kit/bin/check-text.sh
step "lint";              npm run -s lint
step "types";             npm run -s typecheck
step "migration guard";   node packages/kit/bin/check-migrations.mjs
step "unit tests";        npm test 2>&1 | grep -E '^(not ok|# (tests|pass|fail))' ; test "${PIPESTATUS[0]}" = 0
step "database suite";    bash scripts/db-test.sh
step "generated types";   npm run -s db:types && git diff --exit-code src/lib/db/types.ts
step "build";             NEXT_TELEMETRY_DISABLED=1 npx next build > /tmp/tokenrocket-build.log 2>&1 || { tail -40 /tmp/tokenrocket-build.log; exit 1; }
step "smoke, sign-in, contract, SEO audit"; node --experimental-strip-types --no-warnings scripts/smoke.ts | tail -4; test "${PIPESTATUS[0]}" = 0
step "npm audit";         npm audit --omit=dev --audit-level=high
echo; echo "ALL CHECKS PASSED"
