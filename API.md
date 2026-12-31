# StreamSphere HTTP contract

## Public viewing site

`GET /api/search?q=<title>` accepts one submitted title (1–100 characters). `GET /api/search?id=<videoId>` resolves one 11-character YouTube video ID for links outside the current feed. The browser sends X-StreamSphere set to 1 without cookies. The server returns `items` containing eligible public embeddable videos, or an empty list when there are no matches. Extra parameters are rejected. Errors include 400 for invalid input, 403 for missing headers or cross-site requests, 429 for throttling and 503 for provider failure. The viewer supports shareable results at `/explore?q=<title>`.

`GET /api/discover` on streamsphere-watch returns a shared JSON catalog with `items` and a millisecond `timestamp`. No credentials, parameters or user data are needed. Extra parameters return 400, other methods return 405 in the handler, and unavailable discovery returns 503. Typing filters the collection locally. Opening a video page does not record a play.

The viewer never writes history as a guest. Signed-in viewers use a separate same-origin `/api/library` service. GET returns `user`, `history` and `later`. Anonymous reads return a null user and empty arrays. All calls require X-StreamSphere set to 1 and private responses use no-store. POST requires the canonical origin and JSON. The server derives ownership from an opaque HTTP-only session cookie.

| POST action | Payload in addition to action |
|---|---|
| register | username and password, optional channelName, avatar and coverImage. Registration returns 201. Any channel starts private. |
| login | username and password. Creates a seven-day session. |
| channel | account, version (null for creation), channelName, published (boolean) and optional avatar and coverImage. A stale version returns 409. |
| played, save, remove | account name to detect a stale client, plus id such as original-spiral or yt followed by a colon and an 11-character video ID. |
| like, unlike | account and video id. The private library enforces capacity on additions. |
| preview-plan | Retired. Authenticated attempts return 403. Viewer writes cannot authorize a paid plan. |
| subscribe, unsubscribe | account and id. Use a published viewer username, ss:motion or yt: followed by a YouTube channel ID. Up to 100 follows within StreamSphere. |
| create-list, delete-list, add-item, remove-item | account, list name up to 48 characters and video id for item operations. Free includes 20 private playlists, each with 100 videos. |
| clear-history, logout | account name. Logout invalidates the current session. |

`GET /api/library?plans=1` returns the public catalog from `Backend/viewer/plans.js`, with amounts in INR paise. Send the usual X-StreamSphere header. The catalog returns `checkoutEnabled=false` and `termDays=30`. Viewer accounts start on Free. History, Watch Later and likes each hold 100 IDs. Previously issued no-cost library offers retain their original capacity until expiry. Existing items remain accessible. The first-party library does not persist YouTube titles or thumbnails. An item outside the latest feed can appear with its video ID.

The browser crops a JPG, PNG or WebP up to 5 MiB to a JPEG data URL. The server checks 1600 × 400 covers and 400 × 400 avatars and re-encodes them as WebP up to 96 and 32 KiB respectively. Omit an image to keep it or send null to remove it. New uploads use authenticated Cloudinary delivery and a private display copy. The user's channel and version are included on sign-in, session read and channel save. Library mutations may omit the channel.

`GET /api/library?channel=<username>` uses the same X-StreamSphere header. It returns only username, name, coverImage and optional avatar for a published profile. Private, missing and blocked profiles return 404. The owner can unpublish by saving with published set to false.

## Full application

All paths below use /api/v1. JSON success contains success, statusCode, data and message. Errors have success false, statusCode and message. The React auth service unwraps the Axios envelope, then AuthProvider reads data. Other screens use useResource for GET and useAction with the shared Axios instance for mutations.

Cookies are required for personal operations in the app. Access cookie expiration triggers one refresh and at most one retry of the original request. The client shares an in-flight refresh across requests on the page. The X-Session-Expected header asks optional-auth handlers to return 401 if an existing session expires, so the creator does not silently become a guest. Login, registration, refresh and logout are excluded from automatic retries. Public list and watch routes support anonymous requests.

Within the current tab a session change cancels pending refresh and prevents delayed 401s from replaying old requests as the next user. A late 401 after a successful refresh reuses the new cookie. A BroadcastChannel sends a recheck signal to other tabs with a storage-event fallback. Under Web Locks a waiting refresh first checks whether its cookies already work. X-Account rejects stale account mutations after a switch. No credentials go into browser storage or messages.

Send X-StreamSphere with the literal header value 1 on browser or cookie-authenticated mutations. Allow only the configured Origin. Server-to-server clients must also provide this header when sending cookies. A failed guard returns 403. Read X-Request-Id or the requestId on error bodies for support. Avoid logging cookies or request bodies. The one-minute in-process budgets per IP are 120 mutations overall, 15 credential operations, 12 uploads, 12 reports and 60 refreshes. Registration consumes both the credential and upload budgets. Handle 429 with Retry-After. Every successful request still requires the applicable authorization checks.

## Protected staging

The production-mode staging process checks the exact server-only X-StreamSphere-Preview value before CORS or user authentication. Length alone is insufficient. The trusted preview proxy overwrites this header and X-StreamSphere-Preview-Host. Never send the credential from React. GET /healthz checks database readiness only. A plain request to GET /api/v1/discovery/youtube?mix=1 must fail with 403. With proper proxy authentication the endpoint should return 200. Check data.items, disabled and unavailable separately. Browser writes additionally require a matching Origin and X-StreamSphere set to 1. The payment webhook uses its own signature verification.

## Users

| Method and path | Input and result |
|---|---|
| POST /users/register | Multipart fullname, username, email, password, optional avatar and optional coverImage. 201 profile, then log in. |
| POST /users/login | Email or username plus password. 200 flat profile and HTTP-only cookies. |
| GET /users/current-user | Current profile or 401. |
| POST /users/refresh-token | Rotate matching refresh cookie and return cookies. Invalid or reused credentials return 401. |
| POST /users/logout | Clear cookies and revoke matching session. Works with a refresh cookie alone. |
| POST /users/change-password | oldPassword and newPassword. Sign in again on success. |
| PATCH /users/update-account-details | fullname and email. |
| PATCH /users/update-avatar or /users/update-cover-image | Multipart avatar or coverImage. |
| DELETE /users/update-avatar or /users/update-cover-image | Authenticated owner only. Clears the image and queues the old asset for cleanup. |
| GET /users/channel-profile/:username | Public profile, follower counts and viewer-specific isSubscribed. |
| GET /users/watch-history | Current user's recent published videos, newest first. |

## Media and social features

| Method and path | Access and behavior |
|---|---|
| GET /videos | Public. page, limit, query, category, userId, sortBy and sortType. Returns videos, page, limit, totalVideos, totalPages and hasNextPage. Hidden videos only when explicitly listing your own userId. |
| POST /videos | Authenticated multipart title, videoFile and thumbnail. Optional description, category, tags and isPublished. Returns 201. |
| GET /videos/:videoId | Public for published, otherwise owner-only. Includes playback source and liked status. |
| PATCH or DELETE /videos/:videoId | Owner only. PATCH accepts title, description, category, tags and isPublished. DELETE returns 200 when cleanup finished or 202 with pending true when queued. A repeated DELETE after removal can return 404. |
| POST /videos/:videoId/views | Published only. Send a stable eventId on retries. Returns views. Increment for non-owner, update history when signed in. Counts are not abuse-resistant analytics. |
| GET /subscriptions | Current user's channels, nested under channel. |
| PUT or DELETE /subscriptions/:channelId | Follow or unfollow a local creator. Idempotent, self-follow denied. Returns isSubscribed and subscribersCount. |
| GET /likes/videos | Personal likes with nested videoId. |
| PUT or DELETE /likes/videos/:videoId | Like or unlike a published video. |
| GET or POST /tweets | Public list, optional userId. Authenticated creation requires content up to 500 characters. |
| GET or POST /comments | Public list by videoId query. Authenticated creation requires videoId and content up to 2,000 characters. Published videos only. |
| PATCH or DELETE /comments/:id or /tweets/:id | Author only. PATCH takes content. |
| GET or POST /playlists | Private collection. Create with title and optional description. |
| GET, PATCH or DELETE /playlists/:id | Owner only. GET accepts page and limit, returning playlist metadata, videos, page and hasNextPage. Update with title and optional description. |
| PUT or DELETE /playlists/:id/videos/:videoId | Owner only. Add once or remove. |

Community lists return items, page and hasNextPage. Limits default to 20, with maximum 50. Videos default to 10. History is an array. Non-owner writes use an owner-scoped database filter and return 404 for absent or inaccessible records. Invalid fields typically return 400, duplicate accounts 409, oversize images 400 or 413, and provider failures 502. The browser sends multipart boundaries automatically.

Playlist detail now defaults to 20 videos, with a maximum of 50 per page. Clients that need the complete library should request successive pages while hasNextPage is true. Unpublished and missing videos are excluded before pagination. Subscription pages skip missing channels. Empty files return 400. The client should send images at most 5 MiB and video files at most 100 MiB.

Compatibility changes include cookie-only login and refresh responses, new play events, new single-session revocation and a shorter video list projection. Cloudinary public IDs and the playable file URL are omitted from list cards. Applications should read the detail endpoint to play a video.

## Release candidate additions

58 method/path pairs in the mounted versioned routers, plus GET /healthz. Each row below requires the current session except the suspended-account form, which verifies credentials independently.

| Method and path | Access, payload and result |
|---|---|
| GET /videos?feed=subscriptions | Published uploads from followed creators. Supports search, category, sort and pagination. Combining feed with userId is rejected. |
| PUT or DELETE /videos/:videoId/captions | Owner, except during takedown. PUT a text/vtt body with WEBVTT header and timed cue, up to 256 KiB. DELETE clears it. Returns available. |
| PUT /videos/:id/progress | Numeric position in seconds from 0 to 604800. Whole seconds saved per viewer and video. Zero clears the resume entry. |
| GET /continue-watching | Published videos with positive position ordered by last save. |
| GET /watch-later | Published saved videos ordered by save time. |
| PUT or DELETE /watch-later/:id | Set later without overwriting playback progress. |
| PUT or DELETE /likes/comments/:id or /likes/tweets/:id | Target-specific membership. Returns liked and likes. Lists include per-item viewer state and counts. |
| GET or PATCH /notifications | Personal items and unread count. Empty PATCH marks all of this user's current notifications read. |
| GET /studio | Owner inferred from session. Returns stats, up to eight popular published videos and six recent activities. |
| POST /reports | targetType user, video or comment, targetId, category spam, abuse, rights, safety or other, optional reason up to 800 characters. 201 or 409 for an existing open report. |
| GET /reports | Submitted reports and actions on your content. Staff notes, appeal text, reporter identities and evidence are withheld. |
| POST /reports/:id/appeal | Affected owner only. One appeal up to 800 characters on an actioned item. |
| POST /appeals/suspension | Send email, password and appeal for suspended account. No session granted. |
| GET /admin/reports | Admin only. Optional status filter. Paginated evidence and history. |
| PATCH /admin/reports/:id | Independent admin only. action and required note up to 500 characters. Open → dismiss or restrict. Appealed → uphold or restore. Actioned or upheld → restore. Conflicts return 409. |

Video metadata accepts up to ten nonempty comma-separated tags, each at most 40 characters. Excess entries return 400. The detail response includes later, position and any captions. Read details again after visibility changes. Takedown forces an upload off public surfaces. Restoration keeps the upload hidden until the creator republishes. Legacy public media links may still work outside the app. See protected delivery below.

One play event represents the first native playing event per mounted player or an explicit external embed launch. Use a random 8–80 character eventId of letters, digits, underscore or hyphen. Retry the same ID. The database remembers the last 1,024 non-owner event IDs per video. A fresh mount can count again. Legacy callers omitting the ID receive a fresh one per request. Owner play adds history but contributes zero views. Anonymous plays count without history. Signed-in history retains the 100 most recent distinct video IDs. This is a playback counter, unsuitable for revenue attribution or unique-viewer reporting.

## Launch additions · 29 December 2026

| Request under /api/v1 | Contract |
|---|---|
| PATCH /users/update-cover-image | Authenticated multipart field coverImage, JPEG, PNG or WebP up to 5 MiB. Returns the updated profile. A stored ID change during an upload conflicts. A missing legacy ID is treated as empty. Studio and Settings share the uploader. |
| PATCH /videos/:videoId/media | Owner replacement with multipart videoFile and thumbnail. Retires replaced objects through the cleanup queue. |
| GET /videos/:videoId/media/:kind | For new guarded uploads use video or thumbnail. Supports a single bytes range. Returns media bytes, 206 for an accepted range, 416 for invalid range, 404 when inaccessible or 502 for provider failure. Signed upstream URL stays server side. Existing downloads cannot be recalled. |
| GET /discovery/youtube | Optional query, category, language (hi or en), token and id filters. For a first unfiltered page, `mix=1` interleaves Music, Action, Entertainment, Sports, Gaming and the India chart, up to 18 distinct items. Action uses trailer search. Live checks active broadcast state and excludes upcoming or recorded results. Missing category charts may use a category search. Returns `items` with provider IDs, title, channel, thumbnail and optional category and definition, plus `next` for subsequent chart pages. The definition describes the source. The player selects the actual resolution. Disabled or unavailable flags let the original catalog continue. No engagement counters are imported. |
| GET /payments/status | Session required. Returns the catalog, termDays, activePlan and enabled. Allowlisted testers also see the current order and paginated payment history. Free requires no payment record. |
| GET /payments/export | Allowlisted active Plus or Pro owner only. CSV of the top 25 or 100 published videos by views, with IDs and upload dates. Other owners, drafts and titles are excluded. |
| POST /payments/checkout | Allowlisted tester only. Send planId plus or pro for a 3900 or 7900 paise sandbox order. Omitting planId keeps the legacy configured price. The server rejects an attempt to switch an open order to a different tier. An ambiguous creation blocks further attempts until the receipt is reconciled. |
| POST /payments/verify | Own orderId, paymentId and signature. Valid callback signature plus a provider fetch are required. |
| POST /payments/cancel or /payments/reconcile | Own orderId. Dismiss pending checkout or refresh authoritative state. A late capture is reconciled. |
| POST /payments/webhook | Provider only. Raw application/json up to 128 KiB. Requires X-Razorpay-Signature and x-razorpay-event-id. Duplicate events are idempotent. A changed payload for an existing ID conflicts. |

The application health probe is GET /healthz outside the version prefix. It returns JSON with ready and HTTP 200 or 503. Original clips are static build assets. They require no discovery key or registration. Free follows do not grant a paid pass.
