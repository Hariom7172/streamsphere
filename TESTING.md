# StreamSphere · 30 December 2026

## Viewer accounts

In Backend run `node --test test/viewer-account.test.js` and, after building the viewer, `node test/viewing-smoke.js`. The local browser test uses in-memory records and simulated player messages. Three account tests and the local mobile and desktop journey passed. Checks include invalid origin, concurrent registration, sessions on two devices, separation between users, expiry, recording only on playback, removing videos, logout and guest redirects. Selected accessibility checks passed after underlining the footer login link. The mobile run emulates a Pixel 7 in Chrome.

The hosted smoke test is read-only by default. The optional `VIEWER_NEW_TEST_ACCOUNT=1` flag registers a new synthetic viewer. Use it only on the intended deployment with authorization. The browser test does not remove account records.

## Guest YouTube update

The two targeted backend suites passed 24 Node entries including parent tests, using isolated MongoDB and simulated payment services. Eight frontend tests, lint, both builds and bundle checks passed. Local and hosted Chrome viewer runs passed with a stubbed player frame. Checks include five YouTube categories, more results, direct watch reload, no guest history in browser storage, all twelve originals and ten excluded paths. Local axe checks passed at 360, 768 and 1440 pixels.

A separate signed-out Chrome run used a real YouTube player on the public URL. The playhead advanced through 0.19, 2.22, 4.28 and 6.31 seconds with no private API requests. This sample covers one spoken video. Provider availability, physical devices and sustained load remain unverified.

## Earlier static release

The public viewing test runs from Backend using `node test/viewing-smoke.js` locally or `node test/viewing-smoke.js https://streamsphere-watch.vercel.app` against the public deployment. Both passed. All 12 posters decoded, playback advanced and every video sought to four seconds. One byte-range request returned 206 and 100 bytes. Search, no-results recovery, categories, themes, direct watch reload, 360/768/1440 px layout, five information routes and eight excluded routes passed. This is desktop Chrome emulation. Local axe checks used selected WCAG 2.0 and 2.1 A/AA tags. No physical-device or sustained-load claim.

The first local run exposed the host configuration file through Express static serving. Moving it outside the web root corrected the response. The initial lint run included generated assets and a mixed React entry. The output directory is now ignored and the viewer component and root mount are split. The corrected lint run, eight client tests, static build checks, 22 model assertions and 41 backend runner entries passed. The backend counts include enclosing tests.

## Earlier regression baseline · 29 December 2026

| Repeatable automated suite | Passed | Failed | Skipped |
|---|---:|---:|---:|
| Model assertions | 22 | 0 | 0 |
| Backend Node leaf checks | 38 | 0 | 0 |
| Frontend | 8 | 0 | 0 |
| Chrome production bundle | 1 | 0 | 0 |
| **Total** | **69** | **0** | **0** |

The backend Node runner counted 41 entries including three enclosing tests. Tests include the discovery host restriction, eligibility, cache, fallback, mixed results, active streams, five Razorpay simulator scenarios and the staging proxy guard. The browser journey counts once. Hosted staging and physical device checks are outside this total.

- Windows Chrome initially timed out starting disposable MongoDB. The independent model runner hit the same 10-second startup threshold. Both now allow 60 seconds for startup. Repeated final runs passed. No assertions removed.
- Studio tested the empty dashboard, JPEG/PNG preview workflow, discard, save, Settings synchronization, replacement at 360 pixels, reload and owner channel. The HTTP suite removed the cover ID from a synthetic legacy account before uploading. File provider calls in the repeatable suite are mocks.
- RC_DIST=1 verified the refreshed bundle. All 12 original posters decoded and every player advanced while signed out. Tested keyword search and contact, protected routes, session expiry, peer logout, playback resume, report handling and keyboard navigation at 360, 390, 768, 1024 and 1440 px. RC_AXE=1 used a separate local axe-core install in Backend/node_modules/.cache/qa-tools. No homepage violations in wcag2a, wcag2aa, wcag21a or wcag21aa rules at 360 and 1440. No claim of complete accessibility or all-device coverage.
- The first unconfigured build included a loopback API address and failed the artifact and login redirect checks. After correcting the build configuration, all four page references and 18 script chunks passed. The complete browser run passed in 88 seconds. The current check also verifies the built social image and 12 clips. Vite warns about ignored client directives in lucide-react. Lint passed. npm audit after dependency updates reported zero findings in each package at scan time.
- On Linux x64, scripts/linux-check.sh checked the Node 26.5.0 download, clean installs from both locks, a native bcrypt round trip, Express import, frontend tests, lint, build and asset verification. It does not run a Linux browser or hosted deployment.
- Separate 28 December real Cloudinary run passed for small disposable assets. Playback advanced beyond 3.2 seconds. Range bytes 10–109 returned 100 bytes and 206. Direct unsigned reads returned 401. Hidden guest reads returned 404. Owner range remained 206. Replacement and cleanup completed with zero created assets outstanding. Repeat only after confirming isolation and free quota. Backend/test/cloud-staging.js is opt-in and reads the Cloudinary settings from the local server environment file.
- Local live checks with separate provider credentials returned 18 distinct videos and 18 decoded thumbnails, three eligible live streams and 18 Travel results. The first short playback check sampled startup. A longer Chrome sample reached 11.57 seconds with 19 dropped frames of 698. Automated totals exclude external probes. See [measurements](LAUNCH_PROGRESS.md).
- Hosted verification after rotation passed the protected mixed feed and direct denial checks. Current user and payment status both rejected guest requests. Edge in the protected preview showed both shelves while signed out. Opening The shape of sound exposed the native player. A separate seek moved from 0 to 4 seconds. The no-seek sample reported the ten-second endpoint, but intermediate slider values remained at zero. This cannot establish smooth playback. The live YouTube player advanced only in the separate local Chrome trial. No hosted YouTube playback guarantee.
- Hosted YouTube playback, Razorpay checkout and signed hosted webhook delivery, physical devices, high-volume upload and hosted acceptance remain unverified. See [the 30 checks](LIVE_DEPLOYMENT_REPORT.md).

## Resilience and remote checks

Application [6e658f4](https://github.com/Hariom7172/streamsphere/commit/6e658f41d45a7bde95bb19cb948ff46a4c894e34) on private main passed [GitHub Actions](https://github.com/Hariom7172/streamsphere/actions/runs/52455474204). Render deployed this SHA from the authorized private repository. [Staging readiness](https://streamsphere-staging.onrender.com/healthz) returned HTTP 200, ready true and HSTS. The unauthenticated direct API returned 403 as required. Render confirmed free plan, Singapore region, Backend root and automatic deployment off.

Local recovery used MongoDB database tools 100.20.1, two disposable servers and synthetic content. An in-memory compressed mongodump was encrypted with an ephemeral AES-GCM key, authenticated, decrypted and streamed into a separate database namespace. A synchronous 60-second restore timed out. The streaming retry completed in approximately 11.5 seconds including dump and comparisons. Compared all 13 collections, 53 index definitions and three synthetic records and confirmed hidden media and playlist references. This does not test provider snapshots, real scale, durable key custody or Cloudinary recovery.

## Read-only guest smoke

From Backend set STREAMSPHERE_PREVIEW_ORIGIN to the exact operator-approved staging HTTPS origin or the printed local demo origin without a trailing slash. Run `node test/guest-smoke.js` in a shell with Chrome. The script uses an anonymous browser and accepts no passwords or session credentials. If the deployment requires provider sign-in, perform provider-authorized preview QA. Do not lift access protection for the test.

A separate loopback run passed health, anonymous access denial, 12 original links, all 12 playback and seek checks, mobile navigation, category, keyword and seven policy routes. This supplements the 65 routine checks.

## Reproduction and historical evidence

## StreamSphere 1.0 verification · 28 December 2026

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

## Reproduction

Windows with Node 26.5.0, npm 11.17.0, installed Chrome, both lockfiles installed including dev dependencies, loopback network access, writable OS temp and a disposable MongoDB binary are needed. Use the actual BeginProject directory. Run each check separately. Use only an isolated development working copy for builds that refresh dist.

```powershell
Set-Location -LiteralPath 'Backend'
npm.cmd test
Set-Location -LiteralPath '../Frontend/Video Watching Platform'
npm.cmd test
npm.cmd run lint
$env:VITE_API_URL = '/api/v1'
npm.cmd run build
node test/check-dist.js
Set-Location -LiteralPath '../../Backend'
$env:RC_DIST = '1'
npm.cmd run test:browser
```

Without RC_DIST the browser suite builds in memory using Vite with envDir disabled. RC_SCREENSHOTS can optionally save synthetic screenshots in the ignored backend dependency cache. MongoMemoryServer can require a binary download on first run. Tests set synthetic credentials and connect explicitly to loopback databases. They never call the normal database startup scripts. Browser media uses a generated WebM and byte-range responses. Provider uploads, deletion and payment transport are mocked.

## Scenario mapping

| Prompt items | Executed evidence |
|---|---|
| 1–4 · registration, login, logout and expiry | Original API tests cover duplicates, invalid login, expired tokens, replay and revocation. Chrome follows a real signup and login. |
| 5–8 · concurrency, protected pages and return route | API rotation race, delayed Axios responses and Chrome with two tabs, one successful rotation, account switch, logout, registration and preserved destination. |
| 9–10 · settings and images | HTTP and browser profile updates, marked image previews, avatar and cover replacement, mocked provider failure and password revocation. |
| 11–15 · uploads, edit, deletion, tags and cleanup | Invalid MIME, bad signature, zero or oversized images, image at limit, owner-only mutations, ten-tag round trip, eleventh-tag rejection, provider outage, DB write failure, interrupted playlist cleanup and retry. |
| 16–17 · playback and progress | Simulated view request loss, duplicate event ID replay, owner exclusion, distinct history, watch later, resume and zero reset. Browser decoded one WebVTT cue. Paused playback and reopened at one second with seek completion. |
| 18–21 · subscriptions and likes | Self-follow refusal, parallel follows, repeated unfollow, feed filtering, duplicate likes, unlike and per-viewer flags on messages and videos. |
| 22–25 · CRUD, privacy and pages | API author checks on tweets and comments, private playlist ownership and membership, visible rows across multiple pages. Browser removed the only item on page two. |
| 26–27 · discovery and Studio | Escaped query matching, categories, all three UI sorts and numeric page order. Studio totals verified and userId override ignored. |
| 28–30 · moderation | Member access refused, synthetic role, user, comment and video reports, dismissal, pending actions, takedown, suspension, appeals and restoration. Chrome submitted and dismissed a video report using different identities. |
| 31–34 · errors, connectivity and accessibility | CSRF, invalid configuration, IP limits, request ID, safe errors, aborted requests, delayed response skeleton and retry. Keyboard navigation, Escape, focus return and no horizontal document overflow on home at 360, 390, 768, 1024 and 1440 px. Mobile tweet and desktop subscription tested. |
| 35 · production smoke | Static assets and disk-based browser behavior below. |

## Build and installation evidence

Vite 8.4.0 built 2,291 modules on the first isolated run. After the final UI change a second isolated output passed asset verification. The old dist contained five generated files. A hash-verified copy is under the frontend node_modules/.cache directory. It is disposable and will not survive a clean install. The refreshed dist matches all 20 files from the final isolated build by SHA-256. The prior hashed JS and CSS were replaced. No application file was deleted.

The final bundle has 14 JavaScript chunks and one stylesheet. Entry JS is 344.42 kB, 112.98 kB gzip. CSS is 22.12 kB, 6.11 kB gzip. Router and Lucide produced four module-level use-client warnings. This client-only build passed. Splitting defers page code. The entry bundle still warrants profiling.

The static check verified four HTML asset references, a relative API prefix and absence of selected server secret markers and loopback API overrides. Those checks do not prove absence of every secret. No backend environment was supplied to the browser fixture. Chrome exercised real React and Express, login and deep links on loopback, route chunks, a missing asset 404, a custom not-found screen and the expected auth redirects. The test failed on uncaught page exceptions or application console errors. Browser resource messages for HTTP and network failures were filtered, including intentional guest 401s and simulated outages. This does not certify a deployed server or HTTPS cookie policy.

Isolated manifest-only npm ci runs used the local cache with offline, no-audit and no-fund options. They installed 180 backend and 235 frontend packages. A separate backend production-only install added 119 packages. All ten direct runtime imports loaded and the native bcrypt hash comparison passed. npm warned that bcrypt's installation script needs allow-list review. No global policy change was made. No current registry advisory scan was run. The model and API tests used the workspace dependencies.

## Investigation history

- The Windows sandbox limited local socket tests. They ran with loopback access for isolated fixtures. A rate limiter test initially inspected the return value of middleware instead of its callback. Observing the callback confirmed success, 429 and independent client success.
- Two redirect validator lint findings were resolved while preserving the control-character and backslash checks. The frontend suite verifies unsafe path rejection.
- The first second-tab attempt used a single-page Playwright context. Using an explicit shared context enabled two pages. The report form needed a dialog-specific locator, the decision select needed an accessible-role locator and the signed-out navbar check needed a public observing page. Protected pages redirect to the login form.
- A full-body-only mock saved progress but timed out on seek. Supplying byte ranges exposed a seekable clip and Chrome completed the resume assertion. Real delivery remains an external gate.
- Readiness returned 200 while connected. A separate disconnected handler check returned 503. In the synthetic sort probe the popular query examined 400 documents before the new index and 12 afterward. [Query scope and limitations](ARCHITECTURE.md)

## Outside the pass count

No live providers, production data, hosted CI, deployed proxy, real YouTube stream, external billing, near-100-MiB video transfer, sustained load, actual worker process termination, physical devices, other engines, screen readers, security certification, restore rehearsal or rollback exercise. Failures above were corrected and rerun. The tests do not establish that every route works at every viewport.

---

<details><summary>Historical pre-candidate QA results and limitations</summary>

# StreamSphere QA report | 28 Dec 2026

## How to repeat

Use both packages with dev dependencies installed. QA used Windows, Node 26.5.0, npm 11.17.0, isolated MongoDB 8.3.16 and installed Chrome. Run from BeginProject. Run each check separately and inspect any error before retrying. The unique cache output preserves the existing dist.

```powershell
Set-Location -LiteralPath Backend
node test-models.js
node --test test/api.test.js
npm.cmd run test:uploads
node --test test/sandbox.test.js
npm.cmd run test:browser
Set-Location -LiteralPath '../Frontend/Video Watching Platform'
npm.cmd test
npm.cmd run lint
$env:VITE_API_URL = '/api/v1'
npm.cmd run build -- --outDir (Join-Path 'node_modules/.cache' ("ss-audit-" + [guid]::NewGuid()))
```

The model, HTTP and browser suites each start a separate temporary mongod. First run of mongodb-memory-server-core can require a large binary download (about 882 MB here), free temp disk and loopback access. The Chrome test uses playwright-core and the frontend Vite installation. It builds in memory and serves the browser and actual Express router on a loopback port. The fixture does not load Backend/.env or use the configured application DB. Cloudinary uploads and destroys use a mock, and browser playback uses a short synthetic WebM. The payment test injects a fake HTTP transport. No purchases or vendor account calls are needed.

## Follow-up results from separate checks

| Command | Result | Evidence |
|---|---|---|
| Backend node test-models.js | 22 passed | Includes unique indexes. Temporary MongoDB also listed the new partial like index. |
| Backend node --test test/api.test.js | 10 scenarios passed | Node reported 11 entries including the parent. The 502 and 500 log entries came from deliberate media and persistence failures. |
| Backend npm.cmd run test:uploads | 3 passed | Real multipart parsing of 5 MiB and 5 MiB + 1 byte. Zero-byte and oversized thumbnails rejected before provider or database calls. Both temporary files removed. |
| Backend node --test test/sandbox.test.js | 1 passed | Fake payment transport only. |
| Backend npm.cmd run test:browser | 1 passed | Latest run about 23 seconds. Full Chrome flow with a failed session request and Retry, empty playlist, liked videos, second page and last removal. |
| Frontend npm.cmd test | 6 passed | Mock Axios adapter tested account changes, interrupted refresh, late and simultaneous authorization errors, rejected refresh, offline refresh and invalid login. |
| Frontend npm.cmd run lint | Exit 0 | No warnings. |
| Frontend npm.cmd run build | Exit 0 | 2,284 modules. 356.22 kB JS (115.09 kB gzip), 24.18 kB CSS (5.51 kB gzip). React Router and Lucide module directive warnings remain. |

The HTTP pagination fixture checks 53 visible clips across three pages, the page-size cap, inaccessible and out-of-range pages, and missing references in likes and subscriptions. This is functional coverage. No load measurements were taken.

## Initial executed results

| Command | Result | Evidence |
|---|---|---|
| Backend npm.cmd test | Exit 0 | 22 model checks passed. Node test runner reported 11 pass, 0 fail, 0 skipped. That includes one HTTP parent, nine nested scenarios and one sandbox adapter test. |
| Backend npm.cmd run test:browser | Exit 0 | 1 end-to-end Chrome test passed, 0 failed, 0 skipped. Final runner duration about 73 seconds. |
| Backend node --check on src, test and sandbox JavaScript | Exit 0 | All files parsed. No backend lint or build script exists. |
| Frontend npm.cmd run lint | Exit 0 | No outstanding lint errors or warnings. |
| Frontend npm.cmd run build with temporary output and /api/v1 | Exit 0 | 2,284 modules. 355.61 kB JS (114.91 kB gzip), 24.18 kB CSS (5.51 kB gzip). Existing React Router and Lucide module directive warnings remain. The external temp output warning is expected. |
| Both environment templates | Passed local check | Secret, DB URI and sandbox price fields blank. |

These suites have different counting conventions. The HTTP parent is included in the runner count. The frontend test script was added during the follow-up.

## Coverage

- Backend/test-models.js exercises validation, conditional upload versus cached YouTube metadata, self-subscription, unique likes, duplicate follows, user token payload and partial indexes.
- Backend/test/api.test.js uses real HTTP, cookies, bcrypt, multipart parsing and MongoDB. Covers readiness, registration, bad types, duplicate accounts, wrong credentials, protected paths, origin mismatch, expiry of each token, simultaneous refresh, replay, logout without access, profile edits, password change invalidation and login with the new password.
- Tests use two users for simultaneous subscribe requests, self-subscription, repeated removal, channel counts, filtered search, owner edit/delete, views, likes, history, per-author comments and tweets, private playlists, idempotent membership, hidden media filtering, publish and deletion. Wrong types are rejected. Forced provider failure and simulated video insert failure return 502 and 500 respectively. Those two log entries are intentional. Checks confirm temporary files and successful prior uploads are cleaned up.
- Backend/test/browser.test.js exercises the production React build. Guest redirect, registration, deep-link login return, navbar state, reload, automatic cookie refresh, playlist creation, second-creator subscription and mouse unsubscribe all passed. Upload, actual WebM playback with advancing time, Like, Save, comment, history, search, mobile sidebar and tweet at 375 px, logout, re-login and loss of both cookies passed. Keyboard activation and horizontal overflow on the tested mobile tweet page are covered. No uncaught page error was observed.
- Backend/test/sandbox.test.js checks the test-key gate, subscription request, one recurring price, idempotency header and rejection of unexpected or failed provider responses. No Stripe traffic.

## Earlier failures and limitations

The first DB run was denied local socket access. The same isolated suite ran successfully with local loopback access. Initial Chrome runs timed out waiting for the Register link to stabilize for an automated pointer click. The final flow uses keyboard activation there, adjusted browser flags and a mouse action for unsubscribe. A single-frame test clip ended before play resolved. A longer synthetic multi-frame clip now passes a playback-time assertion. Earlier hooks and Mongoose warnings were corrected and rerun. See PROJECT_AUDIT.md for the untouched baseline.

Not verified against real Cloudinary, a deployed origin, a production database, an actual payment sandbox, live payments or external YouTube playback. No full CRUD browser matrix, multi-tab contention, near-limit 100 MiB videos, mid-upload network interruption, load/soak tests, other browser engines, physical device tests, full accessibility audit, backups, rollback drill or production cost measurements. No deployment. Public media URLs can outlive a visibility change. Cross-collection deletion and remote cleanup are best effort. See PRODUCTION_CHECKLIST.md.

</details>
