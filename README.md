# StreamSphere

[Search videos and movie trailers](https://streamsphere-watch.vercel.app/explore) · Typing filters the current collection. Press Enter or use the search button to find public YouTube videos outside the feed. [Try a movie title](https://streamsphere-watch.vercel.app/explore?q=Interstellar+official+trailer). Results depend on availability in India and permission to embed.

[Compare membership plans](https://streamsphere-watch.vercel.app/plans). Public accounts start on Free without a card. Paid checkout stays closed. The protected creator app offers allowlisted Razorpay test passes for 30 days. Plus (₹39) exports up to 25 published videos by views and Pro (₹79) exports up to 100. Passes expire without recurring debit. A new term requires a new verified payment. Public viewer accounts and protected creator accounts are separate.

Add an optional channel name, avatar and cover during [registration](https://streamsphere-watch.vercel.app/register), or open [My Channel](https://streamsphere-watch.vercel.app/channel) after login. Preview the crop before saving. To share, choose **Edit channel → Make my channel public → Save channel → Copy link**. The top-right profile menu also opens Creator Studio. Your watch history, saved videos, subscriptions, likes and playlists stay private. Subscriptions follow channels within StreamSphere.

**[Watch StreamSphere](https://streamsphere-watch.vercel.app/)** · Browse YouTube videos by topic and watch twelve silent Motion Lab lessons without signing in. [Try the spiral lesson](https://streamsphere-watch.vercel.app/watch/original-spiral).

The public React viewer uses a read-only YouTube feed and an isolated viewer account service. [Register](https://streamsphere-watch.vercel.app/register) with a username and password, then [log in](https://streamsphere-watch.vercel.app/login) to use Watch Later and Watch History across devices. Guest viewing is still free. The full creator application stays in protected staging. Viewer accounts and creator staging accounts are independent. See [deployment status](DEPLOYMENT_STATUS.md) and [the viewing build runbook](DEPLOYMENT.md).

**1.0 release candidate** · [Verification](TESTING.md) · [Deployment status](LIVE_DEPLOYMENT_REPORT.md) · [API contract](API.md)

For local YouTube verification, set `YOUTUBE_API_KEY` only in the ignored Backend/.env and restrict it to YouTube Data API v3 and the server's outbound IPv4. Run `npm run test:youtube` from Backend. After building the frontend, run `npm run preview:youtube` for a disposable local app using real metadata. The first page mixes Music, Action, Entertainment, Sports, Gaming and other popular India results. Available definitions vary. A valid key alone cannot guarantee playback. Test the official player separately.

![StreamSphere discovery page in Chrome](docs/screenshots/guest-1440.png)

[Mobile discovery](docs/screenshots/guest-360.png) · [Studio on desktop](docs/screenshots/studio-1280.png) · [Studio on mobile](docs/screenshots/studio-360.png)

A JavaScript video community for discovering creators, uploading videos, building private playlists and following channels. The 1.0 candidate includes Creator Studio, an account library and a moderation queue. Free follows carry no paid benefits. See [release evidence](FINAL_RELEASE_REPORT.md) and [open release gates](PRODUCTION_CHECKLIST.md).

## What ships

- Watch 12 original, silent motion lessons as a guest. Explore native uploads or opt in to server-side YouTube discovery. Hosted content keeps its own player and metrics.
- Upload, replace or hide videos and posters, manage captions and change the channel cover in **Creator Studio** on /studio or /dashboard. Browse history, resume playback, save Watch Later and manage playlists.
- Follow channels, react, comment and post updates. Report and appeal decisions. Administrators review a separate queue.
- Read the seven information and draft policy pages from the footer. Paid checkout is off by default. The optional Razorpay integration is restricted to test accounts.

## Architecture

React, React Router, Tailwind and Axios run in a Vite SPA. AuthProvider loads the profile through HTTP-only cookies and coordinates refresh across tabs. Express authenticates and authorizes each request. Mongoose stores application data. Multer validates multipart limits. Cloudinary stores uploads. The API checks visibility before forwarding protected media ranges and processes cleanup retries. No database credentials belong in the web build.

## Run locally

Start in the **BeginProject** directory. Use Windows PowerShell with Node 26.5.0 and npm 11.17.0 to reproduce the local checks. Keep the two lockfiles. These setup commands are for a fresh checkout. Existing installations can go straight to startup.

```powershell
Set-Location -LiteralPath 'Backend'
npm.cmd ci
if (!(Test-Path -LiteralPath '.env')) { Copy-Item -LiteralPath '.env.example' -Destination '.env' }
Set-Location -LiteralPath '../Frontend/Video Watching Platform'
npm.cmd ci
if (!(Test-Path -LiteralPath '.env')) { Copy-Item -LiteralPath '.env.example' -Destination '.env' }
```

Supply an isolated development MongoDB URI, a distinct DB_NAME, separate generated signing secrets, token lifetimes, the exact web origin and dedicated development Cloudinary settings. Keep the frontend API prefix on the local proxy. See [configuration and operations](DEPLOYMENT.md). Never run the app against a production database for development or tests. The test suites create their own disposable servers and have no need for provider credentials.

For a **temporary local demo** without provider keys, run these from the frontend directory after installation. Use a build with the relative API prefix. Chrome can open the printed loopback address. The first run can download a MongoDB test binary. Use synthetic details and small test files only. The demo substitutes temporary public files on loopback for Cloudinary and discards its data on graceful shutdown with Ctrl+C.

```powershell
$env:VITE_API_URL = '/api/v1'
npm.cmd run build
node test/check-dist.js
Set-Location -LiteralPath '../../Backend'
npm.cmd run preview:local
```

For normal development, run each in a separate terminal from BeginProject.

```powershell
Set-Location -LiteralPath 'Backend'
npm.cmd run dev
```

```powershell
Set-Location -LiteralPath 'Frontend/Video Watching Platform'
npm.cmd run dev
```

Open the Vite localhost origin matching CORS_ORIGIN. For a production artifact use `npm.cmd run build` in the client package. Serve dist through an HTTPS reverse proxy, then use `npm.cmd start` in Backend. The API waits for MongoDB before listening. Check `GET /healthz`. See [verification commands](TESTING.md) for the Chrome and temporary MongoDB prerequisites.

## Configuration and checks

The [server template](Backend/.env.example) lists MONGODB_URI, DB_NAME, CORS_ORIGIN, ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET, ACCESS_TOKEN_EXPIRES_IN, REFRESH_TOKEN_EXPIRES_IN and the CLOUDINARY_* settings. VITE_API_URL is public. BACKEND_URL belongs in Vercel routing. Optional YOUTUBE_API_KEY and RAZORPAY_* settings are server side.

Run `npm test` in both packages. Run `npm run lint`, `npm run build` and `node test/check-dist.js` in the frontend. With Chrome installed, set RC_DIST to 1 and run `npm run test:browser` in Backend. See [testing](TESTING.md) for prerequisites.

Render and Vercel configurations target a manually gated staging rollout. Physical devices, hosted cookies, production-volume uploads, restore, policy review and commercial eligibility remain release checks. See [launch progress](LAUNCH_PROGRESS.md).

## Project map

- `Backend/src` holds Express routes, controllers, authentication, validation, database models and media cleanup. [API reference](API.md)
- `Frontend/Video Watching Platform/src` holds the React router, layout, pages, hooks and Axios session client. [Architecture](ARCHITECTURE.md)
- `Backend/test`, `Backend/test-models.js` and the client test directory run synthetic checks. `Backend/sandbox` is a separate mock-tested billing experiment.
- [Source inventory](PROJECT_STATUS.md), [product decisions](PRODUCT.md), [roadmap](ROADMAP.md) and [GitHub preparation](GITHUB_READY.md) describe the current scope.
