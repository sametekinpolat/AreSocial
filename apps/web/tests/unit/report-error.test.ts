import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { UnrecoverableError, type Job } from "bullmq";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";

vi.mock("@/lib/media/processor", () => ({ failMedia: vi.fn() }));
vi.mock("@/lib/media/link-preview-fetcher", () => ({ failLinkPreview: vi.fn() }));
vi.mock("@/lib/services/data-export", () => ({ failDataExport: vi.fn() }));

const { __resetReportsForTests, reportError } = await import("@/lib/report-error");
const { onRequestError } = await import("@/instrumentation");
const { routePattern, withApi } = await import("@/lib/api/with-api");
const { withUnavailable } = await import("@/lib/api/with-unavailable");
const { handleFailedJob } = await import("@/lib/media/failed-jobs");
const { guard } = await import("@/lib/services/result");
const { checkedSession, reportFailedCheck } = await import("@/lib/session-check");

type Event = {
  release?: string;
  tags: Record<string, string>;
  exception: { values: { type: string; value: string; stacktrace?: { frames: { filename: string; function?: string; lineno: number; in_app: boolean }[] } }[] };
};

/** Stands in for the error tracker. */
const received: { url: string; headers: IncomingMessage["headers"]; body: string }[] = [];
let answer: { status: number; headers?: Record<string, string> } | "never";
const tracker = createServer((request, response) => {
  let body = "";
  request.on("data", (chunk) => (body += chunk));
  request.on("end", () => {
    received.push({ url: request.url!, headers: request.headers, body });
    if (answer !== "never") response.writeHead(answer.status, answer.headers).end("{}");
  });
});
let dsn: string;

beforeAll(async () => {
  await new Promise<void>((done) => tracker.listen(0, "127.0.0.1", done));
  dsn = `http://publickey@127.0.0.1:${(tracker.address() as AddressInfo).port}/42`;
});
afterAll(() => {
  tracker.closeAllConnections();
  tracker.close();
});

beforeEach(() => {
  __resetReportsForTests();
  received.length = 0;
  answer = { status: 200 };
  vi.unstubAllEnvs();
  vi.stubEnv("ERROR_TRACKER_DSN", dsn);
  vi.stubEnv("APP_VERSION", "1.2.3");
  vi.stubEnv("APP_COMMIT", "abc1234");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

const arrived = (count: number) => vi.waitFor(() => expect(received).toHaveLength(count));
/** Long enough for a report that shouldn't come. */
const settle = () => new Promise((done) => setTimeout(done, 100));
const event = (i = 0) => JSON.parse(received[i].body.split("\n")[2]) as Event;

describe("reportError (#453)", () => {
  it("logs the error, and sends it in the tracker's format with the version and commit", async () => {
    const error = new Error("boom");
    reportError("save", error);
    expect(console.error).toHaveBeenCalledWith("save failed", error);
    await arrived(1);

    expect(received[0].url).toBe("/api/42/envelope/?sentry_version=7&sentry_key=publickey&sentry_client=aresocial%2F1");
    expect(received[0].headers["content-type"]).toBe("application/x-sentry-envelope");
    const [header, item] = received[0].body.split("\n").map((line) => JSON.parse(line));
    expect(header.event_id).toMatch(/^[0-9a-f]{32}$/);
    expect(item).toEqual({ type: "event" });
    expect(event()).toMatchObject({ event_id: header.event_id, release: "1.2.3", tags: { label: "save", commit: "abc1234" } });
    const frames = event().exception.values[0].stacktrace!.frames;
    expect(frames.at(-1)).toMatchObject({ filename: "tests/unit/report-error.test.ts", in_app: true });
    expect(frames.some((frame) => !frame.in_app)).toBe(true);
  });

  describe("names the project's files without the folders above it", () => {
    /** The file names that are sent for a stack with these places, in the same order. */
    async function filesSent(cwd: string, places: string[]) {
      const error = new Error("boom");
      error.stack = ["Error: boom", ...places.map((place, i) => `    at ${i % 2 ? place : `run (${place})`}`)].join("\n");
      const folder = vi.spyOn(process, "cwd").mockReturnValue(cwd);
      reportError("save", error);
      folder.mockRestore();
      await arrived(1);
      expect(received[0].body).not.toMatch(/ada|[a-z]:[\\/]/i);
      return event().exception.values[0].stacktrace?.frames.map((frame) => frame.filename).reverse();
    }

    it.each(["C:\\Users\\ada\\social\\apps\\web", "c:\\Users\\ada\\social\\apps\\web"])("on Windows, in %s", async (cwd) => {
      expect(
        await filesSent(cwd, [
          "C:\\Users\\ada\\social\\apps\\web\\src\\lib\\a.ts:1:2",
          "c:\\Users\\ada\\social\\apps\\web\\src\\lib\\b.ts:1:2",
          "file:///C:/Users/ada/social/apps/web/src/lib/c.ts:1:2",
          "file:///c:/Users/ada/social/apps/web/src/lib/d.ts?v=1:1:2",
          "C:\\Users\\ada\\social\\packages\\shared\\src\\e.ts:1:2",
          "file:///C:/Users/ada/social/node_modules/bullmq/f.js:1:2",
          "C:\\Users\\ada\\social\\node_modules\\.pnpm\\x\\node_modules\\bullmq\\g.js:1:2",
          "node:internal/process/task_queues:1:2",
          // Outside the project.
          "C:\\Users\\ada\\secret.ts:1:2",
          "file:///C:/Users/ada/secret.ts:1:2",
          "C:\\Users\\ada\\social\\apps\\web-old\\secret.ts:1:2",
          "D:\\Users\\ada\\social\\apps\\web\\secret.ts:1:2",
          "\\\\ada\\share\\secret.ts:1:2",
        ])
      ).toEqual([
        "src/lib/a.ts",
        "src/lib/b.ts",
        "src/lib/c.ts",
        "src/lib/d.ts",
        "packages/shared/src/e.ts",
        "node_modules/bullmq/f.js",
        "node_modules/bullmq/g.js",
        "node:internal/process/task_queues",
      ]);
    });

    it("on Linux", async () => {
      expect(
        await filesSent("/home/ada/social/apps/web", [
          "/home/ada/social/apps/web/src/lib/a.ts:1:2",
          "file:///home/ada/social/apps/web/src/lib/b.ts:1:2",
          "/home/ada/social/packages/shared/src/c.ts:1:2",
          "/home/ada/social/node_modules/bullmq/d.js:1:2",
          "/home/ada/secret.ts:1:2",
          "file:///home/ada/social/apps/web-old/secret.ts:1:2",
        ])
      ).toEqual(["src/lib/a.ts", "src/lib/b.ts", "packages/shared/src/c.ts", "node_modules/bullmq/d.js"]);
    });
  });

  it("sends only the fields on the list", async () => {
    reportError("save", new Error("boom", { cause: new Error("why") }), { route: "/api/v1/posts/[id]", job: "purge" });
    await arrived(1);
    const sent = event();
    expect(Object.keys(sent).sort()).toEqual(
      ["event_id", "exception", "fingerprint", "level", "platform", "release", "tags", "timestamp"].sort()
    );
    expect(Object.keys(sent.tags).sort()).toEqual(["commit", "job", "label", "route"]);
    for (const value of sent.exception.values) {
      expect(Object.keys(value).sort()).toEqual(["stacktrace", "type", "value"]);
      for (const frame of value.stacktrace!.frames) {
        expect(["colno", "filename", "function", "in_app", "lineno"]).toEqual(expect.arrayContaining(Object.keys(frame)));
      }
    }
  });

  it("sends the code of a database error, and the causes behind an error", async () => {
    const cause = new Prisma.PrismaClientKnownRequestError("Unique constraint failed on (email)", { code: "P2002", clientVersion: "test" });
    reportError("save", new TypeError("wrapped", { cause }));
    await arrived(1);
    expect(event().tags.code).toBe("P2002");
    expect(event().exception.values.map(({ type, value }) => [type, value])).toEqual([
      ["PrismaClientKnownRequestError", "save P2002"],
      ["TypeError", "save"],
    ]);
  });

  describe("never sends", () => {
    const SECRETS = {
      "an email address": "ada@uni.edu.tr",
      "a link with a token": "https://aresocial.org/verify?token=s3cretT0ken",
      "a token": "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl",
      "an IP address": "203.0.113.7",
      "a user's id": "0b9f3c1e-52d1-4b7e-9f0a-6f1f5f0f9a11",
      "a username": "ada_lovelace",
      "a message's text": "see you at eight",
      "a database message": 'duplicate key value violates "User_email_key"',
    };

    it.each(Object.entries(SECRETS))("%s, wherever it is in the error", async (_what, secret) => {
      class Odd extends Error {
        code = secret;
        meta = { target: secret };
        override name = secret;
      }
      const cause = new Prisma.PrismaClientKnownRequestError(`Bad: ${secret}`, { code: "P2002", clientVersion: "test", meta: { secret } });
      // Lines in the message that look like a stack, also when it was changed afterwards.
      const error = new Odd(`${secret}\n    at ${secret} (/home/${secret}/x.ts:1:2)\n${secret}`, { cause });
      error.message = "changed";
      reportError("save", error, { route: `/u/${secret}?q=${secret}`, job: `${secret} !`, log: secret });
      reportError("save", secret);
      await arrived(2);
      for (const { body, url, headers } of received) expect(body + url + JSON.stringify(headers)).not.toContain(secret);
    });

    it("the server's folders", async () => {
      reportError("save", new Error("boom"));
      await arrived(1);
      expect(received[0].body).not.toContain(process.cwd());
    });
  });

  it("sends nothing without an address, and says so when it is wrong without showing it", async () => {
    for (const value of ["", " ", "nonsense-key", "https://host.example/42", "https://nokey@host.example/"]) {
      vi.stubEnv("ERROR_TRACKER_DSN", value);
      const fetched = vi.spyOn(globalThis, "fetch");
      reportError("save", new Error("boom"));
      expect(fetched).not.toHaveBeenCalled();
      fetched.mockRestore();
    }
    expect(console.error).toHaveBeenCalledTimes(5);
    expect(console.warn).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toMatch(/nonsense|nokey/);
  });

  it("returns at once and never throws while the tracker is slow, broken or gone", async () => {
    answer = "never";
    const started = performance.now();
    reportError("slow", new Error("boom"));
    expect(performance.now() - started).toBeLessThan(100);

    answer = { status: 500 };
    reportError("broken", new Error("boom"));
    await vi.waitFor(() => expect(console.warn).toHaveBeenCalledWith("An error couldn't be reported: the tracker answered 500"));

    vi.stubEnv("ERROR_TRACKER_DSN", "http://key@127.0.0.1:1/42");
    reportError("gone", new Error("boom"));
    await vi.waitFor(() => expect(console.warn).toHaveBeenCalledWith("An error couldn't be reported:", "TypeError"));
  });

  it.each([null, undefined, 42, {}, Object.create(null), Object.freeze(new Error("frozen"))])("takes anything that was thrown: %#", async (thrown) => {
    expect(() => reportError("save", thrown)).not.toThrow();
    await arrived(1);
  });

  it("sends one report a minute for each kind of error, and 30 in all", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      for (let i = 0; i < 5; i++) reportError("same", new Error(`number ${i}`));
      await arrived(1);
      for (let i = 0; i < 50; i++) reportError(`kind ${i}`, new Error("boom"));
      await arrived(30);
      await settle();
      expect(received).toHaveLength(30);

      vi.setSystemTime(Date.now() + 60_000);
      reportError("same", new Error("later"));
      await arrived(31);
    } finally {
      vi.useRealTimers();
    }
  });

  it("stops for as long as the tracker asks", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      answer = { status: 429, headers: { "Retry-After": "120" } };
      reportError("first", new Error("boom"));
      await vi.waitFor(() => expect(console.warn).toHaveBeenCalled());
      answer = { status: 200 };
      vi.setSystemTime(Date.now() + 110_000);
      reportError("second", new Error("boom"));
      await settle();
      expect(received).toHaveLength(1);
      vi.setSystemTime(Date.now() + 11_000);
      reportError("third", new Error("boom"));
      await arrived(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("where errors end up (#453)", () => {
  const ID = "0b9f3c1e-52d1-4b7e-9f0a-6f1f5f0f9a11";

  it("the API: once, with the route's pattern and not its address", async () => {
    const error = new Error("boom");
    const route = withApi({ auth: "none" }, async () => {
      throw error;
    });
    const response = await route(new Request(`http://localhost/api/v1/posts/${ID}?token=s3cret`), { params: Promise.resolve({ id: ID }) });
    expect(response.status).toBe(500);
    expect(console.error).toHaveBeenCalledWith(`[api] GET /api/v1/posts/${ID} failed:`, error);
    await arrived(1);
    expect(event().tags).toMatchObject({ label: "api", route: "/api/v1/posts/[id]" });
    expect(received[0].body).not.toMatch(new RegExp(`${ID}|s3cret`));
  });

  it("services: under their label", async () => {
    await guard("createPost", "Couldn't post.", () => Promise.reject(new Error("boom")));
    await arrived(1);
    expect(event().tags.label).toBe("createPost");
  });

  it("pages and server actions: with the route's pattern, and nothing of the request", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    await onRequestError(
      new Error("boom"),
      { path: "/c/chess?token=s3cret", method: "GET", headers: { cookie: "session=s3cret" } },
      { routerKind: "App Router", routePath: "/(main)/c/[name]", routeType: "render", revalidateReason: undefined }
    );
    await arrived(1);
    expect(event().tags).toMatchObject({ label: "next render", route: "/(main)/c/[name]" });
    expect(received[0].body).not.toMatch(/s3cret|chess/);
    // Next.js logs these itself.
    expect(console.error).not.toHaveBeenCalled();
  });

  it("an error that passes several of these places is reported once", async () => {
    await withUnavailable(() =>
      checkedSession(async () => {
        reportFailedCheck(new Error("database down"));
      }).then(() => new Response())
    )();
    await arrived(1);
    await settle();
    expect(received).toHaveLength(1);
    expect(event().tags.label).toBe("session check");
  });

  const job = (attemptsMade: number) => ({ name: "purge", id: "7", attemptsMade, opts: { attempts: 3 }, data: {} }) as unknown as Job;

  it("a worker's job: only after its last try", async () => {
    await handleFailedJob(job(1), new Error("boom"));
    await handleFailedJob(job(2), new Error("boom"));
    await settle();
    expect(received).toHaveLength(0);
    await handleFailedJob(job(3), new Error("boom"));
    await arrived(1);
    expect(event().tags).toMatchObject({ label: "job", job: "purge" });
    expect(console.error).toHaveBeenCalledTimes(3);
  });

  it("a job that gives up early", async () => {
    await handleFailedJob(job(1), new UnrecoverableError("no use"));
    await arrived(1);
  });
});

describe("routePattern", () => {
  it("replaces every value, and gives up when one isn't found", () => {
    expect(routePattern("/api/v1/me/feed")).toBe("/api/v1/me/feed");
    expect(routePattern("/api/v1/communities/a%C3%A7/rules/9", { name: "aç", id: "9" })).toBe("/api/v1/communities/[name]/rules/[id]");
    expect(routePattern("/api/v1/communities/a%C3%A7", { name: "a%C3%A7" })).toBe("/api/v1/communities/[name]");
    expect(routePattern("/api/v1/posts/5", { id: "6" })).toBeUndefined();
  });
});
