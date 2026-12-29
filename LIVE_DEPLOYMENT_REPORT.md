# StreamSphere 1.0 · Release environments

29 December 2026 · Hosted staging **BLOCKED** · Public promotion **BLOCKED**

- Private repository [Hariom7172/streamsphere](https://github.com/Hariom7172/streamsphere), branch main. Initial application commit [a790f42d305a8cd7a8d8814e9482bb5b2cbd7309](https://github.com/Hariom7172/streamsphere/commit/a790f42d305a8cd7a8d8814e9482bb5b2cbd7309). [Actions run 52454297110](https://github.com/Hariom7172/streamsphere/actions/runs/52454297110) passed all steps. [Release log](LAUNCH_PROGRESS.md).
- Render and Vercel account sign-ins verified. Vercel project streamsphere created in the operator's Hobby workspace and connected to the private GitHub repository. Deployment protection is configured. Render workspace selected. Render URL [streamsphere-staging.onrender.com](https://streamsphere-staging.onrender.com).
- Approved non-production Atlas cluster, new database streamsphere_staging. A scoped ping returned success and the target contained zero collections at preflight. The 13 application models then initialized successfully. Express on loopback returned health and public feed 200, four protected routes 401 and foreign-origin mutation 403. The staging service subsequently passed its provider readiness check.
- Local preview uses a disposable database and local media. Run npm run preview:local from Backend after a verified frontend build. The loopback address changes on restart. GET /healthz returned HTTP 200 with ready true. Synthetic dashboard upload and real JPEG decoding passed locally.
- Staging Cloudinary evidence came from the local API with a disposable DB and an isolated free provider folder. No paid resources or live payments activated. No hosting subscription purchased. Provider charges and bandwidth at scale are unverified.

## Hosted results

Application [6e658f4](https://github.com/Hariom7172/streamsphere/commit/6e658f41d45a7bde95bb19cb948ff46a4c894e34) on private main passed [GitHub Actions](https://github.com/Hariom7172/streamsphere/actions/runs/52455474204). Render deployed this SHA from the authorized private repository. [Staging readiness](https://streamsphere-staging.onrender.com/healthz) returned HTTP 200, ready true and HSTS. The unauthenticated direct API returned 403 as required. Render confirmed free plan, Singapore region, Backend root and automatic deployment off.

The initial Vercel API request specified preview. Vercel classified the first deployment as production and assigned three aliases. This was an unintended production deployment. The project was paused as soon as the classification was identified. All four URLs returned HTTP 503 after the pause. Traffic before the pause is unknown. No production database or payment gateway was configured. Do not treat a build marked READY as release approval.

The owner approved the production deny rule. After publishing and confirming the active rule the project was unpaused. A subsequent check of the same four URLs returned HTTP 403 on one and login redirects on three. Never disable the rule to test a preview. The first explicit preview retry returned HTTP 400. No passing hosted acceptance is inferred from these protection checks.

## Staging acceptance

Each row requires a real hosted run. The final column gives narrower evidence and does not count as a staging pass.

| ID | Acceptance check | Hosted status | Local or provider evidence |
|---|---|---|---|
| 01 | Application opens successfully | NOT TESTED | Chrome opened built SPA |
| 02 | Homepage shows playable videos without login | NOT TESTED | 12 original clips without session |
| 03 | Thumbnails load correctly | NOT TESTED | 12 decoded posters |
| 04 | Search returns relevant results | NOT TESTED | Pendulum keyword + MongoDB queries |
| 05 | Categories work | NOT TESTED | API category filter |
| 06 | Video playback starts | NOT TESTED | Chrome playback |
| 07 | Video seeking works | NOT TESTED | 12 local seeks plus Cloudinary range |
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
| 29 | Payment test mode works where configured | NOT TESTED | Simulator only, real checkout disabled |
| 30 | No secrets appear in public files or responses | NOT TESTED | Local artifact check, hosted responses pending |

At the first hosted run record candidate SHA, account, UTC window, real URLs, health response, browser versions, failed requests, response status codes, cleanup counts and a decision per row. Do not export cookies or raw HAR files. Stop promotion for any broken visitor media, auth, access control, public data exposure or critical console error. Rehearse recovery on separate data before approving a production target.
