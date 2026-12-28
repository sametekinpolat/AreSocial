/**
 * Media storage settings, read from the environment (see .env.example).
 * Shared by the web app and the media worker; never imported by client code.
 *
 * Three buckets on any S3-compatible store (AWS S3, Cloudflare R2, a
 * self-hosted server in Docker):
 *  - S3_UPLOAD_BUCKET: private quarantine. Browsers upload here through
 *    short-lived presigned URLs; nothing in it is ever served.
 *  - S3_MEDIA_BUCKET: processed renditions only, read publicly through
 *    MEDIA_PUBLIC_BASE_URL (ideally a CDN on its own cookieless domain).
 *  - S3_VAULT_BUCKET: private. Renditions of removed posts and evidence
 *    copies of deleted media; read only through short-lived signed URLs
 *    after a permission check.
 */

export type MediaStorageConfig = {
  endpoint: string | undefined;
  /** Endpoint browsers use for presigned uploads, when it differs from `endpoint`. */
  publicEndpoint: string | undefined;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
  uploadBucket: string;
  mediaBucket: string;
  vaultBucket: string;
  publicBaseUrl: string;
};

export class MediaNotConfiguredError extends Error {
  constructor(missing: string[]) {
    super(`Media storage is not configured. Missing: ${missing.join(", ")}`);
    this.name = "MediaNotConfiguredError";
  }
}

const REQUIRED = [
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "S3_UPLOAD_BUCKET",
  "S3_MEDIA_BUCKET",
  "S3_VAULT_BUCKET",
  "MEDIA_PUBLIC_BASE_URL",
] as const;

function env(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

export function isMediaConfigured(): boolean {
  return REQUIRED.every((name) => env(name));
}

/** Throws MediaNotConfiguredError when a required variable is missing. */
export function getMediaConfig(): MediaStorageConfig {
  const missing = REQUIRED.filter((name) => !env(name));
  if (missing.length) throw new MediaNotConfiguredError(missing);
  return {
    endpoint: env("S3_ENDPOINT"),
    publicEndpoint: env("S3_PUBLIC_ENDPOINT"),
    region: env("S3_REGION") ?? "us-east-1",
    accessKeyId: env("S3_ACCESS_KEY_ID")!,
    secretAccessKey: env("S3_SECRET_ACCESS_KEY")!,
    forcePathStyle: env("S3_FORCE_PATH_STYLE") !== "false",
    uploadBucket: env("S3_UPLOAD_BUCKET")!,
    mediaBucket: env("S3_MEDIA_BUCKET")!,
    vaultBucket: env("S3_VAULT_BUCKET")!,
    publicBaseUrl: env("MEDIA_PUBLIC_BASE_URL")!.replace(/\/+$/, ""),
  };
}

/** Public URL of a rendition, or `null` when media isn't configured. */
export function publicMediaUrl(key: string): string | null {
  const base = env("MEDIA_PUBLIC_BASE_URL");
  return base ? `${base.replace(/\/+$/, "")}/${key}` : null;
}

/** How long a signed URL for hidden media (moderators, evidence) stays valid. */
export const PRIVATE_URL_TTL_SECONDS = 5 * 60;

/**
 * How long hidden photos, evidence of deleted media, and the record of who a
 * deleted account was, are kept: MEDIA_EVIDENCE_RETENTION_DAYS, 10 years by
 * default. Read on every expiry run, so changing it applies to what is there
 * already; `pnpm media:expiry` shows the effect first. Photos on legal hold
 * or with an open report never expire. To be confirmed with legal counsel.
 */
export function evidenceRetentionDays(): number {
  const days = Number(env("MEDIA_EVIDENCE_RETENTION_DAYS"));
  return Number.isFinite(days) && days > 0 ? days : 3650;
}

/** How long a presigned upload URL stays valid. */
export const UPLOAD_URL_TTL_SECONDS = 5 * 60;

const MB = 1024 * 1024;

function envNumber(name: string, fallback: number): number {
  const value = Number(env(name));
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/**
 * Per-user upload limits (#102), read on every upload so they can be
 * changed without a deploy of new code:
 *  - storageBytes: what the user has stored that others can see (processed
 *    renditions), plus uploads still in progress. MEDIA_USER_STORAGE_MB, 2 GB.
 *  - dailyBytes / dailyUploads: uploads started in the last 24 hours, also
 *    photos that were removed again.
 *    MEDIA_USER_DAILY_UPLOAD_MB (500 MB) and MEDIA_USER_DAILY_UPLOADS (300).
 */
export function mediaQuota() {
  return {
    storageBytes: envNumber("MEDIA_USER_STORAGE_MB", 2048) * MB,
    dailyBytes: envNumber("MEDIA_USER_DAILY_UPLOAD_MB", 500) * MB,
    dailyUploads: Math.floor(envNumber("MEDIA_USER_DAILY_UPLOADS", 300)),
  };
}

/** "2 GB", "500 MB", "84 KB": for limit messages and download sizes. */
export function formatBytes(bytes: number): string {
  if (bytes < MB) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return bytes >= 1024 * MB ? `${+(bytes / (1024 * MB)).toFixed(1)} GB` : `${Math.round(bytes / MB)} MB`;
}

/** Unfinished uploads a user may have at once (PENDING + PROCESSING). */
export const MAX_IN_FLIGHT_UPLOADS = 30;

/** Cleanup windows (see services/media.ts cleanupMedia). */
export const MEDIA_RETENTION = {
  /** Ticket issued but never completed. */
  pendingMs: 60 * 60 * 1000,
  /** Stuck in processing (worker crashed past its retries). */
  processingMs: 2 * 60 * 60 * 1000,
  /** Failed rows are kept briefly so the client can read the reason. */
  failedMs: 60 * 60 * 1000,
  /** Processed but never attached to a post or applied to a profile. */
  unattachedMs: 24 * 60 * 60 * 1000,
  /**
   * Bucket objects with no Media row are only deleted once they are this
   * old, so an upload or a rendition being written right now is never hit.
   */
  orphanGraceMs: 24 * 60 * 60 * 1000,
} as const;
