# Commission enquiry preview

Preview page: `/commission-enquiry.html`. This is isolated from live commerce.

Six stages collect purpose, idea and multiple gallery references, size, studio pricing/lead time/fulfilment, contact details and review. Links from a work pass `?reference=slug`; repeated parameters select multiple works. No sign-in or payment is required. The guide dimensions are provisional and explicitly illustrative.

`enquiry-contract.mjs` is the shared browser/server validation contract. The server validates again, strips irrelevant conditional answers, rejects unknown artwork references and verifies uploaded image signatures. Never trust client-only checks.

## Storage and CRM boundary

Supabase project `xkwngpybedpspjwurqmc`, Edge Function `butterflii-commission-preview`. The deployment includes `index.ts`, plus copies of `enquiry-contract.mjs` and `gallery-data.mjs` alongside it. Redeploy the function when either contract or gallery registry changes. Browser origin is restricted to the concept preview. This new public intake endpoint has JWT verification disabled because enquiries do not require customer accounts; private tables and the persistence RPC are service-role only.

Apply `database/commission-enquiries-preview.sql` once. It creates isolated RLS-enabled preview intake and CRM outbox tables and a private upload bucket. Existing orders, inventory and HQ records are untouched. Four reference images maximum, 3 MB each, JPG/PNG/WebP. No public upload URLs. Keep service credentials in Edge Function environment only.

The submission UUID and canonical fingerprint make same-content retries return the existing reference. Different content with the same UUID is rejected. Intake reserves a row before uploading; retries recover partial uploads using deterministic paths. Rate limits are eight new enquiries per IP hash per hour and 300 per day. The salted IP hash is never exposed to visitors. Origin checks are a browser boundary, not bot authentication; consider a managed bot challenge before opening a production endpoint.

CRM outbox entries start `awaiting_configuration` and the enabled service-only dispatcher claims them after durable intake. Preview CRM sync was verified on 3 December in location `p33WPgqPZ7vXXtcjmE7C`. No email, WhatsApp or marketing workflow runs; the interface still identifies submissions as preview tests.

For the GHL connection: upsert a contact by email, create one opportunity per enquiry, attach the brief/reference and private attachment access through the parent HQ, and record returned IDs in the outbox. Use the enquiry UUID as an integration identity. Retry failed syncs without losing briefs or creating duplicate opportunities. Keep marketing consent separate from permission to reply. Audit existing workflows before allowing tags or pipeline changes to send messages. Parent-managed HQ editing and intake review UI are follow-up work; do not expose storage to anonymous users.

## Validation

`node --test concepts/commission-studio/*.test.mjs`

`node scripts/build-concept.cjs`

Hosted checks: save a synthetic preview enquiry with a private upload, repeat the same UUID/content, reject changed content, reject other origins and invalid image bytes, confirm anonymous database/RPC access is denied. Do not use real client details for testing.

## Prepared GHL dispatcher

`butterflii-commission-sync-preview` is service-role-only (JWT verification plus exact server-role check). It stays disabled until both `BUTTERFLII_GHL_COMMISSION_TOKEN` and `BUTTERFLII_GHL_COMMISSION_ENABLED=true` exist in its server environment. No secret belongs in the browser or Git. The intake schedules a background dispatch after durable saving, so a CRM outage never loses the enquiry or blocks confirmation. Existing saved rows remain pending until explicitly retried.

Audit on 3 December found the existing `Butterflii Enquiries` pipeline, ID `pK7WPHzNzzTLfTaecSzn`, with first stage `New Enquiry`, ID `8ca4ac2f-8747-47ff-956e-ea32e9cfd486`. The only existing website private integration is read-only. Do not broaden it silently. The new integration needs only `contacts.write` and `opportunities.write`; no messaging, payment or workflow scopes.

Apply `database/commission-crm-preview.sql`, then deploy dispatcher `index.ts` and `ghl-sync.mjs`. Per-step checkpoints record contact, opportunity and note IDs. A timeout or rejection moves the outbox to `needs_review`; a process crash leaves it `processing`. Neither is automatically replayed, because HighLevel does not support idempotency on these writes. Reconcile in GHL before requeueing. The brief is HTML-escaped, and private upload URLs never enter CRM notes. Budgets are not booked revenue. No marketing tags or messaging calls are made. Audit active workflows before enabling writes, as GHL contact/opportunity creation can itself trigger automations.

HighLevel permits only one opportunity per contact in a pipeline unless the location allows multiple opportunities. A repeat-client rejection goes to `needs_review` rather than overwriting a previous commission. Confirm the intended account setting before production launch.

Adapter tests: `node --test supabase/functions/butterflii-commission-sync-preview/ghl-sync.test.mjs`. Provider references: https://marketplace.gohighlevel.com/docs/ghl/opportunities/create-opportunity/ and https://marketplace.gohighlevel.com/docs/ghl/contacts/create-note/ .

## Studio pricing and lead time

The studio sets commission prices. The enquiry does not ask visitors for a budget or invite them to set a price. Contract version 2 strips legacy budget/date inputs and records `pricing: studio-set`, `completionWeeks: 2`, `timing: two-weeks`. Completion is two weeks from commission confirmation; postage/delivery is additional time afterwards. No visitor-selected completion deadline is promised. The proposal provides the price and arrangements, with the working 50% reservation rate.

## CRM and email review checkpoint

The existing enquiry pipeline has been updated in GHL to eight stages: New Enquiry, Brief discussion, Proposal sent, Awaiting reservation, Commission booked, In progress, Ready for collection / dispatch, Completed. Existing first-stage ID is unchanged. Added Ready ID `12137512-1754-48a3-97cd-26c859cb910c`; Completed ID `03b1a92f-6eb5-4040-bc15-f3af4fcd324a`. Declined enquiries use Lost status.

GHL integration `Butterflii commission enquiries preview` was created with contacts.write and opportunities.write only (ID `6b1149621121eb670dc60b01`). Its replacement key was saved by the user as an encrypted Supabase secret on 3 December. The preview dispatcher is enabled. Synthetic enquiry BFL-7CC6669358374040B6B9AF88E5E04069 reached state `sent`, with contact, opportunity and note IDs checkpointed and no error. Here `sent` means CRM sync completed, not an email send. The opportunity creation endpoint requires `/opportunities/`; the trailing slash is covered by an adapter regression test. No credentials are recorded in source or logs.

Actual GHL templates updated and saved: BFL-T17 acknowledgement (`6b0c37e063777a4a5e2a106b`) and BFL-T20 parent alert (`6b0c37e4d668206eb78d6e00`), including subjects and preheaders. The current saved sender is Butterflii Art Studio / hello@butterfliiartstudio.com; domain authentication and actual delivery have not been verified. No test or customer email was sent. Opportunity.name must be resolved in opportunity-triggered workflow context before activation. Private file links are not emailed.

Eight email design previews are generated from `operations/emails/commission-emails.mjs` by `operations/emails/build-preview.mjs`, at `/email-preview`. Only T17 and T20 have been installed in GHL so far. Other designs are review drafts with inactive example links; do not send them. Stage changes alone must never imply paid reservation or dispatch. Keep the proposal/payment/fulfilment checks and parent review. Studio prices, two-week completion, and additional delivery time are reflected in the drafts.


Workflow `BFL-19 Commission enquiry notifications (review draft)` (`f28df66c-1c70-442c-b88c-88b4ac7a2aa9`) is saved in Draft, scoped to opportunity creation in Butterflii Enquiries. It contains the T20 parent alert to the parent business account and T17 customer acknowledgement. No emails were sent. Before publishing, verify sender domain authentication, merge values and that notifications wait for the full brief checkpoint, rather than merely opportunity creation. The CRM note is saved after opportunity creation, so the current trigger alone is not a completed-sync guarantee. Other lifecycle email designs are not wired.

## Verified notification rehearsal, 3 December 2026

T17 is now saved in Elsie's approved first-person voice, signed Elsie, with parent support in the footer. Its sender and preview text were updated in both the template and the workflow's independent copy. The dedicated sending-domain header was overriding action-level names; it is now `Elsie | Butterflii Art Studio <hello@butterfliiartstudio.com>`. Reply-To remains the parent business inbox. This domain header applies to all email from mail.butterfliiartstudio.com.

Added opportunity field `BFL Commission Brief Ready`, ID `vNARBWxQY7xKvmnD2Rc0`, key `bfl_commission_brief_ready`. The dispatcher writes `ready` only after the full brief note is saved and checkpointed. It confirms the returned opportunity, account, pipeline, contact and field value before recording `ghl_brief_ready=true`. Missing/ignored fields fail closed into review. Apply `database/commission-readiness-preview.sql` before deploying this adapter. This migration was applied to the isolated preview outbox on the existing Family OS project; dispatcher version 5 is deployed with JWT and exact service-role authentication preserved.

BFL-19 now triggers on opportunity changes with Brief Ready containing `ready` AND pipeline Butterflii Enquiries. Re-entry is disabled; multiple opportunity executions remain enabled. This prevents repeat notification for later changes to the same commission while allowing separate commissions. The parent alert remains the internal T20 design; only customer messages use Elsie's voice.

Fresh browser enquiry BFL-BC5418A930C74F3B908C0BB295D1922F was saved through all six steps: studio pricing, two-week completion, Golden Hour/Lemons references, email reply permission and no marketing consent. Its outbox reached `sent` with contact, opportunity, note and readiness checkpoint. Here `sent` means CRM sync, not email delivery.

Tests were addressed only to parent-owned inboxes. The manual workflow run executed T20 and T17 but lacked opportunity context, leaving the reference blank. A second, actual opportunity-triggered rehearsal temporarily restricted the trigger to `workflow-test-20261203`, enabled that restricted workflow, and changed only the synthetic opportunity's marker. Both actions executed at 18:40 UTC. The received customer message had the correct reference and `Elsie | Butterflii Art Studio` From name; Gmail headers confirm SPF and DKIM pass. Parent-alert execution is confirmed in GHL logs; its inbox receipt was not independently read. Gmail categorised the received customer message under Promotions.

After rehearsal the workflow was returned to Draft, normal `ready` filtering restored and saved, and the synthetic opportunity marker restored to `ready`. No broad email activation, production storefront change, live payment activation or merge. The current preview still truthfully says that ordinary preview submissions do not send confirmation emails. Public activation requires coordinated preview/production copy and deployment, plus review of remaining launch prerequisites. Other lifecycle designs remain uninstalled/unwired.

Validation: all 29 concept, email and adapter tests pass, including note failure blocking readiness, final readiness confirmation, ignored custom-field rejection, and completed-checkpoint no-op replay. The live opportunity-trigger test also confirms merge context.

## Merge preparation

The default `wrangler.jsonc` now preserves main’s existing storefront entrypoint, public build and staging bindings. Experimental deployment uses the explicit `wrangler.concept.jsonc` configuration instead (`wrangler deploy --config wrangler.concept.jsonc`); merging this source does not activate the commission concept on the production storefront. Existing hosted concept deployments remain separate. Static and browser catalogue checks now assert the approved zero-merchandise policy. Commission concept, email and CRM adapter tests run in CI.

## Public studio release, 4 December 2026

The owner authorised publishing the new studio to butterfliiartstudio.com. GitHub Pages uses the explicit `scripts/build-studio-release.cjs` build, preserving the existing HQ assembly. This removes concept directions and internal email preview pages, redirects the old gallery/shop/contact paths, and replaces preview-only form wording. It does not expose checkout or collect a payment.

Public form endpoint `butterflii-commission-intake` accepts only the exact HTTPS apex and www origins. It uses the same validated, rate-limited, idempotent private persistence boundary and service-only dispatcher. Deploy its index.ts alongside copies of the shared enquiry-contract.mjs and gallery-data.mjs. The server sets intakeMode=live itself after validation; the browser cannot select this marker. Existing preview rows remain labelled preview. Live CRM names omit PREVIEW and use source Butterflii Art Studio website. Live notification marker is `live-ready`, distinct from the preview marker `ready`.

Private tables and upload bucket retain their original `_preview` names for compatibility. They now also contain live enquiries: do not treat these tables as disposable test data or clear them. Existing preview endpoint remains unchanged.

Before notification activation use the exact live-ready marker filter, update installed email links to the main domain, and verify a parent-owned live form submission and its opportunity context. Payment, proposal and fulfilment emails remain subject to their existing parent-review requirements.
