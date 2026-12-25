#!/usr/bin/env bash
# The database suite: a fresh database from the migrations, then every db/tests/*.sql. Fails on any failed assertion.
set -euo pipefail
: "${DATABASE_URL:?set DATABASE_URL}"
cd "$(dirname "$0")/.."
RESET=1 bash scripts/db-migrate.sh > /dev/null
# psql's own error lines can carry table values (DETAIL, literal): the log shows them hidden (scripts/mask-sql-errors.sed).
psql() { command psql "$@" 2> >(sed -E -f "$(dirname "${BASH_SOURCE[0]}")/mask-sql-errors.sed" >&2); }
P=(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q)
"${P[@]}" -f node_modules/@almash/kit/src/sql/test-helpers.sql
# tests that switch to a browser or server role call the helpers too (as every other build)
"${P[@]}" -c "grant usage on schema test to anon, authenticated, service_role" -c "grant execute on all functions in schema test to anon, authenticated, service_role"
lost=0      # failures inside a block that a test rolls back are not in test.results: they are counted from the warnings
stopped=0   # a file that stops half way is a failure too: its last assertions never ran
for f in db/tests/*.sql; do "${P[@]}" -o /dev/null -f "$f" > "${TMPDIR:-/tmp}/db-test.out" 2>&1 || { echo "STOPPED $f"; stopped=$((stopped + 1)); }; grep -v "WARNING:  FAIL" "${TMPDIR:-/tmp}/db-test.out" || true
  lost=$((lost + $(grep -c "WARNING:  FAIL" "${TMPDIR:-/tmp}/db-test.out" || true))); grep "WARNING:  FAIL" "${TMPDIR:-/tmp}/db-test.out" || true; done
total=$(psql "$DATABASE_URL" -tAc "select count(*) from test.results")
bad=$(psql "$DATABASE_URL" -tAc "select count(*) from test.results where not passed"); [ "$lost" -gt "$bad" ] && bad=$lost
psql "$DATABASE_URL" -tAc "select 'FAIL ' || suite || ': ' || name || coalesce(' (' || detail || ')', '') from test.results where not passed"
echo "database suite: $total assertions, $bad failed, $stopped files stopped"
[ "$bad" = "0" ] && [ "$stopped" = "0" ] && [ "$total" != "0" ]
