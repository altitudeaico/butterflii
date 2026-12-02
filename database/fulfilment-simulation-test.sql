\set ON_ERROR_STOP on
\ir fulfilment-simulation-draft.sql
INSERT INTO fulfilment_sim.orders(id,mode) VALUES ('DEMO-DELIVERY','delivery'),('DEMO-COLLECTION','collection'),('DEMO-RACE','delivery');
DO $$
DECLARE oid text; v integer; mode_name text;
BEGIN
 FOREACH oid IN ARRAY ARRAY['DEMO-DELIVERY','DEMO-COLLECTION'] LOOP
  SELECT mode INTO mode_name FROM fulfilment_sim.orders WHERE id=oid;
  PERFORM fulfilment_sim.advance(oid,'c1',0,'dad','super_admin','check','condition_checked');
  PERFORM fulfilment_sim.advance(oid,'c2',1,'mum','ops_admin','check','protected');
  PERFORM fulfilment_sim.advance(oid,'c3',2,'mum','ops_admin','check','label_checked');
  PERFORM fulfilment_sim.advance(oid,'pack',3,'mum','ops_admin','pack');
  PERFORM fulfilment_sim.advance(oid,'approve',4,'dad','super_admin','approve');
  IF mode_name='delivery' THEN
   PERFORM fulfilment_sim.advance(oid,'send',5,'dad','super_admin','dispatch','DEMO-TRACK');
   PERFORM fulfilment_sim.advance(oid,'fail',6,'mum','ops_admin','exception','failed_delivery');
  ELSE
   PERFORM fulfilment_sim.advance(oid,'send',5,'dad','super_admin','ready_collection');
   PERFORM fulfilment_sim.advance(oid,'fail',6,'mum','ops_admin','exception','missed_collection');
  END IF;
  BEGIN
   PERFORM fulfilment_sim.advance(oid,'bad',7,'artist','artist','resolve','repack');
   RAISE EXCEPTION 'Unexpected success';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Forbidden' THEN RAISE; END IF;
  END;
  BEGIN
   PERFORM fulfilment_sim.advance(oid,'bad',7,'dad','super_admin','complete');
   RAISE EXCEPTION 'Unexpected success';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Invalid completion' THEN RAISE; END IF;
  END;
  v:=fulfilment_sim.advance(oid,'resolve',7,'dad','super_admin','resolve','repack');
  IF v<>8 OR NOT EXISTS(SELECT 1 FROM fulfilment_sim.orders WHERE id=oid AND stage='preparing' AND approved_by IS NULL AND tracking IS NULL AND cardinality(checks)=0) THEN RAISE EXCEPTION 'Unsafe resolution'; END IF;
  IF (SELECT count(*) FROM fulfilment_sim.events WHERE order_id=oid)<>8 THEN RAISE EXCEPTION 'Missing history'; END IF;
 END LOOP;
 IF has_function_privilege('anon','fulfilment_sim.advance(text,text,integer,text,text,text,text)','EXECUTE') OR has_function_privilege('authenticated','fulfilment_sim.advance(text,text,integer,text,text,text,text)','EXECUTE') THEN RAISE EXCEPTION 'Unexpected grant'; END IF;
END $$;
INSERT INTO fulfilment_sim.orders(id,mode) VALUES ('DEMO-DAMAGE','delivery');
DO $$
BEGIN
 PERFORM fulfilment_sim.advance('DEMO-DAMAGE','damage',0,'dad','super_admin','exception','damaged');
 IF NOT EXISTS(SELECT 1 FROM fulfilment_sim.orders WHERE id='DEMO-DAMAGE' AND stage='exception' AND exception_reason='damaged') THEN RAISE EXCEPTION 'Damage not recorded'; END IF;
 PERFORM fulfilment_sim.advance('DEMO-DAMAGE','resolve',1,'mum','ops_admin','resolve','repack');
 BEGIN
  PERFORM fulfilment_sim.advance('DEMO-DAMAGE','dispatch',2,'dad','super_admin','dispatch','DEMO-TRACK');
  RAISE EXCEPTION 'Unexpected success';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Invalid dispatch' THEN RAISE; END IF;
 END;
END $$;
