-- Draft only. No runtime grants. All provider calls must follow durable intent creation.
CREATE TABLE butterflii.checkout_intents (
 order_id uuid PRIMARY KEY REFERENCES butterflii.orders(id),
 state text NOT NULL CHECK(state IN ('not_started','uncertain','attached','closed')),
 idempotency_key text NOT NULL UNIQUE
);
CREATE TABLE butterflii.checkout_reconciliation (
 order_id uuid NOT NULL REFERENCES butterflii.orders(id),
 event_id text NOT NULL,
 evidence jsonb NOT NULL,
 action text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(order_id,event_id)
);
REVOKE ALL ON butterflii.checkout_intents,butterflii.checkout_reconciliation FROM PUBLIC,anon,authenticated;
CREATE FUNCTION butterflii.begin_checkout_attempt(p_order uuid)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE o record; k text;
BEGIN
 SELECT * INTO o FROM butterflii.orders WHERE id=p_order FOR UPDATE;
 IF NOT FOUND OR o.status<>'pending' OR o.stripe_session_id IS NOT NULL THEN RAISE EXCEPTION 'Invalid checkout state'; END IF;
 INSERT INTO butterflii.checkout_intents VALUES(p_order,'not_started','butterflii-test-'||p_order::text) ON CONFLICT DO NOTHING;
 UPDATE butterflii.checkout_intents SET state='uncertain' WHERE order_id=p_order AND state='not_started' RETURNING idempotency_key INTO k;
 -- Only the first caller receives permission to create. Subsequent callers reconcile.
 IF k IS NOT NULL THEN INSERT INTO butterflii.reconciliation_queue(order_id) VALUES(p_order) ON CONFLICT DO NOTHING; END IF;
 RETURN k;
END $$;
CREATE FUNCTION butterflii.reconcile_checkout_draft(p_order uuid,p_event text,p_evidence jsonb)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE o record; i record; prior record; a text:='review'; sid text;
BEGIN
 IF p_event IS NULL OR length(p_event) NOT BETWEEN 1 AND 200 OR p_evidence IS NULL THEN RAISE EXCEPTION 'Invalid evidence'; END IF;
 SELECT * INTO o FROM butterflii.orders WHERE id=p_order FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown order'; END IF;
 SELECT * INTO i FROM butterflii.checkout_intents WHERE order_id=p_order;
 SELECT * INTO prior FROM butterflii.checkout_reconciliation WHERE order_id=p_order AND event_id=p_event;
 IF FOUND THEN
  IF prior.evidence IS DISTINCT FROM p_evidence THEN RAISE EXCEPTION 'Event conflict'; END IF;
  RETURN 'duplicate';
 END IF;
 sid:=p_evidence->>'session';
 IF p_evidence->>'kind'='unknown' THEN a:='hold';
 ELSIF p_evidence->>'kind'='never-started' AND i.order_id IS NULL AND o.status='pending' AND o.stripe_session_id IS NULL THEN
  PERFORM butterflii.release_uncreated_checkout(p_order); a:='release';
 ELSIF p_evidence->>'kind'='session' AND i.order_id IS NOT NULL
 AND p_evidence->>'orderId'=p_order::text AND p_evidence->>'key'=i.idempotency_key
 AND p_evidence->'livemode'='false'::jsonb AND p_evidence->>'currency'='gbp'
 AND p_evidence->'amount'=to_jsonb(o.total_pence)
 AND sid ~ '^cs_test_[A-Za-z0-9_]+$' AND (o.stripe_session_id IS NULL OR o.stripe_session_id=sid) THEN
  IF o.status='pending' AND p_evidence->>'state' IN ('open','paid','expired-unpaid') THEN
   UPDATE butterflii.orders SET stripe_session_id=sid WHERE id=p_order;
   UPDATE butterflii.checkout_intents SET state='attached' WHERE order_id=p_order;
   a:='attach';
   IF p_evidence->>'state'='paid' THEN PERFORM butterflii.confirm_reserved_sale(p_order,sid,o.total_pence); a:='confirm';
   ELSIF p_evidence->>'state'='expired-unpaid' THEN PERFORM butterflii.expire_reserved_order(p_order,sid); a:='expire'; END IF;
   IF a IN ('confirm','expire') THEN UPDATE butterflii.checkout_intents SET state='closed' WHERE order_id=p_order; END IF;
  ELSIF o.stripe_session_id=sid AND ((o.status='paid' AND p_evidence->>'state'='paid') OR (o.status='expired' AND p_evidence->>'state'='expired-unpaid')) THEN a:='noop';
  END IF;
 END IF;
 INSERT INTO butterflii.checkout_reconciliation(order_id,event_id,evidence,action) VALUES(p_order,p_event,p_evidence,a);
 RETURN a;
END $$;
REVOKE ALL ON FUNCTION butterflii.begin_checkout_attempt(uuid),butterflii.reconcile_checkout_draft(uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
