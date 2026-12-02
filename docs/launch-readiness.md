# Butterflii launch readiness

## Verified on 2 December 2026

Guest staging checkout created Stripe test session and completed order c086fb57-abaa-46a7-a6a1-ff37478ddaf9 for GBP 15. Stripe reported paid/complete. The saved staging order reported paid, turtle-in-the-sea stock became zero and reserved became zero. Three dry-run notification records were stored; this does not establish delivery of any email or GHL message.

## Original artwork focus

Merchandise is paused. Its catalogue is retained in operations/merchandise-catalogue-paused.js and its image assets remain in the repository. Public catalogue is empty, shop listings and merchandise basket registration are removed, and saved merchandise basket entries are discarded. Existing order records are unchanged. Server-side staging checkout already accepts only the nine original artwork slugs. The legacy order.html file is not included in the public build.

## HQ verification still outstanding

The deployed preview /hq/ returned HTTP 404 on 2 December. The repository provides a separate build:staging assembly containing HQ, and automated browser coverage checks its saved-orders page against a disposable database. This does not establish that the deployed HQ screen displays the paid order.

Configure the preview deployment to serve dist-staging with the existing staging Worker and provide the HQ public build settings. Keep the existing production assembly unchanged. Restore STAGING_PARENT_IDS using the previously selected adult account ID; do not widen the allow-list. HQ_PUBLISHABLE_KEY is persisted in preview configuration. Verify the paid order through a signed-in eligible parent account, then sign out and verify the order list disappears.

## Before live customer payments

- Confirm the adult legal seller and customer-facing trading details.
- Confirm the original artworks, prices, available inventory and collection/delivery terms. Do not copy staging sold status into live inventory without checking the actual artwork.
- Complete and review the live payment implementation and configuration; the current route deliberately rejects live keys and production checkout is disabled.
- Add verified payment webhooks and reconciliation so order confirmation does not depend on a customer returning to the shop.
- Configure and test customer confirmations, studio alerts and fulfilment tasks. Current notification records are previews only.
- Verify the public checkout, cancellation, payment failure, stock contention and HQ fulfilment journey before activation.

No live activation, key rotation, customer communication or merge is part of this change.
