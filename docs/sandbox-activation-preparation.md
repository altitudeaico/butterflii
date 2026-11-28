# PAY08.05.05.04g activation preparation

Production baseline: 166024d023b63d922226a497daa639a92d041baf. Seven GitHub checks passed. Browser report: Cloudflare version 13a36a19 at 100%, rollback b96a5417, public pages and Dad panel 12/12 passed. Only STRIPE_TEST_SECRET_KEY configured. No automatic Worker requests.

Outstanding: Mum, artist and signed-out browser checks; signed-out check can use separate private window. Existing HQ service worker initially served old bundle; ordinary reload resolved. Track update notification separately.

## Activation design
Worker is authoritative. Require exact true flag, canonical UUID v4 run ID, canonical epoch millisecond start and expiry, active interval no longer than 30 minutes, restricted test key, pinned HQ project, parent authentication and fixed quote. Recheck time after authentication. Customer checkout always disabled. No live key, no stock changes. No automatic retries.

This preparation retains both HQ hard-disabled gates. Before first test, implement and test a read-only authenticated availability endpoint and HQ activation integration, with server-side expiry enforced independently. No automatic execution from status polling. Do not expose keys or tokens. No runtime activation in this PR.

For actual activation, use fresh run ID and timestamps; set enabled flag last. Verify parent and signed-out browser access before activation. Reconcile uncertain results in Stripe, never create a fresh run to retry an uncertain outcome. Disable flag immediately after test, remove run ID and timestamps, verify protected endpoint and public checkout return 503. Do not remove existing restricted key. No new paid infrastructure.
