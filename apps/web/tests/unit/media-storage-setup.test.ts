import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setupStorage } from "@/lib/media/setup";
import { pingStorage } from "@/lib/media/storage";

/** A stand-in S3 server; `answer` may take over a request by returning true. */
let server: Server;
let files: Map<string, string>;
let requests: string[];
let answer: (request: string, res: ServerResponse) => boolean;

const refuse = (res: ServerResponse, status: number) => {
  res.writeHead(status).end();
  return true;
};

async function handle(req: IncomingMessage, res: ServerResponse) {
  const [path, query = ""] = req.url!.split("?");
  const name = path.replace(/\/$/, "");
  const setting = query.match(/cors|lifecycle|policy/)?.[0];
  const request = `${req.method} ${name}${setting ? `?${setting}` : ""}`;
  requests.push(request);
  let body = "";
  for await (const chunk of req) body += chunk;
  if (answer(request, res)) return;
  if (req.method === "PUT" && !setting) files.set(name, body);
  if (req.method === "DELETE") files.delete(name);
  if ((req.method === "GET" || req.method === "HEAD") && !files.has(name)) return refuse(res, 404);
  res.writeHead(req.method === "DELETE" ? 204 : 200).end(req.method === "GET" ? files.get(name) : undefined);
}

beforeEach(async () => {
  files = new Map();
  requests = [];
  answer = () => false;
  server = createServer((req, res) => void handle(req, res));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const env = {
    S3_ENDPOINT: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    S3_PUBLIC_ENDPOINT: "",
    S3_REGION: "us-east-1",
    S3_FORCE_PATH_STYLE: "true",
    S3_ACCESS_KEY_ID: "test",
    S3_SECRET_ACCESS_KEY: "test",
    S3_UPLOAD_BUCKET: "up",
    S3_MEDIA_BUCKET: "media",
    S3_VAULT_BUCKET: "vault",
    MEDIA_PUBLIC_BASE_URL: "http://media.test",
  };
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  delete (globalThis as { mediaStorage?: unknown }).mediaStorage;
  for (const method of ["log", "warn", "error"] as const) vi.spyOn(console, method).mockImplementation(() => {});
});

afterEach(async () => {
  delete (globalThis as { mediaStorage?: unknown }).mediaStorage;
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

const FAST = { waitMs: 3_000, retryMs: 10, requestMs: 1_000 };

describe("setupStorage (#450)", () => {
  it("creates the buckets, checks a file and leaves nothing behind", async () => {
    await setupStorage(FAST);
    expect([...files.keys()]).toEqual(["/up", "/media", "/vault"]);
    expect(requests).toEqual(
      expect.arrayContaining(["PUT /up/uploads/setup-check", "GET /up/uploads/setup-check", "DELETE /up/uploads/setup-check"])
    );
    expect(requests.slice(-3)).toEqual(["PUT /up?cors", "PUT /up?lifecycle", "PUT /media?policy"]);
  });

  it("keeps buckets and files that already exist", async () => {
    files = new Map([["/up", ""], ["/media", ""], ["/vault", ""], ["/vault/evidence", "kept"]]);
    await setupStorage(FAST);
    expect(requests.filter((r) => /^PUT \/\w+$/.test(r))).toEqual([]);
    expect(files.get("/vault/evidence")).toBe("kept");
  });

  it("waits for a store that can't save files yet", async () => {
    let refusals = 8; // more than the SDK's own retries
    answer = (request, res) => request.startsWith("PUT /up/") && refusals-- > 0 && refuse(res, 500);
    await setupStorage(FAST);
    expect(files.size).toBe(3);
  });

  it.each([
    ["a bucket can't be created", "PUT /vault", 'bucket vault'],
    ["the store refuses the key", "HEAD /up", 'bucket up'],
    ["files can't be written", "PUT /up/uploads/setup-check", "test file"],
    ["files can't be read", "GET /up/uploads/setup-check", "test file"],
  ])("fails when %s", async (_name, failing, step) => {
    answer = (request, res) => request === failing && refuse(res, 403);
    await expect(setupStorage({ ...FAST, waitMs: 50 })).rejects.toThrow(step);
  });

  it("only warns about rules the store doesn't have", async () => {
    answer = (request, res) => request.includes("?") && refuse(res, 501);
    await setupStorage(FAST);
    expect(console.warn).toHaveBeenCalledTimes(3);
  });
});

describe("pingStorage (#450)", () => {
  it("is true when the store answers for the media bucket", async () => {
    files.set("/media", "");
    expect(await pingStorage()).toBe(true);
  });

  it("is false when the bucket is missing", async () => {
    expect(await pingStorage()).toBe(false);
  });

  it("is false when the store refuses the connection", async () => {
    await new Promise((resolve) => server.close(resolve));
    expect(await pingStorage()).toBe(false);
  });

  it("gives up on a store that accepts the request but never answers", async () => {
    answer = () => true;
    const started = Date.now();
    expect(await pingStorage(200)).toBe(false);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});
