import { LinkPreviewStatus, MediaBucket, Prisma } from "@/generated/prisma/client";
import type { LinkPreviewState } from "@aresocial/shared/api";
import { prisma } from "@/lib/prisma";
import { isMediaConfigured, publicMediaUrl } from "@/lib/media/config";
import { displayVariant, variantKeys } from "@/lib/media/keys";
import { LINK_PREVIEW_IMAGE_RULE } from "@aresocial/shared/validations/media";
import type { LinkPreview } from "@aresocial/shared/posts";

/*
 * Link preview rows (#104), shared by every post that embeds the same URL.
 * Prisma only: the post service imports this, and must not load Redis or
 * S3. The fetch itself runs in the media worker (link-preview-fetcher.ts).
 *
 * Lifecycle: PENDING → READY (page fetched; image optional) or FAILED.
 * A READY preview is refetched after a week, keeping the old one until the
 * new one is in; a FAILED one is retried after an hour; a PENDING one whose
 * job was lost is queued again after two minutes.
 */

export const LINK_PREVIEW_TTL = {
  readyMs: 7 * 24 * 60 * 60 * 1000,
  failedMs: 60 * 60 * 1000,
  pendingMs: 2 * 60 * 1000,
} as const;

export const linkPreviewSelect = {
  id: true,
  status: true,
  title: true,
  siteName: true,
  imageVariants: true,
  fetchedAt: true,
  updatedAt: true,
} satisfies Prisma.LinkPreviewSelect;

type Row = Prisma.LinkPreviewGetPayload<{ select: typeof linkPreviewSelect }>;

// Shared with the app, which polls `/api/v1/link-previews` (#180).
export type { LinkPreviewState } from "@aresocial/shared/api";

/** What readers see: only READY previews, image through the public bucket. */
export function toLinkPreview(row: Pick<Row, "status" | "title" | "siteName" | "imageVariants"> | null): LinkPreview | null {
  if (!row || row.status !== LinkPreviewStatus.READY) return null;
  const variant = displayVariant(LINK_PREVIEW_IMAGE_RULE, row.imageVariants);
  return { imageUrl: variant ? publicMediaUrl(variant.key) : null, title: row.title, siteName: row.siteName };
}

export function toLinkPreviewState(row: Row): LinkPreviewState {
  return {
    id: row.id,
    status: row.status === LinkPreviewStatus.READY ? "ready" : row.status === LinkPreviewStatus.FAILED ? "failed" : "pending",
    preview: toLinkPreview(row),
  };
}

/** Queues a fetch in the worker. Loaded lazily so this module stays Prisma-only. */
function queueFetch(previewId: string) {
  if (!isMediaConfigured()) return;
  void import("@/lib/media/queue")
    .then((queue) => queue.enqueueLinkPreview(previewId))
    .catch((error) => console.error("enqueueLinkPreview failed", error));
}

/**
 * Finds or creates the preview row for a normalized URL and queues a fetch
 * when it is new or stale. Concurrent callers queue at most one fetch.
 */
export async function ensureLinkPreview(url: string): Promise<Row> {
  let row = await prisma.linkPreview.findUnique({ where: { url }, select: linkPreviewSelect });
  if (!row) {
    try {
      row = await prisma.linkPreview.create({ data: { url }, select: linkPreviewSelect });
      queueFetch(row.id);
      return row;
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
      row = await prisma.linkPreview.findUniqueOrThrow({ where: { url }, select: linkPreviewSelect });
    }
  }

  const now = Date.now();
  const before = (ms: number) => new Date(now - ms);
  let claim: Prisma.LinkPreviewWhereInput | null = null;
  let data: Prisma.LinkPreviewUpdateManyMutationInput = {};
  if (row.status === LinkPreviewStatus.PENDING && row.updatedAt < before(LINK_PREVIEW_TTL.pendingMs)) {
    claim = { status: LinkPreviewStatus.PENDING, updatedAt: row.updatedAt };
    data = { status: LinkPreviewStatus.PENDING }; // bumps updatedAt
  } else if (row.status === LinkPreviewStatus.FAILED && (row.fetchedAt ?? row.updatedAt) < before(LINK_PREVIEW_TTL.failedMs)) {
    claim = { status: LinkPreviewStatus.FAILED, updatedAt: row.updatedAt };
    data = { status: LinkPreviewStatus.PENDING };
  } else if (row.status === LinkPreviewStatus.READY && (row.fetchedAt ?? row.updatedAt) < before(LINK_PREVIEW_TTL.readyMs)) {
    // Stays READY (old preview keeps showing); fetchedAt marks the claim.
    claim = { status: LinkPreviewStatus.READY, updatedAt: row.updatedAt };
    data = { fetchedAt: new Date(now) };
  }
  if (claim) {
    const { count } = await prisma.linkPreview.updateMany({ where: { id: row.id, ...claim }, data });
    if (count === 1) queueFetch(row.id);
    row = await prisma.linkPreview.findUniqueOrThrow({ where: { id: row.id }, select: linkPreviewSelect });
  }
  return row;
}

export async function findLinkPreview(id: string): Promise<Row | null> {
  return prisma.linkPreview.findUnique({ where: { id }, select: linkPreviewSelect });
}

/** How long a preview no live post links to is kept before it is pruned. */
export const LINK_PREVIEW_UNUSED_MS = 30 * 24 * 60 * 60 * 1000;
const PRUNE_BATCH = 500;

/**
 * Deletes previews that no post uses any more (#104), with their images.
 * A post uses a preview until its author deletes it: posts removed by a
 * moderator keep theirs for review. A preview is only pruned once it has
 * also been untouched for LINK_PREVIEW_UNUSED_MS. `updatedAt` stands in for
 * "last used": a composer or post asking for a preview older than its
 * 7-day refresh bumps it, so a preview someone is linking to right now is
 * never older than that. Images go to the MediaDeletion outbox in the same
 * transaction as the row delete, so `purge` deletes them. Bounded per run.
 * A preview whose image a global moderator removed is kept, so the image
 * can't come back with a new row for the same link.
 */
export async function pruneUnusedLinkPreviews(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - LINK_PREVIEW_UNUSED_MS);
  return prisma.$transaction(async (tx) => {
    // Checked again in the DELETE, so a post that picks the preview up meanwhile keeps it.
    const deleted = await tx.$queryRaw<{ imageVariants: Prisma.JsonValue }[]>`
      DELETE FROM "LinkPreview" lp
      WHERE lp.id IN (
        SELECT id FROM "LinkPreview" p
        WHERE p."updatedAt" < ${cutoff}
          AND p."imageRemovedAt" IS NULL
          AND NOT EXISTS (SELECT 1 FROM "Post" WHERE "linkPreviewId" = p.id AND NOT "isDeleted")
        ORDER BY p."updatedAt"
        LIMIT ${PRUNE_BATCH}
        FOR UPDATE SKIP LOCKED
      )
      AND lp."updatedAt" < ${cutoff}
      AND NOT EXISTS (SELECT 1 FROM "Post" WHERE "linkPreviewId" = lp.id AND NOT "isDeleted")
      RETURNING lp."imageVariants"`;
    const keys = deleted.flatMap((row) => variantKeys(row.imageVariants));
    if (keys.length) {
      await tx.mediaDeletion.createMany({
        data: keys.map((key) => ({ bucket: MediaBucket.MEDIA, key })),
        skipDuplicates: true,
      });
    }
    return deleted.length;
  });
}
