#!/usr/bin/env bash
set -euo pipefail
# Only the disposable CI database, never a configured remote database.
[[ "${GITHUB_ACTIONS:-}" == true ]]
unset PGHOST PGPORT PGDATABASE PGUSER PGSERVICE PGSERVICEFILE PGOPTIONS
db=order_lifecycle_test
createdb -h 127.0.0.1 -U postgres "$db"
sql(){ psql -X -h 127.0.0.1 -U postgres -d "$db" -v ON_ERROR_STOP=1 "$@"; }
sql -f database/order-lifecycle-fixture.sql
a=00000000-0000-0000-0000-000000000031
b=00000000-0000-0000-0000-000000000032
c=00000000-0000-0000-0000-000000000033
d=00000000-0000-0000-0000-000000000034
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
# Two independent connections compete for one unique artwork.
reserve(){ sql -c "SELECT butterflii.reserve_checkout('$1','[{\"slug\":\"art\",\"quantity\":1}]',0)"; }
reserve "$a" >"$tmp/a" 2>&1 & p1=$!
reserve "$b" >"$tmp/b" 2>&1 & p2=$!
r1=0; r2=0
wait "$p1" || r1=$?
wait "$p2" || r2=$?
if [[ "$r1" == 0 && "$r2" != 0 ]]; then winner=$a; loser=$b; grep -q 'Stock unavailable' "$tmp/b"
elif [[ "$r2" == 0 && "$r1" != 0 ]]; then winner=$b; loser=$a; grep -q 'Stock unavailable' "$tmp/a"
else cat "$tmp/a" "$tmp/b"; exit 1; fi
assert_sql(){ [[ "$(sql -Atc "$1")" == t ]]; }
assert_sql "SELECT count(*)=1 FROM butterflii.orders"
assert_sql "SELECT stock=1 AND reserved=1 FROM butterflii.inventory WHERE product_id='00000000-0000-0000-0000-000000000001'"
if reserve "$winner" >"$tmp/duplicate" 2>&1; then exit 1; fi
grep -q 'duplicate key' "$tmp/duplicate"
sql -c "UPDATE butterflii.orders SET stripe_session_id='cs_test_cancel' WHERE id='$winner'"
assert_sql "SELECT butterflii.cancel_reserved_order('$winner','cs_test_cancel')"
assert_sql "SELECT NOT butterflii.cancel_reserved_order('$winner','cs_test_cancel')"
assert_sql "SELECT stock=1 AND reserved=0 FROM butterflii.inventory WHERE product_id='00000000-0000-0000-0000-000000000001'"
reserve "$loser"
sql -c "UPDATE butterflii.orders SET stripe_session_id='cs_test_expire' WHERE id='$loser'"
assert_sql "SELECT butterflii.expire_reserved_order('$loser','cs_test_expire')"
assert_sql "SELECT NOT butterflii.expire_reserved_order('$loser','cs_test_expire')"
assert_sql "SELECT stock=1 AND reserved=0 FROM butterflii.inventory WHERE product_id='00000000-0000-0000-0000-000000000001'"
reserve "$c"
sql -c "UPDATE butterflii.orders SET stripe_session_id='cs_test_paid' WHERE id='$c'"
assert_sql "SELECT butterflii.confirm_reserved_sale('$c','cs_test_paid',1500)"
assert_sql "SELECT NOT butterflii.confirm_reserved_sale('$c','cs_test_paid',1500)"
assert_sql "SELECT stock=0 AND reserved=0 FROM butterflii.inventory WHERE product_id='00000000-0000-0000-0000-000000000001'"
if reserve "$d" >"$tmp/sold" 2>&1; then exit 1; fi
grep -q 'Stock unavailable' "$tmp/sold"
assert_sql "SELECT count(*)=3 AND count(*) FILTER (WHERE status='paid')=1 AND count(*) FILTER (WHERE status='cancelled')=1 AND count(*) FILTER (WHERE status='expired')=1 FROM butterflii.orders"
echo 'PASS: competing reservations, duplicate order, cancellation, expiry, stock restoration and final sale'
