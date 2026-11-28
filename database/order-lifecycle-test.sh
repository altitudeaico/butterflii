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
# Hold the actual row lock until both competing connections are observed waiting.
coproc GATE { sql -Atq; }
gate_pid=$GATE_PID
exec 7>&"${GATE[1]}" 8<&"${GATE[0]}"
printf '%s\n' "BEGIN; SELECT id FROM butterflii.inventory WHERE product_id='00000000-0000-0000-0000-000000000001' FOR UPDATE;" >&7
read -r -t 15 locked <&8
[[ "$locked" == 00000000-0000-0000-0000-000000000011 ]]
PGAPPNAME=order_race_a reserve "$a" >"$tmp/a" 2>&1 & p1=$!
PGAPPNAME=order_race_b reserve "$b" >"$tmp/b" 2>&1 & p2=$!
wait_blocked(){
 for ((i=0;i<150;i++)); do
  [[ "$(sql -Atc "$1")" == t ]] && return 0
  sleep .1
 done
 echo 'Expected database lock contention not observed' >&2; return 1
}
wait_blocked "SELECT count(*)=2 FROM pg_stat_activity WHERE application_name IN ('order_race_a','order_race_b') AND wait_event_type='Lock'"
printf '%s\n' 'COMMIT;' '\q' >&7
wait "$gate_pid"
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

# Restore multiple product reservations in one transaction.
sql -c "UPDATE butterflii.inventory SET stock=1 WHERE product_id='00000000-0000-0000-0000-000000000001'"
sql -c "SELECT butterflii.reserve_checkout('$d','[{\"slug\":\"art\",\"quantity\":1},{\"slug\":\"mug\",\"quantity\":2}]',0)"
assert_sql "SELECT sum(reserved)=3 FROM butterflii.inventory"
sql -c "UPDATE butterflii.orders SET stripe_session_id='cs_test_multi' WHERE id='$d'"
assert_sql "SELECT butterflii.cancel_reserved_order('$d','cs_test_multi')"
assert_sql "SELECT sum(reserved)=0 AND sum(stock)=4 FROM butterflii.inventory"
# Race a simulated verified payment against a simulated verified cancellation.
e=00000000-0000-0000-0000-000000000035
reserve "$e"
sql -c "UPDATE butterflii.orders SET stripe_session_id='cs_test_race' WHERE id='$e'"
coproc GATE2 { sql -Atq; }
gate_pid=$GATE2_PID
exec 7>&"${GATE2[1]}" 8<&"${GATE2[0]}"
printf '%s\n' "BEGIN; SELECT id FROM butterflii.orders WHERE id='$e' FOR UPDATE;" >&7
read -r -t 15 locked <&8
[[ "$locked" == "$e" ]]
PGAPPNAME=payment_race sql -c "SELECT butterflii.confirm_reserved_sale('$e','cs_test_race',1500)" >"$tmp/pay" 2>&1 & p1=$!
PGAPPNAME=cancel_race sql -c "SELECT butterflii.cancel_reserved_order('$e','cs_test_race')" >"$tmp/cancel" 2>&1 & p2=$!
wait_blocked "SELECT count(*)=2 FROM pg_stat_activity WHERE application_name IN ('payment_race','cancel_race') AND wait_event_type='Lock'"
printf '%s\n' 'COMMIT;' '\q' >&7
wait "$gate_pid"
r1=0; r2=0
wait "$p1" || r1=$?
wait "$p2" || r2=$?
if [[ "$r1" == 0 && "$r2" != 0 ]]; then
 grep -q 'Invalid order state' "$tmp/cancel"
 assert_sql "SELECT status='paid' FROM butterflii.orders WHERE id='$e'"
 assert_sql "SELECT NOT butterflii.confirm_reserved_sale('$e','cs_test_race',1500)"
 assert_sql "SELECT stock=0 AND reserved=0 FROM butterflii.inventory WHERE product_id='00000000-0000-0000-0000-000000000001'"
elif [[ "$r2" == 0 && "$r1" != 0 ]]; then
 grep -q 'Invalid order state' "$tmp/pay"
 assert_sql "SELECT status='cancelled' FROM butterflii.orders WHERE id='$e'"
 assert_sql "SELECT stock=1 AND reserved=0 FROM butterflii.inventory WHERE product_id='00000000-0000-0000-0000-000000000001'"
else cat "$tmp/pay" "$tmp/cancel"; exit 1; fi
echo 'PASS: observed lock contention, multi-product restoration and mutually exclusive terminal transitions'

# Force each terminal winner by executing it inside the transaction holding the order lock.
for winner in paid cancelled; do
 sql -c "UPDATE butterflii.inventory SET stock=1 WHERE product_id='00000000-0000-0000-0000-000000000001'"
 if [[ "$winner" == paid ]]; then
  oid=00000000-0000-0000-0000-000000000036
  first="SELECT butterflii.confirm_reserved_sale('$oid','cs_test_forced_paid',1500)"
  second="SELECT butterflii.cancel_reserved_order('$oid','cs_test_forced_paid')"
 else
  oid=00000000-0000-0000-0000-000000000037
  first="SELECT butterflii.cancel_reserved_order('$oid','cs_test_forced_cancelled')"
  second="SELECT butterflii.confirm_reserved_sale('$oid','cs_test_forced_cancelled',1500)"
 fi
 reserve "$oid"
 sql -c "UPDATE butterflii.orders SET stripe_session_id='cs_test_forced_$winner' WHERE id='$oid'"
 coproc FORCED { sql -Atq; }
 gate_pid=$FORCED_PID
 exec 7>&"${FORCED[1]}" 8<&"${FORCED[0]}"
 printf '%s\n' "BEGIN; $first;" >&7
 read -r -t 15 result <&8
 [[ "$result" == t ]]
 PGAPPNAME=forced_loser sql -c "$second" >"$tmp/forced" 2>&1 & p1=$!
 wait_blocked "SELECT count(*)=1 FROM pg_stat_activity WHERE application_name='forced_loser' AND wait_event_type='Lock'"
 printf '%s\n' 'COMMIT;' '\q' >&7
 wait "$gate_pid"
 if wait "$p1"; then exit 1; fi
 grep -q 'Invalid order state' "$tmp/forced"
 assert_sql "SELECT status='$winner' FROM butterflii.orders WHERE id='$oid'"
 assert_sql "SELECT NOT (${first#SELECT })"
 if [[ "$winner" == paid ]]; then expected=0; else expected=1; fi
 assert_sql "SELECT stock=$expected AND reserved=0 FROM butterflii.inventory WHERE product_id='00000000-0000-0000-0000-000000000001'"
done
echo 'PASS: both terminal race outcomes forced and replayed'

# Definitively uncreated checkout: release exactly once; attached sessions fail closed.
orphan=00000000-0000-0000-0000-000000000041
sql -c "SELECT butterflii.reserve_checkout('$orphan','[{\"slug\":\"mug\",\"quantity\":2}]',0)"
assert_sql "SELECT reserved=2 FROM butterflii.inventory WHERE product_id='00000000-0000-0000-0000-000000000002'"
assert_sql "SELECT butterflii.release_uncreated_checkout('$orphan')"
assert_sql "SELECT NOT butterflii.release_uncreated_checkout('$orphan')"
assert_sql "SELECT stock=3 AND reserved=0 FROM butterflii.inventory WHERE product_id='00000000-0000-0000-0000-000000000002'"
if sql -c "SELECT butterflii.release_uncreated_checkout('$c')" >"$tmp/recovery" 2>&1; then exit 1; fi
grep -q 'Recovery mismatch' "$tmp/recovery"
assert_sql "SELECT NOT has_function_privilege('anon','butterflii.release_uncreated_checkout(uuid)','EXECUTE') AND NOT has_function_privilege('authenticated','butterflii.release_uncreated_checkout(uuid)','EXECUTE')"
echo 'PASS: guarded orphan release, replay and restricted privileges'

# Mock provider evidence enters the actual transactional coordinator.
oid=00000000-0000-0000-0000-000000000042
sql -c "SELECT butterflii.reserve_checkout('$oid','[{\"slug\":\"mug\",\"quantity\":1}]',0)"
assert_sql "SELECT butterflii.begin_checkout_attempt('$oid')='butterflii-test-$oid'"
# A separate connection simulates restart after durable intent, before provider response.
assert_sql "SELECT butterflii.begin_checkout_attempt('$oid') IS NULL"
assert_sql "SELECT butterflii.reconcile_checkout_draft('$oid','timeout','{\"kind\":\"unknown\"}')='hold'"
assert_sql "SELECT butterflii.reconcile_checkout_draft('$oid','unsafe-release','{\"kind\":\"never-started\"}')='review'"
assert_sql "SELECT reserved=1 FROM butterflii.inventory WHERE product_id='00000000-0000-0000-0000-000000000002'"
evidence="{\"kind\":\"session\",\"orderId\":\"$oid\",\"key\":\"butterflii-test-$oid\",\"session\":\"cs_test_recovered\",\"amount\":1400,\"currency\":\"gbp\",\"livemode\":false,\"state\":\"paid\"}"
assert_sql "SELECT butterflii.reconcile_checkout_draft('$oid','paid-event','$evidence')='confirm'"
assert_sql "SELECT butterflii.reconcile_checkout_draft('$oid','paid-event','$evidence')='duplicate'"
assert_sql "SELECT butterflii.reconcile_checkout_draft('$oid','paid-event-2','$evidence')='noop'"
assert_sql "SELECT stock=2 AND reserved=0 FROM butterflii.inventory WHERE product_id='00000000-0000-0000-0000-000000000002'"
assert_sql "SELECT count(*)=4 FROM butterflii.checkout_reconciliation WHERE order_id='$oid'"
assert_sql "SELECT state='closed' FROM butterflii.checkout_intents WHERE order_id='$oid'"
oid=00000000-0000-0000-0000-000000000043
sql -c "SELECT butterflii.reserve_checkout('$oid','[{\"slug\":\"mug\",\"quantity\":1}]',0)"
assert_sql "SELECT butterflii.reconcile_checkout_draft('$oid','orphan','{\"kind\":\"never-started\"}')='release'"
if sql -c "SELECT butterflii.begin_checkout_attempt('$oid')" >"$tmp/closed" 2>&1; then exit 1; fi
grep -q 'Invalid checkout state' "$tmp/closed"
assert_sql "SELECT stock=2 AND reserved=0 FROM butterflii.inventory WHERE product_id='00000000-0000-0000-0000-000000000002'"
echo 'PASS: durable intent, restart reconciliation, duplicate events and orphan recovery'
