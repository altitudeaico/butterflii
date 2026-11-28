-- Disposable simulation only. Never apply to production.
CREATE SCHEMA fulfilment_sim;
REVOKE ALL ON SCHEMA fulfilment_sim FROM PUBLIC, anon, authenticated;
CREATE TABLE fulfilment_sim.orders(
 id text PRIMARY KEY CHECK(id ~ '^DEMO-[A-Z0-9-]+$'),
 mode text NOT NULL CHECK(mode IN ('delivery','collection')),
 stage text NOT NULL DEFAULT 'preparing' CHECK(stage IN ('preparing','packed','approved','dispatched','awaiting_collection','exception','completed')),
 version integer NOT NULL DEFAULT 0,
 checks text[] NOT NULL DEFAULT '{}',
 approved_by text,
 tracking text,
 exception_reason text,
 resume_stage text
);
CREATE TABLE fulfilment_sim.events(
 order_id text REFERENCES fulfilment_sim.orders,
 event_id text NOT NULL, version integer NOT NULL, actor text NOT NULL,
 action text NOT NULL, detail text, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(order_id,event_id), UNIQUE(order_id,version)
);
CREATE FUNCTION fulfilment_sim.advance(oid text,eid text,expected integer,actor text,role_name text,action_name text,detail text DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE o fulfilment_sim.orders%ROWTYPE;
BEGIN
 IF role_name IS NULL OR role_name NOT IN ('super_admin','ops_admin') OR actor IS NULL OR actor='' THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF eid IS NULL OR eid !~ '^[A-Za-z0-9_-]{1,80}$' THEN RAISE EXCEPTION 'Invalid event'; END IF;
 SELECT * INTO STRICT o FROM fulfilment_sim.orders WHERE id=oid FOR UPDATE;
 IF EXISTS(SELECT 1 FROM fulfilment_sim.events WHERE order_id=oid AND event_id=eid) THEN RAISE EXCEPTION 'Duplicate event'; END IF;
 IF expected IS DISTINCT FROM o.version THEN RAISE EXCEPTION 'Stale version'; END IF;
 CASE action_name
 WHEN 'check' THEN
  IF o.stage<>'preparing' OR detail IS NULL OR detail NOT IN ('condition_checked','protected','label_checked') OR detail=ANY(o.checks) THEN RAISE EXCEPTION 'Invalid checklist'; END IF;
  o.checks:=array_append(o.checks,detail);
 WHEN 'pack' THEN
  IF o.stage<>'preparing' OR NOT o.checks @> ARRAY['condition_checked','protected','label_checked'] THEN RAISE EXCEPTION 'Packing incomplete'; END IF;
  o.stage:='packed';
 WHEN 'approve' THEN
  IF o.stage<>'packed' THEN RAISE EXCEPTION 'Invalid approval'; END IF;
  o.stage:='approved';o.approved_by:=actor;
 WHEN 'dispatch' THEN
  IF o.stage<>'approved' OR o.approved_by IS NULL OR o.mode<>'delivery' OR detail IS NULL OR detail !~ '^DEMO-[A-Z0-9-]{1,60}$' THEN RAISE EXCEPTION 'Invalid dispatch'; END IF;
  o.stage:='dispatched';o.tracking:=detail;
 WHEN 'ready_collection' THEN
  IF o.stage<>'approved' OR o.approved_by IS NULL OR o.mode<>'collection' THEN RAISE EXCEPTION 'Invalid collection'; END IF;
  o.stage:='awaiting_collection';
 WHEN 'exception' THEN
  IF NOT ((o.stage='dispatched' AND detail='failed_delivery') OR (o.stage='awaiting_collection' AND detail='missed_collection') OR (o.stage IN ('preparing','packed','approved','dispatched','awaiting_collection') AND detail='damaged')) OR detail IS NULL THEN RAISE EXCEPTION 'Invalid exception'; END IF;
  o.resume_stage:=o.stage;o.stage:='exception';o.exception_reason:=detail;
 WHEN 'resolve' THEN
  IF o.stage<>'exception' OR detail IS DISTINCT FROM 'repack' THEN RAISE EXCEPTION 'Invalid resolution'; END IF;
  o.stage:='preparing';o.checks:='{}';o.approved_by:=NULL;o.tracking:=NULL;o.exception_reason:=NULL;o.resume_stage:=NULL;
 WHEN 'complete' THEN
  IF o.stage NOT IN ('dispatched','awaiting_collection') THEN RAISE EXCEPTION 'Invalid completion'; END IF;
  o.stage:='completed';
 ELSE RAISE EXCEPTION 'Invalid action';
 END CASE;
 o.version:=o.version+1;
 UPDATE fulfilment_sim.orders SET stage=o.stage,version=o.version,checks=o.checks,approved_by=o.approved_by,tracking=o.tracking,exception_reason=o.exception_reason,resume_stage=o.resume_stage WHERE id=oid;
 INSERT INTO fulfilment_sim.events(order_id,event_id,version,actor,action,detail) VALUES(oid,eid,o.version,actor,action_name,detail);
 RETURN o.version;
END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA fulfilment_sim FROM PUBLIC,anon,authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA fulfilment_sim FROM PUBLIC,anon,authenticated;
