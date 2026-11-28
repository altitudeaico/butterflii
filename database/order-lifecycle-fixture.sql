\set ON_ERROR_STOP on
BEGIN;
CREATE SCHEMA butterflii;
CREATE TABLE butterflii.products(id uuid PRIMARY KEY,slug text UNIQUE,name text,kind text,price_pence integer,status text);
CREATE TABLE butterflii.inventory(id uuid PRIMARY KEY,product_id uuid REFERENCES butterflii.products,variant text,stock integer,reserved integer DEFAULT 0,verified boolean,CHECK(reserved BETWEEN 0 AND stock),UNIQUE(product_id,variant));
CREATE TABLE butterflii.orders(id uuid PRIMARY KEY,status text,total_pence integer,shipping_pence integer,stripe_session_id text UNIQUE);
CREATE TABLE butterflii.order_items(order_id uuid REFERENCES butterflii.orders,inventory_id uuid REFERENCES butterflii.inventory,name text,quantity integer,unit_pence integer,PRIMARY KEY(order_id,inventory_id));
\ir stock-reservation-draft.sql
\ir stock-sale-draft.sql
\ir stock-cancellation-draft.sql
\ir stock-expiry-draft.sql
\ir stock-uncreated-recovery-draft.sql
\ir checkout-coordinator-draft.sql
\ir reconciliation-queue-draft.sql
INSERT INTO butterflii.products VALUES ('00000000-0000-0000-0000-000000000001','art','Painting','artwork',1500,'published'),('00000000-0000-0000-0000-000000000002','mug','Mug','merchandise',1400,'published');
INSERT INTO butterflii.inventory VALUES ('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000001','default',1,0,true),('00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000002','default',3,0,true);
COMMIT;
