import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  NoSuchKey,
  NotFound,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getMediaConfig, UPLOAD_URL_TTL_SECONDS, type MediaStorageConfig } from "@/lib/media/config";

/**
 * Thin wrapper over the S3 API. Works with AWS S3 and S3-compatible stores;
 * the web app only presigns and inspects, the worker reads and writes bytes.
 */

type Clients = { config: MediaStorageConfig; s3: S3Client; presigner: S3Client };

const globalForMedia = globalThis as unknown as { mediaStorage?: Clients };

function makeClient(config: MediaStorageConfig, endpoint: string | undefined) {
  return new S3Client({
    region: config.region,
    endpoint,
    forcePathStyle: config.forcePathStyle,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    // Newer SDKs add CRC checksums to every request by default. Presigned
    // browser uploads can't send them and several S3-compatible servers
    // reject them, so only send checksums where the API requires one.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}

function clients(): Clients {
  if (globalForMedia.mediaStorage) return globalForMedia.mediaStorage;
  const config = getMediaConfig();
  const s3 = makeClient(config, config.endpoint);
  const presigner = config.publicEndpoint ? makeClient(config, config.publicEndpoint) : s3;
  const created = { config, s3, presigner };
  globalForMedia.mediaStorage = created;
  return created;
}

/**
 * A PUT URL for exactly one object. Content-Type and Content-Length are
 * signed, so the store rejects a different type or a bigger body than the
 * one the server approved. The worker still re-checks everything: the
 * declared type is only a hint.
 */
export async function presignUpload(key: string, contentType: string, size: number) {
  const { config, presigner } = clients();
  const command = new PutObjectCommand({
    Bucket: config.uploadBucket,
    Key: key,
    ContentType: contentType,
    ContentLength: size,
  });
  const url = await getSignedUrl(presigner, command, {
    expiresIn: UPLOAD_URL_TTL_SECONDS,
    signableHeaders: new Set(["content-type", "content-length"]),
  });
  return { url, headers: { "Content-Type": contentType }, expiresIn: UPLOAD_URL_TTL_SECONDS };
}

/** Size of an uploaded source object, or `null` if it isn't there. */
export async function headUpload(key: string): Promise<{ size: number } | null> {
  const { config, s3 } = clients();
  try {
    const head = await s3.send(new HeadObjectCommand({ Bucket: config.uploadBucket, Key: key }));
    return { size: head.ContentLength ?? 0 };
  } catch (error) {
    if (error instanceof NotFound || error instanceof NoSuchKey || isNotFoundStatus(error)) return null;
    throw error;
  }
}

export class SourceTooLargeError extends Error {}

/**
 * Reads an uploaded source into memory, refusing to read past `maxBytes`
 * even if the store holds more (defence in depth for the signed length).
 */
export async function readUpload(key: string, maxBytes: number): Promise<Buffer | null> {
  const { config, s3 } = clients();
  let body;
  try {
    const res = await s3.send(new GetObjectCommand({ Bucket: config.uploadBucket, Key: key }));
    if ((res.ContentLength ?? 0) > maxBytes) throw new SourceTooLargeError();
    body = res.Body;
  } catch (error) {
    if (error instanceof NoSuchKey || isNotFoundStatus(error)) return null;
    throw error;
  }
  if (!body) return null;

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of body as AsyncIterable<Uint8Array>) {
    total += chunk.byteLength;
    if (total > maxBytes) {
      (body as { destroy?: () => void }).destroy?.();
      throw new SourceTooLargeError();
    }
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks, total);
}

/** Writes a processed rendition. Keys are unique per upload, so it can be cached forever. */
export async function putRendition(key: string, body: Buffer, contentType: string) {
  const { config, s3 } = clients();
  await s3.send(
    new PutObjectCommand({
      Bucket: config.mediaBucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      ContentLength: body.byteLength,
      CacheControl: "public, max-age=31536000, immutable",
      // Never let a browser treat it as a page or download.
      ContentDisposition: "inline",
    })
  );
}

async function deleteKeys(bucket: string, keys: string[]) {
  const { s3 } = clients();
  // DeleteObjects takes at most 1000 keys.
  for (let i = 0; i < keys.length; i += 1000) {
    const batch = keys.slice(i, i + 1000);
    await s3.send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
      })
    );
  }
}

export async function deleteUploads(keys: string[]) {
  if (keys.length) await deleteKeys(clients().config.uploadBucket, keys);
}

export async function deleteRenditions(keys: string[]) {
  if (keys.length) await deleteKeys(clients().config.mediaBucket, keys);
}

export type StoredObject = { key: string; lastModified: Date | null };

/**
 * Every object in a bucket, a page (up to 1000) at a time. Only the
 * reconciliation job lists; the media bucket is never listable publicly.
 */
export async function* listObjects(bucket: "upload" | "media"): AsyncGenerator<StoredObject[]> {
  const { config, s3 } = clients();
  const Bucket = bucket === "upload" ? config.uploadBucket : config.mediaBucket;
  let ContinuationToken: string | undefined;
  do {
    const page = await s3.send(new ListObjectsV2Command({ Bucket, ContinuationToken }));
    const objects = (page.Contents ?? []).flatMap((o) =>
      o.Key ? [{ key: o.Key, lastModified: o.LastModified ?? null }] : []
    );
    if (objects.length) yield objects;
    ContinuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (ContinuationToken);
}

function isNotFoundStatus(error: unknown): boolean {
  const status = (error as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
  return status === 404;
}

/** For the setup script. */
export function storageClient() {
  return clients();
}
