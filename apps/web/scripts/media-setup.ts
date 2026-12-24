/**
 * One-off bucket setup for an S3-compatible store: `pnpm media:setup`.
 * Safe to run again. It fails when a bucket can't be created or used; the
 * other steps only warn, because not every S3-compatible server implements
 * them (set those by hand, see docs/media/README.md).
 *
 *  - creates S3_UPLOAD_BUCKET, S3_MEDIA_BUCKET and S3_VAULT_BUCKET
 *  - upload bucket: CORS for browser PUTs from APP_ORIGIN, and a lifecycle
 *    rule that expires anything left in it after a day
 *  - media bucket: public read of objects (GET only, no listing)
 *  - vault bucket: private, no CORS, no lifecycle (evidence is expired by
 *    the worker, see MEDIA_EVIDENCE_RETENTION_DAYS). In production consider
 *    versioning or Object Lock on it.
 */
import { checkDeployEnv } from "@/lib/deploy-env";
import { setupStorage } from "@/lib/media/setup";

// Stops a deploy that lacks a setting (#449).
checkDeployEnv("jobs");

await setupStorage();
