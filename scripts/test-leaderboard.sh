#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
pg_bin=$(pg_config --bindir)
work=$(mktemp -d "${TMPDIR:-/tmp}/lan-pg.XXXXXX")
trap '"$pg_bin/pg_ctl" -D "$work/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf -- "$work"' EXIT
"$pg_bin/initdb" -D "$work/data" -A trust -U postgres --no-locale >/dev/null
"$pg_bin/pg_ctl" -D "$work/data" -l "$work/postgres.log" -o "-h '' -k '$work'" -w start >/dev/null
psql_cmd=("$pg_bin/psql" -X -h "$work" -p 5432 -U postgres -d postgres -v ON_ERROR_STOP=1)
"${psql_cmd[@]}" -c 'create role anon; create role authenticated;' -f supabase/migrations/*.sql -f scripts/test-leaderboard.sql
