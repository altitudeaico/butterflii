# Staging purchase milestone

Scope: PR #27, branch `bus-02-integration-candidate`. Production and main are unchanged. This document distinguishes implemented behaviour from activation evidence.

## Implemented

- The exact staging origin is `https://bus-02-integration-candidate-butterflii.olatoyefirm.workers.dev`.
- Shop and artwork pages load a staging-only purchase panel. Other origins retain their existing enquiry journey. A disabled or incomplete deployment shows an explicit setup message, rather than pretending purchases work.
- Parent sign-in uses the existing HQ Auth issuer. Tokens remain in memory. Each protected request checks the current HQ user/profile and a server-configured parent UUID allowlist. Artist, anonymous, expired and unlisted accounts are denied. GET reads require a bearer token; mutation requests additionally require the exact staging Origin.
- Only the nine existing original artworks are included. Server database prices and verified stock are authoritative. Merchandise awaits stock verification. Collection is free for the rehearsal; all delivery selections require a quote and block payment.
- A durable order and reservation precede Stripe. The same basket/order retries through the same provider idempotency key. Changed baskets cannot reuse that order. Browser Web Locks coordinate in-flight checkout across tabs.
- A return URL is not payment evidence. The server verifies signed test webhook events or retrieves the attached test session from Stripe. Currency, amount, mode, reference, metadata and environment must agree before the database changes.
- Cancellation expires the Stripe session and retrieves its state before releasing stock. Ambiguous failures retain reservations for reconciliation. A racing completed payment is confirmed instead of released.
- Payment confirmation creates exactly three durable notification previews: customer confirmation, admin alert and fulfilment task. They are dry-run records, not sent messages or completed GHL workflow wiring.
- The shop includes a read-only parent order view. HQ includes an optional saved staging orders component, explicitly enabled only by `VITE_STAGING_COMMERCE_ORIGIN` in a staging build on the exact staging origin. Ordinary HQ builds and artist lenses do not mount it.

## Deployment requirements, not yet verified

On 2 December 2026, the staging runtime functions and a separate restricted connection identity were applied to the dedicated Butterflii project `xkwngpybedpspjwurqmc`. The existing database held one paid Stripe test order and no customer contact details. This evidence does not establish a completed deployed sandbox purchase. Family OS and HQ databases were not changed.

The connection identity `butterflii_staging_login` inherits only storefront permissions and remains NOLOGIN without a password. Permission checks confirm bounded catalogue execution, no direct order-table access and no runtime-role membership. Provider security, performance and health checks completed without warnings. An authenticated connection still needs verification after private password setup.

The owner confirmed that Cloudflare successfully tested and created Hyperdrive `butterflii-staging` (`f8ff557a5dba4d1697766cf9c6a6f0fe`), with caching disabled, using the restricted login through the Supabase session pooler on port 5432. The preview binding is now persisted under `previews.hyperdrive`. A live authenticated query through the deployed Worker remains unverified. No runtime secret or Stripe webhook registration has been verified. Preview variables are persisted in Wrangler with checkout disabled: `BUTTERFLII_ENVIRONMENT=staging`, the HQ issuer URL and `STAGING_CHECKOUT_ENABLED=false`.

1. Sign into Cloudflare and inspect the existing preview deployment and its build/source association. Do not create or update production bindings, DNS, routes or live payment links.
2. Use the dedicated Butterflii staging database above. Do not use Family OS or HQ data. For a fresh disposable environment, apply the existing dedicated first-sale, checkout-runtime and storefront-role migrations, then `database/staging-purchase-runtime.sql` and `database/staging-connection-role.sql`. Never reset existing orders or stock as part of connection setup.
3. Privately set a password and enable LOGIN only for `butterflii_staging_login`. Keep `butterflii_storefront` and `butterflii_checkout_runtime` as NOLOGIN permission groups. Store connection credentials in Hyperdrive, never this repository, chat or browser code.
4. Configure a Hyperdrive binding called `STAGING_DATABASE`, with query caching disabled. Fresh stock and read-after-write order state are required. Use the project Connect screen for a direct or session connection on port 5432. Do not use the transaction pooler on port 6543. Record the resulting non-secret Hyperdrive ID in preview configuration only; never guess it.
5. On this preview only, configure `BUTTERFLII_ENVIRONMENT=staging`, `STAGING_CHECKOUT_ENABLED=true` only when ready for controlled testing, comma-separated `STAGING_PARENT_IDS`, `HQ_URL`, `HQ_PUBLISHABLE_KEY`, and secret `STRIPE_TEST_SECRET_KEY`. The HQ URL must match the existing configured HQ issuer. Only a publishable HQ key and a Stripe `sk_test_` or `rk_test_` key are accepted.
6. For automatic completion without a customer return, register a test-mode Stripe endpoint at `/api/staging/stripe-webhook` and store its signing secret as `STRIPE_TEST_WEBHOOK_SECRET`. The endpoint is disabled without that secret. Restrict event delivery to checkout session completion and expiry. The authenticated return reconciliation remains an independent recovery path.
7. To include the new HQ panel, run `npm run build:staging` with `BUTTERFLII_ENVIRONMENT=staging`, `HQ_URL` and the public `HQ_PUBLISHABLE_KEY`. This builds a separate `dist-staging` containing the storefront and HQ under `/hq/`, with `VITE_STAGING_COMMERCE_ORIGIN` set to the exact staging origin. Configure only the preview to serve this staged output alongside its Worker. The normal public output intentionally excludes HQ. Existing HQ production deployment is not modified.
8. Leave GHL workflows in draft and outbound sending off. Verify notification preview records before any separate test-recipient send approval.

## Verification and completion gates

Run `npm ci`, `npm test`, `npm run build`, the HQ production build, a Worker dry-run build, the dependency audit, and the full CI workflow. `npm run test:staging-browser` runs the full storefront/Worker/SQL journey using intercepted authentication and Stripe. All browser requests are intercepted; no external provider, funds or messages are involved. This is not evidence of a deployed Stripe sandbox purchase.

The milestone is complete only when all checks pass **and** the deployed preview is independently verified with:

- parent authentication and artist denial;
- real Stripe sandbox success, declined card and cancellation;
- matching saved order, stock and exactly-once notification previews;
- a second buyer failing to reserve an already reserved or sold original;
- repeated submission, lost-response retry and webhook replay;
- mobile and desktop purchase/navigation checks;
- saved staging order visibility in the staged HQ build, including sign-out/expiry clearing;
- an explicit record that no live funds, customer messages or production changes occurred.

## Rollback

Set `STAGING_CHECKOUT_ENABLED=false` on the preview, then revert its deployment to the recorded previous version if required. Preserve orders and reconciliation evidence. Never release reservations based only on a browser return, HTTP timeout, or failed webhook delivery.
