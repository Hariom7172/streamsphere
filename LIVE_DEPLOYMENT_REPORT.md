# StreamSphere 1.0 · Release environments

30 December 2026 · [Public viewing edition](https://streamsphere-watch.vercel.app/) **VERIFIED LIVE**. Anonymous Chrome played and sought 12 of 12 originals. [Current evidence](DEPLOYMENT_STATUS.md). The acceptance matrix below applies to the separate full platform.

29 December 2026 · Hosted staging **READY WITH CONDITIONS** · Public promotion **BLOCKED**

- Private repository [Hariom7172/streamsphere](https://github.com/Hariom7172/streamsphere), branch main. Initial application commit [a790f42d305a8cd7a8d8814e9482bb5b2cbd7309](https://github.com/Hariom7172/streamsphere/commit/a790f42d305a8cd7a8d8814e9482bb5b2cbd7309). [Actions run 52454297110](https://github.com/Hariom7172/streamsphere/actions/runs/52454297110) passed all steps. [Release log](LAUNCH_PROGRESS.md).
- Render and Vercel account sign-ins verified. Vercel project streamsphere created in the operator's Hobby workspace and connected to the private GitHub repository. Deployment protection is configured. Render workspace selected. Render URL [streamsphere-staging.onrender.com](https://streamsphere-staging.onrender.com).
- Approved non-production Atlas cluster, new database streamsphere_staging. A scoped ping returned success and the target contained zero collections at preflight. The 13 application models then initialized successfully. Express on loopback returned health and public feed 200, four protected routes 401 and foreign-origin mutation 403. The staging service subsequently passed its provider readiness check.
- Local preview uses a disposable database and local media. Run npm run preview:local from Backend after a verified frontend build. The loopback address changes on restart. GET /healthz returned HTTP 200 with ready true. Synthetic dashboard upload and real JPEG decoding passed locally.
- Staging Cloudinary evidence came from the local API with a disposable DB and an isolated free provider folder. No paid resources or live payments activated. No hosting subscription purchased. Provider charges and bandwidth at scale are unverified.

## Verified deployment · 29 December 2026

Both providers report [dce2b46](https://github.com/Hariom7172/streamsphere/commit/dce2b4620562a7b568b9c50e6959034f17cef8ed). [Actions passed](https://github.com/Hariom7172/streamsphere/actions/runs/52555669652). The active Vercel preview uses a protected same-origin rewrite. The production alias remains denied. See [the checkpoint](DEPLOYMENT_STATUS.md).

The new free Render deployment is live on the reviewed SHA. After Google revoked the exposed staging key, the replacement was saved in the service dashboard, then the same SHA was redeployed. The local development key remains separate. No live payments, paid plan or production database were used.

On the production-mode staging backend, [health](https://streamsphere-staging.onrender.com/healthz) returned 200 ready. A direct discovery request without a credential returned 403. The [protected preview](https://streamsphere-4116r96i4-hariom-0a53.vercel.app) returned 302 to Vercel login for an anonymous visitor. In the owner's Vercel session, with no application login, GET /api/v1/discovery/youtube?mix=1 returned 200 with 18 items including Music, Action, Entertainment, Sports and Gaming. The profile and payment status endpoints returned 401 to the same guest. No known secret markers were detected in those three responses.

The deployed proxy is authenticated. The earlier manual 403 could not be reproduced with the owner's original request. Length alone cannot establish which header value arrived. The guard still checks exact bytes. Never pass a staging credential from the browser. Test through the protected preview. Direct calls require the active server credential and writes have additional origin and request-header checks.

Remaining gates include the full signed-in hosted session lifecycle, staging upload and removal, cross-device checks, production data and media isolation, operations and policy review. Live checkout remains disabled. The real payment sandbox is unverified. No public release approved by this checkpoint.

Edge in the protected preview showed both shelves while signed out. Opening The shape of sound exposed the native player. A separate seek moved from 0 to 4 seconds. The no-seek sample reported the ten-second endpoint, but intermediate slider values remained at zero. This cannot establish smooth playback. The live YouTube player advanced only in the separate local Chrome trial. No hosted YouTube playback guarantee.

## Earlier hosted results

Application [6e658f4](https://github.com/Hariom7172/streamsphere/commit/6e658f41d45a7bde95bb19cb948ff46a4c894e34) on private main passed [GitHub Actions](https://github.com/Hariom7172/streamsphere/actions/runs/52455474204). Render deployed this SHA from the authorized private repository. [Staging readiness](https://streamsphere-staging.onrender.com/healthz) returned HTTP 200, ready true and HSTS. The unauthenticated direct API returned 403 as required. Render confirmed free plan, Singapore region, Backend root and automatic deployment off.

The initial Vercel API request specified preview. Vercel classified the first deployment as production and assigned three aliases. This was an unintended production deployment. The project was paused as soon as the classification was identified. All four URLs returned HTTP 503 after the pause. Traffic before the pause is unknown. No production database or payment gateway was configured. Do not treat a build marked READY as release approval.

The owner approved the production deny rule. After publishing and confirming the active rule the project was unpaused. A subsequent check of the same four URLs returned HTTP 403 on one and login redirects on three. Never disable the rule to test a preview. The first explicit preview retry returned HTTP 400. No passing hosted acceptance is inferred from these protection checks.

## Staging acceptance

Each row requires a real hosted run. The final column gives narrower evidence and does not count as a staging pass.

| ID | Acceptance check | Hosted status | Local or provider evidence |
|---|---|---|---|
| 01 | Application opens successfully | PASS | Protected Edge session showed the app |
| 02 | Homepage shows playable videos without login | PARTIAL | Hosted Wave opened from the signed-out homepage. All 12 checked locally |
| 03 | Thumbnails load correctly | NOT TESTED | 12 decoded posters |
| 04 | Search returns relevant results | NOT TESTED | Pendulum keyword + MongoDB queries |
| 05 | Categories work | PARTIAL | Mixed hosted response contained all five categories. Individual clicks tested locally |
| 06 | Video playback starts | PASS | Hosted original reached its endpoint. External playback pending |
| 07 | Video seeking works | PASS | Hosted Wave sought to four seconds. 12 local seeks plus Cloudinary range |
| 08 | Registration works | NOT TESTED | Multipart registration |
| 09 | Login works | NOT TESTED | Cookie session |
| 10 | Refreshing a protected page maintains the session | NOT TESTED | Protected reload + two-tab refresh |
| 11 | Logout works | NOT TESTED | Session revoked |
| 12 | Cross-tab logout works | NOT TESTED | Peer redirected |
| 13 | Avatar upload works | NOT TESTED | Small real Cloudinary test |
| 14 | Video upload works | NOT TESTED | Small real upload + local boundaries |
| 15 | Thumbnail upload works | NOT TESTED | Real Cloudinary poster |
| 16 | Subscribe and unsubscribe work | NOT TESTED | Concurrent follow and repeat removal |
| 17 | Likes and comments work | NOT TESTED | Owner, like and comment APIs |
| 18 | Playlists work | NOT TESTED | Private playlist API, repeated additions |
| 19 | Watch history works | NOT TESTED | History API |
| 20 | Continue Watching works | NOT TESTED | Saved position replay |
| 21 | Creator Studio displays real metrics | NOT TESTED | Synthetic owner aggregates |
| 22 | Admin routes enforce authorization | NOT TESTED | API role checks and Chrome decision |
| 23 | Mobile navigation works | NOT TESTED | Responsive Chrome simulation |
| 24 | Direct route refresh works | NOT TESTED | Direct Studio and watch paths |
| 25 | API failures show recoverable messages | NOT TESTED | Offline retry |
| 26 | Browser console has no critical errors | NOT TESTED | Instrumented Chrome flow |
| 27 | Real Cloudinary delivery works | NOT TESTED | Isolated provider check |
| 28 | Approved media removal works | NOT TESTED | Temporary asset deletion confirmed |
| 29 | Payment test mode works where configured | PARTIAL | Hosted guest denied 401. Simulator only, real checkout disabled |
| 30 | No secrets appear in public files or responses | PARTIAL | Local scan clean. Three sampled hosted responses contained no tested markers |

At the first hosted run record candidate SHA, account, UTC window, real URLs, health response, browser versions, failed requests, response status codes, cleanup counts and a decision per row. Do not export cookies or raw HAR files. Stop promotion for any broken visitor media, auth, access control, public data exposure or critical console error. Rehearse recovery on separate data before approving a production target.
