# Sandbox reconciliation evidence (blank procedure, no execution authorised)

Store completed records only in an access-restricted parent-controlled location, not in GitHub, public site assets, chat transcripts, browser storage or application logs. This repository contains only the blank procedure. No evidence store is provisioned.

Before activation: record approved commit, Worker version, parent approval reference, fresh UUID v4 run ID, UTC start and expiry (maximum 30 minutes), and confirmation that public checkout returns 503. Never record keys, bearer tokens, passwords, checkout URLs, customer data or raw network dumps.

After an attempt: disable activation first, remove run-specific runtime configuration, verify protected POST and public checkout return 503, and record UTC time and deployed version. Inspect Stripe test mode only, using client_reference_id / metadata.order_id equal to the run ID and the expected idempotency key butterflii-test-{runId}. Record the number of matching sessions, test session ID if present, GBP amount in pence (expected 1350), mode, payment and session status. Do not pay the session. If no match is found, record the scope and time of the search; absence alone does not establish that an in-flight request failed. If any result is uncertain, retain the marker and block further runs pending reconciliation. Do not automatically retry.

## Blank private evidence record

- Approved commit / Worker version:
- Parent approval reference / UTC time:
- Run UUID / activation start and expiry UTC:
- Pre-activation checkout HTTP status:
- Attempt UTC time / outcome (verified, refused, uncertain):
- Deactivation UTC time / Worker version:
- Protected POST / public checkout HTTP status:
- Stripe test-mode search scope / UTC time:
- Matching session count / test session ID (if any):
- Currency / amount in pence / mode / payment status / session status:
- Reconciliation decision (confirmed or unresolved) / reviewer / UTC time:
- Separate reset approval reference (if applicable):
- Reset and disabled-state verification evidence (if applicable):

Follow sandbox-attempt-reset.md for any later reset. Never reset an unresolved attempt. No live payments, no automatic marker reset, no customer checkout activation.
