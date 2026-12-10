# Media uploads (#31, #100)

How user files get from a browser into a post, an avatar or a banner, and why
each step exists. Images are live. Video uses the same pipeline once its
processor lands (a follow-up sub-issue).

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
| Limits, types, renditions (shared client/server) | `src/lib/validations/media.ts` (`MEDIA_RULES`) |
| Env config, retention windows | `src/lib/media/config.ts` |
| S3 calls (presign, head, read, write, delete) | `src/lib/media/storage.ts` |
| Object key layout | `src/lib/media/keys.ts` |
| Ticket / complete / status / profile images / cleanup | `src/lib/services/media.ts` |
| Server actions | `src/actions/media.ts` |
| Image validation + re-encoding (pure) | `src/lib/media/process-image.ts` |
| Worker job (storage + DB around it) | `src/lib/media/processor.ts` |
| Worker process | `src/workers/media-worker.ts` |
| Browser upload + batched poller | `src/lib/media/upload-client.ts`, `src/hooks/use-media-uploads.ts` |
| Composer photo grid (reorder, captions, retry) | `src/components/post/media/media-draft-editor.tsx`, `src/hooks/use-sortable.ts` |
| Reader carousel + full-screen viewer | `src/components/post/media/post-media.tsx`, `src/components/post/media/photo-lightbox.tsx` |

In the composer, photos are reordered by dragging their numbered handle
(Pointer Events, so it works with touch) or with the arrow keys on it. The
T badge opens a caption field (`MEDIA_LIMITS.captionMax`, 180 characters),
shown under that photo on the card and in the viewer. A failed upload
shows Retry, which uploads the same file again in the same place.

Clicking a photo opens the full-screen viewer (a Radix dialog, always dark):
author at the top; caption, votes and comments at the bottom; swipe,
arrows or arrow keys to move; tap the photo to hide the controls; tap
anywhere outside the photo and controls (or press Escape) to close. Votes
there use the card's own vote state, so both stay in step. Guests are
sent to the sign-in prompt after the viewer closes.

`Media.altText` is still in the schema but unused by the composer (the
removal-evidence trigger from #103 copies it). Captions are not yet copied
into `MediaEvidence`; add that when the evidence screen is built.
| Bucket setup | `scripts/media-setup.ts` |

## Running it locally

1. Run any S3-compatible server in Docker on WSL and publish its API port
   (the examples assume `localhost:8333`). Create an access key for the app.
2. Fill the `S3_*` and `MEDIA_PUBLIC_BASE_URL` variables in `.env` (see
   `.env.example`).
3. `npm run media:setup` creates the three buckets, the upload bucket's CORS
   rule and 1-day expiry, and public read on the media bucket. It prints `skip`
   for anything your server doesn't support. Set those by hand.
4. `npx prisma migrate dev` applies the media migrations.
5. Run `npm run dev` and `npm run worker:media` side by side. Redis must be
   running, because the queue lives there.

If uploads stay on "Processing", the worker isn't running or can't reach Redis.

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
  decoding, `limitInputPixels` is enforced while decoding, and animations
  are capped at 300 frames and 400 MP in total.
- **Optional antivirus.** If `CLAMAV_HOST` is set, the original bytes are
  scanned with clamd before processing. Scanner errors retry the job; they
  never pass a file.
- **Isolation.** Parsing happens only in the worker. In production, run it
  in its own container: no inbound network, a non-root user, a read-only
  filesystem, and CPU and memory limits.
- **Ownership.** Every service takes `userId` from the session. Another
  user's upload reports as "not found". An upload is attached once, through
  a conditional update inside the post's transaction.
- **Abuse limits.** 60 tickets per 10 minutes per user (Redis) and at most
  30 unfinished uploads per user.
- **Serving.** Renditions are written with `Content-Type: image/webp`,
  `Content-Disposition: inline` and immutable caching. In production, serve
  the media bucket from a CDN on a separate cookieless domain (for example
  `media.example.com`) with `X-Content-Type-Options: nosniff`. Then even a
  mistake in this pipeline can't run script on the app's origin.

## Storage layout

| Bucket | Keys | Access | Lifetime |
| --- | --- | --- | --- |
| `S3_UPLOAD_BUCKET` | `uploads/<userId>/<mediaId>` | private, PUT through presigned URL only | deleted after processing; bucket lifecycle expires leftovers after 1 day |
| `S3_MEDIA_BUCKET` | `posts/<mediaId>/{sm,md,lg}.webp`, `avatars/<mediaId>/…`, `banners/<mediaId>/…` | public GET, no listing | while the media is PUBLIC |
| `S3_VAULT_BUCKET` | same keys as the media bucket | private; 5-minute signed GET URLs after a permission check | hidden media while its row exists; evidence until the retention period ends |

Renditions (`MEDIA_RULES`):

- Post photos: widths 640, 1280 and 2048, aspect ratio kept, never
  upscaled, animated GIF/WebP kept animated. Cards get `src` plus `srcset`.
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

`restrictMedia` (src/lib/media/access.ts) sets this in the same transaction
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

Evidence and deleted-account records are kept for
`MEDIA_EVIDENCE_RETENTION_DAYS` (default 3650, ten years). The `expire` job
reads the setting on every run, so changing it applies to existing
evidence. Global moderators can put evidence on legal hold
(`setEvidenceLegalHold`, a reason is required), and held evidence never
expires. A deleted-account record stays while any evidence from that
account is kept. Global moderators look evidence up by uploader, post or
SHA-256 with `findMediaEvidence`, which returns signed vault URLs.

> The ten-year default and what is kept must be confirmed with legal counsel
> before release and described in the privacy policy. GDPR allows keeping
> data after an erasure request for legal claims, but only for a defined,
> justified period.

### Jobs

All are BullMQ job schedulers, upserted by every worker:

| Job | Every | Does |
| --- | --- | --- |
| `cleanup` | 1 h | deletes stale, never-used Media rows (table below) |
| `relocate` | 1 min, and on every removal | `relocateMedia`: moves renditions to the bucket their access level asks for |
| `purge` | 1 min | `archiveEvidence` moves new evidence into the vault, then `purgeDeletedMedia` deletes queued objects. A storage error leaves the queue for the next run |
| `expire` | 24 h | `expireEvidence`: erases evidence and deleted-account records past the retention period, unless on legal hold |
| `reconcile` | 24 h | `reconcileMediaStorage`: deletes objects older than 24 h with no owner: uploads and public renditions without a Media row, vault objects without a Media or evidence row. Keys not in the `keys.ts` layout are never touched |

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

## Scaling notes

- The web app does only small JSON work per upload. Bandwidth goes
  browser → store and store → CDN.
- Workers are stateless. Add processes or machines to scale, and tune
  `MEDIA_WORKER_CONCURRENCY` and `MEDIA_SHARP_THREADS` per core count.
- Rendition keys are unique per upload and immutable, so the CDN can cache
  them for a long time. **But** hiding media only removes it from the
  bucket: once a CDN is in front (#102), the `relocate` job must also purge
  those keys from the CDN, or the cached copy stays reachable until it
  expires.
- Status polling is batched per tab and backs off from 0.8 s to 4 s.

## Not done yet (sub-issues of #31)

- #101 Video: ffprobe validation, ffmpeg transcode to H.264/AAC MP4 (or HLS),
  poster frame, duration limit, in a sandboxed worker.
- #104 Link-embed previews: fetching OpenGraph data and images safely, with
  SSRF protection (captions, full-screen viewer, reordering and retry are done).
- #103 is done apart from a screen for global moderators to search
  evidence and set legal holds (the services exist), and auditing who
  viewed evidence.
- #102 Production rollout: CDN domain (with purge on `relocate`, see
  Scaling notes), `nosniff` response headers, worker
  container hardening, per-user storage quota, and a hash blocklist for
  known-bad images.
