/**
 * One-off bucket setup for an S3-compatible store: `pnpm media:setup`.
 * Safe to run again. Each step reports instead of aborting, because not every
 * S3-compatible server implements every API (set those by hand, see
 * docs/media/README.md).
 *
 *  - creates S3_UPLOAD_BUCKET, S3_MEDIA_BUCKET and S3_VAULT_BUCKET
 *  - upload bucket: CORS for browser PUTs from APP_ORIGIN, and a lifecycle
 *    rule that expires anything left in it after a day
 *  - media bucket: public read of objects (GET only, no listing)
 *  - vault bucket: private, no CORS, no lifecycle (evidence is expired by
 *    the worker, see MEDIA_EVIDENCE_RETENTION_DAYS). In production consider
 *    versioning or Object Lock on it.
 */
import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketCorsCommand,
  PutBucketLifecycleConfigurationCommand,
  PutBucketPolicyCommand,
} from "@aws-sdk/client-s3";
import { checkDeployEnv } from "@/lib/deploy-env";
import { storageClient } from "@/lib/media/storage";

// Stops a deploy that lacks a setting (#449): the steps below only warn.
checkDeployEnv("jobs");

const { config, s3 } = storageClient();
const origins = (process.env.APP_ORIGIN || "http://localhost:3000").split(",").map((o) => o.trim()).filter(Boolean);

async function step(name: string, run: () => Promise<unknown>) {
  try {
    await run();
    console.log(`ok    ${name}`);
  } catch (error) {
    console.warn(`skip  ${name}: ${(error as Error).name}: ${(error as Error).message}`);
  }
}

async function ensureBucket(bucket: string) {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket: bucket }));
  }
}

await step(`bucket ${config.uploadBucket}`, () => ensureBucket(config.uploadBucket));
await step(`bucket ${config.mediaBucket}`, () => ensureBucket(config.mediaBucket));
await step(`bucket ${config.vaultBucket} (private)`, () => ensureBucket(config.vaultBucket));

await step(`CORS on ${config.uploadBucket} for ${origins.join(", ")}`, () =>
  s3.send(
    new PutBucketCorsCommand({
      Bucket: config.uploadBucket,
      CORSConfiguration: {
        CORSRules: [
          { AllowedOrigins: origins, AllowedMethods: ["PUT"], AllowedHeaders: ["content-type"], MaxAgeSeconds: 3600 },
        ],
      },
    })
  )
);

await step(`expire leftovers in ${config.uploadBucket} after 1 day`, () =>
  s3.send(
    new PutBucketLifecycleConfigurationCommand({
      Bucket: config.uploadBucket,
      LifecycleConfiguration: {
        Rules: [
          {
            ID: "expire-quarantine",
            Status: "Enabled",
            Filter: { Prefix: "uploads/" },
            Expiration: { Days: 1 },
            AbortIncompleteMultipartUpload: { DaysAfterInitiation: 1 },
          },
        ],
      },
    })
  )
);

await step(`public read on ${config.mediaBucket}`, () =>
  s3.send(
    new PutBucketPolicyCommand({
      Bucket: config.mediaBucket,
      Policy: JSON.stringify({
        Version: "2012-10-17",
        Statement: [
          {
            Sid: "PublicReadObjects",
            Effect: "Allow",
            Principal: "*",
            Action: ["s3:GetObject"],
            Resource: [`arn:aws:s3:::${config.mediaBucket}/*`],
          },
        ],
      }),
    })
  )
);

console.log(`\nRenditions will be served from ${config.publicBaseUrl}/<key>`);
