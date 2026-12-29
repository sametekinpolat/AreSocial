import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { randomBytes } from "node:crypto";
import { brotliCompressSync, deflateSync, gzipSync } from "node:zlib";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { safeFetch, SafeFetchError } from "@/lib/media/safe-fetch";
import { LINK_HTML_MAX_BYTES } from "@/lib/media/link-metadata";
import { fetchLinkPreview } from "@/lib/media/link-preview-fetcher";
import { ensureLinkPreview, pruneUnusedLinkPreviews, toLinkPreview } from "@/lib/media/link-preview-store";
import { createPost, getPost } from "@/lib/services/posts";
import { expectOk, makeCommunity, makeUser } from "./factories";

process.env.MEDIA_PUBLIC_BASE_URL = "https://media.test";

const renditions = vi.hoisted(() => new Map<string, { body: Buffer; type: string }>());
const enqueueLinkPreview = vi.hoisted(() => vi.fn(async (id: string) => void id));
/** Hostnames the fake DNS answers for (everything else resolves normally). */
const fakeDns = vi.hoisted(() => new Map<string, string>());

vi.mock("@/lib/media/storage", () => ({
  putRendition: vi.fn(async (key: string, body: Buffer, type: string) => void renditions.set(key, { body, type })),
  deleteRenditions: vi.fn(async (keys: string[]) => keys.forEach((k) => renditions.delete(k))),
}));
vi.mock("@/lib/media/queue", () => ({
  enqueueLinkPreview,
  enqueueProcessMedia: vi.fn(async () => {}),
  enqueueRelocateMedia: vi.fn(async () => {}),
}));
vi.mock("@/lib/media/config", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/media/config")>()),
  isMediaConfigured: () => true,
}));
vi.mock("node:dns", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:dns")>();
  const lookup = (host: string, options: object, callback: (...args: unknown[]) => void) => {
    const address = fakeDns.get(host);
    if (!address) return actual.lookup(host, options, callback as never);
    callback(null, [{ address, family: address.includes(":") ? 6 : 4 }]);
  };
  return { ...actual, default: { ...actual, lookup }, lookup };
});

/* ── A local site to fetch from ─────────────────────────────────────────── */

type Handler = (req: IncomingMessage, res: ServerResponse) => void;
const routes = new Map<string, Handler>();
let server: Server;
let base: string;
let port: number;
/** The test server is on loopback, which the real guard refuses. */
const local = () => ({ isAllowedAddress: (a: string) => a === "127.0.0.1", allowedPorts: [port] });

beforeAll(async () => {
  server = createServer((req, res) => {
    const handler = routes.get(req.url ?? "");
    if (handler) return handler(req, res);
    res.writeHead(404).end("missing");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  port = (server.address() as AddressInfo).port;
  base = `http://127.0.0.1:${port}`;
});
afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));
beforeEach(() => {
  routes.clear();
  renditions.clear();
  fakeDns.clear();
  enqueueLinkPreview.mockClear();
});

const html = (body: string, headers: Record<string, string> = {}): Handler => (_req, res) =>
  res.writeHead(200, { "content-type": "text/html; charset=utf-8", ...headers }).end(body);
const redirect = (to: string): Handler => (_req, res) => res.writeHead(302, { location: to }).end();
const png = () => sharp({ create: { width: 1600, height: 900, channels: 3, background: "#3366ff" } }).png().toBuffer();

async function failure(promise: Promise<unknown>): Promise<SafeFetchError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof SafeFetchError) return error;
    throw error;
  }
  throw new Error("expected a SafeFetchError");
}

/* ── safeFetch ──────────────────────────────────────────────────────────── */

describe("safeFetch", () => {
  const page = { accept: ["text/html"], maxBytes: 64 * 1024 } as const;

  it("refuses loopback with the default guard, even on an allowed port", async () => {
    routes.set("/", html("<title>hi</title>"));
    const error = await failure(safeFetch(`${base}/`, { ...page, allowedPorts: [port] }));
    expect(error.kind).toBe("blocked");
  });

  it("checks every address DNS returns, and connects to the one it checked", async () => {
    routes.set("/", html("<title>hi</title>"));
    fakeDns.set("private.test", "10.0.0.7");
    expect((await failure(safeFetch(`http://private.test:${port}/`, { ...page, ...local() }))).kind).toBe("blocked");

    fakeDns.set("site.test", "127.0.0.1");
    const ok = await safeFetch(`http://site.test:${port}/`, { ...page, ...local() });
    expect(ok.body.toString()).toBe("<title>hi</title>");
  });

  it("follows redirects up to the limit and checks each hop", async () => {
    routes.set("/a", redirect("/b"));
    routes.set("/b", redirect(`${base}/c`));
    routes.set("/c", html("done"));
    const res = await safeFetch(`${base}/a`, { ...page, ...local() });
    expect(res).toMatchObject({ url: `${base}/c`, contentType: "text/html", charset: "utf-8" });

    expect((await failure(safeFetch(`${base}/a`, { ...page, ...local(), maxRedirects: 1 }))).message).toMatch(/too many/);

    routes.set("/to-private", redirect(`http://127.0.0.2:${port}/c`));
    routes.set("/to-localhost", redirect(`http://localhost:${port}/c`));
    routes.set("/to-file", redirect("file:///etc/passwd"));
    for (const path of ["/to-private", "/to-localhost", "/to-file"]) {
      expect((await failure(safeFetch(`${base}${path}`, { ...page, ...local() }))).kind).toBe("blocked");
    }
  });

  it("enforces the response type and size, including compressed bodies", async () => {
    routes.set("/json", (_req, res) => res.writeHead(200, { "content-type": "application/json" }).end("{}"));
    expect((await failure(safeFetch(`${base}/json`, { ...page, ...local() }))).kind).toBe("type");

    routes.set("/big", html("x".repeat(200_000)));
    expect((await failure(safeFetch(`${base}/big`, { ...page, ...local() }))).kind).toBe("size");
    const head = await safeFetch(`${base}/big`, { ...page, ...local(), truncate: true });
    expect(head).toMatchObject({ truncated: true });
    expect(head.body.length).toBe(64 * 1024);

    // 20 MB of zeros, a few KB on the wire.
    routes.set("/bomb", html(gzipSync(Buffer.alloc(20 * 1024 * 1024)) as unknown as string, { "content-encoding": "gzip" }));
    expect((await failure(safeFetch(`${base}/bomb`, { ...page, ...local() }))).kind).toBe("size");
  });

  it("gives up at the deadline and on error statuses", async () => {
    routes.set("/slow", () => {}); // never answers
    const started = Date.now();
    expect((await failure(safeFetch(`${base}/slow`, { ...page, ...local(), timeoutMs: 300 }))).kind).toBe("timeout");
    expect(Date.now() - started).toBeLessThan(2_000);

    expect((await failure(safeFetch(`${base}/nope`, { ...page, ...local() }))).message).toMatch(/404/);
  });

  describe.each([
    ["uncompressed", null, (b: Buffer) => b],
    ["gzip", "gzip", gzipSync],
    ["deflate", "deflate", deflateSync],
    ["brotli", "br", brotliCompressSync],
  ] as const)("closes the connection (#468): %s", (_name, encoding, compress) => {
    // Random text stays large when compressed, so it can't all sit in the buffers.
    const body = compress(Buffer.from(randomBytes(3 * 1024 * 1024).toString("hex")));
    const headers = { "content-type": "text/html", ...(encoding && { "content-encoding": encoding }) };

    /** Serves `answer`, which never ends the response itself, and tells whether safeFetch closed the connection. */
    function serve(answer: Handler) {
      const closed = new Promise<void>((resolve) => {
        routes.set("/page", (req, res) => {
          req.socket.once("close", () => resolve());
          answer(req, res);
        });
      });
      return () =>
        Promise.race([
          closed.then(() => "closed"),
          new Promise((resolve) => setTimeout(resolve, 3_000, "still open")),
        ]);
    }

    it("after a page cut at the limit", async () => {
      const connection = serve((_req, res) => void res.writeHead(200, headers).write(body));
      expect(await safeFetch(`${base}/page`, { ...page, ...local(), truncate: true })).toMatchObject({ truncated: true });
      expect(await connection()).toBe("closed");
    });

    it("after a size error", async () => {
      const connection = serve((_req, res) => void res.writeHead(200, headers).write(body));
      expect((await failure(safeFetch(`${base}/page`, { ...page, ...local() }))).kind).toBe("size");
      expect(await connection()).toBe("closed");
    });

    it("after a download that stalls", async () => {
      const connection = serve((_req, res) => void res.writeHead(200, headers).write(body.subarray(0, 1_000)));
      expect((await failure(safeFetch(`${base}/page`, { ...page, ...local(), timeoutMs: 500 }))).kind).toBe("timeout");
      expect(await connection()).toBe("closed");
    });

    it("after a download that breaks off, which fails at once", async () => {
      const connection = serve((_req, res) => {
        res.writeHead(200, headers).write(body.subarray(0, 1_000), () => setTimeout(() => res.destroy(), 50));
      });
      const started = Date.now();
      const error = await failure(safeFetch(`${base}/page`, { ...page, ...local(), timeoutMs: 10_000 }));
      expect(error).toMatchObject({ kind: "network", message: "The download failed." });
      expect(Date.now() - started).toBeLessThan(5_000);
      expect(await connection()).toBe("closed");
    });
  });
});

/* ── Worker job ─────────────────────────────────────────────────────────── */

describe("fetchLinkPreview", () => {
  const deps = () => ({ fetchOptions: local() });
  const row = (path: string) => prisma.linkPreview.create({ data: { url: `${base}${path}` } });

  it("stores the page's metadata and a re-encoded copy of its image", async () => {
    const image = await png();
    routes.set("/image.png", (_req, res) => res.writeHead(200, { "content-type": "image/png" }).end(image));
    routes.set(
      "/article",
      html(`<head><meta property="og:title" content="Route &amp; map"><meta property="og:site_name" content="Example">
        <meta property="og:description" content="All of it"><meta property="og:image" content="/image.png"></head>`)
    );
    const preview = await row("/article");

    expect(await fetchLinkPreview(preview.id, deps())).toBe("ready");

    const saved = await prisma.linkPreview.findUniqueOrThrow({ where: { id: preview.id } });
    expect(saved).toMatchObject({ status: "READY", title: "Route & map", siteName: "Example", description: "All of it" });
    expect([...renditions.keys()].every((k) => k.startsWith(`links/${preview.id}/`) && k.endsWith(".webp"))).toBe(true);
    expect(renditions.size).toBe(2);
    expect(toLinkPreview(saved)).toEqual({
      imageUrl: expect.stringMatching(new RegExp(`^https://media\\.test/links/${preview.id}/\\w+/md\\.webp$`)),
      title: "Route & map",
      siteName: "Example",
    });
  });

  it("keeps a page without a usable image, and fails a page with nothing to show", async () => {
    routes.set("/fake.png", html("<html>not an image</html>", { "content-type": "image/png" }));
    routes.set("/text-only", html(`<head><title>Just a title</title><meta property="og:image" content="/fake.png"></head>`));
    routes.set("/empty", html("<p>no head</p>"));
    const textOnly = await row("/text-only");
    const empty = await row("/empty");

    expect(await fetchLinkPreview(textOnly.id, deps())).toBe("ready");
    expect(toLinkPreview(await prisma.linkPreview.findUniqueOrThrow({ where: { id: textOnly.id } }))).toEqual({
      imageUrl: null,
      title: "Just a title",
      siteName: null,
    });
    expect(renditions.size).toBe(0);

    expect(await fetchLinkPreview(empty.id, deps())).toBe("failed");
    expect(await prisma.linkPreview.findUniqueOrThrow({ where: { id: empty.id } })).toMatchObject({
      status: "FAILED",
      failureReason: "The page has no preview.",
    });
  });

  it("finishes promptly on unusual pages, as ready or failed (#403)", async () => {
    const filler = "<meta ".repeat(LINK_HTML_MAX_BYTES / 4);
    routes.set("/titled", html(`<head><title>Titled</title>${filler}`));
    routes.set("/untitled", html(`<head>${filler}`));
    const titled = await row("/titled");
    const untitled = await row("/untitled");

    const start = process.cpuUsage();
    expect(await fetchLinkPreview(titled.id, deps())).toBe("ready");
    expect(await fetchLinkPreview(untitled.id, deps())).toBe("failed");
    const { user, system } = process.cpuUsage(start);
    expect((user + system) / 1000).toBeLessThan(5_000);

    expect(await prisma.linkPreview.findUniqueOrThrow({ where: { id: titled.id } })).toMatchObject({ status: "READY", title: "Titled" });
    expect((await prisma.linkPreview.findUniqueOrThrow({ where: { id: untitled.id } })).status).toBe("FAILED");
  });

  it("reads a page served as XHTML", async () => {
    routes.set("/xhtml", html(`<head><script src="a.js"/><title>XHTML</title></head>`, { "content-type": "application/xhtml+xml" }));
    const preview = await row("/xhtml");
    expect(await fetchLinkPreview(preview.id, deps())).toBe("ready");
    expect((await prisma.linkPreview.findUniqueOrThrow({ where: { id: preview.id } })).title).toBe("XHTML");
  });

  it("fails blocked links, and a failed refresh keeps the old preview", async () => {
    const blocked = await prisma.linkPreview.create({ data: { url: "http://169.254.169.254/latest/meta-data/" } });
    expect(await fetchLinkPreview(blocked.id)).toBe("failed");
    expect((await prisma.linkPreview.findUniqueOrThrow({ where: { id: blocked.id } })).status).toBe("FAILED");

    routes.set("/flaky", html("<title>First</title>"));
    const flaky = await row("/flaky");
    await fetchLinkPreview(flaky.id, deps());
    routes.delete("/flaky");
    expect(await fetchLinkPreview(flaky.id, deps())).toBe("failed");
    expect(await prisma.linkPreview.findUniqueOrThrow({ where: { id: flaky.id } })).toMatchObject({ status: "READY", title: "First" });
  });
});

/* ── Rows and posts ─────────────────────────────────────────────────────── */

describe("ensureLinkPreview", () => {
  it("creates one row per URL and queues one fetch, even when asked at once", async () => {
    const url = "https://example.org/once";
    const [a, b] = await Promise.all([ensureLinkPreview(url), ensureLinkPreview(url)]);
    expect(a.id).toBe(b.id);
    expect(await prisma.linkPreview.count()).toBe(1);
    expect(enqueueLinkPreview).toHaveBeenCalledTimes(1);

    await ensureLinkPreview(url);
    expect(enqueueLinkPreview).toHaveBeenCalledTimes(1); // still pending and fresh
  });

  it("retries failed previews after an hour and refreshes ready ones after a week", async () => {
    const hourAgo = new Date(Date.now() - 61 * 60 * 1000);
    const failed = await prisma.linkPreview.create({
      data: { url: "https://example.org/failed", status: "FAILED", fetchedAt: hourAgo },
    });
    const ready = await prisma.linkPreview.create({
      data: { url: "https://example.org/ready", status: "READY", title: "Old", fetchedAt: new Date(Date.now() - 8 * 86_400_000) },
    });
    const fresh = await prisma.linkPreview.create({
      data: { url: "https://example.org/fresh", status: "FAILED", fetchedAt: new Date() },
    });

    expect((await ensureLinkPreview(failed.url)).status).toBe("PENDING");
    expect((await ensureLinkPreview(ready.url)).status).toBe("READY"); // keeps showing while refreshing
    expect((await ensureLinkPreview(fresh.url)).status).toBe("FAILED");
    expect(enqueueLinkPreview.mock.calls.map(([id]) => id).sort()).toEqual([failed.id, ready.id].sort());
  });
});

describe("link posts", () => {
  it("attach the URL's preview unless the author removed it, and show it once ready", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const post = (preview?: boolean) =>
      createPost(owner.id, {
        title: "Route",
        body: "",
        communityId: community.id,
        media: { kind: "link", url: "https://example.org/route", ...(preview === undefined ? {} : { preview }) },
      });

    const withPreview = expectOk(await post());
    const without = expectOk(await post(false));
    const rows = await prisma.post.findMany({ select: { id: true, linkPreviewId: true } });
    const preview = await prisma.linkPreview.findUniqueOrThrow({ where: { url: "https://example.org/route" } });
    expect(rows.find((r) => r.id === withPreview.postId)?.linkPreviewId).toBe(preview.id);
    expect(rows.find((r) => r.id === without.postId)?.linkPreviewId).toBeNull();

    // Pending: the card shows the plain link.
    expect((await getPost(withPreview.postId, owner.id))?.media).toEqual({ kind: "link", url: "https://example.org/route", preview: null });

    await prisma.linkPreview.update({ where: { id: preview.id }, data: { status: "READY", title: "Marathon route" } });
    expect((await getPost(withPreview.postId, owner.id))?.media).toEqual({
      kind: "link",
      url: "https://example.org/route",
      preview: { imageUrl: null, title: "Marathon route", siteName: null },
    });
    expect((await getPost(without.postId, owner.id))?.media).toMatchObject({ preview: null });
  });
});

describe("pruneUnusedLinkPreviews (#104)", () => {
  const DAY = 86_400_000;
  const image = (id: string) => ({
    sm: { key: `links/${id}/v1/sm.webp`, width: 320, height: 180, bytes: 1, mime: "image/webp" },
    md: { key: `links/${id}/v1/md.webp`, width: 640, height: 360, bytes: 1, mime: "image/webp" },
  });
  async function preview(name: string, daysAgo: number) {
    const row = await prisma.linkPreview.create({ data: { url: `https://example.org/${name}`, status: "READY", title: name } });
    await prisma.linkPreview.update({ where: { id: row.id }, data: { imageVariants: image(row.id) } });
    await prisma.$executeRaw`UPDATE "LinkPreview" SET "updatedAt" = ${new Date(Date.now() - daysAgo * DAY)} WHERE id = ${row.id}::uuid`;
    return row;
  }

  it("deletes previews no live post uses after 30 days, and queues their images for deletion", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const linkPost = async (previewId: string, data: { status?: "REMOVED"; isDeleted?: boolean } = {}) =>
      prisma.post.create({ data: { title: "Link", userId: owner.id, communityId: community.id, linkPreviewId: previewId, ...data } });

    const unused = await preview("unused", 31);
    const recent = await preview("recent", 29);
    const live = await preview("live", 60);
    const removedByMod = await preview("removed", 60);
    const deletedByAuthor = await preview("deleted", 60);
    await linkPost(live.id);
    await linkPost(removedByMod.id, { status: "REMOVED" });
    const deletedPost = await linkPost(deletedByAuthor.id, { status: "REMOVED", isDeleted: true });

    expect(await pruneUnusedLinkPreviews()).toBe(2);

    const left = await prisma.linkPreview.findMany({ select: { id: true } });
    expect(left.map((r) => r.id).sort()).toEqual([recent.id, live.id, removedByMod.id].sort());
    const queued = await prisma.mediaDeletion.findMany({ select: { bucket: true, key: true } });
    expect(queued).toHaveLength(4);
    expect(queued.every((d) => d.bucket === "MEDIA")).toBe(true);
    expect(queued.map((d) => d.key).sort()).toEqual(
      [unused.id, deletedByAuthor.id].flatMap((id) => [`links/${id}/v1/md.webp`, `links/${id}/v1/sm.webp`]).sort()
    );
    expect((await prisma.post.findUniqueOrThrow({ where: { id: deletedPost.id } })).linkPreviewId).toBeNull();

    // Nothing more to do on the next run.
    expect(await pruneUnusedLinkPreviews()).toBe(0);
  });

  it("keeps a preview someone links to again: asking for it after its refresh is due bumps it", async () => {
    const old = await preview("again", 40);
    await ensureLinkPreview(old.url);
    expect(await pruneUnusedLinkPreviews()).toBe(0);
    expect(await prisma.linkPreview.count({ where: { id: old.id } })).toBe(1);
  });

  it("drops the image a fetch wrote when the preview was pruned meanwhile", async () => {
    const row = await prisma.linkPreview.create({ data: { url: `${base}/pruned` } });
    const picture = await png();
    routes.set("/pruned", html(`<head><title>Pruned</title><meta property="og:image" content="/pruned.png"></head>`));
    routes.set("/pruned.png", async (_req, res) => {
      await prisma.linkPreview.delete({ where: { id: row.id } });
      res.writeHead(200, { "content-type": "image/png" }).end(picture);
    });

    expect(await fetchLinkPreview(row.id, { fetchOptions: local() })).toBe("skipped");
    expect(renditions.size).toBe(0);
  });
});
