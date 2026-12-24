import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutBucketCorsCommand,
  PutBucketLifecycleConfigurationCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { storageClient } from "@/lib/media/storage";

/** Under uploads/, so the bucket's expiry removes it if the delete fails. */
const CHECK_KEY = "uploads/setup-check";

/**
 * Prepares the three buckets (`pnpm media:setup`, and `jobs` on every deploy).
 *
 * Throws when a bucket is missing and can't be created, or when a small test
 * file can't be written, read and deleted (#450). It keeps trying for
 * `waitMs` first: a store that just started may answer before it can save
 * files. The other steps only warn, because not every S3-compatible server
 * has them.
 */
export async function setupStorage({ waitMs = 60_000, retryMs = 2_000, requestMs = 10_000 } = {}) {
  const { config, s3 } = storageClient();
  const origins = (process.env.APP_ORIGIN || "http://localhost:3000").split(",").map((o) => o.trim()).filter(Boolean);
  const limit = () => ({ abortSignal: AbortSignal.timeout(requestMs) });
  const deadline = Date.now() + waitMs;

  async function required(name: string, run: () => Promise<unknown>) {
    for (let waiting = false; ; waiting = true) {
      try {
        await run();
        console.log(`ok    ${name}`);
        return;
      } catch (error) {
        if (Date.now() + retryMs > deadline) throw new Error(`Storage setup failed at "${name}": ${describe(error)}`, { cause: error });
        if (!waiting) console.log(`wait  ${name}: ${describe(error)}`);
        await new Promise((resolve) => setTimeout(resolve, retryMs));
      }
    }
  }

  async function optional(name: string, run: () => Promise<unknown>) {
    try {
      await run();
      console.log(`ok    ${name}`);
    } catch (error) {
      console.warn(`WARN  ${name} was not set, set it by hand if the store needs it: ${describe(error)}`);
    }
  }

  async function ensureBucket(Bucket: string) {
    try {
      await s3.send(new HeadBucketCommand({ Bucket }), limit());
    } catch (error) {
      if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode !== 404) throw error;
      await s3.send(new CreateBucketCommand({ Bucket }), limit());
    }
  }

  async function checkFile() {
    const file = { Bucket: config.uploadBucket, Key: CHECK_KEY };
    const text = `checked ${new Date().toISOString()}`;
    await s3.send(new PutObjectCommand({ ...file, Body: text, ContentType: "text/plain" }), limit());
    const saved = await (await s3.send(new GetObjectCommand(file), limit())).Body?.transformToString();
    if (saved !== text) throw new Error("the test file came back different");
    await s3.send(new DeleteObjectCommand(file), limit());
  }

  await required(`bucket ${config.uploadBucket}`, () => ensureBucket(config.uploadBucket));
  await required(`bucket ${config.mediaBucket}`, () => ensureBucket(config.mediaBucket));
  await required(`bucket ${config.vaultBucket} (private)`, () => ensureBucket(config.vaultBucket));
  await required(`write, read and delete a test file in ${config.uploadBucket}`, checkFile);

  await optional(`CORS on ${config.uploadBucket} for ${origins.join(", ")}`, () =>
    s3.send(
      new PutBucketCorsCommand({
        Bucket: config.uploadBucket,
        CORSConfiguration: {
          CORSRules: [
            { AllowedOrigins: origins, AllowedMethods: ["PUT"], AllowedHeaders: ["content-type"], MaxAgeSeconds: 3600 },
          ],
        },
      }),
      limit()
    )
  );

  await optional(`expire leftovers in ${config.uploadBucket} after 1 day`, () =>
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
      }),
      limit()
    )
  );

  await optional(`public read on ${config.mediaBucket}`, () =>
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
      }),
      limit()
    )
  );

  console.log(`\nRenditions will be served from ${config.publicBaseUrl}/<key>`);
}

function describe(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}
