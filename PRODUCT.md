# StreamSphere product and operating choices

Research checked 28 Dec 2026. The platform behavior below comes from primary sources. Priorities, workloads and thresholds are proposals for StreamSphere. No provider accounts were connected.

## MVP decisions

1. **Free follows first.** [YouTube monetization](https://support.google.com/youtube/answer/72857?hl=en) separates recurring channel perks from the share a creator receives when Premium members watch. Keep the existing subscriber/channel relationship free. Test one paid creator tier with a small cohort before considering an all-platform plan. A premium pool needs reliable viewing attribution, fraud controls, refund adjustments and a creator statement. Raw play counts are insufficient.
2. **Creator dashboard.** [YouTube retention reports](https://support.google.com/youtube/answer/9314415?hl=en) help creators locate audience drop-off. Creator Studio now summarizes current published content, views, subscribers, video likes, comments and recent activity. Gate watch-time reporting on reliable measurement. Instrument consent-aware play, periodic progress and completion, deduplicate by playback session and exclude owner plays. Show retention by video once there are enough viewers to preserve privacy. Validate against known test sessions before using any metric for payouts.
3. **Discovery.** [YouTube recommendation signals](https://support.google.com/youtube/answer/16089387?hl=en) include viewing and search history. Keep newest and most viewed as baselines. The Following feed uses subscriptions. Next test category affinity with repetition limits and a chronological fallback. Compare completed minutes per visit, creator diversity and hide/report rate. Offer history controls before personalization.
4. **Moderation before scale.** [Twitch AutoMod](https://help.twitch.tv/articles/en_US/Knowledge/how-to-use-automod) holds risky messages for moderator review. The candidate implements reports, throttling, a human queue and basic appeals. Add mute/block, creator comment controls and evidence retention rules. Track time to review, reversals and repeated abuse. Require takedown and escalation procedures before inviting unrestricted public uploads.
5. **AI later.** [YouTube automatic dubbing](https://support.google.com/youtube/answer/15569972?hl=en) offers review before release. Start with creator-approved editable captions, permission to process media and clear deletion controls. Measure corrections and cost per finished minute. Defer generated voices and autonomous moderation decisions.

## Cost scenario in USD per month

These are list-price illustrations. Check region, taxes, support and quotas before budgeting. Assume 1,000 stored minutes, 10,000 delivered minutes and 2 Mbit/s constant average bitrate. Each minute is 15 decimal MB, so source storage is 15 GB and delivery 150 GB. Renditions, images, backups, transformations and buffering add usage.

| Item | Calculation |
|---|---|
| API | [Render](https://render.com/hosting/web-apps) lists a 512 MB, 0.5 CPU service at $7. Use for a small pilot only after testing concurrent 100 MB uploads, timeouts and temporary disk. |
| Database | [Atlas](https://www.mongodb.com/pricing) lists Flex for development/testing at $0.01/hour up to $30, and Dedicated starting at $56.94/month. Use a dedicated estimate for production planning and price backups separately. |
| Existing Cloudinary | [Billing rules](https://cloudinary.com/documentation/billing_and_plans) count 1 GB storage per credit and 1 GB video delivery on Free or 2 GB on self-service paid plans. This example needs 165 Free credits or 90 paid credits before other usage. [Free includes 25, Plus 225 at $99 monthly](https://cloudinary.com/pricing). Verify plan-specific video limits. |
| Alternative video service | [Cloudflare Stream](https://developers.cloudflare.com/stream/pricing/) would charge $5 for 1,000 stored minutes and $10 for 10,000 delivered minutes. Images, integration and migration overhead are separate. No migration made. |

Example starting total for API, entry dedicated database and monthly Cloudinary Plus is $162.94. Excludes SPA hosting, egress outside media, monitoring, incident response, backups, workers, domain, payments and staff. At 100,000 delivered minutes the same bitrate consumes 750 paid delivery credits alone. Review bitrate and cache hit rate weekly. Set spend alerts at 50%, 75% and 90% of the actual contracted allowance. Compare adaptive delivery only with observed watch-time and buffering data.

## Payment sandbox

[Stripe Checkout](https://docs.stripe.com/api/checkout/sessions/create) is an evaluation choice. Provider eligibility, currencies, country support, compliance and creator payout terms are open. The standalone Backend/sandbox/checkout.js adapter accepts only test keys, one recurring sandbox price, an idempotency ID and fixed local return URLs. It has no Express route. The automated test injects a fake transport. No subscription, real customer or payment is created by the tests.

For a future authorized sandbox exercise, create an isolated [sandbox](https://docs.stripe.com/testing), configure a test recurring price, provide server-only settings from the environment template and pass them as key and price to createTestCheckout. Use one server-generated requestId per attempt and reuse it on retry. Send the resulting URL only to the initiating tester. Exercise success, decline, additional authentication, renewal failure, cancellation and refund. Never use a redirect as proof of payment.

Before granting any access, add [signed event verification](https://docs.stripe.com/webhooks/signature) using the unmodified request body before the JSON parser, persist unique event IDs, reconcile out-of-order events and associate the provider customer with a verified local user. Follow [subscription events](https://docs.stripe.com/billing/subscriptions/webhooks) for paid invoices and active status, renewal, past-due grace, cancellation and revocation. Model paid entitlements separately. Require expiring authorized media access, an audit ledger, reconciliation, refunds and tested revocation. Evaluate [Connect](https://docs.stripe.com/connect) separately for creator onboarding and payouts. Live activation remains out of scope.

## India-first membership design · disabled

[Patreon pricing](https://www.patreon.com/pricing) illustrates how platform and processing fees affect creator take-home pay. Evaluate a simple published fee model and show gross, refunds, taxes, processing, platform share, reserves and net creator earnings separately. Do not infer eligibility or a payout rate for StreamSphere.

| Decision | Razorpay | Existing Stripe experiment |
|---|---|---|
| Recurring flow | [Subscriptions](https://razorpay.com/docs/payments/subscriptions/) with server-owned plan, authorization and recurring billing. Confirm [supported banks and apps](https://razorpay.com/docs/payments/subscriptions/supported-banks-apps) for UPI AutoPay, cards or mandates. | Test Checkout creates a hosted subscription session. Confirm merchant onboarding and [India recurring authorization](https://docs.stripe.com/india-recurring-payments?integration=subscriptions) including mandate and additional authentication handling. |
| Events | Verify [raw body and signature](https://razorpay.com/docs/webhooks/validate-test/) with the provider library. Record x-razorpay-event-id before processing. | Verify the Stripe signature over raw bytes, durably deduplicate event IDs and process [subscription lifecycle events](https://docs.stripe.com/billing/subscriptions/webhooks). |
| Creator settlement | Validate [Route](https://razorpay.com/docs/payments/route/) availability, linked accounts, reversals and settlement reports. | Qualify [Connect](https://docs.stripe.com/connect) onboarding, transfers, payout coverage and dispute responsibilities separately. |

Shortlist Razorpay first for an India-focused sandbox if local payment method coverage is the deciding factor. Preserve the Stripe mock as the existing comparison. Obtain merchant eligibility, supported recurring methods, settlement terms, jurisdictional review and fee quotes before choosing either. No provider call or new SDK was enabled.

- Keep free Subscription rows unchanged. Introduce versioned offers for platform premium or creator tiers, server-priced checkout attempts, provider customer mappings, memberships with renewal state, scoped entitlements with expiry, and append-only payment, refund, dispute and creator ledger entries. Store integer minor units, currency and provider IDs. Require unique provider/event and checkout idempotency keys.
- Register a dedicated signed webhook route before Express JSON parsing. Persist verified events before acknowledging them, handle replay safely and fetch authoritative state on ordering conflicts. Grant access only for a verified paid period matching product, account, currency and price. Never trust a browser callback. Resolve cancellations, failed renewals, grace periods, partial refunds, chargebacks and expiry explicitly. Revoke server grants and playback renewals according to the approved policy.
- Reconcile daily against subscriptions, payments, settlements and ledger totals per currency. Hold payouts while discrepancies or disputes remain. Require approval for exceptions and a reversible compensating entry for each correction. Test sandboxes with duplicate and reordered events, invalid signatures, renewal failures and refunds before rollout.

## AI design · disabled

Use a separate opt-in job pipeline with a feature flag off by default. Retain a consent record with scope and source version. Apply per-account cost ceilings and a deletion workflow for transcripts, embeddings, outputs and provider copies. Check video permissions on every read and retrieval. Treat transcript text as untrusted content and prohibit model-triggered external actions.

| Proposal | Source and quality gate |
|---|---|
| Caption assistance | Generate editable timed cues only after consent. Creator reviews timing, names and language before publication. Measure correction rate per minute. |
| Summaries and automatic notes | Generate timestamped chapters from approved transcripts. Require source links and creator approval. Track unsupported claims. |
| Video questions | Retrieve only authorized time ranges. Cite timestamps and abstain when evidence is missing. Evaluate cross-video data isolation. |
| Quizzes | Store draft questions, answer rationale and supporting cues. Require editorial review for ambiguous answers. |
| Recommendations | Compare chronological subscriptions against topic signals on opted-in data. Measure creator diversity, satisfaction and report rate. Provide reset, opt-out and chronological fallback. |

Keep these outside production navigation pending quality, privacy, data residency, deletion and cost approval.
