-- Disposable fixture only. Run after order-lifecycle-fixture.sql.
\set ON_ERROR_STOP on
BEGIN;
\ir first-sale-checkout-draft.sql
INSERT INTO butterflii.products(id,slug,name,kind,price_pence,status)
SELECT md5(slug)::uuid,slug,slug,'artwork',price,'published' FROM (VALUES
('abstract',1000),('bubbles',1000),('giraffe',1000),('lemons',1000),('purple-abstract',1000),('red-sky',1000),('starfish',1500),('sunset',1500),('turtle-in-the-sea',1500)) a(slug,price);
INSERT INTO butterflii.inventory(id,product_id,variant,stock,reserved,verified)
SELECT md5('first-sale-'||slug)::uuid,id,'default',1,0,true FROM butterflii.products WHERE slug NOT IN ('art','mug');
DO $$
DECLARE oid uuid:='00000000-0000-0000-0000-000000000091'; r jsonb; basket jsonb; e jsonb;
BEGIN
 SELECT jsonb_agg(jsonb_build_object('slug',slug,'quantity',1)) INTO basket FROM butterflii.products WHERE slug NOT IN ('art','mug');
 r:=butterflii.start_first_sale_checkout(oid,basket,0);
 IF (r->>'total_pence')::integer<>10500 OR jsonb_array_length(r->'lines')<>9 THEN RAISE EXCEPTION 'Catalogue mismatch'; END IF;
 IF (SELECT count(*) FROM butterflii.checkout_intents WHERE order_id=oid AND state='uncertain')<>1 THEN RAISE EXCEPTION 'Missing intent'; END IF;
 BEGIN PERFORM butterflii.start_first_sale_checkout(oid,basket,0); RAISE EXCEPTION 'Duplicate accepted'; EXCEPTION WHEN unique_violation THEN NULL; END;
 IF butterflii.reconcile_checkout_draft(oid,'timeout','{"kind":"unknown"}')<>'hold' THEN RAISE EXCEPTION 'Unsafe timeout'; END IF;
 e:=jsonb_build_object('kind','session','orderId',oid,'key','butterflii-test-'||oid,'session','cs_test_firstsale','amount',10500,'currency','gbp','livemode',false,'state','expired-unpaid');
 IF butterflii.reconcile_checkout_draft(oid,'expiry',e)<>'expire' THEN RAISE EXCEPTION 'Expiry failed'; END IF;
 IF EXISTS(SELECT 1 FROM butterflii.inventory i JOIN butterflii.products p ON p.id=i.product_id WHERE p.slug NOT IN ('art','mug') AND (i.stock<>1 OR i.reserved<>0)) THEN RAISE EXCEPTION 'Stock not restored'; END IF;
 IF has_function_privilege('anon','butterflii.start_first_sale_checkout(uuid,jsonb,integer)','EXECUTE') OR has_function_privilege('authenticated','butterflii.start_first_sale_checkout(uuid,jsonb,integer)','EXECUTE') THEN RAISE EXCEPTION 'Public grant'; END IF;
END $$;
ROLLBACK;
