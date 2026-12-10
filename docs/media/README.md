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
createPost(uploadIds) ────▶ attach READY uploads in a transaction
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
| Bucket setup | `scripts/media-setup.ts` |

## Running it locally

1. Run any S3-compatible server in Docker on WSL and publish its API port
   (the examples assume `localhost:8333`). Create an access key for the app.
2. Fill the `S3_*` and `MEDIA_PUBLIC_BASE_URL` variables in `.env` (see
   `.env.example`).
3. `npm run media:setup` creates both buckets, the upload bucket's CORS rule
   and 1-day expiry, and public read on the media bucket. It prints `skip`
   for anything your server doesn't support. Set those by hand.
4. `npx prisma migrate dev` applies the `media_uploads` migration.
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
| `S3_MEDIA_BUCKET` | `posts/<mediaId>/{sm,md,lg}.webp`, `avatars/<mediaId>/…`, `banners/<mediaId>/…` | public GET, no listing | until its Media row is deleted (see Storage lifecycle) |

Renditions (`MEDIA_RULES`):

- Post photos: widths 640, 1280 and 2048, aspect ratio kept, never
  upscaled, animated GIF/WebP kept animated. Cards get `src` plus `srcset`.
- Avatar: 96, 256 and 512 square, smart crop.
- Banner: 960×320 and 1920×640, 3:1 crop.

## Storage lifecycle (#103)

Code never deletes storage objects next to a row delete. Instead a Postgres
trigger on `Media` (`AFTER DELETE`, migration
`20261211120000_media_deletion_outbox`) writes the row's `sourceKey` and
every rendition key into the `MediaDeletion` outbox, in the same
transaction as the delete. It fires however the row goes away:

- account deletion (`User` → `Media` cascade), for GDPR erasure;
- a hard-deleted post or comment, or a deleted community (cascades);
- a replaced avatar or banner (`applyProfileImages`);
- the cleanup job below.

So a rolled-back delete queues nothing, and a committed one can't forget
its files. Soft-deleted posts (`isDeleted`) and posts removed by moderators
keep their Media rows, so their media stays.

The worker runs three schedules (BullMQ job schedulers, upserted by every
worker):

| Job | Every | Does |
| --- | --- | --- |
| `cleanup` | 1 h | deletes stale Media rows (table below); the trigger queues their objects |
| `purge` | 5 min | `purgeDeletedMedia`: deletes queued objects, then their outbox rows. A storage error leaves the rows for the next run |
| `reconcile` | 24 h | `reconcileMediaStorage`: lists both buckets and deletes objects whose Media row no longer exists and that are older than 24 h. Keys not in the `keys.ts` layout are never touched |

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

Replacing an avatar or banner deletes the previous row right away. Its
objects go within the next `purge` run.

## Scaling notes

- The web app does only small JSON work per upload. Bandwidth goes
  browser → store and store → CDN.
- Workers are stateless. Add processes or machines to scale, and tune
  `MEDIA_WORKER_CONCURRENCY` and `MEDIA_SHARP_THREADS` per core count.
- Rendition keys are unique per upload and immutable, so the CDN caches them
  forever and nothing ever needs invalidating.
- Status polling is batched per tab and backs off from 0.8 s to 4 s.

## Not done yet (sub-issues of #31)

- #101 Video: ffprobe validation, ffmpeg transcode to H.264/AAC MP4 (or HLS),
  poster frame, duration limit, in a sandboxed worker.
- #104 Alt text, reordering and retry in the composer; link-embed previews
  (fetching OG images safely, with SSRF protection).
- #103 What happens to the media of posts removed by moderators is still
  undecided (it is kept today). The storage lifecycle above is done.
- #102 Production rollout: CDN domain, `nosniff` response headers, worker
  container hardening, per-user storage quota, and a hash blocklist for
  known-bad images.
