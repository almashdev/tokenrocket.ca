#!/usr/bin/env bash
# Applies db/migrations in order to DATABASE_URL, skipping the ones the schema marker says are already in.
# RESET=1 drops the app, test and public content first (local and CI databases only).
set -euo pipefail
: "${DATABASE_URL:?set DATABASE_URL}"
cd "$(dirname "$0")/.."
# psql's own error lines can carry table values (DETAIL, literal): the log shows them hidden (scripts/mask-sql-errors.sed).
psql() { command psql "$@" 2> >(sed -E -f "$(dirname "${BASH_SOURCE[0]}")/mask-sql-errors.sed" >&2); }
P=(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q)
if [ "${RESET:-0}" = "1" ]; then "${P[@]}" -c 'drop schema if exists app cascade; drop schema if exists test cascade;' 2>/dev/null; fi
"${P[@]}" -f db/bootstrap/roles.sql
have=$(psql "$DATABASE_URL" -tAc "select coalesce((select version from app.schema_marker), 0)" 2>/dev/null || echo 0)
for f in db/migrations/*.sql; do
  n=$((10#$(basename "$f" | cut -c1-4)))
  if [ "$n" -gt "${have:-0}" ]; then "${P[@]}" -1 -f "$f"; echo "applied $(basename "$f")"; fi
done
