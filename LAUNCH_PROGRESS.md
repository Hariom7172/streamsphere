# StreamSphere · 1.0 launch work

## 30 December · Public viewing release

The owner approved a separate public, free viewing release. [StreamSphere Motion Lab](https://streamsphere-watch.vercel.app/) is live with 12 playable originals. Public API, accounts, uploads and checkout remain excluded. The main platform retains its staging guard. See [verified results](DEPLOYMENT_STATUS.md). Earlier private repository and release status entries below are historical.

Owner Hariom Pandey. This record supersedes the earlier hold on private publication and conditional deployment. Public promotion still depends on the mandatory staging gates. No paid plan, live billing or production test data is authorized.

## Revalidated baseline

- [x] Re-read the release, status, audit, test, progress, product, roadmap, GitHub, deployment, production checklist and API records. All 111 source and report fingerprints matched the previous snapshot. No Git root or nested repository found. React routes, server mount points, session, playback, upload, payment and test paths inspected.
- [x] Repeated the 57 leaf checks, lint, artifact check and signed-in Chrome journey using the pre-change build. All passed. A production environment was never loaded by tests.
- [x] Traced guest discovery. Home calls GET /videos, the aggregate reads MongoDB and returns published items. Existing YouTube fields and click-to-embed do not fetch content. The existing Stripe experiment has no public gateway.
- [x] Windows Git Credential Manager and GitHub API verified Hariom7172. The requested repository lookup returned 404. No repository was overwritten. Owner confirmed. Created and verified private https://github.com/Hariom7172/streamsphere. Initialized local main in BeginProject and configured a GitHub noreply identity.
- [x] Parsed only configuration presence. Database URI, Cloudinary and JWT names exist. DB_NAME, YouTube and Razorpay keys were absent. Staging isolation is unconfirmed.
- [x] Baseline npm advisory results recorded. Seven backend package findings and one frontend finding require remediation.

## Execution

- [x] Both updated lockfiles returned zero npm advisories. Replaced nodemon with built-in Node watch mode. Verified Linux Node 26.5.0 archive checksum.
- [x] Windows 64 leaf checks passed. Linux clean lockfile installs, native bcrypt, Express import, client tests, lint, production build and static checks passed.
- [x] 12 of 12 original WebM clips and thumbnails decoded without login. Signed-out search and contact page checks passed. Chrome/axe reported no homepage violations at 360 and 1440 px in the selected rules. Optional YouTube discovery and quota failures verified using mocks.
- [x] Verified real Cloudinary authenticated video and poster, avatar, cover, rejection and recovery, 206 byte range, Chrome playback and seek, unsigned 401, guest denial after hiding, owner access, replacement and deletion. Disposable DB and unique provider path. Zero created assets outstanding. No large transfer.
- [x] Razorpay fixed-period pass implemented behind test-mode and tester gates. Signed simulator covered capture, invalid signature, duplicate and delayed events, cancellation, failure, mismatch, partial refund and expiry. Real test credentials pending.
- [x] Reviewed the seven draft pages, local accessibility checks, build and hosting configuration. Human policy acceptance remains open.
- [x] Reviewed the staged inventory, scanned the exported index and verified the private publication and CI.
- [ ] Authenticate free eligible hosts, confirm staging configuration and exercise the 30 staging checks.
- [ ] Promote only after verified requirements, then record actual URLs and evidence.

## Owner and provider gates

Use provider dashboards for credentials. Do not put secret values here. Owner approved 12 original silent explainers and a new isolated no-charge Cloudinary location. Public operator contact supplied. Generated 12 local recordings with posters. Cloudinary API confirmed free plan and available test headroom. Hosting authentication still needed. A signed-out page with empty or broken playback blocks launch.

## 29 December follow-up

- Verified that Creator Studio did not render the profile cover. Added a shared uploader with empty, preview, discard and change states on /studio and /dashboard. Owner channel management links back to the editor. Verified a missing legacy ID, empty state, discard, add, replace, reload, Settings synchronization, channel display and mobile fit. Increased isolated MongoDB startup allowance to 60 seconds after two 10-second startup timeouts. Chrome and backend tests passed on the repeat runs.
- Owner explicitly confirmed the existing Atlas cluster is non-production and approved streamsphere_staging. Dedicated target ping succeeded and collection count was zero. No production connection.
- The owner reported sign-in complete. The installed CLIs still reported logged out on the expected Windows account. Official interactive verification is pending. No plan purchased.

- GET /healthz returned 200 ready=true on the disposable loopback preview. A fresh synthetic account uploaded the original spiral JPEG through /dashboard. Chrome decoded the saved 960-pixel image after reload. Captured and reviewed 1280 and 360 pixel layouts. No real account details in the screenshots.
- Reviewed deployment configuration, draft policy pages and the 30 hosted tests. Actual hosted results are pending. [Deployment record](LIVE_DEPLOYMENT_REPORT.md).

## Publication and staging evidence

- Verified private main at [a790f42d305a8cd7a8d8814e9482bb5b2cbd7309](https://github.com/Hariom7172/streamsphere/commit/a790f42d305a8cd7a8d8814e9482bb5b2cbd7309). Initial release candidate contains 156 files. Gitleaks 8.30.1 initially skipped an ignored cache path. Running inside the exact staged export scanned approximately 8.26 MB and reported no leaks. Whitespace check clean. A command-scoped Git ownership setting was used for this repository because the sandbox and Windows account differ.
- [Actions run 52454297110](https://github.com/Hariom7172/streamsphere/actions/runs/52454297110) completed successfully on Ubuntu, including clean installs, server and client tests, lint, production build, verification of assets and Chrome. These results refer to the application commit above. Consult the latest run for subsequent QA or documentation commits.
- Connected the real Express app on loopback to the approved Atlas staging database with isolated signing keys. The 13 models initialized. Health and public video feed returned 200, as did disabled discovery. Anonymous current-user, Studio, moderation queue and payment status returned 401. An untrusted origin write returned 403. No real user records were needed.
- The second interactive check verified both CLI accounts. Their authenticated email matched. Selected the only associated Render workspace. It contained zero services. Created the Vercel streamsphere project in the sole Hobby workspace with OWNER role, root Frontend/Video Watching Platform, Vite and the verified private GitHub repository. Confirmed deployment protection and zero initial deployments.
- Repeated the guest journey on the running restricted preview. 12 original links played and sought past 1.9 seconds. All seven information pages, mobile navigation, search, categories and protected endpoints passed.
- Added a staging-only proxy credential and matched origin checks. Backend now reports 22 model checks plus 37 Node entries including three parent groups. Staging proxy checks and the client bundle check passed. The next steps require explicit free service eligibility, the Render GitHub integration, preview-specific settings, and deployment verification.

## Hosted verification · 29 December

- Application [6e658f4](https://github.com/Hariom7172/streamsphere/commit/6e658f41d45a7bde95bb19cb948ff46a4c894e34) on private main passed [GitHub Actions](https://github.com/Hariom7172/streamsphere/actions/runs/52455474204). Render deployed this SHA from the authorized private repository. [Staging readiness](https://streamsphere-staging.onrender.com/healthz) returned HTTP 200, ready true and HSTS. The unauthenticated direct API returned 403 as required. Render confirmed free plan, Singapore region, Backend root and automatic deployment off.
- The first Render request returned 400 for the repository. The owner confirmed GitHub access from Render. The canonical clone URL then worked. Vercel is on Hobby with protected preview settings. Staging credentials are held by providers. No real payment enabled.
- Vercel received an explicit preview request, but the [first deployment rule](https://vercel.com/docs/deployments/environments) assigned production. The project was paused immediately after detection. Confirmed paused state and HTTP 503 on all three aliases and the build URL. No hosted acceptance claimed. Unverified public reachability was possible before the pause. Production environment had no staging API configuration. No production DB was connected.
- Local encrypted recovery drill passed. Verified MongoDB tools 100.20.1 against vendor SHA-256. Synchronous restore timed out after 60 seconds. Streaming the archive to mongorestore on a second isolated local server restored all 13 collections, 53 indexes and three synthetic documents, including a hidden upload and private playlist relationship. No Atlas backup operation was attempted.


## Discovery and playback verification · 29 December

- The owner authorized one network identity lookup. Created a dedicated Google project, enabled YouTube Data API v3 and the API Keys service, and confirmed service and IPv4 restrictions on the local backend credential. The local environment file is ignored. No key belongs in Vite, an API response or version control.
- The initial six Google requests returned HTTP 403. A controlled IPv4 request succeeded while default routing still failed. The backend now selects IPv4 only for the YouTube API. The production transport returned seven HTTP 200 responses for the mixed feed and verified the Action detail lookup.
- Signed-out Chrome showed 18 external cards and 12 originals. It decoded all 18 remote thumbnails. Music, Action and Entertainment returned 18 cards each. Sports and Gaming returned 17 each. There was no horizontal overflow at 360 px. Counts change with the provider.
- The first playback sample ended during startup. A longer trial of [silent NASA footage](https://www.youtube.com/watch?v=PLc3_vxTNmM) in the official embedded player advanced to 11.57 seconds, 1280 px video width, 19 dropped frames out of 698, no waiting events after playback began and no page errors. This is one desktop trial. No assertion about every embed, region, network or device.
- Fixed a 3.986 second frame gap in the first original. New recording uses frame timestamps and an indexed VP8 WebM. Added a build check on every clip. All twelve started and sought locally. The first post-repair trial still recorded one wait and 12 dropped frames out of 851 across the set.
- Owner approved a production-only deny rule. It was published and verified before unpausing the Vercel project. Four unauthenticated checks then returned one HTTP 403 and three redirects to Vercel authentication. Production remains closed. No live checkout or paid hosting enabled.

- Fixed the generic 404 returned by the Travel chart. The live API returned 18 eligible Travel videos on fallback. The Live chip now checks the actual broadcast flag and accepts the uploaded state only during an active stream. It returned three eligible streams. Hindi and English searches returned 18 results each and Hindi page two returned 18. A second restricted API credential was created for the two outbound ranges supplied by the staging owner. Render dashboard save and runtime verification are separate steps.
- A bare Vite build inherited a loopback API prefix. The artifact scan rejected it and the browser timed out on a protected route. Added build-only substitution for local API origins. A new bare build passed the timing and secret checks across four references and 18 chunks.


## Protected preview checkpoint

- dce2b4620562a7b568b9c50e6959034f17cef8ed passed Actions and is live on both staging providers. Direct discovery returned 403 and the protected preview returned 200 with 18 results. Guest profile and payment status returned 401. The exposed key was revoked and its replacement was confirmed in service. [Current evidence](DEPLOYMENT_STATUS.md).
