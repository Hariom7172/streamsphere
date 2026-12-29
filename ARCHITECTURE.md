# StreamSphere 1.0 architecture

The two JavaScript packages work independently. Browser → Vite development proxy or production HTTPS proxy → Express → Mongoose → MongoDB. The API sends uploads from temporary disk to Cloudinary. The browser requests the resulting media directly. There is no transcoding worker, entitlement service or paid AI process.

## Request and session flow

1. React mounts BrowserRouter, AuthProvider and a recovery boundary. Routes load on demand. The main layout keys pages by account. ProtectedRoute holds the destination while guests register and sign in. Paths are parsed and constrained to the current origin. Account-specific resources cancel during unmount.
2. Axios includes cookies, a mutation verification header and session expectations. Expired requests share a refresh and retry once. Session revisions cancel old responses. A cross-tab signal requests another server check. A [Web Lock](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API) serializes login, logout, password change and refresh on supporting secure origins. Without locks simultaneous refresh may force sign-in. A storage event carries an opaque change marker when BroadcastChannel is unavailable.
3. Express assigns a request ID, validates mutation origin and headers, applies budgets and parses input. JWT verification checks the current session ID and suspension in MongoDB. Role checks use the live database record. A new login displaces the previous session. Refresh matches and rotates the stored token digest atomically. Password changes and suspensions invalidate sessions. API authorization applies independently of the visible route.
4. Controllers validate fields, scope queries to owners and limit page sizes. Public lookup projections avoid private account fields. API errors use consistent envelopes. Activity notifications are best effort and deduplicated per actor, recipient, event kind and subject. Unlike or unfollow leaves historical activity. Deleted or hidden targets have no playable notification link.

## Persistence and query review

| Models | Invariant and operating limit |
|---|---|
| User, Subscription | Unique username/email and subscriber/channel pair. Free follows only. Bounded history. |
| Video, Comment, Tweet, Like | Public queries filter on publication. A removed comment is excluded. Partial unique indexes keep one like per viewer and target. Target indexes support counts and cleanup. |
| Playlist | Private owner filter. Atomic add-to-set and pull. Indexed reverse lookup for cleanup. Unwind and join before paging avoid empty slots. The embedded array still has MongoDB document limits. |
| Bookmark, Notification | Unique viewer/video record separates later from progress. Activity is paginated. Studio counts current video likes and visible comments independently of notification delivery. |
| Cleanup | Persistent reservation or delete intent with asset IDs, due time, lease, attempts and terminal failure state. |
| Report | Open-report uniqueness by reporter and target. Evidence snapshot and staff actions are restricted. Stored pending decisions permit the same operation to be retried after interruption. |

Native playback saves at intervals around 15 seconds, on pause and when the document becomes hidden. End clears progress. Last seconds can be lost on abrupt exit or network failure. External embeds have no verified position. One WebVTT track is supported for uploaded videos. Basic timing and format checks do not guarantee every cue parses correctly.

A fixture of 400 published documents produced 12 results with 12 keys and 12 documents examined for newest. Most viewed went from 400 keys and 400 documents to 12 of each after adding the publication/views/id index. These are limited find/sort probes. The full feed also counts matches through a facet. Escaped case-insensitive substring search, deep offsets, subscription fanout and Studio aggregations can still scale with collection size. The existing text index offers different search semantics. Revisit cursor paging, a search service and playlist-entry collections only after measuring representative workloads. Keep raw positions out of audience analytics.

## Ownership and moderation

Personal lists and reports derive owner identity from the server session. A reviewer cannot decide their own report or a case against themselves. Account suspension blocks login and rotation and hides the channel lookup. Previously published content can remain visible until separately moderated. A video restriction also turns publication off. Content restoration requires a separate publishing decision. Staff can review a captured title, comment or username. Full forensic storage and legal escalation are outside this candidate. Keep any pending decisions under review since changes across collections are recoverable steps without a multi-document transaction.

## Data and media lifecycle

Asset IDs are reserved in MongoDB before provider upload. The API checks declared format, size and signature, then verifies returned IDs. Successful image swaps retire only the replaced asset. Failed writes schedule cleanup. Reservations from crashes or uncertain uploads become due after one hour. The worker checks live references before deleting assets. A video deletion records intent before removing the row, cleans comments in batches of 250 with their likes, removes related records and pulls playlist and history references. The worker polls every minute for up to ten due jobs with five-minute leases and retries errors with backoff up to eight failures. An expired lease is recoverable. Provider responses indicating an absent object are treated as success. See [recovery steps](DEPLOYMENT.md) for exhausted jobs and reconciliation.
