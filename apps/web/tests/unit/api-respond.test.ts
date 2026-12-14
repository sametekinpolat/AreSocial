import { describe, expect, it } from "vitest";
import { apiFail, apiOk, MAX_BODY_BYTES, readJson, readJsonBody, respond } from "@/lib/api/respond";

/** `/api/v1` responses (#160). */
describe("respond", () => {
  it("sends data as JSON and never lets it be cached", async () => {
    const res = respond(apiOk({ a: 1 }));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ a: 1 });
  });

  it("sends 204 with no body", async () => {
    const res = respond(apiOk(null), 204);
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
  });

  it("maps error codes to statuses in one shape", async () => {
    const cases = [
      ["INVALID", 400],
      ["UNAUTHORIZED", 401],
      ["EMAIL_NOT_VERIFIED", 403],
      ["ONBOARDING_REQUIRED", 403],
      ["NOT_FOUND", 404],
      ["RATE_LIMITED", 429],
      ["INTERNAL", 500],
    ] as const;
    for (const [code, status] of cases) {
      const res = respond(apiFail(code, "Nope."));
      expect(res.status).toBe(status);
      expect(await res.json()).toEqual({ error: { code, message: "Nope." } });
    }
  });

  it("asks for a bearer token on 401", () => {
    expect(respond(apiFail("UNAUTHORIZED", "x")).headers.get("www-authenticate")).toMatch(/^Bearer/);
  });
});

describe("readJson", () => {
  const post = (body: string, headers: Record<string, string> = {}) =>
    new Request("http://localhost/", { method: "POST", body, headers });

  it("parses JSON and refuses junk or oversized bodies", async () => {
    expect(await readJson(post('{"a":1}'))).toEqual({ a: 1 });
    expect(await readJson(post("not json"))).toBeUndefined();
    expect(await readJson(post(JSON.stringify({ a: "x".repeat(20_000) })))).toBeUndefined();
    expect(await readJson(post("{}", { "content-length": "999999" }))).toBeUndefined();
  });

  it("measures bytes, not characters (#211)", async () => {
    // 6,000 three-byte characters: 18,000 bytes, but only 6,000 UTF-16 units.
    const wide = JSON.stringify({ a: "€".repeat(6_000) });
    expect(wide.length).toBeLessThan(MAX_BODY_BYTES);
    expect(await readJsonBody(post(wide))).toEqual({ ok: false, reason: "too-large" });
    expect(await readJsonBody(post(wide), 32 * 1024)).toEqual({ ok: true, json: { a: "€".repeat(6_000) } });
  });

  it("stops reading a chunked body at the limit (#211)", async () => {
    let pulled = 0;
    const chunk = new TextEncoder().encode("x".repeat(4096));
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled++;
        if (pulled > 1000) controller.close();
        else controller.enqueue(chunk);
      },
    });
    const request = new Request("http://localhost/", { method: "POST", body: stream, duplex: "half" } as RequestInit);
    expect(request.headers.get("content-length")).toBeNull();
    expect(await readJsonBody(request)).toEqual({ ok: false, reason: "too-large" });
    // 16 KB is four or five 4 KB chunks; the other ~995 are never read.
    expect(pulled).toBeLessThan(10);
  });

  it("tells a too-large body apart from one that isn't JSON (#211)", async () => {
    expect(await readJsonBody(post("{"))).toEqual({ ok: false, reason: "invalid" });
    expect(await readJsonBody(new Request("http://localhost/", { method: "POST" }))).toEqual({ ok: false, reason: "invalid" });
    expect(await readJsonBody(post("{}", { "content-length": "999999" }))).toEqual({ ok: false, reason: "too-large" });
  });
});
