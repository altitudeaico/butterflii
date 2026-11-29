# HQ PIN management and recovery

Approved requirement: Elsie must be able to reset her PIN. Proposed design pending implementation against existing authentication.

- Authenticated change: verify current PIN server-side, enter and confirm replacement, rate-limit attempts.
- Forgotten PIN: generic recovery request, authenticated authorised parent approval, short-lived single-use reset capability bound to account; child chooses replacement privately.
- Never expose existing PIN, store plaintext PINs, log credentials, or permit recovery to elevate roles.
- Use existing credential hashing and session architecture after inspection; invalidate prior sessions and reset grants atomically on successful reset.
- Audit request, approval and completion without secrets. Test wrong PIN, unauthorised approval, expiry, replay, concurrent reset, cross-account access and session revocation.
- Keep production unchanged; no live credentials reset or deployment without approval.
