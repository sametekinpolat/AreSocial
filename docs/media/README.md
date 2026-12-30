# Media uploads (#31, #100)

How user files get from a browser into a post, an avatar or a banner, and why
each step exists. Images are live. Video uses the same pipeline once its
processor lands (#101). Until then moderators can't turn video on, and a
stored On counts as Off: see `NOT_BUILT` in
`apps/web/src/lib/services/upload-switches.ts` (#445).

## Flow

```
browser                     web app (Next.js)                 S3 store                     media worker
───────                     ─────────────────                 ────────                     ────────────
pick file ──createUpload──▶ validate type/size, rate limit,
                            create Media(PENDING),
         ◀── ticket ─────── presign PUT (5 min, signed
                            Content-Type + Content-Length)
PUT bytes ─────────────────────────────────────────────────▶ upload bucket (private)
         ──completeUpload─▶ HEAD object, size must match,
                            Media → PROCESSING, enqueue ──────────────────────────────────▶ BullMQ (Redis)
                                                                                          read source (byte cap)
                                                                                          [ClamAV scan]
                                                                                          detect type from bytes
                                                                                          decode + re-encode WebP
                                                              media bucket (public) ◀──── write renditions
                                                                                          Media → READY | FAILED
                                                              upload bucket ◀──────────── delete source
poll getUploadStatuses ───▶ (one batched request per tick)
createPost(uploadIds, ────▶ attach READY uploads in a transaction,
           captions)            in composer order (Media.position, Media.caption)
```

Code map:

| Piece | File |
| --- | --- |
| Limits, types, renditions (shared client/server) | `packages/shared/src/validations/media.ts` (`MEDIA_RULES`) |
| Env config, retention windows | `apps/web/src/lib/media/config.ts` |
| S3 calls (presign, head, read, write, delete) | `apps/web/src/lib/media/storage.ts` |
| Object key layout | `apps/web/src/lib/media/keys.ts` |
| Ticket / complete / status / profile images / cleanup | `apps/web/src/lib/services/media.ts` |
| Server actions | `apps/web/src/actions/media.ts` |
| Image validation + re-encoding (pure) | `apps/web/src/lib/media/process-image.ts` |
| Worker job (storage + DB around it) | `apps/web/src/lib/media/processor.ts` |
| Worker process | `apps/web/src/workers/media-worker.ts` |
| Browser upload + batched poller | `apps/web/src/lib/media/upload-client.ts`, `apps/web/src/hooks/use-media-uploads.ts` |
| Composer photo grid (reorder, captions, retry) | `apps/web/src/components/post/media/media-draft-editor.tsx`, `apps/web/src/hooks/use-sortable.ts` |
| Reader carousel + full-screen viewer | `apps/web/src/components/post/media/post-media.tsx`, `apps/web/src/components/post/media/photo-lightbox.tsx` |
| Link previews: SSRF-safe fetch, page parsing, rows, worker job | `apps/web/src/lib/media/safe-fetch.ts`, `link-metadata.ts`, `link-preview-store.ts`, `link-preview-fetcher.ts` |
| Link previews: composer endpoints and polling | `apps/web/src/lib/services/link-previews.ts`, `apps/web/src/hooks/use-link-preview.ts` |
| Expiry of hidden and deleted photos, and its preview | `apps/web/src/lib/services/media-expiry.ts`, `apps/web/scripts/media-expiry.ts` |
| Upload quotas | `apps/web/src/lib/media/config.ts` (`mediaQuota`), `createUpload` in `apps/web/src/lib/services/media.ts` |
| Blocked file hashes | `apps/web/src/lib/media/blocklist.ts`, `blockMediaHash` / `unblockMediaHash` in `apps/web/src/lib/services/media.ts` |
| Security headers, CSP | `apps/web/src/lib/security-headers.ts` (applied in `apps/web/next.config.ts`) |
| Pipeline health | `apps/web/src/lib/media/health.ts`, `apps/web/src/app/api/health/media/route.ts`, `apps/web/scripts/media-health.ts` |

In the composer, photos are reordered by dragging their numbered handle
(Pointer Events, so it works with touch) or with the arrow keys on it. The
T badge opens a caption field (`MEDIA_LIMITS.captionMax`, 180 characters),
shown under that photo on the card and in the viewer. A failed upload
shows Retry, which uploads the same file again in the same place.

A card's photos load when they are near the screen, in one size for both the
photo and its blurred backdrop. Only the first photo of a list's first two
posts, and of the post page, loads at once (#366).

Clicking a photo opens the full-screen viewer (a Radix dialog, always dark):
author at the top; caption, votes and comments at the bottom; swipe,
arrows or arrow keys to move; tap the photo to hide the controls; tap
anywhere outside the photo and controls (or press Escape) to close. Votes
there use the card's own vote state, so both stay in step. Guests are
sent to the sign-in prompt after the viewer closes.

`Media.altText` is still in the schema but unused by the composer (the
removal-evidence trigger from #103 copies it, along with the caption).

**Editing a post's media.** The edit form uses the same media editor,
starting from the post's current media (its photos count as uploaded). It
sends `media` only when it changed, so a text-only edit never touches
photos or a preview the author removed; `null` removes the media.
`updatePost` then (in one transaction):

- keeps the photos still listed (new order and captions), attaches new
  uploads like `createPost` does, and **deletes** the photos left out. The
  deletion trigger turns each into `MediaEvidence` (with its caption) and
  `archiveEvidence` moves its files to the vault, so a removed photo stays
  traceable exactly like a deleted post's;
- sets or clears the link and its preview;
- records the previous title, body (text and formatting) and link in `PostEditHistory`.

Posts removed by moderators can't have their media changed. Videos aren't
editable yet (#101).
| Bucket setup | `apps/web/scripts/media-setup.ts` |

## Running it locally

1. Run any S3-compatible server in Docker on WSL and publish its API port
   (the examples assume `localhost:8333`). Create an access key for the app.
2. Fill the `S3_*` and `MEDIA_PUBLIC_BASE_URL` variables in `apps/web/.env` (see
   `apps/web/.env.example`).
3. `pnpm media:setup` creates the three buckets, the upload bucket's CORS
   rule and 1-day expiry, and public read on the media bucket. It fails when
   a bucket can't be created or a test file can't be written, read and deleted;
   it keeps trying for a minute first. It prints `WARN` for a rule your server
   doesn't support. Set those by hand.
4. `pnpm prisma migrate dev` applies the media migrations.
5. Run `pnpm dev` and `pnpm worker:media` side by side. Redis must be
   running, because the queue lives there.

If uploads stay on "Processing", the worker isn't running or can't reach Redis.

The Expo app on a phone can't reach a store on `localhost`. In development
builds it loads `localhost` media through the dev server instead:
`/api/dev/media/<bucket path>` passes through files under
`MEDIA_PUBLIC_BASE_URL` only (images and video, GET only). The route answers
404 outside `next dev`.

## Security model

Every upload is treated as hostile until the worker has re-encoded it.

- **No bytes through the app.** Browsers PUT straight to a private bucket
  with a 5-minute URL that signs the exact Content-Type and Content-Length.
  The store refuses anything else.
- **Server-made keys.** `uploads/<userId>/<mediaId>`. The file name never
  reaches storage, so there is nothing to traverse or overwrite.
- **Size checked three times:** at the ticket (declared size within the
  purpose's limit), at completion (`HEAD` must equal the signed size), and
  in the worker (it stops reading past the limit).
- **Type from bytes.** The worker detects the type from magic bytes
  (`file-type`) and checks it against the purpose's allow-list. SVG, HTML,
  executables and anything unrecognised are rejected, whatever the client
  claimed.
- **Re-encode, never pass through.** Images are fully decoded by libvips and
  encoded again as WebP. EXIF and GPS data, ICC payloads, comments, trailing
  data and polyglots do not survive. Only our own output is ever served.
- **Decompression bombs.** Width×height is checked from the header before
  decoding, and `limitInputPixels` is enforced while decoding. Animations
  have their own limits (`MediaRule.animation`, #478): 100 MP over all
  frames together, and at most 300 frames. Longer ones are cut at 300
  without a notice. A larger total is refused with a message, because one
  animation keeps a worker slot busy for as long as its pixels take.
- **Antivirus.** If `CLAMAV_HOST` is set, the original bytes are
  scanned with clamd before processing. Scanner errors retry the job; they
  never pass a file. The staging stack sets it to its `clamav` service, so
  scanning is on there (#102). A detection rejects the upload and alerts
  every global moderator (notification `MALWARE_BLOCKED`, with the
  signature and a link to the uploader's profile); repeats from the same
  account update that one unread alert instead of adding more. The health
  check reports clamd when it stops answering.
- **Isolation.** Parsing happens only in the worker, in its own
  container: non-root, read-only filesystem, no capabilities, CPU and memory
  limits, no inbound network (the tunnel can't reach it), and only the
  settings it uses (#449). Postgres,
  Redis and storage sit on internal networks with no internet access; see
  `deploy/docker-compose.yml` and docs/deployment.md.
- **Ownership.** Every service takes `userId` from the session. Another
  user's upload reports as "not found". An upload is attached once, through
  a conditional update inside the post's transaction.
- **Abuse limits.** 60 tickets per 10 minutes per user (Redis), at most
  30 unfinished uploads per user, and quotas (#102): 2 GB stored per user
  (processed renditions, `Media.storedBytes`, plus uploads in progress at
  their declared size), and 500 MB or 300 uploads per 24 hours. Only what
  others can see counts as stored: the photos of a deleted or removed post
  free their space at once (#455). The daily limits also count photos that
  were removed again. Set with
  `MEDIA_USER_STORAGE_MB`, `MEDIA_USER_DAILY_UPLOAD_MB` and
  `MEDIA_USER_DAILY_UPLOADS`; read on every ticket.
- **Blocked files (#102).** Global moderators block a file by its SHA-256,
  usually from an evidence record (`blockMediaHash`). The worker refuses
  that exact file before decoding it ("blocked by our security checks"),
  and copies already posted are hidden (access `ADMINS`, moved to the
  vault). An edited or re-encoded copy has a different hash, so this
  stops re-uploads, not lookalikes; perceptual matching (for example
  PhotoDNA for child-abuse material) needs an outside provider. There is
  no screen for it yet; it comes with the evidence screen.
- **Content-Security-Policy (#102).** Every page is served with a CSP
  built from the storage settings (`apps/web/src/lib/security-headers.ts`): images
  and video only from the app, `MEDIA_PUBLIC_BASE_URL`, the storage
  endpoint (signed vault links) and GitHub avatars; uploads (`connect-src`)
  only to the storage endpoint, or `*.amazonaws.com` without one; no
  frames, plugins or framing of the app; forms only to the app and GitHub
  sign-in. Also `nosniff`, `X-Frame-Options: DENY`, a strict referrer
  policy, a Permissions-Policy turning off camera, microphone and
  location, and HSTS in production. Scripts still allow inline code,
  which Next.js needs without per-request nonces; moving to nonces is a
  later step. A new image host (another OAuth provider, an embed) must be
  added there, or its images won't load.
- **Serving.** Renditions are written with `Content-Type: image/webp`,
  `Content-Disposition: inline` and immutable caching. In production, serve
  the media bucket from a CDN on a separate cookieless domain (for example
  `media.example.com`) with `X-Content-Type-Options: nosniff`. Then even a
  mistake in this pipeline can't run script on the app's origin.

## Storage layout

| Bucket | Keys | Access | Lifetime |
| --- | --- | --- | --- |
| `S3_UPLOAD_BUCKET` | `uploads/<userId>/<mediaId>` | private, PUT through presigned URL only | deleted after processing; bucket lifecycle expires leftovers after 1 day |
| `S3_MEDIA_BUCKET` | `posts/<mediaId>/{sm,md,lg}.webp`, `avatars/<mediaId>/…`, `banners/<mediaId>/…`; link previews under `links/<previewId>/<version>/{sm,md}.webp` | public GET, no listing | while the media is PUBLIC; a preview image until the preview is refreshed |
| `S3_VAULT_BUCKET` | same keys as the media bucket; data exports under `exports/<exportId>.zip` (#157) | private; 5-minute signed GET URLs after a permission check | hidden media and evidence until the retention period ends; exports for 7 days |

Renditions (`MEDIA_RULES`):

- Post photos: widths 640, 1280 and 2048, aspect ratio kept, never
  upscaled, animated GIF/WebP kept animated but made at most 1280 wide
  (every size encodes all frames again). Cards get `src` plus `srcset`.
  The app picks a file itself (`apps/mobile/src/lib/media.ts`, #431): the
  smallest first as a preview, then the one that fits the screen, and the
  largest only after zooming in.
- Avatar: 96, 256 and 512 square, smart crop.
- Banner: 960×320 and 1920×640, 3:1 crop.

## Removed media and evidence (#103)

Media of a removed post must never stay reachable by the public (think of a
photo that doxxes someone), must stay viewable by the people who handle it,
and must stay traceable for legal claims even after everything is deleted.

### Access levels

`Media.access` says who may see a processed upload. `Media.location` says
which bucket its renditions are in right now.

| Removal | `access` | Who can still see the photos |
| --- | --- | --- |
| none | `PUBLIC` | everyone, from the public media bucket |
| community moderator removes the post (or comment) | `MODERATORS` | that community's moderators with post permissions, and global moderators |
| global moderator removes it | `ADMINS` | global moderators only |
| author deletes their own post (or comment) | `ADMINS` | global moderators only |

`restrictMedia` (apps/web/src/lib/media/access.ts) sets this in the same transaction
as the removal and only ever raises it, so a weaker removal later can't
re-expose what a global moderator restricted. Post cards only load `PUBLIC`
media. The `relocate` job then moves the renditions from the public bucket
into the vault (copy, delete, then update `location`, so a crash just
repeats the move). The web app also queues a `relocate` job right after
the removal, so the public URL normally stops working within seconds.

Moderators see removed photos from the moderation panel (Posts → Removed →
"View photos"). `getRemovedPostMedia` checks their permission and returns
signed vault URLs that expire after 5 minutes. Photos at `ADMINS` level are
counted but not shown to community moderators.

### Evidence and retention

Deleting a Media row, by any path, fires a Postgres trigger in the same
transaction (migrations `20261211120000_media_deletion_outbox` and
`20261211130000_media_access_and_evidence`):

- **Media that was put to use** (attached to a post, or applied as an
  avatar or banner) becomes a `MediaEvidence` row: uploader, post or
  comment, access level at deletion, file hash and rendition keys. The
  `purge` job moves its renditions into the vault.
- **Media never put to use** (abandoned, failed or unused uploads) has its
  keys queued in the `MediaDeletion` outbox, and `purge` deletes the files.

This covers account deletion (`User` → `Media` cascade), deleted
communities, hard-deleted posts and comments, replaced avatars and banners,
and the cleanup job. A second trigger, on `User` delete, writes a
`DeletedAccount` row (id, username, email, name), so evidence of a deleted
account still says who uploaded it.

**Hidden photos, evidence and deleted-account records are kept for
`MEDIA_EVIDENCE_RETENTION_DAYS`** (default 3650, ten years). Then the `expire`
job erases them (#455). It reads the setting on every run, so changing it
applies to what is there already.

| Photo | The period starts |
| --- | --- |
| of a post or comment deleted by its author, or removed by a moderator | when it was hidden (`Media.restrictedAt`, set by a trigger); stricter hiding later doesn't restart it |
| of an account deleted together with its posts | when the deletion became final |
| of a deleted community | when the 30 days to restore it ended |
| hidden because its file was blocked | when the file was blocked |
| edited out of a post, or a replaced avatar or banner | when it was deleted (`MediaEvidence.deletedAt`), or hidden if that came first |
| hidden before the migration `20270118130000_media_restricted_at` | when that migration ran, because the real date wasn't stored |

Only the photo is erased: its post, comments and mod log stay, and moderators
no longer see "View photos". A photo stays past the period while:

- it is on legal hold itself (`setEvidenceLegalHold`), or its uploader, post
  or comment is (`LegalHold`, see [records.md](../legal/records.md));
- its post or comment has an open report, or, for avatars and banners, the
  profile has;
- its files haven't reached the vault yet.

It goes on the first daily run after that ends.

A deleted-account record says whose the things we keep are, so it stays past
the period while any of these exist for the account (#415):

- a legal hold on the account, or on one of its posts or comments;
- an activity record or a sign-in (see [records.md](../legal/records.md));
- photo evidence, or a hidden photo;
- a deleted or removed direct message whose text hasn't been erased yet.

It goes on the first daily run after the last one is gone. Posts, comments and
messages that people can still see don't keep it. Anything new that is kept
for legal reasons with only the user's id must be added to `dueAccountSql` in
`media-expiry.ts`.

**Before shortening the period**, look at what it would erase. This only reads:

```sh
pnpm media:expiry --days 365
```

On the server: `docker compose exec worker node --import tsx scripts/media-expiry.ts --days 365`.
Erased photos can't be brought back, except from a backup.

Wording for the privacy policy (#114), with the period from the lawyer (#132):

> When you delete a post or a photo, or a moderator removes it, nobody else
> can see the photo any more, except our moderators, who may need it to handle
> reports. We erase it [10 years] later. We keep it longer only while a legal
> request requires it, or while a report about it is waiting for a decision.

Global moderators look evidence up by uploader, post or
SHA-256 with `findMediaEvidence`, which returns signed vault URLs.

> The ten-year default and what is kept must be confirmed with legal counsel
> before release and described in the privacy policy. GDPR allows keeping
> data after an erasure request for legal claims, but only for a defined,
> justified period.

### Jobs

All are BullMQ job schedulers, upserted by every worker, except the ones "on
request". `data-export` has its own queue, `exports`, and the two push jobs
share `pushes`; the rest use `media`:

| Job | Every | Does |
| --- | --- | --- |
| `cleanup` | 1 h | deletes stale, never-used Media rows (table below) |
| `relocate` | 1 min, and on every removal | `relocateMedia`: moves renditions to the bucket their access level asks for. An item that fails is logged, marked with `moveFailedAt` and tried again after the others (#476) |
| `purge` | 1 min | `archiveEvidence` moves new evidence into the vault, then `purgeDeletedMedia` deletes queued objects, also when archiving failed. Evidence that fails is handled as in `relocate`; a file the storage didn't delete stays in the queue for the next run (#476) |
| `expire` | 24 h | `expireEvidence`: erases hidden photos, evidence and deleted-account records past the retention period, unless something still needs them (see Evidence and retention). At most 10,000 photos per run |
| `link-preview` | on request | `fetchLinkPreview`: fetches a link's page and image (see Link previews) |
| `link-preview-prune` | 24 h | `pruneUnusedLinkPreviews`: deletes previews no post uses that are untouched for 30 days, and queues their images for `purge` (see Link previews) |
| `data-export` | on request | `buildDataExport` (#157): writes a user's "Download your data" ZIP into the vault and emails them. Over `DATA_EXPORT_MAX_MB` or `DATA_EXPORT_TIMEOUT_MINUTES` it fails without retrying. Runs one at a time per worker, next to the other jobs (see Data exports) |
| `data-export-expire` | 1 h | `expireDataExports`: deletes export ZIPs past their 7 days, and any left by failed requests; fails requests stuck in PENDING whose job is gone, never ones still waiting |
| `account-deletion` | 24 h | `finalizeDueAccountDeletions` (#144): empties accounts past their 30-day grace period, writes `DeletedAccount` (which holds the username and the university address), deletes their badges, staff title, staff address and push tokens (#413), removes their content if they asked, and emails the old address. Finishes up to 100 accounts per run. Safe to run twice; a failed account doesn't take up one of those places and is retried on the next run |
| `deleted-communities` | 24 h | `hideDeletedCommunityPhotos` (#399): once a deleted community can't be restored any more (30 days), its photos are for global moderators only and leave the public bucket |
| `notifications-prune` | 24 h | `pruneOldNotifications` (#62): deletes notifications older than `NOTIFICATION_RETENTION_DAYS` (90 by default), except unread report alerts. `expireOldInvites` (#459): closes community invites nobody answered within 30 days, or within that period if it is shorter |
| `event-notify` | on request | `notifyEventMembers` (#204): tells a new event's community members, 1,000 per insert. Safe to retry: members already notified are skipped. If the queue is down, `createEvent` runs it in the request instead |
| `push-send` | 10 s, only with `PUSH_NOTIFICATIONS=expo` | `sendPendingPushes` (#273, #391): pushes what each phone hasn't been told about yet (see Push notifications) |
| `push-receipts` | on request, 15 min after a push | `checkPushReceipts` (#391): asks Expo what Google and Apple answered, deletes tokens that no longer work and logs other errors |
| `reconcile` | 24 h | `reconcileMediaStorage`: deletes objects older than 24 h with no owner: uploads and public renditions without a Media row, vault objects without a Media or evidence row. Hidden media and evidence that still have a public file go back to `relocate` and `purge`, which copy the file to the vault before deleting it (#476). Keys not in the `keys.ts` layout are never touched |

`reconcile` is the safety net for objects that never got an outbox entry
(a crash between writing a rendition and saving its row, manual database
edits). It lists whole buckets, which is fine into the millions of objects.
Past that, switch it to S3 Inventory reports instead of listing.

### Cleanup

`cleanupMedia` removes uploads that were never put to use:

| State | Removed after |
| --- | --- |
| PENDING (ticket never completed) | 1 h |
| PROCESSING (stuck past retries) | 2 h |
| FAILED | 1 h (kept briefly so the client can show the reason) |
| READY but never attached or applied | 24 h |

Replacing an avatar or banner deletes the previous row right away. It
becomes evidence like any other media that was in use.

## Link previews (#104)

A link embed shows the page's title, site name and image. Previews are
cached per URL in `LinkPreview` and shared by every post with that link
(`Post.linkPreviewId`).

```
composer types a link ──▶ requestLinkPreviewAction (30 per 10 min per user)
                            ensureLinkPreview: row per URL, claim, enqueue
media worker "link-preview" ─▶ safeFetch(page) → parseLinkMetadata
                               safeFetch(og:image) → processImage → links/…
composer polls getLinkPreviewAction ──▶ card preview; "Remove preview" sends preview: false
createPost(link) ──▶ attaches the same row (never waits for it)
```

- **Only the worker fetches.** The web app never opens a user-given URL.
- **SSRF guard (`safe-fetch.ts`)**: http(s) on ports 80/443 only, no
  credentials, no `localhost`/`.local`/`.internal` names. Every address a
  host resolves to must be public (private, loopback, link-local and cloud
  metadata `169.254.169.254`, CGNAT, multicast, documentation, NAT64, 6to4,
  Teredo and IPv4-mapped forms are refused). The check runs inside the
  socket's DNS lookup, so the checked address is the one connected to (no
  DNS rebinding). Redirects are followed by hand, at most 3, each hop
  checked again. 5 s per page (8 s per image), 512 KB of HTML (only the
  head is read), 5 MB per image, sizes counted after decompression. The
  connection is closed when the fetch ends, however it ends.
- **The page's image is never shown directly.** It is downloaded through
  the same guard and re-encoded to WebP like a photo
  (`LINK_PREVIEW_IMAGE_RULE`), so readers' browsers never contact the
  linked site and nothing in the file survives.
- **One pass over the page** (`link-metadata.ts`): `htmlparser2` reads it
  once and stops at the end of the head. Together with the size limit and a
  cap on open elements, this bounds the work for any page. Broken HTML is
  read as browsers read it: text after an unclosed comment is ignored, and
  the first of a repeated attribute counts.
- **Text is cleaned**: entities decoded once (by the parser), control and
  bidi-override characters removed, lengths capped (title 200, description
  300, site 80).
- **Lifecycle**: PENDING → READY (a page with a title or an image) or
  FAILED (user-safe reason). READY is refreshed after 7 days, keeping the
  old preview until the new one is in (a failed refresh keeps it); FAILED
  is retried after 1 hour; a PENDING row whose job was lost is queued again
  after 2 minutes. Concurrent requests for a URL queue one fetch.
- Cards show only READY previews; until then the plain link row shows.

- **Pruning**: once a day, previews that no post uses and that haven't
  been touched for 30 days are deleted, at most 500 per run, and their
  images go to the `MediaDeletion` outbox in the same transaction. A post
  stops using a preview when its link is edited away or its author deletes
  it; posts removed by a moderator keep theirs, so moderators still see
  what was posted. `updatedAt` stands in for "last used": asking for a
  preview older than its 7-day refresh bumps it, so a preview someone is
  linking to now is never pruned. A fetch that finishes after its row was
  pruned deletes the image it wrote.

- **Moderation** (`services/moderation.ts`):
  - *One post*: a moderator with "manage posts" can hide a post's preview
    (`setPostLinkPreviewHidden`, `Post.linkPreviewHiddenByMod`). The post
    shows the plain link; other posts with the link keep theirs. While it
    is hidden the author's edits can't turn it back on (the composer says a
    moderator hid it). Showing it again attaches the URL's preview. Both
    are logged (`HIDE_LINK_PREVIEW`, `SHOW_LINK_PREVIEW`).
  - *Every post*: a global moderator can remove a preview's image
    (`removeLinkPreviewImage`). Every post with the link keeps its title and
    loses the image. The image becomes `MediaEvidence` (purpose
    `LINK_PREVIEW`, access `ADMINS`, `caption` = the URL, the post's author
    as `userId`), so `purge` moves it into the vault like other removed
    media. `LinkPreview.imageRemovedAt` stops every later refresh from
    fetching an image, and pruning keeps such rows, so a new post with the
    link can't bring it back. Logged as `REMOVE_LINK_PREVIEW_IMAGE` with no
    community.
  - A harmful link itself (phishing and the like) is handled by removing the
    post.

## Data exports (#157, #390)

- **On disk, not in memory.** The ZIP is built in `DATA_EXPORT_DIR`: the
  `exports` volume in Docker, the system temp folder elsewhere.
- **Nothing stays behind.** The file loses its name as soon as it is opened
  (`temp-file.ts`), so the system frees it when the worker closes it or stops.
  The folder always looks empty; `df` shows the space in use, `du` doesn't.
- **Own queue.** One export runs at a time per worker, so exports wait for each
  other and never take a slot from uploads or moderation.
- **Always ready or failed.** An export starts over when its worker stops, up
  to twice. After that, or after three errors, the request is marked failed and
  its uploaded ZIP, if any, is deleted.

## Push notifications (#273, #391)

- **Own queue, one run at a time**, however many workers there are (the queue's
  global concurrency is 1). Two runs at once would send the same pushes, and a
  long run takes no slot from uploads.
- **Quick.** One query loads 1,000 phones; they are sent and marked before the
  next 1,000. Three requests of 100 pushes run at a time, at most 500 pushes a
  second (Expo allows 600). Each run with something to do logs its number of
  phones and its time.
- **None skipped.** A run leaves notifications from the last 5 seconds
  (`PUSH_SETTLE_MS`) to the next one, because a notification can be saved a
  moment after the time it carries. So a push takes up to about 15 seconds.

| Expo's answer | What happens |
| --- | --- |
| No connection, 429 or 5xx (except 504) | The run ends; the next one tries again, until the notification is an hour old |
| Timeout (30 s), 504, lost connection, unreadable | One more try. If that fails too, the phones count as pushed and the run ends |
| Another refused request | Logged; the other phones go on, and the next run tries it again |
| `DeviceNotRegistered` | The token is deleted, unless the phone has registered again |
| `InvalidCredentials`, `MismatchSenderId` | Logged as `ERROR`, not tried again: fix the push credentials in the Expo project |

A worker that stops ends its run after the current requests. If it is killed
between sending and marking, up to 300 phones can get a repeat, which replaces
the first copy where the phone allows it.

**Deploys and rollbacks.** Up to 0.3.5 `push-send` was scheduled on the `media`
queue. Every worker removes that schedule when it starts. After a rollback the
old version schedules it there again and doesn't read `pushes`, so only one
schedule ever sends.

## Scaling notes

- The web app does only small JSON work per upload. Bandwidth goes
  browser → store and store → CDN.
- Workers are stateless: they share nothing but Redis, Postgres and the
  store, and every job is safe to run twice. On one server, run more with
  `docker compose up -d --scale worker=2`; on another server, start the
  worker image there (reaching Postgres, Redis and the store) with
  `DEPLOY_ENV` and the settings the worker needs, not the whole `.env`: the
  ones listed for `worker` in `deploy/docker-compose.yml`, with the same
  values. Tune `MEDIA_WORKER_CONCURRENCY` (jobs per worker) and
  `MEDIA_SHARP_THREADS` per core count; the scheduled jobs are registered
  once in Redis, so extra workers don't run them twice.
- Rendition keys are unique per upload and immutable, so the CDN caches
  them for a long time. Hiding or deleting media removes it from the public
  bucket, and every such removal (`deleteObjects` on the media bucket: the
  `relocate`, evidence and purge jobs) also purges those URLs from
  Cloudflare when `CLOUDFLARE_ZONE_ID` and `CLOUDFLARE_PURGE_TOKEN` are set
  (`src/lib/media/cdn.ts`; purge by URL is free on every plan, 100 URLs per
  request). Without them, or if a purge fails (it's logged, not retried),
  a cached copy stays reachable until it expires.
- Status polling is batched per tab and backs off from 0.8 s to 4 s.

## When Redis is down (#448)

Requests don't wait for Redis. They go through `withMediaQueue` in
`src/lib/media/queue.ts`, which waits up to 2 seconds for a connection and
1.5 seconds per command (`FAIL_FAST_REDIS`), then fails so that the caller
can use its fallback:

| Action | Without Redis |
|---|---|
| Finish an upload | Goes back to `PENDING` and the person is asked to try again |
| Create an event | Works; members are notified in the request, which is slower for big communities |
| Request a data export | The request is removed and the person is asked to try again |
| Hide media | Not queued; the worker's one-minute sweep moves the files |
| Fetch a link preview | Queued when Redis is back, unless the web app restarts first |
| Rate limits, live updates | Each server process works on its own |

An outage is logged once when it starts ("The job queue is unreachable")
and once when it ends. No restart is needed afterwards. `mediaQueue()` and
`redisConnection()` wait for Redis as long as it takes. They are for the
worker and for jobs that no request waits for, such as link previews.

## Health and alerts (#102)

`getMediaHealth` checks that the pipeline keeps up: storage answers within
3 seconds (#450), a worker is
connected to each queue, no job or push run has waited over 5 minutes
(exports may), at most 50 jobs failed recently (BullMQ keeps failures for 24
hours; failed push runs don't count, since the next run tries again), no
email has waited over 5 minutes and fewer than 10 were given up on within the
last hour (#452; emails held back by the daily limit don't count), no upload has been
processing for 15 minutes, and nothing has waited over 30 minutes for
deletion or for its move into the vault, and no hidden media is still in
the public bucket, and no item's last move between the buckets failed
(#476). Each failed check is one line in `problems`.

`backlog.failedMoves` tells a bad file from a slow worker: it counts the
items whose last move failed. The worker's log has their ids and the reason,
and they are the rows with `moveFailedAt` set. They are tried again every
minute and never deleted automatically, since that would lose evidence: a
file that can never be copied needs a person to decide.

- `GET /api/health/media` with `Authorization: Bearer $MEDIA_HEALTH_TOKEN`
  answers 200 or 503 with the details. Point an uptime monitor at it;
  the monitor does the alerting. Without the variable the endpoint
  answers 404, as it does for a wrong token.
- `GET /api/health/jobs`, with the same token, answers 503 when a repeating
  job (`lib/job-schedules.ts`) hasn't succeeded for about two of its
  intervals (#453). How to connect both: "Monitoring" in
  [deployment.md](../deployment.md#monitoring).
- `pnpm media:health` prints the media answer and exits 1 on problems, for
  cron or a quick look.

## Not done yet (sub-issues of #31)

- #101 Video: ffprobe validation, ffmpeg transcode to H.264/AAC MP4 (or HLS),
  poster frame, duration limit, in a sandboxed worker.
- #104 is done: captions, full-screen viewer, reordering, retry and link
  previews. Follow-ups: moderators removing a preview image, and pruning
  previews no post uses.
- #103 is done apart from a screen for global moderators to search
  evidence and set legal holds (the services exist), and auditing who
  viewed evidence.
- #102: quotas, the hash blocklist, security headers with a CSP, the
  health check, worker hardening, network split, ClamAV with alerts and
  CDN purge are done. Left, on the server: the Cloudflare purge token, a
  Cloudflare rule adding `X-Content-Type-Options: nosniff` on the media
  domain, and pointing an uptime monitor at the health endpoint. Later:
  nonce-based scripts in the CSP, perceptual image matching.
