BEGIN;
CREATE SCHEMA butterflii;
REVOKE ALL ON SCHEMA butterflii FROM PUBLIC,anon,authenticated;
CREATE TABLE butterflii.products(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),slug text UNIQUE NOT NULL,name text NOT NULL,description text NOT NULL DEFAULT '',kind text NOT NULL CHECK(kind IN ('artwork','merchandise')),medium text,image_path text,price_pence integer NOT NULL CHECK(price_pence>0),status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE butterflii.inventory(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),product_id uuid NOT NULL REFERENCES butterflii.products,sku text UNIQUE NOT NULL,variant text NOT NULL DEFAULT 'default',stock integer NOT NULL DEFAULT 0,reserved integer NOT NULL DEFAULT 0,verified boolean NOT NULL DEFAULT false,CHECK(reserved BETWEEN 0 AND stock),UNIQUE(product_id,variant));
CREATE TABLE butterflii.orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','expired','cancelled','refunded')),total_pence integer NOT NULL CHECK(total_pence>=0),shipping_pence integer NOT NULL DEFAULT 0 CHECK(shipping_pence>=0),stripe_session_id text UNIQUE,customer_email text,shipping_address jsonb,expires_at timestamptz,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE butterflii.order_items(order_id uuid REFERENCES butterflii.orders,inventory_id uuid REFERENCES butterflii.inventory,name text NOT NULL,quantity integer NOT NULL CHECK(quantity>0),unit_pence integer NOT NULL CHECK(unit_pence>0),PRIMARY KEY(order_id,inventory_id));
CREATE TABLE butterflii.payment_events(event_id text PRIMARY KEY,processed_at timestamptz NOT NULL DEFAULT now());

-- Draft: run against disposable fixtures before production deployment.
CREATE FUNCTION butterflii.reserve_checkout(p_order uuid,p_items jsonb,p_shipping integer)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE item record; inv record; total bigint := p_shipping; n integer;
BEGIN
 IF p_order IS NULL OR p_shipping IS NULL OR p_shipping < 0 OR p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN RAISE EXCEPTION 'Invalid checkout'; END IF;
 n := jsonb_array_length(p_items);
 IF n < 1 OR n > 14 THEN RAISE EXCEPTION 'Invalid basket'; END IF;
 IF (SELECT count(DISTINCT x.slug) FROM jsonb_to_recordset(p_items) AS x(slug text,quantity integer)) <> n THEN RAISE EXCEPTION 'Duplicate or missing product'; END IF;
 -- Insert first: duplicate order IDs fail closed without reserving again.
 INSERT INTO butterflii.orders(id,status,total_pence,shipping_pence) VALUES(p_order,'pending',0,p_shipping);
 FOR item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(slug text,quantity integer) ORDER BY slug COLLATE "C" LOOP
  IF item.quantity IS NULL OR item.quantity NOT BETWEEN 1 AND 10 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
  SELECT i.id,i.stock,i.reserved,i.verified,p.kind,p.name,p.price_pence,p.status INTO inv
  FROM butterflii.products p JOIN butterflii.inventory i ON i.product_id=p.id
  WHERE p.slug=item.slug AND i.variant='default' FOR UPDATE OF p,i;
  IF NOT FOUND OR inv.status <> 'published' OR NOT inv.verified OR inv.stock-inv.reserved < item.quantity OR (inv.kind='artwork' AND (item.quantity<>1 OR inv.stock<>1)) THEN RAISE EXCEPTION 'Stock unavailable'; END IF;
  UPDATE butterflii.inventory SET reserved=reserved+item.quantity WHERE id=inv.id;
  INSERT INTO butterflii.order_items(order_id,inventory_id,name,quantity,unit_pence) VALUES(p_order,inv.id,inv.name,item.quantity,inv.price_pence);
  total := total + inv.price_pence::bigint * item.quantity;
 END LOOP;
 IF total > 2147483647 THEN RAISE EXCEPTION 'Invalid total'; END IF;
 UPDATE butterflii.orders SET total_pence=total::integer WHERE id=p_order;
 RETURN p_order;
END $$;
REVOKE ALL ON FUNCTION butterflii.reserve_checkout(uuid,jsonb,integer) FROM PUBLIC,anon,authenticated;
-- No runtime role granted yet. Dedicated backend permissions and payment lifecycle required.

-- Internal backend only. Caller must verify Stripe payment independently.
CREATE FUNCTION butterflii.confirm_reserved_sale(p_order uuid,p_session text,p_amount integer)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE o record; item record;
BEGIN
 IF p_order IS NULL OR p_session IS NULL OR p_session !~ '^cs_test_[A-Za-z0-9_]+$' OR p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Invalid payment'; END IF;
 SELECT * INTO o FROM butterflii.orders WHERE id=p_order FOR UPDATE;
 IF NOT FOUND OR o.stripe_session_id IS DISTINCT FROM p_session OR o.total_pence IS DISTINCT FROM p_amount THEN RAISE EXCEPTION 'Payment mismatch'; END IF;
 IF o.status='paid' THEN RETURN false; END IF;
 IF o.status<>'pending' THEN RAISE EXCEPTION 'Invalid order state'; END IF;
 IF NOT EXISTS (SELECT 1 FROM butterflii.order_items WHERE order_id=p_order) THEN RAISE EXCEPTION 'Empty order'; END IF;
 FOR item IN SELECT oi.inventory_id,oi.quantity FROM butterflii.order_items oi JOIN butterflii.inventory i ON i.id=oi.inventory_id JOIN butterflii.products p ON p.id=i.product_id WHERE oi.order_id=p_order ORDER BY p.slug COLLATE "C",i.id LOOP
  UPDATE butterflii.inventory SET stock=stock-item.quantity,reserved=reserved-item.quantity WHERE id=item.inventory_id AND reserved>=item.quantity AND stock>=item.quantity;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reservation mismatch'; END IF;
 END LOOP;
 UPDATE butterflii.orders SET status='paid' WHERE id=p_order;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION butterflii.confirm_reserved_sale(uuid,text,integer) FROM PUBLIC,anon,authenticated;
-- No runtime grants until verified Stripe integration is available.

-- Trusted backend must independently verify terminal unpaid Stripe session expiry.
-- A browser cancel redirect is NOT proof of cancellation.
CREATE FUNCTION butterflii.cancel_reserved_order(p_order uuid,p_session text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE o record; item record;
BEGIN
 IF p_order IS NULL OR p_session IS NULL OR p_session !~ '^cs_test_[A-Za-z0-9_]+$' THEN RAISE EXCEPTION 'Invalid session'; END IF;
 SELECT * INTO o FROM butterflii.orders WHERE id=p_order FOR UPDATE;
 IF NOT FOUND OR o.stripe_session_id IS DISTINCT FROM p_session THEN RAISE EXCEPTION 'Session mismatch'; END IF;
 IF o.status='cancelled' THEN RETURN false; END IF;
 IF o.status<>'pending' THEN RAISE EXCEPTION 'Invalid order state'; END IF;
 IF NOT EXISTS (SELECT 1 FROM butterflii.order_items WHERE order_id=p_order) THEN RAISE EXCEPTION 'Empty order'; END IF;
 FOR item IN SELECT oi.inventory_id,oi.quantity FROM butterflii.order_items oi JOIN butterflii.inventory i ON i.id=oi.inventory_id JOIN butterflii.products p ON p.id=i.product_id WHERE oi.order_id=p_order ORDER BY p.slug COLLATE "C",i.id LOOP
  UPDATE butterflii.inventory SET reserved=reserved-item.quantity WHERE id=item.inventory_id AND reserved>=item.quantity;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reservation mismatch'; END IF;
 END LOOP;
 UPDATE butterflii.orders SET status='cancelled' WHERE id=p_order;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION butterflii.cancel_reserved_order(uuid,text) FROM PUBLIC,anon,authenticated;
-- No runtime grants until payment verification is integrated.

-- Trusted backend must independently verify terminal unpaid Stripe session expiry.
-- Local elapsed time is NOT proof of Stripe expiry.
CREATE FUNCTION butterflii.expire_reserved_order(p_order uuid,p_session text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE o record; item record;
BEGIN
 IF p_order IS NULL OR p_session IS NULL OR p_session !~ '^cs_test_[A-Za-z0-9_]+$' THEN RAISE EXCEPTION 'Invalid session'; END IF;
 SELECT * INTO o FROM butterflii.orders WHERE id=p_order FOR UPDATE;
 IF NOT FOUND OR o.stripe_session_id IS DISTINCT FROM p_session THEN RAISE EXCEPTION 'Session mismatch'; END IF;
 IF o.status='expired' THEN RETURN false; END IF;
 IF o.status<>'pending' THEN RAISE EXCEPTION 'Invalid order state'; END IF;
 IF NOT EXISTS (SELECT 1 FROM butterflii.order_items WHERE order_id=p_order) THEN RAISE EXCEPTION 'Empty order'; END IF;
 FOR item IN SELECT oi.inventory_id,oi.quantity FROM butterflii.order_items oi JOIN butterflii.inventory i ON i.id=oi.inventory_id JOIN butterflii.products p ON p.id=i.product_id WHERE oi.order_id=p_order ORDER BY p.slug COLLATE "C",i.id LOOP
  UPDATE butterflii.inventory SET reserved=reserved-item.quantity WHERE id=item.inventory_id AND reserved>=item.quantity;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reservation mismatch'; END IF;
 END LOOP;
 UPDATE butterflii.orders SET status='expired' WHERE id=p_order;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION butterflii.expire_reserved_order(uuid,text) FROM PUBLIC,anon,authenticated;
-- No runtime grants until payment verification is integrated.

-- Trusted backend only: requires definitive evidence no session exists AND no creation can still occur.
-- Never invoke on timeout, elapsed time, missing lookup result or ordinary HTTP error.
CREATE FUNCTION butterflii.release_uncreated_checkout(p_order uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE o record; item record;
BEGIN
 SELECT * INTO o FROM butterflii.orders WHERE id=p_order FOR UPDATE;
 IF NOT FOUND OR o.stripe_session_id IS NOT NULL THEN RAISE EXCEPTION 'Recovery mismatch'; END IF;
 IF o.status='cancelled' THEN RETURN false; END IF;
 IF o.status<>'pending' THEN RAISE EXCEPTION 'Invalid order state'; END IF;
 IF NOT EXISTS (SELECT 1 FROM butterflii.order_items WHERE order_id=p_order) THEN RAISE EXCEPTION 'Empty order'; END IF;
 FOR item IN SELECT oi.inventory_id,oi.quantity FROM butterflii.order_items oi JOIN butterflii.inventory i ON i.id=oi.inventory_id JOIN butterflii.products p ON p.id=i.product_id WHERE oi.order_id=p_order ORDER BY p.slug COLLATE "C",i.id LOOP
  UPDATE butterflii.inventory SET reserved=reserved-item.quantity WHERE id=item.inventory_id AND reserved>=item.quantity;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reservation mismatch'; END IF;
 END LOOP;
 UPDATE butterflii.orders SET status='cancelled' WHERE id=p_order;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION butterflii.release_uncreated_checkout(uuid) FROM PUBLIC,anon,authenticated;
-- No runtime grants. Creation/recovery coordination is a prerequisite to wiring.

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

-- Apply only after existing stock and reconciliation drafts, in a disposable database first.
-- No production grants or stock changes.
ALTER TABLE butterflii.checkout_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE butterflii.checkout_reconciliation ENABLE ROW LEVEL SECURITY;
ALTER TABLE butterflii.reconciliation_queue ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION butterflii.start_first_sale_checkout(p_order uuid,p_items jsonb,p_shipping integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE k text; result jsonb;
BEGIN
 IF p_items IS NULL OR jsonb_typeof(p_items)<>'array' THEN RAISE EXCEPTION 'Invalid basket'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_to_recordset(p_items) AS x(slug text,quantity integer)
 WHERE x.slug IS NULL OR x.slug NOT IN ('abstract','bubbles','giraffe','lemons','purple-abstract','red-sky','starfish','sunset','turtle-in-the-sea') OR x.quantity IS DISTINCT FROM 1)
 THEN RAISE EXCEPTION 'Unapproved artwork'; END IF;
 PERFORM butterflii.reserve_checkout(p_order,p_items,p_shipping);
 k:=butterflii.begin_checkout_attempt(p_order);
 IF k IS NULL THEN RAISE EXCEPTION 'Checkout already started'; END IF;
 SELECT jsonb_build_object('orderId',o.id,'key',k,'total_pence',o.total_pence,'delivery_pence',o.shipping_pence,
 'lines',(SELECT jsonb_agg(jsonb_build_object('name',oi.name,'quantity',oi.quantity,'unit_price_pence',oi.unit_pence) ORDER BY oi.inventory_id) FROM butterflii.order_items oi WHERE oi.order_id=o.id))
 INTO result FROM butterflii.orders o WHERE o.id=p_order;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION butterflii.start_first_sale_checkout(uuid,jsonb,integer) FROM PUBLIC,anon,authenticated;
-- Runtime role and shipping policy must be separately reviewed. Never expose this function to browsers.

ALTER TABLE butterflii.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE butterflii.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE butterflii.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE butterflii.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE butterflii.payment_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA butterflii FROM PUBLIC,anon,authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA butterflii FROM PUBLIC,anon,authenticated;
INSERT INTO butterflii.products(slug,name,kind,price_pence,status) VALUES
('abstract','Abstract','artwork',1000,'published'),('bubbles','Bubbles','artwork',1000,'published'),('giraffe','Giraffe','artwork',1000,'published'),('lemons','Lemons','artwork',1000,'published'),('purple-abstract','Purple abstract','artwork',1000,'published'),('red-sky','Red Sky','artwork',1000,'published'),('starfish','Starfish','artwork',1500,'published'),('sunset','Sunset','artwork',1500,'published'),('turtle-in-the-sea','Turtle in the sea','artwork',1500,'published');
INSERT INTO butterflii.inventory(product_id,sku,stock,verified) SELECT id,'original-'||slug,1,true FROM butterflii.products;
COMMIT;
