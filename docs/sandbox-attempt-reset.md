# Sandbox attempt reset (not authorised for execution)

The browser marker butterflii-sandbox-attempted is deliberately global to the official HQ origin and survives reloads. Any existing value blocks a new attempt. Web Locks serialize cooperating tabs; Stripe idempotency is the cross-device safeguard for a single run ID. Neither browser mechanism is a server-side security boundary.

1. Disable runtime activation and verify protected POST and public checkout return 503. Close all other HQ tabs and stop pending requests.
2. Reconcile the previous run in Stripe test mode using the recorded run ID / client reference and idempotency key. Record outcome, session ID if any, amount, currency and status. If uncertain, stop; do not clear marker or create a new run. Never assume expiry proves no session was created.
3. Obtain explicit parent approval for a new run. Record reconciliation and approval. Do not reuse an old run ID.
4. Only while runtime remains disabled, an authorised parent may remove the single localStorage key butterflii-sandbox-attempted for https://butterfliiartstudio.com using browser developer tools. Do not clear all site data, credentials or other keys. Reload HQ to reset in-memory protection. No automated reset is implemented.
5. Verify disabled state again before any separate activation approval. Repeat reconciliation for any uncertain result.

This is a proposed operational procedure, not a reset action. Browser lock/storage integration and cross-device Stripe behaviour require real browser/sandbox verification. No live charges or customer checkout activation.
