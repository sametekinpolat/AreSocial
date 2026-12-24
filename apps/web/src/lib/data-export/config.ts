import { tmpdir } from "node:os";

/**
 * Limits for "Download your data" (#157). Shared by the service, the worker
 * and the settings page, so the numbers shown to users are the ones enforced.
 */

const HOUR = 60 * 60 * 1000;
const MB = 1024 * 1024;

function envNumber(name: string, fallback: number): number {
  const value = Number(process.env[name]?.trim());
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export const DATA_EXPORT_LIMITS = {
  /** One request per user in this window, whatever happened to the last one. */
  requestEveryMs: 24 * HOUR,
  /** How long a finished ZIP can be downloaded before it is deleted. */
  keepMs: 7 * 24 * HOUR,
  /** Largest single photo copied into the ZIP (renditions are far smaller). */
  maxMediaFileBytes: 50 * MB,
} as const;

/**
 * Size and time limits of one export job, read when the job runs so they
 * can be changed without a code change:
 *  - maxBytes: DATA_EXPORT_MAX_MB (3 GB). Kept under 4 GB, the limit of a
 *    ZIP without the ZIP64 extension.
 *  - timeoutMs: DATA_EXPORT_TIMEOUT_MINUTES (30), from start to upload.
 */
export function dataExportJobLimits() {
  return {
    maxBytes: Math.min(envNumber("DATA_EXPORT_MAX_MB", 3072) * MB, 4000 * MB),
    timeoutMs: envNumber("DATA_EXPORT_TIMEOUT_MINUTES", 30) * 60 * 1000,
  };
}

/**
 * Where ZIPs are built (#390): a disk volume on the server, because the
 * container's temp folder is in memory. The temp folder elsewhere.
 */
export function dataExportDir(): string {
  return process.env.DATA_EXPORT_DIR?.trim() || tmpdir();
}

/** Vault key of an export. Not a media key, so media reconciliation leaves it alone. */
export function dataExportKey(exportId: string): string {
  return `exports/${exportId}.zip`;
}
