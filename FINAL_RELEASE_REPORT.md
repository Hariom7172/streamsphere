# StreamSphere · 30 December 2026

**[Public viewing edition](https://streamsphere-watch.vercel.app/) VERIFIED LIVE.** The owner approved a dedicated free static site for 12 originals. [Deployment status](DEPLOYMENT_STATUS.md) records the tested scope. The full platform remains protected.

## Earlier full-platform assessment · 29 December 2026

**Local candidate READY WITH CONDITIONS. Public launch BLOCKED.** See [deployment evidence](LIVE_DEPLOYMENT_REPORT.md), [release log](LAUNCH_PROGRESS.md), [testing](TESTING.md) and [operations](DEPLOYMENT.md). This section supersedes the previous snapshot below.

Dashboard par cover image ab add aur replace kar sakte hain. Reload aur mobile layout Chrome mein verify hue. Guest ko 12 original playable videos milte hain. 69 repeatable checks ke latest runs pass hue. Real Cloudinary mein chhote test uploads aur protected playback verify hue. Hosted login, full upload size, physical devices, policy approval aur production restore drill abhi baaki hain.

| Area | Decision | Evidence and remaining conditions |
|---|---|---|
| Visitor feed | READY WITH CONDITIONS | Original catalog with 12 real clips and posters plus native uploads. Restricted local YouTube discovery returned 18 entries. One embedded silent video progressed through 11 seconds. Hosted mixed feed verified. Hosted external playback pending. |
| Auth and profile | READY WITH CONDITIONS | Cookie rotation, logout across tabs, protected redirects, Studio cover persistence and missing legacy ID checked. Hosted HTTPS, proxy and cookie behavior remain open. |
| Media | READY WITH CONDITIONS | Guarded new video and poster paths verified in isolation. Migrate or revoke older public asset URLs separately. Production-scale transfer remains a gate. |
| Community and moderation | READY WITH CONDITIONS | Synthetic interaction, roles, takedown, appeal and restoration tested. Assign human review and escalation coverage. |
| Payments | BLOCKED | Razorpay test-only orders and 30-day pass tested via simulator. No real checkout verified. Commercial activation requires new approval. |
| Accessibility | READY WITH CONDITIONS | Five desktop Chrome widths, selected axe checks and keyboard paths. Original MVP acceptance remains 19 of 20 with cross-device assessment partial. |
| Hosting | READY WITH CONDITIONS | [Protected frontend](https://streamsphere-4116r96i4-hariom-0a53.vercel.app) and [staging backend](https://streamsphere-staging.onrender.com/healthz) share the tested commit. [Acceptance matrix](LIVE_DEPLOYMENT_REPORT.md) incomplete. Production remains denied. |

## Publication

[Current application SHA](https://github.com/Hariom7172/streamsphere/commit/dce2b4620562a7b568b9c50e6959034f17cef8ed) passed [CI](https://github.com/Hariom7172/streamsphere/actions/runs/52555669652). The revoked Google credential was replaced on staging. [Checkpoint](DEPLOYMENT_STATUS.md).

Initial private main verified at [a790f42d305a8cd7a8d8814e9482bb5b2cbd7309](https://github.com/Hariom7172/streamsphere/commit/a790f42d305a8cd7a8d8814e9482bb5b2cbd7309). [Actions run 52454297110](https://github.com/Hariom7172/streamsphere/actions/runs/52454297110) passed. Current deployment status and remaining authorizations are tracked separately. The local Express preflight successfully initialized 13 models on the approved non-production Atlas staging database. No production database was accessed.

## Historical baseline

## StreamSphere 1.0 · Local release candidate

28 December 2026 · Windows · JavaScript · React 19, Express 5 and MongoDB

## Executive summary in Hinglish

StreamSphere ka local release candidate ab 57 automated checks pass karta hai. Original 20 checks mein se 19 poori tarah verify hue. Paanch Chrome widths par navigation aur keyboard checks pass hue, lekin physical devices, dusre browsers aur screen readers ki verification baaki hai. Isliye 95% sirf original local checklist ka score hai.

Login aur logout doosre tab mein sync hue. Video retry se views duplicate nahi hue. Profile settings, captions, Watch Later, Continue Watching, Studio aur report review ka local evidence mil gaya hai. Fresh dist bhi Chrome mein chala. Cloudinary mock tha. Hidden video ka purana direct link chal sakta hai. Public launch se pehle isolated staging, provider checks, access policy aur restore drill zaroori hain.

## Release decisions

| Decision | Result | Evidence or condition |
|---|---|---|
| Original local MVP | READY WITH CONDITIONS | 19 of 20 fully verified, 95% on the original checklist. Cross-device accessibility remains partial. |
| Added user capabilities | READY WITH CONDITIONS | Ten local feature checks below met their defined API or browser criteria. Provider and operational qualifications remain. |
| Automated local checks | READY | 57 independent checks passed, none failed or skipped on final runs. Lint, build and artifact checks passed separately. |
| GitHub publication | READY WITH CONDITIONS | Repository files and CI prepared. Git metadata absent. Review actual candidate, license and secret scan, then obtain approval. |
| Staging deployment | BLOCKED | Requires approval, isolated database and media account, host, credentials, TLS and proxy configuration. |
| Public release | BLOCKED | Requires staging acceptance, media policy, moderation staffing, recovery drills, capacity and privacy reviews, and release approval. |

## What changed and how it was checked

| Area | Implementation and verification |
|---|---|
| Architecture | Same two JavaScript packages, no new dependencies. Router inspection found 25 named or index destinations plus catch-all, 58 versioned method/path pairs plus health and 11 registered models. Baseline counts were 16, 38 and 7. |
| Discovery and layout | Shared dark and light tokens, original mark, collapsible rail, modal mobile navigation, account menu, theme persistence, suggestions, filter chips, sort, lazy posters, route splitting, loading skeletons, focus styling, fallback UI, status notices and 404. Only stored platform content supplies engagement metrics. |
| Sessions | A request revision prevents obsolete responses. Login, logout and password changes signal other tabs to check HTTP-only cookies. Web Locks coordinate refresh. The server checks account, session and suspension. New refresh values are stored as digests. Shared-context Chrome and the API race tests verify the supported path. |
| Profile | The previous account APIs now have protected settings with full name, email, preview and replacement for both images, validated password change and sign-in after revocation. Image failure injection preserved the current asset. |
| Tags | The server previously sliced excess tags. Both create and update now return 400 over ten. The editor counts entries and rejects oversize tags before sending. Exact ten and excess tests passed. |
| Playback | GET remains read-only. Stable event IDs make retries idempotent within the 1,024-ID window. The player uses the returned count. Owner playback updates history without adding views. Continue Watching reopened the synthetic clip at one second after a pause. |
| Media recovery | Database reservations precede upload. Failed saves, ambiguous provider outcomes and image swaps have reference-aware cleanup. Deletion uses a persistent job, leased retries, bounded comment batches and dependent reference removal. Tests injected failed saves, provider deletion failure and DB interruption midway through the cascade. |
| Member features | Free follows, subscriptions feed, published-only library, comments, tweets, three target-specific likes, private playlists, timed captions, history, saved progress, watch later and unread notifications. Lists use bounded pages or a capped recent history. |
| Creator and trust | Creator Studio uses owner-scoped counts, top videos, relative view bars, management links and recent activity. Reports support categories, protected review, decision history, video and comment takedown, suspension, restoration and appeals. Synthetic admin was provisioned only in the disposable fixture. |
| Security | Origin and custom-header validation for browser mutations, per-IP budgets, file signature checks, exact origin and production configuration checks, request IDs, restricted error bodies, API security headers, optional safe request logs and graceful shutdown. Readiness returned 200 connected and 503 in a disconnected handler check. |
| Query performance | A 12-result popular sort on 400 synthetic rows improved from 400 to 12 records examined. Newest also examined 12. The complete feed still counts all matches. Case-insensitive substring search, high offsets, large playlists, subscription fanout and Studio aggregation require representative load tests. |


## QA and production build

| Local check | Baseline | Final run | Notes |
|---|---:|---:|---|
| Model assertions | 22 | 22 | Real temporary MongoDB |
| Original API scenarios | 10 | 10 | Registration to playlist pagination |
| Multipart boundaries | 3 | 3 | Local disk cleanup and size limits |
| Checkout adapter | 1 | 1 | Fake transport only |
| Additional configuration and API cases | 0 | 12 | Two standalone checks and ten nested HTTP scenarios |
| Frontend tests | 6 | 8 | Axios retries, account changes, safe redirects and headers |
| Browser journey | 1 | 1 | One extended Playwright test, multiple assertions |
| **Total** | **43** | **57** | Each leaf counted once |

Backend npm test reported 22 model assertions and 28 Node entries, including two parent tests. Counting only 26 Node leaves avoids double-counting. Frontend reported eight passing tests. The disk-based Chrome test passed in 40.97 seconds inside the test body. Final test runs reported zero failures, zero cancellations and zero skips. Lint, builds, static checks and repeated browser runs are excluded from 57.

Vite 8.4.0 built 2,291 modules on the first isolated run. After the final UI change a second isolated output passed asset verification. The old dist contained five generated files. A hash-verified copy is under the frontend node_modules/.cache directory. It is disposable and will not survive a clean install. The refreshed dist matches all 20 files from the final isolated build by SHA-256. The prior hashed JS and CSS were replaced. No application file was deleted.

The final bundle has 14 JavaScript chunks and one stylesheet. Entry JS is 344.42 kB, 112.98 kB gzip. CSS is 22.12 kB, 6.11 kB gzip. Router and Lucide produced four module-level use-client warnings. This client-only build passed. Splitting defers page code. The entry bundle still warrants profiling.

The static check verified four HTML asset references, a relative API prefix and absence of selected server secret markers and loopback API overrides. Those checks do not prove absence of every secret. No backend environment was supplied to the browser fixture. Chrome exercised real React and Express, login and deep links on loopback, route chunks, a missing asset 404, a custom not-found screen and the expected auth redirects. The test failed on uncaught page exceptions or application console errors. Browser resource messages for HTTP and network failures were filtered, including intentional guest 401s and simulated outages. This does not certify a deployed server or HTTPS cookie policy.

Chrome ran at 360, 390, 768, 1024 and 1440 px. The current suite passed on the refreshed disk bundle and on a separate in-memory production build. The browser test uses disposable synthetic accounts, mocked Cloudinary and a local generated WebM. An early resume test failed against the non-seekable mock. Returning byte ranges made the recorded clip seekable and the reopened player reached the saved position. No real CDN was exercised.

Offline clean npm installs succeeded in isolated copies for both lockfiles. A separate production-only backend install loaded all ten direct runtime dependencies. Native bcrypt comparison passed despite an npm install-script warning. Other corrected intermediate failures involved two lint errors, a test callback assertion and browser context or locator assumptions. [TESTING.md](TESTING.md) maps all 35 requested areas and records the failed attempts, fixes and untested scenarios.

## Original MVP verification matrix

One point per original check with completed and verified status. All other statuses score zero. This measures local acceptance only.

| ID | Original acceptance check | Status | Local evidence |
|---|---|---|---|
| 01 | Register with avatar and reject duplicates | Completed and verified | Chrome completed multipart registration. HTTP duplicate returned 409. Media was mocked. |
| 02 | Login, protected deep link, navbar, reload and logout | Completed and verified | Guest deep link, signup, login and navbar persisted across reload. Logout returned to login. |
| 03 | Refresh, expiry, replay rejection and password revocation | Completed and verified | HTTP rotation race, replay and expiry. Password change invalidated both browser tabs. |
| 04 | Same-tab request isolation across accounts | Completed and verified | Adapter suite rejected delayed retries and preserved the next session across cancellation. |
| 05 | Manage profile, password, avatar and cover from the UI | Completed and verified | Chrome changed profile, previewed and replaced both images and changed password. HTTP provider failure preserved the previous avatar. |
| 06 | Read a channel, follow, list and unfollow | Completed and verified | Chrome followed and unfollowed another creator. Concurrent requests converged in MongoDB. |
| 07 | Browse and search published videos | Completed and verified | Escaped search, published visibility, search suggestions and browser navigation passed. |
| 08 | Category selection and every sort control | Completed and verified | Chrome exercised category buttons and each UI sort. Ordered query page checked on 400 rows. |
| 09 | Submit multipart video, validate files and roll back failed writes | Completed and verified | Multipart Chrome upload, file size boundaries, invalid signature and simulated provider and database failures. |
| 10 | Play a local WebM, record views and show history | Completed and verified | Synthetic WebM advanced in Chrome. Aborted view retried. HTTP event replay, owner exclusion and distinct history verified. |
| 11 | Enforce owner-only video updates, hiding, republishing and deletion | Completed and verified | HTTP tested owner and peer writes, hiding and restoration. Media delivery is a separate gate. |
| 12 | Preserve all accepted editor metadata or return explicit validation | Completed and verified | Ten tags round-tripped. Excess uploads and edits returned 400. Chrome blocked the eleventh. |
| 13 | Post comments and enforce author-only CRUD | Completed and verified | HTTP lifecycle and ownership plus browser post and like. |
| 14 | Post tweets and enforce author-only CRUD | Completed and verified | HTTP lifecycle and ownership plus mobile-width post and like. |
| 15 | Like, unlike and list published videos | Completed and verified | HTTP PUT and DELETE, hidden filtering, browser Like and Liked videos. |
| 16 | Manage private playlists and add or remove videos once | Completed and verified | Owner filters, CRUD, duplicates, browser save and removal. |
| 17 | Paginate visible library entries in order | Completed and verified | 53 visible entries across three HTTP pages. Browser removed the last entry and returned to page one. |
| 18 | Coordinate account changes and refresh across tabs | Completed and verified | Two same-origin Chrome tabs shared one successful rotation and synchronized switch, logout, login and password revocation. |
| 19 | Responsive and accessible journeys across devices | Partially implemented | Five Chrome widths, keyboard drawer focus, theme and a loaded caption cue passed. Physical devices, other engines and assistive technology remain open. |
| 20 | Consistent recovery after interrupted deletion or upload | Completed and verified | Provider failure, DB write failure, interrupted playlist cleanup, overdue lease retry and repeated execution tested on synthetic records. |

## Additional release features

| Added user capability | Status | Evidence |
|---|---|---|
| Following feed | Completed and verified | Unauthenticated request denied. Followed creator appeared in the viewer's published feed. |
| Comment and tweet likes | Completed and verified | Parallel PUT requests converged, DELETE cleared counts and both UI buttons updated. |
| Watch later | Completed and verified | HTTP duplicate protection, removal and viewer isolation. Chrome saved and reopened a video. |
| Continue watching | Completed and verified | HTTP progress, zero reset, Chrome pause and seek on return with range delivery. |
| In-app notifications | Completed and verified | Actor isolation, deduplication, mark-read, Chrome unread state. |
| Creator captions | Completed and verified | Owner-bound VTT update and removal, malformed data rejected, Chrome loaded a cue. |
| Creator Studio | Completed and verified | Viewer cannot select another owner's stats. Published totals, activity and performance bars use stored data. |
| Reporting | Completed and verified | Video, account and comment reports in HTTP tests. Chrome submitted a report. |
| Moderation | Completed and verified | Member denied, staff decision in browser, takedown, suspension, restoration and history in HTTP tests. |
| Appeals | Completed and verified | Wrong owner denied. One suspension appeal accepted. Restored account requires fresh login. |

These ten checks measure local behavior. Some features have HTTP-level coverage only. No real moderator account was created.

| Other work | Status | Release impact |
|---|---|---|
| Real provider and public CDN behavior | Blocked | Requires authorized, isolated Cloudinary and deployment settings. |
| Operator shutdown and backup recovery | Implemented but untested | Startup validation and readiness checked separately. Graceful process shutdown and the recovery runbook need a rehearsal. |
| Distributed abuse controls and multi-engine accessibility | Partially implemented | Process-local budgets and Chromium coverage only. |
| Paid entitlement delivery, watch-time analytics and AI | Not implemented | Disabled by design. Payment adapter tested only with fake transport. |
| Hosted CI execution | Blocked | Requires an approved remote repository and runner. |

## Known gaps, privacy and operations

- Hidden means excluded from other users' StreamSphere reads. An existing public Cloudinary link can still play after hiding or moderation. Restricted delivery is designed in [DEPLOYMENT.md](DEPLOYMENT.md) and remains disabled. Accounts suspended for misconduct lose sessions. Published content requires a separate takedown decision.
- Rate limits are per process and reset on restart. Verify forwarding trust, shared quotas, host controls, browser CSP, file decoding and malware scanning before opening uploads. Signature checks and basic caption parsing are preliminary filters. The preview flow cannot establish full media validity.
- Cross-tab coordination depends on browser support and a common origin. Without Web Locks, competing refreshes may require another login. Interrupted navigation can lose the last seconds of playback. Rollup counts are current snapshots. Activity begins with the 28 December 2026 implementation. Watch time, unique viewers and retention are unavailable. Notifications are best effort.
- The worker processes ten jobs per sweep, leases for five minutes and flags jobs after eight failed attempts. Multi-collection updates are recoverable steps, with possible transient inconsistencies and races. Review exhausted jobs, late references and pending moderation decisions. No actual process-kill drill or long-running load test occurred.
- Browser coverage is Chromium on Windows with simulated viewport sizes and network faults. Other engines, physical devices, screen readers, real external embeds, dedicated provider tests, near-limit video transfer and recovery exercises remain untested. Current registry advisory status is unknown. See [all gates](PRODUCTION_CHECKLIST.md).

## Database and external requirements

Use an authorized isolated snapshot to inspect duplicate keys, media references and existing session rows before rolling out additive fields and indexes. Review new Bookmark, Notification, Cleanup and Report collections. Check role and suspension defaults, video and comment takedown fields, view deduplication, captions and the additional feed, reverse playlist and likes indexes. Plan index builds and deployment order. No real database migration ran.

Legacy raw refresh credentials can rotate into digests. Verify removal after the old maximum lifetime and revoke exceptions before retiring compatibility. Older clients require a coordinated upgrade for the mutation header. Rollback to older authentication code may require forced login. Accept staging only after restore, rollback, provider cleanup and proxy tests.

Use a dedicated MongoDB project, Cloudinary environment and HTTPS origin with the same-origin API path where possible. Supply external secrets through the host. Establish operator identity, monitoring, alerts, backup retention and deletion procedures. The [operations guide](DEPLOYMENT.md) covers manual administrator provisioning, access-controlled delivery design, canary rollout and rollback. [Product evaluation](PRODUCT.md) includes cost assumptions and linked provider sources.

## Approval and future work

No commit, push, deployment, provider change, purchase or live payment was made. The next recommended action is approval of an isolated staging environment with a budget ceiling and a decision on public-link exposure. Separately approve any repository creation, commit, publication, DNS change, real administrator grant, migration or public promotion. Follow [GitHub preparation](GITHUB_READY.md) and the [prioritized roadmap](ROADMAP.md).

Keep free subscriptions independent of paid access. Evaluate Razorpay recurring methods in India against the preserved Stripe test adapter. Require signed webhook verification, idempotent event storage, payment reconciliation, refunds, revocable entitlements and creator settlement records before grants. AI summaries, questions, automatic notes, quizzes, caption assistance and recommendation experiments stay disabled until consent, deletion, quality and cost controls are approved.

## Environment names only

- Backend required in development — MONGODB_URI, CORS_ORIGIN, ACCESS_TOKEN_SECRET, ACCESS_TOKEN_EXPIRES_IN, REFRESH_TOKEN_SECRET, REFRESH_TOKEN_EXPIRES_IN, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
- Runtime and operations — NODE_ENV, PORT, DB_NAME, TRUST_PROXY_HOPS, LOG_REQUESTS
- Public frontend — VITE_API_URL
- Optional standalone payment sandbox — STRIPE_SANDBOX_KEY, STRIPE_SANDBOX_PRICE
- Test-only switches — BROWSER_CHANNEL, RC_DIST, RC_SCREENSHOTS

The key-only comparison found DB_NAME, LOG_REQUESTS, TRUST_PROXY_HOPS, STRIPE_SANDBOX_KEY and STRIPE_SANDBOX_PRICE absent or blank in the backend environment. DB_NAME is required for production. PORT appeared twice. No missing frontend template name was detected. No values were printed, edited or verified with a provider. Treat all real settings as unverified.

## Exact local startup

Start two PowerShell terminals at BeginProject after supplying a dedicated development database and development media configuration. See [fresh installs](README.md). Do not point these commands at production.

```powershell
Set-Location -LiteralPath 'Backend'
npm.cmd run dev
```

```powershell
Set-Location -LiteralPath 'Frontend/Video Watching Platform'
npm.cmd run dev
```

The release command is `npm.cmd run build` in the frontend and `npm.cmd start` in Backend. Test commands and their independent fixtures are listed in [TESTING.md](TESTING.md). No ordinary development server using existing credentials was started.

## Workspace inventory

The proposed repository root is BeginProject. B/ means Backend/ and F/ means Frontend/Video Watching Platform/. The comparison uses local file fingerprints and the separately read status document. There was no Git metadata for attribution. It excludes package installations, private configuration, ignored caches, Postman state and generated build outputs.

### Created · 25 files

**Root**

`.github/workflows/ci.yml`, `.gitignore`, `ARCHITECTURE.md`, `FINAL_RELEASE_REPORT.md`, `GITHUB_READY.md`, `README.md`

**Backend**

`B/src/controllers/moderation.controller.js`, `B/src/middlewares/security.middleware.js`, `B/src/models/cleanup.model.js`, `B/src/models/library.model.js`, `B/src/models/report.model.js`, `B/src/routes/moderation.routes.js`, `B/src/utils/cleanupQueue.js`, `B/src/utils/config.js`, `B/test/release.test.js`

**Frontend**

`F/public/mark.svg`, `F/public/theme.js`, `F/src/components/common/Recovery.jsx`, `F/src/hooks/usePlayback.js`, `F/src/pages/Moderation.jsx`, `F/src/pages/Settings.jsx`, `F/src/pages/Studio.jsx`, `F/src/services/session.js`, `F/src/services/toast.js`, `F/test/check-dist.js`

### Modified · 50 files

**Root**

`API.md`, `DEPLOYMENT.md`, `PRODUCT.md`, `PRODUCTION_CHECKLIST.md`, `PROGRESS.md`, `PROJECT_AUDIT.md`, `PROJECT_STATUS.md`, `ROADMAP.md`, `TESTING.md`

**Backend**

`B/.env.example`, `B/package.json`, `B/src/app.js`, `B/src/controllers/community.controller.js`, `B/src/controllers/user.controller.js`, `B/src/controllers/video.controller.js`, `B/src/index.js`, `B/src/middlewares/auth.middleware.js`, `B/src/middlewares/error.middleware.js`, `B/src/models/comment.model.js`, `B/src/models/like.model.js`, `B/src/models/playlist.model.js`, `B/src/models/user.model.js`, `B/src/models/video.model.js`, `B/src/routes/community.routes.js`, `B/src/routes/user.routes.js`, `B/src/routes/video.routes.js`, `B/src/utils/cloudinary.js`, `B/test/api.test.js`, `B/test/browser.test.js`, `B/test/fixture.js`

**Frontend**

`F/index.html`, `F/src/App.jsx`, `F/src/components/VideoGrid.jsx`, `F/src/components/auth/ProtectedRoute.jsx`, `F/src/components/common/Feedback.jsx`, `F/src/components/common/Navbar.jsx`, `F/src/components/common/Sidebar.jsx`, `F/src/context/AuthProvider.jsx`, `F/src/index.css`, `F/src/layouts/MainLayout.jsx`, `F/src/main.jsx`, `F/src/pages/Library.jsx`, `F/src/pages/Messages.jsx`, `F/src/pages/VideoEditor.jsx`, `F/src/pages/Watch.jsx`, `F/src/pages/auth/Login.jsx`, `F/src/pages/auth/Register.jsx`, `F/src/pages/home/Home.jsx`, `F/src/services/api.js`, `F/test/api.test.js`

### Deleted

No application source, documentation or user data was deleted. A backed-up generated dist was refreshed. Lockfiles, existing environment files, maintenance scripts and the isolated checkout adapter were preserved. Temporary installs, fixture screenshots and prior build copies remain outside the proposed publication set.
