-- Prepare a dedicated Hyperdrive identity without a password or login capability.
-- The owner sets its password and enables LOGIN privately, after checking the target project.
-- Existing permission groups remain NOLOGIN.
BEGIN;
CREATE ROLE butterflii_staging_login NOLOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 5;
GRANT butterflii_storefront TO butterflii_staging_login WITH INHERIT TRUE, SET FALSE;
ALTER ROLE butterflii_staging_login SET search_path = pg_catalog;
ALTER ROLE butterflii_staging_login SET statement_timeout = '8s';
ALTER ROLE butterflii_staging_login SET idle_in_transaction_session_timeout = '10s';
COMMIT;
