-- Staging only. Apply to an isolated database cloned from the dedicated first-sale fixture.
-- Never point this rehearsal at production stock. Credentials are provisioned outside SQL source.
BEGIN;
GRANT butterflii_checkout_runtime TO postgres WITH SET TRUE;
CREATE TABLE butterflii.staging_notification_outbox (
 order_id uuid NOT NULL REFERENCES butterflii.orders(id),
 channel text NOT NULL CHECK(channel IN ('customer-confirmation','admin-alert','fulfilment-task')),
 mode text NOT NULL DEFAULT 'dry-run' CHECK(mode='dry-run'),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(order_id,channel)
);
ALTER TABLE butterflii.staging_notification_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON butterflii.staging_notification_outbox FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON butterflii.staging_notification_outbox TO butterflii_checkout_runtime;
CREATE POLICY checkout_runtime ON butterflii.staging_notification_outbox TO butterflii_checkout_runtime USING(true) WITH CHECK(true);

CREATE FUNCTION butterflii.staging_start(p_order uuid,p_items jsonb,p_shipping integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o record; actual jsonb; expected jsonb;
BEGIN
 IF p_order IS NULL OR p_shipping IS DISTINCT FROM 0 OR p_items IS NULL OR jsonb_typeof(p_items)<>'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 9 THEN RAISE EXCEPTION 'Invalid basket'; END IF;
 -- Retries use the original intent and Stripe idempotency key, never a new reservation.
 PERFORM pg_advisory_xact_lock(hashtextextended(p_order::text,0));
 SELECT * INTO o FROM butterflii.orders WHERE id=p_order FOR UPDATE;
 IF NOT FOUND THEN RETURN butterflii.start_first_sale_checkout(p_order,p_items,p_shipping); END IF;
 IF o.status<>'pending' OR o.shipping_pence<>p_shipping OR NOT EXISTS(SELECT 1 FROM butterflii.checkout_intents WHERE order_id=p_order) THEN RAISE EXCEPTION 'Basket conflict'; END IF;
 SELECT jsonb_agg(jsonb_build_object('slug',p.slug,'quantity',oi.quantity) ORDER BY p.slug COLLATE "C") INTO actual
 FROM butterflii.order_items oi JOIN butterflii.inventory i ON i.id=oi.inventory_id JOIN butterflii.products p ON p.id=i.product_id WHERE oi.order_id=p_order;
 SELECT jsonb_agg(jsonb_build_object('slug',x.slug,'quantity',x.quantity) ORDER BY x.slug COLLATE "C") INTO expected FROM jsonb_to_recordset(p_items) AS x(slug text,quantity integer);
 IF actual IS DISTINCT FROM expected THEN RAISE EXCEPTION 'Basket conflict'; END IF;
 RETURN jsonb_build_object('orderId',o.id,'key','butterflii-test-'||o.id::text,'total_pence',o.total_pence,'delivery_pence',o.shipping_pence,
 'lines',(SELECT jsonb_agg(jsonb_build_object('name',name,'quantity',quantity,'unit_price_pence',unit_pence) ORDER BY inventory_id) FROM butterflii.order_items WHERE order_id=p_order));
END $$;
CREATE FUNCTION butterflii.staging_reconcile(p_order uuid,p_event text,p_evidence jsonb)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE action text;
BEGIN
 action:=butterflii.reconcile_checkout_draft(p_order,p_event,p_evidence);
 IF action IN ('confirm','noop','duplicate') AND EXISTS(SELECT 1 FROM butterflii.orders WHERE id=p_order AND status='paid') THEN
  INSERT INTO butterflii.staging_notification_outbox(order_id,channel) SELECT p_order,unnest(ARRAY['customer-confirmation','admin-alert','fulfilment-task']) ON CONFLICT DO NOTHING;
 END IF;
 RETURN action;
END $$;
CREATE FUNCTION butterflii.staging_catalogue() RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('slug',p.slug,'name',p.name,'price',p.price_pence,'available',p.status='published' AND i.verified AND i.stock-i.reserved>0) ORDER BY p.slug),'[]'::jsonb)
 FROM butterflii.products p JOIN butterflii.inventory i ON i.product_id=p.id AND i.variant='default'
 WHERE p.kind='artwork' AND p.slug IN ('abstract','bubbles','giraffe','lemons','purple-abstract','red-sky','starfish','sunset','turtle-in-the-sea')
$$;
CREATE FUNCTION butterflii.staging_orders() RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',o.id,'status',o.status,'total',o.total_pence,'notifications',(SELECT count(*) FROM butterflii.staging_notification_outbox n WHERE n.order_id=o.id)) ORDER BY o.created_at DESC),'[]'::jsonb)
 FROM (SELECT id,status,total_pence,created_at FROM butterflii.orders ORDER BY created_at DESC LIMIT 100) o
$$;
CREATE FUNCTION butterflii.staging_order(p_order uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('id',id,'session',stripe_session_id,'status',status,'total',total_pence,'notifications',(SELECT coalesce(jsonb_agg(jsonb_build_object('channel',channel,'mode',mode) ORDER BY channel),'[]'::jsonb) FROM butterflii.staging_notification_outbox WHERE order_id=p_order)) FROM butterflii.orders WHERE id=p_order
$$;
-- Wrappers have a non-login owner restricted by table grants and RLS, not the postgres superuser.
GRANT CREATE ON SCHEMA butterflii TO butterflii_checkout_runtime;
DO $$ DECLARE fn text; BEGIN FOREACH fn IN ARRAY ARRAY['staging_start(uuid,jsonb,integer)','staging_reconcile(uuid,text,jsonb)','staging_catalogue()','staging_orders()','staging_order(uuid)'] LOOP
 EXECUTE 'ALTER FUNCTION butterflii.'||fn||' OWNER TO butterflii_checkout_runtime';
 EXECUTE 'REVOKE ALL ON FUNCTION butterflii.'||fn||' FROM PUBLIC,anon,authenticated';
 EXECUTE 'GRANT EXECUTE ON FUNCTION butterflii.'||fn||' TO butterflii_storefront';
END LOOP; END $$;
REVOKE CREATE ON SCHEMA butterflii FROM butterflii_checkout_runtime;
GRANT butterflii_checkout_runtime TO postgres WITH SET FALSE;
COMMIT;
