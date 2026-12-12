import { describe, expect, it } from "vitest";
import { apiFail, apiOk, readJson, respond } from "@/lib/api/respond";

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
});
