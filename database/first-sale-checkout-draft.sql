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
