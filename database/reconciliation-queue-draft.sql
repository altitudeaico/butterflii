-- Draft only. No runtime grants or scheduled execution.
CREATE TABLE butterflii.reconciliation_queue (
 order_id uuid PRIMARY KEY REFERENCES butterflii.orders(id),
 state text NOT NULL DEFAULT 'ready' CHECK(state IN ('ready','leased','done','review')),
 attempts integer NOT NULL DEFAULT 0,
 generation bigint NOT NULL DEFAULT 0,
 available_at timestamptz NOT NULL DEFAULT now(),
 lease_until timestamptz
);
REVOKE ALL ON butterflii.reconciliation_queue FROM PUBLIC,anon,authenticated;
CREATE FUNCTION butterflii.claim_reconciliation()
RETURNS TABLE(order_id uuid,generation bigint) LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 UPDATE butterflii.reconciliation_queue q SET state='review',lease_until=NULL
 WHERE q.attempts>=5 AND (q.state='ready' OR (q.state='leased' AND q.lease_until<=clock_timestamp()));
 RETURN QUERY WITH candidate AS (
 SELECT q.order_id FROM butterflii.reconciliation_queue q
 WHERE q.attempts<5 AND ((q.state='ready' AND q.available_at<=clock_timestamp()) OR (q.state='leased' AND q.lease_until<=clock_timestamp()))
 ORDER BY q.available_at,q.order_id LIMIT 1 FOR UPDATE SKIP LOCKED
 ) UPDATE butterflii.reconciliation_queue q SET state='leased',attempts=q.attempts+1,generation=q.generation+1,lease_until=clock_timestamp()+interval '60 seconds'
 FROM candidate c WHERE q.order_id=c.order_id RETURNING q.order_id,q.generation;
END $$;
CREATE FUNCTION butterflii.finish_reconciliation(p_order uuid,p_generation bigint,p_event text,p_evidence jsonb)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE q record; a text;
BEGIN
 SELECT * INTO q FROM butterflii.reconciliation_queue WHERE order_id=p_order FOR UPDATE;
 IF NOT FOUND OR q.state<>'leased' OR q.generation IS DISTINCT FROM p_generation OR q.lease_until<=clock_timestamp() THEN RAISE EXCEPTION 'Stale lease'; END IF;
 a:=butterflii.reconcile_checkout_draft(p_order,p_event,p_evidence);
 IF a='duplicate' THEN SELECT action INTO a FROM butterflii.checkout_reconciliation WHERE order_id=p_order AND event_id=p_event; END IF;
 UPDATE butterflii.reconciliation_queue SET state=CASE WHEN a IN ('confirm','expire','release','noop') THEN 'done' WHEN a='review' OR q.attempts>=5 THEN 'review' ELSE 'ready' END,
 available_at=clock_timestamp()+make_interval(secs=>30*power(2,q.attempts-1)::integer),lease_until=NULL WHERE order_id=p_order;
 RETURN a;
END $$;
REVOKE ALL ON FUNCTION butterflii.claim_reconciliation(),butterflii.finish_reconciliation(uuid,bigint,text,jsonb) FROM PUBLIC,anon,authenticated;
-- Queue creation and checkout intent must ultimately share a transaction.
-- Read-only projection: no customer data, payment identifiers or raw evidence.
CREATE VIEW butterflii.order_reconciliation_summary AS
 SELECT o.id,o.status,o.total_pence,q.state AS reconciliation_state,q.attempts,q.available_at
 FROM butterflii.orders o LEFT JOIN butterflii.reconciliation_queue q ON q.order_id=o.id;
REVOKE ALL ON butterflii.order_reconciliation_summary FROM PUBLIC,anon,authenticated;
