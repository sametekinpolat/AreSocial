import { mkdtemp, rm } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openTempFile } from "@/lib/data-export/temp-file";
import { putPrivateFile, readObject } from "@/lib/media/storage";

/** The real S3 client against a small local server (#390). */
let dir: string;
let server: http.Server;
let handle: http.RequestListener;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "storage-test-"));
  server = http.createServer((req, res) => handle(req, res));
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
  };
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
  delete (globalThis as { mediaStorage?: unknown }).mediaStorage;
});
afterEach(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  delete (globalThis as { mediaStorage?: unknown }).mediaStorage;
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});

describe("putPrivateFile", () => {
  it("uploads the whole of a file without a name, and leaves it open", async () => {
    const seen: { url?: string; length?: string; body: Buffer }[] = [];
    handle = async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      seen.push({ url: req.url, length: req.headers["content-length"], body: Buffer.concat(chunks) });
      res.end();
    };
    const content = Buffer.alloc(3 * 1024 * 1024, "export");
    const file = await openTempFile(dir);
    await file.writeFile(content);
    await putPrivateFile("VAULT", "exports/a.zip", file, "application/zip");
    expect((await file.stat()).size).toBe(content.byteLength);
    await file.close();

    expect(seen).toHaveLength(1);
    expect(seen[0].url).toContain("/vault/exports/a.zip");
    expect(seen[0].length).toBe(String(content.byteLength));
    expect(seen[0].body.equals(content)).toBe(true);
  });

  it("stops when the time is up and storage doesn't answer", async () => {
    handle = (req) => void req.resume();
    const file = await openTempFile(dir);
    await file.writeFile("export");
    await expect(putPrivateFile("VAULT", "exports/a.zip", file, "application/zip", AbortSignal.timeout(200))).rejects.toThrow();
    await file.close();
  });
});

describe("readObject", () => {
  it("stops when the time is up halfway through a file", async () => {
    handle = (_req, res) => {
      res.writeHead(200, { "content-length": "1000" });
      res.write("part");
    };
    await expect(readObject("MEDIA", "posts/a/lg.webp", 5000, AbortSignal.timeout(300))).rejects.toThrow();
  });
});
