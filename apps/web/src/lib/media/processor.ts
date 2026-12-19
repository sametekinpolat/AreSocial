import { prisma } from "@/lib/prisma";
import { MediaStatus, Prisma } from "@/generated/prisma/client";
import { MEDIA_RULES, type MediaPurpose } from "@aresocial/shared/validations/media";
import { renditionKey, type MediaVariants } from "@/lib/media/keys";
import { deleteRenditions, deleteUploads, putRendition, readUpload, SourceTooLargeError } from "@/lib/media/storage";
import { MediaRejectedError, processImage } from "@/lib/media/process-image";
import { isScannerEnabled, scanBuffer } from "@/lib/media/clamav";
import { isBlockedHash, sha256Of } from "@/lib/media/blocklist";
import { alertMalwareBlocked } from "@/lib/services/malware-alerts";

/**
 * The worker's job: one PROCESSING upload → READY renditions, or FAILED.
 *
 * Returns normally when the outcome is final (ready, rejected, or nothing to
 * do). Throws only for transient problems (storage, database, scanner
 * unreachable), so BullMQ retries them with backoff.
 */
export async function processMedia(mediaId: string): Promise<"ready" | "rejected" | "skipped"> {
  const media = await prisma.media.findUnique({
    where: { id: mediaId },
    select: { id: true, userId: true, status: true, purpose: true, sourceKey: true },
  });
  if (!media || media.status !== MediaStatus.PROCESSING) return "skipped";
  const purpose = media.purpose as MediaPurpose;
  const rule = MEDIA_RULES[purpose];

  const written: string[] = [];
  try {
    if (rule.kind !== "image") throw new MediaRejectedError("This kind of upload isn't supported yet.");

    let source: Buffer | null;
    try {
      source = await readUpload(media.sourceKey, rule.maxBytes);
    } catch (error) {
      if (error instanceof SourceTooLargeError) throw new MediaRejectedError("That file is too large.");
      throw error;
    }
    if (!source) throw new MediaRejectedError("The uploaded file is missing. Please upload it again.");

    const sha256 = sha256Of(source);
    if (await isBlockedHash(sha256)) {
      console.warn(`media ${mediaId}: rejected, its file is on the blocklist (${sha256})`);
      throw new MediaRejectedError("This file was blocked by our security checks.");
    }

    if (isScannerEnabled()) {
      const scan = await scanBuffer(source);
      if (!scan.clean) {
        console.warn(`media ${mediaId}: rejected by antivirus (${scan.signature})`);
        await alertMalwareBlocked(media.userId, scan.signature);
        throw new MediaRejectedError("This file was blocked by our security checks.");
      }
    }

    const result = await processImage(purpose, source);

    const variants: MediaVariants = {};
    await Promise.all(
      result.renditions.map(async (r) => {
        const key = renditionKey(purpose, media.id, r.name, r.ext);
        await putRendition(key, r.body, r.mime);
        written.push(key);
        variants[r.name] = { key, width: r.width, height: r.height, bytes: r.body.byteLength, mime: r.mime };
      })
    );

    // Conditional: if cleanup removed the row meanwhile, undo the writes.
    const saved = await prisma.media.updateMany({
      where: { id: media.id, status: MediaStatus.PROCESSING },
      data: {
        status: MediaStatus.READY,
        detectedMime: result.detectedMime,
        sha256,
        width: result.width,
        height: result.height,
        variants: variants as Prisma.InputJsonValue,
        storedBytes: Object.values(variants).reduce((sum, v) => sum + (v?.bytes ?? 0), 0),
        processedAt: new Date(),
      },
    });
    if (saved.count !== 1) {
      await deleteRenditions(written);
      return "skipped";
    }
    await deleteUploads([media.sourceKey]).catch((error) => console.error(`media ${mediaId}: source delete failed`, error));
    return "ready";
  } catch (error) {
    if (!(error instanceof MediaRejectedError)) {
      // Transient: drop partial output and let BullMQ retry.
      await deleteRenditions(written).catch(() => {});
      throw error;
    }
    await deleteRenditions(written).catch(() => {});
    await deleteUploads([media.sourceKey]).catch(() => {});
    await failMedia(media.id, error.reason);
    return "rejected";
  }
}

/** Final failure; also used when a job has run out of retries. */
export async function failMedia(mediaId: string, reason: string) {
  await prisma.media.updateMany({
    where: { id: mediaId, status: { in: [MediaStatus.PROCESSING, MediaStatus.PENDING] } },
    data: { status: MediaStatus.FAILED, failureReason: reason, processedAt: new Date() },
  });
}
