# Protected Stripe sandbox release gates

Scope: connectivity only. No customer checkout, stock changes, payment completion or live keys.

## Before deploying
- All checks on exact PR head must pass, including Worker preview and backend regression.
- Deploy with STRIPE_TEST_ENABLED absent or false; never set activation variables in preview.
- Verify canonical Worker health, disabled customer checkout, disabled protected POST, denied foreign origin and unknown routes. Verify public assets and HQ still work.
- Verify runtime secret remains encrypted; do not copy it into logs, browser code, repository or build variables.

## Before activation
- Obtain explicit approval for one sandbox session creation. Confirm restricted test key and intended Stripe account.
- Generate a fresh lowercase UUID v4 for each activation; record reference and UTC start/end without secrets. Never reuse a previous reference or retry an uncertain request after Stripe's idempotency retention window.
- Configure only production Worker, exact HQ URL and public key, start/end epoch milliseconds, maximum one hour. Enable last.
- Verify actual parent login and role; never share tokens. No artist access. No public test UI.
- Run only fixed GBP 1350 pence session creation. No payment submission. Record returned test session ID and verified amount/currency.
- If response is uncertain or invalid, stop; reconcile in Stripe sandbox using reference before retrying or starting another activation. Do not assume rejection means no session was created.
- Disable immediately after test, verify disabled response, and expire outstanding unpaid sandbox sessions using approved access. Do not delete records or modify live payments.

## Remaining gates
Actual role enforcement, restricted key permissions, actual Stripe session creation, duplicate/concurrent idempotency and expiry/reconciliation remain unverified until exercised. A successful build is not proof of any of these. Customer checkout remains disabled until separate inventory, webhook, order, fulfilment and launch approval gates pass.
