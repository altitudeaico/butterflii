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
