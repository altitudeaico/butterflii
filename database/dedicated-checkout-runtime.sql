BEGIN;
CREATE ROLE butterflii_checkout_runtime NOLOGIN NOINHERIT NOBYPASSRLS;
GRANT USAGE ON SCHEMA butterflii TO butterflii_checkout_runtime;
GRANT SELECT ON butterflii.products,butterflii.inventory,butterflii.orders,butterflii.order_items,butterflii.checkout_intents,butterflii.checkout_reconciliation TO butterflii_checkout_runtime;
GRANT UPDATE(reserved,stock) ON butterflii.inventory TO butterflii_checkout_runtime;
GRANT INSERT,UPDATE ON butterflii.orders,butterflii.checkout_intents TO butterflii_checkout_runtime;
GRANT INSERT ON butterflii.order_items,butterflii.checkout_reconciliation,butterflii.reconciliation_queue TO butterflii_checkout_runtime;
GRANT SELECT ON butterflii.reconciliation_queue TO butterflii_checkout_runtime;
GRANT UPDATE(price_pence) ON butterflii.products TO butterflii_checkout_runtime;
REVOKE UPDATE(price_pence) ON butterflii.products FROM butterflii_checkout_runtime;
-- Row locks require UPDATE privilege; grant only an innocuous column, not price.
GRANT UPDATE(created_at) ON butterflii.products TO butterflii_checkout_runtime;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['products','inventory','orders','order_items','checkout_intents','checkout_reconciliation','reconciliation_queue'] LOOP EXECUTE format('CREATE POLICY checkout_runtime ON butterflii.%I TO butterflii_checkout_runtime USING (true) WITH CHECK (true)',t); END LOOP; END $$;
GRANT EXECUTE ON FUNCTION butterflii.start_first_sale_checkout(uuid,jsonb,integer),butterflii.reserve_checkout(uuid,jsonb,integer),butterflii.begin_checkout_attempt(uuid),butterflii.reconcile_checkout_draft(uuid,text,jsonb),butterflii.confirm_reserved_sale(uuid,text,integer),butterflii.expire_reserved_order(uuid,text),butterflii.release_uncreated_checkout(uuid) TO butterflii_checkout_runtime;
COMMIT;