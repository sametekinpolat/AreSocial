import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteObjects, moveObjects, tryDeleteObjects } from "@/lib/media/storage";

/**
 * The real S3 client against a small fake store (#476). Its errors have the
 * form SeaweedFS and S3 answer with.
 */
let server: http.Server;
let buckets: Record<string, Set<string>>;
/** Keys the store can't copy or can't delete. */
let uncopyable: Set<string>;
let undeletable: Set<string>;
/** Public URLs dropped from the CDN. */
let purged: string[];

beforeEach(async () => {
  buckets = { uploads: new Set(), media: new Set(), vault: new Set() };
  uncopyable = new Set();
  undeletable = new Set();
  purged = [];
  server = http.createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const [, name, key] = /^\/([^/?]+)\/?([^?]*)/.exec(decodeURI(req.url!))!;
    const answer = (status: number, xml = "") => res.writeHead(status, { "content-type": "application/xml" }).end(req.method === "HEAD" ? "" : xml);
    const error = (status: number, code: string) => answer(status, `<Error><Code>${code}</Code><Message>${code}</Message></Error>`);
    if (!buckets[name]) return error(404, "NoSuchBucket");
    if (req.method === "HEAD") return !key || buckets[name].has(key) ? answer(200) : error(404, "NoSuchKey");
    if (req.method === "PUT") {
      const [from, ...path] = decodeURI(String(req.headers["x-amz-copy-source"])).split("/");
      const source = path.join("/");
      if (!buckets[from]) return error(404, "NoSuchBucket");
      if (uncopyable.has(source)) return error(403, "AccessDenied");
      if (!buckets[from].has(source)) return error(404, "NoSuchKey");
      buckets[name].add(key);
      return answer(200, "<CopyObjectResult><ETag>x</ETag></CopyObjectResult>");
    }
    const failed: string[] = [];
    for (const [, k] of body.matchAll(/<Key>(.*?)<\/Key>/g)) {
      if (undeletable.has(k)) failed.push(`<Error><Key>${k}</Key><Code>InternalError</Code><Message>x</Message></Error>`);
      else buckets[name].delete(k);
    }
    return answer(200, `<DeleteResult>${failed.join("")}</DeleteResult>`);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const settings = {
    S3_ENDPOINT: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    S3_REGION: "us-east-1",
    S3_FORCE_PATH_STYLE: "true",
    S3_ACCESS_KEY_ID: "test",
    S3_SECRET_ACCESS_KEY: "test",
    S3_UPLOAD_BUCKET: "uploads",
    S3_MEDIA_BUCKET: "media",
    S3_VAULT_BUCKET: "vault",
    MEDIA_PUBLIC_BASE_URL: "https://media.test",
    CLOUDFLARE_ZONE_ID: "zone",
    CLOUDFLARE_PURGE_TOKEN: "token",
  };
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    purged.push(...(JSON.parse(String(init.body)) as { files: string[] }).files);
    return new Response("{}");
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  delete (globalThis as { mediaStorage?: unknown }).mediaStorage;
});
afterEach(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  delete (globalThis as { mediaStorage?: unknown }).mediaStorage;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const A = "posts/a/sm.webp";
const B = "posts/b/sm.webp";
const url = (key: string) => `https://media.test/${key}`;

describe("deleting", () => {
  it("reports the files the store didn't delete, and drops only the others from the CDN", async () => {
    buckets.media = new Set([A, B]);
    undeletable.add(A);
    expect(await tryDeleteObjects("MEDIA", [A, B, "posts/gone/sm.webp"])).toEqual([A]);
    expect(buckets.media).toEqual(new Set([A]));
    expect(purged).toEqual([url(B), url("posts/gone/sm.webp")]);
  });

  it("throws from deleteObjects when one file stays", async () => {
    buckets.vault = new Set(["exports/a.zip"]);
    undeletable.add("exports/a.zip");
    await expect(deleteObjects("VAULT", ["exports/a.zip"])).rejects.toThrow("exports/a.zip");
  });
});

describe("moving", () => {
  it("moves files and drops them from the CDN", async () => {
    buckets.media = new Set([A, B]);
    expect(await moveObjects([A, B], "MEDIA", "VAULT")).toEqual([]);
    expect(buckets).toMatchObject({ media: new Set(), vault: new Set([A, B]) });
    expect(purged).toEqual([url(A), url(B)]);
  });

  it("isn't done while the public file is still there, and finishes later", async () => {
    buckets.media = new Set([A]);
    undeletable.add(A);
    await expect(moveObjects([A], "MEDIA", "VAULT")).rejects.toThrow(A);
    expect(purged).toEqual([]);
    undeletable.clear();
    expect(await moveObjects([A], "MEDIA", "VAULT")).toEqual([]);
    expect(buckets.media.size).toBe(0);
  });

  it("moves the other sizes when one can't be copied, and keeps that original", async () => {
    buckets.media = new Set([A, B]);
    uncopyable.add(A);
    await expect(moveObjects([A, B], "MEDIA", "VAULT")).rejects.toThrow(A);
    expect(buckets).toMatchObject({ media: new Set([A]), vault: new Set([B]) });
    expect(purged).toEqual([url(B)]);
    // The next try finds B already moved.
    uncopyable.clear();
    expect(await moveObjects([A, B], "MEDIA", "VAULT")).toEqual([]);
    expect(buckets).toMatchObject({ media: new Set(), vault: new Set([A, B]) });
  });

  it("reports a file that is in neither bucket, and still drops it from the CDN", async () => {
    expect(await moveObjects([A], "MEDIA", "VAULT")).toEqual([A]);
    expect(purged).toEqual([url(A)]);
  });

  it("never deletes originals when the vault is missing", async () => {
    buckets.media = new Set([A]);
    delete buckets.vault;
    await expect(moveObjects([A], "MEDIA", "VAULT")).rejects.toThrow(A);
    expect(buckets.media).toEqual(new Set([A]));
    // Also when the file itself is gone and only the 404 is left to go by.
    await expect(moveObjects([B], "MEDIA", "VAULT")).rejects.toThrow(B);
  });
});
