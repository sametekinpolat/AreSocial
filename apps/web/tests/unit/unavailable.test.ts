import { createServer, type AddressInfo, type Socket } from "node:net";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UNAVAILABLE_MESSAGE, UNEXPECTED_MESSAGE } from "@aresocial/shared/request-errors";
import { Prisma, PrismaClient } from "@/generated/prisma/client";
import { respond, apiFail } from "@/lib/api/respond";
import { withUnavailable } from "@/lib/api/with-unavailable";
import { callAction } from "@/lib/call-action";
import { fail, guard } from "@/lib/services/result";
import { isUnavailable, SessionCheckError, UNAVAILABLE_DIGEST } from "@/lib/unavailable";

const known = (code: string) => new Prisma.PrismaClientKnownRequestError("x", { code, clientVersion: "test" });
const thrown = (run: () => Promise<unknown>) => run().then(() => expect.unreachable("should fail"), (error: unknown) => error);

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));

describe("isUnavailable (#388)", () => {
  it.each(["P1001", "P1017", "P2024", "P2028", "P2037"])("accepts Prisma's %s", (code) => {
    expect(isUnavailable(known(code))).toBe(true);
  });

  it.each(["57014", "57P01", "57P03", "53300", "08006"])("accepts Postgres's %s, also inside another error", (code) => {
    const cause = { kind: "postgres", code };
    expect(isUnavailable(Object.assign(new Error("x"), { cause }))).toBe(true);
    expect(isUnavailable(Object.assign(new Error("x"), { meta: { driverAdapterError: { cause } } }))).toBe(true);
  });

  it("leaves every other error alone", () => {
    for (const error of [known("P2002"), known("P2025"), new Error("boom"), new TypeError("x"), null, undefined, "57014"]) {
      expect(isUnavailable(error)).toBe(false);
    }
  });

  /** The installed client and driver, against addresses where no database answers. */
  describe("what Prisma really throws", () => {
    const open = new Set<Socket>();
    const server = createServer((socket) => {
      open.add(socket);
      onSocket(socket);
    });
    let onSocket: (socket: Socket) => void = () => {};
    let port = 0;

    beforeEach(async () => {
      await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
      port = (server.address() as AddressInfo).port;
    });
    afterEach(async () => {
      for (const socket of open) socket.destroy();
      open.clear();
      if (server.listening) await new Promise((done) => server.close(done));
    });

    const client = () =>
      new PrismaClient({
        adapter: new PrismaPg({ connectionString: `postgresql://u:p@127.0.0.1:${port}/none`, connectionTimeoutMillis: 300 }),
      });
    const failures = async () => {
      const prisma = client();
      const errors = [
        await thrown(() => prisma.user.findFirst()),
        await thrown(() => prisma.$transaction(async (tx) => tx.user.findFirst())),
        await thrown(() => prisma.$queryRaw`SELECT 1`),
      ];
      await prisma.$disconnect();
      return errors;
    };

    it("nothing listens there", async () => {
      await new Promise((done) => server.close(done));
      for (const error of await failures()) expect(isUnavailable(error), String(error)).toBe(true);
    });

    it("the server hangs up", async () => {
      onSocket = (socket) => socket.end();
      for (const error of await failures()) expect(isUnavailable(error), String(error)).toBe(true);
    });

    it("the server never answers", async () => {
      onSocket = () => {};
      for (const error of await failures()) expect(isUnavailable(error), String(error)).toBe(true);
    });
  });
});

describe("the answer people get", () => {
  it("guard: UNAVAILABLE with the shared message", async () => {
    const result = await guard("save", "Could not save", async () => {
      throw known("P1001");
    });
    expect(result).toEqual(fail("UNAVAILABLE", UNAVAILABLE_MESSAGE));
  });

  it("the app's API: 503 with Retry-After, but not for uploads that are switched off", () => {
    const busy = respond(apiFail("UNAVAILABLE", UNAVAILABLE_MESSAGE));
    expect(busy.status).toBe(503);
    expect(busy.headers.get("retry-after")).toBe("5");
    expect(respond(apiFail("UNAVAILABLE", "Photo uploads are paused.")).headers.get("retry-after")).toBeNull();
  });

  it("the web's API routes: 503 with the message; other errors pass through", async () => {
    const response = await withUnavailable(async () => {
      throw new SessionCheckError(new Error("database down"));
    })();
    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("5");
    expect(await response.json()).toEqual({ error: UNAVAILABLE_MESSAGE });

    const boom = new Error("boom");
    await expect(withUnavailable(() => Promise.reject(boom))()).rejects.toBe(boom);
  });

  it("server actions: the browser knows it by the digest alone", async () => {
    const hidden = (digest: string) => Object.assign(new Error("An error occurred in the Server Components render."), { digest });
    expect(new SessionCheckError(null).digest).toBe(UNAVAILABLE_DIGEST);
    expect(await callAction(() => Promise.reject(hidden(UNAVAILABLE_DIGEST)))).toMatchObject({ error: UNAVAILABLE_MESSAGE, requestFailed: true });
    expect(await callAction(() => Promise.reject(hidden("12345")))).toMatchObject({ error: UNEXPECTED_MESSAGE });
  });
});
