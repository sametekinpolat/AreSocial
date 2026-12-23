import { LinkPreviewStatus, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { safeFetch, SafeFetchError, type SafeFetchOptions } from "@/lib/media/safe-fetch";
import { decodeHtml, LINK_HTML_MAX_BYTES, parseLinkMetadata } from "@/lib/media/link-metadata";
import { MediaRejectedError, processImage } from "@/lib/media/process-image";
import { deleteRenditions, putRendition } from "@/lib/media/storage";
import { linkPreviewKey, variantKeys, type MediaVariants } from "@/lib/media/keys";
import { LINK_PREVIEW_IMAGE_RULE } from "@aresocial/shared/validations/media";

/*
 * Media worker job "link-preview" (#104): fetch the page through the SSRF
 * guard, read its metadata, download its preview image through the same
 * guard, re-encode it like a photo and store the renditions. The page's
 * own image URL is never shown to readers.
 *
 * A page without a usable image still gets a READY preview (title and site
 * only). Failures are user-safe text in failureReason. Refreshing a READY
 * preview that then fails keeps the old preview.
 */

export type LinkPreviewDeps = {
  /** Tests: reach a local server. */
  fetchOptions?: Pick<SafeFetchOptions, "isAllowedAddress" | "allowedPorts">;
};

const XHTML_TYPE = "application/xhtml+xml";
const PAGE_TYPES = ["text/html", XHTML_TYPE] as const;

export async function fetchLinkPreview(previewId: string, deps: LinkPreviewDeps = {}): Promise<"ready" | "failed" | "skipped"> {
  const row = await prisma.linkPreview.findUnique({
    where: { id: previewId },
    select: { id: true, url: true, status: true, imageVariants: true, imageRemovedAt: true },
  });
  if (!row) return "skipped";
  const wasReady = row.status === LinkPreviewStatus.READY;

  let page;
  try {
    const res = await safeFetch(row.url, {
      ...deps.fetchOptions,
      accept: PAGE_TYPES,
      maxBytes: LINK_HTML_MAX_BYTES,
      truncate: true,
      timeoutMs: 5_000,
      maxRedirects: 3,
    });
    page = parseLinkMetadata(decodeHtml(res.body, res.charset), res.url, { xhtml: res.contentType === XHTML_TYPE });
  } catch (error) {
    if (!(error instanceof SafeFetchError)) throw error; // retried by the queue
    return markFailed(row.id, wasReady, error.message);
  }

  const written: string[] = [];
  let variants: MediaVariants | null = null;
  // A global moderator removed this link's image (#104): never fetch it again.
  if (page.imageUrl && !row.imageRemovedAt) {
    try {
      const image = await safeFetch(page.imageUrl, {
        ...deps.fetchOptions,
        accept: ["image/*"],
        maxBytes: LINK_PREVIEW_IMAGE_RULE.maxBytes,
        timeoutMs: 8_000,
        maxRedirects: 3,
      });
      const processed = await processImage(LINK_PREVIEW_IMAGE_RULE, image.body);
      const version = Date.now().toString(36);
      variants = {};
      for (const r of processed.renditions) {
        const key = linkPreviewKey(row.id, version, r.name, r.ext);
        await putRendition(key, r.body, r.mime);
        written.push(key);
        variants[r.name] = { key, width: r.width, height: r.height, bytes: r.body.byteLength, mime: r.mime };
      }
    } catch (error) {
      // No image is fine; storage outages are not (retry).
      if (!(error instanceof SafeFetchError || error instanceof MediaRejectedError)) {
        await deleteRenditions(written).catch(() => {});
        throw error;
      }
      variants = null;
    }
  }

  if (!page.title && !variants) {
    await deleteRenditions(written).catch(() => {});
    return markFailed(row.id, wasReady, "The page has no preview.");
  }

  const text = { status: LinkPreviewStatus.READY, title: page.title, description: page.description, siteName: page.siteName };
  const save = (withImage: boolean) =>
    prisma.linkPreview.updateMany({
      // An image removed by a global moderator (#104) must not come back.
      where: withImage ? { id: row.id, imageRemovedAt: null } : { id: row.id },
      data: {
        ...text,
        ...(withImage ? { imageVariants: variants ? (variants as Prisma.InputJsonValue) : Prisma.DbNull } : {}),
        failureReason: null,
        fetchedAt: new Date(),
      },
    });
  let { count } = await save(!row.imageRemovedAt);
  let removedMeanwhile = false;
  if (count === 0 && !row.imageRemovedAt) {
    ({ count } = await save(false));
    removedMeanwhile = count > 0;
  }
  if (count === 0) {
    // Pruned while fetching (pruneUnusedLinkPreviews): nothing points at the new image.
    await deleteRenditions(written).catch(() => {});
    return "skipped";
  }
  if (removedMeanwhile) {
    // The image read above is evidence now; only drop what this run wrote.
    await deleteRenditions(written).catch(() => {});
    return "ready";
  }
  // The old image is replaced by a new versioned key.
  const old = variantKeys(row.imageVariants).filter((k) => !written.includes(k));
  if (old.length) await deleteRenditions(old).catch((error) => console.error(`link preview ${row.id}: old image delete failed`, error));
  return "ready";
}

async function markFailed(id: string, wasReady: boolean, reason: string) {
  await prisma.linkPreview.update({
    where: { id },
    // A refresh that fails keeps the preview readers already see.
    data: wasReady ? { fetchedAt: new Date() } : { status: LinkPreviewStatus.FAILED, failureReason: reason, fetchedAt: new Date() },
  });
  return "failed" as const;
}

/** After the queue gives up on a job (storage or database errors). */
export async function failLinkPreview(previewId: string) {
  await prisma.linkPreview.updateMany({
    where: { id: previewId, status: LinkPreviewStatus.PENDING },
    data: { status: LinkPreviewStatus.FAILED, failureReason: "The preview couldn't be made.", fetchedAt: new Date() },
  });
}
