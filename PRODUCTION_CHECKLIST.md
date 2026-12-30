# Production readiness

[Public viewing](https://streamsphere-watch.vercel.app/) is live in a separate static deployment. The gates below concern public access to the full platform. See [the release report](FINAL_RELEASE_REPORT.md) for the exact evidence.

## Local safeguards
- [x] Separate environment templates, startup validation and ignore rules
- [x] Production bundle, API start command, readiness endpoint and shutdown handling
- [x] Isolated model and route tests with external media mocked
- [x] Authorization, expiry, duplicate follows and rollback tests
- [x] Test-only Razorpay flow, synthetic pass expiration and revocation, live checkout disabled

- [x] Tag limits, cross-tab session rotation, image previews, captions and playback retry
- [x] Durable queue, interrupted cascade recovery, rate budgets and request identifiers
- [x] Synthetic owner analytics and moderator permissions, suspension and appeal flow
- [x] Isolated build matched the refreshed distribution and Chrome exercised built files
- [x] Read-only CI workflow prepared, automatic deploys disabled on main

- [x] Local Google API check, live category chips and one silent embedded video in Chrome
- [x] Encrypted local restore of 13 collections and 53 indexes on isolated data
- [x] Verify restricted replacement credential, staging feed and direct API denial
- [ ] Confirm quota alerts, official player and mobile behavior through the protected URL
- [ ] Keep production denied until separate owner approval and every release gate passes

## Release gates
- [ ] Approve target region, supported runtime, budget, privacy and data retention policy
- [ ] Validate exact origin, HTTPS, cookie behavior, SPA rewrites and proxy upload timeouts
- [ ] Rotate any historically exposed secrets and check deployment artifact contents
- [ ] Verify shared ingress quotas, IP forwarding and per-account abuse controls under concurrency
- [ ] Review CORS, CSRF, CSP, TLS headers, file decoding, malware scanning and content reporting
- [ ] Repeat isolated Cloudinary results behind hosted proxies, including 100 MiB limits, timeouts, cancellation, hide, replacement and cleanup
- [ ] Validate indexes on a representative restored database, large playlists, deep pages, concurrent uploads and stale reference cleanup
- [ ] Verify physical devices, additional engines, screen readers, contrast and a manual keyboard audit
- [ ] Configure redacted structured logs, alerts, metrics, spending caps and on-call ownership
- [ ] Rehearse encrypted restore, orphan reconciliation, rollback and forced reauthentication
- [ ] Verify private push and Actions, all 30 hosted checks and release prerequisites under the owner's conditional promotion authorization

- [ ] Approve human review coverage, incident escalation, administrator MFA, evidence retention and appeal procedures
- [ ] Reconcile legacy raw session records and approve compatibility cutoff
- [ ] Migrate legacy public delivery, validate takedown and provider invalidation, review YouTube retention and all seven information pages

## Additional paid release gates
- [ ] Approve target countries, tax, refunds, creator verification, payout and dispute handling
- [ ] Test provider sandbox with verified events, retries, reconciliation and cancellation
- [ ] Verify protected media delivery, ledger and revocable access across devices
- [ ] Obtain separate explicit approval for any live activation
