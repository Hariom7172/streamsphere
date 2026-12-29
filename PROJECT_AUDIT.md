# StreamSphere | Initial audit | 28 Dec 2026

Historical snapshot before implementation. See [current assessment](PROJECT_STATUS.md) and [release evidence](FINAL_RELEASE_REPORT.md) before acting on a finding. Paths below start at BeginProject. This is a source inspection plus the commands listed below. Later results live in PROGRESS.md and TESTING.md. No Git repository detected in the workspace or either package. Existing .env files and generated dist were left in place.

**Short version**. Login ka response aur React ka data access already match karte hain. Sabse bada gap session expiry aur placeholder pages ka hai. Model hona API ready hone ka proof nahi hai.

## Follow-up audit after implementation

This section records the second pass. The baseline below describes the original project.

| Files | Verified issue and resolution |
|---|---|
| Frontend/Video Watching Platform/src/services/api.js, test/api.test.js | A delayed playlist POST rejection triggered a refresh and a second POST after sign-out and sign-in. The mock adapter recorded three calls before the fix and only the original POST after it. Session changes now invalidate old retries and cancel pending refresh. Successful rotation is reused by late 401s. Six independent Axios tests pass. Cross-tab coordination remains unverified. |
| Backend/src/utils/cloudinary.js, test/uploads.test.js | With video first and an oversized thumbnail second, the pre-fix mock recorded a video upload and compensating delete before 413. Validation now checks the whole batch first. Empty and oversized thumbnails caused zero provider calls. Exact 5 MiB avatar accepted, next byte rejected. |
| Backend/src/controllers/community.controller.js, src/models/like.model.js | Previous code paged relationship records before populating references. Missing channels or unpublished videos could leave blank slots. Lookup and filtering now precede skip/limit. Added a partial index for per-user video likes in newest-first order. Index creation verified locally. No production performance claim. |
| Frontend/Video Watching Platform/src/pages/Playlists.jsx and Backend/src/controllers/community.controller.js | Playlist detail used to return the entire library. API and UI now page published entries in playlist order. 53 visible videos were returned across three pages from 55 synthetic videos plus one absent reference. Browser removal of the sole page-two item returned to page one. |
| Backend/test/browser.test.js | Added an interrupted session lookup, Retry, empty playlist state, liked-video display, pagination and last-item removal. Full browser run passed. |

**Remaining limits.** Filtering missing references does not remove them from storage. The playlist array is still stored in one document. Test deep offsets, high concurrency and failed cleanup recovery separately. No production services were accessed.

## Baseline evidence

Windows, Node v26.5.0, npm 11.17.0, installed node_modules in each package. Both have package-lock.json and ESM package manifests. npm ls --depth=0 listed the expected direct dependencies.

| Location | Executed | Observed |
|---|---|---|
| Frontend/Video Watching Platform | npm run lint | Exit 0 |
| Same | npm run build -- --outDir <fresh temp directory> | Exit 0, 2,275 modules, 335.27 kB JS, 109.31 kB gzip. Vite warns about external output directory and React Router / Lucide module directives. |
| Backend | node --check on every src JS | Passed |
| Backend/test-models.js | Executed only the source before mongoose.connect with a disposable signing key | 17 PASS lines. DB section excluded. |
| Both | npm test | No such script at baseline. Backend has only dev, no lint/build. |

No baseline end-to-end login, database, media, billing or browser result can be inferred from a successful bundle. Backend/test-models.js originally connects using application settings, builds indexes, creates documents and deletes by a fixed title. check-db.js reads real rows and drop-id-index.js can drop an index. Neither maintenance script was run. Postman metadata is outside the app runtime.

## Backend/src

Backend/package.json has Express 5, Mongoose 9, mongoose-aggregate-paginate-v2, JWT 9, bcrypt 6, cookie-parser, cors, dotenv, Cloudinary 2, Multer 2 and nodemon for dev.

| Files | Verified behavior and gaps |
|---|---|
| index.js, db/index.js, constants.js | Loads dotenv, appends a fixed DB name to URI, imports app after Mongo. Query strings in a URI can break that concatenation. Full errors and host logged. No readiness probe. Duplicate PORT key in local settings, values omitted. |
| app.js | Credentialed CORS, 16 KB JSON/forms, static public, cookies, only users and videos under /api/v1, then 404 and error middleware. |
| routes/user.routes.js, controllers/user.controller.js | POST register (required avatar, optional coverImage), login, refresh-token, authenticated logout and change-password. GET current-user, watch-history and optional-auth channel-profile/:username. PATCH update-account-details, update-avatar and update-cover-image. Upload cleanup incomplete on duplicate/DB failure. Password change skips validation. Full channel lookups materialize subscriptions. History lookup has no publication filter or writer. |
| models/user.model.js | Unique normalized username/email, bcrypt save hook, history refs, one refresh token per user. Same-second refresh tokens can be identical. Compare then save permits concurrent rotation. Logout depends on a valid access token. |
| middlewares/auth.middleware.js | Cookie or bearer access JWT, user lookup excluding password and refresh token. Optional auth suppresses DB errors too. |
| middlewares/multer.middleware.js, utils/cleanupLocalFiles.js, utils/cloudinary.js | Temporary files under a served path, predictable filenames, profile uploads unbounded. Video MIME check and 100 MB cap. Synchronous cleanup duplicated. Cloudinary ping on import, raw logging and automatic resource type. |
| routes/video.routes.js, controllers/video.controller.js, models/video.model.js | GET list with pagination, title/description/tag search and owner/category/sort, GET detail increments views, protected POST videoFile + thumbnail with partial rollback. Conditional upload/YouTube schema, partial unique index, text index unused by substring search. No update, publish switch or delete. No YouTube ingestion code. |
| models/subscription.model.js, models/like.model.js | Unique subscriber/channel and self-check. Single like target and partial unique indexes. Neither has a mounted write API. |
| models/playlist.model.js, models/comment.model.js, models/tweet.model.js | Owner and video references plus indexes. No controllers or routes for these models. |
| utils/ApiResponse.js, utils/ApiError.js, utils/asyncHandler.js, middlewares/error.middleware.js | Success envelope with data, message, statusCode and success. Rejections flow to centralized handler. Some invalid body types can reach 500, raw errors logged, original URL reflected on 404. |

## Frontend/Video Watching Platform/src

package.json supplies React 19, React Router 7, Axios, Lucide, Tailwind 4, Vite 8 and ESLint 10. vite.config.js enables Tailwind, eslint.config.js includes hooks and refresh rules. index.css imports Tailwind. App.css and assets contain unused starter content. index.html still has starter branding.

1. main.jsx wraps App in StrictMode, BrowserRouter and AuthProvider. context/AuthContext.js and useAuth.js share state and guard missing providers. context/AuthProvider.jsx calls GET /users/current-user at mount and treats every failure as signed out. No refresh on 401.
2. services/api.js uses VITE_API_URL and credentials. services/auth.service.js unwraps Axios once. pages/auth/Register.jsx posts FormData, then goes to login. Login.jsx posts email/password. Both log responses. Backend checks bcrypt, sets HTTP-only Lax cookies (Secure in production) and returns a flat profile plus access token in data. Login passes that data to context. A refresh POST exists only on the server.
3. layouts/MainLayout.jsx mounts components/common/Navbar.jsx and Sidebar.jsx. Navbar reads the user and calls POST logout. Search and bell inert. Guest state can flash on startup. components/auth/ProtectedRoute.jsx handles loading and redirect but App.jsx does not mount it.
4. pages/home/Home.jsx has dummy cards and inert categories. App.jsx has eight placeholder destinations. No frontend calls for videos, subscriptions, playlists, comments, tweets, history, likes or channel. No payment, entitlement, moderation or analytics services observed.

## Assumptions to validate separately

Cloud credentials, DNS, actual database indexes and existing data quality are unknown. The default plan keeps public discovery and published viewing, protects personal pages and mutations, treats subscriptions as free follows and playlists as private, and keeps the current one-refresh-token model. Unpublishing can hide a database entry without revoking an already shared public media URL. Paid access needs a delivery design first.
