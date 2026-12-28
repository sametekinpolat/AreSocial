import type { FileHandle } from "node:fs/promises";
import { UnrecoverableError } from "bullmq";
import { prisma } from "@/lib/prisma";
import { DataExportStatus } from "@/generated/prisma/client";
import { enqueueDataExport, isDataExportQueued } from "@/lib/media/queue";
import { deleteObjects, presignDownload, putPrivateFile, readObject, tryDeleteObjects } from "@/lib/media/storage";
import { sendEmailLater } from "@/lib/email-queue";
import { collectUserData } from "@/lib/data-export/collect";
import { DATA_EXPORT_LIMITS, dataExportDir, dataExportJobLimits, dataExportKey } from "@/lib/data-export/config";
import { exportReadme } from "@/lib/data-export/files";
import { openTempFile } from "@/lib/data-export/temp-file";
import { ZipTooLargeError, ZipWriter } from "@/lib/data-export/zip";
import { fail, guard, ok, type ServiceResult } from "@/lib/services/result";

/**
 * "Download your data" (#157). The web app records a request and queues it;
 * the media worker builds the ZIP into the vault bucket and emails the user.
 * Only the owner, signed in, can get a download link, and the file is
 * deleted after DATA_EXPORT_LIMITS.keepMs.
 */

export type DataExportView = {
  id: string;
  status: DataExportStatus;
  requestedAt: Date;
  readyAt: Date | null;
  expiresAt: Date | null;
  sizeBytes: number | null;
  failureReason: string | null;
};

export type DataExportState = {
  /** The newest request, or null if there was none. */
  latest: DataExportView | null;
  /** When the next request is allowed; null means now. */
  nextRequestAt: Date | null;
};

const viewSelect = {
  id: true,
  status: true,
  requestedAt: true,
  readyAt: true,
  expiresAt: true,
  sizeBytes: true,
  failureReason: true,
} as const;

function nextRequestAt(latest: { requestedAt: Date } | null, now: Date): Date | null {
  if (!latest) return null;
  const next = new Date(latest.requestedAt.getTime() + DATA_EXPORT_LIMITS.requestEveryMs);
  return next > now ? next : null;
}

function toView(row: {
  id: string;
  status: DataExportStatus;
  requestedAt: Date;
  readyAt: Date | null;
  expiresAt: Date | null;
  sizeBytes: bigint | null;
  failureReason: string | null;
}): DataExportView {
  return { ...row, sizeBytes: row.sizeBytes === null ? null : Number(row.sizeBytes) };
}

/** What Settings → Privacy shows. */
export async function getDataExportState(userId: string, now = new Date()): Promise<DataExportState> {
  const latest = await prisma.dataExport.findFirst({
    where: { userId },
    orderBy: { requestedAt: "desc" },
    select: viewSelect,
  });
  return { latest: latest && toView(latest), nextRequestAt: nextRequestAt(latest, now) };
}

/** Starts a new export, once per DATA_EXPORT_LIMITS.requestEveryMs. */
export async function requestDataExport(userId: string, now = new Date()): Promise<ServiceResult<{ id: string }>> {
  return guard("requestDataExport", "Something went wrong. Please try again.", async () => {
    const created = await prisma.$transaction(async (tx) => {
      // One request at a time per user, so a double click can't slip past the limit.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`data-export:${userId}`}))`;
      const latest = await tx.dataExport.findFirst({
        where: { userId },
        orderBy: { requestedAt: "desc" },
        select: { requestedAt: true },
      });
      const next = nextRequestAt(latest, now);
      if (next) return { next };
      const row = await tx.dataExport.create({ data: { userId, requestedAt: now }, select: { id: true } });
      return { id: row.id };
    });

    if ("next" in created) {
      return fail("CONFLICT", `You can ask for a new copy after ${created.next!.toUTCString()}.`);
    }

    try {
      await enqueueDataExport(created.id);
    } catch (error) {
      // Without a job the request would wait forever and block new ones.
      await prisma.dataExport.delete({ where: { id: created.id } }).catch(() => {});
      throw error;
    }
    return ok("We're preparing your data. We'll email you when it's ready.", { id: created.id });
  });
}

/** A short-lived link to the owner's newest ready export. */
export async function getDataExportDownloadUrl(userId: string, now = new Date()): Promise<ServiceResult<{ url: string }>> {
  const row = await prisma.dataExport.findFirst({
    where: { userId, status: DataExportStatus.READY, expiresAt: { gt: now }, objectKey: { not: null } },
    orderBy: { requestedAt: "desc" },
    select: { objectKey: true, readyAt: true },
  });
  if (!row?.objectKey) return fail("NOT_FOUND", "There is no download ready. Ask for a new copy of your data.");

  return guard("getDataExportDownloadUrl", "Couldn't start the download. Please try again.", async () => {
    const day = (row.readyAt ?? now).toISOString().slice(0, 10);
    const url = await presignDownload("VAULT", row.objectKey!, `aresocial-data-${day}.zip`);
    return ok("Download ready.", { url });
  });
}

const FAILURE = {
  TOO_LARGE: "Your data is larger than we can put in one download. Please contact us and we'll send it another way.",
  TIMEOUT: "Preparing your data took too long. Please try again later.",
  ERROR: "Something went wrong while preparing your data. Please try again later.",
} as const;

/**
 * Worker job: builds the ZIP for one request. Safe to run again: anything
 * but a PENDING request is left alone. Size and time limits fail the request
 * for good; other errors are thrown so the queue retries.
 */
export async function buildDataExport(exportId: string, now = new Date()): Promise<{ status: string; bytes?: number }> {
  const request = await prisma.dataExport.findUnique({
    where: { id: exportId },
    select: { id: true, userId: true, status: true },
  });
  const key = dataExportKey(exportId);
  // The account went away; an earlier run may have uploaded the ZIP already.
  if (!request) await deleteObjects("VAULT", [key]);
  if (!request || request.status !== DataExportStatus.PENDING) return { status: "skipped" };

  const limits = dataExportJobLimits();
  // Covers storage too, so one hanging transfer can't hold up the next exports.
  const signal = AbortSignal.timeout(limits.timeoutMs);

  let file: FileHandle | null = null;
  try {
    const data = await collectUserData(request.userId);
    if (!data) return { status: "skipped" };
    signal.throwIfAborted();

    file = await openTempFile(dataExportDir());
    const zip = new ZipWriter(file, limits.maxBytes, now);
    await zip.add("README.md", Buffer.from(exportReadme(now), "utf8"));
    for (const [name, value] of Object.entries(data.files)) {
      await zip.add(name, Buffer.from(JSON.stringify(value, null, 2), "utf8"));
      signal.throwIfAborted();
    }
    for (const photo of data.media) {
      // A rendition gone from storage (cleanup race) is skipped, not fatal.
      const body = await readObject(photo.bucket, photo.key, DATA_EXPORT_LIMITS.maxMediaFileBytes, signal);
      if (body) await zip.add(photo.path, body, { compress: false });
      signal.throwIfAborted();
    }
    const bytes = await zip.finish();
    await putPrivateFile("VAULT", key, file, "application/zip", signal);

    const readyAt = new Date();
    const expiresAt = new Date(readyAt.getTime() + DATA_EXPORT_LIMITS.keepMs);
    const updated = await prisma.dataExport.updateMany({
      where: { id: exportId, status: DataExportStatus.PENDING },
      data: { status: DataExportStatus.READY, objectKey: key, sizeBytes: BigInt(bytes), readyAt, expiresAt },
    });
    if (updated.count === 0) {
      // The request (or the account) went away while we worked. If another run
      // of this job finished first, the file is the one people download.
      const ready = await prisma.dataExport.count({ where: { id: exportId, status: DataExportStatus.READY } });
      if (!ready) await deleteObjects("VAULT", [key]);
      return { status: "discarded" };
    }

    const user = await prisma.user.findUnique({ where: { id: request.userId }, select: { email: true } });
    // Only a notice (#404): the export is ready in Settings either way.
    if (user?.email) await sendEmailLater("data-export-ready", { to: user.email, expiresAt: expiresAt.toISOString() });
    return { status: "ready", bytes };
  } catch (error) {
    if (error instanceof ZipTooLargeError || signal.aborted) {
      const reason = error instanceof ZipTooLargeError ? FAILURE.TOO_LARGE : FAILURE.TIMEOUT;
      console.error(`data export ${exportId} failed: ${error instanceof ZipTooLargeError ? "too large" : "timed out"}`);
      await failDataExport(exportId, reason);
      throw new UnrecoverableError(reason);
    }
    throw error;
  } finally {
    await file?.close().catch(() => {});
  }
}

/**
 * Marks a request failed (out of retries, or over a limit), and deletes the
 * ZIP if it was uploaded before the job stopped. The key is kept until then,
 * so expireDataExports tries again when storage doesn't answer now.
 */
export async function failDataExport(exportId: string, reason: string = FAILURE.ERROR) {
  const key = dataExportKey(exportId);
  const { count } = await prisma.dataExport.updateMany({
    where: { id: exportId, status: DataExportStatus.PENDING },
    data: { status: DataExportStatus.FAILED, failureReason: reason, objectKey: key },
  });
  if (count === 0) return;
  try {
    await deleteObjects("VAULT", [key]);
    await prisma.dataExport.updateMany({ where: { id: exportId, status: DataExportStatus.FAILED }, data: { objectKey: null } });
  } catch (error) {
    console.error(`data export ${exportId}: its file couldn't be deleted yet`, error);
  }
}

/**
 * Scheduled: deletes ZIPs past their expiry and those of failed requests, and
 * fails requests stuck in PENDING well past the time limit whose job is gone.
 * Requests that still wait for their turn are left alone (#390).
 * `kept` counts the files storage didn't delete.
 */
export async function expireDataExports(now = new Date()): Promise<{ expired: number; failed: number; kept: number }> {
  const expiring = await prisma.dataExport.findMany({
    where: { status: DataExportStatus.READY, expiresAt: { lte: now } },
    select: { id: true, objectKey: true },
  });
  // Only forget a ZIP the store deleted; the next run tries the others again (#476).
  const kept = new Set(await tryDeleteObjects("VAULT", expiring.flatMap((d) => (d.objectKey ? [d.objectKey] : []))));
  const due = expiring.filter((d) => !d.objectKey || !kept.has(d.objectKey));
  const expired = due.length
    ? (
        await prisma.dataExport.updateMany({
          where: { id: { in: due.map((d) => d.id) } },
          data: { status: DataExportStatus.EXPIRED, objectKey: null },
        })
      ).count
    : 0;

  const leftover = await prisma.dataExport.findMany({
    where: { status: DataExportStatus.FAILED, objectKey: { not: null } },
    select: { id: true, objectKey: true },
  });
  let keptFiles = kept.size;
  if (leftover.length) {
    const keptLeftover = new Set(await tryDeleteObjects("VAULT", leftover.map((d) => d.objectKey!)));
    keptFiles += keptLeftover.size;
    await prisma.dataExport.updateMany({
      where: { id: { in: leftover.filter((d) => !keptLeftover.has(d.objectKey!)).map((d) => d.id) } },
      data: { objectKey: null },
    });
  }

  const stuckBefore = new Date(now.getTime() - 2 * dataExportJobLimits().timeoutMs - 60 * 60 * 1000);
  const old = await prisma.dataExport.findMany({
    where: { status: DataExportStatus.PENDING, requestedAt: { lt: stuckBefore } },
    select: { id: true },
  });
  let failed = 0;
  for (const { id } of old) {
    if (await isDataExportQueued(id)) continue;
    await failDataExport(id);
    failed += 1;
  }
  return { expired, failed, kept: keptFiles };
}
