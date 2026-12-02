#!/usr/bin/env bash
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true ]] || exit 1
unset PGHOST PGPORT PGDATABASE PGUSER PGSERVICE PGSERVICEFILE PGOPTIONS
p=(psql -X -h 127.0.0.1 -U postgres -d fulfilment_sim_test -v ON_ERROR_STOP=1 -At)
createdb -h 127.0.0.1 -U postgres fulfilment_sim_test
"${p[@]}" -f database/fulfilment-simulation-test.sql
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
set +e
"${p[@]}" -c "SELECT fulfilment_sim.advance('DEMO-RACE','race-a',0,'dad','super_admin','check','condition_checked')" >"$tmp/a" 2>&1 & a=$!
"${p[@]}" -c "SELECT fulfilment_sim.advance('DEMO-RACE','race-b',0,'mum','ops_admin','check','protected')" >"$tmp/b" 2>&1 & b=$!
wait "$a"; ra=$?
wait "$b"; rb=$?
set -e
[[ ( "$ra" == 0 && "$rb" != 0 ) || ( "$rb" == 0 && "$ra" != 0 ) ]]
grep -q 'Stale version' "$tmp/a" "$tmp/b"
[[ "$("${p[@]}" -c "SELECT version||':'||cardinality(checks) FROM fulfilment_sim.orders WHERE id='DEMO-RACE'")" == 1:1 ]]
[[ "$("${p[@]}" -c "SELECT count(*) FROM fulfilment_sim.events WHERE order_id='DEMO-RACE'")" == 1 ]]
echo 'PASS: concurrent updates and durable audit history'
