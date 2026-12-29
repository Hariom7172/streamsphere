# StreamSphere deployment checkpoint

29 December 2026 · Protected staging online. Public launch blocked.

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
