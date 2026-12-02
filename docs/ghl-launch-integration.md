# GHL launch gate

Approved 2026-11-29: retain Stripe account acct_1NWhXsAYApIICgfp and existing nine live payment links. GHL location p33WPgqPZ7vXXtcjmE7C. Existing GHL Stripe connection points to acct_1TufjjAHarFQ5gEL per browser audit; do not disconnect until dependencies and replacement eligibility verified.

Business name Butterflii Art Studio; seller Altitude AI Consulting Ltd; GBP; no VAT; website https://butterfliiartstudio.com; admin and business email olatoyefirm@gmail.com; proposed sender hello@butterfliiartstudio.com and sending domain mail.butterfliiartstudio.com. Verify sender mailbox and DNS before activation. No additional costs without approval.

Payment integration must verify Stripe signatures, account/environment, paid status, currency, known payment link and artwork metadata; never route unrelated account transactions to GHL. Persist unique Stripe session and payment intent identifiers; use durable per-action delivery state and retries; investigate ambiguous sends rather than blindly retrying. Upsert contact by email, record order reference and amount, notify admin, send transactional customer confirmation, create fulfilment task. Marketing consent separate and explicit. Do not claim native GHL payment records exist unless verified; distinguish CRM order record from native transaction. No raw payment credentials or card data in GHL.

Acceptance: test paid purchase, duplicate replay, unrelated business event, unpaid/failed event, contact deduplication, admin and customer receipt, fulfilment, enquiry and newsletter consent, sender authentication and delivery. Retain historical unpaid test orders, exclude from reports. No live customer emails or public checkout before approval and acceptance. Current status NO-GO; GHL configuration not yet changed.
