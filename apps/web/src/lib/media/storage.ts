import {
  CopyObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  NoSuchKey,
  NotFound,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import type { FileHandle } from "node:fs/promises";
import { addAbortSignal, type Readable } from "node:stream";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { purgeMediaFromCdn } from "@/lib/media/cdn";
import { getMediaConfig, PRIVATE_URL_TTL_SECONDS, UPLOAD_URL_TTL_SECONDS, type MediaStorageConfig } from "@/lib/media/config";

/**
 * Thin wrapper over the S3 API. Works with AWS S3 and S3-compatible stores;
 * the web app only presigns and inspects, the worker reads and writes bytes.
 */

type Clients = { config: MediaStorageConfig; s3: S3Client; presigner: S3Client };

/** The three buckets, by the names Media.location and MediaDeletion use. */
export type BucketKind = "UPLOAD" | "MEDIA" | "VAULT";

function bucketName(config: MediaStorageConfig, kind: BucketKind): string {
  return kind === "UPLOAD" ? config.uploadBucket : kind === "MEDIA" ? config.mediaBucket : config.vaultBucket;
}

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
  return readObject("UPLOAD", key, maxBytes);
}

/** Reads any object into memory, up to `maxBytes`; `null` if it isn't there. */
export async function readObject(kind: BucketKind, key: string, maxBytes: number, signal?: AbortSignal): Promise<Buffer | null> {
  const { config, s3 } = clients();
  let body;
  try {
    const res = await s3.send(new GetObjectCommand({ Bucket: bucketName(config, kind), Key: key }), { abortSignal: signal });
    if ((res.ContentLength ?? 0) > maxBytes) throw new SourceTooLargeError();
    body = res.Body;
  } catch (error) {
    if (error instanceof NoSuchKey || isNotFoundStatus(error)) return null;
    throw error;
  }
  if (!body) return null;

  // The request's own signal may stop counting once the answer has started.
  if (signal) addAbortSignal(signal, body as Readable);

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

/**
 * Uploads a local file into a private bucket (data exports, #157). Served
 * only through presignDownload, as an attachment.
 */
export async function putPrivateFile(kind: Exclude<BucketKind, "MEDIA">, key: string, file: FileHandle, contentType: string, signal?: AbortSignal) {
  const { config, s3 } = clients();
  const { size } = await file.stat();
  await s3.send(
    new PutObjectCommand({
      Bucket: bucketName(config, kind),
      Key: key,
      Body: file.createReadStream({ start: 0, autoClose: false }),
      ContentType: contentType,
      ContentLength: size,
      CacheControl: "private, no-store",
    }),
    { abortSignal: signal }
  );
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

/**
 * Deletes objects and returns the keys the store couldn't delete (#476): it
 * can answer 200 and still list errors for single files. Missing keys count
 * as deleted. Throws when a whole request fails.
 */
export async function tryDeleteObjects(kind: BucketKind, keys: string[]): Promise<string[]> {
  if (!keys.length) return [];
  const { config, s3 } = clients();
  const bucket = bucketName(config, kind);
  const failed: string[] = [];
  // DeleteObjects takes at most 1000 keys.
  for (let i = 0; i < keys.length; i += 1000) {
    const batch = keys.slice(i, i + 1000);
    const { Errors = [] } = await s3.send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
      })
    );
    const errors = Errors.filter((e) => e.Code !== "NoSuchKey");
    // An error that doesn't name its file could be about any of them.
    const refused = errors.some((e) => !e.Key) ? new Set(batch) : new Set(errors.map((e) => e.Key));
    if (errors.length) {
      const shown = errors.slice(0, 20).map((e) => `${e.Key ?? "unknown file"} (${e.Code ?? "no code"})`);
      console.error(`${kind} storage didn't delete ${refused.size} files: ${shown.join(", ")}${errors.length > shown.length ? ", ..." : ""}`);
    }
    failed.push(...batch.filter((key) => refused.has(key)));
    // Every way out of the public bucket (hide, archive, delete) ends here.
    if (kind === "MEDIA") await purgeMediaFromCdn(batch.filter((key) => !refused.has(key)));
  }
  return failed;
}

/** Deletes objects, and throws unless all of them are gone. Missing keys are not an error. */
export async function deleteObjects(kind: BucketKind, keys: string[]) {
  const failed = await tryDeleteObjects(kind, keys);
  if (failed.length) throw new Error(`${kind} storage didn't delete ${failed.join(", ")}`);
}

export async function deleteUploads(keys: string[]) {
  await deleteObjects("UPLOAD", keys);
}

export async function deleteRenditions(keys: string[]) {
  await deleteObjects("MEDIA", keys);
}

/**
 * Moves objects between buckets (server-side copy, then delete). Safe to
 * repeat after a crash: a key already gone from `from` but present in `to`
 * counts as moved. A key in neither is skipped and returned.
 *
 * An original is only deleted once its copy exists. A file that can't be
 * moved doesn't stop the others, but the call throws at the end (#476).
 */
export async function moveObjects(keys: string[], from: BucketKind, to: BucketKind): Promise<string[]> {
  const { config, s3 } = clients();
  const source = bucketName(config, from);
  const target = bucketName(config, to);
  const copied: string[] = [];
  const missing: string[] = [];
  const failures: { key: string; error: unknown }[] = [];
  for (const key of keys) {
    try {
      if (await copyObject(source, target, key)) copied.push(key);
      else missing.push(key);
    } catch (error) {
      failures.push({ key, error });
    }
  }
  // Gone from the bucket already, but the CDN may still have it.
  if (from === "MEDIA" && missing.length) await purgeMediaFromCdn(missing);
  await deleteObjects(from, copied);
  if (failures.length) {
    throw new Error(`Couldn't copy ${failures.map((f) => f.key).join(", ")} from ${from} to ${to}`, { cause: failures[0].error });
  }
  return missing;

  /** True once the target has the file; false when neither bucket does. */
  async function copyObject(source: string, target: string, key: string): Promise<boolean> {
    try {
      await s3.send(new CopyObjectCommand({ Bucket: target, Key: key, CopySource: `${source}/${encodeURI(key)}` }));
      return true;
    } catch (error) {
      if (!(error instanceof NoSuchKey || isNotFoundStatus(error))) throw error;
    }
    if (await objectExists(target, key)) return true;
    // That 404 looks the same when a bucket is missing, so make sure both are there.
    for (const Bucket of [source, target]) await s3.send(new HeadBucketCommand({ Bucket }));
    return false;
  }
}

async function objectExists(bucket: string, key: string): Promise<boolean> {
  const { s3 } = clients();
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch (error) {
    if (error instanceof NotFound || error instanceof NoSuchKey || isNotFoundStatus(error)) return false;
    throw error;
  }
}

/**
 * A short-lived GET URL for a private object (hidden media, evidence).
 * Only issued after the caller checked the viewer may see it.
 */
export async function presignGet(kind: BucketKind, key: string): Promise<string> {
  const { config, presigner } = clients();
  return getSignedUrl(presigner, new GetObjectCommand({ Bucket: bucketName(config, kind), Key: key }), {
    expiresIn: PRIVATE_URL_TTL_SECONDS,
  });
}

/**
 * A short-lived GET URL that downloads a private object under `fileName`
 * (data exports, #157). Only issued to the owner after a permission check.
 */
export async function presignDownload(kind: BucketKind, key: string, fileName: string): Promise<string> {
  const { config, presigner } = clients();
  const command = new GetObjectCommand({
    Bucket: bucketName(config, kind),
    Key: key,
    ResponseContentDisposition: `attachment; filename="${fileName.replace(/[^\w.-]/g, "_")}"`,
  });
  return getSignedUrl(presigner, command, { expiresIn: PRIVATE_URL_TTL_SECONDS });
}

export type StoredObject = { key: string; lastModified: Date | null };

/**
 * Every object in a bucket, a page (up to 1000) at a time. Only the
 * reconciliation job lists; no bucket is listable publicly.
 */
export async function* listObjects(kind: BucketKind): AsyncGenerator<StoredObject[]> {
  const { config, s3 } = clients();
  const Bucket = bucketName(config, kind);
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

/** A missing file. A missing bucket also answers 404, but is a wrong setting (#476). */
function isNotFoundStatus(error: unknown): boolean {
  if ((error as { name?: string })?.name === "NoSuchBucket") return false;
  const status = (error as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
  return status === 404;
}

/** True when the store answers for the media bucket within a few seconds (#450). */
export async function pingStorage(timeoutMs = 3_000): Promise<boolean> {
  try {
    const { config, s3 } = clients();
    await s3.send(new HeadBucketCommand({ Bucket: config.mediaBucket }), { abortSignal: AbortSignal.timeout(timeoutMs) });
    return true;
  } catch (error) {
    console.error("media storage didn't answer", error);
    return false;
  }
}

/** For the storage setup (setup.ts). */
export function storageClient() {
  return clients();
}
