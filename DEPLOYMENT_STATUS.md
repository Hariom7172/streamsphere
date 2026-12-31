# StreamSphere deployment checkpoint

## Creator test passes · 31 December 2026

- Public viewer candidate `https://streamsphere-watch-qoepw0gpt-hariom-0a53.vercel.app` keeps checkout closed. New accounts are Free. Historical library allowances expire on their original dates. No changes to viewer or creator records are required.
- Local verification passed 53 backend tests, 8 frontend tests, lint, both builds, bundle checks, guest and signed-in viewer journeys and the creator Chrome suite. The isolated gateway covered dismissal, retry, verified capture, duplicate notifications, refunds, expiry and export access. Redundant billing reads caused a 429 during browser QA. Loading status on demand resolved it with the rate limits unchanged.
- No provider credentials were available for a Razorpay Test Mode transaction or hosted signed delivery. Keep billing disabled. The full app stays protected. See the [runbook](DEPLOYMENT.md) for launch gates.

## Title search · 31 December 2026

- Live Chrome verification returned 18 results each for desktop Enter and the mobile-width submit button. A result outside the feed opened and reloaded. Back restored the query and Clear restored browsing. The first player probe did not find the button. The official player subsequently advanced beyond seven seconds for both the trailer and Chandrayaan 3 landing. A separate guest regression timed out on a homepage reload once and passed on rerun with resource diagnostics and a longer hosted timeout.

- Vercel promoted `streamsphere-watch-j5i1rs8kc-hariom-0a53.vercel.app` to [StreamSphere](https://streamsphere-watch.vercel.app/). [Explore](https://streamsphere-watch.vercel.app/explore) supports submitted searches and shareable links. The previous viewer release below remains the rollback target.
- Reproduced the old behavior on the public site. Enter produced zero API calls for a title outside the feed. The new viewer uses `/api/search` on submit and for watch links outside the current collection. The fixed homepage feed stays independent. YouTube quota, regional and embedding restrictions apply.
- Local checks passed lint, both builds, 8 frontend and 15 targeted backend tests. Chrome covered Unicode input, Enter, the search button, empty results, category reset, Back, direct watch reload, Clear and the existing account journey. Staged search returned 18 results for [Interstellar official trailer](https://streamsphere-watch.vercel.app/explore?q=Interstellar+official+trailer) and verified the detail request.

## Membership previews and sidebar · 31 December 2026

- Vercel promoted `streamsphere-watch-bw2tr5voc-hariom-0a53.vercel.app` to [StreamSphere](https://streamsphere-watch.vercel.app/). [Membership plans](https://streamsphere-watch.vercel.app/plans) shows Free, Plus (₹39/month) and Pro (₹79/month). Prices are indicative. Preview access lasts 30 days without payment or automatic renewal. The preceding viewer build below is the rollback target.
- The sidebar keeps the original eight destinations and adds a membership card. Subscribing to channels and watching videos remain free. Tier changes keep the current preview end date. Expiry or returning to Free preserves all saved items.
- Local verification passed 51 backend tests, 8 frontend tests, lint, both builds, creator browser regression and the public viewer journey. The latter covered guest pricing, cross-device plan switching and downgrade. Fixed a resize overlap and sidebar accessibility issues before release. Checked desktop, light and dark themes, and mobile emulation down to 320 px.
- The staged Vercel catalog and plans page passed verification. Razorpay pricing was verified with an isolated simulator. No provider transaction, recurring mandate or live checkout was enabled. The protected sandbox and public membership previews remain separate.
- Live tests passed on the canonical URL. A guest plan change returned 401. A synthetic viewer registered, logged in, previewed Plus, reloaded, switched to Pro with the same expiry, returned to Free and logged out. No payment requests were observed. All 12 original videos played and supported seeking.

## Navigation cleanup · 31 December 2026

- Vercel promoted `streamsphere-watch-2fhikq2xx-hariom-0a53.vercel.app` to [StreamSphere](https://streamsphere-watch.vercel.app/). Removed the Motion Lab shortcut from the public sidebar and mobile drawer. [Explore](https://streamsphere-watch.vercel.app/explore?category=Motion+Lab) and [existing links](https://streamsphere-watch.vercel.app/motion-lab) retain all 12 originals.
- Local lint, eight frontend tests, the viewer build and Chrome regression passed, including the new menu and collection checks. The protected creator app and Render API do not use this menu and were unchanged.

## Navigation and creator images · 31 December 2026

- Vercel promoted `streamsphere-watch-mfm14ryok-hariom-0a53.vercel.app` to [StreamSphere](https://streamsphere-watch.vercel.app/). The prior viewer build below remains the rollback target. Keep the private store and authenticated media intact.
- [Explore](https://streamsphere-watch.vercel.app/explore) loaded for guests. Login and Register appeared only in the navbar. Desktop collapse and widths down to 320 px passed. Direct visits to all seven private routes redirected to login. The public feed returned 173 items across 17 topics with channel IDs. Guest and cross-origin writes returned 401 and 403 respectively.
- The free Cloudinary account uses a separate authenticated viewer folder and three sensitive production variables. A disposable upload rejected unsigned access with 401. Deletion was confirmed. Protected candidate signup, login and image removal passed. Legacy covers continue to load from the account document.
- Local checks passed 49 backend and 8 frontend tests, lint, builds, the protected browser suite and the public viewer journey including private likes, subscriptions and playlists. Pixel 7 was emulated. Public Creator Studio manages the channel profile. Full creator uploads and checkout remain isolated.
- Hosted guest playback passed for all 12 originals. One account check lost a read connection and the next timed out waiting for the updated banner. The instrumented run passed registration (201), both logins, Watch Later, playback history, avatar and cover replacement, removal, placeholder reload and both logouts (200). Only disposable private profiles were used. Earlier interrupted test profiles may retain synthetic media. The source of the intermittent timeout was not established.

## Channel covers · 30 December 2026

- Vercel promoted `streamsphere-watch-8usscxdu6-hariom-0a53.vercel.app` with [Register](https://streamsphere-watch.vercel.app/register), [My Channel](https://streamsphere-watch.vercel.app/channel) and optional public profiles at `/channel/<username>`. The private store and canonical site origin are unchanged. Existing viewer accounts can use My Channel without registering again.
- The first release returned 409 on login or a library write after a cover was stored. Do not roll back to that build. Requesting the original representation on Blob reads kept conditional writes enabled and signup with a cover followed by login passed on the protected replacement candidate.
- Local verification passed both builds, lint, bundle checks, 8 frontend tests, 5 viewer API tests and the browser regression on desktop and Pixel 7 emulation. Local tests verified publishing and unpublishing, signed-out visibility, removal and cross-device editing. No physical handset tested.
- Final public checks passed cover signup, mobile login and reload, guest denial for private profiles, desktop replacement and reload, Watch Later, playback history, logout and guest redirects. The feed returned 167 results in 17 topics. All 12 originals played and supported seeking. Guest writes returned 401 and foreign writes returned 403. Four synthetic private accounts were used across diagnosis and verification. No test profile was published on the live site.
- The previous viewer account release below is the rollback target. Preserve the private account store. Video uploads and payments remain separate in protected staging.

## Viewer accounts · verified on the public site

- The viewer now has desktop navigation, a mobile drawer, Login and Register. Signed-in users get Watch Later and Watch History. The free private storage project is isolated from full-app staging. The original release remains available for rollback.
- Vercel promoted `streamsphere-watch-ny3yuscb1-hariom-0a53.vercel.app` to [StreamSphere](https://streamsphere-watch.vercel.app/). Use [Register](https://streamsphere-watch.vercel.app/register) and [Login](https://streamsphere-watch.vercel.app/login). Existing site URLs still work. The production viewer uses a dedicated private Blob store. No staging users were imported.
- The public feed returned 166 items in 17 topics. The guest library returned empty lists and private, no-store caching. Guest save returned 401, foreign origin returned 403 and staging user and payment routes returned 404. Hosted guest regression passed including all 12 original clips.
- The first hosted account journey timed out. A second run with longer navigation timeouts passed signup, login, sidebar, save, reload, cross-device access, logout and guest redirects on Pixel 7 emulation and desktop Chrome. A real signed-in YouTube sample played beyond 6.26 seconds and a private history entry was verified. No physical Android device was tested.
- Two synthetic account journeys used random credentials. No existing users were modified. Viewer password recovery is unavailable. Monitor free storage and request limits. The full creator app, media uploads and checkout stay in protected staging.

## Earlier release · Public YouTube discovery verified live

- [StreamSphere](https://streamsphere-watch.vercel.app/) now serves guest YouTube discovery and Motion Lab. Vercel deployment `streamsphere-watch-8a7yirc2a-hariom-0a53.vercel.app`. The read-only function has a dedicated YouTube API key stored as a sensitive production variable. No changes to Render, staging or the database.
- Public GET /api/discover returned 200, 168 unique cards in 17 categories, no Set-Cookie and a subsequent CDN HIT. Extra query returned 400 and POST returned 405. Direct watch history and payment requests returned 404. No private routes are proxied.
- Signed-out Chrome ran the viewer regression and separately played one real YouTube clip past 6.3 seconds. Results rotate. Search covers the current collection. Embedding and playback vary by video, region and device.
- Accounts, watch history, uploads and payments remain in protected full-app staging. Full public account launch is still pending its separate production infrastructure and acceptance checks.

## Earlier release · Motion Lab only

- [StreamSphere Motion Lab](https://streamsphere-watch.vercel.app/) · [Example lesson](https://streamsphere-watch.vercel.app/watch/original-spiral). Vercel project `streamsphere-watch` reported READY on the production target with alias `streamsphere-watch.vercel.app`. The deployed artifact contains only the static viewer and the approved original media. No paid service or payment activation.
- Public Chrome with no account played and sought all 12 originals, decoded every poster and verified search, categories, a nested watch reload, HTTP 206, both themes and five information pages. Widths checked at 360, 768 and 1440 pixels. Eight excluded routes returned 404. No external requests, API calls or uncaught page exceptions were observed in that test.
- [Full application preview](https://streamsphere-sc1bpki8m-hariom-0a53.vercel.app/) still requires Vercel authentication. The original production alias still returns 403. [Render staging health](https://streamsphere-staging.onrender.com/healthz) initially returned 502, then 200 ready. Direct staging API access returned 403. The public viewing project has no dependency on Render.
- [Source code](https://github.com/Hariom7172/streamsphere) is public by owner approval. Accounts, uploads, YouTube discovery, creator features and checkout are excluded from this public deployment. Full-platform public launch still requires separate infrastructure and the remaining acceptance checks. The new server configuration guards are tested in source, not rolled out to staging in this static release.

## Earlier status · 29 December 2026

## Registration cover update

The frontend now previews an optional cover during signup and displays the saved image on Home, My videos, Studio and the channel. The existing backend already persists the cover. No server or data migration is required. The expanded Chrome test registered a new account at 360 px using isolated MongoDB and mocked media, confirmed cover removal and selection, then verified the returned URL after login, reload and signed-out channel access. The existing no-cover path and replacement checks passed too. Lint, eight client tests, build and bundle validation passed.

## Previous deployment

- Private [main](https://github.com/Hariom7172/streamsphere/commit/dce2b4620562a7b568b9c50e6959034f17cef8ed) at dce2b4620562a7b568b9c50e6959034f17cef8ed. [Actions](https://github.com/Hariom7172/streamsphere/actions/runs/52555669652) passed. The redacted export scan found no secrets across 161 files.
- Vercel [preview](https://streamsphere-4116r96i4-hariom-0a53.vercel.app) built that commit and returned 302 to Vercel authentication for anonymous visitors. Production denial verified on Hobby. The main alias returned 403, the three other deployment addresses required login.
- 69 local checks passed, including the built Chrome journey and cover image. Lint and artifact validation passed. Local live YouTube discovery returned 18 cards and one silent embed played past 11 seconds. See [tests](TESTING.md).
- Render Singapore free staging has automatic deploys disabled. The gateway initially returned 502, then [health](https://streamsphere-staging.onrender.com/healthz) returned 200 ready. GET /api/v1/discovery/youtube?mix=1 returned 403 directly as expected. Exact proxy credential validation precedes CORS and JWT.
- Google confirmed deletion of the exposed staging key. Its replacement is restricted to the YouTube API and approved Render ranges. Local staging config updated. Confirmed dashboard save and a new live deployment of the same SHA. The protected discovery endpoint returned HTTP 200 with 18 videos across all five requested categories. The logged-out profile and payment endpoints both returned 401.

- Edge in the protected preview showed both shelves while signed out. Opening The shape of sound exposed the native player. A separate seek moved from 0 to 4 seconds. The no-seek sample reported the ten-second endpoint, but intermediate slider values remained at zero. This cannot establish smooth playback. The live YouTube player advanced only in the separate local Chrome trial. No hosted YouTube playback guarantee.
- The deployed proxy works. The user's earlier manually copied request was unavailable for byte comparison. Keep direct API protection intact. See [remaining gates](LIVE_DEPLOYMENT_REPORT.md).
